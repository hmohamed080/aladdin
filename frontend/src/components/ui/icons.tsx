import type { SVGProps } from "react";

/**
 * Minimal inline icon set (no runtime dependency). Lucide-style geometry:
 * 24×24 viewBox, `currentColor` stroke, 1.75 width, round caps/joins — so icons
 * inherit text color and theme automatically. Add new glyphs here rather than
 * pulling in an icon library (dependency policy). `aria-hidden` by default; give
 * an accessible name on the interactive element that wraps the icon.
 */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const GiftIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M5 12v9h14v-9M12 8v13M12 8H7.5a2.5 2.5 0 1 1 2.5-2.5C10 7 12 8 12 8Zm0 0h4.5A2.5 2.5 0 1 0 14 5.5C14 7 12 8 12 8Z" />
  </Svg>
);

export const HeartIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
  </Svg>
);

export const HeartFilledIcon = (p: IconProps) => (
  <Svg {...p} fill="currentColor">
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
  </Svg>
);

export const HomeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
    <path d="M9.5 21v-6h5v6" />
  </Svg>
);

export const UsersIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
    <circle cx="9.5" cy="7.5" r="3.5" />
    <path d="M21 20v-1.5a4 4 0 0 0-3-3.87" />
    <path d="M15.5 4.13a3.5 3.5 0 0 1 0 6.74" />
  </Svg>
);

export const TargetIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
  </Svg>
);

export const CalendarCheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
    <path d="M3.5 9h17M8 3v3M16 3v3" />
    <path d="m9 14.5 2 2 4-4" />
  </Svg>
);

export const CameraIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8.5 5.5 10 3.5h4l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2h3.5Z" />
    <circle cx="12" cy="12.5" r="3.5" />
  </Svg>
);

export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.3 4.3 2.6 17.5A1.8 1.8 0 0 0 4.2 20.2h15.6a1.8 1.8 0 0 0 1.6-2.7L13.7 4.3a1.8 1.8 0 0 0-3.4 0Z" />
    <path d="M12 9.5v4M12 17h.01" />
  </Svg>
);

/** A compact energy/action mark used for work that needs immediate attention. */
export const BoltIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13.2 2.8 5.8 13h5.5l-.5 8.2L18.2 11h-5.5l.5-8.2Z" />
  </Svg>
);

export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 1.8" />
  </Svg>
);

export const ThumbsUpIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 10v10H3.5A1.5 1.5 0 0 1 2 18.5v-7A1.5 1.5 0 0 1 3.5 10H7Z" />
    <path d="M7 19.5h9.1a2 2 0 0 0 1.95-1.56l1.5-6.5A2 2 0 0 0 17.6 9H14l.5-3.1A2.5 2.5 0 0 0 12 3l-5 7v9.5Z" />
  </Svg>
);

export const ThumbsDownIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M17 14V4h3.5A1.5 1.5 0 0 1 22 5.5v7a1.5 1.5 0 0 1-1.5 1.5H17Z" />
    <path d="M17 4.5H7.9A2 2 0 0 0 5.95 6.06l-1.5 6.5A2 2 0 0 0 6.4 15H10l-.5 3.1A2.5 2.5 0 0 0 12 21l5-7V4.5Z" />
  </Svg>
);

export const MinusCircleIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 12h7" />
  </Svg>
);

export const BroomIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m14.5 3 1.8 1.8-7.4 7.4-1.8-1.8L14.5 3Z" />
    <path d="M8.6 11.2 4 12.5 2.5 17l4.5 4.5L11.5 20l1.3-4.6-4.2-4.2Z" />
    <path d="m4.6 15.5 3.9 3.9M7 13.5l4 4" />
  </Svg>
);

export const ActivityIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12h4l2.5 6L14 6l2.5 6H21" />
  </Svg>
);

export const ClipboardIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1Z" />
    <path d="M8 6H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2" />
    <path d="M9 12h6M9 16h4" />
  </Svg>
);

export const LayersIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 3 8l9 5 9-5-9-5Z" />
    <path d="M3 13l9 5 9-5M3 16.5l9 5 9-5" />
  </Svg>
);

export const MinusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
);

export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const LogOutIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 3.5H6.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2H15" />
    <path d="M10 12h10m0 0-3.5-3.5M20 12l-3.5 3.5" />
  </Svg>
);

export const SunIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Svg>
);

export const MoonIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4 7 7 0 1 0 20 14.5Z" />
  </Svg>
);

