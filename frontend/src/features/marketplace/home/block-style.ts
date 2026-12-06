/**
 * The design controls of one block of the Marketplace home. Colours, radius and shadow are choices from the design
 * system, never free values, so an edit cannot leave the brand. Every field is optional: an unset one keeps the design.
 */
export const SURFACES = ["navy", "cream", "sand", "terra", "raised"] as const;
export const INKS = ["navy", "cream", "sand", "terra"] as const;
export const RADII = [0, 8, 12, 20, 32] as const;
export const SHADOWS = ["none", "sm", "md"] as const;
export const ALIGNS = ["start", "center"] as const;
export const DEVICES = ["desktop", "tablet", "mobile"] as const;
/** Spacing is a choice from the canonical 4-based scale (`--space-*`), never a free pixel value; 0 removes it. */
export const SPACING_STEPS = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;
/** Title sizes are the type scale's sizes in px, never a free value. */
export const TITLE_STEPS = [16, 20, 32, 48] as const;
/** The values each stepped control accepts, in px. */
export const STEPS = { paddingY: SPACING_STEPS, paddingX: SPACING_STEPS, spaceBefore: SPACING_STEPS, spaceAfter: SPACING_STEPS, titleSize: TITLE_STEPS } as const;
/** Width is a share of the row, in percent: [min, max]. */
export const RANGES = { width: [40, 100] } as const;

export type Device = (typeof DEVICES)[number];
export type BlockStyle = {
  background?: (typeof SURFACES)[number];
  color?: (typeof INKS)[number];
  radius?: (typeof RADII)[number];
  shadow?: (typeof SHADOWS)[number];
  align?: (typeof ALIGNS)[number];
  paddingY?: number;
  paddingX?: number;
  spaceBefore?: number;
  spaceAfter?: number;
  titleSize?: number;
  width?: number;
  hideOn?: Device[];
};
