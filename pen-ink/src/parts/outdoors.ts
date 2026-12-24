// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Out of doors: an oak that builds itself from the ground up (roots, trunk, limbs, branches, twigs, leaves), a
 *  meadow of grass, a bird hole, and animals that sit, stand and perch: a rabbit, a red squirrel and a songbird.
 *  Each part is put together in the vocabulary's own relations and says so in its structure, and lists what a
 *  drawing of it most often misses. */
import { alongPath } from '../anchor.ts';
import { LIMITS } from '../limits.ts';
import { definePart, type Anchor } from '../part.ts';
import { tube } from '../shapes.ts';
import { grid, type Strand, type Surface, type SurfaceOpts } from '../surface.ts';
import { add, apply, bezier, cross, len, mul, norm, rng, rotation, sub, type M3, type V3 } from '../vec.ts';

const rad = (d: number) => (d * Math.PI) / 180;

/** An ellipsoid with radii r about c, turned by m: closed, outlined where it turns away. */
function ellipsoid(name: string, c: V3, r: V3, m: M3 = rotation(), opts: SurfaceOpts = {}): Surface {
  const s = grid(name, 9, 18, (u, v) => {
    const th = u * Math.PI, ph = v * Math.PI * 2;
    return add(c, apply(m, [r[0] * Math.sin(th) * Math.cos(ph), r[1] * Math.sin(th) * Math.sin(ph), r[2] * Math.cos(th)]));
  }, { closedJ: true, silhouette: true, cross: true, chunks: [1, 1], weight: 0.8, ...opts });
  const mid = s.P[4][4], n = s.N[4][4];
  const out = sub(mid, c);
  return n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0 ? s : { ...s, N: s.N.map((row) => row.map((q) => [-q[0], -q[1], -q[2]] as V3)) };
}

/** A thin flat blade from base b along d, half-width hw(s) across `side`, bending by `bend` along `normal`. */
function sheet(name: string, b: V3, d: V3, L: number, hw: (s: number) => number, up: V3, bend: number, ni: number, opts: SurfaceOpts = {}): Surface {
  const side = norm(cross(d, up));
  const nrm = norm(cross(side, d));
  return grid(name, ni, 3, (u, v) => add(add(add(b, mul(d, u * L)), mul(side, (v * 2 - 1) * hw(u))), mul(nrm, bend * u * u * L)),
    { twoSided: true, edges: { j0: true, j1: true }, taper: 'ends', chunks: [1, 1], weight: 0.6, cross: false, ...opts });
}

const dark = (name: string, c: V3, r: number): Surface => ellipsoid(name, c, [r, r, r], rotation(), { hue: 'blackbird', occluded: 0.6, weight: 0.5, cross: false });

// ---- the oak ---------------------------------------------------------------------------------------------------

/** One bough: a crooked run of segments from `from` along `dir`, turning at elbows, thinning as it goes. Children
 *  leave it at the elbows; its ends carry the foliage. */
interface Bough { pts: V3[]; r: (s: number) => number; depth: number; join: number }

