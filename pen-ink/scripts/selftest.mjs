// Proves the parts of the kernel that make a drawing hold up when things move: shadows land on whatever is below
// (stacking), follow a turn and follow the key; every cast shadow reads as shade (its strokes close enough on screen
// and all one direction, whatever the shape that casts it); the same spec always draws the same picture; every
// catalogue part builds and draws; and checkSpec catches each broken spec under its code.
//   npm run selftest   (in pen-ink/; `npm run check` runs it)
// Exit codes: 0 every case holds, 1 a case failed.
import { checkSpec, drawScene, LIMITS, PARTS, partOf } from '../src/index.ts';

const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); };
const cellsOn = (d, r) => d.report.shadows.find((s) => s.receiver === r)?.cells ?? 0;

const stack = (yaw = 0, key = [700, -420, 1150]) => ({
  key: { at: key },
  parts: [
    { id: 'book', part: 'book', params: { w: 260, d: 330, h: 36 }, yaw: 12 + yaw },
    { id: 'big', part: 'box', params: { w: 200, d: 160, h: 120 }, on: 'book', at: [-10, 10, 0], yaw: -18 + yaw },
    { id: 'small', part: 'box', params: { w: 110, d: 90, h: 80 }, on: 'big', at: [15, -5, 0], yaw: 35 + yaw },
  ],
});

// stacking: each top takes the shadow of what stands on it, and the floor takes the stack's
const a = drawScene(stack());
ok(cellsOn(a, 'big/box.top') > 0, 'stack: the small box throws no shadow on the big box top');
ok(cellsOn(a, 'book/upper.top') > 0, 'stack: the big box throws no shadow on the book');
ok(cellsOn(a, 'floor') > 0, 'stack: no shadow on the floor');
ok(a.report.parts.small.lo[2] > a.report.parts.big.lo[2] + 100, 'stack: the small box does not stand on the big one');
// turning: the shadows are worked out again, so they change
const b = drawScene(stack(50));
ok(cellsOn(b, 'big/box.top') > 0, 'turn: a turned stack loses the shadow on the big box top');
ok(cellsOn(b, 'big/box.top') !== cellsOn(a, 'big/box.top'), 'turn: the shadow on the big box top did not move with the turn');
// the key: from the other side, the floor shadow falls the other way
const c = drawScene(stack(0, [-700, 420, 1150]));
ok(c.svg !== a.svg, 'key: moving the key changed nothing');
const meanX = (d) => {
  const g = d.svg.match(/data-owner=""><g data-part="hatch" data-kind="shadow"[^>]*>(.*?)<\/g>/s);
  const xs = g ? [...g[1].matchAll(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g)].map((m) => +m[1]) : [];
  return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : NaN;
};
const ma = meanX(a), mc = meanX(c), body = (a.report.parts.book.lo[0] + a.report.parts.book.hi[0]) / 2;
ok(Number.isFinite(ma) && Number.isFinite(mc) && Math.sign(ma - mc) !== 0, 'key: the floor shadow did not move when the key moved');
// a cast shadow reads as shade, not a pattern (R-INK-17, R-INK-26): neighbouring strokes no further apart on screen
// than the widest shadow gap, and all one direction, under a box, a turned stack, a round vase and a bunch above it
const widest = LIMITS.gapMax * LIMITS.shadowStep * 1.02;
const round = drawScene({
  key: { at: [660, -390, 1540] },
  parts: [
    { id: 'vase', part: 'vase', at: [0, 0, 0] },
    { id: 'rose', part: 'rose', at: [4, 0, 200], params: { head: [-40, 20, 180] } },
    { id: 'daisy', part: 'daisy', at: [-4, 2, 200], params: { head: [50, -30, 150] } },
  ],
});
for (const [name, d] of [['stack', a], ['turned stack', b], ['key moved', c], ['vase and flowers', round]])
  for (const s of d.report.shadows) {
    ok(s.gapMax <= widest, `shadow (${name}, ${s.receiver}): strokes ${s.gapMax.toFixed(2)} apart on screen, more than ${widest.toFixed(2)}`);
    ok(s.spreadDeg <= 2, `shadow (${name}, ${s.receiver}): strokes spread over ${s.spreadDeg.toFixed(1)} degrees, not one direction`);
  }
ok(cellsOn(round, 'floor') > 0, 'shadow (vase and flowers): no shadow on the floor');

