import type React from 'react';

export interface PranchetaIconProps {
  className?: string;
  style?: React.CSSProperties;
  filled?: boolean;
  'aria-hidden'?: boolean | 'true' | 'false';
  'aria-label'?: string;
}

const BASE_SVG_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function iconA11yProps(ariaHidden?: boolean | 'true' | 'false', ariaLabel?: string) {
  if (ariaLabel) {
    return {
      role: 'img' as const,
      'aria-label': ariaLabel,
      'aria-hidden': ariaHidden ?? false,
    };
  }
  return {
    'aria-hidden': ariaHidden ?? true,
  };
}

/** Campo / painel tático com linhas de comando */
export function DashboardPitchIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="2.5"
        y="4.5"
        width="19"
        height="15"
        rx="2"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <line x1="12" y1="4.5" x2="12" y2="19.5" />
      <circle cx="12" cy="12" r="2.75" />
      <circle cx="12" cy="12" r="0.85" fill="currentColor" stroke="none" />
      <path d="M2.5 8.5H6V15.5H2.5" />
      <path d="M21.5 8.5H18V15.5H21.5" />
      <line x1="7" y1="2.5" x2="10" y2="2.5" />
      <line x1="14" y1="2.5" x2="17" y2="2.5" />
    </svg>
  );
}

/** Camisa de futebol estilizada com gola V */
export function SquadJerseyIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M8.5 3.5L4.5 5.2L2.5 9.5L5.8 11L7 9V20.5H17V9L18.2 11L21.5 9.5L19.5 5.2L15.5 3.5L12 7.2L8.5 3.5Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M8.5 3.5L12 7.2L15.5 3.5" />
      <line x1="12" y1="7.2" x2="12" y2="20.5" strokeOpacity={0.45} />
      <rect x="13.8" y="10.2" width="1.7" height="2" rx="0.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Prancheta tática com X, O e seta de jogada */
export function TacticsBoardIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="4"
        y="4.5"
        width="16"
        height="17"
        rx="2"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M9 4.5V3C9 2.72 9.22 2.5 9.5 2.5H14.5C14.78 2.5 15 2.72 15 3V4.5" />
      <circle cx="8.25" cy="10" r="1.65" />
      <path d="M7 15.5L9.5 18M9.5 15.5L7 18" />
      <path d="M11.75 16.75C14.5 16.75 15.75 14.2 15.75 9.75" />
      <path d="M13.75 11.5L15.75 9.5L17.75 11.5" />
    </svg>
  );
}

/** Apito esportivo geométrico */
export function MatchWhistleIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M14.5 9H21.25V12.25L16.2 13.75C15.9 16.95 13.2 19.5 9.9 19.5C6.4 19.5 3.6 16.7 3.6 13.2C3.6 9.8 6.4 7 9.9 7H11.5V9H14.5Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <circle cx="9.9" cy="13.25" r="2.1" />
      <path d="M11.5 9H14.5" />
      <line x1="10" y1="4.5" x2="10.8" y2="2.5" />
      <line x1="14.2" y1="5.2" x2="15.8" y2="3.5" />
    </svg>
  );
}

/** Tabela de classificação com destaque G4 */
export function StandingsTableIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect x="3" y="3.5" width="18" height="17" rx="2" />
      <path d="M3 5.5C3 4.4 3.9 3.5 5 3.5H19C20.1 3.5 21 4.4 21 5.5V11.5H3V5.5Z" fill="currentColor" fillOpacity={0.16} stroke="none" />
      <line x1="3" y1="8" x2="21" y2="8" />
      <line x1="3" y1="12.25" x2="21" y2="12.25" />
      <line x1="3" y1="16.25" x2="21" y2="16.25" />
      <line x1="8" y1="3.5" x2="8" y2="20.5" />
      <line x1="5.5" y1="9.75" x2="5.5" y2="10.5" strokeWidth={2.2} />
      <line x1="11" y1="10.1" x2="17.5" y2="10.1" />
      <line x1="11" y1="14.25" x2="16" y2="14.25" />
      <line x1="11" y1="18.25" x2="14.5" y2="18.25" />
    </svg>
  );
}

/** Escudo / brasão de seleção nacional */
export function NationalCrestIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M12 2.5L19.75 5.4V11.8C19.75 16.35 16.5 19.75 12 21.5C7.5 19.75 4.25 16.35 4.25 11.8V5.4L12 2.5Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M12 7.2L16.3 11.5L12 15.8L7.7 11.5L12 7.2Z" />
      <circle cx="12" cy="11.5" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Troféu / coroa de prêmios e estatísticas */
export function AwardsLaurelIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M7.5 3.75H16.5V9.5C16.5 12.1 14.5 14 12 14C9.5 14 7.5 12.1 7.5 9.5V3.75Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M7.5 5.5H4.75C4.75 8.5 5.85 10.25 7.8 10.6" />
      <path d="M16.5 5.5H19.25C19.25 8.5 18.15 10.25 16.2 10.6" />
      <line x1="12" y1="14" x2="12" y2="17.75" />
      <path d="M8.5 20.5H15.5L14.5 17.75H9.5L8.5 20.5Z" fill="currentColor" fillOpacity={0.16} />
      <path d="M12 6.8L12.6 8.1L14 8.3L13 9.25L13.25 10.6L12 9.95L10.75 10.6L11 9.25L10 8.3L11.4 8.1L12 6.8Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Globo com meridianos e estrela de liga */
export function WorldLeagueIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <circle
        cx="11.25"
        cy="12.75"
        r="8.25"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <ellipse cx="11.25" cy="12.75" rx="3.75" ry="8.25" />
      <line x1="3.2" y1="12.75" x2="19.3" y2="12.75" />
      <path d="M5 8.75H15.5" />
      <path d="M5 16.75H17.5" />
      <path
        d="M19.5 2.5L20.25 4.75L22.5 5.5L20.25 6.25L19.5 8.5L18.75 6.25L16.5 5.5L18.75 4.75L19.5 2.5Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** Estádio / sede administrativa do clube */
export function ClubOfficeIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M4.25 20V10.75L12 6.75L19.75 10.75V20H4.25Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <line x1="2.5" y1="20" x2="21.5" y2="20" />
      <path d="M9.5 20V14.75H14.5V20" />
      <line x1="7" y1="13" x2="7" y2="16.25" />
      <line x1="17" y1="13" x2="17" y2="16.25" />
      <path d="M6.5 9V4.25M5 4.25H8" />
      <path d="M17.5 9V4.25M16 4.25H19" />
    </svg>
  );
}

