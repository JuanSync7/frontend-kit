/** Stacking and turning: a box on a box on a book, each turned, so every shadow must land on whatever is below. */
import { writeFileSync } from 'node:fs';
import { drawScene, type Spec } from '../src/index.ts';

export const spec = (yaw = 0, key: [number, number, number] = [700, -420, 1150]): Spec => ({
  title: 'Stacked boxes, pen and ink',
  scale: 1.1,
  key: { at: key },
  parts: [
    { id: 'book', part: 'book', params: { w: 260, d: 330, h: 36 }, at: [0, 0, 0], yaw: 12 + yaw },
    { id: 'big', part: 'box', params: { w: 200, d: 160, h: 120 }, on: 'book', at: [-10, 10, 0], yaw: -18 + yaw },
    { id: 'small', part: 'box', params: { w: 110, d: 90, h: 80 }, on: 'big', at: [15, -5, 0], yaw: 35 + yaw },
    { id: 'side', part: 'box', params: { w: 90, d: 90, h: 260 }, at: [-40, 260, 0], yaw: 8 + yaw },
  ],
});

const out = process.argv[2] ?? 'out/stack.svg';
const d = drawScene(spec(Number(process.argv[3] ?? 0)));
writeFileSync(out, d.svg);
console.log(out, JSON.stringify(d.report.shadows));
