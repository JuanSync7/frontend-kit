// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** A surface to ink: paper under it, its paint, its strokes and its edges, cut into pieces for painter's order.
 *  Every stroke takes its tone point by point from the key, so nothing here is tuned by hand. */
import { Ink, polyD } from './ink.ts';
import { hued, LIMITS, type Palette } from './limits.ts';
import type { Strand, Surface } from './surface.ts';
import { clamp, dist, smooth, sub, type V2, type V3 } from './vec.ts';
import { gapAt, inkAt, widthAt, type Camera, type Light } from './view.ts';

export interface Ctx {
  cam: Camera;
  light: Light;
  pal: Palette;
  rand: () => number;
  /** Height of the ground cover, if there is one: anything below it is out of sight. */
  ground?: number;
  /** Depth range of the whole scene, for line weight by depth. */
  dmin: number;
  dmax: number;
}

export interface Item {
  owner: string;
  depth: number;
  fill: string;
  paint: string;
  hatch: Ink;
  shadow: Ink;
  outline: string;
  /** For a flat surface: the surface, so it can receive cast shadows. */
  receiver?: Surface;
}

interface Vert {
  sc: V2;
  p: V3;
  t: number;
  vis: boolean;
  facing: boolean;
  dn: number;
  fi: number;
  fj: number;
}