/** Setas duplas de transferência */
export function TransferArrowsIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="7"
        y="8.5"
        width="10"
        height="7"
        rx="1.5"
        fill="currentColor"
        fillOpacity={0.16}
        stroke="none"
      />
      <path d="M4 8.5H19.5" />
      <path d="M15.75 4.75L19.5 8.5L15.75 12.25" />
      <path d="M20 15.5H4.5" />
      <path d="M8.25 11.75L4.5 15.5L8.25 19.25" />
    </svg>
  );
}

/** Microfone de coletiva de imprensa */
export function PressMicIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="8.75"
        y="3"
        width="6.5"
        height="10.25"
        rx="3.25"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <line x1="9" y1="6.75" x2="11.5" y2="6.75" />
      <line x1="9" y1="9.5" x2="11.5" y2="9.5" />
      <path d="M5.75 10.5V11.25C5.75 14.7 8.55 17.5 12 17.5C15.45 17.5 18.25 14.7 18.25 11.25V10.5" />
      <line x1="12" y1="17.5" x2="12" y2="21" />
      <line x1="8.25" y1="21" x2="15.75" y2="21" />
    </svg>
  );
}

/** Departamento médico esportivo */
export function MedicalCrossIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="3.5"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path
        d="M10.25 6.75H13.75V10.25H17.25V13.75H13.75V17.25H10.25V13.75H6.75V10.25H10.25V6.75Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
    </svg>
  );
}

/** Avançar dia / play duplo esportivo */
export function AdvancePlayIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M3.5 5.5L11.75 12L3.5 18.5V5.5Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path
        d="M12.25 5.5L20.5 12L12.25 18.5V5.5Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
    </svg>
  );
}

/** Troféu de Bola de Ouro geométrico da Gala de Premiação */
export function GalaTrophyIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      {/* Esfera geométrica da Bola de Ouro */}
      <circle
        cx="12"
        cy="8.25"
        r="5.25"
        fill="currentColor"
        fillOpacity={0.18}
      />
      {/* Gomo central geométrico */}
      <path d="M12 5.45L14.35 7.15L13.45 9.85H10.55L9.65 7.15L12 5.45Z" />
      <line x1="12" y1="3" x2="12" y2="5.45" />
      <line x1="14.35" y1="7.15" x2="17" y2="6.5" />
      <line x1="9.65" y1="7.15" x2="7" y2="6.5" />
      <line x1="13.45" y1="9.85" x2="15.25" y2="12.2" />
      <line x1="10.55" y1="9.85" x2="8.75" y2="12.2" />
      {/* Arcos laterais de gala (laurel minimalista) */}
      <path d="M4.25 10.2C3.35 8.1 3.75 5.6 5.35 3.95" />
      <path d="M19.75 10.2C20.65 8.1 20.25 5.6 18.65 3.95" />
      {/* Haste e pedestal trapezoidal */}
      <path d="M9.9 13.3L8.8 17.25H15.2L14.1 13.3" />
      <path
        d="M6.4 21H17.6L16.45 17.25H7.55L6.4 21Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <line x1="9.5" y1="19.15" x2="14.5" y2="19.15" />
    </svg>
  );
}

/** Calendário esportivo com dia de jogo marcado */
export function CalendarMatchIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
      <path
        d="M3 6.5C3 5.4 3.9 4.5 5 4.5H19C20.1 4.5 21 5.4 21 6.5V9.25H3V6.5Z"
        fill="currentColor"
        fillOpacity={0.14}
        stroke="none"
      />
      <line x1="3" y1="9.25" x2="21" y2="9.25" />
      <line x1="8" y1="2.5" x2="8" y2="6" />
      <line x1="16" y1="2.5" x2="16" y2="6" />
      <line x1="6.75" y1="13" x2="9.5" y2="13" strokeOpacity={0.6} />
      <line x1="6.75" y1="16.75" x2="9.5" y2="16.75" strokeOpacity={0.6} />
      <circle cx="15.25" cy="14.9" r="2.75" fill="currentColor" fillOpacity={0.14} />
      <circle cx="15.25" cy="14.9" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Cifrão / cofre minimalista esportivo */
export function FinanceVaultIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="3"
        y="4"
        width="18"
        height="15.5"
        rx="2.5"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="6.5" y1="19.5" x2="6.5" y2="21.25" />
      <line x1="17.5" y1="19.5" x2="17.5" y2="21.25" />
      <line x1="12" y1="7" x2="12" y2="16.5" />
      <path d="M14.6 9.35C14.6 8.35 13.5 7.75 12 7.75C10.5 7.75 9.4 8.35 9.4 9.35C9.4 10.45 10.45 11 12 11.45C13.55 11.9 14.6 12.45 14.6 13.65C14.6 14.7 13.45 15.5 12 15.5C10.5 15.5 9.4 14.85 9.4 13.85" />
      <circle cx="18" cy="11.75" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Envelope / boletim técnico do clube */
export function InboxEnvelopeIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="2.75"
        y="5"
        width="18.5"
        height="14"
        rx="2"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M3.5 6.5L12 12.75L20.5 6.5" />
      <line x1="3.5" y1="17.5" x2="8.75" y2="12.75" strokeOpacity={0.55} />
      <line x1="20.5" y1="17.5" x2="15.25" y2="12.75" strokeOpacity={0.55} />
      <line x1="9" y1="2.75" x2="15" y2="2.75" />
    </svg>
  );
}

/** Balão de feed esportivo com ondas de transmissão */
export function SocialFeedIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M4 5.5C4 4.4 4.9 3.5 6 3.5H18C19.1 3.5 20 4.4 20 5.5V14.25C20 15.35 19.1 16.25 18 16.25H10.5L6.25 20.25V16.25H6C4.9 16.25 4 15.35 4 14.25V5.5Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <circle cx="8.25" cy="12" r="1" fill="currentColor" stroke="none" />
      <path d="M8.25 8.75C10.05 8.75 11.5 10.2 11.5 12" />
      <path d="M8.25 6.25C11.4 6.25 14 8.85 14 12" />
      <line x1="15.75" y1="8.25" x2="17.5" y2="8.25" strokeOpacity={0.65} />
      <line x1="15.75" y1="11.75" x2="17.5" y2="11.75" strokeOpacity={0.65} />
    </svg>
  );
}

/** Lupa / radar de olheiro */
export function ScoutGlassIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <circle
        cx="10.5"
        cy="10.5"
        r="7"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <circle cx="10.5" cy="10.5" r="3.25" strokeOpacity={0.7} />
      <circle cx="10.5" cy="10.5" r="0.95" fill="currentColor" stroke="none" />
      <line x1="10.5" y1="3.5" x2="10.5" y2="5.5" />
      <line x1="17.5" y1="10.5" x2="15.5" y2="10.5" />
      <line x1="15.6" y1="15.6" x2="21" y2="21" strokeWidth={2.1} />
    </svg>
  );
}

