// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Every part, by id, and a search by the words it is found by. */
import type { Part } from './part.ts';
import { BOOK, BOX } from './parts/blocks.ts';
import { BOTANICAL } from './parts/botanical.ts';
import { OUTDOORS } from './parts/outdoors.ts';
import { VASE } from './parts/vessels.ts';

export const PARTS: Part[] = [BOX, BOOK, VASE, ...BOTANICAL, ...OUTDOORS];

export const partOf = (id: string): Part | undefined => PARTS.find((p) => p.id === id);

/** Parts whose id, name or labels hold the word. */
export const search = (word: string): Part[] => {
  const w = word.toLowerCase();
  return PARTS.filter((p) => p.id.includes(w) || p.name.toLowerCase().includes(w) || p.labels.some((l) => l.includes(w)));
};

/** The catalogue as data (no build functions), for catalogue.json and for an agent to read. */
export const entryOf = (p: Part) => ({
  id: p.id, name: p.name, depicts: p.depicts, labels: p.labels, category: p.category, stands: p.stands,
  joins: p.joins, offers: p.offers, details: p.details ?? [], params: p.params,
});
