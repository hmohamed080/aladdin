import type { ReactNode, SVGProps } from "react";

/* The few storefront glyphs Phosphor does not have, drawn on its 256 grid with the same 16 stroke. */

type GlyphProps = { size?: number } & SVGProps<SVGSVGElement>;

function Glyph({ size = 20, children, ...rest }: GlyphProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      {children}
    </svg>
  );
}

/** A material sample with straight diagonal grain. */
export function WoodSwatchIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <rect x="36" y="36" width="184" height="184" rx="20" />
      <path d="M72 140L140 72M72 192L192 72M128 188L188 128" />
    </Glyph>
  );
}

/** A material sample with branching veins. */
export function MarbleSwatchIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <rect x="36" y="36" width="184" height="184" rx="20" />
      <path d="M180 40L148 92L164 120L108 156L96 216M148 92L96 80L68 40M108 156L40 148" />
    </Glyph>
  );
}

/** A ceiling cornice: the stepped moulding profile. */
export function CorniceIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M32 48H224V84H192C192 128 164 156 120 156V188H84V216H48V48" />
    </Glyph>
  );
}

/** A skirting board along the foot of a wall. */
export function SkirtingIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M48 40V168M24 168H232V216H24ZM24 192H232" />
    </Glyph>
  );
}

/** Two drawn curtains under a rail. */
export function CurtainIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M24 40H232M48 40V216H80C80 168 116 112 116 40M208 40V216H176C176 168 140 112 140 40" />
    </Glyph>
  );
}

/** A prize wheel. The filled slices carry `opacity` like Phosphor's duotone layer, so one CSS rule tints both. */
export function PrizeWheelIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M128 136V48A88 88 0 0 1 190 74ZM128 136H216A88 88 0 0 1 190 198ZM128 136V224A88 88 0 0 1 66 198ZM128 136H40A88 88 0 0 1 66 74Z" fill="currentColor" stroke="none" opacity=".2" />
      <circle cx="128" cy="136" r="88" />
      <path d="M128 48V224M40 136H216M66 74L190 198M190 74L66 198" strokeWidth={10} />
      <circle cx="128" cy="136" r="18" fill="currentColor" />
      <path d="M108 16H148L128 52Z" fill="currentColor" />
    </Glyph>
  );
}

/** The campaign hourglass: tilted, accent sand, with three spark lines. */
export function HourglassSparkIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 256 256" fill="none" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M44 92L22 82M66 62L52 40M100 52L102 26" stroke="var(--landing-terra)" />
      <g transform="rotate(18 150 150)" stroke="currentColor">
        <path d="M118 92C118 128 150 132 150 150C150 132 182 128 182 92ZM118 208C118 172 150 168 150 150C150 168 182 172 182 208Z" fill="var(--landing-terra)" stroke="none" />
        <path d="M104 74H196M104 226H196M118 76V92C118 128 150 132 150 150C150 168 118 172 118 208V224M182 76V92C182 128 150 132 150 150C150 168 182 172 182 208V224" />
      </g>
    </svg>
  );
}
