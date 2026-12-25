// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Cast shadows, worked out from the key for whatever is in the scene: every lit flat face and the floor receive the
 *  shadow of everything above them, from any other part. Stack a box on a box, turn it, move the key: the shadows
 *  follow, because nothing about them is typed in (R-INK-25).
 *
 *  A receiver's shadow is a field on its plane: d, the distance from where a caster touches it (darkest there), and
 *  e, the distance to the shadow's edge. Strokes are straight and parallel, laid across the way the key throws the
 *  shadow, spaced by the tone at each line (R-INK-26). They are finer and closer than face strokes, fade by ink
 *  away from the contact, and fade in at both ends over a run that grows with their tone. A second, finer direction
 *  crosses only the core. The shadow is lighter than the face that casts it (R-INK-22). */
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

/** Shade the shadows that fall on one receiver into its item. Returns how many cells fell in shadow and how the
 *  strokes came out. */
export interface Cast {
  /** Raster cells in shadow. */
  cells: number;
  /** Widest screen gap between neighbouring main strokes (SVG units). */
  gapMax: number;
  /** How far the main strokes' screen directions spread, in degrees. */
  spreadDeg: number;
}

const NONE: Cast = { cells: 0, gapMax: 0, spreadDeg: 0 };

export function castOnto(item: Item, plane: Plane, casters: Caster[], ctx: Ctx, grounded?: Set<string>): Cast {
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
  if (!tris.length) return NONE;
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
  } else return NONE;
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  if (!(ext > 0)) return NONE;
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
    // seeds: where something touches, and the shadow of anything joined to the ground (a crown's dappled shadow is
    // the tree's even where it breaks into pieces); only a part held by nothing loses a shadow that lands apart
    for (let k = 0; k < W * H; k++) if (src[k] >= 0 || (mask[k] >= 0 && grounded?.has(owners[mask[k]]))) { keep[k] = 1; stack.push(k); }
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
  if (!covered) return NONE;

  // chamfer distances: d from the contact (through the shadow only), e to the shadow's edge
  const INF = 1e9;
  const d = new Float64Array(W * H).fill(INF), lab = new Int32Array(W * H).fill(-1), e = new Float64Array(W * H).fill(INF);
  // exact distances in linear time: d to the nearest touching cell (and whose it is), e to the nearest cell
  // outside the shadow. A dappled shadow under a crown has thousands of edges, so no search over them.
  const fromSrc = edt(W, H, (k) => src[k] >= 0);
  const fromOut = edt(W, H, (k) => mask[k] < 0);
  for (let k = 0; k < W * H; k++) {
    if (mask[k] < 0) continue;
    if (fromSrc.idx[k] >= 0) { d[k] = fromSrc.dist[k]; lab[k] = src[fromSrc.idx[k]]; }
    e[k] = fromOut.idx[k] >= 0 ? fromOut.dist[k] : INF;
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
      const r = d[k] / Lmax[o];
      t = LIMITS.shadowNear + (LIMITS.shadowFar - LIMITS.shadowNear) * Math.pow(Math.min(1, r), LIMITS.shadowCurve);
      // past the owner's own length (what the key throws from parts higher up, a bunch of flowers over a vase) the
      // tone goes on fading to paper, so a far, broken shadow never scatters faint strokes across the floor
      if (r > 1) t *= 1 - smooth(1, 1 + LIMITS.shadowTail, r);
      size = Math.max(fsize(o), Lmax[o] * 2);
    } else {
      t = LIMITS.shadowLoose;
      size = 24;
    }
    t = clamp(t + slope * 0.5);
    toneAt[k] = t;
    fadeAt[k] = smooth(0, (LIMITS.fadeBase + LIMITS.fadePerTone * t) * size, e[k]) * inkAt(t);
  }
  // the fields read between cell centres, so a stroke's tone and fade change smoothly whatever the cell size
  const field = (arr: Float64Array, q: V2) => {
    const fx = clamp((q[0] - lo[0]) / res - 0.5, 0, W - 1), fy = clamp((q[1] - lo[1]) / res - 0.5, 0, H - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const v = (x: number, y: number) => arr[y * W + x];
    return (v(x0, y0) * (1 - tx) + v(x1, y0) * tx) * (1 - ty) + (v(x0, y1) * (1 - tx) + v(x1, y1) * tx) * ty;
  };
  const covers = (q: V2) => {
    const x = Math.floor((q[0] - lo[0]) / res), y = Math.floor((q[1] - lo[1]) / res);
    return x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] >= 0;
  };
  const ink = item.shadow;
  const angles: number[] = [];
  const strokeAlong = (pts: V2[], width: number, toneOff: number, fadeMul: (q: V2, t: number) => number, main = false) => {
    const sc = pts.map((q) => cam.P(world(q)));
    for (let m = 0; m < pts.length - 1; m++) {
      const qa = pts[m], qb = pts[m + 1];
      const ta = field(toneAt, qa), tb = field(toneAt, qb);
      const fa = fadeMul(qa, ta), fb = fadeMul(qb, tb);
      if (fa < 0.03 && fb < 0.03) continue;
      const wa = widthAt(ta) * width * (0.35 + 0.65 * fa), wb = widthAt(tb) * width * (0.35 + 0.65 * fb);
      ink.seg(sc[m], sc[m + 1], wa, wb, (ta + tb) / 2 + toneOff, (fa + fb) / 2);
      if (main) angles.push(Math.atan2(sc[m + 1][1] - sc[m][1], sc[m + 1][0] - sc[m][0]));
      ink.tones.push((ta + tb) / 2);
    }
  };

  // the way the key throws the shadow across this plane, and the strokes: straight lines across that way, so they
  // run along the contact of whatever stands there and step back from it. Whatever the shape of what casts it, the
  // strokes stay parallel (an outline never sets their direction) and their gap comes from the tone at each line,
  // never from the cells the field is worked out on (R-INK-26).
  const ld = sub(light.at, light.subject);
  let c2: V2 = [-dot(ld, plane.u), -dot(ld, plane.v)];
  const cl = Math.hypot(c2[0], c2[1]) || 1;
  c2 = [c2[0] / cl, c2[1] / cl];
  const mDir: V2 = [-c2[1], c2[0]];
  const scr = (q: V2): V2 => {
    const a2 = cam.P(world([0, 0])), b2 = cam.P(world(q));
    return [b2[0] - a2[0], b2[1] - a2[1]];
  };
  const Pm = scr(mDir), Pc = scr(c2);
  // screen distance between two of these lines one plane unit apart
  const kStep = Math.abs(Pm[0] * Pc[1] - Pm[1] * Pc[0]) / (Math.hypot(Pm[0], Pm[1]) || 1) || 1;
  // the darkest tone on each band across the shadow sets that band's gap
  let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (let k = 0; k < W * H; k++) {
    if (mask[k] < 0) continue;
    const q = cell(k % W, (k / W) | 0);
    const sv = q[0] * c2[0] + q[1] * c2[1], tv = q[0] * mDir[0] + q[1] * mDir[1];
    s0 = Math.min(s0, sv); s1 = Math.max(s1, sv); t0 = Math.min(t0, tv); t1 = Math.max(t1, tv);
  }
  const bin = res * 0.5, nb = Math.max(1, Math.ceil((s1 - s0) / bin) + 1);
  const bandTone = new Float64Array(nb).fill(-1);
  for (let k = 0; k < W * H; k++) {
    if (mask[k] < 0) continue;
    const q = cell(k % W, (k / W) | 0);
    const b = Math.round((q[0] * c2[0] + q[1] * c2[1] - s0) / bin);
    for (const bb of [b - 1, b, b + 1]) if (bb >= 0 && bb < nb) bandTone[bb] = Math.max(bandTone[bb], toneAt[k]);
  }
  const gaps: number[] = [];
  let lastOff = NaN;
  const along = res * 0.5;
  for (let sv = s0 + res * 0.25; sv <= s1; ) {
    const bt = bandTone[Math.min(nb - 1, Math.max(0, Math.round((sv - s0) / bin)))];
    const t = bt < 0 ? LIMITS.shadowFar : bt;
    const step = (gapAt(t) * LIMITS.shadowStep) / kStep;
    if (bt >= 0) {
      const runs: V2[][] = [];
      let cur: V2[] = [];
      for (let tv = t0 - res; tv <= t1 + res; tv += along) {
        const q: V2 = [c2[0] * sv + mDir[0] * tv, c2[1] * sv + mDir[1] * tv];
        if (covers(q)) cur.push(q);
        else if (cur.length) { runs.push(cur); cur = []; }
      }
      if (cur.length) runs.push(cur);
      let drew = false;
      for (const r of runs) if (r.length > 2) { strokeAlong(r, LIMITS.shadowWidth, 0, (q) => field(fadeAt, q), true); drew = true; }
      const off = sv * kStep;
      if (drew && !Number.isNaN(lastOff)) gaps.push(off - lastOff);
      lastOff = drew ? off : NaN;
    } else lastOff = NaN;
    sv += step;
  }

  // the crossed core: straight lines across the cast direction, only where the tone passes shadowCross
  const ang = (40 * Math.PI) / 180;
  const dir: V2 = [c2[0] * Math.cos(ang) - c2[1] * Math.sin(ang), c2[0] * Math.sin(ang) + c2[1] * Math.cos(ang)];
  const perp: V2 = [-dir[1], dir[0]];
  const diag = Math.hypot(W, H) * res;
  const cen: V2 = [lo[0] + (W * res) / 2, lo[1] + (H * res) / 2];
  const Pd = scr(dir), Pp = scr(perp);
  const kCross = Math.abs(Pd[0] * Pp[1] - Pd[1] * Pp[0]) / (Math.hypot(Pd[0], Pd[1]) || 1) || 1;
  const crossGap = (gapAt(LIMITS.shadowCross + 0.1) * LIMITS.shadowStep) / kCross;
  for (let sq = -diag / 2; sq <= diag / 2; sq += crossGap) {
    const pts: V2[] = [];
    for (let tq = -diag / 2; tq <= diag / 2; tq += along) pts.push([cen[0] + perp[0] * sq + dir[0] * tq, cen[1] + perp[1] * sq + dir[1] * tq]);
    const runs: V2[][] = [];
    let cur: V2[] = [];
    for (const q of pts) {
      if (covers(q)) cur.push(q);
      else if (cur.length) { runs.push(cur); cur = []; }
    }
    if (cur.length) runs.push(cur);
    for (const r of runs)
      if (r.length > 2)
        strokeAlong(r, LIMITS.shadowCrossWidth, -0.12, (q, t) =>
          smooth(LIMITS.shadowCross - LIMITS.xFade, LIMITS.shadowCross + LIMITS.xFade, t) * field(fadeAt, q));
  }
  // how the strokes came out on screen, for the self-test: the widest gap between neighbouring strokes, and how far
  // their directions spread
  let spread = 0;
  if (angles.length) {
    const a0 = angles[0];
    for (const a of angles) {
      let dA = Math.abs(a - a0) % Math.PI;
      if (dA > Math.PI / 2) dA = Math.PI - dA;
      spread = Math.max(spread, dA);
    }
  }
  return { cells: covered, gapMax: gaps.length ? gaps.reduce((m, g) => Math.max(m, g), 0) : 0, spreadDeg: (spread * 180) / Math.PI };
}