/** Contrato / prancheta de assinatura */
export function ContractPenIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M5 4.25C5 3.42 5.67 2.75 6.5 2.75H14.5L18 6.25V11.25"
      />
      <path
        d="M18 17.5V19.25C18 20.08 17.33 20.75 16.5 20.75H6.5C5.67 20.75 5 20.08 5 19.25V4.25"
      />
      <path
        d="M5 4.25C5 3.42 5.67 2.75 6.5 2.75H14.5L18 6.25V19.25C18 20.08 17.33 20.75 16.5 20.75H6.5C5.67 20.75 5 20.08 5 19.25V4.25Z"
        fill="currentColor"
        fillOpacity={0.14}
        stroke="none"
      />
      <line x1="8" y1="8.25" x2="13.5" y2="8.25" />
      <line x1="8" y1="11.75" x2="12.25" y2="11.75" />
      <path d="M8 16.75C9 15.6 10 15.6 10.8 16.75" strokeOpacity={0.75} />
      <path
        d="M14.75 16.5L19.5 11.75L21.25 13.5L16.5 18.25L13.75 19.25L14.75 16.5Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
    </svg>
  );
}

/** Play rápido esportivo com linhas de arranque */
export function QuickPlayIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M10.25 6.25L19.25 12L10.25 17.75V6.25Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M7.5 4.25C10.9 2.55 15.15 3.05 18.1 5.6" strokeOpacity={0.65} />
      <path d="M7.5 19.75C10.9 21.45 15.15 20.95 18.1 18.4" strokeOpacity={0.65} />
      <line x1="2.75" y1="9" x2="6.75" y2="9" />
      <line x1="4" y1="12" x2="6.75" y2="12" />
      <line x1="2.75" y1="15" x2="6.75" y2="15" />
    </svg>
  );
}

/** Escudo de desafio / medalha competitiva */
export function ChallengeBadgeIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M12 2.75L19.5 5.75V12C19.5 16.35 16.3 19.7 12 21.25C7.7 19.7 4.5 16.35 4.5 12V5.75L12 2.75Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M8.5 9.25L12 12L15.5 9.25" />
      <path d="M8.5 13L12 15.75L15.5 13" />
      <circle cx="12" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Cone / circuito de treino tático */
export function TrainingConeIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <path
        d="M9.75 4.25H14.25L18 18.75H6L9.75 4.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="8.45" y1="9.25" x2="15.55" y2="9.25" />
      <line x1="7.25" y1="13.75" x2="16.75" y2="13.75" />
      <line x1="3.5" y1="18.75" x2="20.5" y2="18.75" strokeWidth={2} />
      <line x1="10.25" y1="2.5" x2="13.75" y2="2.5" strokeOpacity={0.55} />
    </svg>
  );
}

/** Mesa de diretoria / reunião do clube */
export function BoardTableIcon({
  className,
  style,
  'aria-hidden': ariaHidden = true,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} className={className} style={style} aria-hidden={ariaHidden}>
      <rect
        x="5.25"
        y="7.25"
        width="13.5"
        height="9.5"
        rx="2.25"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <rect x="9.5" y="10.25" width="5" height="3.5" rx="0.6" strokeOpacity={0.7} />
      <line x1="8.5" y1="4.25" x2="10.5" y2="4.25" strokeWidth={2} />
      <line x1="13.5" y1="4.25" x2="15.5" y2="4.25" strokeWidth={2} />
      <line x1="8.5" y1="19.75" x2="10.5" y2="19.75" strokeWidth={2} />
      <line x1="13.5" y1="19.75" x2="15.5" y2="19.75" strokeWidth={2} />
      <line x1="2.5" y1="10.75" x2="2.5" y2="13.25" strokeWidth={2} />
      <line x1="21.5" y1="10.75" x2="21.5" y2="13.25" strokeWidth={2} />
    </svg>
  );
}

/* ============================================================================
   Controles, Navegação e Telemetria — Família Geométrica Unificada Prancheta
   ============================================================================ */

/** Fechar (X) geométrico preciso */
export function CloseCrossIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M5.75 5.75L18.25 18.25" />
      <path d="M18.25 5.75L5.75 18.25" />
    </svg>
  );
}

/** Seta direcional direita estilo transmissão */
export function ChevronRightIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M9.25 5.75L15.5 12L9.25 18.25" />
    </svg>
  );
}

/** Seta direcional para baixo */
export function ChevronDownIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M5.75 9.25L12 15.5L18.25 9.25" />
    </svg>
  );
}

/** Seta direcional para cima */
export function ChevronUpIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M5.75 14.75L12 8.5L18.25 14.75" />
    </svg>
  );
}

/** Confirmação simples */
export function CheckMarkIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.75 12.5L9.5 17.25L19.25 7.25" />
    </svg>
  );
}

/** Confirmação em selo circular geométrico */
export function CheckCircleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity={0.14} />
      <path d="M8.25 12.25L10.85 14.85L16 9.5" />
    </svg>
  );
}

/** Dupla confirmação (marcar todas lidas) */
export function DoubleCheckIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M2.75 12.5L7 16.75L15.25 8" />
      <path d="M11.25 14.25L13.5 16.5L21.25 8" />
    </svg>
  );
}

/** Marcador de etapa pendente no guia da carreira */
export function StepCircleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="12" r="8.25" strokeOpacity={0.85} />
      <circle cx="12" cy="12" r="2.25" fill="currentColor" fillOpacity={0.25} stroke="none" />
    </svg>
  );
}

/** Triângulo de alerta esportivo */
export function AlertTriangleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M10.55 4.25L2.95 17.5C2.32 18.6 3.12 19.95 4.4 19.95H19.6C20.88 19.95 21.68 18.6 21.05 17.5L13.45 4.25C12.82 3.15 11.18 3.15 10.55 4.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="12" y1="9.25" x2="12" y2="13.75" />
      <circle cx="12" cy="16.75" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Selo circular de aviso */
export function AlertCircleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity={0.14} />
      <line x1="12" y1="8" x2="12" y2="12.75" />
      <circle cx="12" cy="16" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Selo de informações / sobre */
export function InfoBadgeIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity={0.14} />
      <line x1="12" y1="11.25" x2="12" y2="16.25" />
      <circle cx="12" cy="8.15" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Estrela geométrica de escudo / observados / especialista */
export function StarCrestIcon({
  className,
  style,
  filled = false,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M12 3.25L14.7 8.75L20.75 9.6L16.35 13.85L17.4 19.85L12 17L6.6 19.85L7.65 13.85L3.25 9.6L9.3 8.75L12 3.25Z"
        fill="currentColor"
        fillOpacity={filled ? 1 : 0.14}
      />
    </svg>
  );
}

