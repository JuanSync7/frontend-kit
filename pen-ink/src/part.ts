// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** What a part is: a function from params to surfaces, with the words it is found by and the params it takes. */
import type { Where } from '@juansync7/scene-grammar';
import type { Strand, Surface } from './surface.ts';
import type { V3 } from './vec.ts';

/** A point on a part where something can join it, and the way out of the part there. */
export interface Frame {
  p: V3;
  out: V3;
}

/** A place a part offers to what joins it: its kind is a word from the vocabulary's anchors. */
export interface Anchor {
  kind: string;
  at: (w: Where) => Frame;
}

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
  /** Where things can join it, in its own frame. */
  anchors?: Anchor[];
  /** Grass blades, fur, catkins: tapered strokes in the world. */
  strands?: Strand[];
  /** Ground cover drawn under everything else, and taking the floor's shadows: its centre and radius. */
  underlay?: { centre: V3; radius: number };
  /** Measures of the built part, read against its identity. */
  measures?: Record<string, number>;
  /** The hollow of a container, in its own frame: its floor, its rim and its inside radius at a height. */
  cavity?: { floor: number; rim: number; radius: (z: number) => number };
  /** How the part is put together, in the vocabulary's sentences (the roots grow from the trunk at base ...). */
  structure?: string[];
}

export type Category = 'block' | 'vessel' | 'flower' | 'leaf' | 'tree' | 'ground' | 'animal' | 'detail';

export interface Part {
  id: string;
  name: string;
  depicts: string;
  labels: string[];
  category: Category;
  /** Where it goes: on the floor or a top, or anywhere (free, with floats). */
  stands: 'floor' | 'free';
  params: Record<string, Param>;
  /** The ways it may join a parent: a relation from the vocabulary and the anchors it may join. */
  joins: { rel: string; to: string[] }[];
  /** The anchors it offers to what joins it. */
  offers: string[];
  /** For relations that point it out of its parent: 'dir' passes the way out as its dir param; otherwise it is
   *  turned so its +Z points out. */
  aim?: 'dir' | 'turn';
  /** What a drawing of it most often misses, for the agent expanding a short brief (and the reason it is drawn so). */
  details?: string[];
  /** What it measures in life, from its references: each measure its build reports must fall in [min, max], or
   *  the drawing does not look like the thing (a likeness check, not a matter of taste). */
  identity?: Record<string, { min: number; max: number; means: string }>;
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
