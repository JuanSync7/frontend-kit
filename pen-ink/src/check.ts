// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Checks on a spec before it is drawn, so an agent's loop fails fast with a reason instead of a wrong picture.
 *  Every finding starts with a code: spec, part, param, on, key, or one of the vocabulary's checks (relation,
 *  joins, order, support). Returns [] when the spec holds together. */
import { checkTree, type Node } from '@juansync7/scene-grammar';
import { partOf } from './catalogue.ts';
import type { Spec } from './scene.ts';

export function checkSpec(spec: Spec): string[] {
  const out: string[] = [];
  if (!spec || !Array.isArray(spec.parts) || !spec.key || !Array.isArray(spec.key.at) || spec.key.at.length !== 3)
    return ['[spec] a spec needs parts: Placed[] and key: { at: [x, y, z] }'];
  const seen = new Set<string>();
  let top = 0;
  for (const p of spec.parts) {
    if (!p.id) out.push('[spec] every part needs an id');
    else if (seen.has(p.id)) out.push(`[spec] id '${p.id}' is used twice`);
    const def = partOf(p.part);
    if (!def) { out.push(`[part] '${p.id}': no part '${p.part}' in the catalogue (search() lists them)`); seen.add(p.id); continue; }
    for (const k of Object.keys(p.params ?? {}))
      if (!(k in def.params)) out.push(`[param] '${p.id}': ${p.part} has no param '${k}' (it takes ${Object.keys(def.params).join(', ')})`);
    for (const [k, v] of Object.entries(p.params ?? {})) {
      const d = def.params[k];
      if (!d || typeof v !== 'number') continue;
      if ((d.min !== undefined && v < d.min) || (d.max !== undefined && v > d.max))
        out.push(`[param] '${p.id}': ${k} = ${v} is outside ${d.min}..${d.max} (${d.means})`);
    }
    if (p.on !== undefined && !seen.has(p.on)) out.push(`[on] '${p.id}' stands on '${p.on}', which is not placed before it`);
    if (def.stands === 'free' && p.on !== undefined) out.push(`[on] '${p.id}': a ${p.part} is placed where 'at' says, not on a top`);
    seen.add(p.id);
    top = Math.max(top, p.at?.[2] ?? 0);
  }
  // the tree: every part joins something placed before it, the way its relation allows, down to the ground
  const nodes: Node[] = [];
  for (const p of spec.parts) {
    const def = partOf(p.part);
    if (!def) continue;
    if (p.rel) nodes.push({ id: p.id, part: p.part, rel: p.rel, to: p.to ?? 'ground', ...(p.where ? { where: p.where } : {}) });
    else if (p.on !== undefined || def.stands === 'floor') nodes.push({ id: p.id, part: p.part, rel: 'stands on', to: p.on ?? 'ground' });
    else if (spec.world?.gravity !== false) out.push(`[support] '${p.id}': a ${p.part} placed at a point is joined to nothing; give it a relation (rel, to)`);
  }
  const info = (id: string) => { const d = partOf(id); return d ? { joins: d.joins, offers: d.offers } : undefined; };
  out.push(...checkTree(nodes, info, spec.world ?? {}).filter((f) => !f.startsWith('[order]') || !out.some((o) => o.startsWith('[on]'))));
  if (spec.key.at[2] <= top) out.push(`[key] the key stands at height ${spec.key.at[2]}, not above the scene: shadows would fall up`);
  return out;
}
