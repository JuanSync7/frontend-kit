# Hidden parts

A library of named, labelled parts for 3D isometric hidden-line drawings (one thin line, no shading, every
hidden line left out), and the kernel that composes a scene from them and checks that it holds together.
Each part is a real object at its real size in metres: a barrier gate, a ledger, a server rack, a filing
cabinet. Each carries the words it is found by, where it stands, where cables plug in, what of it moves and
which piece of it may be the one thing in the signal. It is the kit behind the small hidden-line scenes on
[juansync.dev](https://juansync.dev).

## Install

```sh
npm install @juansync7/hidden-parts
```

The package draws nothing by itself. It draws through a pen you hand it, whose calls match `Pen` (`object`,
`at`, `moving`, `box`, `cyl`, `lathe`, `ball`, `torus`, `tube`, `slab`, `line`, `circle`, `rect`): a
hidden-line drawing kernel, or `MeasurePen`, which measures instead of drawing. The checks run on
`MeasurePen`, so they need no 3D library.

## A scene from a spec

```ts
import { buildSpec, checkSpec, moveSpec, reuseOf, type Spec } from '@juansync7/hidden-parts';

const spec: Spec = {
  id: '2026-12-09-garmr', day: '2026-12-09', source: 'garmr, an LLM gateway that holds the most a request could cost',
  floor: 2.6,
  concepts: [{ concept: 'budget hold', why: 'it reserves the worst case first', parts: ['budget'] } /* 3 to 5 */],
  parts: [
    { id: 'budget', part: 'budget-column', at: [0.7, 0.65], means: 'a member’s budget under its cap' },
    { id: 'desk', part: 'table', at: [2.1, 0.68], params: { h: 0.7 }, means: 'where the ledger is kept' },
    { id: 'ledger', part: 'ledger-book', at: [2.1, 0.68], on: 'desk.top', means: 'the settled costs' },
  ],
  links: [{ name: 'to-ledger', from: 'gate.east', to: 'store.port', via: [[1.385, 0.1, 1.42] /* … */] }], // optional
  hot: 'budget.hold',
  motion: { cycle: 6, says: 'the hold rises, the request passes, the hold shrinks to the real cost', lead: 'fill', tracks: [
    { mover: 'budget.hold', action: 'fill', keys: thereAndBack([[0, 0], [0.4, 1], [2.1, 1], [2.5, 0.3]], 6) },
  ] },
};

checkSpec(spec);                    // [] when it holds together; else findings, each with a [code]
buildSpec(pen, spec, { cable });    // draws it; your host draws the cables
moveSpec(moving, spec, t, reveal);  // moves it to time t
reuseOf(spec);                      // which parts it reused from the catalogue
```

A part is placed by the centre of its footprint (`at: [x, z]`), turned a quarter at a time (`yaw`), on the
floor, `on` another part's top, or `in` another part's bay (under a desk). A cable runs from one part's
anchor to another's through corners, each run along one axis. The scene has one hot thing and one motion:
keyframed tracks, each having one mover do one action its part declares.

## Motion: a closed vocabulary, and a loop with no seam

A mover never declares a bare channel. It declares what it `does`: an action of the vocabulary in
`src/actions.ts`, the channel it drives, the mechanism that lets it (`by`: the runners a drawer slides in, the
hinge edge a lid opens on) and the range it may take. A scene's track names the action. So a drawer slides, a
lid opens, a reel spins, a needle swings, a screen types, and a cabinet does nothing at all.

| Action | What the real thing does | Drives | Its loop closes by |
|---|---|---|---|
| `slide` | a drawer, tray, sled or card runs along its rail or slot | a move | returning |
| `open` | a lid, door, flap or boom turns on its hinge edge to its stop | a turn | returning |
| `spin` | a reel or wheel turns about its axle | a turn | whole periods (a turn, a tooth) |
| `run` | a belt runs on between its rollers | a move | returning |
| `swing` | a needle or pawl moves within its arc | a turn | returning |
| `press` | a ram or stamp comes down its column | `moveY`, down | returning |
| `lift` | a thing is raised out of what holds it | `moveY`, up | returning |
| `stack` | a thing is set down on a pile or a seat | `moveY`, down | returning |
| `travel` | a part carried whole along the top it stands on | `moveX`, `moveZ` | returning |
| `fill` | a level rises in its column (and the marker on it) | `scaleY`, `moveY` | returning |
| `type`, `tick`, `scribble`, `trace`, `connect`, `print`, `blink` | lines appear: code on a screen, ticks on a list, a pen's line, a signal's path, a link, a stamp's mark, a lamp | `reveal` | drawn in and out |

A loop has no seam: the frame at the cycle's end sits beside the frame at its start. Nothing is popped in or
out (there is no `shown` window), so every track closes. A returning track's last key has its first key's
value. From `returnFrom` (22 December 2026) a thing comes back by its own action in its own time, not as its
story played backwards: `thenBack(keys, at, over)` holds the story's last value until `at`, then brings it back
over `over` seconds (the press lifts, the drawer shuts, the screen clears). Nothing travels on a lane or runs a
belt, which could only come back by reversing, and a drawn thing is cleared within `clearMax` s. Scenes drawn
before that day used `thereAndBack(keys, cycle)`, which tells the story in the cycle's first half and rewinds
it in the second. A spin ends a whole number of periods on, eased (a ratchet clicks a tooth and
rests) or `ease: 'steady'` (a reel turns at one rate, keys at 0 and at the cycle). A mover that rides another
(`rides`: a label on its card, a tape on its reel) has that mover's keys. `motion.lead` names the action the
scene is about.

## What `checkSpec` holds

It never throws: a value not shaped like a `Spec` gives `spec` findings field by field (`shapeIssues`), and
`links` may be left out. Every finding starts with a code: `spec`, `concept` (3 to 5 concepts, every part
standing for one but a `role: 'host'` that only carries parts that do), `place`
(a part not in the catalogue, a host not listed first), `name`, `param`, `yaw`, `front` (its detail faces the
view), `support` (it stands on the floor or on a top it fits, or in a bay it fits), `frame` (on the floor,
under the frame's top, also in motion), `overlap` (no two parts in one place), `carried`, `link` (anchors
that exist, runs along one axis, none through a still solid of a part, a straight run of at least
`cableLead` out of each port, and no more than `cableAir` of cable with nothing under or beside it; a lead
hanging straight down rests), `motion` (movers that exist, a change between the frames the
figure audit freezes, and an estimate of how much of the card changes, which must clear the audit's
`auditMotion` by `motionMargin`), `action` (a mover does only an action its part declares, within its declared
range; a travelling part stands on a top and stays on it, so nothing slides across the bare floor; a rider
keeps its host's keys), `loop` (every track closes as its action closes, and its rate over the last
`loopEps` s of the cycle meets its rate over the first within `loopRate`), `return` (from `returnFrom`: no track
is its first half mirrored, nothing travels or runs, and a drawn thing is cleared within `clearMax` s), `lead` (`motion.lead` is an action
a track does, and not every track is a slide or a travel), `hot` (one piece, the one the motion moves, nothing else in the signal),
`signature` (from `varietyFrom` on: the part that shows the source's own distinctive thing, named with the
noun the source uses and the part's labels hold) and `reuse` (a scene reuses at least two parts first drawn
for earlier scenes: dated earlier, or the library's; the run's one origin, `origin: true`, the scene drawn
before any other, is exempt while it places no part first drawn for another dated scene, and `originIssues`
fails a run with two), `compose` (at rest the parts stand over `floorFill` of
the floor and over at least `quarterMin` of each quarter of it, and cover at least `cardFill` of the card)
and `prominence` (the signature covers at least `signatureMin` of the card, and the hot piece's lines run at
least `hotInkMin` px on the `phoneCard` px phone card: the hot thing is a small accent drawn in the hot tier, so
its lines are what the eye lands on). `compositionOf` gives the numbers, and with
any `compose` or `prominence` finding one more line gives all of them at once (`compositionLine`). A
motion of reveals only is a `motion` finding too. The numbers are in `src/limits.ts`.

`checkVariety(spec, scenes)` holds a series: code `variety` when the scene shares more than `varietyMax` of
its parts (Jaccard, by catalogue id) with one of the last `varietyWindow` earlier scenes, or its signature
part was already used by one of them; with either, it lists what each of those scenes placed and its
signature (`recentListing`), to pick against. It also gives code `lead` when the scene leads with the action
one of the last `leadWindow` scenes led with; `leadShares(scenes)` gives it when, of `leadShareFrom` scenes or
more, one action leads over `leadShare` of them. A host that draws the scene adds the frame check on the wrap
(`wrapStep`, `wrapMove`, `wrapDrawn` in `src/limits.ts`): the drawing just before the wrap against the one
just after. `screenChange` is the motion estimate on its own.

A part's audit also fails a port more than `portTopMax` above its footing on a part that stands on a top,
so the lead can run down to the surface it stands on; and it places each part at the centre of a 2.6 m floor,
turned 0 and 90 degrees, as a scene does: `place` when a mark lands anywhere but where its drawing alone lands
moved there (a `k.object` nested in a `k.moving` places the part twice), `frame` when it leaves the frame.

The hot thing is a small accent on or in an object, never the object or one of its faces: a file in a drawer,
a padlock on a door, a needle, a plotted line, a token on a belt (the owner, 10 December 2026). Code
`hot-shape` (`src/hotshape.ts`) draws each hot piece with the pen's calls written down, hot and not, and fails
a part whose calls differ but for tier and fill, that recolours anything but the piece, whose piece keeps marks
in their tone (it is more than its accent), that fills a plate with the signal on a piece it does not declare
a plain solid (`hotFill: { piece: 'solid' }`, no line on it, at most `tokenArea`), whose accent is larger than
`tokenArea` and `accentShare` of the part (`accentLineShare` for lines only), that lies against another
solid's face over more than `faceCover` of it (a drawer front, a lid, a plate), or whose line lies on a face
instead of a hair proud of it.

## The parts

Generated from the code by `npm run catalogue` (and in `catalogue.json`); never edit the table by hand.
Find parts for a concept with `npm run search -- <words>`. A word matches a label by its stem (`tests` matches a
`testing` label), then through the synonym groups in `src/synonyms.ts` (data: add a group there, never a special
case in the code), then the id, name and description. A part made for no one scene is `from: 'library'`.

<!-- catalogue:start -->
| id | Name | Labels (what it can stand for) | Size w × d × h (m) | Stands on | Anchors | Holds | Movers | May be hot |
|---|---|---|---|---|---|---|---|---|
| `lane` | Floor lane | queue, lane, path, pipeline, stream, inbound, waiting line, traffic, route | 2 × 0.44 × 0.02 | floor | – | top top | – | – |
| `parcel` | Parcel | request, message, job, packet, task, payload, item, event, order, call, ticket, command | 0.26 × 0.242 × 0.302 | any | – | – | carried whole (travel) | label |
| `barrier-gate` | Barrier gate | gate, barrier, admission, auth, access control, rate limit, budget check, firewall, policy check, approval, checkpoint, deny, block, interceptor, hook | 0.202 × 0.28 × 0.52 | floor | west, east | – | boom (open) | boom |
| `lane-stop` | Pop-up lane stop | brakes, brake, lane stop, pop-up stop, halt, emergency stop, refuse, fail closed, wedge barrier, stop before it runs | 0.44 × 0.56 × 0.08 | any | – | – | plate (open); band (open) | band |
| `boundary-fence` | Boundary fence with a swing gate | boundary, forbidden boundary, fence, swing gate, forbidden dependency, module boundary, architecture boundary, layering, no entry, keep out, import rule, perimeter | 0.1 × 2.2 × 1.05 | floor | – | – | gate (open); notice (open) | notice |
| `bell-board` | Call-bell board | trigger, triggering, call bell, bell board, fires, does not fire, summon, invoke, activation, which one answers, false trigger, name tag, bell pull | 0.42 × 1.44 × 1.42 | floor | – | – | bell (swing); pull (swing); tag (swing) | tag |
| `witness-board` | Two-reading witness board | witness, counterexample, two readings, ambiguity, clarification, designer question, spec question, timing diagram, waveform, compare runs, pick one | 0.4 × 1 × 1.2 | floor | – | – | pick (slide) | pick |
| `proof-board` | Blackboard of cases | blackboard, chalkboard, proof, every case, all inputs, truth table, exhaustive, counterexample, theorem, lecture room, classroom, coverage | 1.74 × 0.54 × 1.73 | floor | – | – | row-1 (tick); row-2 (tick); row-3 (tick); row-4 (tick); flag (swing) | flag |
| `figure-proof-desk` | Figure proofing desk | figure, print proof, column width, print size, contact sheet, proof sheet, column gauge, figure audit, plot at print size, camera-ready, readability | 0.64 × 0.96 × 0.958 | floor | – | – | edge (slide); gauge (slide) | gauge |
| `conveyor` | Belt conveyor | conveyor, pipeline, assembly line, workflow, stages, process, flow, steps, delivery | 2.26 × 0.49 × 0.621 | floor | – | top belt, bay over | slats (run) | – |
| `task-station` | Task station | task, step, stage, worker, agent, transform, tool, function, processing, job runner | 0.34 × 0.63 × 0.482 | top | – | – | – | – |
| `cube` | Workpiece, square | work item, artifact, output, unit of work, typed data, square input, product | 0.15 × 0.15 × 0.15 | any | – | – | carried whole (travel) | body |
| `puck` | Workpiece, round | work item, artifact, output, unit of work, typed data, round output, token | 0.16 × 0.16 × 0.13 | any | – | – | carried whole (travel) | body |
| `floor-duct` | Floor trunking | trunking, cable duct, wiring, network, distribution, backbone, link, rollout | 0.7 × 0.1 × 0.035 | floor | – | – | – | – |
| `budget-column` | Budget column | budget, quota, cap, limit, spend, reservation, hold, allowance, capacity, credit, threshold | 0.8 × 0.5 × 1.62 | floor | port | – | hold (fill); tag (fill) | tag |
| `ledger-book` | Ledger | ledger, log, journal, audit trail, record, accounting, history, append-only, usage records, receipt, transcript | 0.52 × 0.5 × 0.04 | top | – | – | entry (scribble) | entry |
| `lectern` | Lectern with clipboard | requirement, spec, brief, customer ask, instructions, prompt, plan, source of truth, contract, instruction file, readme, documentation | 0.33 × 0.4 × 1.04 | floor | clip | – | – | – |
| `ratchet-wheel` | Ratchet and pawl | ratchet, pawl, one-way lock, typed rule, enforce, guardrail, ratchet level, no going back, escapement | 0.24 × 0.56 × 0.64 | floor | – | – | wheel (spin); pawl (swing) | pawl |
| `pigeonhole-sorter` | Pigeonhole sorter | pigeonholes, mail sorter, sorting, routing, inbox, event log, scoped events, partition, buckets, triage | 0.33 × 0.8 × 0.9 | floor | – | – | slip (slide) | slip |
| `analogue-meter` | Analogue meter | meter, measurement, gauge, benchmark, metric, reading, score, evaluation, test result, cost | 0.321 × 0.188 × 0.27 | top | term-a, term-b | – | needle (swing) | needle |
| `chart-recorder` | Chart recorder | chart, plot, time series, forecast, analytics, monitoring, usage, telemetry, trend, dashboard | 0.942 × 0.88 × 0.26 | top | – | – | trace (trace); gantry (slide); pen (slide) | trace, pen |
| `reference-standard` | Reference calibrator | reference, golden model, simulator, oracle, ground truth, calibration, standard, judge, bit-exact | 0.43 × 0.51 × 0.18 | top | hi, lo | – | readout (type) | readout |
| `table` | Table | table, desk, workspace, counter, surface, station, workplace | 0.64 × 0.64 × 0.72 | floor | – | top top, bay under | – | – |
| `workbench` | Test bench | bench, test bench, lab bench, workbench, testing, experiment, evaluation, harness | 2.04 × 0.74 × 1.12 | floor | – | top top | – | – |
| `trolley` | Trolley | trolley, cart, mobile, portable, carrier, transport, side table | 1.09 × 1.01 × 0.69 | floor | – | top top | – | – |
| `office-chair` | Office chair | chair, seat, person, user, engineer, operator, human, worker | 0.51 × 0.49 × 0.98 | floor | – | – | – | – |
| `drawer-store` | Drawer store | store, database, storage, persistence, records, cache, disk, repository | 0.421 × 0.44 × 0.4 | floor | port | – | – | – |
| `filing-cabinet` | Filing cabinet | archive, knowledge base, documents, files, retrieval, search, corpus, records, RAG, memory, citations | 0.725 × 0.6 × 1.461 | floor | – | – | drawer (slide); sheet (slide, lift) | sheet |
| `locked-cabinet` | Locked cabinet | private, locked, secure, confidential, customer data, isolation, tenant, permissions, secret | 0.6 × 0.5 × 0.76 | floor | – | – | – | lock |
| `policy-cabinet` | Policy cabinet | policy, managed settings, admin, governance, config, compliance, IT, control, rules | 0.76 × 0.68 × 1.842 | floor | – | – | – | lock |
| `service-box` | Service box | provider, upstream, model API, backend, service, endpoint, vendor, server, destination | 0.301 × 0.361 × 0.4 | floor | – | – | – | – |
| `gateway-appliance` | Gateway appliance | gateway, router, proxy, broker, API gateway, load balancer, hub, single entry point, control plane | 0.44 × 0.501 × 0.82 | floor | in-1, in-2, in-3, out-1, out-2 | – | – | lights |
| `server-rack` | Server rack | cloud, server rack, data centre, hosted model, compute, infrastructure, backend, hosting | 0.55 × 0.772 × 1.82 | floor | gland | – | – | – |
| `blade-rack` | Blade rack | compute cluster, blade servers, HPC, jobs, workload, batch compute, farm, GPUs, scheduler | 0.9 × 0.66 × 1.9 | floor | foot | – | – | – |
| `heatsink-module` | Module on a board | module, model, reranker, chip, accelerator, component, board, inference, plugin | 0.42 × 0.27 × 0.13 | top | lead-a, lead-b | – | – | – |
| `workstation-tower` | Workstation tower | self-hosted, workstation, local model, GPU, on-prem, private compute, desktop, PC, CPU | 0.461 × 0.22 × 0.521 | floor | port | – | – | – |
| `monitor` | Monitor | screen, terminal, monitor, display, coding, output, console, CLI, developer | 0.16 × 0.6 × 0.52 | top | – | – | screen (type) | – |
| `keyboard` | Keyboard | keyboard, input, typing, user input, command | 0.16 × 0.46 × 0.026 | top | – | – | – | – |
| `mouse` | Mouse | mouse, pointer, click, user input | 0.08 × 0.05 × 0.03 | top | – | – | – | – |
| `laptop` | Laptop | laptop, user, team, client, developer, consumer, caller, customer | 0.33 × 0.36 × 0.265 | top | port | – | – | – |
| `check-terminal` | Terminal with a verdict | test run, CI, verdict, pass, test result, green build, lint, assertion, test runner, checks | 0.4 × 0.342 × 0.36 | top | – | – | output (type); verdict (tick) | verdict |
| `fpga-card` | FPGA accelerator card | FPGA, FPGA card, accelerator card, NPU, PCIe card, hardware, inference card, gateware, bitstream, board | 0.32 × 0.06 × 0.155 | top | power | – | card (lift); lights (lift) | lights |
| `test-socket` | Chip in a test socket | chip, silicon, tape-out, test socket, device under test, ASIC, bring-up, processor, die, evaluation board, CPU core | 0.24 × 0.18 × 0.048 | top | lead | – | lid (open); chip (lift) | chip |
| `circuit-board` | Circuit board | circuit board, PCB, firmware, embedded, microcontroller, electronics, hardware, driver, signal path | 0.3 × 0.22 × 0.022 | top | header | – | traces (trace) | traces |
| `trainium-tray` | Trainium2 server tray | Trainium, Trainium2, trn2, AWS Trainium, NeuronCore, fused kernel, megakernel, tensor parallel, serving box, inference accelerator | 0.8 × 0.78 × 0.1 | top | uplink | – | kernel (lift, slide) | kernel |
| `tape-recorder` | Reel-to-reel tape recorder | recording, tape recorder, replay, playback, tape, capture, recorded behaviour, fixture, snapshot, reel | 0.555 × 0.8 × 1 | floor | jack | – | reel-a (spin); reel-b (spin); tape-a (spin); tape-b (spin) | tape-a, tape-b |
| `skill-gauge` | Skill go/no-go gauge | skill, skill check, harness check, description limit, loads, go/no-go, limit gauge, static check, well formed, agent harness | 0.67 × 0.54 × 0.45 | top | lead | – | card (slide); label (slide) | label |
| `npu-chassis` | Accelerator chassis | NPU, accelerator, matrix unit, inference engine, compute unit, hardware design, chassis, systolic array, tensor engine, LLM hardware | 0.44 × 0.55 × 0.3 | any | – | – | unit (slide); die (slide) | die |
| `glove-box` | Glove box | quarantine, clean room, glove box, sandbox, untrusted, foreign code, isolation, transplant, airlock, wall between | 1.204 × 0.672 × 0.702 | top | – | – | tray (slide); card (slide) | card |
| `page-forme` | Imposing stone with a forme | second edition, rewrite, reprint, replace the clause, supersede, press, page, new edition, errata, edit in place | 0.9 × 0.7 × 0.88 | floor | – | – | clause (lift) | clause |
| `type-cabinet` | Type cabinet | type cabinet, type case, skill library, library, collection, load on demand, compositor, printing, letterpress, print shop | 0.64 × 1.16 × 1.36 | floor | – | – | case (slide, lift); card (slide, lift) | card |
| `sewing-frame` | Bookbinder’s sewing frame | wiki, quire, bookbinding, sewing frame, gathering, sections, collation, collating marks, sewn book, interlinked pages, bound in order, signature | 0.42 × 0.62 × 0.48 | top | – | – | quire (open) | quire |
| `lever-frame` | Signal box lever frame | guard, write guard, interlocking, lever frame, signal box, locked lever, deterministic check, permission check, sql firewall, deny by default, rules in steel, railway, points and signals | 0.512 × 1.2 × 1.172 | floor | – | – | lever (swing); catch (swing) | catch |
| `semaphore-signal` | Semaphore signal | semaphore, signal arm, stop signal, line clear, proceed, allow or deny, go or stop, railway signal, answer shown, decision shown, all clear | 0.472 × 0.32 × 1.74 | floor | – | – | arm (open) | – |
| `canary-cage` | Canary cage on a pit-prop set | canary, test, tests that can fail, mutation testing, sentinel, detector, early warning, vacuous test, test theater, proof it fails, mine, pit prop, gallery | 0.36 × 1.4 × 1.76 | floor | – | – | bird (swing) | bird |
| `tipping-skip` | Side-tipping mine skip on its track | skip, mine wagon, tipper, tip out, dump, payload, the change, diff, planted fault, mutation, spoil, mine, quarry, narrow gauge, track | 0.9 × 1.6 × 0.68 | floor | – | – | tub (swing) | – |
| `weighbridge` | Weighbridge | weighbridge, weighing, scale, score, complexity score, limit, weight limit, threshold, load, cognitive load, reading, overweight, over the limit | 2.26 × 1.2 × 1.53 | floor | – | top deck | needle (swing) | needle |
| `stamp-press` | Bench stamp press | stamp, evidence stamp, provenance, verdict stamp, seal, sign-off, certified, real tool, proof, approval | 0.36 × 0.4 × 0.77 | any | – | – | ram (press); seal (print) | seal |
| `diagram-board` | Diagram layout board | diagram, architecture diagram, layout board, flowchart, system map, boxes and lines, clearance, named error, layout check, diagram as code | 0.4 × 1 × 1.5 | floor | – | – | gauge (press); links (connect) | gauge |
| `citation-board` | Diff board with a citation cursor | citation, diff, hunk, line number, file and line, cited line, line range, review comment, pull request, changed lines | 0.4 × 0.8 × 1.13 | floor | – | – | cursor (slide) | cursor |
| `xray-scanner` | Baggage X-ray scanner | scanner, scan, security scan, x-ray, checkpoint, baggage, inspect, static analysis, security check, vulnerability scan | 1.4 × 0.6 × 1.01 | floor | – | – | tray (slide); bag (slide) | bag |
| `card-catalogue` | Card catalogue | memory, team memory, catalogue, card index, citation, retrieval, index, library, lookup, knowledge, Diderot | 0.501 × 0.72 × 1 | floor | – | – | drawer (slide); card (slide, lift) | card |
| `chained-log` | Chained log | chain, hash chain, audit log, tamper-evident, audit trail, chained log, immutable log, blockchain, record, verify, fingerprint | 1.6 × 0.36 × 0.59 | any | – | – | entry (stack); links (connect); seal (stack) | seal |
| `nail-fixture` | Clamshell nail-bed fixture | mutation, mutation gate, planted bug, fault injection, bed of nails, assertion, test fixture, harness, catch, coverage | 0.521 × 0.6 × 0.225 | top | – | – | lid (open); fault (lift) | fault |
| `pallet` | Pallet | pallet, shipping, delivery, logistics, release, batch, staging | 1 × 0.9 × 0.13 | floor | – | top top | – | – |
| `crate` | Shipping crate | crate, package, shipment, release, deliverable, product, ship, deploy, artifact, block, code block, unit | 0.91 × 0.84 × 0.71 | any | – | – | carried whole (travel) | – |
| `game-console` | Games console and CRT on a cabinet | speedrun, speedrunner, save state, save point, game, games console, video game, practice, retry, reload, simulation run, try again | 0.5 × 0.84 × 0.84 | floor | – | – | card (slide) | card |
| `tare-pot` | Tare pot with an eel on skewers | pot, tare, sauce, sauce pot, eel, kept knowledge, lessons kept, made by the work, what stays, house knowledge, institutional memory, heritage | 0.33 × 0.4 × 0.305 | top | – | – | eel (lift) | eel |
| `speed-hump` | Speed bump on a stretch of road, with its sign | bump, speed bump, road hump, speed sign, road sign, traffic calming, enforced rule, check that runs, rule in the road, guardrail, sign versus bump, road | 1.8 × 1.355 × 1.25 | floor | – | top road | chevrons (trace) | chevrons |
| `music-stand` | Music stand with a score | sheet music, score, music stand, notation, written rules, style guide, voice rules, description, how it should sound, instructions, rules of a voice, page turn | 0.34 × 0.52 × 1.12 | floor | – | – | page (open) | page |
| `paper-stack` | Stack of paper cards | paper stack, stack of paper, cards, sheets, documents, default answer, the most likely answer, drafts, pile, papers, sketch, same drawing | 0.34 × 0.26 × 0.037 | top | – | – | card (lift) | card |
| `patient-monitor` | Heart monitor on a rolling stand | heart monitor, patient monitor, ECG, lead off, alarm, flat line, no signal, unknown, missing data, vital signs, sensor, loose wire | 0.59 × 0.57 × 1.41 | floor | – | – | lead (swing); trace (trace) | lead |
| `flap-board` | Split-flap departures board with a clock | clock, clock period, departures board, split-flap, flip-flop, timetable, minimum connection time, airport, deadline, time budget, schedule, timing | 0.4 × 1 × 1.67 | floor | – | – | flap (open); hand (spin) | flap |
| `andon-station` | Andon cord station | andon, andon cord, pull cord, stop the line, call for help, raise a flag, escalate, human in the loop, sign-off, jidoka, stack light, production line | 0.32 × 0.885 × 1.89 | floor | – | – | lever (swing); handle (swing) | handle |
| `tool-chest` | Rolling tool chest | toolbox, tool chest, tools, allowed tools, tool list, permissions, capabilities, workshop, kit, what it may use, tool access, spanner | 0.485 × 0.87 × 1.01 | floor | – | – | drawer (slide); spanner (slide) | spanner |
| `card-reader` | Punched-card reader with its deck | deck, rule deck, punched cards, card reader, rules, rule check, DRC, batch job, program, foundry rules, fixed procedure, repeatable | 0.4 × 0.6 × 0.34 | top | – | – | card (slide) | card |
| `baler` | Vertical baler | baler, compress, compression, codec, pack, packed, lossless, squeeze, compactor, shrink, smaller, weights, press the load | 0.8 × 0.72 × 1.72 | floor | – | – | platen (press); tag (press) | tag |
| `prep-board` | Mise en place: board, knife and prep bowls | mise en place, prep, prep bowls, chopping board, kitchen, cook, ingredients, laid out, prepared, ready before the heat, plan before you build, everything in its place | 0.39 × 0.645 × 0.065 | top | – | – | bowl (lift) | bowl |
| `copy-stand` | Copy stand with a camera | camera, copy stand, photograph, take a picture, screenshot, snapshot, visual check, audit, figure audit, browser test, capture, flash | 0.48 × 0.6 × 0.9 | top | – | – | camera (lift); sheet (slide); flash (blink) | sheet |
| `water-cross-connection` | Waste drum piped to the drinking tank | pipe, plumbing, water tank, drinking water, waste, cross connection, forbidden link, wrong join, dependency, contamination, tap, drum | 0.6 × 1.24 × 1.135 | floor | – | – | link (lift); tag (lift) | tag |
| `upright-piano` | Upright piano | piano, upright piano, instrument, keyboard, chord, play, improvise, the same note every time, deterministic, the tool underneath, software that stays, music | 0.6 × 1.48 × 1.2 | floor | – | – | lid (open); chord (press) | chord |
| `typewriter` | Manual typewriter | typewriter, type, typing, one at a time, one token per step, decode, output, generate, write out, carriage, keystroke, letter by letter | 0.32 × 0.47 × 0.46 | top | – | – | carriage (slide); sheet (slide); text (slide, type) | sheet |
| `cord-switchboard` | Cord switchboard | switchboard, telephone exchange, outside call, api call, connection, operator, middleman, routing calls, phone line, patch board | 1.2 × 0.56 × 1.58 | floor | – | – | cord (connect); drops (open) | cord |
| `high-jump` | High jump with its bar and mat | test, high jump, bar, crossbar, pass mark, standard, clear the bar, lowered bar, acceptance, height | 2.13 × 1.3 × 1.73 | floor | – | – | bar (lift); tag (lift) | tag |
| `grain-bin` | Farm grain bin with a level window | grain bin, silo, sum, running total, budget, brim, capacity, accumulator, level, store, farm, harvest | 1.027 × 1.04 × 1.86 | floor | – | – | level (fill); mark (fill); gate (slide) | mark |
| `quay-gate` | Quay gate with a long hook | gate, quay gate, hook, latch, stop hook, hold, keep in, release, let go, harbour, quay, dock gate | 1.7 × 0.205 × 1.66 | floor | – | – | leaf (open); hook (swing); tag (swing) | tag |
| `mooring-bollard` | Mooring bollard with rope | mooring, bollard, quay, harbour, dock, berth, rope, tie up, port | 0.3 × 0.3 × 0.46 | floor | – | – | – | – |
| `strawberry-glasshouse` | Strawberry glasshouse | glasshouse, greenhouse, strawberry, runner, propagation, source, provenance, lineage, derived from, memory, nursery, plants | 1.63 × 0.73 × 1.625 | floor | – | – | mother (lift); daughter (lift); runner (trace, lift) | runner |
| `hand-scroll` | Hand scroll with a fisherman, and its brush | scroll, hand scroll, painting, ink painting, landscape, shan shui, brush, ink, fisherman, endless, never seen whole, a stretch at a time | 1 × 0.44 × 0.08 | top | – | – | fisherman (scribble); brush (lift) | fisherman |
| `dice-tray` | Dice tray with its cup and two dice | dice, die, dice tray, roll of the dice, random, randomness, chance, lottery, random number, seed, independent draw, luck | 0.56 × 0.4 × 0.162 | top | – | – | die (lift, spin) | die |
| `packed-suitcase` | Packed suitcase on a luggage stand | suitcase, luggage, packing, squeeze, overfull, compaction, compression, summary, trim, hold luggage, left behind, travel | 0.74 × 0.595 × 1.09 | floor | – | – | lid (open) | – |
| `cabin-bag` | Cabin bag with its front off and a travel wallet | cabin bag, carry-on, hand luggage, passport, travel wallet, keep with you, pinned, restore, must not lose, flight, packing, bag | 0.4 × 0.22 × 0.98 | floor | – | – | wallet (stack) | wallet |
| `cue-gong` | Studio gong with a clockwork beater | gong, tam-tam, strike, wake, wake-up call, alarm, clock, cue, signal, studio, percussion, beater | 1.48 × 1.178 × 1.87 | floor | – | – | gong (swing); beater (swing); note (swing); hand (spin) | note |
| `terraced-row` | Model terrace with a passage through the middle house | terraced house, terrace, row of houses, shared wall, neighbour, pass through, feedthrough, hatch, abutment, blocks edge to edge, through the middle, model house | 1.76 × 0.48 × 0.96 | floor | – | – | passage (stack); tag (stack) | tag |
<!-- catalogue:end -->

Pieces drawn inside parts, not placed on their own: `legs`, `padlock`, `drawerFront`, `slatsX`.

## Adding a part

1. Search first: `npm run search -- <the concept's words>`. Reuse a part whose labels fit, with its params.
2. Draw the real object in a file under `src/parts/`, in its own frame (origin at its footprint's centre, y
   up, its detail on +x or +z), with `definePart`: id, name, what it depicts, at least four labels, category,
   box, foot, and its anchors, tops, bays, movers and hot pieces. Every call is inside `k.object('body', …)`
   or a named piece or mover. A piece that can be hot is a small accent of its own (a file, a tag, a lamp, a
   needle, a trace), drawn `toneOf(o, piece)` on its edges and its lines; where it rides a mover it is a mover
   of its own with the same pivot, and a scene moves both. Inside
   `k.moving(name, pivot, …)` draw about the pivot ((0, 0, 0) is the pivot), and never open a `k.object`
   there: the mover is already its own object, and a nested one places the part a second time.
3. Add it to `PARTS` in `src/catalogue.ts`, then `npm run part:done`: it formats the source as the site does
   (Prettier 3.8.3 at 120 columns) and fails a file over the site's 200 lines of code, writes the catalogue and
   runs the check. The check draws it alone at its default, least and largest params and fails a box that is
   not its real size or a foot whose centre is not the origin, then places it on a floor as a scene would.
4. Commit only the package: `git add hidden-parts`, never `git add -A` (a `node_modules` link in a worktree is
   not matched by the ignore pattern `node_modules/` and would be committed).

## Working on it

```sh
npm run build
npm run check     # types, formatting and length, the catalogue in step with the code, every part's audit, the selftest
npm run part:done # after adding or changing a part: formats, writes the catalogue, then runs the check
```

`npm run selftest` proves each check still catches what it is for: a broken part or scene for each code,
and that 442 malformed specs (every field left out or of the wrong type, then seeded random breaks) each give
coded findings and no crash.