/** Curtida esportiva (coração geométrico) */
export function HeartLikeIcon({
  className,
  style,
  filled = false,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M12 19.75L4.55 12.6C2.65 10.75 2.75 7.55 4.75 5.85C6.55 4.35 9.2 4.65 10.75 6.4L12 7.8L13.25 6.4C14.8 4.65 17.45 4.35 19.25 5.85C21.25 7.55 21.35 10.75 19.45 12.6L12 19.75Z"
        fill="currentColor"
        fillOpacity={filled ? 1 : 0.14}
      />
    </svg>
  );
}

/** Bandeirola de salvar / favoritos */
export function BookmarkTagIcon({
  className,
  style,
  filled = false,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M6.25 4.25C6.25 3.55 6.8 3 7.5 3H16.5C17.2 3 17.75 3.55 17.75 4.25V20.5L12 16.5L6.25 20.5V4.25Z"
        fill="currentColor"
        fillOpacity={filled ? 1 : 0.14}
      />
    </svg>
  );
}

/** Selo oficial verificado (técnico / imprensa / clube) */
export function VerifiedCrestIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M12 2.75L14.8 4.25L18 4.6L19.4 7.5L21.25 10.2L20.1 13.25L20.5 16.45L17.7 18.1L15.4 20.4L12 19.75L8.6 20.4L6.3 18.1L3.5 16.45L3.9 13.25L2.75 10.2L4.6 7.5L6 4.6L9.2 4.25L12 2.75Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M8.75 12.1L11 14.35L15.5 9.75" />
    </svg>
  );
}

/** Mesa de ajustes / controles táticos */
export function SlidersControlIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="3.5" y1="6.75" x2="20.5" y2="6.75" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" />
      <line x1="3.5" y1="17.25" x2="20.5" y2="17.25" />
      <circle cx="8.5" cy="6.75" r="2.1" fill="currentColor" fillOpacity={0.22} />
      <circle cx="15.5" cy="12" r="2.1" fill="currentColor" fillOpacity={0.22} />
      <circle cx="10.25" cy="17.25" r="2.1" fill="currentColor" fillOpacity={0.22} />
    </svg>
  );
}

/** Engrenagem geométrica de configurações */
export function GearSettingsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M10.4 3.25H13.6L14.2 5.45C14.85 5.68 15.45 6.02 16 6.45L18.15 5.75L19.75 8.5L18.1 10.05C18.2 10.68 18.2 11.32 18.1 11.95L19.75 13.5L18.15 16.25L16 15.55C15.45 15.98 14.85 16.32 14.2 16.55L13.6 18.75H10.4L9.8 16.55C9.15 16.32 8.55 15.98 8 15.55L5.85 16.25L4.25 13.5L5.9 11.95C5.8 11.32 5.8 10.68 5.9 10.05L4.25 8.5L5.85 5.75L8 6.45C8.55 6.02 9.15 5.68 9.8 5.45L10.4 3.25Z"
        transform="translate(0 1)"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <circle cx="12" cy="12" r="2.85" />
    </svg>
  );
}

/** Três pontos geométricos (menu "Mais") */
export function MoreDotsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="5.5" cy="12" r="1.75" fill="currentColor" fillOpacity={0.28} />
      <circle cx="12" cy="12" r="1.75" fill="currentColor" fillOpacity={0.28} />
      <circle cx="18.5" cy="12" r="1.75" fill="currentColor" fillOpacity={0.28} />
    </svg>
  );
}

/** Seta de início / Play geométrico */
export function PlayArrowIcon({
  className,
  style,
  filled = false,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M6.75 4.75L19.25 12L6.75 19.25V4.75Z"
        fill="currentColor"
        fillOpacity={filled ? 1 : 0.18}
      />
    </svg>
  );
}

/** Retomar / restaurar ciclo (seta anti-horária) */
export function ResumeCycleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.5 9.25V4.5H9.25" />
      <path d="M4.75 9.25C6 6.2 8.85 4.25 12.25 4.25C16.55 4.25 20 7.7 20 12C20 16.3 16.55 19.75 12.25 19.75C8.9 19.75 6.05 17.65 4.95 14.7" />
    </svg>
  );
}

/** Atualizar ciclo completo */
export function RefreshCycleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M19.5 4.5V9H15" />
      <path d="M4.5 19.5V15H9" />
      <path d="M19.2 9C18 6.1 15.25 4.25 12 4.25C7.95 4.25 4.65 7.35 4.3 11.3" />
      <path d="M4.8 15C6 17.9 8.75 19.75 12 19.75C16.05 19.75 19.35 16.65 19.7 12.7" />
    </svg>
  );
}

/** Salvar carreira (cartucho geométrico) */
export function SaveDiskIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M4.25 3.75H16.5L20.25 7.5V18.75C20.25 19.58 19.58 20.25 18.75 20.25H5.25C4.42 20.25 3.75 19.58 3.75 18.75V5.25C3.75 4.42 4.42 3.75 5.25 3.75H4.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <rect x="7.25" y="3.75" width="7.75" height="5" rx="0.75" />
      <rect x="7" y="13.25" width="10" height="7" rx="1" />
      <line x1="12.75" y1="5.25" x2="12.75" y2="7.25" />
    </svg>
  );
}

/** Unidade de gravações / slots da carreira */
export function SaveSlotsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="3" y="4.25" width="18" height="6.25" rx="1.75" fill="currentColor" fillOpacity={0.14} />
      <rect x="3" y="13.5" width="18" height="6.25" rx="1.75" fill="currentColor" fillOpacity={0.14} />
      <line x1="6.5" y1="7.35" x2="11.5" y2="7.35" />
      <circle cx="17.25" cy="7.35" r="0.95" fill="currentColor" stroke="none" />
      <line x1="6.5" y1="16.6" x2="11.5" y2="16.6" />
      <circle cx="17.25" cy="16.6" r="0.95" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Exportar arquivo de gravação */
export function ExportFileIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M12 3.75V14.25" />
      <path d="M8.25 10.75L12 14.5L15.75 10.75" />
      <path d="M4.25 15.25V18.25C4.25 19.35 5.15 20.25 6.25 20.25H17.75C18.85 20.25 19.75 19.35 19.75 18.25V15.25" />
    </svg>
  );
}

/** Pasta aberta de carregamento de carreira */
export function FolderOpenIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3.25 6.75C3.25 5.65 4.15 4.75 5.25 4.75H9.5L11.4 7H18.25C19.35 7 20.25 7.9 20.25 9V10.5H6.25L3.25 18.5V6.75Z"
        fill="currentColor"
        fillOpacity={0.12}
      />
      <path
        d="M3.25 18.75L5.85 10.75H21L18.45 18.75C18.2 19.45 17.55 19.95 16.8 19.95H4.6C3.65 19.95 3 19.55 3.25 18.75Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
    </svg>
  );
}