/** Round off a path's corners (Chaikin), so an elbow bends instead of kinking the tube into a ring. */
function smoothPath(pts: V3[], times: number): V3[] {
  let out = pts;
  for (let t = 0; t < times; t++) {
    const next: V3[] = [out[0]];
    for (let i = 0; i < out.length - 1; i++) next.push(add(mul(out[i], 0.75), mul(out[i + 1], 0.25)), add(mul(out[i], 0.25), mul(out[i + 1], 0.75)));
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

export const OAK = definePart({
  id: 'oak',
  name: 'Oak tree',
  depicts: 'A mature English oak grown in the open: a short massive trunk dividing low into a few huge crooked limbs that spread wide, and a broad rounded crown of foliage masses with sky between them',
  labels: ['oak', 'tree', 'english oak', 'quercus', 'woodland', 'park tree'],
  category: 'tree',
  stands: 'floor',
  joins: [{ rel: 'grows from', to: ['ground'] }],
  offers: ['trunk', 'branch'],
  details: [
    'a short, massive trunk that divides low into a few huge limbs (RBG Victoria: trunk dividing low, branches massive and wide-spreading)',
    'the limbs are crooked, bending at elbows, and spread wide: the crown is broad and rounded, about as wide as the tree is tall or wider',
    'the crown is open: large branches show between the foliage masses, and the outline against the sky is jagged, never smooth',
    'the foliage hangs in masses carried by the boughs: domed and lit on top, dark and flatter underneath, the far masses darker than the near',
    'grey-brown bark, deeply fissured in long vertical ridges; the trunk flares where it meets the ground',
    'spring: catkins hang among fresh leaves; the crown is a little thinner than in summer',
  ],
  identity: {
    crownWidthToHeight: { min: 0.9, max: 1.8, means: 'a broad, rounded crown, about as wide as the tree is tall or wider (Forestry England, Woodland Trust, RHS: broad and spreading)' },
    trunkToHeight: { min: 0.14, max: 0.32, means: 'a short trunk that divides low into massive limbs (RBG Victoria; Morton Arboretum: a short trunk)' },
    masses: { min: 5, max: 26, means: 'a crown of a handful of large masses with sky between, not one ball and not a cloud of small ones' },
    grainTurn: { min: 0, max: 40, means: 'degrees a bough has turned from its parent where it comes out of the bark: wood grain runs on from the trunk into every limb, so the strokes carry across the fork without a seam' },
  },
  params: {
    height: { default: 900, min: 200, max: 3000, means: 'ground to the crown top, world units (cm)' },
    spread: { default: 1.15, min: 0.7, max: 1.8, means: 'crown width as a fraction of the height' },
    trunk: { default: 0, min: 0, max: 300, means: 'trunk radius; 0 takes 5.5% of the height' },
    limbs: { default: 5, min: 3, max: 7, means: 'massive limbs from where the trunk divides' },
    season: { default: 'summer', means: 'spring, summer, autumn or winter' },
    seed: { default: 5, min: 0, max: 9999, means: 'which oak: the same seed grows the same tree' },
  },
  build: (p) => {
    const R = rng(p.seed), H = p.height, Rt = p.trunk || H * 0.055;
    const jit = (a: number) => (R() * 2 - 1) * a;
    const surfaces: Surface[] = [];
    const strands: Strand[] = [];
    const anchors: Anchor[] = [];
    const spring = p.season === 'spring', bare = p.season === 'winter';
    const bark = { hue: 'bark', dark: 0.12 };

    // the trunk: short and massive, a little lean, flaring at the foot, dividing at about a quarter of the height
    const Ht = H * (0.22 + jit(0.03));
    const lean: V3 = [jit(0.06) * Ht, jit(0.06) * Ht, 0];
    const trunkPts = bezier([[0, 0, 0], [0, 0, Ht * 0.45], add([0, 0, Ht * 0.8], mul(lean, 0.5)), add([0, 0, Ht], lean)], 16);
    const rT = (s: number) => Rt * (1 - 0.18 * s) * (1 + 0.38 * Math.pow(1 - s, 3));
    // bark: long vertical fissures broken into ridges; the limbs carry the same fissures on along their length
    const fissures = (count: number): [number, number][][] => {
      const out: [number, number][][] = [];
      for (let k = 0; k < count; k++) {
        // a fissure never crosses the seam at u = 0/1, or its points would wrap and draw a ring round the limb
        const u0 = Math.min(0.993, Math.max(0.007, k / count + jit(0.006) + 0.5 / count));
        let v = R() * 0.06;
        while (v < 1) {
          const L = 0.07 + R() * 0.16;
          const seg: [number, number][] = [];
          for (let q = 0; q <= 5; q++) {
            const vv = Math.min(1, v + (L * q) / 5);
            seg.push([u0 + 0.005 * Math.sin(vv * 23 + k * 1.7), vv]);
          }
          out.push(seg);
          v += L + 0.01 + R() * 0.03;
        }
      }
      return out;
    };
    const furrows: [number, number][][] = [];
    for (let k = 0; k < 34; k++) {
      const u0 = Math.min(0.975, Math.max(0.007, k / 34 + jit(0.006) + 0.5 / 34));
      let v = R() * 0.06;
      while (v < 1) {
        const L = 0.07 + R() * 0.16;
        const seg: [number, number][] = [];
        for (let q = 0; q <= 5; q++) {
          const vv = Math.min(1, v + (L * q) / 5);
          seg.push([u0 + 0.005 * Math.sin(vv * 23 + k * 1.7), vv]);
        }
        furrows.push(seg);
        if (R() < 0.3) furrows.push([[u0, v + L], [u0 + 0.018, v + L + 0.01]]);
        v += L + 0.01 + R() * 0.03;
      }
    }
    // the trunk is drawn up to the fork, where the limbs take over its grain; above that the limbs' own bases are the trunk
    const zFork = Ht - Rt * 0.6;
    const kFork = trunkPts.findIndex((q) => q[2] >= zFork);
    const trunkDrawn = [...trunkPts.slice(0, kFork), trunkPts[kFork - 1] && trunkPts[kFork] ? add(trunkPts[kFork - 1], mul(sub(trunkPts[kFork], trunkPts[kFork - 1]), (zFork - trunkPts[kFork - 1][2]) / (trunkPts[kFork][2] - trunkPts[kFork - 1][2] || 1))) : trunkPts[kFork]];
    const sFork = (kFork - 1) / (trunkPts.length - 1);
    const rTd = (s: number) => rT(s * sFork);
    // the furrows stop below the band where the trunk hands its grain on, so they never bunch at the fork
    const joinEnd = (Rt * 0.5) / zFork;
    const furrowsBelow = furrows.map((f) => f.filter((q) => q[1] < 1 - joinEnd)).filter((f) => f.length >= 2);
    surfaces.push(tube('oak.trunk', trunkDrawn, rTd, 20, { ...bark, cross: false, chunks: [4, 3], weight: 1.1, paint: { lines: furrowsBelow }, joinEnd }));
    anchors.push(alongPath('trunk', trunkPts, rT));
    // the boughs: a few massive limbs from where the trunk divides, each crooked, each dividing again twice
    const boughs: Bough[] = [];
    const ends: { p: V3; d: V3 }[] = [];
    const crownW = H * p.spread;
    // Every bough leaves its parent along the parent's own grain and only then bends away, so its strokes carry on
    // from the parent's without a seam: wood is one piece of fibre from the trunk to the twig ends.
    let grainTurn = 0;
    const grow = (from: V3, along: V3, dir: V3, L: number, r0: number, depth: number, inside: number) => {
      const segs = depth === 0 ? 4 : 3;
      let d = norm(dir);
      // the collar: out of the parent along its grain, turning into the bough's own way
      const Lb = Math.max(r0 * 3, L * 0.2);
      const collar = bezier([from, add(from, mul(along, Lb * 0.5)), add(from, add(mul(along, Lb * 0.45), mul(d, Lb * 0.45))), add(from, add(mul(along, Lb * 0.4), mul(d, Lb)))], 8);
      const pts: V3[] = [...collar];
      let at = collar[collar.length - 1];
      const elbows: { at: V3; d: V3; s: number }[] = [];
      for (let k = 0; k < segs; k++) {
        // an elbow: turn sideways and a little up or down, the way oak limbs zig-zag
        const side = norm(cross(d, [0, 0, 1]));
        d = norm(add(add(d, mul(side, jit(0.45))), [0, 0, jit(0.25) + (depth === 0 ? 0.05 : 0.1)]));
        const seg = ((L - Lb * 0.6) / segs) * (0.8 + R() * 0.4);
        for (let q = 1; q <= 4; q++) pts.push(add(at, mul(d, (seg * q) / 4)));
        at = add(at, mul(d, seg));
        elbows.push({ at, d, s: (k + 1) / segs });
      }
      const r = (s: number) => r0 * (1 - 0.82 * s) + (depth === 2 ? 0.8 : 1.5);
      const path = smoothPath(pts, 2);
      // the share of the path (by point, as the tube is parametrised) that is still inside the parent
      let run = 0, kIn = 0;
      for (let q = 1; q < path.length && run < inside; q++) { run += len(sub(path[q], path[q - 1])); kIn = q; }
      boughs.push({ pts: path, r, depth, join: kIn / (path.length - 1) });
      // how far the bough has turned from its parent's grain where it comes out of the parent's bark: past this a
      // fork reads as two tubes stuck together, because the strokes cannot carry across it
      const te = norm(sub(path[Math.min(path.length - 1, kIn + 1)], path[kIn]));
      grainTurn = Math.max(grainTurn, (Math.acos(Math.max(-1, Math.min(1, te[0] * along[0] + te[1] * along[1] + te[2] * along[2]))) * 180) / Math.PI);
      if (depth === 2) { ends.push({ p: at, d }); return; }
      for (const e of elbows) {
        for (let c = 0; c < 2; c++) {
          if (e.s < 0.3 && depth === 0) continue;
          const side = norm(cross(e.d, [0, 0, 1]));
          const cd = norm(add(add(e.d, mul(side, (c ? 1 : -1) * (0.6 + R() * 0.5))), [0, 0, 0.2 + jit(0.25)]));
          // start a little back inside the parent, on its axis, so the child grows out of it
          grow(sub(e.at, mul(e.d, r(e.s) * 1.2)), e.d, cd, L * (0.42 - 0.12 * e.s) * (depth === 0 ? 1 : 0.8), r(e.s) * 0.62, depth + 1, r(e.s) * 1.1);
        }
      }
      ends.push({ p: at, d });
    };
    const trunkTop = trunkPts[trunkPts.length - 1];
    const trunkUp = norm(sub(trunkTop, trunkPts[trunkPts.length - 3]));
    for (let k = 0; k < p.limbs; k++) {
      const a = (k / p.limbs) * Math.PI * 2 + jit(0.4) + 0.3;
      const centre = k === 0;
      const elev = rad(centre ? 62 + jit(8) : 22 + R() * 22);
      const dir: V3 = [Math.cos(a) * Math.cos(elev), Math.sin(a) * Math.cos(elev), Math.sin(elev)];
      const L = centre ? H * 0.5 : crownW * (0.42 + jit(0.05));
      // each limb starts down inside the trunk, beside its axis on its own side, running up the trunk's grain, so
      // the trunk's fibres split into the limbs at the fork and the limbs together close over the trunk's top
      const side: V3 = norm([Math.cos(a), Math.sin(a), 0]);
      const rFork = rT(sFork);
      // start below the trunk's drawn top, so trunk and limb overlap and no gap opens between their strokes
      const from = add(add(trunkDrawn[trunkDrawn.length - 1], mul(trunkUp, -Rt * 0.5)), mul(side, centre ? 0 : rFork * 0.36));
      grow(from, trunkUp, dir, L + Rt * 1.1, rFork * (centre ? 0.7 : 0.68), 0, Rt * 0.5);
    }
    boughs.forEach((b, i) => surfaces.push(tube(`oak.bough${i}`, b.pts, b.r, b.depth === 0 ? 12 : b.depth === 1 ? 8 : 6,
      { ...bark, cross: false, ...(b.depth === 0 ? { paint: { lines: fissures(14) } } : {}), chunks: [1, Math.max(2, Math.round(b.pts.length / 3))], weight: b.depth === 0 ? 1 : 0.8, joinStart: b.join })));
    boughs.filter((b) => b.depth === 0).sort((a, b) => a.pts[a.pts.length - 1][2] - b.pts[b.pts.length - 1][2])
      .forEach((b) => anchors.push(alongPath('branch', b.pts, b.r)));

    // the foliage: the bough ends gathered into a few masses (each carried by the boughs under it), domed on
    // top and flatter below, with sky between them
    let masses = 0, catkins = 0;
    if (!bare) {
      const cell = crownW * 0.24;
      const groups = new Map<string, V3[]>();
      for (const e of ends) {
        const key = `${Math.round(e.p[0] / cell)},${Math.round(e.p[1] / cell)},${Math.round(e.p[2] / (cell * 0.8))}`;
        (groups.get(key) ?? groups.set(key, []).get(key)!).push(e.p);
      }
      for (const pts of groups.values()) {
        if (pts.length < 2) continue;
        const c = pts.reduce((s, q) => add(s, mul(q, 1 / pts.length)), [0, 0, 0] as V3);
        let rad0 = 0;
        for (const q of pts) rad0 = Math.max(rad0, len(sub(q, c)));
        const rc = Math.max(cell * 0.55, rad0 * 0.95) * (spring ? 0.92 : 1);
        const ph = Array.from({ length: 6 }, () => R() * 6.28);
        const mass = (u: number, v: number): V3 => {
          const th = u * Math.PI, phi = v * Math.PI * 2;
          const bump = 1 + 0.16 * Math.sin(2 * phi + ph[0]) * Math.sin(2 * th + ph[1]) + 0.08 * Math.sin(5 * phi + ph[2]) * Math.sin(4 * th + ph[3])
            + 0.05 * Math.sin(11 * phi + ph[4]) * Math.sin(7 * th + ph[5]);
          const z = Math.cos(th);
          // domed on top, flatter and tucked under below
          const rz = z > 0 ? 0.72 : 0.42;
          return add(c, [rc * bump * Math.sin(th) * Math.cos(phi), rc * bump * Math.sin(th) * Math.sin(phi) * 0.95, rc * bump * rz * z]);
        };
        const g = grid(`oak.mass${masses}`, 13, 30, mass, { closedJ: true, silhouette: true, cross: true, chunks: [1, 1], dark: spring ? 0.3 : 0.38, clump: { centre: add(c, [0, 0, -rc * 0.25]), radius: rc }, weight: 0.8, texture: 'foliage' });
        const mid = g.P[6][7], nn = g.N[6][7];
        surfaces.push(nn[0] * (mid[0] - c[0]) + nn[1] * (mid[1] - c[1]) + nn[2] * (mid[2] - c[2]) >= 0 ? g : { ...g, N: g.N.map((row) => row.map((x) => [-x[0], -x[1], -x[2]] as V3)) });
        masses++;
        if (spring)
          for (let l = 0; l < 10; l++) {
            const at = mass(0.62 + R() * 0.3, R());
            const cl = 7 + R() * 7;
            strands.push({ pts: [at, add(at, [jit(1.2), jit(1.2), -cl * 0.5]), add(at, [jit(2), jit(2), -cl])], w: 0.6, t: 0.6 });
            catkins++;
          }
      }
    }
    // how it measures up against what an oak is: the crown's width against the tree's height, where the trunk divides
    const all = surfaces.flatMap((s) => s.P.flat());
    const xs = all.map((q) => q[0] - q[1]), top = all.reduce((m, q) => Math.max(m, q[2]), -Infinity);
    const crown = all.filter((q) => q[2] > Ht);
    const cw = crown.reduce((m, q) => Math.max(m, Math.hypot(q[0], q[1])), 0) * 2;
    void xs;
    return {
      surfaces, strands, anchors,
      measures: { crownWidthToHeight: cw / top, trunkToHeight: Ht / top, limbs: p.limbs, masses, grainTurn },
      structure: [
        'The trunk flares at its foot where it meets the ground.',
        'The bark is set into the trunk as deep vertical fissures.',
        `The massive limbs (${p.limbs}) grow from the trunk at top, where it divides at ${Math.round((Ht / top) * 100)}% of the height, bending at elbows.`,
        `The boughs (${boughs.length - p.limbs}) grow from the limbs at their elbows, and again from those.`,
        ...(bare ? [] : [`The foliage hangs from the bough ends as ${masses} masses, the crown ${(cw / top).toFixed(2)} times as wide as the tree is tall.`]),
        ...(catkins ? [`The catkins (${catkins}) hang from the masses.`] : []),
      ],
    };
  },
});

// ---- the ground ------------------------------------------------------------------------------------------------

export const MEADOW = definePart({
  id: 'meadow',
  name: 'Meadow grass',
  depicts: 'A round patch of meadow: a green ground hatched lightly, covered in blades of grass of every length, short turf with taller tufts',
  labels: ['grass', 'meadow', 'lawn', 'field', 'turf', 'ground'],
  category: 'ground',
  stands: 'floor',
  joins: [{ rel: 'grows from', to: ['ground'] }],
  offers: [],
  details: [
    'grass is many blades of different lengths, leaning different ways, in tufts: never one even fringe',
    'blades are darker where they grow thick and in the shade of the tree',
    'roots and the feet of animals sink into it a little',
  ],
  params: {
    radius: { default: 850, min: 100, max: 4000, means: 'world units' },
    blades: { default: 16000, min: 0, max: 150000, means: 'how many blades (only where the usual frame sees the ground)' },
    clear: { default: 60, min: 0, max: 400, means: 'radius round the centre left bare (a trunk stands there)' },
    seed: { default: 11, min: 0, max: 9999, means: 'which meadow' },
  },
  build: (p) => {
    const R = rng(p.seed), Rg = p.radius;
    const jit = (a: number) => (R() * 2 - 1) * a;
    // the ground: a disc hatched in straight strokes, with no line round it
    const disc = grid('meadow.ground', 41, 2, (u, v) => {
      const x = Rg * (2 * u - 1);
      const half = Math.sqrt(Math.max(0, 1 - (x * x) / (Rg * Rg))) * Rg;
      return [x, half * (2 * v - 1), 0];
    }, { planar: true, hue: 'grass', dark: 0.04, edges: {}, cross: false, silhouette: false });
    const ground: Surface = { ...disc, N: disc.N.map((r) => r.map(() => [0, 0, 1] as V3)) };
    const strands: Strand[] = [];
    let n = 0;
    while (n < p.blades) {
      // a tuft: a few blades from about one spot
      const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * Rg;
      const c: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, 0];
      if (rr < p.clear) continue;
      // the frame keeps groundWidth of the ground's width and stops groundBelow under its centre: grow only there
      if ((c[0] + c[1]) / Math.SQRT2 > Rg * LIMITS.groundBelow * 1.08 || Math.abs(c[0] - c[1]) / Math.SQRT2 > Rg * LIMITS.groundWidth * 1.02) continue;
      const k = 4 + Math.floor(R() * 9);
      const tall = R();
      for (let q = 0; q < k && n < p.blades; q++, n++) {
        const b: V3 = [c[0] + jit(5), c[1] + jit(5), 0];
        const L = tall < 0.05 ? 18 + R() * 16 : tall < 0.25 ? 9 + R() * 8 : 3 + R() * 6;
        const az = R() * Math.PI * 2, lean = rad(R() * 32);
        const d: V3 = [Math.cos(az) * Math.sin(lean), Math.sin(az) * Math.sin(lean), Math.cos(lean)];
        const bend = 0.35 + R() * 0.4;
        const pts = [b, add(b, mul(d, L * 0.45)), add(add(b, mul(d, L * 0.8)), [d[0] * L * bend * 0.3, d[1] * L * bend * 0.3, -L * bend * 0.05]), add(add(b, mul(d, L)), [d[0] * L * bend * 0.6, d[1] * L * bend * 0.6, -L * bend * 0.15])];
        strands.push({ pts, w: 0.28, t: 0.3 + R() * 0.35, hue: 'grass', even: true });
      }
    }
    return {
      surfaces: [ground], strands, underlay: { centre: [0, 0, 0], radius: Rg },
      structure: [`The grass (${n} blades in tufts, from 3 to 34 tall) grows from the ground.`],
    };
  },
});

export const HOLE = definePart({
  id: 'hole',
  name: 'Bird hole',
  depicts: 'A dark hole in a trunk where a branch once fell, its rim swollen with bark',
  labels: ['hole', 'bird hole', 'hollow', 'knot hole', 'nest hole'],
  category: 'detail',
  stands: 'free',
  joins: [{ rel: 'set into', to: ['trunk', 'side', 'surface'] }],
  offers: ['rim'],
  details: ['a hole is set into the trunk, dark inside, with a rim of bark that has grown round it'],
  params: {
    w: { default: 9, min: 3, max: 60, means: 'half-width' },
    h: { default: 12, min: 3, max: 80, means: 'half-height' },
  },
  build: ({ w, h }) => {
    const inside = grid('hole.inside', 4, 24, (u, v) => {
      const a = v * Math.PI * 2;
      return [Math.cos(a) * w * u, 0, Math.sin(a) * h * u] as V3;
    }, { closedJ: true, hue: 'blackbird', occluded: 0.9, cross: true, silhouette: false, edges: { i1: true }, chunks: [1, 1] });
    const ring: V3[] = Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * Math.PI * 2; return [Math.cos(a) * (w + 1.5), 0.8, Math.sin(a) * (h + 1.5)] as V3; });
    // in its own frame the hole faces +Y; a part that is set into faces +Z, so turn it
    const m: M3 = rotation(0, 0, 90);
    const turn = (s: Surface): Surface => ({ ...s, P: s.P.map((r) => r.map((q) => apply(m, q))), N: s.N.map((r) => r.map((q) => apply(m, q))) });
    const ins = turn({ ...inside, N: inside.N.map((r) => r.map(() => [0, 1, 0] as V3)) });
    return { surfaces: [ins, turn(tube('hole.rim', ring, () => 1.6, 6, { hue: 'bark', chunks: [1, 1] }))] };
  },
});

