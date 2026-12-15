# Pen ink

Pen-and-ink hatched illustration from parts. You describe a scene as data (which parts, where they stand, how
they are turned, where the key light is) and `drawScene` turns it into an SVG in warm ink on cream paper. Every
tone, every gradient and every shadow follows from where the key stands, so you never tune shading by hand. Stack
a box on a book, turn it, move the light: the faces re-shade and the shadows land on whatever is below. It is the
kit behind the hatched drawings on [juansync.dev](https://juansync.dev).

## Install

```sh
npm install @juansync7/pen-ink
```

## A scene from a spec

```ts
import { checkSpec, drawScene, type Spec } from '@juansync7/pen-ink';

const spec: Spec = {
  key: { at: [700, -420, 1150] },          // where the key light stands, world units, +Z up
  scale: 1.1,                              // screen units per world unit
  parts: [
    { id: 'book', part: 'book', params: { w: 260, d: 330, h: 36 }, yaw: 12 },
    { id: 'big', part: 'box', params: { w: 200, d: 160, h: 120 }, on: 'book', at: [-10, 10, 0], yaw: -18 },
    { id: 'small', part: 'box', params: { w: 110, d: 90, h: 80 }, on: 'big', yaw: 35 },
  ],
};

checkSpec(spec);              // [] when it holds together; else findings, each with a [code]
const { svg, report } = drawScene(spec);
report.shadows;               // which faces received a shadow, and how much
```

A part stands on the floor, or `on` another part's top. Floating parts (a flower whose stem starts inside a vase)
go exactly where `at` says. Any part turns by `yaw`, `pitch` and `roll` in degrees, at any angle.

`checkSpec` never throws. Its codes: `spec` (shape, unique ids), `part` (not in the catalogue), `param` (not a
param of that part, or out of range), `on` (the support is not placed before it, or the part floats) and `key`
(the key is not above the scene).

## A scene as sentences

Every part can join what it really joins, in the words of the
[scene-grammar](../scene-grammar) vocabulary (its one source): `stands on`, `sits on`, `stands in`,
`perches on`, `grows from`, `set into`, `hangs from` and the rest. A scene is a tree from the ground out, and it
can be written as one line per part and parsed:

```ts
import { checkSpec, drawScene, parseLine, type Spec } from '@juansync7/pen-ink';

const lines = [
  'oak grows from ground',
  'meadow grows from ground',
  'squirrel sits on oak at limb 1, along 0.3, facing -60',
  'robin:bird perches on oak at limb 3, along 0.38',
  'rabbit1:rabbit sits on ground at [150, 95], facing 25',
];
const spec: Spec = {
  world: { gravity: true, sky: 'sky', season: 'spring' },
  key: { at: [10400, -4000, 25600] },      // the sun: far off, so its light is even
  parts: lines.map(parseLine).map((n) => ({ ...n })),
};
checkSpec(spec);              // [relation], [joins], [order], [support] findings, or []
const { svg, report } = drawScene(spec);
report.sentences;             // the scene written back out, with what each part says about itself
report.sense;                 // [overlap], [tip], [contained] and [likeness] findings, or []
```

A part that stands in a container must rest on its floor, stay inside its walls below the rim and leave through
its mouth (`[contained]`), and anything growing from it is held to the same walls. A part can carry an `identity`:
what the real thing measures, taken from references (an oak's crown about as wide as it is tall, a short trunk
dividing low), and its build reports `measures` that are read against it (`[likeness]`).

A part says how it may join (`joins`) and what it offers (`offers`), so a leaf can grow from a stem but not from
a vase, and a bird can perch on a branch but not grow from it. Nothing about leaves or birds is written as a rule:
the check is the same type check for every part. With gravity on (the default), every part must reach the ground
through parts that carry it; switch it off for space or a game. Each part also lists the `details` a drawing of it
most often misses (an oak's roots and furrowed bark, a rabbit's white scut), for the agent that expands a short
brief into lines. `examples/oak.ts` is a one-sentence brief expanded this way.

## How the look is held

The look lives in `src/limits.ts` and nowhere else. A part gives geometry, a scene gives placement and the key.
That split is what lets an agent draw a new object in a few rounds: it writes a spec, not shading.

- **One primitive.** Every shape is a surface grid, and strokes run along its second index. A wall hatches upward,
  a vase round its belly, a petal from base to tip, a leaf from midrib to edge like veins.
- **The key sets every slope.** Each point's tone is how its surface turns to the key, plus how far it is from the
  key. The second term is centred per surface, so a face keeps its overall darkness and the key only sets the
  direction of its gradient. A fill light caps any surface at `faceMax`, so nothing goes solid just because it
  faces away.
- **Gradient and tapered fade.** Strokes are never more than `gapMax` apart. A lighter tone shows as paler,
  thinner ink, and cross strokes fade in by ink around `tCross`. Every transition is a smooth band along the
  slope the key sets, never a line, a comb or a staggered edge.
- **Cast shadows from the key.** Every lit flat face and the floor receive the shadow of everything above them
  from other parts. A shadow's strokes are straight and parallel, laid across the way the key throws it, and the
  tone at each line sets how far apart they are. So a round vase gets the same even shade as a box, not rings
  round its foot. They are finer and closer than face strokes, lighter than the face that casts them, darkest at
  the contact line, crossed only in the core, and they fade at their ends over a run that grows with their tone.
  Past its own length a shadow fades on to paper, so flowers high above a vase do not scatter faint strokes
  across the floor. On the open floor, only shadow joined to something standing there is drawn. The self-test
  checks that every shadow's strokes are close enough on screen and all one direction.
- **Painter's order.** A solid part draws as one piece after whatever it stands on. A curved surface is cut into
  pieces, so a stem can pass behind a vase's front wall and in front of its back one.
- **Materials, not looks.** `pale` says a material reflects more (a white daisy against a green leaf), and
  `occluded` says geometry hides it (the inside of a mouth). Both are facts about the object.

- **One ink by default.** It is pen and ink: everything is drawn in one ink, and a colour in a brief (a blue
  sky, green grass) is told by tone and texture. A surface can carry a `hue`, used only when a spec sets
  `colour: true`.
- **Foliage the engraver's way.** A crown is a few large masses carried by the boughs, covered in small groups of
  short parallel strokes at one slant, more and heavier where the tone is deeper, with a jagged edge of leaf
  clusters against the sky.

## The parts

<!-- catalogue:start -->
| id | Name | Labels | Category | Placed | Params |
|---|---|---|---|---|---|
| `box` | Box | box, crate, parcel, block, plinth, case | block | floor or a top | `w`, `d`, `h` |
| `book` | Closed book | book, hardback, volume, manual, notebook | block | floor or a top | `w`, `d`, `h` |
| `vase` | Baluster vase | vase, vessel, urn, jar, pot, pottery, ceramic | vessel | floor or a top | `height`, `belly`, `pattern` |
| `rose` | Rose | rose, flower, bloom, blossom, garden | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `rise`, `open` |
| `tulip` | Tulip | tulip, flower, bulb, cup, spring | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `rise` |
| `daisy` | Daisy | daisy, marguerite, chamomile, flower, wildflower | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `rise`, `rays` |
| `lily` | Lily | lily, stargazer, trumpet, flower, bloom | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `rise` |
| `lavender` | Lavender sprig | lavender, sprig, herb, spike, flower | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `rise`, `whorls` |
| `leaf` | Leaf | leaf, foliage, greenery, blade, frond | leaf | where `at` says | `length`, `width`, `dir`, `droop`, `fold`, `roll` |
| `oak` | Oak tree | oak, tree, english oak, quercus, woodland, park tree | tree | floor or a top | `height`, `spread`, `trunk`, `limbs`, `season`, `seed` |
| `meadow` | Meadow grass | grass, meadow, lawn, field, turf, ground | ground | floor or a top | `radius`, `blades`, `clear`, `seed` |
| `hole` | Bird hole | hole, bird hole, hollow, knot hole, nest hole | detail | where `at` says | `w`, `h` |
| `rabbit` | Rabbit | rabbit, bunny, hare, coney, animal | animal | floor or a top | `length`, `ears` |
| `squirrel` | Red squirrel | squirrel, red squirrel, rodent, animal, woodland | animal | floor or a top | `length` |
| `bird` | Songbird | bird, robin, blackbird, songbird, thrush, animal | animal | where `at` says | `species`, `length` |
<!-- catalogue:end -->

`search('flower')` finds parts by word, and `entryOf(part)` gives a part as plain data for an agent to read.

## Making a part

```ts
import { definePart, revolve } from '@juansync7/pen-ink';

export const BOWL = definePart({
  id: 'bowl', name: 'Bowl', depicts: 'A shallow turned bowl', labels: ['bowl', 'dish', 'basin'],
  category: 'vessel', stands: 'floor',
  params: { r: { default: 90, min: 20, max: 300, means: 'rim radius, world units' } },
  build: ({ r }) => ({ surfaces: [revolve('bowl', [[r * 0.4, 0], [r * 0.85, r * 0.25], [r, r * 0.45]], 24, 72)] }),
});
```

A part returns surfaces built from `grid`, `quad`, `box`, `revolve`, `tube` and `blade`. It never sets a tone, a
gap or a colour. Add it to `PARTS` in `src/catalogue.ts`, then run `npm run part:done`.

Where one tube grows out of another, as a limb grows out of a trunk, the lines must carry across the join. A seam
between the two reads as two pipes stuck together. Three things make the lines carry across.

- The child starts inside the parent, running along the parent's grain, and only then turns its own way. The oak
  measures this as `grainTurn`, the angle where the bough comes out of the bark, and its likeness check holds it
  under 40 degrees. A bough that leaves at its own angle measures 66 to 77.
- The parent sets `joinEnd` on its tube. Over that share of its length its strokes stop one by one, thinning, and its
  paper is laid early, behind the parts that grow from it, so their strokes show over it.
- Each child sets `joinStart`, the share of its path still inside the parent. Its strokes begin one by one there,
  with no paper and no outline.

## Working on it

```sh
npm run check       # types, catalogue up to date, self-test
npm run examples    # out/stack.svg and out/vase.svg
```

The self-test proves that shadows land on whatever is below, follow a turn and follow the key, that the same
spec always draws the same picture, that every part builds and draws, and that `checkSpec` catches each broken
spec under its code.
