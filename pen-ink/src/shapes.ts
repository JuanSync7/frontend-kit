// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Shapes every part is built from, each a surface grid: flat faces, boxes, turned forms, tubes and petal-like
 *  blades. A shape says which side is outside and which way its strokes run; the look comes from the kernel. */
import { grid, quad, type Surface, type SurfaceOpts } from './surface.ts';
import { add, aim, apply, cross, dot, len, mul, norm, sub, type V3 } from './vec.ts';

/** Flip a surface's normals if they point away from `outward` (a direction, or a function of the point). */
export function orient(s: Surface, outward: V3 | ((p: V3) => V3)): Surface {
  const p = s.P[s.P.length >> 1][s.P[0].length >> 1], n = s.N[s.N.length >> 1][s.N[0].length >> 1];
  const want = typeof outward === 'function' ? outward(p) : outward;
  if (dot(n, want) >= 0) return s;
  return { ...s, N: s.N.map((r) => r.map((v) => [-v[0], -v[1], -v[2]] as V3)) };
}

/** A box w x d x h with one corner at the origin. Walls hatch upward (a stroke wide at the floor, a point at the
 *  top: the flat-face look), the top and bottom along x. */
export function box(name: string, w: number, d: number, h: number, opts: SurfaceOpts = {}): Surface[] {
  const c = (x: number, y: number, z: number): V3 => [x * w, y * d, z * h];
  return [
    orient(quad(`${name}.top`, c(0, 0, 1), c(0, 1, 1), c(1, 1, 1), c(1, 0, 1), opts), [0, 0, 1]),
    orient(quad(`${name}.bottom`, c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0), opts), [0, 0, -1]),
    orient(quad(`${name}.x0`, c(0, 1, 0), c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), { taper: 'lin', ...opts }), [-1, 0, 0]),
    orient(quad(`${name}.x1`, c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1), { taper: 'lin', ...opts }), [1, 0, 0]),
    orient(quad(`${name}.y0`, c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1), { taper: 'lin', ...opts }), [0, -1, 0]),
    orient(quad(`${name}.y1`, c(1, 1, 0), c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), { taper: 'lin', ...opts }), [0, 1, 0]),
  ];
}

/** Resample a profile [r, z][] by arc length to n points: u along the result is a fraction of its length. */
export function resample(profile: [number, number][], n: number): [number, number][] {
  const L = [0];
  for (let i = 1; i < profile.length; i++)
    L.push(L[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const total = L[L.length - 1];
  const out: [number, number][] = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * total;
    while (k < L.length - 2 && L[k + 1] < s) k++;
    const t = (s - L[k]) / (L[k + 1] - L[k] || 1);
    out.push([profile[k][0] + (profile[k + 1][0] - profile[k][0]) * t, profile[k][1] + (profile[k + 1][1] - profile[k][1]) * t]);
  }
  return out;
}

/** A turned form: profile [r, z][] (bottom to top) swept round Z. Strokes run round it (j); ni along the profile.
 *  inner: the inside wall (normals inward). */
export function revolve(name: string, profile: [number, number][], ni: number, nj: number, opts: SurfaceOpts & { inner?: boolean } = {}): Surface {
  const { inner, ...rest } = opts;
  const pr = resample(profile, ni);
  const s = grid(name, ni, nj, (u, v) => {
    const x = Math.max(0, Math.min(ni - 1, u * (ni - 1))), k = Math.min(ni - 2, Math.floor(x)), t = x - k;
    const r = pr[k][0] + (pr[k + 1][0] - pr[k][0]) * t, z = pr[k][1] + (pr[k + 1][1] - pr[k][1]) * t;
    const a = v * Math.PI * 2;
    return [r * Math.cos(a), r * Math.sin(a), z];
  }, { closedJ: true, silhouette: !inner, cross: true, ...rest });
  return orient(s, (p) => (inner ? [-p[0], -p[1], 0] : [p[0], p[1], 0]));
}

/** A tube along a path (stems, stamens): strokes run along it (j), round it along i, its two sides inked where it
 *  turns from the viewer. */
export function tube(name: string, path: V3[], r: (s: number) => number, ni = 9, opts: SurfaceOpts = {}): Surface {
  const n = path.length;
  const tangent = (i: number) => norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
  // frames carried along the path without twisting (each one the last, turned onto the new tangent's plane), so a
  // bending tube never flips inside out at a bend and leaves a pale ring
  const t0 = tangent(0);
  let a: V3 = norm(cross(Math.abs(t0[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], t0));
  const frames: [V3, V3][] = [];
  for (let i = 0; i < n; i++) {
    const t = tangent(i);
    const pa = sub(a, mul(t, dot(a, t)));
    a = len(pa) > 1e-6 ? norm(pa) : norm(cross(Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], t));
    frames.push([a, cross(t, a)]);
  }
  const at = (s: number): [V3, V3, V3] => {
    const x = Math.max(0, Math.min(n - 1, s * (n - 1))), k = Math.min(n - 2, Math.floor(x)), t = x - k;
    const lerp3 = (p: V3, q: V3): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    return [lerp3(path[k], path[k + 1]), lerp3(frames[k][0], frames[k + 1][0]), lerp3(frames[k][1], frames[k + 1][1])];
  };
  const s = grid(name, ni, n, (u, v) => {
    const [c, a, b] = at(v);
    const ang = u * Math.PI * 2, rr = r(v);
    return add(c, add(mul(a, Math.cos(ang) * rr), mul(b, Math.sin(ang) * rr)));
  }, { closedI: true, silhouette: true, cross: false, chunks: [1, Math.max(1, Math.round(n / 8))], weight: 0.7, ...opts });
  return orient(s, (p) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i < n; i++) { const d = len(sub(p, path[i])); if (d < bd) { bd = d; best = i; } }
    return sub(p, path[best]);
  });
}

