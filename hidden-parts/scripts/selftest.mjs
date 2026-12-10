// Proves each check still catches what it is for: a good part and a good scene (garmr) pass with no finding,
// and each broken fixture (the good one with one thing wrong) is caught under the code it is for.
//   npm run selftest   (in hidden-parts/; `npm run check` runs it)
// Exit codes: 0 every fixture caught and the good ones clean, 1 a check missed its fixture or flagged a good
// one, 2 the fixtures could not be built.
import { auditCatalogue, auditPart } from '../src/audit.ts';
import { PARTS } from '../src/catalogue.ts';
import { checkSpec } from '../src/coherence.ts';
import { definePart } from '../src/part.ts';
import { garmr } from './fixtures/garmr.ts';

/** A good part: a box on the floor with a port, a top, a lid that turns and may be hot. */
const good = {
  id: 'fixture-box',
  name: 'Fixture box',
  depicts: 'A box with a lid',
  labels: ['box', 'store', 'thing', 'container'],
  category: 'storage',
  stands: 'floor',
  front: 'any',
  from: '2026-12-10-fixture',
  params: { h: { default: 0.4, min: 0.3, max: 0.5, means: 'height, metres' } },
  box: (p) => [-0.2, 0, -0.2, 0.2, p.h + 0.02, 0.2],
  foot: () => [-0.2, -0.2, 0.2, 0.2],
  anchors: () => ({ port: { at: [-0.2, 0.1, 0], kind: 'port', means: 'a lead' } }),
  tops: (p) => ({ top: { y: p.h + 0.02, area: [-0.2, -0.2, 0.2, 0.2] } }),
  movers: (p) => [{ name: 'lid', pivot: [0, p.h, 0], motions: ['turnX'], means: 'the lid' }],
  hot: ['lid'],
  build(k, p, o) {
    k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2));
    k.moving('lid', [0, p.h, 0], () =>
      k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2, { tier: o.hot === 'lid' ? 'hot' : 'edge' }),
    );
  },
};
const part = (over) => definePart({ ...good, ...over });

const partCases = [
  ['name', { id: 'Fixture_Box' }],
  ['name', { category: 'gadget' }],
  ['label', { labels: ['box', 'box'] }],
  ['param', { params: { h: { default: 0.9, min: 0.3, max: 0.5, means: 'height' } } }],
  [
    'build',
    {
      build: () => {
        throw new Error('broken');
      },
    },
  ],
  ['box', { box: (p) => [-0.1, 0, -0.1, 0.1, p.h, 0.1] }],
  ['box', { box: (p) => [-0.5, 0, -0.5, 0.5, p.h + 0.02, 0.5] }],
  [
    'object',
    {
      build: (k, p) => {
        k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2);
        k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2));
      },
    },
  ],
  ['mover', { movers: () => [] }],
  ['foot', { foot: () => [-0.6, -0.2, 0.2, 0.2] }],
  ['anchor', { anchors: () => ({ port: { at: [-0.9, 0.1, 0], kind: 'port', means: 'a lead' } }) }],
  ['top', { tops: () => ({ top: { y: 0.42, area: [-0.6, -0.2, 0.2, 0.2] } }) }],
  [
    'hot',
    {
      build: (k, p) => {
        k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2));
        k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2));
      },
    },
  ],
  [
    'hot',
    {
      build: (k, p) => {
        k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2, { tier: 'hot' }));
        k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2, { tier: 'hot' }));
      },
    },
  ],
];

