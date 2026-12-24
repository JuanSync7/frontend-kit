// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Flowers and leaves. Each flower is a stem from its part origin up to a head, and the head is aimed along
 *  `facing`; petals are blades round the head's axis, so turning a flower turns its light and shade with it. */
import { alongPath } from '../anchor.ts';
import { definePart, type Anchor, type Param } from '../part.ts';
import { aimed, blade, revolve, tube } from '../shapes.ts';
import { grid, type Surface } from '../surface.ts';
import { add, apply, bezier, cross, mul, norm, sub, type V3 } from '../vec.ts';

const GOLD = Math.PI * (3 - Math.sqrt(5));

const stemParams: Record<string, Param> = {
  head: { default: [0, 0, 300], means: 'where the head sits, from the stem base (world units)' },
  facing: { default: [0.3, 0.3, 1], means: 'which way the head faces' },
  size: { default: 1, min: 0.5, max: 2, means: 'scale of the head' },
  stem: { default: 2.2, min: 0.8, max: 6, means: 'stem radius' },
  turn: { default: 0, min: 0, max: 360, means: 'spin of the head about its own axis, degrees' },
  rise: { default: 0, min: 0, max: 2000, means: 'how far the stem rises straight before it bends (out of a vase neck); 0 bends from 40% up' },
};

/** The stem: leaves the base straight up, then bends to meet the head along its facing. Leaves grow from it. */
function stem(head: V3, facing: V3, r: number, rise = 0, name = 'stem'): { surface: Surface; anchor: Anchor } {
  const f = norm(facing), h = Math.hypot(...head);
  const pts: V3[] = rise > 0
    ? [...Array.from({ length: 8 }, (_, k) => [0, 0, (rise * k) / 8] as V3), ...bezier([[0, 0, rise], [0, 0, rise + (head[2] - rise) * 0.35], sub(head, mul(f, (h - rise) * 0.35)), head], 22)]
    : bezier([[0, 0, 0], [0, 0, h * 0.4], sub(head, mul(f, h * 0.35)), head], 28);
  return { surface: tube(name, pts, () => r, 8, { cross: false, hue: 'leaf' }), anchor: alongPath('stem', pts, () => r) };
}
const FLOWER = {
  joins: [{ rel: 'stands in', to: ['inside'] }, { rel: 'grows from', to: ['ground'] }],
  offers: ['stem'],
};
const flower = (st: { surface: Surface; anchor: Anchor }, headSurfaces: Surface[]) => ({ floats: true, anchors: [st.anchor], surfaces: [st.surface, ...headSurfaces] });

const spin = (ss: Surface[], deg: number): Surface[] => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const m: [number, number, number, number, number, number, number, number, number] = [c, -s, 0, s, c, 0, 0, 0, 1];
  return ss.map((x) => ({ ...x, P: x.P.map((r) => r.map((p) => apply(m, p))), N: x.N.map((r) => r.map((n) => apply(m, n))) }));
};
const scaled = (ss: Surface[], k: number): Surface[] => ss.map((x) => ({ ...x, P: x.P.map((r) => r.map((p) => mul(p, k))) }));
const head = (ss: Surface[], p: Record<string, any>) => aimed(scaled(spin(ss, p.turn), p.size), p.facing, p.head);

// petal outlines, s from base (0) to tip (1), as a fraction of the widest half-width
const roundTip = (s: number) => Math.pow(s, 0.45) * Math.sqrt(Math.max(0, 1 - s * s * s));
const pointTip = (s: number) => Math.pow(s, 0.5) * Math.pow(Math.max(0, 1 - s), 0.75) * 1.7;
const strap = (s: number) => Math.pow(Math.min(1, s * 5), 0.6) * Math.pow(Math.max(0, 1 - s), 0.25);

export const ROSE = definePart({
  id: 'rose', name: 'Rose', depicts: 'An open garden rose: a tight spiral of cupped petals at the heart, opening rings round it, tips turned back',
  labels: ['rose', 'flower', 'bloom', 'blossom', 'garden'], category: 'flower', stands: 'free', ...FLOWER,
  params: { ...stemParams, open: { default: 0.7, min: 0.2, max: 1, means: 'how open the outer ring is' } },
  build: (p) => {
    const ss: Surface[] = [];
    const rings: [number, number, number, number, number, number, number][] = [
      // count, length, width, open, curl, cup, base
      [3, 13, 10, 0.18, 0.1, 1.15, 0.5],
      [4, 16, 12, 0.32, 0.15, 0.95, 1.5],
      [5, 20, 15, 0.55, 0.35, 0.75, 2.5],
      [5, 24, 17, 0.6 + 0.5 * p.open, 0.55 * p.open, 0.5, 3.5],
    ];
    let k = 0;
    rings.forEach(([n, L, W, open, curl, cup, base], ri) => {
      for (let i = 0; i < n; i++, k++)
        ss.push(blade(`rose.petal${k}`, { length: L, width: W, shape: roundTip, open, curl, cup, phi: (i / n) * Math.PI * 2 + ri * 0.7, base, lift: -ri * 1.2, twist: 0.5 }, 7, 9, { pale: 0.15 }));
    });
    for (let i = 0; i < 5; i++)
      ss.push(blade(`rose.sepal${i}`, { length: 14, width: 3, shape: pointTip, open: 1.9, curl: 0.4, cup: 0.1, phi: (i / 5) * Math.PI * 2 + 0.3, base: 2, lift: -6 }, 5, 7));
    return flower(stem(p.head, p.facing, p.stem, p.rise), head(ss, p));
  },
});