export interface BladeSpec {
  /** Length and the widest half-width. */
  length: number;
  width: number;
  /** Half-width along the blade, s in [0, 1] (0 at the base), as a fraction of `width`. */
  shape: (s: number) => number;
  /** Angle from the axis at the base, and how much more it opens by the tip (radians; past pi/2 it curls back). */
  open: number;
  curl: number;
  /** How far the sides cup toward the axis (0 flat, 1 deep), and a fold along the middle (a leaf's V). */
  cup: number;
  fold?: number;
  /** Where round the axis it stands (radians) and how far out its base sits. */
  phi: number;
  base: number;
  /** Lift of the base along the axis. */
  lift?: number;
  /** A sideways twist toward the tip (radians), so petals overlap like a rose's. */
  twist?: number;
}

/** A petal or a leaf blade round a head's axis (+Z), seen from both sides. Strokes run along it (j from base to
 *  tip), like veins. */
export function blade(name: string, b: BladeSpec, ni = 7, nj = 10, opts: SurfaceOpts = {}): Surface {
  // centreline in the meridian plane, integrated from the base
  const M = 40;
  const cl: [number, number, number][] = [[b.base, b.lift ?? 0, b.open]];
  for (let k = 1; k <= M; k++) {
    const s = k / M;
    const beta = b.open + b.curl * s * s;
    const [r, z] = cl[k - 1];
    cl.push([r + (Math.sin(beta) * b.length) / M, z + (Math.cos(beta) * b.length) / M, beta]);
  }
  const at = (s: number) => {
    const x = s * M, k = Math.min(M - 1, Math.floor(x)), t = x - k;
    return [0, 1, 2].map((q) => cl[k][q] + (cl[k + 1][q] - cl[k][q]) * t) as [number, number, number];
  };
  return grid(name, ni, nj, (u, v) => {
    const w = u * 2 - 1, s = v;
    const [r, z, beta] = at(s);
    const phi = b.phi + (b.twist ?? 0) * s * w * 0.5;
    const er: V3 = [Math.cos(phi), Math.sin(phi), 0], ep: V3 = [-Math.sin(b.phi), Math.cos(b.phi), 0];
    const hw = b.width * Math.max(0, b.shape(s));
    // outward normal of the centreline in its meridian plane; the sides cup toward the inside
    const nrz: V3 = add(mul(er, Math.cos(beta)), [0, 0, -Math.sin(beta)]);
    const cupOff = -b.cup * w * w * hw + (b.fold ?? 0) * Math.abs(w) * hw;
    return add(add(add(mul(er, r), [0, 0, z]), mul(ep, w * hw)), mul(nrz, cupOff));
  }, { twoSided: true, edges: { i0: true, i1: true, j1: true }, taper: 'ends', weight: 0.75, chunks: [1, 1], ...opts });
}

/** Turn a head built round +Z so its axis points along dir, and move it to at. */
export function aimed(ss: Surface[], dir: V3, at: V3): Surface[] {
  const m = aim(norm(dir));
  return ss.map((s) => ({
    ...s,
    P: s.P.map((r) => r.map((p) => add(apply(m, p), at))),
    N: s.N.map((r) => r.map((n) => apply(m, n))),
  }));
}