/** Exact Euclidean distance transform (Felzenszwalb and Huttenlocher), in cells, with the index of the nearest seed. */
function edt(W: number, H: number, seed: (k: number) => boolean): { dist: Float64Array; idx: Int32Array } {
  const BIG = 1e20;
  const f = new Float64Array(W * H), fi = new Int32Array(W * H).fill(-1);
  for (let k = 0; k < W * H; k++) if (seed(k)) { f[k] = 0; fi[k] = k; } else f[k] = BIG;
  const pass = (n: number, get: (i: number) => number, set: (i: number, v: number, s: number) => void, src: (i: number) => number) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1);
    let k = 0;
    let first = -1;
    for (let q = 0; q < n; q++) if (get(q) < BIG) { first = q; break; }
    if (first < 0) return;
    v[0] = first; z[0] = -Infinity; z[1] = Infinity;
    for (let q = first + 1; q < n; q++) {
      if (get(q) >= BIG) continue;
      let sx = ((get(q) + q * q) - (get(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (sx <= z[k]) { k--; sx = ((get(q) + q * q) - (get(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = sx; z[k + 1] = Infinity;
    }
    k = 0;
    const out: [number, number][] = [];
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      out.push([(q - v[k]) * (q - v[k]) + get(v[k]), src(v[k])]);
    }
    for (let q = 0; q < n; q++) set(q, out[q][0], out[q][1]);
  };
  // columns, then rows
  for (let x = 0; x < W; x++) {
    const col = Float64Array.from({ length: H }, (_, y) => f[y * W + x]);
    const ci = Int32Array.from({ length: H }, (_, y) => fi[y * W + x]);
    pass(H, (y) => col[y], (y, v, s) => { f[y * W + x] = v; fi[y * W + x] = s; }, (y) => ci[y]);
  }
  for (let y = 0; y < H; y++) {
    const row = f.slice(y * W, y * W + W), ri = fi.slice(y * W, y * W + W);
    pass(W, (x) => row[x], (x, v, s) => { f[y * W + x] = v; fi[y * W + x] = s; }, (x) => ri[x]);
  }
  const dist = new Float64Array(W * H);
  for (let k = 0; k < W * H; k++) dist[k] = fi[k] >= 0 ? Math.sqrt(f[k]) : 1e9;
  return { dist, idx: fi };
}
