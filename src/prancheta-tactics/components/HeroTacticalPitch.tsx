import React from 'react';
import {
  ArrowLeftRight,
  Check,
  Grid3X3,
  Move,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  CoachingReport,
  FormationDefinition,
  LineSector,
  PranchetaPlayer,
} from '../types';
import type { ActiveDragState } from '../activeDrag';
import { inferTacticalSlotFromPoint } from '../pitchDrag';
import {
  BOARD_CHASSIS,
  buildPitchMarkings,
  getTurfStripePolygon,
  pitchPctToDisplayPct,
  PITCH_VIEWBOX,
  TURF_SLAB,
} from '../pitchGeometry';

const PITCH_MARKINGS = buildPitchMarkings();
const MOW_STRIPES = Array.from({ length: 12 }, (_, idx) => idx);

interface HeroTacticalPitchProps {
  pitchRef: React.RefObject<HTMLDivElement | null>;
  formation: FormationDefinition;
  starters: PranchetaPlayer[];
  report: CoachingReport;
  selectedPlayerId: string;
  captainId: string;
  swapMode: boolean;
  swapSourceId: string | null;
  freeMode: boolean;
  hasCustomPositions: boolean;
  showZones: boolean;
  confirmedFlash: boolean;
  dragState: ActiveDragState | null;
  onToggleSwapMode: () => void;
  onToggleFreeMode: () => void;
  onResetCustomPositions: () => void;
  onToggleZones: () => void;
  onPickBestEleven: () => void;
  onConfirmTactics: () => void;
  onSelectStarter: (player: PranchetaPlayer) => void;
  onStartPitchDrag: (
    player: PranchetaPlayer,
    slotIndex: number,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => void;
}

const SECTOR_STRIPE: Record<LineSector, string> = {
  GK: '#EAB308',
  DEF: '#6CC4F5',
  MEI: '#18C784',
  ATQ: '#F04E5E',
};

const SECTOR_TAG_CLASS: Record<LineSector, string> = {
  GK: 'bg-[#B8860B] text-white',
  DEF: 'bg-[#6CC4F5] text-white',
  MEI: 'bg-[#2E7D4F] text-white',
  ATQ: 'bg-[#C0392B] text-white',
};

const TacticalShirtIcon: React.FC<{
  number: number;
  isGk: boolean;
  sectorColor: string;
}> = ({ number, isGk, sectorColor }) => (
  <svg viewBox="0 0 56 50" className="w-[34px] h-[30px] shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id={`pKit-${number}-${isGk ? 'g' : 'o'}`} x1="28" y1="4" x2="28" y2="46" gradientUnits="userSpaceOnUse">
        {isGk ? (
          <>
            <stop offset="0%" stopColor="#1B9A68" />
            <stop offset="100%" stopColor="#0B4730" />
          </>
        ) : (
          <>
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EAE3D5" />
          </>
        )}
      </linearGradient>
    </defs>
    <path
      d="M19 5L8 11L3 24L12 28L15 21V45C15 46.2 16 47 17.2 47H38.8C40 47 41 46.2 41 45V21L44 28L53 24L48 11L37 5L33 9.5C30.2 11.4 25.8 11.4 23 9.5L19 5Z"
      fill={`url(#pKit-${number}-${isGk ? 'g' : 'o'})`}
      stroke={isGk ? '#5AF0B3' : '#6CC4F5'}
      strokeWidth="1.2"
    />
    {/* Iconic chest band for outfield kit */}
    {!isGk && (
      <>
        <rect x="15.5" y="18" width="25" height="3.2" fill="#6CC4F5" />
        <rect x="15.5" y="21.2" width="25" height="2" fill="#191C1A" />
      </>
    )}
    {/* Subtle collar color cue matching sector */}
    <path
      d="M19 5L23.2 9.5C25.8 11.4 30.2 11.4 32.8 9.5L37 5"
      stroke={sectorColor}
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
    <text
      x="28"
      y="37"
      textAnchor="middle"
      fill={isGk ? '#FFFFFF' : '#111412'}
      fontFamily="Barlow Condensed, sans-serif"
      fontWeight="800"
      fontSize="16"
    >
      {number}
    </text>
  </svg>
);

const HeroTacticalPitchImpl: React.FC<HeroTacticalPitchProps> = ({
  pitchRef,
  formation,
  starters,
  report,
  selectedPlayerId,
  captainId,
  swapMode,
  swapSourceId,
  freeMode,
  hasCustomPositions,
  showZones,
  confirmedFlash,
  dragState,
  onToggleSwapMode,
  onToggleFreeMode,
  onResetCustomPositions,
  onToggleZones,
  onPickBestEleven,
  onConfirmTactics,
  onSelectStarter,
  onStartPitchDrag,
}) => {
  const getConditionColor = (cond: number) =>
    cond >= 90 ? '#2CE68D' : cond >= 80 ? '#97E63C' : '#F5B82E';

  const isPitchDragging =
    Boolean(dragState?.isDragging) &&
    dragState?.source === 'pitch' &&
    dragState.sourceSlotIndex !== null &&
    dragState.pitchPoint !== null &&
    !dragState.hoverRosterPlayerId;

  // Resolve live coordinates for synergy lines and markers while dragging
  const getLiveSlotCoord = (slotIndex: number) => {
    const base = formation.slots[slotIndex];
    if (
      isPitchDragging &&
      dragState &&
      dragState.sourceSlotIndex === slotIndex &&
      dragState.pitchPoint
    ) {
      return dragState.pitchPoint;
    }
    return { x: base.x, y: base.y };
  };

  return (
    <section
      aria-label="Campo tático principal"
      className="flex flex-col shrink-0 px-3 pt-2.5 pb-1.5"
    >
      {/* Top Pitch Action Toolbar (Preserves Trocar, Livre, Zonas, Melhor XI, OK) */}
      <div className="flex items-center justify-between gap-2 mb-2 min-h-[30px]">
        <div className="flex items-center gap-2.5 text-[12px] whitespace-nowrap">
          <span
            data-testid="pitch-structure-label"
            className="font-display text-[15px] font-bold uppercase tracking-[0.06em] text-white"
          >
            {formation.structureLabel}
          </span>
          <span className="text-white/20" aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[11.5px] text-slate-300">
            Entr. <strong className="text-[#30E68E]">{report.chemistryScore}%</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSwapMode}
            aria-pressed={swapMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11.5px] font-semibold transition-colors cursor-pointer ${
              swapMode
                ? 'bg-[#FFC53D] text-white ring-1 ring-[#6CC4F5]'
                : 'bg-[#1D201E] text-slate-200 border border-[#3A3E3B] hover:border-[#6CC4F5]'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trocar</span>
          </button>

          <button
            type="button"
            onClick={onToggleFreeMode}
            aria-pressed={freeMode}
            title={
              freeMode
                ? 'Movimentação livre ativa: arraste jogadores pelo campo'
                : 'Formação travada: arraste sobre outro jogador para trocar'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11.5px] font-semibold transition-colors cursor-pointer ${
              freeMode
                ? 'bg-[#FFC53D] text-white ring-1 ring-[#6CC4F5]'
                : 'bg-[#1D201E] text-slate-200 border border-[#3A3E3B] hover:border-[#6CC4F5]'
            }`}
          >
            <Move className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Livre</span>
          </button>

          {hasCustomPositions && (
            <button
              type="button"
              data-testid="reset-pitch-positions"
              onClick={onResetCustomPositions}
              title="Restaurar posições originais da formação"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#282B28] text-[#6CC4F5] border border-[#6CC4F5] hover:bg-[#333633] text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Resetar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleZones}
            aria-pressed={showZones}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11.5px] font-semibold transition-colors cursor-pointer ${
              showZones
                ? 'bg-[#FFC53D] text-white ring-1 ring-[#6CC4F5]'
                : 'bg-[#1D201E] text-slate-200 border border-[#3A3E3B] hover:border-[#6CC4F5]'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Zonas</span>
          </button>

          <button
            type="button"
            onClick={onPickBestEleven}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#1D201E] text-slate-200 border border-[#3A3E3B] hover:border-[#6CC4F5] text-[11.5px] font-semibold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FFC53D]" aria-hidden="true" />
            <span>Melhor XI</span>
          </button>

          <button
            type="button"
            onClick={onConfirmTactics}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-[4px] text-[11.5px] font-bold transition-colors cursor-pointer ${
              confirmedFlash
                ? 'bg-[#2CE68D] text-[#051B10]'
                : 'bg-[#147D4E] hover:bg-[#19975E] text-white'
            }`}
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{confirmedFlash ? 'Salvo' : 'OK'}</span>
          </button>
        </div>
      </div>

      {/* LUXURY PHYSICAL TACTICAL BOARD */}
      <div
        ref={pitchRef}
        data-testid="prancheta-hero-pitch"
        className="relative w-full h-[388px] xl:h-[420px] rounded-[7px] bg-[#111412] border border-[#1E3B68] overflow-hidden shadow-[0_22px_48px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(122,208,255,0.22)] touch-none"
      >
        {/* Zero-layout-shift tactical drag / swap guidance banner */}
        {(swapMode || dragState?.isDragging) && (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-40 px-2.5 py-1 rounded-[4px] bg-[#191C1A]/95 border border-[#3E9EFF]/60 text-[11px] font-semibold text-[#D9E2EA] whitespace-nowrap shadow-lg">
            {swapMode
              ? swapSourceId
                ? 'Selecione o 2º atleta para concluir a troca'
                : 'Modo Trocar ativo: clique em dois atletas'
              : dragState?.hoverPitchSlotIndex !== null ||
                  dragState?.hoverRosterPlayerId !== null
                ? 'Solte para trocar de posição'
                : freeMode
                  ? 'Arraste livremente pelo gramado para reposicionar'
                  : 'Solte sobre outro atleta para trocar'}
          </div>
        )}
        {/* Subtle Blue UI Ambient Reflections & Hardware Deck Backdrop */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 62% at 50% 42%, rgba(44, 152, 255, 0.20) 0%, rgba(12, 34, 72, 0.34) 48%, rgba(4, 9, 20, 0.96) 86%), radial-gradient(ellipse 42% 38% at 12% 4%, rgba(86, 186, 255, 0.16) 0%, transparent 72%), radial-gradient(ellipse 42% 38% at 88% 4%, rgba(86, 186, 255, 0.16) 0%, transparent 72%), radial-gradient(ellipse 56% 18% at 50% 98%, rgba(48, 168, 255, 0.14) 0%, transparent 75%)',
          }}
          aria-hidden="true"
        />

