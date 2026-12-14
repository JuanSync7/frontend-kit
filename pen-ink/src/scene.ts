// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** A scene from a spec, like calling a function: parts by name with their params, where they stand (on the floor,
 *  or on another part's top), how they are turned, and where the key light is. Everything else (every tone, every
 *  gradient, every shadow, the order things are drawn in) follows from that. */
import { partOf } from './catalogue.ts';
import { drawSurface, type Ctx, type Item } from './draw.ts';
import { Ink } from './ink.ts';
import { PALETTE, type Palette } from './limits.ts';
import { castOnto, floorPlane, planeOf, type Caster } from './shadow.ts';
import { bounds, place, type Surface } from './surface.ts';
import { rotation, rng, type V3 } from './vec.ts';
import { Camera, Light, type Key } from './view.ts';

export interface Placed {
  /** Unique within the scene; another part stands on this one with on: id. */
  id: string;
  /** A catalogue part's id. */
  part: string;
  params?: Record<string, unknown>;
  /** Where its origin goes (x, y on the floor; z is set by `on`, or the floor, unless given). */
  at?: V3;
  /** Turn about the vertical, then pitch, then roll, in degrees. Any angle. */
  yaw?: number;
  pitch?: number;
  roll?: number;
  /** Stand it on another part's top. */
  on?: string;
}

export interface Spec {
  key: Key;
  parts: Placed[];
  /** Screen units per world unit. */
  scale?: number;
  palette?: Partial<Palette>;
  seed?: number;
  /** Throw shadows on the floor (default true). */
  floor?: boolean;
  title?: string;
}

export interface Drawn {
  svg: string;
  /** Per part: its world bounds, and how many shadow cells fell on each receiver. */
  report: { parts: Record<string, { lo: V3; hi: V3 }>; shadows: { receiver: string; cells: number; gapMax: number; spreadDeg: number }[] };
}

/** Place every part, then draw the whole scene. */
export function drawScene(spec: Spec): Drawn {
  const pal = { ...PALETTE, ...(spec.palette ?? {}) };
  const cam = new Camera(spec.scale ?? 1);
  const placed: { id: string; surfaces: Surface[]; solid: boolean; support?: string }[] = [];
  const tops = new Map<string, number>();
  const report: Drawn['report'] = { parts: {}, shadows: [] };
  for (const pl of spec.parts) {
    const def = partOf(pl.part);
    if (!def) throw new Error(`pen-ink: no part '${pl.part}' in the catalogue`);
    const built = def.build({ ...(pl.params ?? {}) });
    const m = rotation(pl.yaw ?? 0, pl.pitch ?? 0, pl.roll ?? 0);
    let z = pl.at?.[2] ?? 0;
    if (pl.on !== undefined) {
      const t = tops.get(pl.on);
      if (t === undefined) throw new Error(`pen-ink: '${pl.id}' stands on '${pl.on}', which is not placed before it`);
      z = (pl.at?.[2] ?? 0) + t;
    }
    // stand it with its lowest point on z
    const turned = built.surfaces.map((s) => place(s, m, [0, 0, 0]));
    const [lo0] = bounds(turned);
    const at: V3 = [pl.at?.[0] ?? 0, pl.at?.[1] ?? 0, z - (built.floats ? 0 : lo0[2])];
    const surfaces = built.surfaces.map((s) => place(s, m, at));
    const [lo, hi] = bounds(surfaces);
    tops.set(pl.id, hi[2]);
    report.parts[pl.id] = { lo, hi };
    placed.push({ id: pl.id, surfaces, solid: !!built.solid, support: pl.on });
  }
  const all = placed.flatMap((p) => p.surfaces);
  const [lo, hi] = bounds(all);
  const centre: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const light = new Light(spec.key, centre);
  let dmin = Infinity, dmax = -Infinity;
  for (const s of all) for (const r of s.P) for (const p of r) { const d = cam.depth(p); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
  const ctx: Ctx = { cam, light, pal, rand: rng(spec.seed ?? 7), dmin, dmax };

  // draw each part's surfaces into items
  const byPart = new Map<string, Item[]>();
  for (const p of placed) {
    const items = p.surfaces.flatMap((s) => drawSurface(s, ctx, p.id));
    byPart.set(p.id, items);
  }
  // cast shadows onto every lit flat face, and onto the floor
  const casters: Caster[] = placed.map((p) => ({ owner: p.id, surfaces: p.surfaces }));
  for (const [id, items] of byPart)
    for (const it of items) {
      if (!it.receiver) continue;
      const pl = planeOf(it.receiver);
      if (light.flat(pl.n) > 0.5) continue; // turned from the key: already in its own shade
      const c = castOnto(it, pl, casters, ctx);
      if (c.cells) report.shadows.push({ receiver: `${id}/${it.receiver.name}`, ...c });
    }
  const floorItem: Item = { owner: '', depth: -Infinity, fill: '', paint: '', hatch: new Ink(pal), shadow: new Ink(pal), outline: '' };
  if (spec.floor !== false) {
    const c = castOnto(floorItem, floorPlane(lo[2]), casters, ctx);
    if (c.cells) report.shadows.push({ receiver: 'floor', ...c });
  }

  // painter's order: a solid part draws as one piece, after whatever it stands on; curved parts interleave
  const order: Item[] = [];
  const solidDepth = new Map<string, number>();
  for (const p of placed) {
    const items = byPart.get(p.id)!;
    if (!p.solid) { order.push(...items); continue; }
    const [plo, phi] = bounds(p.surfaces);
    let d = cam.depth([(plo[0] + phi[0]) / 2, (plo[1] + phi[1]) / 2, (plo[2] + phi[2]) / 2]);
    if (p.support !== undefined && solidDepth.has(p.support)) d = Math.max(d, solidDepth.get(p.support)! + 1e-3);
    solidDepth.set(p.id, d);
    const inner = [...items].sort((a, b) => a.depth - b.depth);
    order.push({ ...inner[0], depth: d, fill: '', paint: '', outline: inner.map(itemSvg).join(''), hatch: inner[0].hatch, shadow: inner[0].shadow, merged: true } as Item & { merged: boolean });
  }
  order.sort((a, b) => a.depth - b.depth);
  const body = [itemSvg(floorItem), ...order.map((it) => ((it as Item & { merged?: boolean }).merged ? it.outline : itemSvg(it)))].join('');

  // fit the view to what was drawn
  let xa = Infinity, xb = -Infinity, ya = Infinity, yb = -Infinity;
  for (const m of body.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
    const x = +m[1], y = +m[2];
    if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
  }
  const pad = 24;
  const x0 = xa - pad, y0 = ya - pad;
  const w = xb + pad - x0, h = yb + pad - y0;
  const title = spec.title ?? 'Pen-and-ink drawing';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="${title}" data-kernel="pen-ink" data-key="${light.at.join(',')}"><title>${title}</title><rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${pal.paper}"/>${body}</svg>`;
  return { svg, report };
}

function itemSvg(it: Item): string {
  return `<g data-part="item" data-owner="${it.owner}">${it.fill}${it.paint}${it.hatch.svg('face')}${it.shadow.svg('shadow')}${it.outline}</g>`;
}