export const PackageIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M21 8.5 12 3.5 3 8.5v7L12 20.5l9-5v-7Z" />
    <path d="M3 8.5 12 13.5l9-5M12 13.5V20.5" />
  </Svg>
);

/** Showroom activity: paint and coatings. Matches the approved outlined icon family. */
export const PaintRollerIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="13" height="5" rx="1" />
    <path d="M16 7h3a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-6v3" />
    <path d="M13 16v5" />
  </Svg>
);

export const FileTextIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z" />
    <path d="M14 3.5V8.5h5M8.5 13h7M8.5 16.5h7M8.5 9.5h2" />
  </Svg>
);

export const ReceiptIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 3.5h14v17l-2.5-1.5L14 20.5l-2-1.5-2 1.5-2.5-1.5L5 20.5Z" />
    <path d="M9 8.5h6M9 12h6" />
  </Svg>
);

export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </Svg>
);

export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);

export const XIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);

/** The Aperture mark — a chamfered opening with a warm Lumen core. */
export function ApertureMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" className="stroke-fg/25" strokeWidth={1.5} />
      <path
        d="M12 6.2 17.8 12 12 17.8 6.2 12Z"
        className="stroke-fg/40"
        strokeWidth={1.4}
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="12" cy="12" r="2.6" fill="var(--accent-solid)" />
      <circle cx="12" cy="12" r="2.6" fill="var(--accent-solid)" opacity="0.35" style={{ filter: "blur(3px)" }} />
    </svg>
  );
}

export const BuildingIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16" />
    <path d="M15 9h4a1 1 0 0 1 1 1v11" />
    <path d="M3 21h18" />
    <path d="M8 8h3M8 12h3M8 16h3" />
  </Svg>
);

/** An industrial plant — manufacturing and factory-originated content. */
export const FactoryIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 21V10l6 3V9l6 4V6h4v15" />
    <path d="M2 21h20M7 17h2M12 17h2M17 17h2" />
    <path d="M15 6h4M16 3h2v3" />
  </Svg>
);

export const ShieldIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 5 6v5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6l-7-3Z" />
    <path d="m9.5 12 1.8 1.8L15 10" />
  </Svg>
);

export const HandshakeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 12.5 6 9l3 1.5M21.5 12.5 18 9l-3 1.5" />
    <path d="m9 10.5 3.2 3a1.4 1.4 0 0 0 2-2L11 8.4a3 3 0 0 0-2.1-.9H7.2L4 10.6" />
    <path d="m15 10.5-1.6 1.6a1.4 1.4 0 0 0 2 2L17.5 12" />
    <path d="M6 9v6.5l2.5 2.3a1.3 1.3 0 0 0 1.8-1.9" />
    <path d="M18 9v6.5l-2.5 2.3a1.3 1.3 0 0 1-1.8-1.9" />
  </Svg>
);

export const GaugeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 13 15 9.5" />
    <path d="M4 17a8 8 0 1 1 16 0" />
    <circle cx="12" cy="17" r="1" />
  </Svg>
);

export const BadgeCheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m9 12 2 2 4-4" />
    <path d="M12 3.5 14 5l2.5-.4 1 2.4 2.2 1.3-.6 2.5.6 2.5-2.2 1.3-1 2.4L14 19l-2 1.5L10 19l-2.5.4-1-2.4-2.2-1.3.6-2.5-.6-2.5 2.2-1.3 1-2.4L10 5l2-1.5Z" />
  </Svg>
);

/** Compact filled verification seal used beside verified customer names. */
export const BadgeCheckFilledIcon = (p: IconProps) => (
  <Svg {...p} fill="currentColor">
    <path d="M12 2.8 14.2 4.4l2.7-.3 1 2.5 2.3 1.5-.7 2.6.7 2.6-2.3 1.5-1 2.5-2.7-.3L12 18.6 9.8 17l-2.7.3-1-2.5-2.3-1.5.7-2.6-.7-2.6 2.3-1.5 1-2.5 2.7.3L12 2.8Z" stroke="none" />
    <path d="m8.7 10.8 2.1 2.1 4.5-4.5" className="stroke-surface" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const ScrollIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V5" />
    <path d="M9 7h6M9 11h6M9 15h3" />
  </Svg>
);

export const ChevronDownIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);

export const ChevronUpIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6 15 6-6 6 6" />
  </Svg>
);

export const PencilIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </Svg>
);

export const EyeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

