/** A vase of flowers, every piece a catalogue part placed like a function call: three roses, four tulips, five
 *  daisies, two lilies and six lavender sprigs, gathered into a dome, with leaves round the rim and up the stems,
 *  in a painted baluster vase.
 *  Run: npx tsx examples/vase.ts out/vase.svg */
import { writeFileSync } from 'node:fs';
import { drawScene, type Placed, type Spec, type V3 } from '../src/index.ts';

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const MOUTH: V3 = [0, 0, 205];
const CENTRE: V3 = [0, 0, 250];
const TOWARD_VIEWER: V3 = [1, 1, 0];
/** How tightly the heads gather: their spread across, and their spread in height round the middle of the dome. */
const BUNCH = 0.62;
const DOME = 440;
const DOME_SQUEEZE = 0.8;

/** One flower: its stem starts inside the vase, its head sits at `head` (world), facing out of the bunch. */
let n = 0;
function flower(part: string, spot: V3, extra: Record<string, unknown> = {}, face = 0.35): Placed {
  const k = n++;
  const head: V3 = [spot[0] * BUNCH, spot[1] * BUNCH, DOME + (spot[2] - DOME) * DOME_SQUEEZE];
  const a = (k * 2.39996) % (Math.PI * 2);
  const at: V3 = [MOUTH[0] + Math.cos(a) * 9, MOUTH[1] + Math.sin(a) * 9, MOUTH[2]];
  const out = norm([head[0] - CENTRE[0], head[1] - CENTRE[1], head[2] - CENTRE[2]]);
  const facing = norm([out[0] + TOWARD_VIEWER[0] * face, out[1] + TOWARD_VIEWER[1] * face, out[2] + 0.6]);
  return { id: `${part}${k}`, part, at, params: { head: [head[0] - at[0], head[1] - at[1], head[2] - at[2]], facing, turn: (k * 47) % 360, ...extra } };
}

function leaf(at: V3, dir: V3, length: number, width: number, droop: number, roll = 0, gather = 1): Placed {
  const p: V3 = [at[0] * gather, at[1] * gather, at[2]];
  return { id: `leaf${n++}`, part: 'leaf', at: p, params: { dir, length, width, droop, fold: 0.3, roll } };
}

const parts: Placed[] = [
  { id: 'vase', part: 'vase', at: [0, 0, 0], params: { height: 258, belly: 74 } },
  // lilies (2)
  flower('lily', [-70, 30, 500], { size: 1.15 }),
  flower('lily', [95, -75, 445], { size: 1.1 }),
  // roses (3)
  flower('rose', [25, 70, 420], { size: 1.35 }),
  flower('rose', [-85, -45, 410], { size: 1.3 }),
  flower('rose', [85, 95, 360], { size: 1.2, open: 0.9 }),
  // tulips (4)
  flower('tulip', [-25, -95, 505], { size: 1.35 }),
  flower('tulip', [130, 25, 455], { size: 1.35 }),
  flower('tulip', [-140, 65, 400], { size: 1.3 }),
  flower('tulip', [45, -15, 540], { size: 1.4 }),
  // daisies (5)
  flower('daisy', [165, 120, 335], { size: 1.2 }, 0.6),
  flower('daisy', [-160, -70, 345], { size: 1.15 }, 0.6),
  flower('daisy', [110, -150, 380], { size: 1.1 }, 0.6),
  flower('daisy', [-45, 165, 350], { size: 1.2 }, 0.6),
  flower('daisy', [175, -45, 380], { size: 1.1 }, 0.6),
  // lavender (6)
  flower('lavender', [-110, -120, 430], { size: 1.1 }, 0.1),
  flower('lavender', [-25, 130, 465], { size: 1.1 }, 0.1),
  flower('lavender', [150, 75, 410], { size: 1.0 }, 0.1),
  flower('lavender', [-160, 15, 455], { size: 1.0 }, 0.1),
  flower('lavender', [65, -130, 485], { size: 1.1 }, 0.1),
  flower('lavender', [-5, -20, 470], { size: 1.0 }, 0.1),
  // leaves round the rim, spilling over the lip
  leaf([36, 14, 250], [1, 0.35, 0.5], 125, 34, 1.1, 10),
  leaf([10, 38, 250], [0.25, 1, 0.45], 115, 30, 1.0, -15),
  leaf([-30, 22, 252], [-1, 0.6, 0.55], 120, 32, 1.1, 20),
  leaf([-26, -28, 252], [-0.8, -1, 0.5], 110, 30, 0.9),
  leaf([22, -32, 250], [0.5, -1, 0.45], 118, 33, 1.0, -10),
  leaf([40, -6, 250], [1, -0.35, 0.3], 100, 28, 1.2, 15),
  // leaves up the stems
  leaf([-40, 20, 330], [-1, 0.3, 0.8], 80, 20, 0.6, 0, 0.7),
  leaf([60, -40, 320], [1, -0.6, 0.7], 85, 20, 0.7, 0, 0.7),
  leaf([20, 60, 315], [0.4, 1, 0.8], 80, 19, 0.6, 0, 0.7),
  leaf([-60, -60, 335], [-0.8, -0.8, 0.9], 75, 18, 0.5, 0, 0.7),
];

export const spec: Spec = {
  title: 'A vase of flowers, pen and ink',
  scale: 1.25,
  // the key: up and to the right of the front, about 60 degrees high, so the bunch's shadow stays near the vase
  key: { at: [CENTRE[0] + 1500 * 0.44, CENTRE[1] - 1500 * 0.26, CENTRE[2] + 1500 * 0.86] },
  parts,
};

const out = process.argv[2] ?? 'out/vase.svg';
const t0 = Date.now();
const d = drawScene(spec);
writeFileSync(out, d.svg);
console.log(out, `${((Date.now() - t0) / 1000).toFixed(1)}s`, `${(d.svg.length / 1e6).toFixed(2)} MB`, JSON.stringify(d.report.shadows));