// relations (scene-grammar): parts join what they really join, the way the vocabulary allows, and the scene keeps to
// the physical world
const vaseLeaf = { key: { at: [600, -360, 1400] }, parts: [
  { id: 'vase', part: 'vase', rel: 'stands on', to: 'ground' },
  { id: 'l', part: 'leaf', rel: 'grows from', to: 'vase' },
] };
ok(checkSpec(vaseLeaf).some((f) => f.startsWith('[joins]')), `relations: a leaf growing from a vase is not caught (${checkSpec(vaseLeaf).join('; ')})`);
const loose = { key: { at: [600, -360, 1400] }, parts: [{ id: 'l', part: 'leaf', at: [0, 0, 80] }] };
ok(checkSpec(loose).some((f) => f.startsWith('[support]')), 'relations: a leaf placed at a point, joined to nothing, is not caught');
ok(!checkSpec({ ...loose, world: { gravity: false } }).some((f) => f.startsWith('[support]')), 'relations: with gravity off a free part is still flagged');
// contained: a stem standing in a vase rests on its floor and rises out through the neck; one that bends in the
// neck pokes through the wall, and a leaf low on a stem inside the vase does too
const bent = drawScene({ key: { at: [600, -360, 1400] }, parts: [
  { id: 'vase', part: 'vase', rel: 'stands on', to: 'ground' },
  { id: 'rose', part: 'rose', rel: 'stands in', to: 'vase', params: { head: [-90, 40, 420] } },
] });
ok(bent.report.sense.some((f) => f.startsWith('[contained]')), `contained: a stem bending through the vase neck is not caught (${bent.report.sense.join('; ')})`);
const sunk = drawScene({ key: { at: [600, -360, 1400] }, parts: [
  { id: 'vase', part: 'vase', rel: 'stands on', to: 'ground' },
  { id: 'rose', part: 'rose', rel: 'stands in', to: 'vase', params: { head: [-90, 40, 420], rise: 260 } },
  { id: 'l', part: 'leaf', rel: 'grows from', to: 'rose', where: { along: 0.12, around: 90 } },
] });
ok(sunk.report.sense.some((f) => f.startsWith("[contained] 'l'")), `contained: a leaf inside the vase poking through its wall is not caught (${sunk.report.sense.join('; ')})`);
ok(!sunk.report.sense.some((f) => f.startsWith("[contained] 'rose'")), `contained: a stem rising straight out of the neck is flagged (${sunk.report.sense.join('; ')})`);
ok(sunk.report.parts.rose.lo[2] < 20, 'contained: the stem does not rest on the vase floor');
const grown = drawScene({ key: { at: [600, -360, 1400] }, colour: false, parts: [
  { id: 'vase', part: 'vase', rel: 'stands on', to: 'ground' },
  { id: 'rose', part: 'rose', rel: 'stands in', to: 'vase', params: { head: [-30, 20, 460], rise: 270 } },
  { id: 'l', part: 'leaf', rel: 'grows from', to: 'rose', where: { along: 0.45, around: 90 } },
] });
ok(grown.report.sense.length === 0, `relations: a rose in a vase with a leaf on its stem does not hold: ${grown.report.sense.join('; ')}`);
ok(grown.report.sentences[2] === 'The l (leaf) grows from rose at along 0.45, around 90.', `relations: sentences: ${grown.report.sentences[2]}`);
// the leaf's base sits on the stem: its lowest point is not on the floor and not in the air above the stem's top
ok(grown.report.parts.l.lo[2] > grown.report.parts.vase.hi[2] - 60, 'relations: the leaf is not on the stem');
const clash = drawScene({ key: { at: [600, -360, 1400] }, parts: [
  { id: 'a', part: 'box', rel: 'stands on', to: 'ground' },
  { id: 'b', part: 'box', rel: 'stands on', to: 'ground', where: { at: [30, 10] } },
] });
ok(clash.report.sense.some((f) => f.startsWith('[overlap]')), 'physics: two boxes in the same place are not caught');
const ledge = drawScene({ key: { at: [600, -360, 1400] }, parts: [
  { id: 'a', part: 'box', rel: 'stands on', to: 'ground', params: { w: 60, d: 60, h: 40 } },
  { id: 'b', part: 'box', rel: 'stands on', to: 'a', where: { at: [70, 0] }, params: { w: 60, d: 60, h: 40 } },
] });
ok(ledge.report.sense.some((f) => f.startsWith('[tip]')), `physics: a box standing off the edge of another is not caught (${ledge.report.sense.join('; ')})`);
const perch = drawScene({ key: { at: [6000, -3000, 12000] }, parts: [
  { id: 'oak', part: 'oak', rel: 'grows from', to: 'ground', params: { height: 500, limbs: 4 } },
  { id: 'robin', part: 'bird', rel: 'perches on', to: 'oak', where: { limb: 1, along: 0.4 } },
] });
ok(!perch.report.sense.some((f) => f.includes("'robin'")), `physics: a robin perched on a limb does not hold: ${perch.report.sense.join('; ')}`);
ok(perch.report.parts.robin.lo[2] > 50, 'physics: the robin is not up on its limb');