export const EyeOffIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 3l18 18" />
    <path d="M10.6 5.2A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a15.8 15.8 0 0 1-3.4 4.3M6.6 6.6C4 8.3 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 3.4-.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </Svg>
);

export const UserIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </Svg>
);

// --- Sprint 14: showroom buyer surfaces -------------------------------------

/** a cart with a tick in it: the mark for an item that is already in the cart */
export const CartCheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3.5h2.2l2.2 11h10.4l2-8H6" />
    <circle cx="9" cy="19.5" r="1.2" />
    <circle cx="16.5" cy="19.5" r="1.2" />
    <path d="m9.6 9.8 2 2 3.6-3.8" />
  </Svg>
);

export const ShoppingBagIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 2 4 6v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6l-2-4H6Z" />
    <path d="M4 6h16" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </Svg>
);

export const InboxIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M22 12h-6l-2 3h-4l-2-3H2" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
  </Svg>
);

export const BookmarkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" />
  </Svg>
);

/**
 * The PRIMARY-trade mark. Filled rather than outlined, because it appears beside
 * an outlined trade chip and has to read as "this one" at a glance rather than as
 * one more item in the row.
 */
export const StarIcon = (p: IconProps) => (
  <Svg {...p}>
    <path
      d="m12 3.6 2.6 5.27 5.82.85-4.21 4.1.99 5.79L12 16.88l-5.2 2.73.99-5.79-4.21-4.1 5.82-.85z"
      fill="currentColor"
      stroke="none"
    />
  </Svg>
);

export const StarOutlineIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m12 3.6 2.6 5.27 5.82.85-4.21 4.1.99 5.79L12 16.88l-5.2 2.73.99-5.79-4.21-4.1 5.82-.85z" />
  </Svg>
);

export const CrownIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3.5 8.5 4 3 4.5-6 4.5 6 4-3-1.5 9H5z" />
    <path d="M5 20h14" />
    <circle cx="3.5" cy="7" r="1" />
    <circle cx="12" cy="4" r="1" />
    <circle cx="20.5" cy="7" r="1" />
  </Svg>
);

export const LightbulbIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 18h6M10 21h4" />
    <path d="M8.4 14.5A6 6 0 1 1 15.6 14.5c-.9.7-1.6 1.4-1.6 2.5h-4c0-1.1-.7-1.8-1.6-2.5Z" />
    <path d="M12 1V0M4.2 4.2l-1.4-1.4M19.8 4.2l1.4-1.4M2 11H0M24 11h-2" />
  </Svg>
);

export const SparklesIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.5 13.6 8l4.4 1.6-4.4 1.6L12 15.7l-1.6-4.5L6 9.6 10.4 8 12 3.5Z" />
    <path d="m18.5 15 .7 2 .3.3 2 .7-2 .7-.3.3-.7 2-.7-2-.3-.3-2-.7 2-.7.3-.3.7-2Z" />
  </Svg>
);

export const BookmarkFilledIcon = (p: IconProps) => (
  <Svg {...p} fill="currentColor">
    <path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" />
  </Svg>
);

export const TruckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14 18V6a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h2" />
    <path d="M14 9h4l3 3v5a1 1 0 0 1-1 1h-1" />
    <path d="M8.5 18a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM18.5 18a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" />
  </Svg>
);

export const WrenchIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14.7 6.3a4 4 0 0 0 5 5l-9 9a2.8 2.8 0 0 1-4-4l9-9a4 4 0 0 0-1 -1Z" />
    <path d="M14.7 6.3 18 3l3 3-3.3 3.3" />
  </Svg>
);

/**
 * Jobs — an opening an organization posts for an individual professional.
 *
 * A briefcase rather than the wrench that marks the Technicians DIRECTORY: on a
 * collapsed rail the glyph IS the label, and two wrenches would make "the people
 * we could hire" and "the work we are hiring for" the same word.
 */
export const BriefcaseIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="7" width="19" height="13" rx="2" />
    <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
    <path d="M2.5 12.5h19" />
  </Svg>
);

export const LandmarkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 21h18" />
    <path d="M4 10h16" />
    <path d="m12 3 8 4H4l8-4Z" />
    <path d="M7 10v8M12 10v8M17 10v8" />
  </Svg>
);

/**
 * A shop front with an awning — the customer/showroom network, i.e. the
 * businesses a supply-side organization sells INTO. Deliberately distinct from
 * `TruckIcon` (the distributors it buys from) and `BuildingIcon` (institutions):
 * on a collapsed rail the glyph is the only label there is, so the three
 * directories must not read as the same mark.
 */
