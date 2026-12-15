/** An oak in spring, written as the scene-grammar's sentences from the ground out, then drawn.
 *
 *  The brief, as it came:
 *    "a complete oak tree with wood patterns, full leaves, in the spring, with squirrel and birds, there is bunnies
 *     at the foot of the tree and the sky is blue grass is green with variety of length"
 *
 *  Expanded into lines: every part joins something already placed, the way the vocabulary allows. What the brief
 *  left out comes from the parts' own details (the oak's roots, furrowed bark, catkins in spring; the rabbits'
 *  white scuts; real sizes for the animals) and from the world (gravity, a blue sky, spring).
 *  Run: npx tsx examples/oak.ts out/oak.svg */
import { writeFileSync } from 'node:fs';
import { checkSpec, drawScene, parseLine, type Placed, type Spec } from '../src/index.ts';

const LINES = [
  'oak grows from ground | an English oak, its limbs spreading wide',
  'meadow grows from ground | short turf with taller tufts',
  'hole set into oak at along 0.55, around 35 | an old bird hole where a branch fell',
  'squirrel sits on oak at limb 1, along 0.25, facing -60 | sitting up, looking along the branch',
  'robin:bird perches on oak at limb 2, along 0.3, facing 30',
  'blackbird:bird perches on oak at limb 3, along 0.32, facing -40',
  'robin2:bird perches on oak at limb 0, along 0.5, facing 70',
  'rabbit1:rabbit sits on ground at [150, 95], facing 25 | ears up',
  'rabbit2:rabbit sits on ground at [95, 175], facing -35 | ears laid back, grazing',
  'rabbit3:rabbit sits on ground at [230, 20], facing 80',
];

const PARAMS: Record<string, Record<string, unknown>> = {
  oak: { height: 900, spread: 1.0, seed: 8 },
  meadow: { radius: 900, clear: 55 },
  blackbird: { species: 'blackbird' },
  rabbit2: { ears: -35 },
};

export const parts: Placed[] = LINES.map((l) => {
  const n = parseLine(l);
  return { id: n.id, part: n.part, rel: n.rel, to: n.to, where: n.where, how: n.how, params: PARAMS[n.id] };
});

export const spec: Spec = {
  title: 'An oak in spring, pen and ink',
  // pen and ink: one ink; the blue sky and green grass are told by light ruled lines and tufts, not by colour
  world: { gravity: true, sky: 'sky', season: 'spring' },
  // the sun: high, to the right and a little in front, and far off, so its light is even across the meadow and
  // the crown throws its shadow back and to the left
  key: { at: [1300 * 8, -500 * 8, 3200 * 8] },
  scale: 1.15,
  parts,
};

const issues = checkSpec(spec);
if (issues.length) { console.error(issues.join('\n')); process.exit(1); }
const out = process.argv[2] ?? 'out/oak.svg';
const t0 = Date.now();
const d = drawScene(spec);
writeFileSync(out, d.svg);
console.log(d.report.sentences.join('\n'));
console.log(d.report.sense.length ? d.report.sense.join('\n') : 'sense: holds');
console.log(out, `${((Date.now() - t0) / 1000).toFixed(1)}s`, `${(d.svg.length / 1e6).toFixed(2)} MB`, JSON.stringify(d.report.shadows.map((s) => [s.receiver, s.cells])));
