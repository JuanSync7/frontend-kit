// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** The camera and the light. The camera is the site's 2:1 isometric view; the key is a point in the world, so
 *  every tone and every shadow follows wherever things are placed, stacked or turned (R-INK-16). */
import { LIMITS } from './limits.ts';
import { clamp, dist, dot, norm, sub, type V2, type V3 } from './vec.ts';

const R5 = Math.sqrt(5);
/** Toward the viewer: every point along it lands on the same screen point. */
export const VIEW: V3 = norm([1, 1, 2 / R5]);

export class Camera {
  constructor(public scale = 1) {}
  /** Screen point of a world point (SVG units, y down). */
  P(p: V3): V2 {
    return [(this.scale * (2 * p[0] - 2 * p[1])) / R5, this.scale * ((p[0] + p[1]) / R5 - p[2])];
  }
  /** Larger is nearer the viewer. */
  depth(p: V3): number {
    return dot(p, VIEW);
  }
  facing(n: V3): boolean {
    return dot(n, VIEW) > 0;
  }
}

export interface Key {
  /** Where the key light stands, in world units. */
  at: V3;
  /** What it is aimed at; defaults to the centre of the scene. */
  subject?: V3;
}

export class Light {
  readonly at: V3;
  readonly subject: V3;
  readonly d0: number;
  readonly dir: V3;
  constructor(key: Key, subject: V3) {
    this.at = key.at;
    this.subject = key.subject ?? subject;
    this.d0 = dist(this.at, this.subject) || 1;
    this.dir = norm(sub(this.at, this.subject));
  }
  /** Tone from how a surface turns to the key: 0 full light, 1 darkest. */
  flat(n: V3): number {
    return clamp(1 - (dot(norm(n), this.dir) + LIMITS.wrap) / (1 + LIMITS.wrap));
  }
  /** What the key adds at point p: darker the farther from it, and near the ground on a wall. A surface takes this
   *  less its value at the surface's middle, so the key sets the slope across it and not its mean. */
  term(p: V3, n: V3): number {
    let t = (LIMITS.fall * (dist(this.at, p) - this.d0)) / this.d0;
    if (Math.abs(norm(n)[2]) < 0.5) t += LIMITS.ao * Math.exp(-Math.max(0, p[2]) / LIMITS.aoReach);
    return t;
  }
  /** Unit vector from p toward the key. */
  toward(p: V3): V3 {
    return norm(sub(this.at, p));
  }
}

/** Stroke gap at tone t, in screen units, capped (R-INK-17). */
export const gapAt = (t: number): number =>
  Math.min(LIMITS.gapMax, LIMITS.spacingLit - LIMITS.spacingDrop * clamp(t));
/** Ink a stroke at tone t carries, 0..1: lighter tone is paler, thinner ink (R-INK-19). */
export const inkAt = (t: number): number => {
  const x = clamp((t - LIMITS.tFade) / (LIMITS.tInk - LIMITS.tFade));
  return x * x * (3 - 2 * x);
};
export const widthAt = (t: number): number => LIMITS.widthMin + LIMITS.widthPerTone * clamp(t);