const neg = (n: V3): V3 => [-n[0], -n[1], -n[2]];
const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
};
const pct = (a: number[], q: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

export function drawSurface(s: Surface, ctx: Ctx, owner: string): Item[] {
  const { cam, light } = ctx;
  const pal = hued(ctx.pal, s.hue);
  const ni = s.P.length, nj = s.P[0].length;
  const nJ = s.closedJ ? nj : nj - 1;
  const colOf = (j: number) => (s.closedJ ? ((j % nj) + nj) % nj : Math.min(nj - 1, Math.max(0, j)));
  const [cI, cJ] = s.chunks ?? (s.planar ? [1, 1] : s.closedJ ? [LIMITS.chunksAlong, LIMITS.chunksAround] : [1, 1]);
  const chunkOf = (fi: number, fj: number) => {
    const a = Math.min(cI - 1, Math.max(0, Math.floor((fi / Math.max(1e-9, ni - 1)) * cI)));
    const b = Math.min(cJ - 1, Math.max(0, Math.floor((((fj % nJ) + nJ) % nJ) / nJ * cJ)));
    return a * cJ + b;
  };
  /** The piece of the cell a point lies in: strokes and paint go with the cell under them, so a piece's paper
   *  never covers strokes that belong to the cells it covers. */
  const cellChunk = (fi: number, fj: number) => {
    const i = Math.min(ni - 2, Math.max(0, Math.floor(fi)));
    const jw = s.closedJ ? ((Math.floor(fj) % nJ) + nJ) % nJ : Math.min(nJ - 1, Math.max(0, Math.floor(fj)));
    return chunkOf(i + 0.5, jw + 0.5);
  };
  const items: Item[] = [];
  const depths: number[][] = [];
  for (let k = 0; k < cI * cJ; k++) {
    items.push({ owner, depth: 0, fill: '', paint: '', hatch: new Ink(pal), shadow: new Ink(pal), outline: '', receiver: s.planar ? s : undefined });
    depths.push([]);
  }

  const at = (fi: number, fj: number): { p: V3; n: V3 } => {
    const i0 = Math.min(ni - 2, Math.max(0, Math.floor(fi)));
    const ti = ni > 1 ? clamp(fi - i0) : 0;
    const jj = s.closedJ ? fj : clamp(fj, 0, nJ);
    const j0 = Math.min(nJ - 1, Math.max(0, Math.floor(jj)));
    const tj = jj - j0;
    const a = colOf(j0), b = colOf(j0 + 1);
    const bl = (g: V3[][]): V3 => {
      const r0 = g[i0], r1 = g[Math.min(ni - 1, i0 + 1)];
      return [0, 1, 2].map((k) => {
        const top = r0[a][k] * (1 - tj) + r0[b][k] * tj;
        const bot = r1[a][k] * (1 - tj) + r1[b][k] * tj;
        return top * (1 - ti) + bot * ti;
      }) as V3;
    };
    return { p: bl(s.P), n: bl(s.N) };
  };
  const c = at((ni - 1) / 2, nJ / 2);
  const mid = light.term(c.p, c.n);
  const span = ctx.dmax - ctx.dmin || 1;
  const vert = (fi: number, fj: number): Vert => {
    const { p, n } = at(fi, fj);
    const facing = cam.facing(n);
    const vis = (facing || !!s.twoSided) && !(ctx.ground !== undefined && p[2] < ctx.ground - 0.5);
    let ne = facing ? n : neg(n);
    if (s.clump) {
      const o = sub(p, s.clump.centre);
      const lo = Math.hypot(o[0], o[1], o[2]) || 1;
      const k = LIMITS.clumpBlend;
      ne = [ne[0] * (1 - k) + (o[0] / lo) * k, ne[1] * (1 - k) + (o[1] / lo) * k, ne[2] * (1 - k) + (o[2] / lo) * k];
    }
    let t = Math.min(LIMITS.faceMax, light.flat(ne) + light.term(p, ne) - mid) * (1 - (s.pale ?? 0)) + (s.occluded ?? 0);
    if (s.dark) t = s.dark + (1 - s.dark) * t;
    if (!facing && s.twoSided) t += LIMITS.backside;
    return { sc: cam.P(p), p, t: clamp(t), vis, facing, dn: clamp((ctx.dmax - cam.depth(p)) / span), fi, fj };
  };

  // ---- strokes ------------------------------------------------------------------------------------------------
  const weight = s.ink ?? 1;
  const emit = (L0: Vert[], kind: 'main' | 'cross') => {
    // a surface that hands its grain on: each main stroke stops at its own place in the end band, thinning out
    let jEnd = Infinity, jThin = Infinity, L = L0;
    if (kind === 'main' && s.joinEnd) {
      jEnd = nJ * (1 - s.joinEnd * (0.1 + 0.9 * ctx.rand()));
      jThin = jEnd - nJ * s.joinEnd * 0.3;
      L = L0.map((v) => (v.fj > jEnd ? { ...v, vis: false } : v));
    }
    let jStart = -Infinity, jThinS = -Infinity;
    if (kind === 'main' && s.joinStart) {
      jStart = nJ * s.joinStart * (0.1 + 0.9 * ctx.rand());
      jThinS = jStart + nJ * s.joinStart * 0.3;
      L = L.map((v) => (v.fj < jStart ? { ...v, vis: false } : v));
    }
    const n = L.length;
    let k = 0;
    while (k < n) {
      while (k < n && !L[k].vis) k++;
      let e = k;
      while (e < n && L[e].vis) e++;
      if (e - k >= 2) {
        const run = L.slice(k, e);
        const fades = run.map((v) =>
          kind === 'main' ? inkAt(v.t) : smooth(LIMITS.tCross - LIMITS.xFade, LIMITS.tCross + LIMITS.xFade, v.t) * inkAt(v.t));
        const ws = run.map((v, m) => {
          let tap = 1;
          if (kind === 'main' && s.taper === 'lin') tap = 1 - 0.97 * ((k + m) / (n - 1));
          else if (m === 0 || m === run.length - 1) tap = LIMITS.taperEnd;
          const dw = 1 + LIMITS.depthWide - (LIMITS.depthWide + LIMITS.depthNarrow) * v.dn;
          if (v.fj > jThin) tap *= Math.max(0.3, 1 - (v.fj - jThin) / Math.max(1e-6, jEnd - jThin));
          if (v.fj < jThinS) tap *= Math.max(0.3, 1 - (jThinS - v.fj) / Math.max(1e-6, jThinS - jStart));
          return widthAt(v.t) * tap * (0.35 + 0.65 * fades[m]) * dw * weight;
        });
        const jit = (ctx.rand() * 2 - 1) * LIMITS.jitter;
        for (let m = 0; m < run.length - 1; m++) {
          const a = run[m], b = run[m + 1];
          const tm = (a.t + b.t) / 2, sh = tm + jit - LIMITS.depthLight * a.dn, k = (fades[m] + fades[m + 1]) / 2;
          const ca = cellChunk(a.fi, a.fj), cb = cellChunk(b.fi, b.fj);
          if (ca === cb) {
            items[ca].hatch.seg(a.sc, b.sc, ws[m], ws[m + 1], sh, k);
            items[ca].hatch.tones.push(tm);
          } else {
            // a stroke crossing from one piece into the next is cut at the cell edge where the pieces meet, so
            // neither piece's paper covers the other's part (that left a pale ring round a trunk)
            const cuts = [0, 1];
            for (const [p0, p1] of [[a.fj, b.fj], [a.fi, b.fi]]) {
              const lo = Math.min(p0, p1), hi = Math.max(p0, p1);
              for (let f = Math.ceil(lo); f <= Math.floor(hi); f++) {
                const t = (f - p0) / (p1 - p0 || 1e-12);
                if (t > 0 && t < 1) cuts.push(t);
              }
            }
            cuts.sort((x, y) => x - y);
            for (let q = 0; q < cuts.length - 1; q++) {
              const t0 = cuts[q], t1 = cuts[q + 1], tc = (t0 + t1) / 2;
              const P = (t: number): V2 => [a.sc[0] + (b.sc[0] - a.sc[0]) * t, a.sc[1] + (b.sc[1] - a.sc[1]) * t];
              const W = (t: number) => ws[m] + (ws[m + 1] - ws[m]) * t;
              const c = cellChunk(a.fi + (b.fi - a.fi) * tc, a.fj + (b.fj - a.fj) * tc);
              items[c].hatch.seg(P(t0), P(t1), W(t0), W(t1), sh, k);
            }
            items[ca].hatch.tones.push(tm);
          }
        }
      }
      k = e;
    }
  };

  // lines of constant i (strokes along j), stepped along i until the gap the tone asks for is reached
  const along = (dir: 'i' | 'j') => {
    const lo = 0, hi = dir === 'i' ? ni - 1 : nJ - (s.closedJ ? 1e-6 : 0);
    const other = dir === 'i' ? nJ : ni - 1;
    const sub = s.planar ? 1 : 2;
    const cells = dir === 'i' ? nJ : ni - 1;
    const count = Math.max(6, cells * sub);
    const line = (f: number): Vert[] => {
      const out: Vert[] = [];
      for (let m = 0; m <= count; m++) {
        const g = (m / count) * other;
        out.push(dir === 'i' ? vert(f, g) : vert(g, f));
      }
      return out;
    };
    let f = lo, prev: Vert[] | null = null, last: Vert[] | null = null, step = 0.01;
    let any = false;
    while (f <= hi + 1e-9) {
      const L = line(f);
      const vis = L.filter((v) => v.vis);
      if (vis.length) {
        const tq = pct(vis.map((v) => v.t), 0.75);
        const need = gapAt(tq) * (dir === 'i' ? 1 : LIMITS.crossStep);
        const ok = dir === 'i' ? tq >= LIMITS.tFade : vis.some((v) => v.t > LIMITS.tCross - LIMITS.xFade);
        let place = false;
        if (ok) {
          if (!last) place = true;
          else {
            const ds: number[] = [];
            for (let m = 0; m < L.length; m++) if (L[m].vis && last[m].vis) ds.push(dist([...L[m].sc, 0], [...last[m].sc, 0]));
            place = !ds.length || median(ds) >= need;
          }
        }
        if (place) {
          emit(L, dir === 'i' ? 'main' : 'cross');
          last = L;
          any = true;
        }
      }
      if (prev) {
        const ds: number[] = [];
        for (let m = 0; m < L.length; m += Math.max(1, L.length >> 3)) ds.push(dist([...L[m].sc, 0], [...prev[m].sc, 0]));
        const moved = median(ds) / step;
        step = clamp(0.35 / Math.max(moved, 1e-6), 1e-4, 0.25);
      }
      prev = L;
      f += step;
    }
    return any;
  };
  if (s.texture === 'leaves') leafMarks();
  else if (s.texture === 'foliage') leafGroups();
  else {
    along('i');
    if (s.cross !== false) along('j');
  }

  /** Foliage in ink, the engraver's way: small groups of short parallel strokes, one slant for the whole drawing,
   *  more groups and heavier strokes where the tone is deeper, until the shade under a mass is near solid. On the
   *  lit side only a few groups, so the paper reads as leaves in sun. */
  function leafGroups() {
    const base = (LIMITS.foliageSlant * Math.PI) / 180;
    for (let i = 0; i < ni - 1; i++)
      for (let j = 0; j < nJ; j++) {
        const c = vert(i + 0.5, j + 0.5);
        if (!c.vis || !c.facing) continue;
        const a = vert(i, j).sc, b = vert(i + 1, j).sc, d = vert(i, j + 1).sc, e = vert(i + 1, j + 1).sc;
        const area = Math.abs((e[0] - a[0]) * (d[1] - b[1]) - (e[1] - a[1]) * (d[0] - b[0])) / 2;
        const n = Math.round(area * LIMITS.foliageGroups * (0.025 + 1.4 * Math.pow(c.t, 2.4)) / (cam.scale * cam.scale) + ctx.rand() - 0.5);
        const it = items[cellChunk(i + 0.5, j + 0.5)];
        for (let q = 0; q < n; q++) {
          const v = vert(i + ctx.rand(), j + ctx.rand());
          if (!v.vis) continue;
          const layers = v.t > LIMITS.tCross ? 2 : 1;
          for (let l = 0; l < layers; l++) {
            const g = base + (l ? Math.PI / 2.6 : 0) + (ctx.rand() * 2 - 1) * 0.3;
            const ux = Math.cos(g), uy = Math.sin(g), px = -uy, py = ux;
            const L = LIMITS.foliageStroke * cam.scale * (0.7 + ctx.rand() * 0.6);
            const k = 3 + Math.floor(ctx.rand() * 3);
            const gap = (widthAt(v.t) * 2.2 + 0.7) * cam.scale;
            for (let m = 0; m < k; m++) {
              const off = (m - (k - 1) / 2) * gap, sh = (ctx.rand() - 0.5) * L * 0.4;
              const cx = v.sc[0] + px * off + ux * sh, cy = v.sc[1] + py * off + uy * sh;
              it.hatch.line([[cx - ux * L * 0.5, cy - uy * L * 0.5], [cx + ux * L * 0.5, cy + uy * L * 0.5]], widthAt(v.t) * 0.75 * cam.scale, v.t);
            }
          }
          it.hatch.tones.push(v.t);
        }
      }
  }

  /** Foliage is not hatched in lines: it is covered in small leaf marks, more of them and darker where the tone is
   *  deeper, so a clump reads as leaves lit from the key. Seeded, so the same scene draws the same marks. */
  function leafMarks() {
    for (let i = 0; i < ni - 1; i++)
      for (let j = 0; j < nJ; j++) {
        const c = vert(i + 0.5, j + 0.5);
        if (!c.vis || !c.facing) continue;
        const a = vert(i, j).sc, b = vert(i + 1, j).sc, d = vert(i, j + 1).sc, e = vert(i + 1, j + 1).sc;
        const area = Math.abs((e[0] - a[0]) * (d[1] - b[1]) - (e[1] - a[1]) * (d[0] - b[0])) / 2;
        const t = c.t;
        const n = Math.round((area * LIMITS.leafMarks * (0.12 + t * t * 1.6)) + ctx.rand() - 0.5);
        const it = items[chunkOf(i + 0.5, j + 0.5)];
        for (let q = 0; q < n; q++) {
          const v = vert(i + ctx.rand(), j + ctx.rand());
          if (!v.vis) continue;
          const L = LIMITS.leafMark * ctx.cam.scale * (0.7 + ctx.rand() * 0.6);
          const g = ctx.rand() * Math.PI * 2;
          const ux = Math.cos(g), uy = Math.sin(g);
          // a little cup: two short strokes meeting, like the lower edge of a leaf seen from the side
          const p0: V2 = [v.sc[0] - ux * L, v.sc[1] - uy * L];
          const p1: V2 = [v.sc[0] + uy * L * 0.45, v.sc[1] - ux * L * 0.45];
          const p2: V2 = [v.sc[0] + ux * L, v.sc[1] + uy * L];
          it.hatch.line([p0, p1, p2], widthAt(v.t) * 0.7, v.t);
          it.hatch.tones.push(v.t);
        }
      }
  }

  // ---- paper, paint and edges per cell ------------------------------------------------------------------------
  const fills: string[][] = items.map(() => []);
  const backing: string[] = [], backDepth: number[] = [];
  const edges: string[][] = items.map(() => []);
  const sil: string[][] = items.map(() => []);
  const cellFacing: boolean[][] = [];
  for (let i = 0; i < ni - 1; i++) {
    const row: boolean[] = [];
    for (let j = 0; j < nJ; j++) {
      const a = s.N[i][colOf(j)], b = s.N[i + 1][colOf(j)], c2 = s.N[i + 1][colOf(j + 1)], d = s.N[i][colOf(j + 1)];
      const nn: V3 = [a[0] + b[0] + c2[0] + d[0], a[1] + b[1] + c2[1] + d[1], a[2] + b[2] + c2[2] + d[2]];
      const pts = [s.P[i][colOf(j)], s.P[i + 1][colOf(j)], s.P[i + 1][colOf(j + 1)], s.P[i][colOf(j + 1)]];
      // under the ground cover: out of sight
      const buried = ctx.ground !== undefined && pts.every((q) => q[2] < ctx.ground! - 0.5);
      const facing = cam.facing(nn) && !buried;
      row.push(facing);
      if ((!facing && !s.twoSided) || buried) continue;
      // the band where the grain is handed on gets its paper laid early, behind what grows from it, so the
      // strokes of the limbs show over it and carry the trunk's lines on, and nothing further back shows through
      if (s.joinEnd && (j + 1) / nJ > 1 - s.joinEnd * 0.9) {
        backing.push(polyD(pts.map((p) => cam.P(p))));
        const cq: V3 = [0, 1, 2].map((q) => (pts[0][q] + pts[1][q] + pts[2][q] + pts[3][q]) / 4) as V3;
        backDepth.push(cam.depth(cq));
        continue;
      }
      if (s.joinStart && j / nJ < s.joinStart * 0.9) continue;
      const k = chunkOf(i + 0.5, j + 0.5);
      fills[k].push(polyD(pts.map((p) => cam.P(p))));
      const cp: V3 = [0, 1, 2].map((q) => (pts[0][q] + pts[1][q] + pts[2][q] + pts[3][q]) / 4) as V3;
      depths[k].push(cam.depth(cp));
    }
    cellFacing.push(row);
  }
  const visCell = (i: number, j: number) => {
    if (i < 0 || i >= ni - 1) return false;
    if (s.closedJ) j = ((j % nJ) + nJ) % nJ;
    if (j < 0 || j >= nJ) return false;
    return s.twoSided || cellFacing[i][j];
  };
  const seg = (bucket: string[][], pa: V3, pb: V3, fi: number, fj: number) => {
    // no outline where a part is still inside the parent it grows from
    if (s.joinStart && fj < nJ * s.joinStart * 0.9) return;
    const a = cam.P(pa), b = cam.P(pb);
    if (s.texture === 'foliage' && bucket === sil) {
      // foliage against the sky: a jagged edge of small leaf clusters, never a smooth line
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(L / (LIMITS.foliageEdge * cam.scale)));
      const nx = -(b[1] - a[1]) / (L || 1), ny = (b[0] - a[0]) / (L || 1);
      let d = `M${a[0].toFixed(1)},${a[1].toFixed(1)}`;
      for (let q = 0; q < n; q++) {
        const t0 = q / n, t1 = (q + 1) / n, tm = (t0 + t1) / 2;
        const bump = LIMITS.foliageEdge * cam.scale * (0.35 + ctx.rand() * 0.45) * (ctx.rand() < 0.5 ? 1 : -1);
        const cx = a[0] + (b[0] - a[0]) * tm + nx * bump, cy = a[1] + (b[1] - a[1]) * tm + ny * bump;
        d += `Q${cx.toFixed(1)},${cy.toFixed(1)} ${(a[0] + (b[0] - a[0]) * t1).toFixed(1)},${(a[1] + (b[1] - a[1]) * t1).toFixed(1)}`;
      }
      bucket[chunkOf(fi, fj)].push(d);
      return;
    }
    bucket[chunkOf(fi, fj)].push(`M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`);
  };
  const E = s.edges ?? {};
  for (let j = 0; j < nJ; j++) {
    if (E.i0 && visCell(0, j)) seg(edges, s.P[0][colOf(j)], s.P[0][colOf(j + 1)], 0, j + 0.5);
    if (E.i1 && visCell(ni - 2, j)) seg(edges, s.P[ni - 1][colOf(j)], s.P[ni - 1][colOf(j + 1)], ni - 1, j + 0.5);
  }
  if (!s.closedJ)
    for (let i = 0; i < ni - 1; i++) {
      if (E.j0 && visCell(i, 0)) seg(edges, s.P[i][0], s.P[i + 1][0], i + 0.5, 0);
      if (E.j1 && visCell(i, nJ - 1)) seg(edges, s.P[i][nj - 1], s.P[i + 1][nj - 1], i + 0.5, nJ);
    }
  if (s.silhouette && !s.twoSided)
    for (let i = 0; i < ni - 1; i++)
      for (let j = 0; j < nJ; j++) {
        if (s.closedJ || j + 1 < nJ)
          if (cellFacing[i][j] !== cellFacing[i][(j + 1) % nJ]) seg(sil, s.P[i][colOf(j + 1)], s.P[i + 1][colOf(j + 1)], i + 0.5, j + 1);
        if (i + 1 < ni - 1 && cellFacing[i][j] !== cellFacing[i + 1][j]) seg(sil, s.P[i + 1][colOf(j)], s.P[i + 1][colOf(j + 1)], i + 1, j + 0.5);
        if (s.closedI && i === 0 && cellFacing[0][j] !== cellFacing[ni - 2][j]) seg(sil, s.P[0][colOf(j)], s.P[0][colOf(j + 1)], 0, j + 0.5);
      }

  // paint: lines and dots in the surface's own (u, v)
  const paints: string[][] = items.map(() => []);
  const dots: string[][] = items.map(() => []);
  if (s.paint) {
    for (const pl of s.paint.lines ?? []) {
      const pts: Vert[] = [];
      for (let m = 0; m < pl.length; m++) {
        const [u0, v0] = pl[m];
        const [u1, v1] = pl[Math.min(pl.length - 1, m + 1)];
        const steps = m === pl.length - 1 ? 1 : 3;
        for (let q = 0; q < steps; q++) {
          const tq = q / steps;
          pts.push(vert((u0 + (u1 - u0) * tq) * (ni - 1), (v0 + (v1 - v0) * tq) * nJ));
        }
      }
      for (let m = 0; m < pts.length - 1; m++) {
        const a = pts[m], b = pts[m + 1];
        if (!(a.facing && b.facing)) continue;
        paints[cellChunk((a.fi + b.fi) / 2, (a.fj + b.fj) / 2)].push(`M${a.sc[0].toFixed(1)},${a.sc[1].toFixed(1)}L${b.sc[0].toFixed(1)},${b.sc[1].toFixed(1)}`);
      }
    }
    for (const d of s.paint.dots ?? []) {
      const v = vert(d.at[0] * (ni - 1), d.at[1] * nJ);
      if (!v.facing) continue;
      const r = d.r * cam.scale;
      dots[cellChunk(v.fi, v.fj)].push(`M${(v.sc[0] - r).toFixed(1)},${v.sc[1].toFixed(1)}a${r.toFixed(2)},${(r * 0.8).toFixed(2)} 0 1,0 ${(2 * r).toFixed(2)},0a${r.toFixed(2)},${(r * 0.8).toFixed(2)} 0 1,0 ${(-2 * r).toFixed(2)},0`);
    }
  }

  const w = s.weight ?? 1;
  items.forEach((it, k) => {
    it.depth = depths[k].length ? depths[k].reduce((a, b) => a + b, 0) / depths[k].length : -Infinity;
    const dn = clamp((ctx.dmax - it.depth) / span);
    const dw = 1 + LIMITS.depthWide - (LIMITS.depthWide + LIMITS.depthNarrow) * dn;
    if (fills[k].length) it.fill = `<path d="${fills[k].join('')}" fill="${pal.paper}" stroke="${pal.paper}" stroke-width="0.3" stroke-linejoin="round"/>`;
    if (paints[k].length || dots[k].length)
      it.paint = (paints[k].length ? `<path d="${paints[k].join('')}" fill="none" stroke="${pal.strong}" stroke-width="${LIMITS.paint}" stroke-linecap="round"/>` : '') +
        (dots[k].length ? `<path d="${dots[k].join('')}" fill="${pal.deep}"/>` : '');
    it.outline = (edges[k].length ? `<path d="${edges[k].join('')}" fill="none" stroke="${pal.outline}" stroke-width="${(LIMITS.edge * w * dw).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
      (sil[k].length ? `<path d="${sil[k].join('')}" fill="none" stroke="${pal.outline}" stroke-width="${(LIMITS.silhouette * w * dw).toFixed(2)}" stroke-linecap="round"/>` : '');
    const box = fills[k].length;
    it.hatch.area = box;
  });
  if (backing.length) {
    // and the open end itself, so the inside of the tube never shows as a hole between the limbs
    backing.push(polyD(s.P.map((row) => cam.P(row[nj - 1]))));
    // one diameter's worth further back than the band itself: behind the limbs' bases, in front of the far side
    const lo = backDepth.reduce((m, d) => Math.min(m, d), Infinity), hi = backDepth.reduce((m, d) => Math.max(m, d), -Infinity);
    const mean = backDepth.reduce((a, b) => a + b, 0) / backDepth.length;
    items.push({ owner, depth: mean - 2 * (hi - lo), fill: `<path d="${backing.join('')}" fill="${pal.paper}" stroke="${pal.paper}" stroke-width="0.3" stroke-linejoin="round"/>`, paint: '', hatch: new Ink(pal), shadow: new Ink(pal), outline: '' });
  }
  return items.filter((it) => it.depth > -Infinity);
}

/** Strands (grass, fur, catkins) gathered into cells for painter's order, each one tapered stroke in its hue. */
export function drawStrands(strands: Strand[], ctx: Ctx, owner: string): Item[] {
  const { cam } = ctx;
  const cells = new Map<string, Item & { sum: V3; n: number }>();
  for (const st of strands) {
    const b = st.pts[0];
    const key = `${Math.floor(b[0] / LIMITS.strandCell)},${Math.floor(b[1] / LIMITS.strandCell)},${st.hue ?? ''}`;
    let it = cells.get(key);
    if (!it) {
      const pal = hued(ctx.pal, st.hue);
      it = { owner, depth: 0, fill: '', paint: '', hatch: new Ink(pal), shadow: new Ink(pal), outline: '', sum: [0, 0, 0], n: 0 };
      cells.set(key, it);
    }
    const sc = st.pts.map((p) => cam.P(p));
    if (st.even) it.hatch.line(sc, st.w * cam.scale, st.t);
    else {
      const n = sc.length;
      for (let m = 0; m < n - 1; m++) {
        const wa = st.w * cam.scale * (1 - (1 - LIMITS.strandTip) * (m / (n - 1)));
        const wb = st.w * cam.scale * (1 - (1 - LIMITS.strandTip) * ((m + 1) / (n - 1)));
        it.hatch.seg(sc[m], sc[m + 1], wa, wb, st.t, 1);
      }
    }
    it.hatch.tones.push(st.t);
    it.sum = [it.sum[0] + b[0], it.sum[1] + b[1], it.sum[2] + b[2]];
    it.n++;
  }
  return [...cells.values()].map((it) => ({ ...it, depth: cam.depth([it.sum[0] / it.n, it.sum[1] / it.n, it.sum[2] / it.n]) }));
}