export const StorefrontIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9V20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9" />
    <path d="M3 9h18l-1.4-4.3A1 1 0 0 0 18.65 4H5.35a1 1 0 0 0-.95.7L3 9Z" />
    <path d="M9.5 21v-5.5h5V21" />
  </Svg>
);

/** Demand coming toward you — the incoming-RFQ / opportunity module. */
export const DemandIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 12h9" />
  </Svg>
);

export const BarChartIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 21h18" />
    <path d="M7 21v-8M12 21V5M17 21v-5" />
  </Svg>
);

export const SettingsIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-3-1.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.3-3l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 3 1.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1Z" />
  </Svg>
);

export const FilterIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" />
  </Svg>
);

export const ListIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 6h13M8 12h13M8 18h13" />
    <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
  </Svg>
);

export const GridIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </Svg>
);

export const TrashIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2M19 6l-1 15H6L5 6" />
    <path d="M10 11v5M14 11v5" />
  </Svg>
);

export const MapPinIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z" />
    <path d="M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
  </Svg>
);

export const TrendingUpIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3 17 6-6 4 4 8-8" />
    <path d="M15 7h6v6" />
  </Svg>
);

export const MenuIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </Svg>
);

export const ArrowUpRightIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 17 17 7" />
    <path d="M8 7h9v9" />
  </Svg>
);

export const DownloadIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v12" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M4 19.5h16" />
  </Svg>
);

export const UploadIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 21V9" />
    <path d="m7.5 13.5 4.5-4.5 4.5 4.5" />
    <path d="M4 4.5h16" />
  </Svg>
);

export const SendIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </Svg>
);

// --- Sprint 14 refinement: workspace chrome + horizontal rails ---------------

/**
 * The sidebar-display control. Deliberately direction-NEUTRAL: it is a panel
 * with a rail, not an arrow, so it reads the same in Arabic and English and
 * never implies "this collapses to the left".
 */
export const PanelIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9.5 4v16" />
  </Svg>
);

/**
 * Rail arrows. Callers pick the glyph from the ACTIVE DIRECTION rather than
 * hard-coding "previous = left": in Arabic, previous points right. Choosing the
 * component at the call site keeps the SVG honest instead of relying on a CSS
 * transform that mirrors the whole icon.
 */
export const ChevronLeftIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m15 5-7 7 7 7" />
  </Svg>
);

export const ChevronRightIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m9 5 7 7-7 7" />
  </Svg>
);

/** The ⌘/command glyph — the palette's leading mark, matching the reference. */
export const CommandIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 6a3 3 0 1 1 3 3h-3V6Z" />
    <path d="M9 6a3 3 0 1 0-3 3h3V6Z" />
    <path d="M15 18a3 3 0 1 0 3-3h-3v3Z" />
    <path d="M9 18a3 3 0 1 1-3-3h3v3Z" />
    <path d="M9 9h6v6H9z" />
  </Svg>
);

/** A display — the "System" appearance option in the profile menu. */
export const MonitorIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
    <path d="M8.5 21h7M12 16.5V21" />
  </Svg>
);

/** A bell — notifications. Only rendered where a real surface exists. */
export const BellIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18 8.5a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16s-2-1.5-2-6.5" />
    <path d="M13.7 19a2 2 0 0 1-3.4 0" />
  </Svg>
);

/** A speech bubble — the header's Chat entry. */
export const MessageIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 15a2 2 0 0 1-2 2H8l-4 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2Z" />
  </Svg>
);

/** A question mark in a circle — the header's Help entry. */
export const MegaphoneIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3 11 18-5.5v13L3 14z" />
    <path d="M3 11H2.5A1.5 1.5 0 0 0 1 12.5v0A1.5 1.5 0 0 0 2.5 14H3" />
    <path d="M7 12.6V19a1 1 0 0 0 1 1h1.5a1 1 0 0 0 1-1v-5.4" />
  </Svg>
);

export const HelpIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.4a2.5 2.5 0 0 1 4.9.6c0 1.7-2.5 2.2-2.5 4" />
    <path d="M12 17.6h.01" />
  </Svg>
);

/** A globe — the language row in the profile menu. */
export const GlobeIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
  </Svg>
);

/** A corner arrow — the "press Enter to open" affordance on a search result. */
export const EnterKeyIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 5v6a3 3 0 0 1-3 3H5" />
    <path d="m9 10-4 4 4 4" />
  </Svg>
);

