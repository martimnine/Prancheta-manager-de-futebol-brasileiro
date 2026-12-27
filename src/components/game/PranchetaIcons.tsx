import type React from 'react';

export interface PranchetaIconProps {
  className?: string;
  style?: React.CSSProperties;
  'aria-hidden'?: boolean;
}

const BASE_SVG_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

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
