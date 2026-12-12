// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Checks on a spec before it is drawn, so an agent's loop fails fast with a reason instead of a wrong picture.
 *  Every finding starts with a code: spec, part, param, on, key. Returns [] when the spec holds together. */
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
  if (spec.key.at[2] <= top) out.push(`[key] the key stands at height ${spec.key.at[2]}, not above the scene: shadows would fall up`);
  return out;
}