// ---- animals ---------------------------------------------------------------------------------------------------

const SITTER = [{ rel: 'sits on', to: ['ground', 'top', 'branch'] }, { rel: 'stands on', to: ['ground', 'top', 'branch'] }];

export const RABBIT = definePart({
  id: 'rabbit',
  name: 'Rabbit',
  depicts: 'A wild rabbit sitting hunched: rounded back, haunches tucked under, long upright ears, a white scut',
  labels: ['rabbit', 'bunny', 'hare', 'coney', 'animal'],
  category: 'animal',
  stands: 'floor',
  joins: SITTER,
  offers: ['top'],
  aim: 'turn',
  details: ['ears as long as the head, upright or laid back', 'a white scut of a tail', 'sits hunched, haunches tucked under, forepaws together', 'eyes set on the side of the head'],
  params: {
    length: { default: 40, min: 15, max: 80, means: 'nose to tail, world units (cm)' },
    ears: { default: 10, min: -60, max: 40, means: 'ears laid back (negative) or up, degrees from upright back' },
  },
  build: ({ length, ears }) => {
    const k = length / 40;
    const S = (v: V3): V3 => mul(v, k);
    const hue = { hue: 'bunny', dark: 0.1 };
    const ss: Surface[] = [
      ellipsoid('rabbit.body', S([-2, 0, 12]), S([15, 10.5, 11.5]), rotation(0, 14), hue),
      ellipsoid('rabbit.haunch.l', S([-8, 6.5, 7]), S([9, 3.6, 7]), rotation(0, 10), hue),
      ellipsoid('rabbit.haunch.r', S([-8, -6.5, 7]), S([9, 3.6, 7]), rotation(0, 10), hue),
      ellipsoid('rabbit.chest', S([9, 0, 9.5]), S([6, 6.5, 7.5]), rotation(), hue),
      ellipsoid('rabbit.paw.l', S([13.5, 3, 1.6]), S([3.4, 1.8, 1.6]), rotation(), hue),
      ellipsoid('rabbit.paw.r', S([13.5, -3, 1.6]), S([3.4, 1.8, 1.6]), rotation(), hue),
      ellipsoid('rabbit.head', S([15, 0, 21]), S([7.5, 5.8, 6.4]), rotation(0, 12), hue),
      ellipsoid('rabbit.tail', S([-17, 0, 11]), S([4, 4, 4]), rotation(), { hue: 'white' }),
      dark('rabbit.eye.l', S([19.6, 4.4, 23]), 1.2 * k),
      dark('rabbit.eye.r', S([19.6, -4.4, 23]), 1.2 * k),
    ];
    const back = rad(ears);
    for (const sgn of [1, -1]) {
      const d = norm([-Math.sin(back), 0.12 * sgn, Math.cos(back)]);
      ss.push(sheet(`rabbit.ear${sgn > 0 ? 'l' : 'r'}`, S([12.5, 2.3 * sgn, 25.5]), d, 15 * k, (s) => 2.4 * k * Math.sin(Math.PI * Math.min(1, 0.15 + s * 0.85)), [1, 0, 0], 0.04, 7, { ...hue, weight: 0.7, edges: { j0: true, j1: true, i1: true } }));
    }
    return { surfaces: ss };
  },
});

