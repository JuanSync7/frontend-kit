/** A vase of flowers, every piece a catalogue part placed like a function call: three roses, four tulips, five
 *  daisies, two lilies and six lavender sprigs, gathered into a dome, with leaves round the rim and up the stems,
 *  in a painted baluster vase.
 *  Run: npx tsx examples/vase.ts out/vase.svg */
import { writeFileSync } from 'node:fs';
import { checkSpec, drawScene, type Placed, type Spec, type V3 } from '../src/index.ts';

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const CENTRE: V3 = [0, 0, 250];
const TOWARD_VIEWER: V3 = [1, 1, 0];
/** How tightly the heads gather: their spread across, and their spread in height round the middle of the dome. */
const BUNCH = 0.62;
const DOME = 440;
const DOME_SQUEEZE = 0.8;

/** One flower: it stands in the vase, its stem resting on the vase's floor and rising out through the neck, its
 *  head at `head` (world), facing out of the bunch. */
const FLOOR_Z = 12;
const RIM_Z = 258;
let n = 0;
function flower(part: string, spot: V3, extra: Record<string, unknown> = {}, face = 0.35): Placed {
  const k = n++;
  const head: V3 = [spot[0] * BUNCH, spot[1] * BUNCH, DOME + (spot[2] - DOME) * DOME_SQUEEZE];
  const a = (k * 2.39996) % (Math.PI * 2);
  const at: [number, number] = [Math.cos(a) * 9, Math.sin(a) * 9];
  const out = norm([head[0] - CENTRE[0], head[1] - CENTRE[1], head[2] - CENTRE[2]]);
  const facing = norm([out[0] + TOWARD_VIEWER[0] * face, out[1] + TOWARD_VIEWER[1] * face, out[2] + 0.6]);
  return {
    id: `${part}${k}`, part, rel: 'stands in', to: 'vase', where: { at },
    params: { head: [head[0] - at[0], head[1] - at[1], head[2] - FLOOR_Z], facing, turn: (k * 47) % 360, rise: RIM_Z + 12 - FLOOR_Z, ...extra },
  };
}

/** A leaf grows from a flower's stem: along it from the base, turned round it, tilted up or left to droop. */
function leaf(stem: string, along: number, around: number, length: number, width: number, droop: number, tilt = 0): Placed {
  return { id: `leaf${n++}`, part: 'leaf', rel: 'grows from', to: stem, where: { along, around, ...(tilt ? { tilt } : {}) }, params: { length, width, droop, fold: 0.3 } };
}

const parts: Placed[] = [
  { id: 'vase', part: 'vase', rel: 'stands on', to: 'ground', params: { height: 258, belly: 74 } },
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
  flower('lavender', [-70, 160, 470], { size: 1.1 }, 0.1),
  flower('lavender', [150, 75, 410], { size: 1.0 }, 0.1),
  flower('lavender', [-150, -110, 480], { size: 1.0 }, 0.1),
  flower('lavender', [85, -165, 470], { size: 1.1 }, 0.1),
  flower('lavender', [-40, -60, 560], { size: 1.0 }, 0.1),
];
// leaves: low on the stems, spilling out over the lip, and higher up between the heads; every one from a stem
parts.push(
  leaf('rose2', 0.31, 10, 125, 34, 1.1),
  leaf('tulip6', 0.31, 80, 115, 30, 1.0),
  leaf('lily0', 0.32, 170, 120, 32, 1.1),
  leaf('rose3', 0.31, -120, 110, 30, 0.9),
  leaf('tulip5', 0.32, -60, 118, 33, 1.0),
  leaf('lily1', 0.31, 120, 100, 28, 1.2),
  leaf('rose4', 0.55, 20, 80, 20, 0.6, 25),
  leaf('tulip7', 0.45, -120, 85, 20, 0.7, 20),
  leaf('tulip8', 0.5, -60, 80, 19, 0.6, 25),
  leaf('rose2', 0.6, 60, 75, 18, 0.5, 20),
);

export const spec: Spec = {
  title: 'A vase of flowers, pen and ink',
  scale: 1.25,
  // the key: up and to the right of the front, about 60 degrees high, so the bunch's shadow stays near the vase
  key: { at: [CENTRE[0] + 1500 * 0.44, CENTRE[1] - 1500 * 0.26, CENTRE[2] + 1500 * 0.86] },
  // ink only: this one is a pen drawing in one colour
  colour: false,
  parts,
};

const out = process.argv[2] ?? 'out/vase.svg';
const t0 = Date.now();
const issues = checkSpec(spec);
if (issues.length) { console.error(issues.join('\n')); process.exit(1); }
const d = drawScene(spec);
writeFileSync(out, d.svg);
console.log(d.report.sense.length ? d.report.sense.join('\n') : 'sense: holds');
console.log(out, `${((Date.now() - t0) / 1000).toFixed(1)}s`, `${(d.svg.length / 1e6).toFixed(2)} MB`, JSON.stringify(d.report.shadows));
