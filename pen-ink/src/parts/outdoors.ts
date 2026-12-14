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

/** An oak leaf: short stalk, lobed edges, widest past the middle. */
const oakLeaf = (s: number) => Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.02)), 0.7) * (s < 0.12 ? s / 0.12 * 0.35 : 1) * (0.68 + 0.32 * Math.abs(Math.cos(4.5 * Math.PI * s))) * (0.75 + 0.35 * s);

export const OAK = definePart({
  id: 'oak',
  name: 'Oak tree',
  depicts: 'An English oak: a stout trunk flaring into roots, deeply furrowed bark, crooked limbs spreading wide from low on the trunk, and a broad clumpy crown of lobed leaves',
  labels: ['oak', 'tree', 'english oak', 'quercus', 'woodland', 'park tree'],
  category: 'tree',
  stands: 'floor',
  joins: [{ rel: 'grows from', to: ['ground'] }],
  offers: ['trunk', 'branch'],
  details: [
    'the trunk flares into roots where it meets the ground, and the roots run into the grass',
    'oak bark is deeply furrowed, broken into blocky ridges, never smooth',
    'the limbs leave the trunk low and spread wide and crooked: the crown is broader than it is tall',
    'leaves are lobed and grow in clusters at the twig ends, so the crown is clumpy with sky between the clumps',
    'spring: fresh pale leaves and catkins hanging from the twigs; autumn: brown leaves and acorns',
    'the crown is shaded as a few masses lit from the key, not leaf by leaf',
  ],
  params: {
    height: { default: 900, min: 200, max: 3000, means: 'ground to the crown top, world units (cm)' },
    spread: { default: 1, min: 0.5, max: 1.6, means: 'how wide the limbs reach, as a fraction of the usual' },
    trunk: { default: 42, min: 8, max: 200, means: 'trunk radius above the flare' },
    limbs: { default: 7, min: 3, max: 10, means: 'thick branches from the trunk' },
    leaf: { default: 15, min: 4, max: 40, means: 'leaf length, world units (drawn a little large so it reads)' },
    season: { default: 'summer', means: 'spring, summer, autumn or winter' },
    seed: { default: 5, min: 0, max: 9999, means: 'which oak: the same seed grows the same tree' },
  },
  build: (p) => {
    const R = rng(p.seed), H = p.height, Rt = p.trunk;
    const jit = (a: number) => (R() * 2 - 1) * a;
    const surfaces: Surface[] = [];
    const strands: Strand[] = [];
    const anchors: Anchor[] = [];
    const spring = p.season === 'spring', winter = p.season === 'winter';
    const leafHue = spring ? 'leaf-fresh' : 'leaf';

    // trunk: a little lean, flaring at the foot, bark in furrows broken into blocky ridges
    const Ht = H * 0.36;
    const lean: V3 = [jit(0.05) * Ht, jit(0.05) * Ht, 0];
    const trunkPts = bezier([[0, 0, 0], [0, 0, Ht * 0.4], add([0, 0, Ht * 0.75], mul(lean, 0.5)), add([0, 0, Ht], lean)], 18);
    const rT = (s: number) => Rt * (1 - 0.28 * s) * (1 + 0.6 * Math.pow(1 - s, 7));
    const furrows: [number, number][][] = [];
    for (let k = 0; k < 26; k++) {
      const u0 = k / 26 + jit(0.008);
      let v = R() * 0.05;
      while (v < 1) {
        const L = 0.05 + R() * 0.1;
        const du = jit(0.006);
        const seg: [number, number][] = [];
        for (let q = 0; q <= 4; q++) {
          const vv = Math.min(1, v + (L * q) / 4);
          seg.push([(u0 + du + 0.004 * Math.sin(vv * 40 + k)) % 1, vv]);
        }
        furrows.push(seg);
        if (R() < 0.35) furrows.push([[(u0 + du) % 1, v + L], [(u0 + du + 0.02) % 1, v + L + 0.005]]);
        v += L + 0.012 + R() * 0.02;
      }
    }
    surfaces.push(tube('oak.trunk', trunkPts, rT, 18, { hue: 'bark', dark: 0.18, cross: true, chunks: [4, 3], weight: 1, paint: { lines: furrows } }));
    anchors.push(alongPath('trunk', trunkPts, rT));

    // roots: low buttresses that flare from the foot of the trunk and run under the grass
    const nRoots = 7;
    for (let k = 0; k < nRoots; k++) {
      const a = (k / nRoots) * Math.PI * 2 + jit(0.25);
      const dir: V3 = [Math.cos(a), Math.sin(a), 0];
      const reach = Rt * (1.4 + R() * 0.5);
      const pts = bezier([add(mul(dir, Rt * 0.55), [0, 0, Rt * 0.75]), add(mul(dir, Rt * 1.05), [0, 0, Rt * 0.25]), add(mul(dir, reach * 0.75), [0, 0, -2]), add(mul(dir, reach), [0, 0, -18])], 9);
      surfaces.push(tube(`oak.root${k}`, pts, (s) => Rt * 0.42 * Math.pow(1 - s * 0.85, 1.2) + 3, 9, { hue: 'bark', dark: 0.2, chunks: [1, 1] }));
    }

    // limbs from the upper trunk, then branches from the limbs, twigs from the branches, leaves on the twigs
    let leaves = 0, catkins = 0, clumps = 0;
    const limbs: { pts: V3[]; z: number; r: (s: number) => number }[] = [];
    for (let k = 0; k < p.limbs; k++) {
      const f = k / (p.limbs - 1 || 1);
      const s0 = 0.68 + 0.32 * f;
      const base = trunkPts[Math.round(s0 * (trunkPts.length - 1))];
      // the lower limbs reach out to the sides, so they never hide the trunk from the viewer or sit behind it
      let a = k * 2.4 + jit(0.35);
      const off = (x: number) => Math.abs(Math.atan2(Math.sin(a - x), Math.cos(a - x)));
      if (f < 0.6 && (off(Math.PI / 4) < rad(50) || off(Math.PI * 1.25) < rad(35))) a += rad(80);
      const elev = rad(k === p.limbs - 1 ? 70 : 14 + 30 * f + jit(7));
      const L = H * (k === p.limbs - 1 ? 0.36 : 0.46 + jit(0.05)) * (k === p.limbs - 1 ? 1 : p.spread);
      const dir: V3 = [Math.cos(a) * Math.cos(elev), Math.sin(a) * Math.cos(elev), Math.sin(elev)];
      const crook: V3 = [jit(0.12) * L, jit(0.12) * L, jit(0.06) * L];
      const pts = bezier([base, add(base, mul(dir, L * 0.3)), add(add(base, mul(dir, L * 0.7)), crook), add(add(base, mul(dir, L)), [0, 0, L * 0.08])], 14);
      const rL = rT(s0) * (0.55 - 0.15 * f);
      const r = (s: number) => rL * (1 - 0.9 * Math.pow(s, 0.9)) + 1;
      surfaces.push(tube(`oak.limb${k}`, pts, r, 12, { hue: 'bark', dark: 0.18, cross: true, chunks: [2, 10] }));
      limbs.push({ pts, z: base[2], r });
      const nBr = 4;
      for (let b = 0; b < nBr; b++) {
        const sb = Math.min(0.97, 0.32 + (b / (nBr - 1)) * 0.65 + jit(0.03));
        const i = Math.min(pts.length - 2, Math.round(sb * (pts.length - 1)));
        const t = norm(sub(pts[i + 1], pts[i]));
        const side = norm(cross(t, [0, 0, 1]));
        const bd = norm(add(add(t, mul(side, (b % 2 ? 1 : -1) * (0.8 + jit(0.25)))), [0, 0, 0.3 + jit(0.2)]));
        const BL = L * (0.5 - 0.18 * sb);
        const bpts = bezier([pts[i], add(pts[i], mul(bd, BL * 0.35)), add(add(pts[i], mul(bd, BL * 0.7)), [jit(BL * 0.1), jit(BL * 0.1), BL * 0.05]), add(pts[i], add(mul(bd, BL), [0, 0, -BL * 0.06]))], 8);
        const rB = r(sb) * 0.55;
        surfaces.push(tube(`oak.branch${k}.${b}`, bpts, (s) => rB * (1 - 0.7 * s) + 0.6, 7, { hue: 'bark', dark: 0.18, chunks: [1, 4] }));
        // the clump this branch carries: twigs out to its edge, and the leaves as a few lumpy masses with leafy
        // edges (how a crown is drawn: masses lit from the key, leaves only where they break the outline)
        if (winter) {
          for (let w = 0; w < 6; w++) {
            const j = Math.min(bpts.length - 2, Math.round((0.3 + w * 0.14) * (bpts.length - 1)));
            const twd = norm(add(norm(sub(bpts[j + 1], bpts[j])), [jit(0.9), jit(0.9), 0.4]));
            strands.push({ pts: [bpts[j], add(bpts[j], mul(twd, 30)), add(bpts[j], mul(twd, 60))], w: 0.9, t: 0.7, hue: 'bark' });
          }
          continue;
        }
        const tipB = bpts[bpts.length - 1], dirB = norm(sub(tipB, bpts[bpts.length - 3]));
        for (let q = 0; q < 2; q++) {
          const rc = H * (0.075 + 0.03 * R()) * (q ? 0.8 : 1);
          const c = add(add(tipB, mul(dirB, -BL * 0.45 * q)), [jit(rc * 0.3), jit(rc * 0.3), rc * 0.3]);
          const ph = [R(), R(), R(), R()].map((x) => x * 6.28);
          const lump = (u: number, v: number): V3 => {
            const th = u * Math.PI, phi = v * Math.PI * 2;
            const bump = 1 + 0.13 * Math.sin(3 * phi + ph[0]) * Math.sin(2 * th + ph[1]) + 0.07 * Math.sin(7 * phi + ph[2]) * Math.sin(5 * th + ph[3]) + 0.045 * Math.abs(Math.sin(13 * phi) * Math.sin(9 * th));
            const r = rc * bump;
            return add(c, [r * Math.sin(th) * Math.cos(phi), r * Math.sin(th) * Math.sin(phi), r * 0.78 * Math.cos(th)]);
          };
          const g = grid(`oak.clump${clumps}`, 11, 26, lump, { closedJ: true, silhouette: true, cross: true, chunks: [1, 1], hue: leafHue, dark: spring ? 0.14 : 0.24, clump: { centre: c, radius: rc }, weight: 0.5, texture: 'leaves' });
          const mid = g.P[5][6], nn = g.N[5][6];
          surfaces.push(nn[0] * (mid[0] - c[0]) + nn[1] * (mid[1] - c[1]) + nn[2] * (mid[2] - c[2]) >= 0 ? g : { ...g, N: g.N.map((row) => row.map((x) => [-x[0], -x[1], -x[2]] as V3)) });
          clumps++;
          // leaves breaking the clump's outline, and catkins hanging below it
          for (let l = 0; l < 26; l++) {
            const u = 0.08 + R() * 0.62, v = R();
            const at = lump(u, v);
            const out = norm(sub(at, c));
            const ld = norm(add(out, [jit(0.8), jit(0.8), jit(0.5)]));
            const Ls = p.leaf * (0.85 + R() * 0.4);
            if (len(cross(ld, [0, 0, 1])) < 0.2) continue;
            surfaces.push(sheet(`oak.leaf${leaves++}`, add(at, mul(out, -Ls * 0.35)), ld, Ls, (x) => Ls * 0.32 * oakLeaf(x), [jit(0.4), jit(0.4), 1], -0.1, 11,
              { hue: leafHue, dark: spring ? 0.1 : 0.2, pale: spring ? 0.15 : 0, clump: { centre: c, radius: rc }, weight: 0.45 }));
          }
          if (spring)
            for (let l = 0; l < 6; l++) {
              const at = lump(0.6 + R() * 0.3, R());
              const cl = 8 + R() * 8;
              strands.push({ pts: [at, add(at, [jit(1.5), jit(1.5), -cl * 0.5]), add(at, [jit(2.5), jit(2.5), -cl])], w: 1.1, t: 0.5, hue: 'catkin' });
              catkins++;
            }
        }
      }
    }
    limbs.sort((a, b) => a.z - b.z).forEach((l) => anchors.push(alongPath('branch', l.pts, l.r)));
    return {
      surfaces, strands, anchors,
      structure: [
        `The roots (${nRoots}) grow from the trunk at base, into the ground.`,
        'The bark is set into the trunk as deep furrows broken into blocky ridges.',
        `The thick branches (${p.limbs}) grow from the trunk at along 0.5 to 1, spreading wide.`,
        `The smaller branches (${p.limbs * 4}) grow from the thick branches.`,
        ...(winter ? [] : [`The leaves grow from the twigs as ${clumps} clumps, ${leaves} of them breaking the outline, ${spring ? 'fresh and pale in spring' : 'full green'}.`]),
        ...(catkins ? [`The catkins (${catkins}) hang from the twigs.`] : []),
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
    blades: { default: 42000, min: 0, max: 150000, means: 'how many blades (only where the usual frame sees the ground)' },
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
    }, { planar: true, hue: 'grass', dark: 0.3, edges: {}, cross: false, silhouette: false });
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
        strands.push({ pts, w: 0.3, t: 0.4 + R() * 0.45, hue: 'grass', even: true });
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
