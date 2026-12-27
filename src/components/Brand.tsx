import { useId } from 'react';
import type { ShapeFamily } from '../types';

export function FrostformMark({ size = 34, festive = false }: { size?: number; festive?: boolean }) {
  const id = useId().replace(/:/g, '');
  const grad = `ff-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true" className="frostform-mark">
      <defs>
        <linearGradient id={grad} x1="9" y1="7" x2="35" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d4ff72" />
          <stop offset="1" stopColor="#58efcd" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="41" height="41" rx="13" fill="#101411" />
      <rect x="1.5" y="1.5" width="41" height="41" rx="13" stroke="rgba(255,255,255,.14)" />
      <path
        d="M22 6.6l13.4 7.7v15.4L22 37.4 8.6 29.7V14.3L22 6.6z"
        fill={`url(#${grad})`}
        fillOpacity="0.14"
        stroke={`url(#${grad})`}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <g stroke={`url(#${grad})`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 9.8v24.4" />
        <path d="M11.4 15.9l21.2 12.2" />
        <path d="M32.6 15.9L11.4 28.1" />
        <path d="M22 14.7l-3.3-2.4M22 14.7l3.3-2.4M22 29.3l-3.3 2.4M22 29.3l3.3 2.4" />
        <path d="M28.5 25.9l.5 4.3M28.5 25.9l4-1.5M15.5 25.9l-.5 4.3M15.5 25.9l-4-1.5" />
        <path d="M28.5 18.1l.5-4.3M28.5 18.1l4 1.5M15.5 18.1l-.5-4.3M15.5 18.1l-4 1.5" />
      </g>
      <circle cx="22" cy="22" r="2.7" fill={`url(#${grad})`} />
      {festive && <circle cx="34.6" cy="9.8" r="3.7" fill="#ff93b4" stroke="#101411" strokeWidth="1.2" />}
    </svg>
  );
}

export function FrostformLogo({
  variant = 'dark',
  festive = false,
  compact = false,
}: {
  variant?: 'dark' | 'light';
  festive?: boolean;
  compact?: boolean;
}) {
  return (
    <span className={`frostform-logo frostform-logo--${variant}${compact ? ' frostform-logo--compact' : ''}`}>
      <FrostformMark size={compact ? 30 : 34} festive={festive} />
      {!compact && <span className="frostform-logo__word">Frostform</span>}
    </span>
  );
}

const FAMILY_GLYPH_PATHS: Record<ShapeFamily, React.ReactNode> = {
  dragon: (
    <>
      <path d="M5 16c2-6 7-10 12-10 1 3-1 5-3 6l5 5-6 1 1 5-5-2-5 6" />
      <path d="M17 6l4-3-1 4M9 10l-4-1 3 3" />
      <circle cx="13.5" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  robot: (
    <>
      <rect x="5" y="8" width="14" height="11" rx="3" />
      <path d="M12 8V4M12 4h3M9 24v-5M15 24v-5" />
      <circle cx="9" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.5 16.5h5" />
    </>
  ),
  rocket: (
    <>
      <path d="M12 3c4 2 6 6 6 11l3 4-5-1-1 5-3-3-3 3-1-5-5 1 3-4c0-5 2-9 6-11z" />
      <circle cx="12" cy="11" r="1.8" />
      <path d="M10 22l2 3 2-3" />
    </>
  ),
  blade: (
    <>
      <path d="M19 4l1 5-9.5 9.5-2.5-2.5L17.5 6.5 19 4z" />
      <path d="M6.5 14.5l3 3M8 16l-4 4 2 2 4-4" />
    </>
  ),
  mushroom: (
    <>
      <path d="M4 13c0-5 3.5-8 8-8s8 3 8 8H4z" />
      <path d="M9.5 13v6c0 1.5 1 2.5 2.5 2.5s2.5-1 2.5-2.5v-6" />
      <circle cx="8" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="14" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  golem: (
    <>
      <path d="M5 20l3-11 4 3 3-6 3 6 4-3 2 11-6 1-3 3-4-2-6-2z" />
      <path d="M9 14h2M14 14h2" />
    </>
  ),
  relic: (
    <>
      <path d="M12 3l6 7-6 12-6-12 6-7z" />
      <path d="M6 10h12M12 3v19" />
      <ellipse cx="12" cy="11" rx="10" ry="4.5" transform="rotate(-18 12 11)" />
    </>
  ),
  character: (
    <>
      <path d="M12 3l4 8H8l4-8zM5 12h14l-2 3H7l-2-3z" />
      <circle cx="12" cy="17" r="3.5" />
      <path d="M6 25c.6-3 2.7-4.7 6-4.7s5.4 1.7 6 4.7" />
    </>
  ),
  vehicle: (
    <>
      <path d="M3 16l2-5 5-1 2-3h7l3 5 3 1v4h-3" />
      <path d="M3 16v2h3M9 18h9M21 18h2" />
      <circle cx="7" cy="18" r="2.4" />
      <circle cx="19.5" cy="18" r="2.4" />
      <path d="M10 10h5" />
    </>
  ),
  tower: (
    <>
      <path d="M7 21V9h3v2h4V9h3v12" />
      <path d="M5 21h17M3 13l18-1-9-9-9 9z" />
      <path d="M12 21v-5a1.5 1.5 0 013 0v5" />
      <path d="M21 5v7l4-1.5-4-1.5" />
    </>
  ),
  potion: (
    <>
      <path d="M9 4h6M10 4v5l-5 8a4.5 4.5 0 004 6.5h6a4.5 4.5 0 004-6.5l-5-8V4" />
      <path d="M7.5 15h9" />
      <circle cx="11" cy="18" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="20" r="0.7" fill="currentColor" stroke="none" />
    </>
  ),
  critter: (
    <>
      <path d="M5 19L4 6l6 5a8 8 0 014-.8 8 8 0 014 .8l6-5-1 13c0 3.5-4 6-9 6s-9-2.5-9-6z" />
      <circle cx="9" cy="15.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15.5" r="1" fill="currentColor" stroke="none" />
      <path d="M11 18.5h2l-1 1.5-1-1.5zM7.5 18l-3 .8M16.5 18l3 .8" />
    </>
  ),
  ship: (
    <>
      <path d="M3 17c2 1.4 4 1.4 6 0 2 1.4 4 1.4 6 0 2 1.4 4 1.4 6 0l-2 4H5l-2-4z" />
      <path d="M6 17l1.5-6h9L18 17M12 11V3M12 5l5 4h-5M12 6.5L8 9.5h4" />
    </>
  ),
  tree: (
    <>
      <path d="M12 3l5 6h-3l4 5h-4l3 4H7l3-4H6l4-5H7l5-6z" />
      <path d="M12 18v5M9.5 23h5" />
    </>
  ),
  relief: (
    <>
      <rect x="3.5" y="4.5" width="17" height="16" rx="3" />
      <path d="M5.5 16.5l4-4.5 3.2 3.4 2.3-2.4 3.5 3.5" />
      <circle cx="15.8" cy="8.8" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  food: (
    <>
      <path d="M5 13c0-4 3-7 7-7s7 3 7 7H5z" />
      <path d="M6 13v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
      <path d="M8 13c0 1.7 1.8 3 4 3s4-1.3 4-3" />
      <path d="M12 6V3" />
    </>
  ),
  plant: (
    <>
      <path d="M12 21V11" />
      <path d="M12 12c-4 0-6-2-6-5 3 0 6 1 6 5zM12 12c4 0 6-2 6-5-3 0-6 1-6 5z" />
      <circle cx="12" cy="6.5" r="3" />
      <path d="M8 21h8l-1-4H9l-1 4z" />
    </>
  ),
  aquatic: (
    <>
      <path d="M3 13c2-4 5-6 8-6 3 0 5 2 7 6-2 4-4 6-7 6-3 0-6-2-8-6z" />
      <path d="M18 13l4-4v8l-4-4z" />
      <path d="M9 8v10" />
      <circle cx="7.5" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  object: (
    <>
      <path d="M7 4h10l4 9H3l4-9z" />
      <path d="M12 13v7M8 21h8" />
      <path d="M9 8h6" />
    </>
  ),
  train: (
    <>
      <rect x="4" y="6" width="11" height="9" rx="2" />
      <path d="M15 9h3l3 4v2h-6" />
      <path d="M3 17h18M8 9h3v3H8z" />
      <circle cx="8" cy="19.5" r="1.6" />
      <circle cx="16.5" cy="19.5" r="1.6" />
    </>
  ),
  plane: (
    <>
      <path d="M12 3c1.5 2 2 5 2 8l7 4v2l-7-2-2 5 2 2-1 1-2-2-2 2-1-1 2-2-2-5-7 2v-2l7-4c0-3 .5-6 2-8z" />
    </>
  ),
};

export function FamilyGlyph({
  family,
  size = 24,
  className = '',
}: {
  family: ShapeFamily;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {FAMILY_GLYPH_PATHS[family]}
    </svg>
  );
}