/** garmr with one change: `edit` gets a deep copy to break. */
const scene = (edit) => {
  const s = structuredClone(garmr);
  edit(s);
  return s;
};
const inst = (s, id) => s.parts.find((p) => p.id === id);
const specCases = [
  ['spec', (s) => void (s.id = 'garmr')],
  ['spec', (s) => void (s.floor = 4)],
  ['concept', (s) => void s.concepts.splice(2)],
  ['concept', (s) => void (s.concepts[4].parts = [])],
  ['place', (s) => void (inst(s, 'provider').part = 'no-such-part')],
  ['place', (s) => void (inst(s, 'queue-1').on = 'gate.top')],
  ['name', (s) => void (inst(s, 'provider').id = 'gate')],
  ['param', (s) => void (inst(s, 'ledger-desk').params.h = 3)],
  ['yaw', (s) => void (inst(s, 'provider').yaw = 45)],
  ['front', (s) => void (inst(s, 'budget').yaw = 180)],
  ['support', (s) => void delete inst(s, 'ledger').on],
  ['support', (s) => void (inst(s, 'gate').on = 'lane.top')],
  ['support', (s) => void (inst(s, 'ledger').at = [2.4, 0.68])],
  ['frame', (s) => void (inst(s, 'provider').at = [2.55, 1.9])],
  ['carried', (s) => void (inst(s, 'gate').carried = true)],
  ['overlap', (s) => void (inst(s, 'queue-2').at = [0.4, 1.9])],
  ['link', (s) => void (s.links[0].to = 'budget.nowhere')],
  ['link', (s) => void (s.links[0].via = [[1.0, 0.04, 1.0]])],
  ['link', (s) => void (s.links[1].via = [[1.385, 0.1, 1.42], [1.385, 0.1, 0.68], [1.835, 0.1, 0.68]].map(([x, y, z]) => [x - 0.6, y, z]))], // prettier-ignore
  ['link', (s) => void (s.links[1].via[1][1] = -0.05) || void (s.links[1].via[2][1] = -0.05)],
  ['motion', (s) => void (s.motion.cycle = 20)],
  ['motion', (s) => void (s.motion.tracks[1].channel = 'moveY')],
  ['motion', (s) => void (s.motion.tracks[1].mover = 'gate.arm')],
  ['motion', (s) => void (s.motion.tracks = s.motion.tracks.map((t) => ({ ...t, keys: t.keys.map(([a, v]) => [2.7 + a * 0.35, v]) })))], // prettier-ignore
  ['frame', (s) => void (s.motion.tracks[2].keys[1][1] = 2.5)],
  ['hot', (s) => void (s.hot = 'provider')],
  ['hot', (s) => void (s.motion.tracks = s.motion.tracks.filter((t) => t.mover !== 'budget.hold'))],
];

let failed = 0;
const expect = (label, code, findings) => {
  const caught = findings.some((f) => f.startsWith(`[${code}]`));
  if (!caught) {
    failed++;
    console.log(`  MISSED ${label}: expected [${code}], got ${findings.length ? findings.join(' | ') : 'nothing'}`);
  }
};
const clean = (label, findings) => {
  if (findings.length) {
    failed++;
    console.log(`  FLAGGED GOOD ${label}: ${findings.join(' | ')}`);
  }
};

let total = 0;
try {
  clean('part fixture-box', auditPart(part({})));
  clean('scene garmr', checkSpec(garmr));
  partCases.forEach(([code, over], i) => expect(`part case ${i} (${code})`, code, auditPart(part(over))));
  expect('catalogue with a twice-used id', 'name', auditCatalogue([part({}), part({})]));
  specCases.forEach(([code, edit], i) => expect(`scene case ${i} (${code})`, code, checkSpec(scene(edit))));
  // Reuse is asked of scenes from 2026-12-10: one drawn mostly from parts first drawn for itself is caught.
  const own = part({ id: 'own-box', from: '2026-12-11-own' });
  PARTS.push(own);
  const ownScene = scene((s) => {
    s.id = '2026-12-11-own';
    s.day = '2026-12-11';
    for (const id of ['queue-1', 'queue-2', 'provider']) inst(s, id).part = 'own-box';
    for (const p of s.parts) if (!['queue-1', 'queue-2', 'provider', 'budget'].includes(p.id)) p.part = 'own-box';
    for (const p of s.parts) if (p.part === 'own-box') delete p.params;
  });
  expect('scene drawn from its own parts (reuse)', 'reuse', checkSpec(ownScene));
  PARTS.pop();
  total = partCases.length + specCases.length + 2;
} catch (e) {
  console.error(`hidden-parts selftest: could not build the fixtures: ${e instanceof Error ? e.stack : e}`);
  console.log('hidden-parts selftest: exit 2 CANNOT: the fixtures could not be built');
  process.exit(2);
}
console.log(
  failed
    ? `hidden-parts selftest: exit 1 FAILED: ${failed} check(s) missed a broken fixture or flagged a good one`
    : `hidden-parts selftest: exit 0 OK: ${total} broken fixtures caught, the good part and scene clean`,
);
process.exit(failed ? 1 : 0);