/** Sincronização de arquivos / biblioteca */
export function DriveSyncIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3.5 6.5C3.5 5.4 4.4 4.5 5.5 4.5H9.6L11.5 6.75H18.5C19.6 6.75 20.5 7.65 20.5 8.75V11.25"
      />
      <path
        d="M3.5 6.5V17.5C3.5 18.6 4.4 19.5 5.5 19.5H11"
      />
      <path
        d="M3.5 6.5C3.5 5.4 4.4 4.5 5.5 4.5H9.6L11.5 6.75H18.5C19.6 6.75 20.5 7.65 20.5 8.75V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V6.5Z"
        fill="currentColor"
        fillOpacity={0.12}
        stroke="none"
      />
      <path d="M14.25 16.5C14.7 14.95 16.1 13.85 17.75 13.85C19.1 13.85 20.25 14.6 20.85 15.7" />
      <path d="M21 13.4V15.85H18.6" />
      <path d="M20.75 18.25C20.2 19.55 18.9 20.4 17.4 20.4C16.1 20.4 14.95 19.7 14.35 18.65" />
    </svg>
  );
}

/** Base de dados esportiva em camadas */
export function DatabaseStackIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <ellipse cx="12" cy="6.25" rx="7.5" ry="2.75" fill="currentColor" fillOpacity={0.18} />
      <path d="M4.5 6.25V17.75C4.5 19.25 7.85 20.5 12 20.5C16.15 20.5 19.5 19.25 19.5 17.75V6.25" />
      <path d="M4.5 12C4.5 13.5 7.85 14.75 12 14.75C16.15 14.75 19.5 13.5 19.5 12" />
    </svg>
  );
}

/** Telemetria e auditoria de partida */
export function DiagnosticsPulseIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="2.75" y="4.5" width="18.5" height="15" rx="2.25" fill="currentColor" fillOpacity={0.12} />
      <path d="M4.75 12.25H8L10 8L13.5 16L15.75 12.25H19.25" />
    </svg>
  );
}

/** Monitor widescreen (modo PC) */
export function DesktopMonitorIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="2.75" y="4" width="18.5" height="12.25" rx="2" fill="currentColor" fillOpacity={0.14} />
      <line x1="12" y1="16.25" x2="12" y2="19.75" />
      <line x1="8" y1="19.75" x2="16" y2="19.75" />
    </svg>
  );
}

/** Aparelho móvel (modo Celular) */
export function MobilePhoneIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="6.5" y="2.75" width="11" height="18.5" rx="2.25" fill="currentColor" fillOpacity={0.14} />
      <line x1="10.25" y1="18" x2="13.75" y2="18" />
    </svg>
  );
}

/** Brilho geométrico de destaque / modo automático / gala 3D */
export function AutoSparkIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M11.25 3.25L13.15 8.85L18.75 10.75L13.15 12.65L11.25 18.25L9.35 12.65L3.75 10.75L9.35 8.85L11.25 3.25Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M18.75 14.5L19.55 16.95L22 17.75L19.55 18.55L18.75 21L17.95 18.55L15.5 17.75L17.95 16.95L18.75 14.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Expandir leitura de boletim */
export function ExpandViewIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M14.5 4.25H19.75V9.5" />
      <path d="M19.75 4.25L13.75 10.25" />
      <path d="M9.5 19.75H4.25V14.5" />
      <path d="M4.25 19.75L10.25 13.75" />
    </svg>
  );
}

/** Balão de resposta na rede social */
export function ReplyBubbleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M4.25 6.25C4.25 5.15 5.15 4.25 6.25 4.25H17.75C18.85 4.25 19.75 5.15 19.75 6.25V14.5C19.75 15.6 18.85 16.5 17.75 16.5H10.25L6 20V16.5H6.25C5.15 16.5 4.25 15.6 4.25 14.5V6.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="8" y1="9" x2="16" y2="9" />
      <line x1="8" y1="12.25" x2="13.25" y2="12.25" />
    </svg>
  );
}

/** Repostar / repercutir publicação */
export function RepostArrowsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M16.5 4.5L19.75 7.75L16.5 11" />
      <path d="M4.5 11.75V9.75C4.5 8.65 5.4 7.75 6.5 7.75H19.5" />
      <path d="M7.5 19.5L4.25 16.25L7.5 13" />
      <path d="M19.5 12.25V14.25C19.5 15.35 18.6 16.25 17.5 16.25H4.5" />
    </svg>
  );
}

/** Enviar resposta direta */
export function SendPaperIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M20.5 4.25L3.5 10.5L10.25 13.5L13.25 20.25L20.5 4.25Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <line x1="20.25" y1="4.5" x2="10.25" y2="13.5" />
    </svg>
  );
}

/** Tela de transmissão esportiva / TV */
export function BroadcastScreenIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="3" y="6.5" width="18" height="12.5" rx="2" fill="currentColor" fillOpacity={0.14} />
      <path d="M8.5 3.5L12 6.5L15.5 3.5" />
      <circle cx="7.25" cy="10.75" r="1.05" fill="currentColor" stroke="none" />
      <line x1="10.25" y1="10.75" x2="17" y2="10.75" />
      <line x1="7" y1="14.5" x2="14.5" y2="14.5" strokeOpacity={0.65} />
    </svg>
  );
}

/** Medalha de premiação / copa */
export function MedalRibbonIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="9.25" r="5.5" fill="currentColor" fillOpacity={0.16} />
      <path d="M12 6.5L12.9 8.35L14.95 8.65L13.45 10.05L13.8 12.1L12 11.15L10.2 12.1L10.55 10.05L9.05 8.65L11.1 8.35L12 6.5Z" fill="currentColor" stroke="none" />
      <path d="M8.75 13.75L7.5 21L12 18.75L16.5 21L15.25 13.75" />
    </svg>
  );
}

/** Coroa de destaque / Bola de Ouro */
export function ChampionCrownIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3.5 8L7.75 11.75L12 5.25L16.25 11.75L20.5 8L18.75 18.25H5.25L3.5 8Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <line x1="5.25" y1="20.75" x2="18.75" y2="20.75" />
      <circle cx="12" cy="14" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Gráfico de barras esportivo (xG / xA) */
export function StatsBarsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="3" y1="20" x2="21" y2="20" />
      <rect x="4.5" y="12.5" width="3.75" height="7.5" rx="1" fill="currentColor" fillOpacity={0.16} />
      <rect x="10.1" y="8.25" width="3.75" height="11.75" rx="1" fill="currentColor" fillOpacity={0.16} />
      <rect x="15.75" y="4.25" width="3.75" height="15.75" rx="1" fill="currentColor" fillOpacity={0.22} />
    </svg>
  );
}

