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

## The parts

<!-- catalogue:start -->
| id | Name | Labels | Category | Placed | Params |
|---|---|---|---|---|---|
| `box` | Box | box, crate, parcel, block, plinth, case | block | floor or a top | `w`, `d`, `h` |
| `book` | Closed book | book, hardback, volume, manual, notebook | block | floor or a top | `w`, `d`, `h` |
| `vase` | Baluster vase | vase, vessel, urn, jar, pot, pottery, ceramic | vessel | floor or a top | `height`, `belly`, `pattern` |
| `rose` | Rose | rose, flower, bloom, blossom, garden | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `open` |
| `tulip` | Tulip | tulip, flower, bulb, cup, spring | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn` |
| `daisy` | Daisy | daisy, marguerite, chamomile, flower, wildflower | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `rays` |
| `lily` | Lily | lily, stargazer, trumpet, flower, bloom | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn` |
| `lavender` | Lavender sprig | lavender, sprig, herb, spike, flower | flower | where `at` says | `head`, `facing`, `size`, `stem`, `turn`, `whorls` |
| `leaf` | Leaf | leaf, foliage, greenery, blade, frond | leaf | where `at` says | `length`, `width`, `dir`, `droop`, `fold`, `roll` |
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

## Working on it

```sh
npm run check       # types, catalogue up to date, self-test
npm run examples    # out/stack.svg and out/vase.svg
```

The self-test proves that shadows land on whatever is below, follow a turn and follow the key, that the same
spec always draws the same picture, that every part builds and draws, and that `checkSpec` catches each broken
spec under its code.
