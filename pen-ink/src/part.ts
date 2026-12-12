// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** What a part is: a function from params to surfaces, with the words it is found by and the params it takes. */
import type { Surface } from './surface.ts';

export interface Param {
  default: number | string | boolean | number[];
  min?: number;
  max?: number;
  means: string;
}

export interface Built {
  surfaces: Surface[];
  /** Draw as one piece in painter's order (a box); curved and organic parts interleave with others. */
  solid?: boolean;
  /** Placed where `at` says, not dropped onto the floor (a flower whose stem starts inside a vase). */
  floats?: boolean;
}

export type Category = 'block' | 'vessel' | 'flower' | 'leaf';

export interface Part {
  id: string;
  name: string;
  depicts: string;
  labels: string[];
  category: Category;
  /** Where it goes: on the floor or a top, or anywhere (free, with floats). */
  stands: 'floor' | 'free';
  params: Record<string, Param>;
  build: (p: Record<string, unknown>) => Built;
}

/** A part with its params filled from the defaults, numbers clamped to their range. */
export function definePart(def: Omit<Part, 'build'> & { build: (p: Record<string, any>) => Built }): Part {
  return {
    ...def,
    build: (given) => {
      const p: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(def.params)) {
        let x = given[k] ?? v.default;
        if (typeof x === 'number' && v.min !== undefined) x = Math.max(v.min, x);
        if (typeof x === 'number' && v.max !== undefined) x = Math.min(v.max, x);
        p[k] = x;
      }
      for (const k of Object.keys(given)) if (!(k in def.params)) throw new Error(`pen-ink: ${def.id} has no param '${k}'`);
      return def.build(p);
    },
  };
}
