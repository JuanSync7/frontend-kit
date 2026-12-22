// Proves each check still catches what it is for: a good part and a good scene (garmr) pass with no finding,
// and each broken fixture (the good one with one thing wrong) is caught under the code it is for.
//   npm run selftest   (in hidden-parts/; `npm run check` runs it)
// Exit codes: 0 every fixture caught and the good ones clean, 1 a check missed its fixture or flagged a good
// one, 2 the fixtures could not be built.
import { auditCatalogue, auditPart } from '../src/audit.ts';
import { PARTS } from '../src/catalogue.ts';
import { checkSpec } from '../src/coherence.ts';
import { compositionIssues } from '../src/composition.ts';
import { act, rides } from '../src/actions.ts';
import { loopIssues, returnIssues } from '../src/actioncheck.ts';
import { thenBack, thereAndBack } from '../src/motion.ts';
import { definePart } from '../src/part.ts';
import { checkVariety, leadShares, originIssues, reuseOf } from '../src/variety.ts';
import { search } from '../src/catalogue.ts';
import { stem } from '../src/words.ts';
import { garmr } from './fixtures/garmr.ts';

/** How the fixture box's lid moves: it opens on its hinge edge, to its stop. */
const LID = act('open', 'turnX', [-1.9, 0], 'its hinge along the back edge');
/** The lid declared another way (a broken case), the tag still on it. */
const lidDoes = (d) => (p) => [{ name: 'lid', pivot: [0, p.h, 0], does: [d], means: 'the lid' }, good.movers(p)[1]]; // prettier-ignore

/** A good part: a box on the floor with a port, a top, a lid that turns, and a tag on the lid that turns with it
 *  and may be hot: a small accent on the object, never the lid itself. */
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
  box: (p) => [-0.2, 0, -0.2, 0.2, p.h + 0.025, 0.2],
  foot: () => [-0.2, -0.2, 0.2, 0.2],
  anchors: () => ({ port: { at: [-0.2, 0.1, 0], kind: 'port', means: 'a lead' } }),
  tops: (p) => ({ top: { y: p.h + 0.02, area: [-0.2, -0.2, 0.2, 0.2] } }),
  movers: (p) => [
    { name: 'lid', pivot: [0, p.h, 0], does: [LID], means: 'the lid' },
    { name: 'tag', pivot: [0, p.h, 0], does: [rides(LID, 'lid')], means: 'the tag on the lid' },
  ],
  hot: ['tag'],
  build(k, p, o) {
    k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2));
    k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2));
    k.moving('tag', [0, p.h, 0], () => tag(k, o.hot === 'tag' ? 'hot' : 'edge'));
  },
};
/** The tag on the lid: a small card with a line written on it, a hair (1 mm) proud of it. */
function tag(k, tier, line = 0.025) {
  k.box(-0.06, 0.02, -0.04, 0.06, 0.024, 0.04, { tier });
  k.line([[-0.04, line, 0], [0.04, line, 0]], tier === 'hot' ? 'hot' : 'soft'); // prettier-ignore
}
const part = (over) => definePart({ ...good, ...over });
/** The box and its lid, drawn plain; `rest` draws what else the case needs. */
const plain = (k, p) => {
  k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2));
  k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2));
};
const drawer = (more) => (p) => [...good.movers(p), ...more.map((name) => ({ name, pivot: [0, 0, 0], does: [act('slide', 'moveX', [0, 0.3], 'its runners in the box')], means: name }))]; // prettier-ignore
const HOT = { fill: 'signal', tier: 'hot' };

/** The file in the drawer (the knowledge card's sheet): a drawer that slides and a thin file standing in it, its
 *  lines written a hair proud: the hot piece, drawn the same hot or not but for its tier. */