/** Tendência em alta (moral / ranking) */
export function TrendUpIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.5 17L10 11.5L13.5 15L19.5 7.5" />
      <path d="M14.25 7.5H19.5V12.75" />
    </svg>
  );
}

/** Tendência em queda (moral / ranking) */
export function TrendDownIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.5 7L10 12.5L13.5 9L19.5 16.5" />
      <path d="M14.25 16.5H19.5V11.25" />
    </svg>
  );
}

/** Tendência estável */
export function TrendFlatIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="4.75" y1="12" x2="19.25" y2="12" />
      <path d="M14.5 7.5L19.25 12L14.5 16.5" />
    </svg>
  );
}

/** Troca rápida de vagas na prancheta */
export function SwapNodesIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.5 8.5H19.25" />
      <path d="M15.75 5L19.5 8.5L15.75 12" />
      <path d="M19.5 15.5H4.75" />
      <path d="M8.25 12L4.5 15.5L8.25 19" />
    </svg>
  );
}

/** Movimento livre em 4 direções na prancheta */
export function FreeMoveIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="12" y1="3.5" x2="12" y2="20.5" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" />
      <path d="M9.25 6.25L12 3.5L14.75 6.25" />
      <path d="M9.25 17.75L12 20.5L14.75 17.75" />
      <path d="M6.25 9.25L3.5 12L6.25 14.75" />
      <path d="M17.75 9.25L20.5 12L17.75 14.75" />
      <circle cx="12" cy="12" r="2" fill="currentColor" fillOpacity={0.25} stroke="none" />
    </svg>
  );
}

/** Grade tática de zonas do gramado (3x3) */
export function PitchZonesIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="2" fill="currentColor" fillOpacity={0.12} />
      <line x1="9.1" y1="3.25" x2="9.1" y2="20.75" />
      <line x1="14.9" y1="3.25" x2="14.9" y2="20.75" />
      <line x1="3.25" y1="9.1" x2="20.75" y2="9.1" />
      <line x1="3.25" y1="14.9" x2="20.75" y2="14.9" />
      <rect x="9.1" y="9.1" width="5.8" height="5.8" fill="currentColor" fillOpacity={0.22} stroke="none" />
    </svg>
  );
}

/** Escalação automática / assistente tático */
export function AutoPickIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.25 19.75L14.5 9.5" strokeWidth={2} />
      <path
        d="M16.5 3.25L17.55 6.45L20.75 7.5L17.55 8.55L16.5 11.75L15.45 8.55L12.25 7.5L15.45 6.45L16.5 3.25Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <circle cx="8.25" cy="7.25" r="1" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="15.75" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Cronômetro de janela de transferências */
export function ClockMatchIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="13" r="7.75" fill="currentColor" fillOpacity={0.14} />
      <line x1="9.5" y1="2.75" x2="14.5" y2="2.75" />
      <line x1="12" y1="2.75" x2="12" y2="5.25" />
      <path d="M12 8.75V13L15.25 14.75" />
    </svg>
  );
}

/** Formação / categorias de base Sub-20 */
export function AcademyCapIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M2.5 9.5L12 4.75L21.5 9.5L12 14.25L2.5 9.5Z" fill="currentColor" fillOpacity={0.16} />
      <path d="M6.25 11.5V16.25C6.25 17.75 8.85 19.25 12 19.25C15.15 19.25 17.75 17.75 17.75 16.25V11.5" />
      <line x1="20.5" y1="10" x2="20.5" y2="16.25" />
    </svg>
  );
}

/** Recrutamento / peneira Sub-20 */
export function AddPlayerIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="9.25" cy="8.25" r="3.5" fill="currentColor" fillOpacity={0.16} />
      <path d="M3.25 19.25C3.55 15.85 6.1 14 9.25 14C12.4 14 14.95 15.85 15.25 19.25" />
      <line x1="18.25" y1="8.75" x2="18.25" y2="14.75" />
      <line x1="15.25" y1="11.75" x2="21.25" y2="11.75" />
    </svg>
  );
}

/** Comissão técnica / Seleção de jogadores */
export function StaffGroupIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="9" cy="8.25" r="3.25" fill="currentColor" fillOpacity={0.16} />
      <path d="M3 19.25C3.3 16 5.75 14.25 9 14.25C12.25 14.25 14.7 16 15 19.25" />
      <circle cx="16.5" cy="9.25" r="2.5" />
      <path d="M16.25 14.5C18.7 14.7 20.65 16.35 21 19.25" />
    </svg>
  );
}

/** Pasta de mercado de profissionais / diretoria */
export function StaffBriefcaseIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="3" y="7.5" width="18" height="12.25" rx="2" fill="currentColor" fillOpacity={0.14} />
      <path d="M8.5 7.5V5.5C8.5 4.65 9.15 4 10 4H14C14.85 4 15.5 4.65 15.5 5.5V7.5" />
      <line x1="3" y1="12.75" x2="21" y2="12.75" />
      <line x1="10.75" y1="12.75" x2="13.25" y2="12.75" strokeWidth={2.2} />
    </svg>
  );
}

/** Caneta geométrica de edição */
export function EditPencilIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M14.75 5.25L18.75 9.25L8.5 19.5L3.75 20.25L4.5 15.5L14.75 5.25Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <line x1="12.75" y1="7.25" x2="16.75" y2="11.25" />
    </svg>
  );
}

/* ============================================================================
   Controles de Partida, 3D, Negociação e Ferramentas — Extensão Prancheta
   ============================================================================ */

/** Seta direcional esquerda estilo transmissão */
export function ChevronLeftIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M14.75 5.75L8.5 12L14.75 18.25" />
    </svg>
  );
}

/** Seta completa para a esquerda (voltar etapa) */
export function ArrowLeftIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="19.5" y1="12" x2="5" y2="12" />
      <path d="M10.75 6.25L5 12L10.75 17.75" />
    </svg>
  );
}

/** Seta completa para a direita (avançar etapa) */
export function ArrowRightIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="4.5" y1="12" x2="19" y2="12" />
      <path d="M13.25 6.25L19 12L13.25 17.75" />
    </svg>
  );
}

/** Pular etapa / avançar direto ao fim */
export function SkipForwardIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M5 5.5L14.75 12L5 18.5V5.5Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <line x1="18.5" y1="5.5" x2="18.5" y2="18.5" strokeWidth={2} />
    </svg>
  );
}

