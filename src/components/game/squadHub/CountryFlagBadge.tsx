interface CountryFlagBadgeProps {
  code: string;
  label: string;
  className?: string;
}

export function CountryFlagBadge({
  code,
  label,
  className = 'h-3.5 w-5 shrink-0 overflow-hidden rounded-[2px] ring-1 ring-white/15',
}: CountryFlagBadgeProps) {
  const c = code.toUpperCase();
  switch (c) {
    case 'BRA':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="16" fill="#009C3B" />
          <polygon points="12,2 22,8 12,14 2,8" fill="#FFDF00" />
          <circle cx="12" cy="8" r="3.4" fill="#002776" />
          <path d="M9 7.6 Q12 6.8 15 8.5" stroke="#FFFFFF" strokeWidth="0.7" fill="none" />
        </svg>
      );
    case 'ARG':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="5.33" fill="#74ACDF" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#74ACDF" />
          <circle cx="12" cy="8" r="1.7" fill="#F6B40E" />
        </svg>
      );
    case 'URU':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="2" width="24" height="1.8" fill="#0038A8" />
          <rect y="5.6" width="24" height="1.8" fill="#0038A8" />
          <rect y="9.2" width="24" height="1.8" fill="#0038A8" />
          <rect y="12.8" width="24" height="1.8" fill="#0038A8" />
          <rect width="9" height="8.5" fill="#FFFFFF" />
          <circle cx="4.5" cy="4.3" r="2.1" fill="#FCD116" />
        </svg>
      );
    case 'COL':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="8" fill="#FCD116" />
          <rect y="8" width="24" height="4" fill="#003893" />
          <rect y="12" width="24" height="4" fill="#CE1126" />
        </svg>
      );
    case 'ECU':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="8" fill="#FFD100" />
          <rect y="8" width="24" height="4" fill="#0033A0" />
          <rect y="12" width="24" height="4" fill="#EF3340" />
          <circle cx="12" cy="8.2" r="2" fill="#C99A2E" />
          <circle cx="12" cy="8.2" r="1" fill="#70A7D8" />
        </svg>
      );
    case 'PAR':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="5.33" fill="#D52B1E" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#0038A8" />
          <circle cx="12" cy="8" r="1.5" fill="#E8B923" />
        </svg>
      );
    case 'CHI':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="8" fill="#FFFFFF" />
          <rect y="8" width="24" height="8" fill="#D52B1E" />
          <rect width="8.5" height="8" fill="#0039A6" />
          <circle cx="4.25" cy="4" r="1.6" fill="#FFFFFF" />
        </svg>
      );
    case 'PER':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="8" height="16" fill="#D91023" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#D91023" />
        </svg>
      );
    case 'VEN':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="5.33" fill="#FCE300" />
          <rect y="5.33" width="24" height="5.34" fill="#00247D" />
          <rect y="10.67" width="24" height="5.33" fill="#CF142B" />
          <path d="M8.5 8.6 Q12 6.6 15.5 8.6" stroke="#FFFFFF" strokeWidth="0.9" strokeDasharray="1 1.2" fill="none" />
        </svg>
      );
    case 'BOL':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="5.33" fill="#D52B1E" />
          <rect y="5.33" width="24" height="5.34" fill="#F9E300" />
          <rect y="10.67" width="24" height="5.33" fill="#007934" />
        </svg>
      );
    case 'POR':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="9.5" height="16" fill="#006600" />
          <rect x="9.5" width="14.5" height="16" fill="#FF0000" />
          <circle cx="9.5" cy="8" r="2.7" fill="#FFCC00" />
          <rect x="8.3" y="6.6" width="2.4" height="2.8" rx="0.5" fill="#FFFFFF" />
        </svg>
      );
    case 'ESP':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="4" fill="#AA151B" />
          <rect y="4" width="24" height="8" fill="#F1BF00" />
          <rect y="12" width="24" height="4" fill="#AA151B" />
          <rect x="5" y="6" width="3" height="4" rx="0.5" fill="#AA151B" />
        </svg>
      );
    case 'FRA':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="8" height="16" fill="#002395" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#ED2939" />
        </svg>
      );
    case 'ITA':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#CE2B37" />
        </svg>
      );
    case 'GER':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="5.33" fill="#111111" />
          <rect y="5.33" width="24" height="5.34" fill="#DD0000" />
          <rect y="10.67" width="24" height="5.33" fill="#FFCE00" />
        </svg>
      );
    case 'ENG':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect x="10.2" width="3.6" height="16" fill="#CE1124" />
          <rect y="6.2" width="24" height="3.6" fill="#CE1124" />
        </svg>
      );
    case 'NED':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="5.33" fill="#AE1C28" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#21468B" />
        </svg>
      );
    case 'MEX':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="8" height="16" fill="#006847" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#CE1126" />
          <circle cx="12" cy="8" r="1.4" fill="#8B5A2B" />
        </svg>
      );
    case 'JPN':
      return (
        <svg viewBox="0 0 24 16" className={className} role="img" aria-label={label}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.2" fill="#BC002D" />
        </svg>
      );
    default:
      return (
        <span
          role="img"
          aria-label={label}
          title={label}
          className="inline-flex h-4 min-w-[24px] shrink-0 items-center justify-center rounded-[2px] border border-white/15 bg-[#191C1A] px-1 text-[9px] font-bold uppercase tracking-wider text-white/80"
        >
          {c.slice(0, 3)}
        </span>
      );
  }
}
