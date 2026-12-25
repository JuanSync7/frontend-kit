// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Anchors a part offers: along a path (a stem, a trunk, a branch), on a top, inside a mouth, round a rim. Each
 *  gives a point and the way out of the part there, from the where words of the vocabulary. */
import type { Where } from '@juansync7/scene-grammar';
import type { Anchor, Frame } from './part.ts';
import { add, clamp, cross, dot, len, mul, norm, sub, type V3 } from './vec.ts';

/** Horizontal, toward the viewer: around 0 and facing 0 point here. */
export const TOWARD_VIEWER: V3 = norm([1, 1, 0]);

/** Two directions square to t, the first as near the viewer as it can be. */
export function aroundBasis(t: V3): [V3, V3] {
  let a = sub(TOWARD_VIEWER, mul(t, dot(TOWARD_VIEWER, t)));
  if (len(a) < 1e-3) a = sub([1, -1, 0], mul(t, dot([1, -1, 0], t)));
  a = norm(a);
  return [a, norm(cross(t, a))];
}

/** The way out of a path at angle `around` (degrees, 0 toward the viewer). With no angle, the most upward way out,
 *  so a bird or a squirrel stands on top of a branch. */
export function outAt(t: V3, around?: number): V3 {
  const [a, b] = aroundBasis(t);
  if (around === undefined) {
    const up = sub([0, 0, 1], mul(t, t[2]));
    return len(up) > 1e-3 ? norm(up) : a;
  }
  const g = (around * Math.PI) / 180;
  return norm(add(mul(a, Math.cos(g)), mul(b, Math.sin(g))));
}

/** An anchor along a path of points, the part's surface `r(s)` out from it. */
export function alongPath(kind: string, pts: V3[], r: (s: number) => number): Anchor {
  const n = pts.length;
  return {
    kind,
    at: (w: Where): Frame => {
      const s = clamp(w.along ?? 0.5);
      const x = s * (n - 1), k = Math.min(n - 2, Math.floor(x)), f = x - k;
      const p = add(mul(pts[k], 1 - f), mul(pts[k + 1], f));
      const t = norm(sub(pts[Math.min(n - 1, k + 1)], pts[k]));
      const out = outAt(t, w.around);
      return { p: add(p, mul(out, r(s))), out };
    },
  };
}

/** A flat top at height z, things standing at `at` from its centre. */
export const topAt = (z: number): Anchor => ({ kind: 'top', at: (w) => ({ p: [w.at?.[0] ?? 0, w.at?.[1] ?? 0, z], out: [0, 0, 1] }) });

/** The open ground. */
export const GROUND: Anchor = { kind: 'ground', at: (w) => ({ p: [w.at?.[0] ?? 0, w.at?.[1] ?? 0, 0], out: [0, 0, 1] }) };
