// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Plain solids to stand, stack and turn: what the stacking and orientation checks are run on. */
import { definePart } from '../part.ts';
import { topAt } from '../anchor.ts';
import { box } from '../shapes.ts';

const SOLID_JOINS = [{ rel: 'stands on', to: ['ground', 'top'] }, { rel: 'rests on', to: ['ground', 'top'] }];

export const BOX = definePart({
  id: 'box',
  name: 'Box',
  depicts: 'A plain closed box: a crate, a parcel, a plinth',
  labels: ['box', 'crate', 'parcel', 'block', 'plinth', 'case'],
  category: 'block',
  stands: 'floor',
  joins: SOLID_JOINS,
  offers: ['top', 'side'],
  params: {
    w: { default: 200, min: 10, max: 2000, means: 'along x, world units' },
    d: { default: 140, min: 10, max: 2000, means: 'along y, world units' },
    h: { default: 120, min: 5, max: 2000, means: 'height, world units' },
  },
  build: ({ w, d, h }) => ({
    solid: true,
    anchors: [topAt(h)],
    surfaces: box('box', w, d, h).map((s) => ({ ...s, P: s.P.map((r) => r.map((p) => [p[0] - w / 2, p[1] - d / 2, p[2]] as [number, number, number])) })),
  }),
});

export const BOOK = definePart({
  id: 'book',
  name: 'Closed book',
  depicts: 'A closed hardback lying flat, its page block set in from the boards',
  labels: ['book', 'hardback', 'volume', 'manual', 'notebook'],
  category: 'block',
  stands: 'floor',
  joins: SOLID_JOINS,
  offers: ['top', 'side'],
  params: {
    w: { default: 160, min: 40, max: 600, means: 'along x' },
    d: { default: 230, min: 40, max: 600, means: 'along y' },
    h: { default: 30, min: 6, max: 120, means: 'thickness' },
  },
  build: ({ w, d, h }) => {
    const shift = (dx: number, dy: number, dz: number) => (p: [number, number, number]) => [p[0] + dx, p[1] + dy, p[2] + dz] as [number, number, number];
    const b = 3;
    const parts = [
      ...box('lower', w, d, b).map((s) => ({ ...s, P: s.P.map((r) => r.map(shift(-w / 2, -d / 2, 0))) })),
      ...box('pages', w - 6, d - 8, h - 2 * b).map((s) => ({ ...s, P: s.P.map((r) => r.map(shift(-w / 2, -d / 2 + 4, b))) })),
      ...box('upper', w, d, b).map((s) => ({ ...s, P: s.P.map((r) => r.map(shift(-w / 2, -d / 2, h - b))) })),
    ];
    return { solid: true, surfaces: parts, anchors: [topAt(h)] };
  },
});
