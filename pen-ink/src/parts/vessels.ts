// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Turned vessels with painted patterns. A pattern is drawn in the vessel's own (u, v), so it wraps the form and
 *  turns with it, and the hatching shades over it like light over glaze. */
import { definePart, type Anchor } from '../part.ts';
import { resample, revolve } from '../shapes.ts';
import type { Paint } from '../surface.ts';

/** A baluster vase: foot, full belly, shoulder, narrow neck, flared lip. Radii and heights in world units. */
export function vaseProfile(h: number, belly: number): [number, number][] {
  const k = h / 258, b = belly / 74;
  return [
    [34, 0], [36, 3], [35.5, 7], [31, 10], [34, 13], [44, 22], [58, 42], [70, 70], [74 * b, 98], [73 * b, 118],
    [66 * b, 146], [54, 170], [40, 192], [31, 210], [28.5, 226], [30, 238], [35, 248], [42, 255], [44, 258],
  ].map(([r, z]) => [r * Math.min(1.25, Math.max(0.8, k)), z * k] as [number, number]);
}

const NI = 64;

/** u (fraction along the profile) at height z, on the outer profile. */
function uAt(profile: [number, number][], z: number): number {
  const pr = resample(profile, NI);
  for (let i = 0; i < NI - 1; i++) {
    const [, z0] = pr[i], [, z1] = pr[i + 1];
    if ((z0 - z) * (z1 - z) <= 0 && z0 !== z1) return (i + (z - z0) / (z1 - z0)) / (NI - 1);
  }
  return z <= pr[0][1] ? 0 : 1;
}

/** A painted design: rings, a key-fret band on the shoulder, a lotus band on the belly, flutes on the neck and a
 *  wave band at the foot, each repeated a whole number of times round. */
export function vasePattern(profile: [number, number][], h: number): Paint {
  const k = h / 258;
  const u = (z: number) => uAt(profile, z * k);
  const lines: [number, number][][] = [];
  const dots: Paint['dots'] = [];
  const ring = (z: number) => {
    const uu = u(z);
    const pl: [number, number][] = [];
    for (let i = 0; i <= 96; i++) pl.push([uu, i / 96]);
    lines.push(pl);
  };
  for (const z of [16, 34, 38, 128, 132, 148, 168, 172, 196, 236]) ring(z);
  // key fret (meander) between z 148 and 168, 18 repeats
  {
    const n = 18, u0 = u(151), u1 = u(165);
    const path: [number, number][] = [];
    const unit: [number, number][] = [[0, 0], [0, 1], [0.75, 1], [0.75, 0.25], [0.35, 0.25], [0.35, 0.62], [0.52, 0.62], [0.52, 0.45]];
    for (let r = 0; r < n; r++) {
      for (const [x, y] of unit) path.push([u0 + (u1 - u0) * y, (r + x) / n]);
      const nx = (r + 1) / n;
      lines.push(path.splice(0));
      lines.push([[u0, (r + 0) / n], [u0, nx]]);
    }
  }
  // lotus band between z 40 and 126: pointed petals, each with a middle vein, dots between
  {
    const n = 11, ub = u(42), ut = u(124);
    for (let r = 0; r < n; r++) {
      const c = (r + 0.5) / n, hw = 0.42 / n;
      const pet: [number, number][] = [];
      for (let q = 0; q <= 16; q++) {
        const t = q / 16;
        const x = Math.sin(Math.PI * t) ** 0.85;
        pet.push([ub + (ut - ub) * t, c - hw * x]);
      }
      for (let q = 16; q >= 0; q--) {
        const t = q / 16;
        const x = Math.sin(Math.PI * t) ** 0.85;
        pet.push([ub + (ut - ub) * t, c + hw * x]);
      }
      lines.push(pet);
      lines.push([[ub + (ut - ub) * 0.12, c], [ub + (ut - ub) * 0.82, c]]);
      // inner outline, smaller, for a double-lined petal
      const inner: [number, number][] = [];
      for (let q = 2; q <= 14; q++) inner.push([ub + (ut - ub) * (q / 16), c - hw * 0.62 * Math.sin((Math.PI * q) / 16)]);
      lines.push(inner);
      const inner2: [number, number][] = [];
      for (let q = 2; q <= 14; q++) inner2.push([ub + (ut - ub) * (q / 16), c + hw * 0.62 * Math.sin((Math.PI * q) / 16)]);
      lines.push(inner2);
      dots.push({ at: [ub + (ut - ub) * 0.78, r / n], r: 1.7 });
      dots.push({ at: [ub + (ut - ub) * 0.62, r / n], r: 1.2 });
    }
  }
  // flutes on the neck
  {
    const n = 28, u0 = u(198), u1 = u(234);
    for (let r = 0; r < n; r++) lines.push([[u0, r / n], [u1, r / n]]);
  }
  // running wave at the foot, between z 18 and 32
  {
    const n = 14, u0 = u(19), u1 = u(31);
    const pl: [number, number][] = [];
    for (let i = 0; i <= n * 24; i++) {
      const t = i / (n * 24);
      const y = 0.5 + 0.5 * Math.sin(t * n * Math.PI * 2);
      pl.push([u0 + (u1 - u0) * y, t]);
    }
    lines.push(pl);
  }
  return { lines, dots };
}

