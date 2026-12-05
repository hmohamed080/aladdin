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
/** [min, max] of every numeric control, in px (width in percent). */
export const RANGES = { paddingY: [0, 96], paddingX: [0, 96], spaceBefore: [0, 120], spaceAfter: [0, 120], titleSize: [16, 72], width: [40, 100] } as const;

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
