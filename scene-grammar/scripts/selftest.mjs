// Proves the grammar: sentences parse back to the same tree, a good tree is clean, and each kind of broken tree is
// caught under its check's id.
//   npm run selftest   (in scene-grammar/; `npm run check` runs it)
// Exit codes: 0 every case holds, 1 a case failed.
import { checkTree, describe, parseLine, RELATIONS, VOCABULARY } from '../src/index.ts';

const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); };

// a small world: what each part can join and offers
const INFO = {
  oak: { joins: [{ rel: 'stands on', to: ['ground'] }, { rel: 'grows from', to: ['ground'] }], offers: ['trunk', 'branch', 'twig'] },
  leaf: { joins: [{ rel: 'grows from', to: ['stem', 'twig', 'branch'] }], offers: [] },
  bird: { joins: [{ rel: 'perches on', to: ['branch', 'twig', 'rim', 'top'] }], offers: [] },
  vase: { joins: [{ rel: 'stands on', to: ['ground', 'top'] }], offers: ['inside', 'rim'] },
  moon: { joins: [{ rel: 'orbits', to: ['any'] }], offers: [] },
};
const info = (p) => INFO[p];

const lines = [
  'oak grows from ground',
  'leaf1:leaf grows from oak at limb 2, along 0.8',
  'bird1:bird perches on oak at limb 1, along 0.5 | looking left',
  'vase stands on ground at [300, 40]',
];
const tree = lines.map(parseLine);
ok(tree[1].part === 'leaf' && tree[1].where.limb === 2 && tree[1].where.along === 0.8, 'parse: where words lost');
ok(tree[2].how === 'looking left', 'parse: how lost');
ok(JSON.stringify(tree[3].where.at) === '[300,40]', 'parse: an [x, y] at lost');
ok(describe(tree).length === 4 && describe(tree)[0] === 'The oak grows from the ground.', `describe: ${describe(tree)[0]}`);
ok(checkTree(tree, info).length === 0, `good tree flagged: ${checkTree(tree, info).join('; ')}`);

const broken = [
  ['relation', [parseLine('oak grows from ground'), { id: 'x', part: 'leaf', rel: 'glued onto', to: 'oak' }]],
  ['order', [{ id: 'l', part: 'leaf', rel: 'grows from', to: 'oak' }, parseLine('oak grows from ground')]],
  ['joins', [parseLine('vase stands on ground'), parseLine('l:leaf grows from vase')]],
  ['joins', [parseLine('oak grows from ground'), parseLine('b:bird grows from oak')]],
  ['support', [parseLine('m:moon orbits ground')]],
];
for (const [code, t] of broken) {
  const f = checkTree(t, info);
  ok(f.some((x) => x.startsWith(`[${code}]`)), `missed a broken tree for [${code}] (got ${f.join('; ') || 'nothing'})`);
}
ok(checkTree([parseLine('m:moon orbits ground')], info, { gravity: false }).length === 0, 'gravity off still flags a floating part');
// every check and relation is described
ok(RELATIONS.every((r) => r.means && r.needs.length), 'a relation says nothing about what it means or needs');
ok(VOCABULARY.checks.every((c) => c.means), 'a check says nothing about what it means');

if (fails.length) {
  console.error(fails.map((f) => `scene-grammar selftest: ${f}`).join('\n'));
  console.log(`scene-grammar selftest: exit 1 FAILED (${fails.length})`);
  process.exit(1);
}
console.log('scene-grammar selftest: exit 0 PASS');
