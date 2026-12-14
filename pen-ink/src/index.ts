// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Pen-and-ink: hatched illustration from parts. A scene is a spec (parts, where they stand, the key light), and
 *  drawScene turns it into an SVG whose every tone, gradient and shadow follows from the key. See README.md. */
export { drawScene } from './scene.ts';
export { checkSpec } from './check.ts';
export type { Drawn, Placed, Spec } from './scene.ts';
export { entryOf, PARTS, partOf, search } from './catalogue.ts';
export { definePart } from './part.ts';
export type { Anchor, Built, Category, Frame, Param, Part } from './part.ts';
export { alongPath, aroundBasis, GROUND, outAt, topAt, TOWARD_VIEWER } from './anchor.ts';
export { describe, parseLine, RELATIONS, VOCABULARY } from '@juansync7/scene-grammar';
export type { Node, Where, World } from '@juansync7/scene-grammar';
export { aimed, blade, box, orient, resample, revolve, tube } from './shapes.ts';
export type { BladeSpec } from './shapes.ts';
export { bounds, grid, place, quad } from './surface.ts';
export type { Paint, Strand, Surface, SurfaceOpts } from './surface.ts';
export { Camera, gapAt, inkAt, Light, VIEW, widthAt } from './view.ts';
export type { Key } from './view.ts';
export { HUES, hued, LIMITS, PALETTE } from './limits.ts';
export type { Palette } from './limits.ts';
export { vaseProfile, vasePattern } from './parts/vessels.ts';
export type { V2, V3 } from './vec.ts';