const fileInDrawer = part({
  hot: ['file'],
  movers: drawer(['drawer', 'file']),
  build(k, p, o) {
    good.build(k, p, { hot: null });
    k.moving('drawer', [0, 0, 0], () => {
      k.box(-0.15, 0.05, -0.15, 0.18, 0.06, 0.15);
      k.box(0.18, 0.05, -0.15, 0.2, 0.15, 0.15);
    });
    const tier = o.hot === 'file' ? 'hot' : 'soft';
    k.moving('file', [0, 0, 0], () => {
      k.box(-0.004, 0.06, -0.08, 0.004, 0.2, 0.08, { tier: o.hot === 'file' ? 'hot' : 'edge' });
      for (let r = 0; r < 4; r++) k.line([[0.005, 0.18 - r * 0.025, -0.06], [0.005, 0.18 - r * 0.025, 0.06]], tier); // prettier-ignore
    });
  },
});

const partCases = [
  // A footprint whose centre is not the part's origin: a scene placing it by `at` would stand it 4 cm off.
  ['foot', { box: (p) => [-0.2, 0, -0.2, 0.28, p.h + 0.02, 0.2], foot: () => [-0.2, -0.2, 0.28, 0.2] }],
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
  ['mover', { movers: (p) => good.movers(p).map((m) => ({ ...m, does: [] })) }],
  // The vocabulary of motion (the owner, 11 December 2026): a lid does not slide about its hinge; an open stops
  // within half a turn; an action names its mechanism; a spin has a period that divides a turn, and no range; a
  // rider rides a mover of the part; a part carried whole travels, it is not lifted.
  ['action', { movers: lidDoes({ ...LID, action: 'slide' }) }],
  ['action', { movers: lidDoes({ ...LID, range: [-4, 0] }) }],
  ['action', { movers: lidDoes({ ...LID, by: 'hinge' }) }],
  ['action', { movers: lidDoes({ action: 'spin', channel: 'turnX', period: 1, by: 'its axle through the box' }) }],
  ['action', { movers: lidDoes({ action: 'spin', channel: 'turnX', period: Math.PI, range: [0, 1], by: 'its axle through the box' }) }], // prettier-ignore
  ['action', { movers: lidDoes({ ...LID, action: 'wobble' }) }],
  ['action', { movers: (p) => [good.movers(p)[0], { ...good.movers(p)[1], does: [rides(LID, 'door')] }] }],
  ['action', { carried: [act('lift', 'moveY', [0, 1], 'a crane’s hook above')] }],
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
  ['anchor', { stands: 'top' }],
  // A k.object inside a k.moving: alone it looks right, placed in a scene it lands twice as far out (round 2).
  [
    'place',
    {
      build: (k, p, o) => {
        k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2));
        k.moving('lid', [0, p.h, 0], () => k.object('lid-plate', () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2)));
        k.moving('tag', [0, p.h, 0], () => tag(k, o.hot === 'tag' ? 'hot' : 'edge'));
      },
    },
  ],
  // A part 2.8 m long: true to its box, but no 2.6 m floor's frame holds it.
  [
    'frame',
    {
      box: (p) => [-1.4, 0, -0.2, 1.4, p.h + 0.02, 0.2],
      foot: () => [-1.4, -0.2, 1.4, 0.2],
      tops: (p) => ({ top: { y: p.h + 0.02, area: [-1.4, -0.2, 1.4, 0.2] } }),
      build: (k, p, o) => {
        k.object('body', () => k.box(-1.4, 0, -0.2, 1.4, p.h, 0.2));
        k.moving('lid', [0, p.h, 0], () => k.box(-1.4, 0, -0.2, 1.4, 0.02, 0.2));
        k.moving('tag', [0, p.h, 0], () => tag(k, o.hot === 'tag' ? 'hot' : 'edge'));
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
  // The hot thing is a small accent on the object, and the hot tone changes colour, never shape (the owner, 10
  // December 2026). Caught: the lid made hot (a slab on the box's top); the whole box made hot; a drawer whose
  // front is filled with the signal over its handle; a front made its own piece, laid on its drawer; a hot that
  // adds a line, and one that drops one; a tag filled with the signal undeclared; a tag declared a plain solid
  // with a line on it; a tag whose line lies on its face, not proud of it.
  ['hot-shape', { hot: ['lid'], build: (k, p, o) => (k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2)), k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2, { tier: o.hot === 'lid' ? 'hot' : 'edge' })), k.moving('tag', [0, p.h, 0], () => tag(k, 'edge'))) }], // prettier-ignore
  ['hot-shape', { hot: ['body'], build: (k, p, o) => (k.object('body', () => k.box(-0.2, 0, -0.2, 0.2, p.h, 0.2, { tier: o.hot === 'body' ? 'hot' : 'edge' })), k.moving('lid', [0, p.h, 0], () => k.box(-0.2, 0, -0.2, 0.2, 0.02, 0.2)), k.moving('tag', [0, p.h, 0], () => tag(k, 'edge'))) }], // prettier-ignore
  ['hot-shape', { hot: ['drawer'], movers: drawer(['drawer']), build: (k, p, o) => (good.build(k, p, { hot: null }), k.moving('drawer', [0, 0, 0], () => (k.box(-0.15, 0.05, -0.15, 0.18, 0.15, 0.15), k.box(0.18, 0.05, -0.15, 0.2, 0.15, 0.15, o.hot === 'drawer' ? HOT : {}), k.line([[0.201, 0.1, -0.05], [0.201, 0.1, 0.05]], 'soft')))) }], // prettier-ignore
  ['hot-shape', { hot: ['front'], movers: drawer(['drawer', 'front']), build: (k, p, o) => (good.build(k, p, { hot: null }), k.moving('drawer', [0, 0, 0], () => k.box(-0.15, 0.05, -0.15, 0.18, 0.15, 0.15)), k.moving('front', [0, 0, 0], () => k.box(0.18, 0.05, -0.15, 0.2, 0.15, 0.15, { tier: o.hot === 'front' ? 'hot' : 'edge' }))) }], // prettier-ignore
  ['hot-shape', { build: (k, p, o) => (good.build(k, p, o), o.hot === 'tag' && k.moving('tag', [0, p.h, 0], () => k.line([[-0.04, 0.025, 0.02], [0.04, 0.025, 0.02]], 'hot'))) }], // prettier-ignore
  ['hot-shape', { build: (k, p, o) => (plain(k, p), k.moving('tag', [0, p.h, 0], () => (k.box(-0.06, 0.02, -0.04, 0.06, 0.024, 0.04, { tier: o.hot === 'tag' ? 'hot' : 'edge' }), o.hot !== 'tag' && k.line([[-0.04, 0.025, 0], [0.04, 0.025, 0]], 'soft')))) }], // prettier-ignore
  ['hot-shape', { build: (k, p, o) => (plain(k, p), k.moving('tag', [0, p.h, 0], () => k.box(-0.06, 0.02, -0.04, 0.06, 0.024, 0.04, o.hot === 'tag' ? HOT : {}))) }], // prettier-ignore
  ['hot-shape', { hotFill: { tag: 'solid' }, build: (k, p, o) => (plain(k, p), k.moving('tag', [0, p.h, 0], () => (k.box(-0.06, 0.02, -0.04, 0.06, 0.024, 0.04, o.hot === 'tag' ? HOT : {}), k.line([[-0.04, 0.025, 0], [0.04, 0.025, 0]], o.hot === 'tag' ? 'hot' : 'soft')))) }], // prettier-ignore
  ['hot-shape', { build: (k, p, o) => (plain(k, p), k.moving('tag', [0, p.h, 0], () => tag(k, o.hot === 'tag' ? 'hot' : 'edge', 0.024))) }], // prettier-ignore
];

