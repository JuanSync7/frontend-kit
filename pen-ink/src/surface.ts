// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** The one primitive: a surface as a grid of points. Strokes run along j (the second index) and step along i, so a
 *  part chooses the stroke direction by how it lays out its grid: along a petal, around a vase, up a wall. */
import { add, apply, cross, len, norm, sub, type M3, type V3 } from './vec.ts';

/** Decoration painted on a surface, in its own (u, v) in [0, 1] x [0, 1], u along i and v along j. */
export interface Paint {
  lines?: [number, number][][];
  dots?: { at: [number, number]; r: number }[];
}

export interface Surface {
  name: string;
  /** Points [i][j] and outward normals [i][j], in the part's own frame until placed. */
  P: V3[][];
  N: V3[][];
  /** Seen from both sides (a petal, a leaf): the back reads a little darker. */
  twoSided?: boolean;
  /** j runs all the way round (a vase): the last column joins the first. */
  closedJ?: boolean;
  /** i runs all the way round (a stem), its last row repeating the first: inked where it turns away. */
  closedI?: boolean;
  /** How pale the material is, 0..1: a white petal reflects more than a green leaf, so its tone is scaled by
   *  (1 - pale). A fact of the material, never a look setting. */
  pale?: number;
  /** A fact of the geometry that darkens it, such as the inside of a mouth. Never a look setting. */
  occluded?: number;
  /** Cross hatching allowed where the tone passes tCross (default true). */
  cross?: boolean;
  /** 'lin': each stroke wide at j = 0 narrowing to a point at the end, the flat-face look; 'ends': taper both ends. */
  taper?: 'lin' | 'ends';
  /** The far end (j1) hands its grain on to parts that grow out of it (a trunk to its limbs): over this share of
   *  j the strokes end one by one, thinning to a point, and no paper is laid, so the lines of the parts that grow
   *  from it carry on from them instead of starting at a seam. */
  joinEnd?: number;
  /** The near end (j0) grows out of a parent and takes its grain on (a limb from the trunk): over this share of j
   *  the strokes start one by one, thin at first, with no paper or outline, inside the parent. */
  joinStart?: number;
  /** Which grid borders are real edges to ink. */
  edges?: { i0?: boolean; i1?: boolean; j0?: boolean; j1?: boolean };
  /** Ink where the surface turns away from the viewer (curved closed surfaces). */
  silhouette?: boolean;
  /** Outline and stroke weight multipliers. */
  weight?: number;
  ink?: number;
  /** Flat: it can receive cast shadows. */
  planar?: boolean;
  paint?: Paint;
  /** Pieces along i and j for painter's order (curved surfaces that other things sit inside or in front of). */
  chunks?: [number, number];
  /** The material's colour, a key of HUES (leaf, bark, grass ...). None: ink. */
  hue?: string;
  /** How dark the material is in full light, 0..1 (green grass, bark): a fact of the material, like pale. */
  dark?: number;
  /** leaves: small leaf marks by tone; foliage: the engraver's groups of short parallel strokes, with a jagged
   *  edge against the sky. Either instead of hatched lines. */
  texture?: 'leaves' | 'foliage';
  /** A clump this surface belongs to (a leaf in a crown): its tone follows the way out of the clump. */
  clump?: { centre: V3; radius: number };
}

/** A line with width in the world (a grass blade, a hair of fur, a catkin): inked as one tapered stroke. */
export interface Strand {
  pts: V3[];
  /** Half-width at the base, in screen units at scale 1. */
  w: number;
  /** Tone, 0..1. */
  t: number;
  hue?: string;
  /** Stroked at an even width instead of tapered (grass by the thousand, to keep the drawing small). */
  even?: boolean;
}

export const placeStrand = (s: Strand, m: M3, at: V3): Strand => ({ ...s, pts: s.pts.map((p) => add(apply(m, p), at)) });

export type SurfaceOpts = Omit<Surface, 'name' | 'P' | 'N'> & { flip?: boolean };

/** A surface from f(u, v), u and v in [0, 1]. ni x nj samples (with closedJ, v runs [0, 1) and wraps). Normals come
 *  from the grid itself, oriented by `flip`; the part says which side is outside. */
export function grid(name: string, ni: number, nj: number, f: (u: number, v: number) => V3, opts: SurfaceOpts = {}): Surface {
  const { flip, ...rest } = opts;
  const vj = (j: number) => (rest.closedJ ? j / nj : j / (nj - 1));
  const P: V3[][] = [];
  for (let i = 0; i < ni; i++) {
    const row: V3[] = [];
    for (let j = 0; j < nj; j++) row.push(f(i / (ni - 1), vj(j)));
    P.push(row);
  }
  const N: V3[][] = [];
  const h = 1e-3;
  for (let i = 0; i < ni; i++) {
    const row: V3[] = [];
    for (let j = 0; j < nj; j++) {
      const u = i / (ni - 1), v = vj(j);
      const du = sub(f(Math.min(1, u + h), v), f(Math.max(0, u - h), v));
      const dv = sub(f(u, rest.closedJ ? v + h : Math.min(1, v + h)), f(u, rest.closedJ ? v - h : Math.max(0, v - h)));
      let n = cross(du, dv);
      if (len(n) < 1e-12) n = [0, 0, 1];
      n = norm(n);
      row.push(flip ? [-n[0], -n[1], -n[2]] : n);
    }
    N.push(row);
  }
  return { name, P, N, ...rest };
}

/** A flat four-cornered face a, b, c, d (in order round it). Strokes run from edge a-b toward edge d-c
 *  ... that is along j from a to d; its normal follows the right-hand rule a -> b -> d. */
export function quad(name: string, a: V3, b: V3, c: V3, d: V3, opts: SurfaceOpts = {}): Surface {
  return grid(name, 2, 2, (u, v) => {
    const ab = add(a, [(b[0] - a[0]) * u, (b[1] - a[1]) * u, (b[2] - a[2]) * u]);
    const dc = add(d, [(c[0] - d[0]) * u, (c[1] - d[1]) * u, (c[2] - d[2]) * u]);
    return add(ab, [(dc[0] - ab[0]) * v, (dc[1] - ab[1]) * v, (dc[2] - ab[2]) * v]);
  }, { planar: true, edges: { i0: true, i1: true, j0: true, j1: true }, ...opts });
}

/** Move a surface into the world: rotate by m, then shift by at. */
export function place(s: Surface, m: M3, at: V3): Surface {
  return {
    ...s,
    P: s.P.map((row) => row.map((p) => add(apply(m, p), at))),
    N: s.N.map((row) => row.map((n) => apply(m, n))),
  };
}

export const bounds = (ss: Surface[]): [V3, V3] => {
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const s of ss) for (const row of s.P) for (const p of row)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[k]);
      hi[k] = Math.max(hi[k], p[k]);
    }
  return [lo, hi];
};