export const SQUIRREL = definePart({
  id: 'squirrel',
  name: 'Red squirrel',
  depicts: 'A red squirrel sitting up on its haunches: tufted ears, white belly, forepaws held to its chest, a big bushy tail curled up its back',
  labels: ['squirrel', 'red squirrel', 'rodent', 'animal', 'woodland'],
  category: 'animal',
  stands: 'floor',
  joins: SITTER,
  offers: [],
  aim: 'turn',
  details: ['the tail is as long as the body, bushy, curled up along the back', 'ear tufts in winter and spring', 'sits up on its haunches holding its forepaws to its chest', 'a white belly'],
  params: { length: { default: 22, min: 10, max: 40, means: 'body and head, world units (cm); the tail is as long again' } },
  build: ({ length }) => {
    const k = length / 22;
    const S = (v: V3): V3 => mul(v, k);
    const hue = { hue: 'squirrel', dark: 0.12 };
    const ss: Surface[] = [
      ellipsoid('squirrel.body', S([0, 0, 9]), S([6, 5.5, 9.5]), rotation(0, -18), hue),
      ellipsoid('squirrel.belly', S([3.2, 0, 9.5]), S([3.4, 4.3, 6.5]), rotation(0, -18), { hue: 'white' }),
      ellipsoid('squirrel.haunch.l', S([-1, 4.4, 4]), S([6, 2.8, 4.6]), rotation(), hue),
      ellipsoid('squirrel.haunch.r', S([-1, -4.4, 4]), S([6, 2.8, 4.6]), rotation(), hue),
      ellipsoid('squirrel.head', S([4.5, 0, 19.5]), S([5.4, 4.2, 4.6]), rotation(0, 10), hue),
      ellipsoid('squirrel.paw.l', S([6.4, 1.6, 12]), S([1.8, 1.2, 2.6]), rotation(), hue),
      ellipsoid('squirrel.paw.r', S([6.4, -1.6, 12]), S([1.8, 1.2, 2.6]), rotation(), hue),
      dark('squirrel.eye.l', S([8.4, 2.5, 21]), 0.9 * k),
      dark('squirrel.eye.r', S([8.4, -2.5, 21]), 0.9 * k),
    ];
    for (const sgn of [1, -1])
      ss.push(sheet(`squirrel.ear${sgn > 0 ? 'l' : 'r'}`, S([3, 2.1 * sgn, 23.4]), norm([-0.15, 0.15 * sgn, 1]), 5.5 * k, (s) => 1.4 * k * Math.sin(Math.PI * Math.min(1, 0.2 + s)), [1, 0, 0], 0, 5, { ...hue, weight: 0.6 }));
    const tail = bezier([S([-5, 0, 3]), S([-15, 0, 6]), S([-15, 0, 30]), S([-5, 0, 32])], 16);
    const tr = (s: number) => k * 4.2 * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, s * 1.1)));
    ss.push(tube('squirrel.tail', tail, tr, 10, { ...hue, cross: true, chunks: [1, 2], weight: 0.8 }));
    // fur along the tail, so it reads as bushy, not as a hose
    const R = rng(3);
    const strands: Strand[] = [];
    for (let q = 0; q < 90; q++) {
      const s = 0.1 + 0.9 * R(), i = Math.min(tail.length - 2, Math.floor(s * (tail.length - 1)));
      const c = tail[i], t = norm(sub(tail[i + 1], c));
      const out = norm(cross(t, [R() - 0.5, R() - 0.5, R() - 0.5]));
      const r = tr(s);
      strands.push({ pts: [add(c, mul(out, r * 0.7)), add(add(c, mul(out, r * 1.35)), mul(t, r * 0.4))], w: 0.5 * k, t: 0.6, hue: 'squirrel' });
    }
    return { surfaces: ss, strands };
  },
});