/** garmr with one change: `edit` gets a deep copy to break. */
const scene = (edit) => {
  const s = structuredClone(garmr);
  edit(s);
  return s;
};
const inst = (s, id) => s.parts.find((p) => p.id === id);
const track = (s, mover) => s.motion.tracks.find((t) => t.mover === mover);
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
  ['action', (s) => void (track(s, 'gate.boom').action = 'slide')],
  ['motion', (s) => void (track(s, 'gate.boom').mover = 'gate.arm')],
  ['motion', (s) => void (s.motion.tracks = s.motion.tracks.map((t) => ({ ...t, keys: t.keys.map(([a, v]) => [2.7 + a * 0.35, v]) })))], // prettier-ignore
  ['frame', (s) => void (track(s, 'request').keys[1][1] = 2.5)],
  ['link', (s) => void s.links[0].via.slice(0, 3).forEach((c) => (c[0] = 1.12))],
  ['link', (s) => void [1, 2, 3].forEach((i) => (s.links[1].via[i][1] = 0.3))],
  ['motion', (s) => void (s.motion.tracks = [{ mover: 'budget.hold', action: 'fill', keys: [[0, 0.9], [0.4, 1], [2.1, 1], [2.5, 0.9]] }])], // prettier-ignore
  ['signature', (s) => void (delete s.signature, (s.id = '2026-12-11-garmr'), (s.day = '2026-12-11'))],
  ['signature', (s) => void (s.signature.noun = 'quota')],
  ['signature', (s) => void (s.signature = { part: 'provider', noun: 'budget' })],
  ['signature', (s) => void (s.signature.part = 'nowhere')],
  ['hot', (s) => void (s.hot = 'provider')],
  // Composition and prominence (round 2): the same parts on a larger floor; a waiting parcel as the signature;
  // the ledger's written line as the hot piece; a host that carries nothing, and a host made the signature.
  ['compose', (s) => void (s.floor = 3)],
  ['prominence', (s) => void (s.signature = { part: 'queue-1', noun: 'request' })],
  ['prominence', (s) => void (s.hot = 'ledger.entry')],
  ['concept', (s) => void ((inst(s, 'ledger-store').role = 'host'), (s.concepts[3].parts = ['ledger-desk', 'ledger']))], // prettier-ignore
  ['concept', (s) => void ((inst(s, 'ledger-desk').role = 'host'), (s.concepts[3].parts = ['ledger-store', 'ledger']), (s.source += ' at a desk'), (s.signature = { part: 'ledger-desk', noun: 'desk' }))], // prettier-ignore
  ['motion', (s) => void (s.motion.tracks = s.motion.tracks.filter((t) => t.action === 'scribble'))],
  ['hot', (s) => void (s.motion.tracks = s.motion.tracks.filter((t) => t.mover !== 'budget.tag'))],
  // The loop closes (the owner, 11 December 2026: "it should not suddenly restart"): a request that travels out
  // and is never brought back (the old hard restart); a line written and never drawn out; a barrier run at one
  // steady rate; a `shown` window, which popped a mover out to hide the restart.
  ['loop', (s) => void track(s, 'request').keys.splice(2)],
  ['loop', (s) => void (track(s, 'ledger.entry').keys = [[2.15, 0], [2.55, 1]])],
  ['loop', (s) => void (track(s, 'gate.boom').ease = 'steady')],
  ['spec', (s) => void (track(s, 'request').shown = [0, 4.6])],
  // A mover does only what its part declares, within its range: a boom lifted past its stop; a request with no
  // lane under it (nothing slides across the bare floor); a request carried off its lane's end; a tag whose
  // hold moves without it, and a tag that does not follow its hold.
  ['action', (s) => void (track(s, 'gate.boom').keys[1][1] = -2.5)],
  ['action', (s) => void delete inst(s, 'request').on],
  ['action', (s) => void (track(s, 'request').keys = [[1.15, 0], [1.95, 1.2], [4.05, 1.2], [4.85, 0]])],
  ['action', (s) => void (s.motion.tracks = s.motion.tracks.filter((t) => t.mover !== 'budget.tag'))],
  ['action', (s) => void (track(s, 'budget.tag').keys[1][1] = 0.3)],
  // The lead: an action no track does, a word that is no action, and a scene where everything slides.
  ['lead', (s) => void (s.motion.lead = 'spin')],
  ['lead', (s) => void (s.motion.lead = 'wobble')],
  ['lead', (s) => void ((s.motion.lead = 'travel'), (s.motion.tracks = [track(s, 'request')]))],
  // Reuse reaches back to the first radar day: garmr, not marked its run's origin, reuses only the table.
  ['reuse', (s) => void delete s.origin],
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