export const TULIP = definePart({
  id: 'tulip', name: 'Tulip', depicts: 'A tulip: six smooth petals in two rings, a deep cup whose tips turn in',
  labels: ['tulip', 'flower', 'bulb', 'cup', 'spring'], category: 'flower', stands: 'free', ...FLOWER,
  params: { ...stemParams },
  build: (p) => {
    const ss: Surface[] = [];
    for (let i = 0; i < 6; i++) {
      const outer = i % 2 === 0;
      ss.push(blade(`tulip.petal${i}`, { length: outer ? 42 : 39, width: outer ? 15 : 13.5, shape: roundTip, open: outer ? 0.2 : 0.13, curl: -0.22, cup: 0.85, phi: (i / 6) * Math.PI * 2, base: outer ? 3.5 : 2.5, lift: 0, twist: 0.15 }, 7, 11, { pale: 0.25 }));
    }
    return flower(stem(p.head, p.facing, p.stem, p.rise), head(ss, p));
  },
});

export const DAISY = definePart({
  id: 'daisy', name: 'Daisy', depicts: 'A daisy: a ring of narrow white rays round a domed, seeded centre',
  labels: ['daisy', 'marguerite', 'chamomile', 'flower', 'wildflower'], category: 'flower', stands: 'free', ...FLOWER,
  params: { ...stemParams, rays: { default: 21, min: 12, max: 34, means: 'how many rays' } },
  build: (p) => {
    const ss: Surface[] = [];
    for (let i = 0; i < p.rays; i++)
      ss.push(blade(`daisy.ray${i}`, { length: 22 + (i % 3) * 1.5, width: 3.4, shape: strap, open: 1.38 + (i % 2) * 0.08, curl: 0.12, cup: 0.25, phi: (i / p.rays) * Math.PI * 2, base: 5.5, lift: 0.5 }, 5, 8, { cross: false, pale: 0.5 }));
    const dots: { at: [number, number]; r: number }[] = [];
    for (let k = 1; k < 90; k++) dots.push({ at: [Math.sqrt(k / 90), ((k * GOLD) / (Math.PI * 2)) % 1], r: 0.42 });
    const disc = revolve('daisy.disc', [[0.01, 4.2], [2.5, 4], [4.5, 3.1], [6.2, 1.6], [6.8, 0.2]], 8, 28, { paint: { dots }, chunks: [1, 1], cross: false });
    ss.push(disc);
    return flower(stem(p.head, p.facing, p.stem * 0.8, p.rise), head(ss, p));
  },
});

export const LILY = definePart({
  id: 'lily', name: 'Lily', depicts: 'A lily: six long pointed petals curling back, spotted near the throat, long stamens and a pistil',
  labels: ['lily', 'stargazer', 'trumpet', 'flower', 'bloom'], category: 'flower', stands: 'free', ...FLOWER,
  params: { ...stemParams },
  build: (p) => {
    const ss: Surface[] = [];
    for (let i = 0; i < 6; i++) {
      const dots: { at: [number, number]; r: number }[] = [];
      for (let k = 0; k < 7; k++) dots.push({ at: [0.3 + 0.4 * (((k * 0.618) % 1)), 0.12 + 0.05 * k], r: 0.55 });
      ss.push(blade(`lily.petal${i}`, { length: 50, width: 12 + (i % 2), shape: pointTip, open: 0.55 + (i % 2) * 0.08, curl: 1.75, cup: 0.35, phi: (i / 6) * Math.PI * 2 + (i % 2) * 0.1, base: 2, lift: (i % 2) * 1.5, twist: 0.2 }, 7, 12, { paint: { dots }, pale: 0.35 }));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      const tip: V3 = [Math.cos(a) * 17, Math.sin(a) * 17, 40];
      const path = bezier([[0, 0, 2], [Math.cos(a) * 2, Math.sin(a) * 2, 18], [Math.cos(a) * 12, Math.sin(a) * 12, 32], tip], 12);
      ss.push(tube(`lily.stamen${i}`, path, () => 0.5, 6, { chunks: [1, 1], weight: 0.5 }));
      ss.push(...aimed([revolve(`lily.anther${i}`, [[0.01, -3], [1.3, -1.6], [1.5, 0], [1.3, 1.6], [0.01, 3]], 7, 10, { chunks: [1, 1], weight: 0.6 })], [-Math.sin(a), Math.cos(a), 0.3], tip));
    }
    ss.push(tube('lily.pistil', bezier([[0, 0, 2], [0, 0, 20], [2, 0, 34], [3, 0, 44]], 12), (s) => 0.7 + s * 0.4, 6, { chunks: [1, 1], weight: 0.5 }));
    return flower(stem(p.head, p.facing, p.stem, p.rise), head(ss, p));
  },
});

