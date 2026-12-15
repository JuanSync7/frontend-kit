// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** A scene from a spec, like calling a function. Each part joins something already placed, in the words of the
 *  scene-grammar vocabulary: the oak grows from the ground, a bird perches on the oak at limb 2, a leaf grows from
 *  a rose's stem. The library finds the anchor, turns the part the way the relation says and seats it. Everything
 *  else (every tone, every gradient, every shadow, the order things are drawn in) follows from that. The scene is
 *  also written back out as sentences, and checked against the physical world (support, overlap, tipping). */
import { describe, relationOf, type Node, type Where, type World } from '@juansync7/scene-grammar';
import { GROUND } from './anchor.ts';
import { partOf } from './catalogue.ts';
import { drawStrands, drawSurface, type Ctx, type Item } from './draw.ts';
import { Ink } from './ink.ts';
import { hued, LIMITS, PALETTE, type Palette } from './limits.ts';
import type { Anchor, Frame } from './part.ts';
import { castOnto, floorPlane, planeOf, type Caster } from './shadow.ts';
import { bounds, place, placeStrand, type Strand, type Surface } from './surface.ts';
import { add, aim, apply, matmul, norm, rng, rotation, type M3, type V3 } from './vec.ts';
import { Camera, gapAt, inkAt, Light, widthAt, type Key } from './view.ts';

export interface Placed {
  /** Unique within the scene; others join this one by its id. */
  id: string;
  /** A catalogue part's id. */
  part: string;
  params?: Record<string, unknown>;
  /** How it joins its parent, a relation from the vocabulary (stands on, grows from, perches on ...). */
  rel?: string;
  /** What it joins: a part placed before it, or 'ground'. */
  to?: string;
  /** Where on the parent, in the vocabulary's where words (along, around, at, limb, tilt, facing). */
  where?: Where;
  /** Free words kept with the line (a pose, a mood). */
  how?: string;
  /** Without rel: where its origin goes (x, y on the floor; z is set by `on`, or the floor, unless given). */
  at?: V3;
  /** Turn about the vertical, then pitch, then roll, in degrees. */
  yaw?: number;
  pitch?: number;
  roll?: number;
  /** Without rel: stand it on another part's top (the same as rel 'stands on'). */
  on?: string;
}

export interface Spec {
  key: Key;
  parts: Placed[];
  /** Gravity, sky and season, from the vocabulary's world words. */
  world?: World;
  /** Screen units per world unit. */
  scale?: number;
  palette?: Partial<Palette>;
  /** Pen and ink by default: one ink for everything. true draws in coloured inks where parts have a hue. */
  colour?: boolean;
  seed?: number;
  /** Throw shadows on the floor (default true). */
  floor?: boolean;
  title?: string;
}

export interface Drawn {
  svg: string;
  report: {
    parts: Record<string, { lo: V3; hi: V3 }>;
    shadows: { receiver: string; cells: number; gapMax: number; spreadDeg: number }[];
    /** The scene as sentences, from the ground out, with what each part says about itself. */
    sentences: string[];
    /** What does not hold in the physical world, each finding starting with its check's id. */
    sense: string[];
  };
}

interface Done {
  id: string;
  part: string;
  surfaces: Surface[];
  strands: Strand[];
  solid: boolean;
  support?: string;
  parent?: string;
  rel?: string;
  /** The kind of anchor it joined (top, branch, inside ...). */
  kind?: string;
  anchors: Anchor[];
  underlay?: { centre: V3; radius: number };
  /** A container's hollow, with how the container was placed. */
  cavity?: { floor: number; rim: number; radius: (z: number) => number; m: M3; at: V3 };
  measures?: Record<string, number>;
  structure: string[];
}

const moved = (a: Anchor, m: M3, at: V3): Anchor => ({
  kind: a.kind,
  at: (w) => { const f: Frame = a.at(w); return { p: add(apply(m, f.p), at), out: apply(m, f.out) }; },
});

