// The selftest's good scene: garmr (radar, 9 December 2026) as a spec, as the site draws it
// (JuanSync7.github.io, astro/src/figures/kit/radar/2026-12-09-garmr.ts). Each broken fixture is this with one
// thing wrong. It is also the worked example the scene_compose playbook points to.
import type { Spec } from '../../src/compose.ts';
import { thereAndBack } from '../../src/motion.ts';

/** The story is told in the cycle's first half and rewound in its second (`thereAndBack`), so the loop has no
 *  seam: the hold rises from nothing, the barrier lifts after 0.8 s, and the request has passed, the hold
 *  settled (to REAL of itself) and the entry been written by 2.6 s, so the two frames the look compares show
 *  both (R-HL-10). */
const REAL = 0.3;
/** The hold's full height (the budget column's `hold` param): its tag rides its top. */
const HOLD = 0.66;
const CYCLE = 6;
const RISE: [number, number][] = [[0, 0], [0.4, 1], [2.1, 1], [2.5, REAL]]; // prettier-ignore
const there = (keys: [number, number][]): [number, number][] => thereAndBack(keys, CYCLE);

export const garmr: Spec = {
  id: '2026-12-09-garmr',
  day: '2026-12-09',
  // The run's origin: drawn first, before any other scene had a part to reuse (Spec.origin, R-SC-6).
  origin: true,
  source: 'repo: Garmr, an LLM gateway that reserves a request’s worst-case cost against a budget, then settles it',
  concepts: [
    { concept: 'request queue', why: 'requests wait their turn at the gateway', parts: ['lane', 'queue-1', 'queue-2', 'request'] }, // prettier-ignore
    { concept: 'admission gate', why: 'the gateway lets one request through when its cost is held', parts: ['gate'] }, // prettier-ignore
    { concept: 'cost reservation', why: 'the most a request could cost is held against the cap first', parts: ['budget'] }, // prettier-ignore
    { concept: 'usage ledger', why: 'the real cost is settled and written down', parts: ['ledger-desk', 'ledger-store', 'ledger'] }, // prettier-ignore
    { concept: 'model provider', why: 'the upstream API the request goes on to', parts: ['provider'] },
  ],
  floor: 2.6,
  parts: [
    { id: 'lane', part: 'lane', at: [1.1, 1.9], params: { length: 2.0, width: 0.44 }, means: 'the queue’s lane to the provider' }, // prettier-ignore
    { id: 'queue-1', part: 'parcel', at: [0.31, 1.9], on: 'lane.top', means: 'a request waiting' },
    { id: 'queue-2', part: 'parcel', at: [0.63, 1.9], on: 'lane.top', means: 'a request waiting' },
    { id: 'request', part: 'parcel', at: [0.97, 1.9], on: 'lane.top', carried: true, means: 'the request let through' }, // prettier-ignore
    { id: 'gate', part: 'barrier-gate', at: [1.24, 1.49], means: 'the gateway’s admission barrier' },
    { id: 'budget', part: 'budget-column', at: [0.7, 0.65], means: 'the member’s budget: spent, the hold, the cap' }, // prettier-ignore
    { id: 'ledger-desk', part: 'table', at: [2.1, 0.68], params: { w: 0.64, d: 0.64, h: 0.7, top: 0.04 }, means: 'where the ledger lies' }, // prettier-ignore
    { id: 'ledger-store', part: 'drawer-store', at: [2.09, 0.68], in: 'ledger-desk.under', means: 'the store that keeps the usage records' }, // prettier-ignore
    { id: 'ledger', part: 'ledger-book', at: [2.1, 0.68], on: 'ledger-desk.top', means: 'the ledger the real cost is written in' }, // prettier-ignore
    { id: 'provider', part: 'service-box', at: [2.31, 1.9], means: 'the model provider at the lane’s end' },
  ],
  links: [
    { name: 'to-budget', from: 'gate.west', to: 'budget.port', via: [[1.095, 0.1, 1.5], [1.095, 0.012, 1.5], [1.095, 0.012, 0.945], [0.98, 0.012, 0.945], [0.98, 0.04, 0.945]] }, // prettier-ignore
    { name: 'to-ledger', from: 'gate.east', to: 'ledger-store.port', via: [[1.385, 0.1, 1.42], [1.385, 0.012, 1.42], [1.385, 0.012, 0.68], [1.835, 0.012, 0.68], [1.835, 0.1, 0.68]] }, // prettier-ignore
  ],
  hot: 'budget.tag',
  signature: { part: 'budget', noun: 'budget' },
  motion: {
    cycle: CYCLE,
    says: 'the hold rises to the most the request could cost, the barrier lifts, the request passes, the hold shrinks to the real cost and a line is written in the ledger', // prettier-ignore
    lead: 'fill',
    tracks: [
      { mover: 'budget.hold', action: 'fill', keys: there(RISE) },
      { mover: 'budget.tag', action: 'fill', keys: there(RISE.map(([t, v]) => [t, v * HOLD])) },
      { mover: 'gate.boom', action: 'open', keys: there([[0.8, 0], [1.15, -1.35], [2.0, -1.35], [2.4, 0]]) }, // prettier-ignore
      { mover: 'request', action: 'travel', channel: 'moveX', keys: there([[1.15, 0], [1.95, 0.8]]) }, // prettier-ignore
      { mover: 'ledger.entry', action: 'scribble', keys: there([[2.15, 0], [2.55, 1]]) }, // prettier-ignore
    ],
  },
};
