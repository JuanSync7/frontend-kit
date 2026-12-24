// One source: JuanSync7/frontend-kit, scene-grammar (@juansync7/scene-grammar). A project's copy is synced from it, never edited.
/** How the parts of a drawn scene join, as a small closed vocabulary (vocabulary.json), the scene as a tree from the
 *  ground written as plain sentences, and the checks that only need the tree: every word known, every part able to
 *  join the way it is told, parents before children, and, with gravity, every part held up by something that
 *  reaches the ground. A drawing library adds the checks that need geometry (overlap, tip). */
import vocabulary from './vocabulary.json' with { type: 'json' };

export const VOCABULARY = vocabulary;
export type Family = 'bears weight' | 'part of' | 'no contact';
export interface Relation {
  id: string;
  family: Family;
  /** lowest: the part's lowest point sits on the anchor; origin: the part's own base point goes on it. */
  seat: 'lowest' | 'origin';
  /** up: stays upright; out: along the parent's way out; down: hangs; keep: as the part is built. */
  orient: 'up' | 'out' | 'down' | 'keep';
  needs: string[];
  means: string;
}

export const RELATIONS: Relation[] = vocabulary.relations as Relation[];
export const ANCHORS: string[] = Object.keys(vocabulary.anchors);
export const ROOT = vocabulary.root;
export const relationOf = (id: string): Relation | undefined => RELATIONS.find((r) => r.id === id);

export interface Where {
  at?: [number, number];
  along?: number;
  around?: number;
  tilt?: number;
  facing?: number;
  limb?: number;
  height?: number;
}

/** One line of a scene: the part, how it joins, what it joins. */
export interface Node {
  id: string;
  part: string;
  rel: string;
  to: string;
  where?: Where;
  /** Free words for what the line does not say (a pose, a mood), kept with it. */
  how?: string;
}

export interface World {
  gravity?: boolean;
  sky?: string;
  season?: 'spring' | 'summer' | 'autumn' | 'winter';
}

/** What a drawing library knows about a part, so the tree can be checked without drawing it. */
export interface PartInfo {
  /** The ways it may join a parent: a relation and the anchors it may join. */
  joins: { rel: string; to: string[] }[];
  /** The anchors it offers to what joins it. */
  offers: string[];
}

const fmtWhere = (w?: Where): string => {
  if (!w) return '';
  const parts = Object.entries(w).map(([k, v]) => (k === 'at' ? `[${(v as number[]).join(', ')}]` : `${k} ${v}`));
  return parts.length ? ` at ${parts.join(', ')}` : '';
};

/** The scene as sentences, in the order it was built, from the ground out. */
export function describe(nodes: Node[]): string[] {
  return nodes.map((n) => {
    const name = n.id === n.part ? n.part : `${n.id} (${n.part})`;
    const to = n.to === ROOT ? 'the ground' : n.to;
    return `The ${name} ${n.rel} ${to}${fmtWhere(n.where)}${n.how ? `, ${n.how}` : ''}.`;
  });
}

/** One line in the sentence form back to a node: `bird1:bird perches on oak at limb 2, along 0.6 | looking left`,
 *  or `vase stands on ground at [300, 40]` for a spot on the ground or a top.
 *  The id and part may be one word (`oak stands on ground`). Throws with the reason when a line does not parse. */
export function parseLine(line: string): Node {
  const [main = '', how] = line.split('|').map((s) => s.trim());
  const rel = [...RELATIONS].sort((a, b) => b.id.length - a.id.length).find((r) => main.includes(` ${r.id} `));
  if (!rel) throw new Error(`scene-grammar: no relation from the vocabulary in "${line}"`);
  const [head, rest] = [main.slice(0, main.indexOf(` ${rel.id} `)).trim(), main.slice(main.indexOf(` ${rel.id} `) + rel.id.length + 2).trim()];
  const [id, part] = head.includes(':') ? head.split(':') : [head, head];
  const atIdx = rest.indexOf(' at ');
  const to = (atIdx >= 0 ? rest.slice(0, atIdx) : rest).replace(/^the /, '').trim();
  const where: Where = {};
  if (atIdx >= 0) {
    let tail = rest.slice(atIdx + 4).trim();
    const spot = tail.match(/^\[([^\]]*)\]\s*,?/);
    if (spot) { where.at = JSON.parse(`[${spot[1]}]`); tail = tail.slice(spot[0].length); }
    for (const kv of tail.split(/,(?![^[]*\])/)) {
      const m = kv.trim().match(/^(\w+)\s+(.+)$/);
      if (!m) continue;
      const v = m[2].trim();
      (where as Record<string, unknown>)[m[1]] = v.startsWith('[') ? JSON.parse(v) : Number(v);
    }
  }
  return { id: id.trim(), part: part.trim(), rel: rel.id, to: to === 'ground' ? ROOT : to, ...(atIdx >= 0 ? { where } : {}), ...(how ? { how } : {}) };
}

/** Checks that need only the tree. Each finding starts with its check's id from the vocabulary. [] when it holds. */
export function checkTree(nodes: Node[], info: (part: string) => PartInfo | undefined, world: World = {}): string[] {
  const out: string[] = [];
  const gravity = world.gravity !== false;
  const byId = new Map<string, Node>();
  for (const n of nodes) {
    const rel = relationOf(n.rel);
    if (!rel) out.push(`[relation] '${n.id}': '${n.rel}' is not in the vocabulary (${RELATIONS.map((r) => r.id).join(', ')})`);
    if (n.to !== ROOT && !byId.has(n.to)) out.push(`[order] '${n.id}' ${n.rel} '${n.to}', which is not placed before it`);
    const me = info(n.part);
    if (me && rel) {
      const way = me.joins.find((j) => j.rel === n.rel);
      if (!way) out.push(`[joins] '${n.id}': a ${n.part} cannot ${n.rel} anything (it can ${me.joins.map((j) => j.rel).join(', ') || 'not join'})`);
      else {
        const parent = n.to === ROOT ? undefined : byId.get(n.to);
        const offered = n.to === ROOT ? ['ground'] : parent ? info(parent.part)?.offers ?? [] : [];
        const fits = way.to.includes('any') ? ['any'] : way.to.filter((a) => offered.includes(a) && (rel.needs.includes(a) || rel.needs.includes('any')));
        if ((n.to === ROOT || parent) && !fits.length)
          out.push(`[joins] '${n.id}': a ${n.part} ${n.rel} ${way.to.join(' or ')}, and ${n.to === ROOT ? 'the ground' : `'${n.to}' (${parent!.part})`} offers ${offered.join(', ') || 'nothing'}`);
      }
    }
    if (rel && rel.family === 'no contact' && gravity)
      out.push(`[support] '${n.id}' ${n.rel} '${n.to}', held by nothing, but the world has gravity (set world.gravity false for space or a game)`);
    byId.set(n.id, n);
  }
  if (gravity)
    for (const n of nodes) {
      let cur: Node | undefined = n;
      const seen = new Set<string>();
      while (cur && cur.to !== ROOT && !seen.has(cur.id)) {
        seen.add(cur.id);
        if (relationOf(cur.rel)?.family === 'no contact') break;
        cur = byId.get(cur.to);
      }
      if (!cur || (cur.to !== ROOT) || relationOf(cur.rel)?.family === 'no contact')
        if (!out.some((f) => f.includes(`'${n.id}'`))) out.push(`[support] '${n.id}' does not reach the ground through parts that carry it`);
    }
  return out;
}