        {/* Luxury Physical Tactical Board SVG */}
        <svg
          viewBox={`0 0 ${PITCH_VIEWBOX.width} ${PITCH_VIEWBOX.height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full select-none"
          aria-hidden="true"
        >
          <defs>
            {/* Engineered deep matte emerald-jade tactical board surface */}
            <linearGradient
              id="pranchetaBoardSurface"
              x1="600"
              y1={TURF_SLAB.topY}
              x2="600"
              y2={TURF_SLAB.bottomY}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#165C44" />
              <stop offset="46%" stopColor="#104836" />
              <stop offset="100%" stopColor="#0A3427" />
            </linearGradient>

            {/* Alternating tactical stripes with almost invisible contrast */}
            <linearGradient id="pranchetaSubtleStripe" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8BF5CE" stopOpacity="0.042" />
              <stop offset="55%" stopColor="#6CE2B8" stopOpacity="0.032" />
              <stop offset="100%" stopColor="#52C89E" stopOpacity="0.024" />
            </linearGradient>

            {/* Soft blue UI reflection sweeping diagonally from upper interface */}
            <linearGradient id="pranchetaUiReflectionLeft" x1="0%" y1="0%" x2="62%" y2="54%">
              <stop offset="0%" stopColor="#66C6FF" stopOpacity="0.16" />
              <stop offset="32%" stopColor="#3DA4FF" stopOpacity="0.055" />
              <stop offset="100%" stopColor="#3DA4FF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="pranchetaUiReflectionRight" x1="100%" y1="0%" x2="38%" y2="54%">
              <stop offset="0%" stopColor="#66C6FF" stopOpacity="0.15" />
              <stop offset="32%" stopColor="#3DA4FF" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#3DA4FF" stopOpacity="0" />
            </linearGradient>
            {/* Satin diagonal ambient reflection band across upper tactical surface */}
            <linearGradient id="pranchetaSatinSheen" x1="14%" y1="0%" x2="72%" y2="76%">
              <stop offset="0%" stopColor="#7FD6FF" stopOpacity="0" />
              <stop offset="36%" stopColor="#6CC4F5" stopOpacity="0.055" />
              <stop offset="52%" stopColor="#D9E2EA" stopOpacity="0.025" />
              <stop offset="100%" stopColor="#7FD6FF" stopOpacity="0" />
            </linearGradient>

            {/* Subtle center ambient illumination + soft dark vignette around the grass */}
            <radialGradient id="pranchetaBoardVignette" cx="50%" cy="44%" r="58%">
              <stop offset="0%" stopColor="#A6FFE2" stopOpacity="0.09" />
              <stop offset="48%" stopColor="#1A6B52" stopOpacity="0.02" />
              <stop offset="82%" stopColor="#04151D" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#020B14" stopOpacity="0.54" />
            </radialGradient>

            {/* Recessed inner top-edge shadow where surface inlays into the beveled frame */}
            <linearGradient id="pranchetaRecessShadow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0B0D0C" stopOpacity="0.52" />
              <stop offset="6%" stopColor="#0B0D0C" stopOpacity="0.12" />
              <stop offset="16%" stopColor="#0B0D0C" stopOpacity="0" />
              <stop offset="93%" stopColor="#0B0D0C" stopOpacity="0" />
              <stop offset="100%" stopColor="#6CC4F5" stopOpacity="0.14" />
            </linearGradient>

            {/* Machined anodized titanium-navy outer frame */}
            <linearGradient
              id="pranchetaChassisFrame"
              x1="600"
              y1={BOARD_CHASSIS.outerTopY}
              x2="600"
              y2={BOARD_CHASSIS.outerBottomY}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#2A2E2B" />
              <stop offset="14%" stopColor="#1D201E" />
              <stop offset="78%" stopColor="#141716" />
              <stop offset="100%" stopColor="#2A2E2B" />
            </linearGradient>

            {/* Specular rim gradient catching soft blue UI light around the frame */}
            <linearGradient id="pranchetaChassisRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7FD6FF" stopOpacity="0.62" />
              <stop offset="35%" stopColor="#3A3E3B" stopOpacity="0.42" />
              <stop offset="68%" stopColor="#2B67B3" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#7FD6FF" stopOpacity="0.65" />
            </linearGradient>

            {/* Thicker 3D physical base — upper chamfered metallic bevel */}
            <linearGradient id="pranchetaBaseChamfer" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1D201E" />
              <stop offset="22%" stopColor="#333633" />
              <stop offset="50%" stopColor="#4A4E4B" />
              <stop offset="78%" stopColor="#333633" />
              <stop offset="100%" stopColor="#1D201E" />
            </linearGradient>

            {/* Thicker 3D physical base — sculpted front fascia */}
            <linearGradient id="pranchetaBaseFront" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#111412" />
              <stop offset="28%" stopColor="#191C1A" />
              <stop offset="50%" stopColor="#282B28" />
              <stop offset="72%" stopColor="#191C1A" />
              <stop offset="100%" stopColor="#111412" />
            </linearGradient>

            {/* Sleek recessed electric-blue hardware trim light on base front */}
            <linearGradient id="pranchetaTrimLight" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFC53D" stopOpacity="0" />
              <stop offset="20%" stopColor="#FFC53D" stopOpacity="0.72" />
              <stop offset="50%" stopColor="#FFC53D" stopOpacity="0.95" />
              <stop offset="80%" stopColor="#FFC53D" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFC53D" stopOpacity="0" />
            </linearGradient>

            {/* Grounded shadow under the physical table base */}
            <linearGradient id="pranchetaTableShadow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#01050C" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#020A17" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#020A17" stopOpacity="0" />
            </linearGradient>

            {/* Subtle soft blue underglow radiating from the front hardware trim */}
            <radialGradient id="pranchetaBaseUnderglow" cx="50%" cy="0%" r="52%">
              <stop offset="0%" stopColor="#6CC4F5" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#6CC4F5" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#6CC4F5" stopOpacity="0" />
            </radialGradient>

            {/* Ultra-fine matte tactical table grain (engineered surface, not stadium turf) */}
            <filter id="pranchetaMatteGrain" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="1.15 1.45"
                numOctaves="2"
                seed="19"
                result="noise"
              />
              <feColorMatrix
                type="saturate"
                values="0"
                in="noise"
                result="mono"
              />
              <feComponentTransfer in="mono">
                <feFuncA type="linear" slope="0.032" />
              </feComponentTransfer>
            </filter>

            {/* Delicate luminous backlit glow for perfectly crisp white field markings */}
            <filter id="pranchetaLineGlow" x="-4%" y="-4%" width="108%" height="108%">
              <feGaussianBlur stdDeviation="2.1" result="blur" />
            </filter>

            <clipPath id="pranchetaTurfClip">
              <polygon points={PITCH_MARKINGS.turfRecess} />
            </clipPath>
          </defs>

          {/* Grounded table contact shadow + faint blue underglow */}
          <polygon
            points={PITCH_MARKINGS.baseContactShadow}
            fill="url(#pranchetaTableShadow)"
          />
          <ellipse
            cx={600}
            cy={BOARD_CHASSIS.baseFaceY + 3}
            rx={320}
            ry={14}
            fill="url(#pranchetaBaseUnderglow)"
          />

          {/* Thicker 3D Physical Base — sculpted anodized front face */}
          <polygon
            points={PITCH_MARKINGS.baseFrontFace}
            fill="url(#pranchetaBaseFront)"
            stroke="#3A3E3B"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />

          {/* Recessed electric-blue hardware trim accent centered on the thick base */}
          <rect
            x={370}
            y={BOARD_CHASSIS.bevelLipY + 12}
            width={460}
            height={2.6}
            rx={1.3}
            fill="url(#pranchetaTrimLight)"
          />
          <line
            x1={BOARD_CHASSIS.outerBottomLeftX + BOARD_CHASSIS.baseInsetX}
            y1={BOARD_CHASSIS.baseFaceY}
            x2={BOARD_CHASSIS.outerBottomRightX - BOARD_CHASSIS.baseInsetX}
            y2={BOARD_CHASSIS.baseFaceY}
            stroke="#FFC53D"
            strokeOpacity="0.22"
            strokeWidth="1"
          />

          {/* Thicker 3D Physical Base — upper chamfered metallic bevel */}
          <polygon
            points={PITCH_MARKINGS.baseChamfer}
            fill="url(#pranchetaBaseChamfer)"
          />

          {/* Outer Machined Beveled Chassis Frame */}
          <polygon
            points={PITCH_MARKINGS.chassisOuter}
            fill="url(#pranchetaChassisFrame)"
            stroke="url(#pranchetaChassisRim)"
            strokeWidth="1.7"
          />

          {/* Machined angled side bevel catch-lights (left & right outer edges) */}
          <line
            x1={BOARD_CHASSIS.outerTopLeftX + 7}
            y1={BOARD_CHASSIS.outerTopY + 5}
            x2={BOARD_CHASSIS.outerBottomLeftX + 9}
            y2={BOARD_CHASSIS.outerBottomY - 5}
            stroke="#7FD6FF"
            strokeOpacity="0.26"
            strokeWidth="1.1"
          />
          <line
            x1={BOARD_CHASSIS.outerTopRightX - 7}
            y1={BOARD_CHASSIS.outerTopY + 5}
            x2={BOARD_CHASSIS.outerBottomRightX - 9}
            y2={BOARD_CHASSIS.outerBottomY - 5}
            stroke="#7FD6FF"
            strokeOpacity="0.26"
            strokeWidth="1.1"
          />

          {/* Crisp specular top-front bevel edge highlight */}
          <line
            x1={BOARD_CHASSIS.outerBottomLeftX + 1}
            y1={BOARD_CHASSIS.outerBottomY}
            x2={BOARD_CHASSIS.outerBottomRightX - 1}
            y2={BOARD_CHASSIS.outerBottomY}
            stroke="#6CC4F5"
            strokeOpacity="0.62"
            strokeWidth="1.5"
          />
          <line
            x1={BOARD_CHASSIS.outerBottomLeftX + 3}
            y1={BOARD_CHASSIS.bevelLipY}
            x2={BOARD_CHASSIS.outerBottomRightX - 3}
            y2={BOARD_CHASSIS.bevelLipY}
            stroke="#0B0D0C"
            strokeOpacity="0.88"
            strokeWidth="1.3"
          />

          {/* Recessed Luxury Tactical Surface */}
          <g clipPath="url(#pranchetaTurfClip)">
            {/* Engineered deep matte emerald-jade plane */}
            <polygon
              points={PITCH_MARKINGS.turfRecess}
              fill="url(#pranchetaBoardSurface)"
            />

            {/* 12 Alternating Perspective Stripes with Almost Invisible Variation */}
            {MOW_STRIPES.map((idx) =>
              idx % 2 === 0 ? (
                <polygon
                  key={idx}
                  points={getTurfStripePolygon(idx, MOW_STRIPES.length)}
                  fill="url(#pranchetaSubtleStripe)"
                />
              ) : null,
            )}

            {/* Ultra-fine matte tactical table grain */}
            {/* Durante o arrasto o grain (feTurbulence + blend) é desligado:
                repintar esse filtro a cada frame pesava nos cantos da mesa.
                Parado, o visual fica idêntico. */}
            {!dragState?.isDragging && (
              <rect
                x={0}
                y={0}
                width={PITCH_VIEWBOX.width}
                height={PITCH_VIEWBOX.height}
                filter="url(#pranchetaMatteGrain)"
                style={{ mixBlendMode: 'overlay' }}
              />
            )}

            {/* Soft blue reflections from the surrounding UI */}
            <polygon
              points={PITCH_MARKINGS.turfRecess}
              fill="url(#pranchetaUiReflectionLeft)"
            />
            <polygon
              points={PITCH_MARKINGS.turfRecess}
              fill="url(#pranchetaUiReflectionRight)"
            />
            <polygon
              points={PITCH_MARKINGS.turfRecess}
              fill="url(#pranchetaSatinSheen)"
            />

            {/* Soft ambient center glow + perimeter vignette around the surface */}
            <polygon
              points={PITCH_MARKINGS.turfRecess}
              fill="url(#pranchetaBoardVignette)"
            />

            {/* Physical inlay recess shadow along inner frame edges */}
            <polygon
              points={PITCH_MARKINGS.turfRecess}
              fill="url(#pranchetaRecessShadow)"
            />

            {/* Optional 9-Zone Tactical Overlay (Toggled by 'Zonas' button) */}
            {showZones && (
              <g stroke="#6CD6FF" strokeOpacity="0.48" strokeWidth="1.2" strokeDasharray="6 6">
                {PITCH_MARKINGS.zoneLines.map(([a, b], i) => (
                  <line key={`zline-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                ))}
                <g
                  fill="#D9E2EA"
                  fillOpacity="0.78"
                  stroke="none"
                  fontSize="13.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  textAnchor="middle"
                >
                  {PITCH_MARKINGS.zoneLabels.map((lbl) => (
                    <text key={lbl.text} x={lbl.pt.x} y={lbl.pt.y}>
                      {lbl.text}
                    </text>
                  ))}
                </g>
              </g>
            )}

            {/* Precision tactical board touchline scale micro-ticks */}
            <g stroke="#8FD8FF" strokeOpacity="0.42" strokeWidth="1.25" strokeLinecap="round">
              {PITCH_MARKINGS.boardTicks.map(([a, b], i) => (
                <line key={`tick-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              ))}
            </g>

            {/* Slight luminous backlit glow pass behind crisp white field markings */}
            <g
              filter="url(#pranchetaLineGlow)"
              stroke="#78D8FF"
              strokeOpacity="0.32"
              fill="none"
              strokeWidth="3.2"
              strokeLinejoin="miter"
              strokeLinecap="round"
            >
              <polygon points={PITCH_MARKINGS.touchline} />
              <line
                x1={PITCH_MARKINGS.halfwayLeft.x}
                y1={PITCH_MARKINGS.halfwayLeft.y}
                x2={PITCH_MARKINGS.halfwayRight.x}
                y2={PITCH_MARKINGS.halfwayRight.y}
              />
              <path d={PITCH_MARKINGS.centerCircle} />
              <polygon points={PITCH_MARKINGS.topPenaltyBox} />
              <polygon points={PITCH_MARKINGS.topGoalArea} />
              <path d={PITCH_MARKINGS.topPenaltyArc} />
              <polygon points={PITCH_MARKINGS.bottomPenaltyBox} />
              <polygon points={PITCH_MARKINGS.bottomGoalArea} />
              <path d={PITCH_MARKINGS.bottomPenaltyArc} />
            </g>

            {/* Perfectly Crisp Pure-White Tactical Field Markings */}
            <g
              stroke="#F7FCFF"
              strokeOpacity="0.93"
              fill="none"
              strokeWidth="1.45"
              strokeLinejoin="miter"
              strokeLinecap="round"
            >
              {/* Clean outer touchlines */}
              <polygon points={PITCH_MARKINGS.touchline} />

              {/* Subtle architectural goal mouth indicators */}
              <polygon
                points={PITCH_MARKINGS.topGoalMouth}
                strokeOpacity="0.46"
                strokeWidth="1.15"
              />
              <polygon
                points={PITCH_MARKINGS.bottomGoalMouth}
                strokeOpacity="0.52"
                strokeWidth="1.2"
              />

              {/* Halfway line, compact center circle & center spot */}
              <line
                x1={PITCH_MARKINGS.halfwayLeft.x}
                y1={PITCH_MARKINGS.halfwayLeft.y}
                x2={PITCH_MARKINGS.halfwayRight.x}
                y2={PITCH_MARKINGS.halfwayRight.y}
              />
              <path d={PITCH_MARKINGS.centerCircle} />
              <circle
                cx={PITCH_MARKINGS.centerSpot.x}
                cy={PITCH_MARKINGS.centerSpot.y}
                r="2.6"
                fill="#F7FCFF"
                stroke="none"
              />

              {/* Far (Top) Penalty Area, 6-Yard Goal Area, Spot & Arc */}
              <polygon points={PITCH_MARKINGS.topPenaltyBox} />
              <polygon points={PITCH_MARKINGS.topGoalArea} />
              <circle
                cx={PITCH_MARKINGS.topPenaltySpot.x}
                cy={PITCH_MARKINGS.topPenaltySpot.y}
                r="2.2"
                fill="#F7FCFF"
                stroke="none"
              />
              <path d={PITCH_MARKINGS.topPenaltyArc} />

              {/* Near (Bottom) Penalty Area, 6-Yard Goal Area, Spot & Arc */}
              <polygon points={PITCH_MARKINGS.bottomPenaltyBox} />
              <polygon points={PITCH_MARKINGS.bottomGoalArea} />
              <circle
                cx={PITCH_MARKINGS.bottomPenaltySpot.x}
                cy={PITCH_MARKINGS.bottomPenaltySpot.y}
                r="2.6"
                fill="#F7FCFF"
                stroke="none"
              />
              <path d={PITCH_MARKINGS.bottomPenaltyArc} />

              {/* Crisp Corner Quadrant Arcs */}
              {PITCH_MARKINGS.cornerArcs.map((d, idx) => (
                <path key={`corner-${idx}`} d={d} strokeWidth="1.3" />
              ))}
            </g>
          </g>

          {/* Crisp recessed inlay seam between chassis frame and tactical surface */}
          <polygon
            points={PITCH_MARKINGS.turfRecess}
            fill="none"
            stroke="#0B0D0C"
            strokeOpacity="0.72"
            strokeWidth="2.1"
          />
          <polygon
            points={PITCH_MARKINGS.turfRecess}
            fill="none"
            stroke="#7FD6FF"
            strokeOpacity="0.22"
            strokeWidth="0.9"
          />
        </svg>

        {/* Live Chemistry Connections, Duty Movement Arrows & Active Drag Guide */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
          aria-hidden="true"
        >
          {/* Chemistry Synergy Links (follow dragged players live!) */}
          {report.synergyLinks.map((link) => {
            const aLogical = getLiveSlotCoord(link.fromSlotIndex);
            const bLogical = getLiveSlotCoord(link.toSlotIndex);
            const a = pitchPctToDisplayPct(aLogical.x, aLogical.y);
            const b = pitchPctToDisplayPct(bLogical.x, bLogical.y);
            if (!a || !b) return null;
            return (
              <line
                key={`${link.fromSlotIndex}-${link.toSlotIndex}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={link.strength === 'strong' ? '#38F29A' : '#6CC4F5'}
                strokeOpacity={link.strength === 'strong' ? '0.42' : '0.32'}
                strokeWidth="0.4"
                strokeDasharray="1.2 0.8"
              />
            );
          })}

          {/* Drag Anchor Tether showing origin -> new position during free move */}
          {isPitchDragging &&
            dragState &&
            dragState.sourceSlotIndex !== null &&
            dragState.pitchPoint &&
            dragState.hoverPitchSlotIndex === null &&
            freeMode && (
              <line
                x1={pitchPctToDisplayPct(formation.slots[dragState.sourceSlotIndex].x, formation.slots[dragState.sourceSlotIndex].y).x}
                y1={pitchPctToDisplayPct(formation.slots[dragState.sourceSlotIndex].x, formation.slots[dragState.sourceSlotIndex].y).y}
                x2={pitchPctToDisplayPct(dragState.pitchPoint.x, dragState.pitchPoint.y).x}
                y2={pitchPctToDisplayPct(dragState.pitchPoint.x, dragState.pitchPoint.y).y}
                stroke="#6CC4F5"
                strokeOpacity="0.7"
                strokeWidth="0.45"
                strokeDasharray="1.4 0.8"
              />
            )}

          {/* Tactical Duty Movement Vectors (ATQ forward arrow) */}
          {formation.slots.map((slot, idx) => {
            const p = starters[idx];
            if (!p || slot.sector === 'GK') return null;
            const liveLogical = getLiveSlotCoord(idx);
            const live = pitchPctToDisplayPct(liveLogical.x, liveLogical.y);
            if (p.duty === 'ATQ') {
              return (
                <line
                  key={`vec-${slot.index}`}
                  x1={live.x}
                  y1={live.y - 6}
                  x2={live.x}
                  y2={Math.max(4, live.y - 12)}
                  stroke="#6CC4F5"
                  strokeOpacity="0.55"
                  strokeWidth="0.42"
                />
              );
            }
            return null;
          })}
        </svg>

        {/* Origin Shadow Footprint when dragging a player freely */}
        {isPitchDragging &&
          dragState &&
          dragState.sourceSlotIndex !== null &&
          freeMode && (
            <div
              aria-hidden="true"
              style={{
                left: `${pitchPctToDisplayPct(formation.slots[dragState.sourceSlotIndex].x, formation.slots[dragState.sourceSlotIndex].y).x}%`,
                top: `${pitchPctToDisplayPct(formation.slots[dragState.sourceSlotIndex].x, formation.slots[dragState.sourceSlotIndex].y).y}%`,
              }}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 w-[88px] h-[54px] rounded-[5px] border border-dashed border-[#6CC4F5]/60 bg-[#282B28]/35"
            />
          )}

        {/* 11 PREMIUM TACTICAL PLAYER MARKERS (NO simple circles!) */}
        <div data-testid="prancheta-pitch-markers" className="absolute inset-0 z-20">
          {formation.slots.map((slot, idx) => {
            const player = starters[idx];
            if (!player) return null;

            const isThisBeingDragged =
              isPitchDragging &&
              dragState?.sourceSlotIndex === slot.index &&
              dragState.pitchPoint !== null;
            const isHoverSwapTarget =
              Boolean(dragState?.isDragging) &&
              dragState?.hoverPitchSlotIndex === slot.index;

            const liveX = isThisBeingDragged
              ? dragState!.pitchPoint!.x
              : slot.x;
            const liveY = isThisBeingDragged
              ? dragState!.pitchPoint!.y
              : slot.y;
            // Converte a coordenada lógica (%) para o % do container através
            // da mesma projeção 3D das marcações: o card cai no gramado
            // exatamente onde o ponteiro está.
            const display = pitchPctToDisplayPct(liveX, liveY);
            const displayX = display.x;
            const displayY = display.y;

            const liveMeta =
              isThisBeingDragged && freeMode && !isHoverSwapTarget
                ? inferTacticalSlotFromPoint(
                    liveX,
                    liveY,
                    slot.index === 0 || slot.sector === 'GK',
                  )
                : { label: slot.label, sector: slot.sector };

            const isSelected = player.id === selectedPlayerId;
            const isCaptain = player.id === captainId;
            const isSwapOrigin = swapSourceId === player.id;
            const sectorColor = SECTOR_STRIPE[liveMeta.sector];

            return (
              <div
                key={slot.index}
                data-slot-index={slot.index}
                style={{
                  left: `${displayX}%`,
                  top: `${displayY}%`,
                  // Card arrastado em camada própria: movimento vira só
                  // composição (transform), sem repintar sombras/blur.
                  willChange: isThisBeingDragged ? 'transform' : undefined,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isThisBeingDragged
                    ? 'z-40 transition-none'
                    : isHoverSwapTarget || isSelected
                      ? 'z-30 transition-[transform,left,top] duration-150'
                      : 'z-20 transition-[transform,left,top] duration-300 ease-out'
                }`}
              >
                {/* Swap Target Callout */}
                {isHoverSwapTarget && (
                  <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-[3px] bg-[#F5C542] text-[#1A1202] text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap shadow-md">
                    Trocar
                  </div>
                )}

                {/* Grounded tactical board contact shadow pad (seats cards on the board surface) */}
                <div
                  className="pointer-events-none absolute left-1/2 -bottom-1 -translate-x-1/2 w-[86px] h-[10px] rounded-full bg-[#020812]/75 blur-[3px]"
                  aria-hidden="true"
                />

                {/* Ground selection halo */}
                {(isSelected || isThisBeingDragged) && !isHoverSwapTarget && (
                  <div
                    className="pointer-events-none absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-[96px] h-[16px] rounded-full bg-[#2EA8FF]/35 border border-[#6AD4FF] shadow-[0_0_20px_rgba(46,168,255,0.8)]"
                    aria-hidden="true"
                  />
                )}

                <button
                  type="button"
                  data-testid={`pitch-marker-${player.id}`}
                  aria-pressed={isSelected}
                  aria-label={`${player.name}, ${liveMeta.label}, GER ${player.ovr}${
                    isCaptain ? ', Capitão' : ''
                  }`}
                  onPointerDown={(e) => onStartPitchDrag(player, slot.index, e)}
                  onClick={() => onSelectStarter(player)}
                  className={`relative w-[96px] xl:w-[104px] rounded-[5px] text-left transition-transform duration-150 touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC53D] ${
                    isThisBeingDragged
                      ? 'cursor-grabbing -translate-y-2 scale-[1.09] ring-[2px] ring-[#7FE0FF] shadow-[0_18px_32px_rgba(0,0,0,0.82),0_0_26px_rgba(52,184,255,0.75)]'
                      : isHoverSwapTarget
                        ? 'cursor-grab scale-[1.07] ring-[2px] ring-[#F5C542] shadow-[0_12px_24px_rgba(0,0,0,0.75),0_0_18px_rgba(245,197,66,0.55)]'
                        : isSelected
                          ? 'cursor-grab -translate-y-1 scale-[1.06] ring-[2px] ring-[#4CC4FF] shadow-[0_12px_24px_rgba(0,0,0,0.72),0_0_20px_rgba(44,160,255,0.55)]'
                          : isSwapOrigin
                            ? 'cursor-grab -translate-y-0.5 scale-[1.03] ring-[2px] ring-[#F5C542] shadow-[0_10px_20px_rgba(0,0,0,0.68)]'
                            : 'cursor-grab ring-1 ring-white/20 hover:ring-[#FFC53D] hover:-translate-y-0.5 shadow-[0_8px_18px_rgba(0,0,0,0.6)]'
                  }`}
                >
                  {/* Upper dark broadcast kit frame */}
                  <div
                    className={`relative rounded-t-[5px] px-1.5 pt-1 pb-0.5 ${
                      isHoverSwapTarget
                        ? 'bg-[#3B2E0D]'
                        : isSelected || isThisBeingDragged
                          ? 'bg-[#12377A]'
                          : 'bg-[#0A1833]'
                    }`}
                  >
                    {/* Position sector keyline across top */}
                    <div
                      className="absolute inset-x-0 top-0 h-[2px] rounded-t-[5px]"
                      style={{ backgroundColor: sectorColor }}
                      aria-hidden="true"
                    />

                    <div className="flex items-center justify-between gap-1">
                      <div className="flex flex-col leading-none">
                        <span className="font-display text-[16px] font-bold text-white tabular-nums leading-none">
                          {player.ovr}
                        </span>
                        <span
                          className={`mt-0.5 px-1 py-[1px] rounded-[2px] text-[8.5px] font-bold tracking-wider leading-none text-center ${SECTOR_TAG_CLASS[liveMeta.sector]}`}
                        >
                          {liveMeta.label}
                        </span>
                      </div>

                      <TacticalShirtIcon
                        number={player.number}
                        isGk={liveMeta.sector === 'GK'}
                        sectorColor={sectorColor}
                      />

                      <div className="flex flex-col items-end justify-between self-stretch">
                        {isCaptain ? (
                          <span
                            title="Capitão"
                            className="w-[15px] h-[15px] rounded-[3px] bg-[#F5C238] text-[#1A1202] font-display text-[11px] font-extrabold flex items-center justify-center leading-none"
                          >
                            C
                          </span>
                        ) : (
                          <span className="text-[8.5px] font-mono-tabular font-bold text-sky-300/80">
                            {player.duty}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Crisp White Broadcast Nameplate */}
                  <div className="bg-white px-1.5 py-[2px] text-center">
                    <span className="block font-display text-[12px] font-bold uppercase tracking-[0.02em] text-[#081326] truncate leading-tight">
                      {player.name}
                    </span>
                  </div>

                  {/* Condition Bar */}
                  <div className="h-[4px] w-full bg-[#060E1E] rounded-b-[5px] overflow-hidden p-[0.5px]">
                    <div
                      className="h-full rounded-[2px]"
                      style={{
                        width: `${player.condition}%`,
                        backgroundColor: getConditionColor(player.condition),
                      }}
                    />
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

// Memo: durante o arrasto só re-renderiza quando dragState muda de fato
// (throttle via rAF na tela); painéis irmãos não acompanham o cursor.
export const HeroTacticalPitch = React.memo(HeroTacticalPitchImpl);
