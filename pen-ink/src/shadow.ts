// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Cast shadows, worked out from the key for whatever is in the scene: every lit flat face and the floor receive the
 *  shadow of everything above them, from any other part. Stack a box on a box, turn it, move the key: the shadows
 *  follow, because nothing about them is typed in (R-INK-26).
 *
 *  A receiver's shadow is a field on its plane: d, the distance from where a caster touches it (darkest there), and
 *  e, the distance to the shadow's edge. Strokes follow lines of equal d, so they run along the edge of whatever
 *  stands there; they are finer and closer than face strokes, fade by ink toward the far edge, and fade in at both
 *  ends over a run that grows with their tone. A second, finer direction crosses only the core. */
import type { Ctx, Item } from './draw.ts';
import { LIMITS } from './limits.ts';
import type { Surface } from './surface.ts';
import { add, clamp, cross, dot, mul, norm, smooth, sub, type V2, type V3 } from './vec.ts';
import { gapAt, inkAt, widthAt } from './view.ts';

export interface Caster {
  owner: string;
  surfaces: Surface[];
}

interface Plane {
  o: V3;
  n: V3;
  u: V3;
  v: V3;
  /** The receiving region in plane (u, v), or null for the open floor. */
  poly: V2[] | null;
}

const inPoly = (p: V2, poly: V2[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1] || 1e-12) + a[0]) c = !c;
  }
  return c;
};

/** Plane of a flat surface, with its normal turned toward the key side it faces. */
export function planeOf(s: Surface): Plane {
  const ni = s.P.length, nj = s.P[0].length;
  const corners = [s.P[0][0], s.P[ni - 1][0], s.P[ni - 1][nj - 1], s.P[0][nj - 1]];
  const o = corners[0];
  const n = norm(s.N[0][0]);
  const u = norm(sub(corners[1], o));
  const v = norm(cross(n, u));
  return { o, n, u, v, poly: corners.map((c) => [dot(sub(c, o), u), dot(sub(c, o), v)] as V2) };
}

export const floorPlane = (z = 0): Plane => ({ o: [0, 0, z], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], poly: null });