export const LAVENDER = definePart({
  id: 'lavender', name: 'Lavender sprig', depicts: 'A lavender sprig: a slim stem ending in a spike of small florets in whorls, smaller toward the tip',
  labels: ['lavender', 'sprig', 'herb', 'spike', 'flower'], category: 'flower', stands: 'free', ...FLOWER,
  params: { ...stemParams, whorls: { default: 9, min: 4, max: 14, means: 'rings of florets up the spike' } },
  build: (p) => {
    const ss: Surface[] = [];
    for (let w = 0; w < p.whorls; w++) {
      const k = 1 - w / (p.whorls + 2);
      const n = w < p.whorls - 2 ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + w * 0.5;
        const r = 2.6 * k;
        const at: V3 = [Math.cos(a) * 3.6 * k, Math.sin(a) * 3.6 * k, w * 5.0];
        ss.push(...aimed([revolve(`lavender.floret${w}.${i}`, [[0.01, -r * 1.6], [r * 0.85, -r * 0.8], [r, 0.3], [r * 0.6, r * 1.4], [0.01, r * 1.9]], 6, 8, { chunks: [1, 1], weight: 0.45, cross: false })], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 1], at));
      }
    }
    return flower(stem(p.head, p.facing, p.stem * 0.6, p.rise), head(ss, p));
  },
});

export const LEAF = definePart({
  id: 'leaf', name: 'Leaf', depicts: 'A lance-shaped leaf with a midrib and slanting veins, folded a little along its middle and drooping to its tip',
  labels: ['leaf', 'foliage', 'greenery', 'blade', 'frond'], category: 'leaf', stands: 'free',
  joins: [{ rel: 'grows from', to: ['stem', 'twig', 'branch'] }], offers: [], aim: 'dir',
  details: ['a leaf grows from a stem or a twig, never from the vase or the air: its base touches what it grows from'],
  params: {
    length: { default: 90, min: 20, max: 300, means: 'world units' },
    width: { default: 22, min: 5, max: 120, means: 'full width at the widest, world units' },
    dir: { default: [1, 0, 0.6], means: 'which way it leaves its stem' },
    droop: { default: 0.6, min: 0, max: 2, means: 'how far it bends down toward the tip' },
    fold: { default: 0.25, min: 0, max: 0.8, means: 'V along the midrib' },
    roll: { default: 0, min: -90, max: 90, means: 'turn about its own midrib, degrees' },
  },
  build: (p) => {
    const d = norm(p.dir), L = p.length, W = p.width / 2;
    const side0 = norm(cross([0, 0, 1], d));
    const side1 = norm(cross(d, side0));
    const ra = (p.roll * Math.PI) / 180;
    const side = add(mul(side0, Math.cos(ra)), mul(side1, Math.sin(ra)));
    const up = norm(cross(side, d));
    const mid = bezier([[0, 0, 0], mul(d, L * 0.4), add(mul(d, L * 0.8), mul(up, -L * 0.25 * p.droop)), add(mul(d, L), mul(up, -L * 0.55 * p.droop))], 40);
    const at = (s: number) => {
      const x = s * 40, k = Math.min(39, Math.floor(x)), t = x - k;
      return add(mul(mid[k], 1 - t), mul(mid[k + 1], t));
    };
    const hw = (s: number) => W * Math.pow(Math.sin(Math.PI * Math.min(1, s)), 0.85) * (s < 0.35 ? 0.75 + s * 0.7 : 1);
    const slant = 0.12;
    const surf = grid('leaf', 16, 9, (u, v) => {
      const w = v * 2 - 1;
      const s = Math.min(1, Math.max(0, u + slant * Math.abs(w) * (u > 0.02 ? 1 : 0)));
      const c = at(s);
      const tdir = norm(sub(at(Math.min(1, s + 0.01)), at(Math.max(0, s - 0.01))));
      const sd = norm(cross(up, tdir));
      return add(add(c, mul(sd, w * hw(s))), mul(up, p.fold * Math.abs(w) * hw(s)));
    }, { twoSided: true, edges: { j0: true, j1: true }, taper: 'ends', weight: 0.8, chunks: [3, 1], hue: 'leaf', paint: { lines: [Array.from({ length: 30 }, (_, k) => [k / 29 * 0.97, 0.5] as [number, number])] } });
    return { floats: true, surfaces: [surf] };
  },
});

export const BOTANICAL = [ROSE, TULIP, DAISY, LILY, LAVENDER, LEAF];