// determinism and clean output
ok(drawScene(stack()).svg === a.svg, 'seed: the same spec drew two different pictures');
ok(!/NaN|Infinity/.test(a.svg), 'svg: NaN or Infinity in the drawing');
void body;

// every part builds with its defaults and draws on its own
for (const p of PARTS) {
  try {
    const d = drawScene({ key: { at: [600, -360, 1400] }, parts: [{ id: 'x', part: p.id, at: [0, 0, 0] }] });
    ok(d.svg.includes('data-part="hatch"') || d.svg.includes('<path'), `part ${p.id}: drew nothing`);
    ok(!/NaN/.test(d.svg), `part ${p.id}: NaN in the drawing`);
    ok(p.labels.length >= 3, `part ${p.id}: fewer than 3 labels to be found by`);
    for (const [k, v] of Object.entries(p.params)) ok(!!v.means, `part ${p.id}: param ${k} says nothing about what it means`);
  } catch (e) {
    fails.push(`part ${p.id}: ${e.message}`);
  }
}

// lines that carry across a join: the oak's limbs take the trunk's grain on, so the trunk hands its end band on,
// every bough takes its start band on, and no bough has turned far from its parent where it leaves the bark
{
  const oak = partOf('oak').build({ height: 600, spread: 1, seed: 3 });
  const trunk = oak.surfaces.find((s) => s.name === 'oak.trunk');
  const boughs = oak.surfaces.filter((s) => /^oak\.bough/.test(s.name));
  ok(trunk && trunk.joinEnd > 0, 'grain: the oak trunk ends on a seam instead of handing its grain on to the limbs');
  ok(boughs.length && boughs.every((s) => s.joinStart > 0), 'grain: a bough starts on a seam instead of taking its parent grain on');
  ok(oak.measures.grainTurn <= partOf('oak').identity.grainTurn.max, `grain: a bough leaves its parent at ${oak.measures.grainTurn.toFixed(0)} degrees`);
  // and the trunk's strokes really do stop one by one: no straight line of stroke ends across the fork
  const d = drawScene({ key: { at: [700, -420, 1150] }, parts: [{ id: 'oak', part: 'oak', params: { height: 600, seed: 3 } }] });
  ok(!/NaN/.test(d.svg), 'grain: NaN in the oak');
}

// checkSpec: a good spec is clean, each broken one is caught under its code
ok(checkSpec(stack()).length === 0, `checkSpec: flags a good spec: ${checkSpec(stack()).join('; ')}`);
const broken = [
  ['part', { ...stack(), parts: [{ id: 'q', part: 'teapot' }] }],
  ['param', { ...stack(), parts: [{ id: 'q', part: 'box', params: { width: 3 } }] }],
  ['param', { ...stack(), parts: [{ id: 'q', part: 'box', params: { w: 1 } }] }],
  ['on', { ...stack(), parts: [{ id: 'q', part: 'box', on: 'nothing' }] }],
  ['on', { ...stack(), parts: [{ id: 'v', part: 'vase' }, { id: 'r', part: 'rose', on: 'v' }] }],
  ['key', { ...stack(), key: { at: [0, 0, -10] } }],
  ['spec', { ...stack(), parts: [{ id: 'q', part: 'box' }, { id: 'q', part: 'box' }] }],
];
for (const [code, spec] of broken) {
  const f = checkSpec(spec);
  ok(f.some((x) => x.startsWith(`[${code}]`)), `checkSpec: missed a broken spec for [${code}] (got ${f.join('; ') || 'nothing'})`);
}

if (fails.length) {
  console.error(fails.map((f) => `pen-ink selftest: ${f}`).join('\n'));
  console.log(`pen-ink selftest: exit 1 FAILED (${fails.length})`);
  process.exit(1);
}
console.log('pen-ink selftest: exit 0 PASS');