/** Shade the shadows that fall on one receiver into its item. Returns how many cells fell in shadow. */
export function castOnto(item: Item, plane: Plane, casters: Caster[], ctx: Ctx): number {
  const { light, cam } = ctx;
  const K = light.at;
  const toPlane = (p: V3): V2 | null => {
    const h = dot(sub(p, plane.o), plane.n);
    if (h < -0.75) return null;                                  // below the receiver: no shadow on it
    if (h <= 0.75) return [dot(sub(p, plane.o), plane.u), dot(sub(p, plane.o), plane.v)]; // standing on it
    const den = dot(plane.n, sub(p, K));
    if (Math.abs(den) < 1e-9) return null;
    const lam = dot(plane.n, sub(plane.o, K)) / den;
    if (lam < 1) return null;
    const x = add(K, mul(sub(p, K), lam));
    return [dot(sub(x, plane.o), plane.u), dot(sub(x, plane.o), plane.v)];
  };
  // triangles of every caster cell above the plane, and the points where a caster touches it
  const tris: { a: V2; b: V2; c: V2; o: number }[] = [];
  const touch: { p: V2; o: number }[] = [];
  const owners: string[] = [];
  const tall: number[] = [];
  for (const cst of casters) {
    if (cst.owner === item.owner) continue;
    const oi = owners.push(cst.owner) - 1;
    tall.push(0);
    for (const s of cst.surfaces) {
      for (const r of s.P) for (const p of r) tall[oi] = Math.max(tall[oi], dot(sub(p, plane.o), plane.n));
      const ni = s.P.length, nj = s.P[0].length;
      const nJ = s.closedJ ? nj : nj - 1;
      for (let i = 0; i < ni; i++)
        for (let j = 0; j < nj; j++) {
          const p = s.P[i][j];
          const h = dot(sub(p, plane.o), plane.n);
          if (Math.abs(h) < 0.75) {
            const q: V2 = [dot(sub(p, plane.o), plane.u), dot(sub(p, plane.o), plane.v)];
            if (!plane.poly || inPoly(q, plane.poly)) touch.push({ p: q, o: oi });
          }
        }
      for (let i = 0; i < ni - 1; i++)
        for (let j = 0; j < nJ; j++) {
          const jb = (j + 1) % nj;
          const q = [s.P[i][j], s.P[i + 1][j], s.P[i + 1][jb], s.P[i][jb]].map(toPlane);
          if (q[0] && q[1] && q[2]) tris.push({ a: q[0], b: q[1], c: q[2], o: oi });
          if (q[0] && q[2] && q[3]) tris.push({ a: q[0], b: q[2], c: q[3], o: oi });
        }
    }
  }
  if (!tris.length) return 0;
  // the raster: over the receiver, or over the shadow itself on the open floor
  let lo: V2 = [Infinity, Infinity], hi: V2 = [-Infinity, -Infinity];
  const grow = (p: V2) => {
    lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[1])];
    hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[1])];
  };
  if (plane.poly) plane.poly.forEach(grow);
  else if (touch.length) {
    // the open floor: round what stands on it, as far as its tallest caster could throw a shadow
    let hmax = 0;
    for (const cst of casters) for (const sf of cst.surfaces) for (const r of sf.P) for (const p of r) hmax = Math.max(hmax, dot(sub(p, plane.o), plane.n));
    touch.forEach((t) => grow(t.p));
    const reach = hmax * LIMITS.floorReach;
    lo = [lo[0] - reach, lo[1] - reach];
    hi = [hi[0] + reach, hi[1] + reach];
  } else return 0;
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  if (!(ext > 0)) return 0;
  // fine enough to resolve what stands there: a footprint at least footCells across
  let foot = Infinity;
  if (touch.length) {
    let fx0 = Infinity, fx1 = -Infinity, fy0 = Infinity, fy1 = -Infinity;
    for (const t of touch) { fx0 = Math.min(fx0, t.p[0]); fx1 = Math.max(fx1, t.p[0]); fy0 = Math.min(fy0, t.p[1]); fy1 = Math.max(fy1, t.p[1]); }
    foot = Math.max(fx1 - fx0, fy1 - fy0);
  }
  let res = Math.min(ext / LIMITS.shadowCells, foot / LIMITS.footCells);
  let W = Math.ceil((hi[0] - lo[0]) / res) + 3, H = Math.ceil((hi[1] - lo[1]) / res) + 3;
  if (W * H > LIMITS.shadowCellsMax) {
    res *= Math.sqrt((W * H) / LIMITS.shadowCellsMax);
    W = Math.ceil((hi[0] - lo[0]) / res) + 3;
    H = Math.ceil((hi[1] - lo[1]) / res) + 3;
  }
  lo = [lo[0] - res, lo[1] - res];
  const cell = (x: number, y: number): V2 => [lo[0] + (x + 0.5) * res, lo[1] + (y + 0.5) * res];
  const inside = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) inside[y * W + x] = !plane.poly || inPoly(cell(x, y), plane.poly) ? 1 : 0;
  const mask = new Int32Array(W * H).fill(-1); // owner whose shadow covers the cell
  const edge = (a: V2, b: V2, p: V2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  for (const t of tris) {
    const x0 = Math.max(0, Math.floor((Math.min(t.a[0], t.b[0], t.c[0]) - lo[0]) / res));
    const x1 = Math.min(W - 1, Math.ceil((Math.max(t.a[0], t.b[0], t.c[0]) - lo[0]) / res));
    const y0 = Math.max(0, Math.floor((Math.min(t.a[1], t.b[1], t.c[1]) - lo[1]) / res));
    const y1 = Math.min(H - 1, Math.ceil((Math.max(t.a[1], t.b[1], t.c[1]) - lo[1]) / res));
    const area = edge(t.a, t.b, t.c);
    if (Math.abs(area) < 1e-12) continue;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const k = y * W + x;
        if (!inside[k] || mask[k] >= 0) continue;
        const p = cell(x, y);
        const e0 = edge(t.a, t.b, p) * area, e1 = edge(t.b, t.c, p) * area, e2 = edge(t.c, t.a, p) * area;
        if (e0 >= 0 && e1 >= 0 && e2 >= 0) mask[k] = t.o;
      }
  }
  // where a caster touches: the source of d; it counts as covered (it stands there)
  const src = new Int32Array(W * H).fill(-1);
  for (const t of touch) {
    const x = Math.round((t.p[0] - lo[0]) / res - 0.5), y = Math.round((t.p[1] - lo[1]) / res - 0.5);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const k = yy * W + xx;
        if (!inside[k]) continue;
        src[k] = t.o;
        mask[k] = t.o;
      }
  }
  // on the open floor, keep only shadow joined to something standing there: a floating part's detached shadow
  // would land far off and pull the frame with it
  if (!plane.poly) {
    const keep = new Uint8Array(W * H);
    const stack: number[] = [];
    for (let k = 0; k < W * H; k++) if (src[k] >= 0) { keep[k] = 1; stack.push(k); }
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % W;
      for (const kk of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) {
        if (kk < 0 || kk >= W * H || keep[kk] || mask[kk] < 0) continue;
        keep[kk] = 1;
        stack.push(kk);
      }
    }
    for (let k = 0; k < W * H; k++) if (!keep[k]) mask[k] = -1;
  }
  let covered = 0;
  for (let k = 0; k < W * H; k++) if (mask[k] >= 0) covered++;
  if (!covered) return 0;

  // chamfer distances: d from the contact (through the shadow only), e to the shadow's edge
  const INF = 1e9;
  const d = new Float64Array(W * H).fill(INF), lab = new Int32Array(W * H).fill(-1), e = new Float64Array(W * H).fill(INF);
  // exact distances: d to the nearest touching cell's rim (per owner), e to the nearest cell outside the shadow
  const rimOf = (inSet: (k: number) => boolean) => {
    const out: number[] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k = y * W + x;
        if (!inSet(k)) continue;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !inSet(k - 1) || !inSet(k + 1) || !inSet(k - W) || !inSet(k + W)) out.push(k);
      }
    return out;
  };
  const srcRim = rimOf((k) => src[k] >= 0);
  const outRim = rimOf((k) => mask[k] < 0);
  const near = (k: number, rim: number[]): [number, number] => {
    const x = k % W, y = (k / W) | 0;
    let best = INF, at = -1;
    for (const r of rim) {
      const dx = (r % W) - x, dy = ((r / W) | 0) - y;
      const q = dx * dx + dy * dy;
      if (q < best) { best = q; at = r; }
    }
    return [Math.sqrt(best), at];
  };
  for (let k = 0; k < W * H; k++) {
    if (mask[k] < 0) continue;
    if (src[k] >= 0) { d[k] = 0; lab[k] = src[k]; }
    else if (srcRim.length) { const [dd, at] = near(k, srcRim); d[k] = dd; lab[k] = src[at]; }
    e[k] = outRim.length ? near(k, outRim)[0] : INF;
  }
  // per owner: shadow length (deepest d) and footprint size (how far its contact spreads)
  const nO = owners.length;
  const Lmax = new Float64Array(nO), fx0 = new Float64Array(nO).fill(INF), fx1 = new Float64Array(nO).fill(-INF);
  const fy0 = new Float64Array(nO).fill(INF), fy1 = new Float64Array(nO).fill(-INF);
  for (let k = 0; k < W * H; k++) {
    if (lab[k] >= 0 && d[k] < INF) Lmax[lab[k]] = Math.max(Lmax[lab[k]], d[k]);
    if (src[k] >= 0) {
      const x = k % W, y = (k / W) | 0, o = src[k];
      fx0[o] = Math.min(fx0[o], x); fx1[o] = Math.max(fx1[o], x); fy0[o] = Math.min(fy0[o], y); fy1[o] = Math.max(fy1[o], y);
    }
  }
  const fsize = (o: number) => (fx1[o] >= fx0[o] ? Math.hypot(fx1[o] - fx0[o], fy1[o] - fy0[o]) : 0);
  // a shadow's own length: how far the key throws the owner's height across this plane (in cells); past it the
  // tone has fallen to shadowFar, so what is thrown further by other parts stays light
  const ld0 = light.dir;
  const up = Math.abs(dot(ld0, plane.n)) || 1e-6;
  const across = Math.sqrt(Math.max(0, 1 - up * up));
  for (let o = 0; o < nO; o++) Lmax[o] = Math.min(Lmax[o], (tall[o] * (across / up)) / res);
  // the key's slope across the shadow, centred on the shadow
  const world = (q: V2): V3 => add(plane.o, add(mul(plane.u, q[0]), mul(plane.v, q[1])));
  let mx = 0, my = 0;
  for (let k = 0; k < W * H; k++) if (mask[k] >= 0) { mx += k % W; my += (k / W) | 0; }
  const midT = light.term(world(cell(mx / covered, my / covered)), plane.n);

  const toneAt = new Float64Array(W * H), fadeAt = new Float64Array(W * H);
  for (let k = 0; k < W * H; k++) {
    if (mask[k] < 0) continue;
    const q = cell(k % W, (k / W) | 0);
    const slope = light.term(world(q), plane.n) - midT;
    let t: number, size: number;
    if (lab[k] >= 0 && d[k] < INF && Lmax[lab[k]] > 0) {
      const o = lab[k];
      t = LIMITS.shadowNear + (LIMITS.shadowFar - LIMITS.shadowNear) * Math.pow(Math.min(1, d[k] / Lmax[o]), LIMITS.shadowCurve);
      size = Math.max(fsize(o), Lmax[o] * 2);
    } else {
      t = LIMITS.shadowLoose;
      size = 24;
    }
    t = clamp(t + slope * 0.5);
    toneAt[k] = t;
    fadeAt[k] = smooth(0, (LIMITS.fadeBase + LIMITS.fadePerTone * t) * size, e[k]) * inkAt(t);
  }
  // how far one world unit across the plane moves on screen, for turning screen gaps into plane distances
  const o2 = cam.P(plane.o);
  const ku = Math.hypot(...(sub([...cam.P(add(plane.o, plane.u)), 0], [...o2, 0]).slice(0, 2) as V2));
  const kv = Math.hypot(...(sub([...cam.P(add(plane.o, plane.v)), 0], [...o2, 0]).slice(0, 2) as V2));
  const kPlane = (ku + kv) / 2 || 1;
  const field = (arr: Float64Array, q: V2) => {
    const x = clamp((q[0] - lo[0]) / res - 0.5, 0, W - 1), y = clamp((q[1] - lo[1]) / res - 0.5, 0, H - 1);
    const k = Math.round(y) * W + Math.round(x);
    return arr[k];
  };
  const ink = item.shadow;
  const strokeAlong = (pts: V2[], width: number, toneOff: number, fadeMul: (q: V2, t: number) => number) => {
    const sc = pts.map((q) => cam.P(world(q)));
    for (let m = 0; m < pts.length - 1; m++) {
      const qa = pts[m], qb = pts[m + 1];
      const ta = field(toneAt, qa), tb = field(toneAt, qb);
      const fa = fadeMul(qa, ta), fb = fadeMul(qb, tb);
      if (fa < 0.03 && fb < 0.03) continue;
      const wa = widthAt(ta) * width * (0.35 + 0.65 * fa), wb = widthAt(tb) * width * (0.35 + 0.65 * fb);
      ink.seg(sc[m], sc[m + 1], wa, wb, (ta + tb) / 2 + toneOff, (fa + fb) / 2);
      ink.tones.push((ta + tb) / 2);
    }
  };

  // main strokes: contour lines of d (or of e, for a shadow with nothing touching), marching squares
  const lev: number[] = [];
  const hasContact = touch.length > 0;
  const fieldD = new Float64Array(W * H);
  for (let k = 0; k < W * H; k++) fieldD[k] = mask[k] < 0 ? -1 : lab[k] >= 0 && d[k] < INF ? d[k] * res : 1e6 - e[k] * res;
  if (hasContact) {
    let L = 0;
    for (let o = 0; o < nO; o++) L = Math.max(L, Lmax[o] * res);
    for (let x = res * 0.7; x < L; ) {
      lev.push(x);
      const t = LIMITS.shadowNear + (LIMITS.shadowFar - LIMITS.shadowNear) * Math.pow(Math.min(1, x / (L || 1)), LIMITS.shadowCurve);
      x += Math.max(res * 0.8, (gapAt(t) * LIMITS.shadowStep) / kPlane);
    }
  }
  let emax = 0;
  for (let k = 0; k < W * H; k++) if (mask[k] >= 0 && !(lab[k] >= 0 && d[k] < INF)) emax = Math.max(emax, e[k] * res);
  for (let x = res * 0.7; x < emax; x += Math.max(res * 0.8, (gapAt(LIMITS.shadowLoose) * LIMITS.shadowStep) / kPlane)) lev.push(1e6 - x);
  for (const L0 of lev) for (const pl of contour(fieldD, W, H, L0, (x, y) => cell(x, y))) strokeAlong(pl, LIMITS.shadowWidth, 0, (q) => field(fadeAt, q));

  // the crossed core: straight lines across the cast direction, only where the tone passes shadowCross
  const ld = sub(light.at, light.subject);
  let c2: V2 = [-dot(ld, plane.u), -dot(ld, plane.v)];
  const cl = Math.hypot(c2[0], c2[1]) || 1;
  c2 = [c2[0] / cl, c2[1] / cl];
  const ang = (40 * Math.PI) / 180;
  const dir: V2 = [c2[0] * Math.cos(ang) - c2[1] * Math.sin(ang), c2[0] * Math.sin(ang) + c2[1] * Math.cos(ang)];
  const perp: V2 = [-dir[1], dir[0]];
  const diag = Math.hypot(W, H) * res;
  const cen: V2 = [lo[0] + (W * res) / 2, lo[1] + (H * res) / 2];
  const crossGap = Math.max(res, (gapAt(LIMITS.shadowCross + 0.1) * LIMITS.shadowStep) / kPlane);
  for (let s0 = -diag / 2; s0 <= diag / 2; s0 += crossGap) {
    const pts: V2[] = [];
    for (let t0 = -diag / 2; t0 <= diag / 2; t0 += res) pts.push([cen[0] + perp[0] * s0 + dir[0] * t0, cen[1] + perp[1] * s0 + dir[1] * t0]);
    const runs: V2[][] = [];
    let cur: V2[] = [];
    for (const q of pts) {
      const x = Math.floor((q[0] - lo[0]) / res), y = Math.floor((q[1] - lo[1]) / res);
      const ok = x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] >= 0;
      if (ok) cur.push(q);
      else if (cur.length) { runs.push(cur); cur = []; }
    }
    if (cur.length) runs.push(cur);
    for (const r of runs)
      if (r.length > 2)
        strokeAlong(r, LIMITS.shadowCrossWidth, -0.12, (q, t) =>
          smooth(LIMITS.shadowCross - LIMITS.xFade, LIMITS.shadowCross + LIMITS.xFade, t) * field(fadeAt, q));
  }
  return covered;
}