export const SONGBIRD = definePart({
  id: 'bird',
  name: 'Songbird',
  depicts: 'A small songbird perched: round body, tail down, head up, a thin beak, legs gripping what it perches on (a robin or a blackbird)',
  labels: ['bird', 'robin', 'blackbird', 'songbird', 'thrush', 'animal'],
  category: 'animal',
  stands: 'free',
  joins: [{ rel: 'perches on', to: ['branch', 'twig', 'rim', 'top'] }, { rel: 'stands on', to: ['ground', 'top'] }],
  offers: [],
  aim: 'turn',
  details: ['a perched bird grips with its feet, its tail angled down, its head up', 'a robin has an orange face and breast; a blackbird is all black with a yellow beak and eye ring', 'drawn to size: a robin is about 14 cm, a blackbird about 25 cm'],
  params: {
    species: { default: 'robin', means: 'robin or blackbird' },
    length: { default: 0, min: 0, max: 40, means: 'beak to tail, world units (cm); 0 takes the species\' own size' },
  },
  build: ({ species, length }) => {
    const black = species === 'blackbird';
    const k = (length || (black ? 25 : 14)) / 14;
    const S = (v: V3): V3 => mul(v, k);
    const body = { hue: black ? 'blackbird' : 'bird-brown' };
    const ss: Surface[] = [
      ellipsoid('bird.body', S([0, 0, 5.8]), S([5, 3.5, 4.1]), rotation(0, -28), body),
      ellipsoid('bird.breast', S([2.6, 0, 5.4]), S([3.1, 3.3, 3.7]), rotation(0, -20), { hue: black ? 'blackbird' : 'breast' }),
      ellipsoid('bird.head', S([4.3, 0, 9.6]), S([3.1, 2.9, 2.9]), rotation(), black ? body : { hue: 'breast' }),
      ellipsoid('bird.crown', S([3.6, 0, 10.6]), S([2.6, 2.7, 1.9]), rotation(0, 10), body),
      ellipsoid('bird.wing.l', S([-0.8, 3.1, 6.3]), S([4.6, 0.9, 2.6]), rotation(0, -28), body),
      ellipsoid('bird.wing.r', S([-0.8, -3.1, 6.3]), S([4.6, 0.9, 2.6]), rotation(0, -28), body),
      dark('bird.eye.l', S([5.9, 2.1, 10.2]), 0.55 * k),
      dark('bird.eye.r', S([5.9, -2.1, 10.2]), 0.55 * k),
      tube('bird.beak', [S([7, 0, 9.7]), S([8, 0, 9.55]), S([9, 0, 9.35])], (s) => k * 0.75 * (1 - 0.85 * s), 6, { hue: black ? 'beak' : 'bird-brown', chunks: [1, 1], weight: 0.5 }),
      sheet('bird.tail', S([-4, 0, 4.6]), norm([-1, 0, -0.45]), 6.5 * k, (s) => k * (1 + 0.9 * s), [0, 0, 1], 0, 5, { ...body, weight: 0.6 }),
    ];
    const strands: Strand[] = [];
    for (const sgn of [1, -1]) strands.push({ pts: [S([0.6, sgn, 2.6]), S([0.9, sgn, 0.9]), S([1.1, sgn, 0])], w: 0.35 * k, t: 0.8, hue: black ? 'beak' : 'bird-brown' });
    return { surfaces: ss, strands };
  },
});

export const OUTDOORS = [OAK, MEADOW, HOLE, RABBIT, SQUIRREL, SONGBIRD];