let [total, shapes] = [0, 0];
try {
  clean('part fixture-box', auditPart(part({})));
  clean('a file in a drawer (hot-shape)', auditPart(fileInDrawer));
  clean('scene garmr', checkSpec(garmr));
  partCases.forEach(([code, over], i) => expect(`part case ${i} (${code})`, code, auditPart(part(over))));
  expect('catalogue with a twice-used id', 'name', auditCatalogue([part({}), part({})]));
  specCases.forEach(([code, edit], i) => expect(`scene case ${i} (${code})`, code, checkSpec(scene(edit))));
  // A table that only carries the ledger, marked a host, needs no concept of its own; links may be left out.
  clean('garmr with its desk a host', checkSpec(scene((s) => void ((inst(s, 'ledger-desk').role = 'host'), (s.concepts[3].parts = ['ledger-store', 'ledger'])))),); // prettier-ignore
  clean('garmr with no links', checkSpec(scene((s) => void delete s.links)));
  const revealOnly = checkSpec(
    scene((s) => void (s.motion.tracks = s.motion.tracks.filter((t) => t.action === 'scribble'))),
  );
  if (!revealOnly.some((f) => f.includes('every track is a reveal'))) {
    failed++;
    console.log(`  MISSED a reveal-only motion: got ${revealOnly.join(' | ') || 'nothing'}`);
  }
  // Each limit of the composition, at the edge of a good composition.
  const fine = { floor: 0.3, quarters: { back: 0.3, right: 0.3, left: 0.3, front: 0.3 }, card: 0.2, signature: 0.05, hotInk: 120 }; // prettier-ignore
  const compose = (over) => {
    const out = [];
    compositionIssues({ ...fine, ...over }, garmr, (c, m) => void out.push(`[${c}] ${m}`));
    return out;
  };
  clean('a good composition', compose({}));
  const compositions = [['compose', { floor: 0.2 }], ['compose', { floor: 0.7 }], ['compose', { quarters: { ...fine.quarters, left: 0 } }], ['compose', { card: 0.1 }], ['prominence', { signature: 0.002 }], ['prominence', { hotInk: 30 }]]; // prettier-ignore
  compositions.forEach(([code, over], i) => expect(`composition case ${i} (${code})`, code, compose(over)));
  // One finding gives every number at once: a card too small also prints the floor, each quarter and the hot pixels.
  const all = compose({ card: 0.1 }).find((f) => f.includes('every number at rest'));
  if (!all || !['floor 0.300', 'left 0.30', 'card 0.100', 'signature 0.0500', 'hot ink 120 px'].every((x) => all.includes(x))) {
    failed++;
    console.log(`  MISSED every number at once on a compose finding: got ${all ?? 'no such line'}`);
  }
  // A spec of the wrong shape gives findings, never a crash: every field left out, each given the wrong type,
  // then 400 seeded random breaks anywhere in garmr. Every finding carries its code.
  const coded = (label, run) => {
    shapes++;
    let out;
    try {
      out = run();
    } catch (e) {
      failed++;
      return void console.log(`  CRASHED ${label}: ${e instanceof Error ? e.message : e}`);
    }
    if (!Array.isArray(out) || out.some((f) => typeof f !== 'string' || !/^\[[a-z]+\] /.test(f))) {
      failed++;
      console.log(`  UNCODED ${label}: ${JSON.stringify(out)}`);
    }
    return out;
  };
  const junk = [null, undefined, 0, -1, NaN, Infinity, '', 'x', [], {}, [1], [[1, 2]], true];
  for (const key of ['id', 'day', 'source', 'concepts', 'floor', 'parts', 'hot', 'motion']) {
    const gone = coded(`no ${key}`, () => checkSpec(scene((s) => void delete s[key])));
    if (gone && !gone.length) (failed++, console.log(`  MISSED no ${key}: no finding`));
    for (const j of [null, 7, 'x', []]) coded(`${key} = ${JSON.stringify(j)}`, () => checkSpec(scene((s) => void (s[key] = j)))); // prettier-ignore
  }
  coded('a spec that is null', () => checkSpec(null));
  coded('a spec that is a string', () => checkSpec('garmr'));
  let seed = 7;
  const rand = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  for (let i = 0; i < 400; i++) {
    const s = structuredClone(garmr);
    let [node, key] = [s, null];
    for (let depth = 0; depth < 4; depth++) {
      const keys = Object.keys(node);
      if (!keys.length) break;
      key = keys[rand(keys.length)];
      if (depth === 3 || typeof node[key] !== 'object' || node[key] === null || rand(3) === 0) break;
      node = node[key];
    }
    if (key !== null) node[key] = junk[rand(junk.length)];
    coded(`random break ${i} at ${key}`, () => checkSpec(s));
  }
  // Reuse is asked of scenes from 2026-12-10: one drawn mostly from parts first drawn for itself is caught.
  const own = part({ id: 'own-box', from: '2026-12-11-own' });
  PARTS.push(own);
  const ownScene = scene((s) => {
    delete s.origin;
    s.id = '2026-12-11-own';
    s.day = '2026-12-11';
    for (const id of ['queue-1', 'queue-2', 'provider']) inst(s, id).part = 'own-box';
    for (const p of s.parts) if (!['queue-1', 'queue-2', 'provider', 'budget'].includes(p.id)) p.part = 'own-box';
    for (const p of s.parts) if (p.part === 'own-box') delete p.params;
  });
  expect('scene drawn from its own parts (reuse)', 'reuse', checkSpec(ownScene));
  PARTS.pop();
  // A part first drawn for a later scene is not reused: the scene of 2026-12-11 drawn from parts of 2026-12-20.
  const later = part({ id: 'later-box', from: '2026-12-20-later' });
  PARTS.push(later);
  const laterScene = scene((s) => {
    delete s.origin;
    s.id = '2026-12-11-own';
    s.day = '2026-12-11';
    for (const p of s.parts) if (!['queue-1', 'queue-2', 'provider', 'budget'].includes(p.id)) p.part = 'later-box';
    for (const id of ['queue-1', 'queue-2', 'provider']) inst(s, id).part = 'later-box';
    for (const p of s.parts) if (p.part === 'later-box') delete p.params;
  });
  expect('scene drawn from parts of a later scene (reuse)', 'reuse', checkSpec(laterScene));
  // An origin that places a part first drawn for another dated scene was not drawn first; two origins in one
  // run are one too many; garmr alone is the origin of its run.
  const otherDay = part({ id: 'other-box', from: '2026-12-01-other' });
  PARTS.push(otherDay);
  const borrowed = scene((s) => void ((inst(s, 'provider').part = 'other-box'), delete inst(s, 'provider').params));
  expect('an origin that places a part of another scene (reuse)', 'reuse', checkSpec(borrowed));
  PARTS.pop();
  const second = scene((s) => void ((s.id = '2026-12-10-garmr'), (s.day = '2026-12-10')));
  expect('two origins in one run (reuse)', 'reuse', originIssues([garmr, second]));
  clean('one origin in a run (reuse)', originIssues([garmr, scene((s) => void ((s.id = '2026-12-10-garmr'), (s.day = '2026-12-10'), delete s.origin))])); // prettier-ignore
  if (reuseOf(garmr).reused.join() !== 'table') {
    failed++;
    console.log(`  MISSED garmr's reuse: expected [table], got [${reuseOf(garmr).reused.join(', ')}]`);
  }
  PARTS.pop();
  // Variety: garmr again a day later is the same scene; a scene whose signature a recent day placed; and the
  // first scene, or one whose look-alike is past the window, is clean.
  const day = (s, d) => scene((x) => void ((x.id = `${d}-garmr`), (x.day = d), Object.assign(x, s)));
  const next = day({}, '2026-12-10');
  const noBudget = day({ parts: garmr.parts.filter((p) => p.id !== 'budget') }, '2026-12-09');
  expect('the same parts but the signature a day later (variety)', 'variety', checkVariety(next, [noBudget]));
  const recentSig = day({ parts: [garmr.parts[5]] }, '2026-12-09');
  const sigFound = checkVariety(next, [recentSig]);
  if (!sigFound.some((f) => f.startsWith('[variety] the signature'))) {
    failed++;
    console.log(`  MISSED a signature a recent day placed (variety): got ${sigFound.join(' | ') || 'nothing'}`);
  }
  if (!sigFound.some((f) => f.startsWith('[variety]   2026-12-09-garmr: signature budget-column'))) {
    failed++;
    console.log(`  MISSED the recent days' parts and signatures on a variety finding: got ${sigFound.join(' | ')}`);
  }
  clean('the first scene (variety)', checkVariety(garmr, []));
  // The lead's variety: the day after a scene that led with a fill may not lead with a fill; with another lead
  // it may; and of eight scenes, three leading with one action are too many (two are not).
  const other = (d, lead) => scene((x) => void ((x.id = `${d}-other`), (x.day = d), (x.parts = [x.parts[0]]), (x.motion.lead = lead))); // prettier-ignore
  expect('the same lead a day later (lead)', 'lead', checkVariety(next, [other('2026-12-09', 'fill')]));
  clean('another lead a day later (lead)', checkVariety(next, [other('2026-12-09', 'open')]));
  const eight = (leads) => leads.map((l, i) => other(`2026-12-1${i}`, l));
  expect('three of eight scenes lead with a fill (lead)', 'lead', leadShares(eight(['fill', 'open', 'spin', 'fill', 'type', 'tick', 'fill', 'press']))); // prettier-ignore
  clean('two of eight scenes lead with a fill (lead)', leadShares(eight(['fill', 'open', 'spin', 'fill', 'type', 'tick', 'lift', 'press']))); // prettier-ignore
  // A spin closes on whole periods, and a steady one runs the whole cycle: a reel that ends 0.9 of a turn on;
  // one that turns steadily for half the cycle and stops (its rate jumps at the wrap); a whole turn is clean.
  const reel = { action: 'spin', channel: 'turnX', period: Math.PI * 2, by: 'its hub on the deck' };
  const loop = (keys, ease) => {
    const out = [];
    loopIssues({ mover: 'reel', action: 'spin', keys, ease }, reel, 6, (c, m) => void out.push(`[${c}] ${m}`));
    return out;
  };
  expect('a reel that ends 0.9 of a turn on (loop)', 'loop', loop([[0, 0], [6, Math.PI * 1.8]], 'steady')); // prettier-ignore
  expect('a reel that turns steadily for half the cycle (loop)', 'loop', loop([[0, 0], [3, Math.PI * 2]], 'steady')); // prettier-ignore
  clean('a reel that turns once, steadily (loop)', loop([[0, 0], [6, Math.PI * 2]], 'steady'));
  clean('a wheel that clicks a whole period on and rests (loop)', loop([[1.4, 0], [2.4, Math.PI * 2]]));
  // The way back (the owner, 22 December 2026: "Use real actions"): from returnFrom a track is not its first
  // half played backwards, nothing travels or runs a belt, and a drawn thing is cleared at once, not un-drawn.
  const back = (day, action, keys) => {
    const out = [];
    const does = { action, channel: action === 'press' ? 'moveY' : action === 'travel' ? 'moveX' : 'reveal', range: action === 'press' ? [-0.2, 0] : action === 'travel' ? undefined : [0, 1], by: 'its mechanism' }; // prettier-ignore
    const tr = { mover: 'm', action, keys };
    returnIssues({ day, motion: { cycle: 6, tracks: [tr] } }, new Map([[tr, does]]), (c, m) => void out.push(`[${c}] ${m}`)); // prettier-ignore
    return out;
  };
  expect('a press whose way back mirrors its way down (return)', 'return', back('2026-12-22', 'press', thereAndBack([[0.3, 0], [0.8, -0.18]], 6))); // prettier-ignore
  expect('a parcel carried along its lane and back (return)', 'return', back('2026-12-22', 'travel', [[0.3, 0], [2, 0.5], [4, 0.5], [5, 0]])); // prettier-ignore
  expect('typed text un-typed over two seconds (return)', 'return', back('2026-12-22', 'type', [[0.2, 0], [2, 1], [3, 1], [5, 0]])); // prettier-ignore
  clean('a press that comes down, holds and lifts by its own action (return)', back('2026-12-22', 'press', thenBack([[0.3, 0], [0.8, -0.18]], 3, 0.6))); // prettier-ignore
  clean('a screen that clears in 0.4 s (return)', back('2026-12-22', 'type', thenBack([[0.2, 0], [2, 1]], 5, 0.4))); // prettier-ignore
  clean('a mirrored press drawn before returnFrom (return)', back('2026-12-17', 'press', thereAndBack([[0.3, 0], [0.8, -0.18]], 6))); // prettier-ignore
  const week = Array.from({ length: 7 }, (_, i) => day({ parts: [garmr.parts[0]], motion: { ...garmr.motion, lead: 'open' } }, `2026-12-1${i}`)); // prettier-ignore
  clean('a look-alike eight days back (variety)', checkVariety(day({}, '2026-12-17'), [day({}, '2026-12-01'), ...week])); // prettier-ignore
  // Search: stems, synonyms and the words the round-1 eval found nothing for.
  const words = [['tests', 'workbench'], ['simulator', 'reference-standard'], ['deny', 'barrier-gate'], ['ticket', 'parcel'], ['FPGA', 'fpga-card'], ['logging', 'ledger-book'], ['emulator', 'reference-standard'], ['reject', 'barrier-gate']]; // prettier-ignore
  for (const [w, id] of words)
    if (!search([w]).some((r) => r.id === id)) {
      failed++;
      console.log(`  MISSED search '${w}': expected ${id}`);
    }
  if (search(['log']).some((r) => r.id === 'pallet') || stem('testing') !== stem('tests')) {
    failed++;
    console.log("  MISSED words: 'log' must not find logistics, and 'testing' and 'tests' share a stem");
  }
  const r2 = [['CPU', 'workstation-tower'], ['RISC-V', 'test-socket'], ['llama.cpp', 'workstation-tower'], ['scope', 'locked-cabinet'], ['citation', 'filing-cabinet'], ['session', 'ledger-book'], ['chat', 'parcel'], ['vector', 'filing-cabinet'], ['hook', 'barrier-gate'], ['guardrail', 'ratchet-wheel'], ['enforce', 'ratchet-wheel'], ['skill', 'lectern'], ['formal', 'check-terminal'], ['RTL', 'test-socket'], ['evals', 'analogue-meter'], ['sandbox', 'locked-cabinet'], ['reviewer', 'check-terminal'], ['equivalence', 'reference-standard'], ['MCP', 'task-station'], ['span', 'chart-recorder']]; // prettier-ignore
  for (const [w, id] of r2)
    if (!search([w]).some((r) => r.id === id)) {
      failed++;
      console.log(`  MISSED search '${w}': expected ${id}`);
    }
  total = partCases.length + specCases.length + 5 + 2 + 4 + 4 + 6 + words.length + 1 + 3 + compositions.length + r2.length;
} catch (e) {
  console.error(`hidden-parts selftest: could not build the fixtures: ${e instanceof Error ? e.stack : e}`);
  console.log('hidden-parts selftest: exit 2 CANNOT: the fixtures could not be built');
  process.exit(2);
}
console.log(
  failed
    ? `hidden-parts selftest: exit 1 FAILED: ${failed} check(s) missed a broken fixture or flagged a good one`
    : `hidden-parts selftest: exit 0 OK: ${total} broken fixtures caught, ${shapes} malformed specs answered with coded findings and no crash, the good part and scene clean`,
);
process.exit(failed ? 1 : 0);
