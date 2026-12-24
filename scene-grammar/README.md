# Scene grammar

A small closed vocabulary for how the parts of a drawn scene join, and the checks that make a scene hold together
like the real world. It is the one source every drawing library and every drawing playbook reads: change
`src/vocabulary.json` here, never a copy.

A scene is a tree from the ground out. Every line says how one part joins one part already placed:

```
The <part> <relation> the <parent> [at <where>] [, <how>]
```

```
oak            grows from   ground
squirrel       sits on      oak        at limb 1, along 0.3
robin:bird     perches on   oak        at limb 3, along 0.38
hole           set into     oak        at along 0.62, around 35
rabbit1:rabbit sits on      ground     at [150, 95]
```

## Install

```sh
npm install @juansync7/scene-grammar
```

## Use

```ts
import { checkTree, describe, parseLine } from '@juansync7/scene-grammar';

const tree = lines.map(parseLine);           // a line back to { id, part, rel, to, where, how }
describe(tree);                              // the tree as plain sentences
checkTree(tree, info, { gravity: true });    // [] when it holds; else findings, each with a [check]
```

`info(part)` says what a part can join and what it offers, so the check is the same for every part: a leaf grows
from a stem, not from a vase, without a rule about leaves.

## The vocabulary

- **Relations**, in three families: bears weight (stands on, sits on, rests on, stands in, perches on, clings to,
  hangs from, leans on), part of (grows from, fixed to, set into, wraps round), and no contact (floats above,
  orbits), allowed only where the world has no gravity.
- **Anchors** a part offers: ground, top, inside, rim, underside, side, surface, stem, trunk, branch, twig.
- **Where** words: at, along, around, tilt, facing, limb, height.
- **World**: gravity (on unless space or a game), sky, season.
- **Checks**: relation, joins, order, support here; overlap, tip, hidden and light in the drawing library.

## Licence

MIT