/** Pausar transmissão ao vivo */
export function PauseBarsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect x="6" y="4.75" width="4.25" height="14.5" rx="1" fill="currentColor" fillOpacity={0.18} />
      <rect x="13.75" y="4.75" width="4.25" height="14.5" rx="1" fill="currentColor" fillOpacity={0.18} />
    </svg>
  );
}

/** Som de estádio ativo */
export function VolumeOnIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M4.25 9.25H8L12.75 5.25V18.75L8 14.75H4.25V9.25Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M16 9C17.25 10.25 17.25 13.75 16 15" />
      <path d="M18.75 6.5C21.25 9 21.25 15 18.75 17.5" />
    </svg>
  );
}

/** Som de estádio silenciado */
export function VolumeMuteIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M4.25 9.25H8L12.75 5.25V18.75L8 14.75H4.25V9.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M16.25 9.25L20.75 14.75" />
      <path d="M20.75 9.25L16.25 14.75" />
    </svg>
  );
}

/** Raio de intensidade / grito à beira do campo */
export function IntensityBoltIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M13.25 3L5.25 13.25H11.5L10.75 21L18.75 10.75H12.5L13.25 3Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
    </svg>
  );
}

/** Rotação orbital 360° (modelos 3D) */
export function RotateOrbitIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M19.5 4.75V9.5H14.75" />
      <path d="M19.25 9.5C18 6.35 15.15 4.25 11.75 4.25C7.45 4.25 4 7.7 4 12C4 16.3 7.45 19.75 11.75 19.75C15.1 19.75 17.95 17.65 19.05 14.7" />
    </svg>
  );
}

/** Aperto de mãos geométrico (negociação fechada) */
export function HandshakeDealIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3 10.25L6.75 6.5H10.5L12.5 8.5L15.25 6.5H17.25L21 10.25L17.5 13.75L14 17.25C13.2 18.05 11.9 18.05 11.1 17.25L6.5 12.75L3 10.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M9.75 10.25L12.5 8.5L15.5 11.5" />
      <path d="M8.5 14.75L10.25 13" />
      <path d="M11 17L12.75 15.25" />
    </svg>
  );
}

/** Sinal de adição (+) */
export function PlusSignIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

/** Sinal de subtração (-) */
export function MinusSignIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

/** Botão circular de adicionar atleta/item */
export function PlusCircleIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity={0.14} />
      <line x1="12" y1="8.25" x2="12" y2="15.75" />
      <line x1="8.25" y1="12" x2="15.75" y2="12" />
    </svg>
  );
}

/** Perfil de técnico / gestão de elenco */
export function CoachSettingsIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="9.25" cy="8" r="3.5" fill="currentColor" fillOpacity={0.16} />
      <path d="M3.25 19.25C3.55 15.85 6.1 14 9.25 14C10.9 14 12.4 14.5 13.5 15.4" />
      <circle cx="17.5" cy="16.5" r="2.25" fill="currentColor" fillOpacity={0.16} />
      <line x1="17.5" y1="12.75" x2="17.5" y2="14.25" />
      <line x1="17.5" y1="18.75" x2="17.5" y2="20.25" />
      <line x1="13.75" y1="16.5" x2="15.25" y2="16.5" />
      <line x1="19.75" y1="16.5" x2="21.25" y2="16.5" />
    </svg>
  );
}

/** Convocar atleta (check no perfil) */
export function PlayerCallupIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="9.25" cy="8.25" r="3.5" fill="currentColor" fillOpacity={0.16} />
      <path d="M3.25 19.25C3.55 15.85 6.1 14 9.25 14C12.4 14 14.95 15.85 15.25 19.25" />
      <path d="M15.75 11.75L17.5 13.5L21 9.75" />
    </svg>
  );
}

/** Dispensar atleta da convocação */
export function PlayerRemoveIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <circle cx="9.25" cy="8.25" r="3.5" fill="currentColor" fillOpacity={0.16} />
      <path d="M3.25 19.25C3.55 15.85 6.1 14 9.25 14C12.4 14 14.95 15.85 15.25 19.25" />
      <line x1="15.75" y1="11.75" x2="21" y2="11.75" />
    </svg>
  );
}

/** Lixeira geométrica (excluir gravação/pacote) */
export function TrashBinIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="4" y1="6.5" x2="20" y2="6.5" />
      <path d="M9 6.5V4.5C9 3.95 9.45 3.5 10 3.5H14C14.55 3.5 15 3.95 15 4.5V6.5" />
      <path
        d="M6.25 6.5L7.25 19.25C7.3 19.95 7.9 20.5 8.6 20.5H15.4C16.1 20.5 16.7 19.95 16.75 19.25L17.75 6.5"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="10" y1="10.5" x2="10" y2="16.5" />
      <line x1="14" y1="10.5" x2="14" y2="16.5" />
    </svg>
  );
}

/** Importar arquivo de dados / gravação */
export function ImportFileIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M12 14.5V4" />
      <path d="M8.25 7.5L12 3.75L15.75 7.5" />
      <path d="M4.25 15.25V18.25C4.25 19.35 5.15 20.25 6.25 20.25H17.75C18.85 20.25 19.75 19.35 19.75 18.25V15.25" />
    </svg>
  );
}

/** Documento de pacote de dados / relatório */
export function DocumentFileIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M6 3.25H14L18.5 7.75V19.25C18.5 20.08 17.83 20.75 17 20.75H7C6.17 20.75 5.5 20.08 5.5 19.25V4.75C5.5 3.92 6.17 3.25 6 3.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M13.75 3.25V8H18.5" />
      <line x1="8.5" y1="12" x2="15.5" y2="12" />
      <line x1="8.5" y1="15.5" x2="13.5" y2="15.5" />
    </svg>
  );
}

/** Planilha / tabela CSV esportiva */
export function SpreadsheetFileIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M6 3.25H14L18.5 7.75V19.25C18.5 20.08 17.83 20.75 17 20.75H7C6.17 20.75 5.5 20.08 5.5 19.25V4.75C5.5 3.92 6.17 3.25 6 3.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M13.75 3.25V8H18.5" />
      <rect x="8.25" y="11" width="7.5" height="6.25" rx="0.75" />
      <line x1="8.25" y1="14.1" x2="15.75" y2="14.1" />
      <line x1="12" y1="11" x2="12" y2="17.25" />
    </svg>
  );
}

/** Escudo com alerta de risco / lesão / pressão */
export function ShieldAlertIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M12 2.75L19.5 5.75V12C19.5 16.35 16.3 19.7 12 21.25C7.7 19.7 4.5 16.35 4.5 12V5.75L12 2.75Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="12" y1="8.25" x2="12" y2="12.75" />
      <circle cx="12" cy="15.75" r="0.95" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Chave técnica de manutenção / reparo */