/** Marching squares: the lines where field = level, chained into polylines, in plane (u, v). Cells with any corner
 *  outside the shadow (field < 0) draw nothing. */
function contour(f: Float64Array, W: number, H: number, level: number, at: (x: number, y: number) => V2): V2[][] {
  const segs: [V2, V2][] = [];
  const lerpP = (x0: number, y0: number, v0: number, x1: number, y1: number, v1: number): V2 => {
    const t = (level - v0) / (v1 - v0 || 1e-12);
    const a = at(x0, y0), b = at(x1, y1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  for (let y = 0; y < H - 1; y++)
    for (let x = 0; x < W - 1; x++) {
      const a = f[y * W + x], b = f[y * W + x + 1], c = f[(y + 1) * W + x + 1], d = f[(y + 1) * W + x];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      const idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const top = () => lerpP(x, y, a, x + 1, y, b), right = () => lerpP(x + 1, y, b, x + 1, y + 1, c);
      const bot = () => lerpP(x, y + 1, d, x + 1, y + 1, c), left = () => lerpP(x, y, a, x, y + 1, d);
      const T: Record<number, [() => V2, () => V2][]> = {
        1: [[left, top]], 2: [[top, right]], 3: [[left, right]], 4: [[right, bot]], 5: [[left, top], [right, bot]],
        6: [[top, bot]], 7: [[left, bot]], 8: [[bot, left]], 9: [[bot, top]], 10: [[top, right], [bot, left]],
        11: [[bot, right]], 12: [[right, left]], 13: [[right, top]], 14: [[top, left]],
      };
      for (const [p, q] of T[idx]) segs.push([p(), q()]);
    }
  // chain
  const key = (p: V2) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
  const byEnd = new Map<string, number[]>();
  segs.forEach((s, i) => [0, 1].forEach((e) => {
    const k = key(s[e]);
    (byEnd.get(k) ?? byEnd.set(k, []).get(k)!).push(i);
  }));
  const used = new Uint8Array(segs.length);
  const out: V2[][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line: V2[] = [segs[i][0], segs[i][1]];
    for (const dirn of [1, 0]) {
      for (;;) {
        const end = dirn ? line[line.length - 1] : line[0];
        const next = (byEnd.get(key(end)) ?? []).find((j) => !used[j]);
        if (next === undefined) break;
        used[next] = 1;
        const s = segs[next];
        const other = key(s[0]) === key(end) ? s[1] : s[0];
        if (dirn) line.push(other);
        else line.unshift(other);
      }
    }
    if (line.length >= 3) out.push(line);
  }
  return out;
}