export const MailIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </Svg>
);

export const PhoneIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
    <path d="M11 18.5h2" />
  </Svg>
);

export const CopyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M15 6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
  </Svg>
);

/**
 * A money VALUE, not a wallet.
 *
 * `WalletIcon` was being used beside order totals, quotation values and project
 * values — the commercial figures the product genuinely holds. On its own that
 * glyph says "wallet balance", which is a finance feature this product does not
 * have and is not in Pilot scope, and a purse drawn next to "total order value"
 * invites a manager to look for a balance, a top-up and a payout that do not
 * exist. Banknotes say "an amount of money" without implying an account holding
 * it. See the note on the Pilot's commercial-vs-financial line in
 * docs/product/mvp-scope.md.
 */
export const MoneyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6 10v4M18 10v4" />
  </Svg>
);

/** A bare calendar — the period/date-range scope, where `CalendarCheckIcon`
 *  would wrongly imply something about that date has been confirmed. */
export const CalendarIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
    <path d="M3.5 9.5h17M8 3v3M16 3v3" />
  </Svg>
);

/** Availability without a fixed start date. */
export const InfinityIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18.2 7.7c-2.7 0-4.6 2.2-6.2 4.3-1.6-2.1-3.5-4.3-6.2-4.3A4.2 4.2 0 0 0 1.6 12a4.2 4.2 0 0 0 4.2 4.3c2.7 0 4.6-2.2 6.2-4.3 1.6 2.1 3.5 4.3 6.2 4.3a4.3 4.3 0 0 0 0-8.6Z" />
  </Svg>
);

/** Product video / clip. Drawn as a frame with a play triangle rather than a
 *  camera, because the subject is the RECORDING, not the device. */
export const VideoIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="5.5" width="14" height="13" rx="2.5" />
    <path d="M16.5 10.5 21.5 7.5v9l-5-3z" />
    <path d="M7.5 9.8v4.4l3.8-2.2z" />
  </Svg>
);

/** A standalone play control — a circle with a centred triangle, for a card's
 *  own play affordance (as opposed to `VideoIcon`, which names the MEDIUM). */
export const PlayIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9.25" />
    <path d="M10.2 8.6v6.8l5.6-3.4z" fill="currentColor" stroke="none" />
  </Svg>
);

/** Three dots, for an overflow menu's own trigger — filled, not stroked: at
 *  the sizes this renders, a 1.75px stroke on a ~2px dot draws a ring with no
 *  visible centre. */
export const MoreHorizontalIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </Svg>
);

export const TagIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7a1.5 1.5 0 0 1 1.06.44l7.3 7.3a1.5 1.5 0 0 1 0 2.12l-7.7 7.7a1.5 1.5 0 0 1-2.12 0l-7.3-7.3A1.5 1.5 0 0 1 3 12.2Z" />
    <circle cx="8" cy="8" r="1.4" />
  </Svg>
);


export const PauseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 5v14M16 5v14" />
  </Svg>
);

export const RefreshIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 11a8 8 0 0 0-14.3-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.5l1.7-2M20 20v-4.5h-4.5" />
  </Svg>
);

/** A recognizable speech-bubble-with-handset mark for a WhatsApp hand-off
 *  link (`lib/contact/whatsapp.ts`'s `wa.me` deep link) — deliberately drawn
 *  distinct from `MessageIcon` (a generic bubble) so an Admin can tell at a
 *  glance which contact channel a row action opens. */
export const WhatsAppIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20.5 5.2 16A8 8 0 1 1 8.4 19.3z" />
    <path d="M9 9.6c0-.6.5-1.1 1-1.1h.5c.4 0 .7.2.8.6l.5 1.4c.1.3 0 .6-.2.8l-.6.6a5.6 5.6 0 0 0 2.6 2.6l.6-.6c.2-.2.5-.3.8-.2l1.4.5c.4.1.6.4.6.8v.5c0 .5-.5 1-1.1 1-3.3 0-6.9-3.6-6.9-6.9Z" />
  </Svg>
);

export const UndoIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Svg>
);

export const RedoIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Svg>
);

export const GripIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01" strokeWidth={3} />
  </Svg>
);

export const TabletIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M12 17.5h.01" />
  </Svg>
);

export const SmartphoneIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="7" y="2.5" width="10" height="19" rx="2" />
    <path d="M12 18h.01" />
  </Svg>
);