export function ToolWrenchIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M14.75 6.5C15.9 5.35 17.6 5.05 19.05 5.6L16.75 7.9L18.1 9.25L20.4 6.95C20.95 8.4 20.65 10.1 19.5 11.25C18.2 12.55 16.25 12.75 14.75 11.9L7.4 19.25C6.55 20.1 5.15 20.1 4.3 19.25C3.45 18.4 3.45 17 4.3 16.15L11.65 8.8C10.8 7.3 11 5.35 12.3 4.05"
        fill="currentColor"
        fillOpacity={0.14}
      />
    </svg>
  );
}

/** Linhas de menu de cena / opções */
export function MenuLinesIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="4" y1="6.75" x2="20" y2="6.75" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17.25" x2="15.5" y2="17.25" />
    </svg>
  );
}

/** Livro aberto de regulamento / almanaque de ligas */
export function HistoryBookIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3.25 5.25H9.25C10.75 5.25 12 6.5 12 8V19.5C12 18.25 10.75 17.5 9.25 17.5H3.25V5.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path
        d="M20.75 5.25H14.75C13.25 5.25 12 6.5 12 8V19.5C12 18.25 13.25 17.5 14.75 17.5H20.75V5.25Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
    </svg>
  );
}

/** Histórico temporal de temporadas e campeões */
export function TimeHistoryIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M4.25 8.5V4.25H8.5" />
      <path d="M4.5 8.5C5.8 5.8 8.65 4 12 4C16.4 4 20 7.6 20 12C20 16.4 16.4 20 12 20C8.35 20 5.3 17.55 4.35 14.2" />
      <path d="M12 8V12.25L15 14" />
    </svg>
  );
}

/** Camadas táticas do gramado ao vivo */
export function LayersStackIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M12 3.5L20.5 8L12 12.5L3.5 8L12 3.5Z" fill="currentColor" fillOpacity={0.18} />
      <path d="M3.5 12L12 16.5L20.5 12" />
      <path d="M3.5 16L12 20.5L20.5 16" />
    </svg>
  );
}

/** Bandeira de partida / nação / etapa */
export function MatchFlagIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="5.25" y1="3.75" x2="5.25" y2="20.75" />
      <path
        d="M5.25 4.5H18.5L15.75 9.25L18.5 14H5.25V4.5Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
    </svg>
  );
}

/** Filtro geométrico de clubes e atletas */
export function FilterFunnelIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3.5 5H20.5L14.25 12.25V18.25L9.75 20V12.25L3.5 5Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
    </svg>
  );
}

/** Sorteio / escolha aleatória de clube */
export function ShuffleSortIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M16.5 4.5L20 8L16.5 11.5" />
      <path d="M16.5 12.5L20 16L16.5 19.5" />
      <path d="M4 8H8.25L15.25 16H19.75" />
      <path d="M4 16H8.25L10.5 13.5" />
      <path d="M13.5 10.25L15.25 8H19.75" />
    </svg>
  );
}

/** Chama geométrica de momento / sequência */
export function FormFlameIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M12.5 3C13 6.2 10.25 7.75 10.25 10.25C10.25 11.5 11.15 12.5 12.25 12.5C13.6 12.5 14.5 11.35 14.75 9.75C16.95 11.2 18.25 13.3 18.25 15.5C18.25 18.65 15.45 21 12 21C8.55 21 5.75 18.65 5.75 15.5C5.75 12.25 8 9.2 12.5 3Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
    </svg>
  );
}

/** Calendário com relógio (marco / prazo de temporada) */
export function CalendarClockIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M19.5 10.75V6.5C19.5 5.4 18.6 4.5 17.5 4.5H5.5C4.4 4.5 3.5 5.4 3.5 6.5V17.5C3.5 18.6 4.4 19.5 5.5 19.5H11" />
      <line x1="3.5" y1="9" x2="19.5" y2="9" />
      <line x1="7.5" y1="2.75" x2="7.5" y2="6" />
      <line x1="15.5" y1="2.75" x2="15.5" y2="6" />
      <circle cx="16.5" cy="16.5" r="4.25" fill="currentColor" fillOpacity={0.16} />
      <path d="M16.5 14.5V16.75L18 17.75" />
    </svg>
  );
}

/** Indicador de modo sem conexão (offline) */
export function OfflineSignalIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M3.5 4.5L20.5 19.5" />
      <path d="M8.5 16.25C10.45 14.65 13.55 14.65 15.5 16.25" />
      <path d="M5.75 13C7.15 11.75 8.8 11 10.55 10.85" />
      <path d="M15.25 11.5C16.4 11.85 17.4 12.4 18.25 13" />
      <path d="M12.5 7.25C15.5 7.4 18.35 8.55 20.6 10.45" />
      <path d="M3.4 10.45C4.5 9.5 5.75 8.75 7.1 8.2" />
      <circle cx="12" cy="19" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Seta completa para cima (ordenação crescente) */
export function ArrowUpIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="12" y1="19.25" x2="12" y2="5" />
      <path d="M6.5 10.5L12 5L17.5 10.5" />
    </svg>
  );
}

/** Seta completa para baixo (ordenação decrescente) */
export function ArrowDownIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <line x1="12" y1="4.75" x2="12" y2="19" />
      <path d="M6.5 13.5L12 19L17.5 13.5" />
    </svg>
  );
}

/** Setas duplas verticais (coluna ordenável) */
export function ArrowUpDownIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path d="M7.5 15.75L7.5 5.25" />
      <path d="M4.25 8.5L7.5 5.25L10.75 8.5" />
      <path d="M16.5 8.25L16.5 18.75" />
      <path d="M13.25 15.5L16.5 18.75L19.75 15.5" />
    </svg>
  );
}

/** Grade de 3 colunas (seletor de colunas de tabela) */
export function ColumnsGridIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <rect
        x="3.25"
        y="4.25"
        width="17.5"
        height="15.5"
        rx="2"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <line x1="9.1" y1="4.25" x2="9.1" y2="19.75" />
      <line x1="14.9" y1="4.25" x2="14.9" y2="19.75" />
    </svg>
  );
}

/** Funil com X (limpar filtro / estado vazio filtrado) */
export function FilterClearIcon({
  className,
  style,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
}: PranchetaIconProps) {
  return (
    <svg {...BASE_SVG_PROPS} {...iconA11yProps(ariaHidden, ariaLabel)} className={className} style={style}>
      <path
        d="M3.25 4.75H19.25L13.25 11.75V18.25L9.25 19.75V11.75L3.25 4.75Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M16.25 14.25L20.75 18.75" />
      <path d="M20.75 14.25L16.25 18.75" />
    </svg>
  );
}
