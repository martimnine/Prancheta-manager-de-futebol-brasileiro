import { useId } from 'react';
import type { BadgePattern, BadgeShape, ClubColors, ClubTier } from '../../game/types';

interface ClubCrestProps {
  shortName: string;
  colors: ClubColors;
  pattern?: BadgePattern;
  shape?: BadgeShape;
  tier?: ClubTier;
  reputation?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  clubName?: string;
}

const SIZE_PX: Record<NonNullable<ClubCrestProps['size']>, number> = {
  xs: 22,
  sm: 28,
  md: 40,
  lg: 54,
  xl: 72,
};

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#101828' : '#FFFFFF';
}

export function ClubCrest({
  shortName,
  colors,
  pattern = 'vertical',
  shape = 'cut_corner',
  tier = 'medio',
  reputation,
  size = 'md',
  clubName,
}: ClubCrestProps) {
  const px = SIZE_PX[size];
  const clipId = useId();
  const code = shortName.slice(0, 3).toUpperCase();
  const showCode = px >= 24;
  const strokeWidth = px < 32 ? 1.5 : 2.2;
  const primary = colors?.primary ?? '#4C5C54';
  const secondary = colors?.secondary ?? '#FFFFFF';
  const plaqueBg = '#101828';
  const repMarks =
    px >= 64 && reputation
      ? reputation >= 82
        ? 3
        : reputation >= 75
          ? 2
          : 1
      : 0;

  const shapePath =
    shape === 'circle'
      ? 'M 24 2 A 22 22 0 1 1 23.99 2 Z'
      : shape === 'hexagon'
        ? 'M 24 2 L 43 13 L 43 35 L 24 46 L 5 35 L 5 13 Z'
        : 'M 4 4 H 34 L 44 14 V 44 H 4 Z';

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 48 48"
      role={clubName ? 'img' : undefined}
      aria-label={clubName ? `Escudo ${clubName}` : undefined}
      aria-hidden={!clubName}
      className="shrink-0 select-none"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={shapePath} />
        </clipPath>
      </defs>

      {/* Base Locker-Tag shape + procedural pattern */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="48" height="48" fill={primary} />
        {pattern === 'vertical' && (
          <>
            <rect x="15" y="0" width="18" height="48" fill={secondary} />
          </>
        )}
        {pattern === 'diagonal' && (
          <polygon points="-8,40 40,-8 56,8 8,56" fill={secondary} />
        )}
        {pattern === 'halves' && <rect x="24" y="0" width="24" height="48" fill={secondary} />}
        {pattern === 'hoop' && <rect x="0" y="16" width="48" height="16" fill={secondary} />}
        {pattern === 'bottom_stripe' && (
          <rect x="0" y="33" width="48" height="15" fill={secondary} />
        )}
      </g>

      {/* Tier ring border */}
      <path
        d={shapePath}
        fill="none"
        stroke={colors?.accent ?? getContrastText(primary)}
        strokeWidth={strokeWidth}
      />
      {tier === 'grande' && px >= 28 && (
        <path
          d={shapePath}
          fill="none"
          stroke={secondary}
          strokeOpacity="0.45"
          strokeWidth={1}
          transform="translate(3 3) scale(0.875)"
        />
      )}

      {/* High-contrast central monogram plaque (>= 4.5:1) */}
      {showCode && (
        <g>
          <rect x="7" y="17" width="34" height="14" rx="2" fill={plaqueBg} fillOpacity="0.92" />
          <text
            x="24"
            y="27"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="Barlow Condensed, Plus Jakarta Sans, sans-serif"
            letterSpacing="0.06em"
          >
            {code}
          </text>
        </g>
      )}

      {/* Subtle base reputation ticks on large badges (no stars) */}
      {repMarks > 0 && (
        <g fill="#C8F031">
          {Array.from({ length: repMarks }).map((_, idx) => (
            <rect
              key={idx}
              x={24 - (repMarks * 6 - 2) / 2 + idx * 6}
              y="39"
              width="4"
              height="2.5"
              rx="1"
            />
          ))}
        </g>
      )}
    </svg>
  );
}
