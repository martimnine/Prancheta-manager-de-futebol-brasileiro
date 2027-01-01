import type { FormTrend, MoraleLevelPt, SentimentLevel } from './squadHubAdapter';

export function FormIndicator({
  trend,
  isSelected = false,
}: {
  trend: FormTrend;
  isSelected?: boolean;
}) {
  if (trend === 'up') {
    return (
      <span
        className={`inline-flex items-center justify-center ${
          isSelected ? 'text-[#15803d]' : 'text-[#31d158]'
        }`}
        title="Forma em alta"
      >
        <svg viewBox="0 0 14 14" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
          <path d="M7 2.5L12 8.5H8.5V12H5.5V8.5H2L7 2.5Z" />
        </svg>
      </span>
    );
  }
  if (trend === 'down') {
    return (
      <span
        className={`inline-flex items-center justify-center ${
          isSelected ? 'text-[#b91c1c]' : 'text-[#ef5b5b]'
        }`}
        title="Forma em queda"
      >
        <svg viewBox="0 0 14 14" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
          <path d="M7 11.5L2 5.5H5.5V2H8.5V5.5H12L7 11.5Z" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className={`inline-block h-[2px] w-2.5 rounded-full ${
        isSelected ? 'bg-[#121316]' : 'bg-white/85'
      }`}
      title="Forma estável"
      aria-label="Forma estável"
    />
  );
}

export function MoraleFaceIcon({
  morale,
  size = 'sm',
}: {
  morale: MoraleLevelPt;
  size?: 'sm' | 'md';
}) {
  const dims = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';
  if (morale === 'Feliz') {
    return (
      <svg viewBox="0 0 20 20" className={`${dims} shrink-0`} role="img" aria-label="Moral: Feliz">
        <circle cx="10" cy="10" r="9" fill="#28d157" />
        <circle cx="7" cy="8" r="1.15" fill="#0d1b10" />
        <circle cx="13" cy="8" r="1.15" fill="#0d1b10" />
        <path
          d="M6.3 11.8C7.1 13.7 8.5 14.6 10 14.6C11.5 14.6 12.9 13.7 13.7 11.8"
          stroke="#0d1b10"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }
  if (morale === 'Satisfeito') {
    return (
      <svg viewBox="0 0 20 20" className={`${dims} shrink-0`} role="img" aria-label="Moral: Satisfeito">
        <circle cx="10" cy="10" r="9" fill="#ebb222" />
        <circle cx="7" cy="8" r="1.15" fill="#241b05" />
        <circle cx="13" cy="8" r="1.15" fill="#241b05" />
        <line
          x1="6.8"
          y1="12.6"
          x2="13.2"
          y2="12.6"
          stroke="#241b05"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className={`${dims} shrink-0`} role="img" aria-label="Moral: Preocupado">
      <circle cx="10" cy="10" r="9" fill="#eb5348" />
      <circle cx="7" cy="8" r="1.15" fill="#290b08" />
      <circle cx="13" cy="8" r="1.15" fill="#290b08" />
      <path
        d="M6.6 13.6C7.5 12.1 8.7 11.5 10 11.5C11.3 11.5 12.5 12.1 13.4 13.6"
        stroke="#290b08"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function FitnessBoltIcon() {
  return (
    <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path d="M10.4 1.5L3.8 9.8H8.8L7.4 16.5L14.2 8.2H9.2L10.4 1.5Z" fill="#28d157" />
    </svg>
  );
}

export function SharpnessGemIcon() {
  return (
    <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" aria-hidden="true">
      <polygon points="4.5,2.5 13.5,2.5 16.5,6.8 9,15.5 1.5,6.8" fill="#ebb222" />
      <polygon points="4.5,2.5 9,6.8 1.5,6.8" fill="#f7cf5b" />
      <polygon points="13.5,2.5 16.5,6.8 9,6.8" fill="#d49312" />
    </svg>
  );
}

export function SentimentCircleBadge({
  sentiment,
  label,
}: {
  sentiment: SentimentLevel;
  label?: string;
}) {
  if (sentiment === 'positive') {
    return (
      <span
        className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#24c953]"
        aria-label={label ? `${label}: Positivo` : 'Positivo'}
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3 text-white" fill="currentColor" aria-hidden="true">
          <path d="M5.5 7.3V13H3.2a.7.7 0 0 1-.7-.7V8a.7.7 0 0 1 .7-.7h2.3Zm1.4 5.7h4.2a1.3 1.3 0 0 0 1.26-.98l.85-3.2A1.1 1.1 0 0 0 12.15 7.4H9.6l.35-2.1A1.2 1.2 0 0 0 8.76 4h-.32l-1.54 3.3V13Z" />
        </svg>
      </span>
    );
  }
  if (sentiment === 'negative') {
    return (
      <span
        className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#e34b4b]"
        aria-label={label ? `${label}: Atenção` : 'Atenção'}
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3 rotate-180 text-white" fill="currentColor" aria-hidden="true">
          <path d="M5.5 7.3V13H3.2a.7.7 0 0 1-.7-.7V8a.7.7 0 0 1 .7-.7h2.3Zm1.4 5.7h4.2a1.3 1.3 0 0 0 1.26-.98l.85-3.2A1.1 1.1 0 0 0 12.15 7.4H9.6l.35-2.1A1.2 1.2 0 0 0 8.76 4h-.32l-1.54 3.3V13Z" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#8f98aa]"
      aria-label={label ? `${label}: Neutro` : 'Neutro'}
    >
      <span className="h-[2px] w-2 rounded-full bg-white" />
    </span>
  );
}

export function OvrRingBadge({ averageOvr }: { averageOvr: number }) {
  const ringRadius = 17;
  const circumference = 2 * Math.PI * ringRadius;
  const progress = Math.max(0, Math.min(100, averageOvr));
  const strokeDashoffset = circumference * (1 - progress / 100);

  return (
    <div
      className="relative flex h-10 w-10 shrink-0 items-center justify-center"
      title={`GER Médio do elenco: ${averageOvr}`}
    >
      <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r={ringRadius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="2.8"
        />
        <circle
          cx="20"
          cy="20"
          r={ringRadius}
          fill="none"
          stroke="#28d157"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <span className="absolute text-[13.5px] font-bold tabular-nums text-white">
        {averageOvr}
      </span>
    </div>
  );
}