export const VASE = definePart({
  id: 'vase',
  name: 'Baluster vase',
  depicts: 'A turned vase with a foot, a full belly, a narrow neck and a flared lip, painted with a key fret, a lotus band, neck flutes and a wave at the foot',
  labels: ['vase', 'vessel', 'urn', 'jar', 'pot', 'pottery', 'ceramic'],
  category: 'vessel',
  stands: 'floor',
  joins: [{ rel: 'stands on', to: ['ground', 'top'] }, { rel: 'rests on', to: ['ground', 'top'] }],
  offers: ['inside', 'rim'],
  details: ['a vase holds water: stems stand in it and go down out of sight, they never start at the lip'],
  params: {
    height: { default: 258, min: 120, max: 600, means: 'world units, foot to lip' },
    belly: { default: 74, min: 50, max: 95, means: 'widest radius, world units at the default height' },
    pattern: { default: true, means: 'paint the design on it' },
  },
  build: ({ height, belly, pattern }) => {
    const pr = vaseProfile(height, belly);
    const outer = revolve('vase.outer', pr, NI, 96, { paint: pattern ? vasePattern(pr, height) : undefined, edges: { i1: true } });
    // the inside: a wall a few units in from the outer one, from the lip down the neck to the floor, so what
    // stands in the vase goes down into it and out of sight
    const top = pr[pr.length - 1];
    const wall = 4;
    const floorZ = pr[0][1] + 12 * (height / 258);
    const innerPr: [number, number][] = [[0.5, floorZ]];
    for (const [r, z] of resample(pr, 40)) if (z > floorZ + 2 && z < top[1] - 1) innerPr.push([Math.max(1, r - wall), z]);
    innerPr.push([top[0] - 3, top[1]]);
    const inner = revolve('vase.inner', innerPr, 40, 96, { inner: true, occluded: 0.3, cross: true, edges: { i1: true } });
    // the lip's top: a narrow flat ring
    const lip = revolve('vase.lip', [[top[0] - 3, top[1]], [top[0], top[1]]], 2, 96, { cross: false, silhouette: false, edges: {} });
    // the hollow's radius at a height: the outer wall less its thickness
    const rIn = (z: number) => {
      for (let i = 0; i < pr.length - 1; i++) {
        const [r0, z0] = pr[i], [r1, z1] = pr[i + 1];
        if (z >= z0 && z <= z1) return Math.max(1, r0 + ((r1 - r0) * (z - z0)) / (z1 - z0 || 1) - wall);
      }
      return top[0] - 3;
    };
    const anchors: Anchor[] = [
      // what stands in the vase stands on its floor
      { kind: 'inside', at: (w) => ({ p: [w.at?.[0] ?? 0, w.at?.[1] ?? 0, floorZ], out: [0, 0, 1] }) },
      { kind: 'rim', at: (w) => { const g = (((w.around ?? 0) + 45) * Math.PI) / 180; return { p: [Math.cos(g) * (top[0] - 1.5), Math.sin(g) * (top[0] - 1.5), top[1]], out: [Math.cos(g), Math.sin(g), 0] }; } },
    ];
    const cavity = { floor: floorZ, rim: top[1], radius: rIn };
    return { anchors, cavity, surfaces: [outer, inner, { ...lip, N: lip.N.map((r) => r.map(() => [0, 0, 1] as [number, number, number])) }] };
  },
});