/** Place every part, then draw the whole scene. */
export function drawScene(spec: Spec): Drawn {
  const pal = { ...PALETTE, ...(spec.palette ?? {}) };
  const cam = new Camera(spec.scale ?? 1);
  const world = spec.world ?? {};
  const gravity = world.gravity !== false;
  const placed: Done[] = [];
  const byId = new Map<string, Done>();
  const tops = new Map<string, number>();
  const report: Drawn['report'] = { parts: {}, shadows: [], sentences: [], sense: [] };
  const nodes: Node[] = [];
  for (const pl of spec.parts) {
    const def = partOf(pl.part);
    if (!def) throw new Error(`pen-ink: no part '${pl.part}' in the catalogue`);
    const params: Record<string, unknown> = { ...(pl.params ?? {}) };
    if ('season' in def.params && params.season === undefined && world.season) params.season = world.season;
    let m: M3, at: V3, built;
    let joinedKind: string | undefined;
    if (pl.rel) {
      const rel = relationOf(pl.rel);
      if (!rel) throw new Error(`pen-ink: '${pl.id}': '${pl.rel}' is not a relation in the vocabulary`);
      const to = pl.to ?? 'ground';
      const parent = to === 'ground' ? undefined : byId.get(to);
      if (to !== 'ground' && !parent) throw new Error(`pen-ink: '${pl.id}' ${pl.rel} '${to}', which is not placed before it`);
      const kinds = def.joins.find((j) => j.rel === pl.rel)?.to ?? rel.needs;
      const offered = parent ? parent.anchors : [GROUND];
      const fit = offered.filter((a) => kinds.includes(a.kind) && (rel.needs.includes(a.kind) || rel.needs.includes('any')));
      if (!fit.length) throw new Error(`pen-ink: '${pl.id}': a ${pl.part} cannot ${pl.rel} '${to}' (it needs ${kinds.join(' or ')})`);
      const w = pl.where ?? {};
      const pick = w.limb !== undefined ? fit.filter((a) => a.kind === 'branch')[w.limb] ?? fit[0] : fit[0];
      const F = pick.at(w);
      joinedKind = pick.kind;
      const face = 45 + (w.facing ?? 0);
      if (rel.orient === 'up') m = rotation(face + (pl.yaw ?? 0));
      else if (rel.orient === 'keep') m = rotation(pl.yaw ?? 0, pl.pitch ?? 0, pl.roll ?? 0);
      else {
        let d: V3 = rel.orient === 'down' ? [0, 0, -1] : F.out;
        if (w.tilt) {
          const k = Math.tan((Math.min(85, w.tilt) * Math.PI) / 180);
          d = norm(add(d, [0, 0, k]));
        }
        if (def.aim === 'dir') { if (params.dir === undefined) params.dir = d; m = rotation(0); }
        else m = matmul(aim(d), rotation(w.facing ?? 0));
      }
      built = def.build(params);
      if (rel.seat === 'lowest') {
        let low = bounds(built.surfaces.map((s) => place(s, m, [0, 0, 0])))[0][2];
        for (const st of built.strands ?? []) for (const q of st.pts) low = Math.min(low, apply(m, q)[2]);
        at = [F.p[0], F.p[1], F.p[2] - low];
      } else at = F.p;
      nodes.push({ id: pl.id, part: pl.part, rel: pl.rel, to, ...(pl.where ? { where: pl.where } : {}), ...(pl.how ? { how: pl.how } : {}) });
    } else {
      built = def.build(params);
      m = rotation(pl.yaw ?? 0, pl.pitch ?? 0, pl.roll ?? 0);
      let z = pl.at?.[2] ?? 0;
      if (pl.on !== undefined) {
        const t = tops.get(pl.on);
        if (t === undefined) throw new Error(`pen-ink: '${pl.id}' stands on '${pl.on}', which is not placed before it`);
        z = (pl.at?.[2] ?? 0) + t;
      }
      const turned = built.surfaces.map((s) => place(s, m, [0, 0, 0]));
      const [lo0] = bounds(turned);
      at = [pl.at?.[0] ?? 0, pl.at?.[1] ?? 0, z - (built.floats ? 0 : lo0[2])];
      nodes.push({ id: pl.id, part: pl.part, rel: pl.on !== undefined || def.stands === 'floor' ? 'stands on' : 'placed at', to: pl.on ?? 'ground' });
    }
    const surfaces = built.surfaces.map((s) => place(s, m, at));
    const strands = (built.strands ?? []).map((s) => placeStrand(s, m, at));
    const [lo, hi] = bounds(surfaces.length ? surfaces : [{ name: '', P: [strands.flatMap((s) => s.pts)], N: [] } as unknown as Surface]);
    tops.set(pl.id, hi[2]);
    report.parts[pl.id] = { lo, hi };
    const done: Done = {
      id: pl.id, part: pl.part, surfaces, strands, solid: !!built.solid, support: pl.on ?? (pl.rel ? pl.to : undefined),
      parent: pl.rel ? pl.to : pl.on, rel: pl.rel, kind: joinedKind ?? (pl.on ? 'top' : undefined), anchors: (built.anchors ?? []).map((a) => moved(a, m, at)),
      underlay: built.underlay ? { centre: add(apply(m, built.underlay.centre), at), radius: built.underlay.radius } : undefined,
      structure: built.structure ?? [],
      cavity: built.cavity ? { ...built.cavity, m, at } : undefined,
      measures: built.measures,
    };
    placed.push(done);
    byId.set(pl.id, done);
  }
  const lines = describe(nodes.filter((n) => n.rel !== 'placed at'));
  for (const n of nodes) {
    if (n.rel === 'placed at') { report.sentences.push(`The ${n.id} (${n.part}) is placed at a point, joined to nothing.`); continue; }
    report.sentences.push(lines.shift()!);
    for (const s of byId.get(n.id)!.structure) report.sentences.push(`  ${s}`);
  }
  report.sense.push(...senseCheck(placed, nodes, gravity));

  const all = placed.flatMap((p) => p.surfaces);
  const [lo, hi] = bounds(all);
  const centre: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const light = new Light(spec.key, centre);
  let dmin = Infinity, dmax = -Infinity;
  for (const s of all) for (const r of s.P) for (const p of r) { const d = cam.depth(p); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
  const coverZ = placed.find((p) => p.underlay)?.underlay?.centre[2];
  const ctx: Ctx = { cam, light, pal, rand: rng(spec.seed ?? 7), dmin, dmax, ...(coverZ !== undefined ? { ground: coverZ } : {}) };
  const colour = spec.colour === true;
  const tint = (s: Surface): Surface => (colour ? s : { ...s, hue: undefined });

  // draw each part's surfaces and strands into items
  const byPart = new Map<string, Item[]>();
  for (const p of placed) {
    const items = p.surfaces.flatMap((s) => drawSurface(tint(s), ctx, p.id));
    if (p.strands.length) items.push(...drawStrands(colour ? p.strands : p.strands.map((s) => ({ ...s, hue: undefined })), ctx, p.id));
    byPart.set(p.id, items);
  }
  // cast shadows onto every lit flat face, and onto the floor (or the ground cover, when there is some)
  const casters: Caster[] = placed.filter((p) => !p.underlay).map((p) => ({ owner: p.id, surfaces: p.surfaces }));
  for (const [id, items] of byPart) {
    if (byId.get(id)!.underlay) continue;
    for (const it of items) {
      if (!it.receiver) continue;
      const pl = planeOf(it.receiver);
      if (light.flat(pl.n) > 0.5) continue; // turned from the key: already in its own shade
      const c = castOnto(it, pl, casters, ctx);
      if (c.cells) report.shadows.push({ receiver: `${id}/${it.receiver.name}`, ...c });
    }
  }
  const cover = placed.find((p) => p.underlay);
  const floorItem: Item = cover ? byPart.get(cover.id)![0] : { owner: '', depth: -Infinity, fill: '', paint: '', hatch: new Ink(pal), shadow: new Ink(pal), outline: '' };
  if (spec.floor !== false) {
    const grounded = new Set(placed.filter((p) => p.rel && relationOf(p.rel)?.family !== 'no contact').map((p) => p.id));
    const c = castOnto(floorItem, floorPlane(cover ? cover.underlay!.centre[2] : lo[2]), casters, ctx, grounded);
    if (c.cells) report.shadows.push({ receiver: cover ? cover.id : 'floor', ...c });
  }

  // painter's order: ground cover first, a solid part as one piece after whatever it stands on, the rest by depth
  const under: Item[] = [];
  const order: Item[] = [];
  const solidDepth = new Map<string, number>();
  for (const p of placed) {
    const items = byPart.get(p.id)!;
    if (p.underlay) { under.push(items[0]); order.push(...items.slice(1)); continue; }
    if (!p.solid) { order.push(...items); continue; }
    const [plo, phi] = bounds(p.surfaces);
    let d = cam.depth([(plo[0] + phi[0]) / 2, (plo[1] + phi[1]) / 2, (plo[2] + phi[2]) / 2]);
    if (p.support !== undefined && solidDepth.has(p.support)) d = Math.max(d, solidDepth.get(p.support)! + 1e-3);
    solidDepth.set(p.id, d);
    const inner = [...items].sort((a, b) => a.depth - b.depth);
    order.push({ ...inner[0], depth: d, fill: '', paint: '', outline: inner.map(itemSvg).join(''), hatch: inner[0].hatch, shadow: inner[0].shadow, merged: true } as Item & { merged: boolean });
  }
  order.sort((a, b) => a.depth - b.depth);
  const body = [...(cover ? [] : [itemSvg(floorItem)]), ...under.map(itemSvg), ...order.map((it) => ((it as Item & { merged?: boolean }).merged ? it.outline : itemSvg(it)))].join('');

  // the frame: fit to what was drawn, or, under a sky, to the ground cover with the sky above its far edge
  let xa = Infinity, xb = -Infinity, ya = Infinity, yb = -Infinity;
  for (const mm of body.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
    const x = +mm[1], y = +mm[2];
    if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
  }
  const pad = 24;
  let x0 = xa - pad, y0 = ya - pad, x1 = xb + pad, y1 = yb + pad;
  let sky = '';
  if (world.sky && cover) {
    const C = cam.P(cover.underlay!.centre), R = cover.underlay!.radius;
    const ea = 1.26491 * cam.scale * R, eb = 0.63246 * cam.scale * R;
    x0 = C[0] - ea * LIMITS.groundWidth; x1 = C[0] + ea * LIMITS.groundWidth;
    y1 = C[1] + eb * LIMITS.groundBelow; y0 = Math.min(ya - pad, C[1] - eb - pad);
    const ink = new Ink(hued(pal, colour ? world.sky : undefined));
    for (let y = y0 + 1; y < C[1]; ) {
      const t = LIMITS.skyLow + (LIMITS.skyHigh - LIMITS.skyLow) * Math.pow(Math.max(0, (C[1] - y) / (C[1] - y0)), 0.8);
      const hw = y < C[1] - eb ? 0 : ea * Math.sqrt(Math.max(0, 1 - ((y - C[1]) / eb) ** 2));
      const runs: [number, number][] = hw === 0 ? [[x0, x1]] : [[x0, C[0] - hw], [C[0] + hw, x1]];
      for (const [a, b] of runs) if (b - a > 2) ink.seg([a, y], [b, y], widthAt(t) * 0.8, widthAt(t) * 0.8, t, inkAt(t));
      y += gapAt(t);
    }
    sky = ink.svg('sky');
  }
  const w = x1 - x0, h = y1 - y0;
  const title = spec.title ?? 'Pen-and-ink drawing';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="${title}" data-kernel="pen-ink" data-key="${light.at.join(',')}"><title>${title}</title><rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${pal.paper}"/>${sky}${body}</svg>`;
  return { svg, report };
}

function itemSvg(it: Item): string {
  return `<g data-part="item" data-owner="${it.owner}">${it.fill}${it.paint}${it.hatch.svg('face')}${it.shadow.svg('shadow')}${it.outline}</g>`;
}

/** The physical checks that need the placed geometry: what is held by nothing, solids that fill the same space,
 *  and parts standing with their weight off what they stand on. */
function senseCheck(placed: Done[], nodes: Node[], gravity: boolean): string[] {
  const out: string[] = [];
  const parentOf = new Map(placed.map((p) => [p.id, p.parent]));
  const related = (a: string, b: string) => {
    for (const [x, y] of [[a, b], [b, a]]) {
      let c = parentOf.get(x);
      while (c && c !== 'ground') { if (c === y) return true; c = parentOf.get(c); }
    }
    return false;
  };
  if (gravity) for (const n of nodes) if (n.rel === 'placed at') out.push(`[support] '${n.id}' is placed at a point and joined to nothing: give it a relation (rel, to)`);
  // overlap: surface points binned into cells; two unrelated parts sharing many cells cut through each other
  const solids = placed.filter((p) => !p.underlay && p.surfaces.length);
  const [glo, ghi] = bounds(solids.flatMap((p) => p.surfaces));
  const v = Math.max(ghi[0] - glo[0], ghi[1] - glo[1], ghi[2] - glo[2]) / 160 || 1;
  const cells = solids.map((p) => {
    const set = new Set<string>();
    // sample each surface's cells finely enough that a big flat face fills the cells it crosses
    for (const s of p.surfaces) {
      const P = s.P, ni = P.length, nj = P[0].length;
      for (let i = 0; i < ni; i++)
        for (let j = 0; j < nj; j++) {
          const a = P[i][j], b = P[Math.min(ni - 1, i + 1)][j], c = P[i][Math.min(nj - 1, j + 1)], d = P[Math.min(ni - 1, i + 1)][Math.min(nj - 1, j + 1)];
          const span = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
          const k = Math.min(24, Math.max(1, Math.ceil(span / v)));
          for (let x = 0; x < k; x++)
            for (let y = 0; y < k; y++) {
              const u = x / k, w = y / k;
              const q = [0, 1, 2].map((m) => a[m] * (1 - u) * (1 - w) + b[m] * u * (1 - w) + c[m] * (1 - u) * w + d[m] * u * w);
              set.add(`${Math.floor(q[0] / v)},${Math.floor(q[1] / v)},${Math.floor(q[2] / v)}`);
            }
        }
    }
    return set;
  });
  const box = solids.map((p) => bounds(p.surfaces));
  for (let i = 0; i < solids.length; i++)
    for (let j = i + 1; j < solids.length; j++) {
      const A = solids[i], B = solids[j];
      if (related(A.id, B.id)) continue;
      // two solids (boxes, books): how much of their volumes share space
      if (A.solid && B.solid) {
        const ov = [0, 1, 2].map((k) => Math.max(0, Math.min(box[i][1][k], box[j][1][k]) - Math.max(box[i][0][k], box[j][0][k])));
        const vol = (b: [V3, V3]) => (b[1][0] - b[0][0]) * (b[1][1] - b[0][1]) * (b[1][2] - b[0][2]);
        if (ov[0] * ov[1] * ov[2] > 0.05 * Math.min(vol(box[i]), vol(box[j]))) { out.push(`[overlap] '${A.id}' and '${B.id}' fill the same space: move one or stand one on the other`); continue; }
      }
      // stems standing in the same container lean on each other in it and just above it, as a bunch does; only
      // the heads, well above the mouth, count
      const shareMouth = A.rel === 'stands in' && B.rel === 'stands in' && A.parent === B.parent;
      let mouth = -Infinity;
      if (shareMouth) {
        const top = bounds(placed.find((q) => q.id === A.parent)!.surfaces)[1][2];
        mouth = (top + 0.3 * (Math.max(box[i][1][2], box[j][1][2]) - top)) / v;
      }
      const [a, b] = cells[i].size < cells[j].size ? [cells[i], cells[j]] : [cells[j], cells[i]];
      let shared = 0;
      for (const k of a) if (b.has(k) && +k.split(',')[2] > mouth) shared++;
      if (shared > Math.max(4, a.size * 0.05)) out.push(`[overlap] '${A.id}' and '${B.id}' fill the same space (${shared} cells): move one or join them`);
    }
  // likeness: what a part measures against what the thing measures in life (its identity, from its references)
  for (const p of placed) {
    const id = partOf(p.part)?.identity;
    if (!id || !p.measures) continue;
    for (const [k, want] of Object.entries(id)) {
      const got = p.measures[k];
      if (got === undefined) continue;
      if (got < want.min || got > want.max) out.push(`[likeness] '${p.id}' ${k} is ${+got.toFixed(2)}, outside ${want.min} to ${want.max}: ${want.means}`);
    }
  }
  // contained: a part that stands in a container rests on its floor, stays inside its walls below the rim, and
  // leaves through its mouth (a stem hanging in the neck, or poking through the wall, does not hold)
  const inside = (p: Done): Done | undefined => {
    // the container this part stands in, or one an ancestor of it stands in (a leaf on a stem in a vase)
    let c: Done | undefined = p;
    while (c) {
      if (c.rel === 'stands in') return placed.find((q) => q.id === c!.parent);
      c = placed.find((q) => q.id === c!.parent);
    }
    return undefined;
  };
  for (const p of placed) {
    const holder = inside(p);
    if (holder && p.rel !== 'stands in' && holder.cavity) {
      const box = holder.cavity, m = box.m;
      const local = (q: V3): V3 => { const d = [q[0] - box.at[0], q[1] - box.at[1], q[2] - box.at[2]]; return [m[0] * d[0] + m[3] * d[1] + m[6] * d[2], m[1] * d[0] + m[4] * d[1] + m[7] * d[2], m[2] * d[0] + m[5] * d[1] + m[8] * d[2]]; };
      const poke = p.surfaces.flatMap((s) => s.P.flat()).map(local).find((q) => q[2] < box.rim - 1 && q[2] > box.floor && Math.hypot(q[0], q[1]) > box.radius(q[2]) + 1.5);
      if (poke) out.push(`[contained] '${p.id}' grows inside '${holder.id}' and pokes through its wall at height ${poke[2].toFixed(0)}: move it above the rim`);
    }
    if (p.rel !== 'stands in') continue;
    const box = placed.find((q) => q.id === p.parent)?.cavity;
    if (!box) { out.push(`[contained] '${p.id}' stands in '${p.parent}', which has no hollow to stand in`); continue; }
    const m = box.m;
    const local = (q: V3): V3 => { const d = [q[0] - box.at[0], q[1] - box.at[1], q[2] - box.at[2]]; return [m[0] * d[0] + m[3] * d[1] + m[6] * d[2], m[1] * d[0] + m[4] * d[1] + m[7] * d[2], m[2] * d[0] + m[5] * d[1] + m[8] * d[2]]; };
    const pts = p.surfaces.flatMap((s) => s.P.flat()).map(local);
    const base = Math.min(...pts.slice(0, 200000).map((q) => q[2]));
    const tol = Math.max(3, (box.rim - box.floor) * 0.02);
    if (base > box.floor + tol) out.push(`[contained] '${p.id}' stands in '${p.parent}' but its base is ${(base - box.floor).toFixed(0)} above the floor inside: it would hang in the air`);
    else if (base < box.floor - tol) out.push(`[contained] '${p.id}' goes ${(box.floor - base).toFixed(0)} through the floor of '${p.parent}'`);
    const poke = pts.find((q) => q[2] < box.rim - 1 && q[2] > box.floor && Math.hypot(q[0], q[1]) > box.radius(q[2]) + 1.5);
    if (poke) out.push(`[contained] '${p.id}' pokes through the wall of '${p.parent}' at height ${poke[2].toFixed(0)}: it must leave through the mouth`);
  }
  // tip: a part standing upright on something keeps its weight over where it touches
  if (gravity)
    for (const p of placed) {
      const rel = p.rel ? relationOf(p.rel) : undefined;
      if (!rel || rel.seat !== 'lowest' || rel.orient !== 'up' || rel.id === 'perches on' || !p.surfaces.length) continue;
      const pts = p.surfaces.flatMap((s) => s.P.flat());
      const [plo, phi] = bounds(p.surfaces);
      const base = pts.filter((q) => q[2] < plo[2] + (phi[2] - plo[2]) * 0.04);
      const com = pts.reduce((s, q) => [s[0] + q[0] / pts.length, s[1] + q[1] / pts.length], [0, 0]);
      const slack = (phi[0] - plo[0] + phi[1] - plo[1]) * 0.03;
      let over = base.length < 3 || insideHull(com as [number, number], base.map((q) => [q[0], q[1]] as [number, number]), slack);
      // and over what it stands on: the part below's top, unless that is the open ground
      const below = p.parent && p.parent !== 'ground' ? placed.find((q) => q.id === p.parent) : undefined;
      if (over && below && below.surfaces.length && p.kind === 'top') {
        const [blo, bhi] = bounds(below.surfaces);
        const top = below.surfaces.flatMap((s) => s.P.flat()).filter((q) => q[2] > bhi[2] - (bhi[2] - blo[2]) * 0.05 - 1);
        if (top.length >= 3) over = insideHull(com as [number, number], top.map((q) => [q[0], q[1]] as [number, number]), slack);
      }
      if (!over) out.push(`[tip] '${p.id}' would tip over: its weight is not over where it ${p.rel} '${p.parent}'`);
    }
  return out;
}

function insideHull(p: [number, number], pts: [number, number][], slack: number): boolean {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const crossz = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of s) { while (lower.length >= 2 && crossz(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of [...s].reverse()) { while (upper.length >= 2 && crossz(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  if (hull.length < 3) return Math.hypot(p[0] - s[0][0], p[1] - s[0][1]) <= slack * 4;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    const c = crossz(a, b, p) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    if (c < -slack) return false;
  }
  return true;
}
