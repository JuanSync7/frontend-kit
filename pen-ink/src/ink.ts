// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Ink on paper: strokes collected into (shade, ink) buckets so a drawing stays small, and the shade colours. */
import { LIMITS, type Palette } from './limits.ts';
import { clamp, type V2 } from './vec.ts';

const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const shadeHex = (t: number, pal: Palette): string => {
  const a = hex(pal.soft), b = hex(pal.strong);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * clamp(t)));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
};

const f1 = (v: number) => (Math.round(v * 10) / 10).toString();

/** One group of strokes: every quad lands in a bucket by its shade and ink, and each bucket is one SVG path. */
export class Ink {
  private buckets = new Map<string, string[]>();
  tones: number[] = [];
  area = 0;
  constructor(private pal: Palette) {}

  /** A quad from a to b with half-widths wa and wb, at shade t and ink k (0..1). */
  seg(a: V2, b: V2, wa: number, wb: number, t: number, k: number): void {
    if (k < 0.05) return;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy);
    if (L < 1e-6) return;
    const nx = -dy / L, ny = dx / L;
    const q = Math.round(clamp(t) * LIMITS.levels) / LIMITS.levels;
    const key = q.toFixed(3) + '|' + (Math.round(k * 10) / 10).toFixed(1);
    let arr = this.buckets.get(key);
    if (!arr) this.buckets.set(key, (arr = []));
    arr.push(`M${f1(a[0] + nx * wa)},${f1(a[1] + ny * wa)}L${f1(b[0] + nx * wb)},${f1(b[1] + ny * wb)}L${f1(b[0] - nx * wb)},${f1(b[1] - ny * wb)}L${f1(a[0] - nx * wa)},${f1(a[1] - ny * wa)}Z`);
  }

  /** A thin polyline of even width (a grass blade): stroked, not filled, so a meadow stays small. */
  line(pts: V2[], w: number, t: number): void {
    if (pts.length < 2) return;
    const q = Math.round(clamp(t) * LIMITS.levels) / LIMITS.levels;
    const key = q.toFixed(3) + '|' + (Math.round(w * 20) / 20).toFixed(2);
    let arr = this.lines.get(key);
    if (!arr) this.lines.set(key, (arr = []));
    arr.push('M' + pts.map((p) => `${f1(p[0])},${f1(p[1])}`).join('L'));
  }
  private lines = new Map<string, string[]>();

  get empty(): boolean {
    return this.buckets.size === 0 && this.lines.size === 0;
  }

  /** The group, marked so the vault's checks can read each item's tone and ink (data-part="hatch"). */
  svg(kind: string): string {
    if (this.empty) return '';
    const paths = [...this.buckets.entries()].sort().map(([key, d]) => {
      const [q, k] = key.split('|').map(Number);
      return `<path d="${d.join('')}" fill="${shadeHex(q, this.pal)}"${k < 1 ? ` fill-opacity="${k}"` : ''}/>`;
    }).join('') + [...this.lines.entries()].sort().map(([key, d]) => {
      const [q, w] = key.split('|').map(Number);
      return `<path d="${d.join('')}" fill="none" stroke="${shadeHex(q, this.pal)}" stroke-width="${w * 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');
    const t = this.tones.length ? this.tones.reduce((s, v) => s + v, 0) / this.tones.length : 0;
    return `<g data-part="hatch" data-kind="${kind}" data-tone="${t.toFixed(3)}" data-area="${this.area.toFixed(1)}">${paths}</g>`;
  }
}

export const polyD = (pts: V2[], close = true): string =>
  pts.length ? 'M' + pts.map((p) => `${f1(p[0])},${f1(p[1])}`).join('L') + (close ? 'Z' : '') : '';
