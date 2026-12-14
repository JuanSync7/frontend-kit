// One source: JuanSync7/frontend-kit, pen-ink/src (@juansync7/pen-ink). A project's copy is synced from it, never edited.
/** Every number the drawing look depends on, in one place. A drawing never sets these itself: a part gives
 *  geometry, a scene gives placement and the key light, and the look comes from here (the owner, 12 Dec 2026).
 *  Screen values are SVG units; world values are the scene's units (millimetres in the examples). */
export const LIMITS = {
  // ---- tone ------------------------------------------------------------------------------------------------
  /** Wrapped Lambert: faces turned from the key still differ. */
  wrap: 0.5,
  /** Below this tone a surface is bare paper. */
  tFade: 0.06,
  /** From tFade to tInk a stroke's ink rises from none to full: lighter tone is paler, thinner ink (R-INK-17/19). */
  tInk: 0.45,
  /** Cross strokes fade in by ink around this tone, over ± xFade: one smooth sloped band, no edge (R-INK-21). */
  tCross: 0.8,
  xFade: 0.08,
  /** Shade buckets per item, to keep the SVG small; each stroke's shade varies by up to ± jitter (seeded). */
  levels: 12,
  jitter: 0.06,
  /** The fill light keeps a surface from going solid just because it faces away; only an opening's inside or a
   *  shadow's core goes deeper (R-INK-6). */
  faceMax: 0.88,
  /** Back of a two-sided surface (a petal seen from behind) reads this much darker. */
  backside: 0.08,

  // ---- strokes (screen) --------------------------------------------------------------------------------------
  /** Gap between strokes at tone t: spacingLit - spacingDrop * t, never more than gapMax (R-INK-17). */
  spacingLit: 7.65,
  spacingDrop: 5.94,
  gapMax: 3.6,
  /** Cross strokes sit this many gaps apart. */
  crossStep: 1.5,
  /** Half-width of a stroke at tone t: widthMin + widthPerTone * t; ends taper to taperEnd of that. */
  widthMin: 0.3,
  widthPerTone: 0.55,
  taperEnd: 0.3,
  /** Strokes nearest the viewer are this much wider, the farthest this much narrower, and the farthest ink this
   *  much lighter: depth by line weight (R-INK-6). */
  depthWide: 0.12,
  depthNarrow: 0.18,
  depthLight: 0.06,

  // ---- the key (world) ---------------------------------------------------------------------------------------
  /** Tone added per unit of (distance to key - distance at the subject) / distance at the subject: the slope of
   *  every gradient comes from where the key stands (R-INK-16). Centred per surface, so a surface keeps its mean. */
  fall: 1.0,
  /** Contact darkening on walls near the ground, and how far up it reaches (world). */
  ao: 0.1,
  aoReach: 12,

  // ---- cast shadows (R-INK-22, 25, 26) -----------------------------------------------------------------------
  /** Tone at the contact line and at the far edge: lighter than the face that casts it. */
  shadowNear: 0.78,
  shadowFar: 0.2,
  /** Tone eases off from the contact by (d / length) ^ shadowCurve: an umbra held near the body. */
  shadowCurve: 1.6,
  /** Past its length a shadow fades on to paper over this fraction of the length more. */
  shadowTail: 0.35,
  /** Shadow strokes are this much closer and finer than face strokes, so a shadow reads as a soft tone. */
  shadowStep: 0.55,
  shadowWidth: 0.6,
  /** A shadow is crossed only where its tone passes this, fading by ink, lighter and finer again. */
  shadowCross: 0.62,
  shadowCrossWidth: 0.55,
  /** A shadow with nothing touching the receiver (a flower head over the floor) is this tone at most. */
  shadowLoose: 0.42,
  /** Both ends fade in over (fadeBase + fadePerTone * tone) of the caster's size: a darker end fades longer. */
  fadeBase: 0.06,
  fadePerTone: 0.14,
  /** On the open floor, how far round what stands there a shadow is looked for, per unit of the tallest caster. */
  floorReach: 1.1,
  /** Raster cells per caster size along each axis (resolution of the shadow field), and the cap on cells. */
  shadowCells: 220,
  footCells: 40,
  shadowCellsMax: 250000,

  // ---- outlines (screen) -------------------------------------------------------------------------------------
  silhouette: 1.5,
  edge: 1.0,
  detail: 0.6,
  paint: 0.75,

  // ---- painter's order ---------------------------------------------------------------------------------------
  /** A curved surface is split into this many pieces around and along, so other things can sit between them. */
  chunksAround: 12,
  chunksAlong: 4,
} as const;

/** Warm ink on cream paper. A site bakes in its own tokens by passing a palette to the scene. */
export const PALETTE = {
  strong: '#1F1C17',
  soft: '#968F84',
  outline: '#1F1C17',
  deep: '#2B2720',
  paper: '#F3ECDF',
};
export type Palette = typeof PALETTE;
