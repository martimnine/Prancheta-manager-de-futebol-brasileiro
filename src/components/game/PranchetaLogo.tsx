interface PranchetaLogoProps {
  variant?: 'horizontal' | 'compact';
  size?: number;
  tone?: 'dark' | 'light';
}

export function PranchetaLogo({
  variant = 'horizontal',
  size = 44,
  tone = 'dark',
}: PranchetaLogoProps) {
  const symbol = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role={variant === 'compact' ? 'img' : undefined}
      aria-label={variant === 'compact' ? 'Prancheta' : undefined}
      aria-hidden={variant === 'horizontal'}
      className="shrink-0"
    >
      <path
        fill={tone === 'dark' ? '#0F3D33' : '#0F3D33'}
        stroke={tone === 'dark' ? '#8FD3BE' : 'none'}
        strokeWidth={tone === 'dark' ? 1.5 : 0}
        d="M6 4h26l10 10v30H6z"
      />
      <g fill="#FFFFFF">
        <circle cx="24" cy="34" r="3.5" />
        <circle cx="33" cy="34" r="3.5" />
      </g>
      <path
        fill="none"
        stroke="#C8F031"
        strokeWidth="4"
        strokeLinejoin="round"
        d="M15 34V24l16-9"
      />
      <path fill="#C8F031" d="M27 10l11 1-6 9z" />
      <circle cx="15" cy="34" r="3.5" fill="#C8F031" />
    </svg>
  );

  if (variant === 'compact') return symbol;

  return (
    <span className="inline-flex items-center gap-3">
      {symbol}
      <span
        className="font-display font-bold tracking-wide uppercase leading-none"
        style={{
          fontSize: Math.round(size * 0.72),
          color: tone === 'dark' ? 'var(--color-text-primary)' : '#14221D',
        }}
      >
        PRANCHETA
      </span>
    </span>
  );
}
