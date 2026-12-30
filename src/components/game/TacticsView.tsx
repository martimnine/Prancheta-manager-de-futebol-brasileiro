import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_CM16_INSTRUCTIONS,
  PLAYER_ROLES_BY_POSITION,
  buildOppositionScoutReport,
  computeCm16TacticalOverview,
  computeRoleSuitability,
  getDefaultRoleForPosition,
  getRoleDefById,
} from '../../game/cm16Systems';
import { buildTacticsIdentityStory } from '../../game/careerNarrativeEngine';
import { computeStandings, evaluateClubTacticalStrength } from '../../game/matchEngine';
import { computeClubPitchPartnerships } from '../../game/pranchetaProEngine';
import {
  CORNER_ATTACK_OPTIONS,
  FREE_KICK_ATTACK_OPTIONS,
  SET_PIECE_DEFENSE_OPTIONS,
  computeSetPieceModifiers,
  resolveClubSetPieceTactics,
} from '../../game/setPieceTactics';
import { getNextUserFixture, getUserClub } from '../../game/simulationLoop';
import { computeTouchRadii } from '../../game/tacticsTouchTargets';
import type {
  Cm16TeamInstructions,
  CornerAttackRoutine,
  CustomTacticSlot,
  DefensiveLine,
  FieldWidth,
  FormationId,
  FreeKickAttackRoutine,
  GameState,
  MatchTempo,
  Mentality,
  Player,
  PlayerDuty,
  PlayerPosition,
  Pressing,
  SetPieceDefenseMarking,
  SetPieceTactics,
  SlotRoleAssignment,
  TacticalStyle,
} from '../../game/types';
import { POSITION_LABEL_PT, getPositionFitScore } from '../../game/worldGenerator';
import {
  FORMATION_PITCH_COORDS,
  SIM_FORMATION_SLOTS,
  buildPresetCustomSlots,
  computePitchZoneOccupancy,
  findPrimaryOccupantForZone,
  formatPitchSectorHeader,
  getSimPositionGroup,
  inferRoleFromPitchCoords,
  type PitchZoneId,
} from '../../sim';
import {
  AlertCircleIcon,
  AutoPickIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FreeMoveIcon,
  PitchZonesIcon,
  ResumeCycleIcon,
  SlidersControlIcon,
  SwapNodesIcon,
} from './PranchetaIcons';
import { TacticalPitchSideTable } from './TacticalPitchSideTable';
import { TacticalZoneOverlay, TacticalZoneReadout } from './TacticalZoneBoard';
import { StateButton, StatusPill } from '../ui/PranchetaUI';

interface TacticsViewProps {
  state: GameState;
  onUpdateTactics: (patch: {
    formation?: FormationId;
    customSlots?: CustomTacticSlot[] | null;
    slotRoles?: Record<number, SlotRoleAssignment>;
    teamInstructions?: Cm16TeamInstructions;
    mentality?: Mentality;
    pressing?: Pressing;
    tacticalStyle?: TacticalStyle;
    defensiveLine?: DefensiveLine;
    tempo?: MatchTempo;
    width?: FieldWidth;
    captainId?: string | null;
    penaltyTakerId?: string | null;
    freeKickTakerId?: string | null;
    cornerTakerId?: string | null;
    setPieceTactics?: SetPieceTactics;
    autoPick?: boolean;
  }) => void;
  onSwapPlayers: (playerIdA: string, playerIdB: string) => void;
}

const DUTY_LABEL_PT: Record<PlayerDuty, string> = {
  defender: 'Defender',
  apoiar: 'Apoiar',
  atacar: 'Atacar',
};

const DUTY_SHORT_PT: Record<PlayerDuty, string> = {
  defender: 'DEF',
  apoiar: 'APO',
  atacar: 'ATQ',
};

const ALL_FORMATIONS: FormationId[] = [
  '4-3-3',
  '4-4-2',
  '3-5-2',
  '4-2-3-1',
  '5-4-1',
  '4-1-4-1',
  '3-4-3',
  '3-2-4-1',
  '4-2-2-2',
  '4-3-2-1',
];

type DefenseBuildUpMode = 'curto' | 'equilibrado' | 'direto';
type FullbackSupportMode = 'ficar_atras' | 'equilibrado' | 'subir_juntos';
type SetPiecePostureMode = 'mista' | 'zona' | 'individual';
type OffensiveTransitionMode = 'contra_rapido' | 'equilibrada' | 'armacao_lenta';

interface ExtraGameInstructions {
  defenseBuildUp: DefenseBuildUpMode;
  fullbackSupport: FullbackSupportMode;
  setPiecePosture: SetPiecePostureMode;
  offensiveTransition: OffensiveTransitionMode;
}

const DEFAULT_EXTRA_GAME_INSTRUCTIONS: ExtraGameInstructions = {
  defenseBuildUp: 'curto',
  fullbackSupport: 'equilibrado',
  setPiecePosture: 'mista',
  offensiveTransition: 'equilibrada',
};

function loadExtraGameInstructions(clubId: string): ExtraGameInstructions {
  try {
    const raw = window.localStorage.getItem(`prancheta_extra_tactics_${clubId}`);
    if (!raw) return DEFAULT_EXTRA_GAME_INSTRUCTIONS;
    const parsed = JSON.parse(raw) as Partial<ExtraGameInstructions>;
    return {
      defenseBuildUp: parsed.defenseBuildUp ?? DEFAULT_EXTRA_GAME_INSTRUCTIONS.defenseBuildUp,
      fullbackSupport: parsed.fullbackSupport ?? DEFAULT_EXTRA_GAME_INSTRUCTIONS.fullbackSupport,
      setPiecePosture: parsed.setPiecePosture ?? DEFAULT_EXTRA_GAME_INSTRUCTIONS.setPiecePosture,
      offensiveTransition:
        parsed.offensiveTransition ?? DEFAULT_EXTRA_GAME_INSTRUCTIONS.offensiveTransition,
    };
  } catch {
    return DEFAULT_EXTRA_GAME_INSTRUCTIONS;
  }
}

function clampSvgX(x: number): number {
  return Math.max(48, Math.min(712, Math.round(x)));
}

function clampSvgY(y: number): number {
  return Math.max(42, Math.min(416, Math.round(y)));
}

function detectMobileLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth > window.innerHeight && window.innerHeight <= 540;
}

function detectDesktopThreeCol(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth >= 1200 && window.innerHeight >= 600;
}

function getTacticsOvrPillClasses(ovr: number): string {
  if (ovr >= 80) {
    return 'border-[#22C55E]/50 bg-[#16A34A]/25 text-[#4ADE80]';
  }
  if (ovr >= 72) {
    return 'border-[#84CC16]/50 bg-[#65A30D]/25 text-[#BEF264]';
  }
  if (ovr >= 65) {
    return 'border-[#F59E0B]/50 bg-[#D97706]/25 text-[#FCD34D]';
  }
  return 'border-[#EF4444]/50 bg-[#DC2626]/25 text-[#FCA5A5]';
}

function getTacticsPosPillClasses(pos: PlayerPosition): string {
  if (pos === 'GK') return 'border-[#F59E0B]/40 bg-[#F59E0B]/18 text-[#FCD34D]';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') {
    return 'border-[#3B82F6]/40 bg-[#3B82F6]/18 text-[#93C5FD]';
  }
  if (pos === 'DM' || pos === 'CM') {
    return 'border-[#06B6D4]/40 bg-[#06B6D4]/18 text-[#67E8F9]';
  }
  if (pos === 'AM') return 'border-[#A855F7]/40 bg-[#A855F7]/20 text-[#D8B4FE]';
  if (pos === 'LW' || pos === 'RW') {
    return 'border-[#10B981]/40 bg-[#10B981]/18 text-[#6EE7B7]';
  }
  return 'border-[#F43F5E]/40 bg-[#F43F5E]/18 text-[#FDA4AF]';
}

function getConditionColor(stamina: number): string {
  if (stamina >= 80) return '#22C55E';
  if (stamina >= 70) return '#84CC16';
  if (stamina >= 55) return '#F59E0B';
  return '#EF4444';
}

function getFamiliarityColor(pct: number): string {
  if (pct >= 80) return '#4ADE80';
  if (pct >= 65) return '#FCD34D';
  return '#F87171';
}

export function TacticsView({ state, onUpdateTactics, onSwapPlayers }: TacticsViewProps) {
  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const oppClub = nextFix
    ? state.clubs.find(
        (c) =>
          c.id === (nextFix.homeClubId === userClub.id ? nextFix.awayClubId : nextFix.homeClubId)
      )
    : null;

  const [isLandscapeCompact, setIsLandscapeCompact] = useState<boolean>(() =>
    detectMobileLandscape()
  );
  const [isDesktopThreeCol, setIsDesktopThreeCol] = useState<boolean>(() =>
    detectDesktopThreeCol()
  );
  const [landscapeSideTab, setLandscapeSideTab] = useState<'titulares' | 'banco' | 'instrucoes'>(
    'titulares'
  );
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [inspectedSlotIdx, setInspectedSlotIdx] = useState<number>(10);
  const [confirmNotice, setConfirmNotice] = useState<string | null>(null);
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [boardMode, setBoardMode] = useState<'swap' | 'free'>(
    userClub.customSlots && userClub.customSlots.length === 11 ? 'free' : 'swap'
  );
  const [showInstructionsDrawer, setShowInstructionsDrawer] = useState<boolean>(false);
  const [showZones, setShowZones] = useState<boolean>(true);
  const [selectedZoneId, setSelectedZoneId] = useState<PitchZoneId | null>(null);
  const [extraInstructions, setExtraInstructions] = useState<ExtraGameInstructions>(() =>
    loadExtraGameInstructions(userClub.id)
  );

  useEffect(() => {
    const updateViewport = () => {
      setIsLandscapeCompact(detectMobileLandscape());
      setIsDesktopThreeCol(detectDesktopThreeCol());
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  useEffect(() => {
    setExtraInstructions(loadExtraGameInstructions(userClub.id));
  }, [userClub.id]);

  const updateExtraInstructions = (patch: Partial<ExtraGameInstructions>) => {
    setExtraInstructions((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(
          `prancheta_extra_tactics_${userClub.id}`,
          JSON.stringify(next)
        );
      } catch {
        // ignore storage quota or private mode errors
      }
      return next;
    });
  };
  const [draftCustomSlots, setDraftCustomSlots] = useState<CustomTacticSlot[] | null>(null);
  const [pitchDragState, setPitchDragState] = useState<{
    pointerId: number;
    mode: 'swap' | 'free';
    slotIndex: number;
    playerId: string;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    moved: boolean;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const activeSlots: CustomTacticSlot[] = useMemo(() => {
    if (draftCustomSlots && draftCustomSlots.length === 11) {
      return draftCustomSlots;
    }
    if (Array.isArray(userClub.customSlots) && userClub.customSlots.length === 11) {
      return userClub.customSlots;
    }
    return buildPresetCustomSlots(userClub.formation);
  }, [draftCustomSlots, userClub.customSlots, userClub.formation]);

  const isCustomActive =
    Boolean(draftCustomSlots) ||
    (Array.isArray(userClub.customSlots) && userClub.customSlots.length === 11);

  const starters = useMemo(
    () =>
      userClub.startingIds
        .map((id) => userClub.players.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p)),
    [userClub.players, userClub.startingIds]
  );

  const starterIdSet = new Set(starters.map((s) => s.id));
  const bench = userClub.players
    .filter((p) => !starterIdSet.has(p.id))
    .sort((a, b) => b.overall - a.overall);

  const blockedStarters = starters.filter(
    (p) => p.injuredDays > 0 || p.suspensionMatches > 0
  );
  const effectiveClub = useMemo(
    () => (draftCustomSlots ? { ...userClub, customSlots: draftCustomSlots } : userClub),
    [draftCustomSlots, userClub]
  );
  const strength = evaluateClubTacticalStrength(effectiveClub, true);
  const cm16Overview = useMemo(() => computeCm16TacticalOverview(effectiveClub), [effectiveClub]);
  const tacticsStory = useMemo(() => buildTacticsIdentityStory(effectiveClub), [effectiveClub]);
  const nextOpponentScout = useMemo(() => {
    if (!nextFix || !oppClub) return null;
    const standings = computeStandings(
      state.clubs,
      state.fixtures,
      nextFix.competitionId ?? state.leagueId,
      state.competitions
    );
    return buildOppositionScoutReport(effectiveClub, oppClub, standings);
  }, [
    nextFix,
    oppClub,
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions,
    effectiveClub,
  ]);
  const instructions: Cm16TeamInstructions = useMemo(
    () => ({ ...DEFAULT_CM16_INSTRUCTIONS, ...(userClub.teamInstructions ?? {}) }),
    [userClub.teamInstructions]
  );

  const safeInspectedIdx = Math.max(0, Math.min(starters.length - 1, inspectedSlotIdx));
  const inspectedStarter = starters[safeInspectedIdx];
  const inspectedSlotPos: PlayerPosition =
    activeSlots[safeInspectedIdx]?.role ?? inspectedStarter?.position ?? 'ST';
  const inspectedAssignment: SlotRoleAssignment =
    userClub.slotRoles?.[safeInspectedIdx] ?? getDefaultRoleForPosition(inspectedSlotPos);
  const inspectedRoleDef = getRoleDefById(inspectedAssignment.roleId, inspectedSlotPos);
  const inspectedRoleOptions = PLAYER_ROLES_BY_POSITION[inspectedSlotPos] ?? PLAYER_ROLES_BY_POSITION.CM;
  const inspectedSuitability = inspectedStarter
    ? computeRoleSuitability(inspectedStarter, inspectedRoleDef.id, inspectedSlotPos)
    : 75;

  const updateSlotRole = (slotIndex: number, roleId: string, duty: PlayerDuty) => {
    const nextRoles: Record<number, SlotRoleAssignment> = {
      ...(userClub.slotRoles ?? {}),
      [slotIndex]: { roleId, duty },
    };
    onUpdateTactics({ slotRoles: nextRoles });
  };

  const updateTeamInstruction = (patch: Partial<Cm16TeamInstructions>) => {
    onUpdateTactics({ teamInstructions: { ...instructions, ...patch } });
  };

  const sectorCount = useMemo(() => {
    let def = 0;
    let mid = 0;
    let fwd = 0;
    activeSlots.forEach((s) => {
      const grp = getSimPositionGroup(s.role);
      if (grp === 'DEF') def++;
      else if (grp === 'MID') mid++;
      else if (grp === 'FWD') fwd++;
    });
    return { def, mid, fwd };
  }, [activeSlots]);

  const zoneOccupancy = useMemo(
    () => computePitchZoneOccupancy(userClub.formation, activeSlots, userClub.startingIds),
    [activeSlots, userClub.formation, userClub.startingIds]
  );

  const touchRadii = useMemo(() => computeTouchRadii(activeSlots), [activeSlots]);

  const handleSelectZone = (zoneId: PitchZoneId) => {
    setSelectedZoneId(zoneId);
    const occupant = findPrimaryOccupantForZone(zoneOccupancy, zoneId);
    if (occupant) setInspectedSlotIdx(occupant.slotIndex);
    if (selectedPlayerId && occupant?.playerId && selectedPlayerId !== occupant.playerId) {
      trySwapWithGuard(selectedPlayerId, occupant.playerId);
      setSelectedPlayerId(null);
    }
  };

  const handleDropPlayerOnZone = (zoneId: PitchZoneId, playerId: string) => {
    const occupant = findPrimaryOccupantForZone(zoneOccupancy, zoneId);
    setSelectedZoneId(zoneId);
    if (occupant) setInspectedSlotIdx(occupant.slotIndex);
    if (occupant?.playerId && occupant.playerId !== playerId) {
      trySwapWithGuard(playerId, occupant.playerId);
      setSelectedPlayerId(null);
    } else if (!occupant) {
      setConfirmNotice('Esta zona está vazia. Troque um titular de uma zona vizinha ou use a prancheta livre.');
    }
  };

  const clientToSvgCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 380, y: 230 };
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 380, y: 230 };
    const x = ((clientX - rect.left) / rect.width) * 760;
    const y = ((clientY - rect.top) / rect.height) * 460;
    return { x: clampSvgX(x), y: clampSvgY(y) };
  };

  const trySwapWithGuard = (idA: string, idB: string) => {
    if (idA === idB) return;
    const pA = userClub.players.find((p) => p.id === idA);
    const pB = userClub.players.find((p) => p.id === idB);
    if (!pA || !pB) return;
    const isBlocked = (p: Player) => p.injuredDays > 0 || p.suspensionMatches > 0 || Boolean(p.loanedOut);
    const aIsStarter = starterIdSet.has(idA);
    const bIsStarter = starterIdSet.has(idB);

    if ((aIsStarter && !bIsStarter && isBlocked(pB)) || (bIsStarter && !aIsStarter && isBlocked(pA))) {
      const blockedPlayer = isBlocked(pB) ? pB : pA;
      setConfirmNotice(
        `${blockedPlayer.shortName} está ${
          blockedPlayer.injuredDays > 0 ? 'lesionado' : 'suspenso'
        } e não pode assumir vaga titular.`
      );
      return;
    }
    setConfirmNotice(null);
    onSwapPlayers(idA, idB);
  };

  const handleSelectOrSwap = (playerId: string) => {
    setConfirmNotice(null);
    if (!selectedPlayerId) {
      setSelectedPlayerId(playerId);
      return;
    }
    if (selectedPlayerId !== playerId) {
      trySwapWithGuard(selectedPlayerId, playerId);
    }
    setSelectedPlayerId(null);
  };

  const handleConfirmLineup = () => {
    if (blockedStarters.length > 0) {
      setConfirmNotice(
        `Titular impedido: ${blockedStarters[0].name} está ${
          blockedStarters[0].injuredDays > 0 ? 'lesionado' : 'suspenso'
        }. Troque o atleta antes de confirmar.`
      );
      return;
    }
    const shapeLabel = isCustomActive
      ? `${sectorCount.def}-${sectorCount.mid}-${sectorCount.fwd} (Livre)`
      : userClub.formation;
    setConfirmNotice(
      `Escalação ${shapeLabel} confirmada (Entrosamento ${strength.cohesion}%). ${zoneOccupancy.summary}.`
    );
  };

  const handleToggleBoardMode = (mode: 'swap' | 'free') => {
    setBoardMode(mode);
    setSelectedPlayerId(null);
    setPitchDragState(null);
    if (mode === 'free' && (!userClub.customSlots || userClub.customSlots.length !== 11)) {
      const initialCustom = buildPresetCustomSlots(userClub.formation);
      onUpdateTactics({ customSlots: initialCustom });
    }
  };

  const handleResetCustomShape = () => {
    setDraftCustomSlots(null);
    setBoardMode('swap');
    onUpdateTactics({ customSlots: null });
    setConfirmNotice(`Prancheta restaurada para o esquema ${userClub.formation}.`);
  };

  const handleSvgPointerDown = (
    e: React.PointerEvent<SVGElement>,
    slotIndex: number,
    playerId: string
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic test events
      }
    }
    if (boardMode === 'free') {
      setDraftCustomSlots(activeSlots.map((s) => ({ ...s })));
    }
    setPitchDragState({
      pointerId: e.pointerId,
      mode: boardMode,
      slotIndex,
      playerId,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      moved: false,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGElement>) => {
    if (!pitchDragState || pitchDragState.pointerId !== e.pointerId) return;
    e.preventDefault();
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - pitchDragState.startX, pt.y - pitchDragState.startY);
    const moved = pitchDragState.moved || dist >= 10;

    if (pitchDragState.mode === 'free' && moved) {
      const nextRole = inferRoleFromPitchCoords(pt.x, pt.y, pitchDragState.slotIndex);
      setDraftCustomSlots((prev) => {
        const base = prev && prev.length === 11 ? prev : activeSlots;
        return base.map((slot, idx) =>
          idx === pitchDragState.slotIndex ? { x: pt.x, y: pt.y, role: nextRole } : slot
        );
      });
    } else if (pitchDragState.mode === 'swap' && moved) {
      let nearestId: string | null = null;
      let nearestDist = 56;
      activeSlots.forEach((slot, idx) => {
        const p = starters[idx];
        if (!p || p.id === pitchDragState.playerId) return;
        const d = Math.hypot(pt.x - slot.x, pt.y - slot.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestId = p.id;
        }
      });
      setHoverTargetId(nearestId);
    }

    setPitchDragState((prev) => (prev ? { ...prev, currX: pt.x, currY: pt.y, moved } : null));
  };

  const handleSvgPointerUp = (e?: React.PointerEvent<SVGElement>) => {
    if (!pitchDragState) return;
    if (e && pitchDragState.pointerId !== e.pointerId) return;
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore synthetic test events
      }
      try {
        if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
          svgRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore synthetic test events
      }
    }
    if (!pitchDragState.moved) {
      setInspectedSlotIdx(pitchDragState.slotIndex);
      handleSelectOrSwap(pitchDragState.playerId);
    } else if (pitchDragState.mode === 'free') {
      const committed = draftCustomSlots ?? activeSlots;
      setDraftCustomSlots(null);
      onUpdateTactics({ customSlots: committed });
      setConfirmNotice(
        `Posicionamento livre salvo (${sectorCount.def}-${sectorCount.mid}-${sectorCount.fwd}).`
      );
    } else if (pitchDragState.mode === 'swap' && hoverTargetId) {
      trySwapWithGuard(pitchDragState.playerId, hoverTargetId);
      setSelectedPlayerId(null);
    }
    setHoverTargetId(null);
    setPitchDragState(null);
  };

  const selectedPlayerObj = selectedPlayerId
    ? userClub.players.find((p) => p.id === selectedPlayerId) ?? null
    : null;

  const renderPitchSvg = (compactLandscape: boolean, fillContainer = false) => (
    <svg
      ref={svgRef}
      viewBox="0 0 760 460"
      preserveAspectRatio="xMidYMid meet"
      className={`touch-none select-none rounded-[10px] border border-white/[0.12] ${
        compactLandscape || fillContainer ? 'h-full max-h-full w-full' : 'w-full'
      }`}
      style={{ touchAction: 'none' }}
      role="img"
      aria-label={`Campo tático horizontal ${userClub.formation}`}
      onPointerMove={handleSvgPointerMove}
      onPointerUp={handleSvgPointerUp}
      onPointerCancel={handleSvgPointerUp}
    >
      {/* Turf horizontal stripes */}
      <rect x="0" y="0" width="760" height="460" fill="#133D29" />
      <rect x="0" y="0" width="95" height="460" fill="#164630" />
      <rect x="190" y="0" width="95" height="460" fill="#164630" />
      <rect x="380" y="0" width="95" height="460" fill="#164630" />
      <rect x="570" y="0" width="95" height="460" fill="#164630" />

      {showZones && (
        <TacticalZoneOverlay
          occupancy={zoneOccupancy}
          selectedZoneId={selectedZoneId}
          onSelectZone={handleSelectZone}
          onDropPlayerOnZone={handleDropPlayerOnZone}
        />
      )}

      {/* Subtle Sector Guides in Free Board mode */}
      {boardMode === 'free' && (
        <g stroke="rgba(108,196,245,0.18)" strokeDasharray="6 6" strokeWidth="1.5">
          <line x1="285" y1="20" x2="285" y2="440" />
          <line x1="510" y1="20" x2="510" y2="440" />
        </g>
      )}

      {/* Chalk Pitch Lines */}
      <g stroke="rgba(237,243,238,0.42)" strokeWidth="2" fill="none">
        <rect x="20" y="20" width="720" height="420" rx="4" />
        <line x1="380" y1="20" x2="380" y2="440" />
        <circle cx="380" cy="230" r="62" />
        <circle cx="380" cy="230" r="3" fill="rgba(237,243,238,0.65)" />
        {/* Left GK Box */}
        <rect x="20" y="120" width="108" height="220" />
        <rect x="20" y="175" width="42" height="110" />
        {/* Right Attack Box */}
        <rect x="632" y="120" width="108" height="220" />
        <rect x="698" y="175" width="42" height="110" />
      </g>

      {/* Entrosamento de Duplas (Pitch Partnerships) */}
      {computeClubPitchPartnerships(userClub).links.map((link) => {
        const sA = activeSlots[link.slotA] ?? FORMATION_PITCH_COORDS[userClub.formation]?.[link.slotA];
        const sB = activeSlots[link.slotB] ?? FORMATION_PITCH_COORDS[userClub.formation]?.[link.slotB];
        if (!sA || !sB) return null;
        const isStrong = link.level === 'forte';
        return (
          <g key={link.id} opacity={isStrong ? 0.85 : 0.65}>
            <line
              x1={sA.x}
              y1={sA.y}
              x2={sB.x}
              y2={sB.y}
              stroke={isStrong ? '#36D399' : '#FFC53D'}
              strokeWidth={isStrong ? 3.2 : 2.2}
              strokeDasharray={isStrong ? undefined : '7 5'}
              strokeLinecap="round"
            >
              <title>{`${link.label}: ${link.playerAName} + ${link.playerBName} (${link.matchesTogether} jogos juntos · ${isStrong ? 'Entrosamento Forte' : 'Formando Dupla'})`}</title>
            </line>
          </g>
        );
      })}

      {/* Swap drag connector line + fingertip ghost ring */}
      {pitchDragState && pitchDragState.mode === 'swap' && pitchDragState.moved && (
        <g pointerEvents="none">
          <line
            x1={pitchDragState.startX}
            y1={pitchDragState.startY}
            x2={pitchDragState.currX}
            y2={pitchDragState.currY}
            stroke="#FFC53D"
            strokeWidth="3.5"
            strokeDasharray="6 4"
          />
          <circle
            cx={pitchDragState.currX}
            cy={pitchDragState.currY}
            r={24}
            fill="rgba(255, 197, 61, 0.22)"
            stroke="#FFC53D"
            strokeWidth="2.5"
          />
        </g>
      )}

      {/* Drawn under every token so an enlarged target never covers a neighbour's circle or label */}
      {starters.map((player, idx) => {
        const slot = activeSlots[idx];
        const radius = touchRadii[idx];
        if (!slot || !radius) return null;
        return (
          <circle
            key={`touch-${player.id}`}
            className="tactics-touch-target"
            data-touch-slot={idx}
            cx={slot.x}
            cy={slot.y}
            r={radius}
            fill="transparent"
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => handleSvgPointerDown(e, idx, player.id)}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
          />
        );
      })}

      {/* 11 Starting Nodes with Duty Run Arrows, Amber Tap-to-Swap Ring and Pointer Drag */}
      {starters.map((player, idx) => {
        const fallbackCoord =
          FORMATION_PITCH_COORDS[userClub.formation]?.[idx] ?? { x: 380, y: 230 };
        const fallbackRole =
          SIM_FORMATION_SLOTS[userClub.formation]?.[idx] ?? player.position;
        const slot = activeSlots[idx] ?? { ...fallbackCoord, role: fallbackRole };
        const pos = { x: slot.x, y: slot.y };
        const slotPos: PlayerPosition = slot.role;
        const fit = getPositionFitScore(player, slotPos);
        const isImprovised = fit < 0.92;
        const isBlocked = player.injuredDays > 0 || player.suspensionMatches > 0;
        const isSelected = selectedPlayerId === player.id;
        const isInspected = safeInspectedIdx === idx;
        const isHovered = hoverTargetId === player.id;
        const isDraggingThis = pitchDragState?.playerId === player.id && pitchDragState.moved;
        const isCap = userClub.captainId === player.id;

        const assignedRole =
          userClub.slotRoles?.[idx] ?? getDefaultRoleForPosition(slotPos);
        const roleDef = getRoleDefById(assignedRole.roleId, slotPos);
        const duty = assignedRole.duty;
        const arrowEndX = Math.min(726, pos.x + (duty === 'atacar' ? 54 : 38));

        return (
          <g
            key={player.id}
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => handleSvgPointerDown(e, idx, player.id)}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            onDragOver={(e) => {
              e.preventDefault();
              setHoverTargetId(player.id);
            }}
            onDragLeave={() => setHoverTargetId((prev) => (prev === player.id ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
              setHoverTargetId(null);
              setDraggedPlayerId(null);
              if (sourceId) {
                trySwapWithGuard(sourceId, player.id);
                setSelectedPlayerId(null);
              }
            }}
            className={boardMode === 'free' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
          >
            {/* CM16 Duty Run Arrow */}
            {slotPos !== 'GK' && duty === 'atacar' && (
              <g opacity="0.9">
                <line
                  x1={pos.x + 24}
                  y1={pos.y}
                  x2={arrowEndX}
                  y2={pos.y}
                  stroke="#4ADE80"
                  strokeWidth="2.5"
                />
                <polygon
                  points={`${arrowEndX + 7},${pos.y} ${arrowEndX - 1},${pos.y - 5} ${arrowEndX - 1},${pos.y + 5}`}
                  fill="#4ADE80"
                />
              </g>
            )}
            {slotPos !== 'GK' && duty === 'apoiar' && (
              <g opacity="0.82">
                <line
                  x1={pos.x + 24}
                  y1={pos.y}
                  x2={arrowEndX}
                  y2={pos.y}
                  stroke="#6CC4F5"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
                <polygon
                  points={`${arrowEndX + 5},${pos.y} ${arrowEndX - 1},${pos.y - 4} ${arrowEndX - 1},${pos.y + 4}`}
                  fill="#6CC4F5"
                />
              </g>
            )}
            {slotPos !== 'GK' && duty === 'defender' && (
              <path
                d={`M ${pos.x - 27} ${pos.y - 12} A 29 29 0 0 0 ${pos.x - 27} ${pos.y + 12}`}
                fill="none"
                stroke="#D9E2EA"
                strokeWidth="2"
                opacity="0.7"
              />
            )}

            {/* Anel de familiaridade da função (Desktop 3 colunas) */}
            {!compactLandscape && fillContainer && (() => {
              const famPct = computeRoleSuitability(player, roleDef.id, slotPos);
              const ringRadius = 26.5;
              const circumference = 2 * Math.PI * ringRadius;
              const dashOffset = circumference * (1 - Math.max(0.08, Math.min(1, famPct / 100)));
              const ringColor = famPct >= 80 ? '#22C55E' : famPct >= 65 ? '#F59E0B' : '#EF4444';
              return (
                <g pointerEvents="none">
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={ringRadius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    transform={`rotate(-90 ${pos.x} ${pos.y})`}
                  />
                </g>
              );
            })()}

            {/* Anel âmbar #FFC53D de destaque Tap-to-Swap */}
            {isSelected && (
              <circle
                cx={pos.x}
                cy={pos.y}
                r={33}
                fill="rgba(255, 197, 61, 0.16)"
                stroke="#FFC53D"
                strokeWidth={3.5}
              />
            )}

            {!isSelected && (isHovered || isDraggingThis || isInspected) && (
              <circle
                cx={pos.x}
                cy={pos.y}
                r={31}
                fill="none"
                stroke={isHovered ? '#10B981' : isDraggingThis ? '#FFC53D' : '#6CC4F5'}
                strokeWidth={isHovered || isDraggingThis ? 3 : 1.75}
                strokeDasharray="4 3"
              />
            )}
            <circle
              cx={pos.x}
              cy={pos.y}
              r={23}
              fill={
                isSelected
                  ? '#FFC53D'
                  : isHovered
                    ? '#10B981'
                    : isBlocked
                      ? '#9B1C1C'
                      : '#0B1220'
              }
              stroke={
                isSelected
                  ? '#FFFFFF'
                  : isHovered
                    ? '#FFFFFF'
                    : isBlocked
                      ? '#FF8A80'
                      : isImprovised
                        ? '#FFC53D'
                        : duty === 'atacar'
                          ? '#4ADE80'
                          : '#6CC4F5'
              }
              strokeWidth={isSelected || isHovered ? 3 : 2}
              strokeDasharray={isImprovised && !isSelected ? '4 3' : undefined}
            />
            <text
              x={pos.x}
              y={pos.y + 4}
              textAnchor="middle"
              fill={isSelected || isHovered ? '#0B1220' : '#FFFFFF'}
              fontSize="14"
              fontWeight="700"
              fontFamily="Barlow Condensed, Arial Narrow, sans-serif"
            >
              {player.overall}
            </text>
            {/* Stamina bar below node */}
            <rect
              x={pos.x - 20}
              y={pos.y + 25}
              width="40"
              height="3.5"
              rx="1.5"
              fill="rgba(0,0,0,0.65)"
            />
            <rect
              x={pos.x - 20}
              y={pos.y + 25}
              width={Math.round((player.stamina / 100) * 40)}
              height="3.5"
              rx="1.5"
              fill={player.stamina < 70 ? '#FFC53D' : '#10B981'}
            />
            {/* Label tag (Name + Role/Duty) */}
            <rect
              x={pos.x - 48}
              y={pos.y + 30}
              width="96"
              height="26"
              rx="4"
              fill="#0B1220"
              fillOpacity="0.93"
            />
            <text
              x={pos.x}
              y={pos.y + 41}
              textAnchor="middle"
              fill="#F5F7FA"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            >
              {POSITION_LABEL_PT[slotPos]}·{player.shortName}
              {isCap ? ' ©' : ''}
              {isImprovised ? ' !' : ''}
            </text>
            <text
              x={pos.x}
              y={pos.y + 52}
              textAnchor="middle"
              fill={duty === 'atacar' ? '#10B981' : duty === 'apoiar' ? '#6CC4F5' : '#D9E2EA'}
              fontSize="8.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            >
              {roleDef.shortLabel} · {DUTY_SHORT_PT[duty]}
            </text>
          </g>
        );
      })}
    </svg>
  );

  const renderTapToSwapBanner = (compact: boolean) =>
    selectedPlayerObj ? (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-between gap-2 rounded-[10px] border border-[#FFC53D]/65 bg-[#FFC53D]/15 text-[#FFC53D] ${
          compact ? 'mt-1.5 px-2.5 py-1 text-[11px]' : 'mt-2.5 px-3 py-2 text-xs'
        }`}
      >
        <span className="min-w-0 truncate font-semibold">
          <strong className="text-white">{selectedPlayerObj.shortName}</strong> — Toque em outro atleta para trocar
        </span>
        <button
          type="button"
          onClick={() => setSelectedPlayerId(null)}
          className="focus-ring shrink-0 rounded-[7px] border border-[#FFC53D]/50 bg-black/35 px-2.5 py-1 text-[11px] font-bold text-[#FFC53D] hover:bg-black/55 active:scale-[0.97]"
        >
          Cancelar
        </button>
      </div>
    ) : null;

  const renderStartersRows = (compact: boolean) => (
    <div className={compact ? 'divide-y divide-white/[0.06] text-xs' : 'mt-2 max-h-52 divide-y divide-white/[0.06] overflow-y-auto text-xs'}>
      {starters.map((player, idx) => {
        const slotPos = activeSlots[idx]?.role ?? player.position;
        const assignedRole =
          userClub.slotRoles?.[idx] ?? getDefaultRoleForPosition(slotPos);
        const roleDef = getRoleDefById(assignedRole.roleId, slotPos);
        const fitPct = computeRoleSuitability(player, roleDef.id, slotPos);
        const selected = selectedPlayerId === player.id;
        const inspected = safeInspectedIdx === idx;
        const hovered = hoverTargetId === player.id;
        const blocked = player.injuredDays > 0 || player.suspensionMatches > 0;
        return (
          <button
            key={player.id}
            type="button"
            draggable
            onDragStart={(e) => {
              setDraggedPlayerId(player.id);
              e.dataTransfer.setData('text/plain', player.id);
            }}
            onDragEnd={() => {
              setDraggedPlayerId(null);
              setHoverTargetId(null);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setHoverTargetId(player.id);
            }}
            onDragLeave={() => setHoverTargetId((prev) => (prev === player.id ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
              setDraggedPlayerId(null);
              setHoverTargetId(null);
              if (sourceId) {
                trySwapWithGuard(sourceId, player.id);
                setSelectedPlayerId(null);
              }
            }}
            onClick={() => {
              setInspectedSlotIdx(idx);
              handleSelectOrSwap(player.id);
            }}
            className={`focus-ring flex min-h-[44px] w-full items-center justify-between rounded-[8px] px-2 py-2 text-left transition-colors active:scale-[0.98] ${
              compact ? '' : 'sm:min-h-0'
            } ${selected ? 'ring-2 ring-[#FFC53D] bg-[#FFC53D]/18' : ''}`}
            style={
              selected
                ? undefined
                : hovered
                  ? { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
                  : inspected
                    ? { backgroundColor: 'rgba(108, 196, 245, 0.14)' }
                    : undefined
            }
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <span className="w-8 shrink-0 font-semibold text-[#6CC4F5]">
                {POSITION_LABEL_PT[slotPos]}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-white">
                  {player.name}
                  {blocked ? ' (Indisp.)' : ''}
                </span>
                <span className="block truncate text-[10px] text-white/55">
                  {roleDef.shortLabel} · {DUTY_SHORT_PT[assignedRole.duty]}
                </span>
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-2 tabular-nums">
              {selected ? (
                <span className="rounded-[2px] bg-[#F59E0B] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111412]">
                  Trocar
                </span>
              ) : (
                <span style={{ color: fitPct < 75 ? '#FFC53D' : 'rgba(255, 255, 255, 0.55)' }}>
                  {fitPct}%
                </span>
              )}
              <strong className="font-display text-sm text-white">{player.overall}</strong>
              <SwapNodesIcon
                className={`h-3 w-3 ${selectedPlayerId ? 'text-[#FFC53D]' : 'text-white/40'}`}
                aria-hidden
              />
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderBenchRows = (compact: boolean) => (
    <div className={compact ? 'divide-y divide-white/[0.06] text-xs' : 'mt-2 max-h-60 divide-y divide-white/[0.06] overflow-y-auto text-xs'}>
      {bench.map((player) => {
        const selected = selectedPlayerId === player.id;
        const hovered = hoverTargetId === player.id;
        const blocked = player.injuredDays > 0 || player.suspensionMatches > 0;
        return (
          <button
            key={player.id}
            type="button"
            draggable={!blocked}
            onDragStart={(e) => {
              if (blocked) {
                e.preventDefault();
                setConfirmNotice(
                  `${player.shortName} está indisponível e não pode ser escalado.`
                );
                return;
              }
              setDraggedPlayerId(player.id);
              e.dataTransfer.setData('text/plain', player.id);
            }}
            onDragEnd={() => {
              setDraggedPlayerId(null);
              setHoverTargetId(null);
            }}
            onDragOver={(e) => {
              if (!blocked) {
                e.preventDefault();
                setHoverTargetId(player.id);
              }
            }}
            onDragLeave={() => setHoverTargetId((prev) => (prev === player.id ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
              setDraggedPlayerId(null);
              setHoverTargetId(null);
              if (sourceId) {
                trySwapWithGuard(sourceId, player.id);
                setSelectedPlayerId(null);
              }
            }}
            onClick={() => handleSelectOrSwap(player.id)}
            className={`focus-ring flex min-h-[44px] w-full items-center justify-between rounded-[8px] px-2 py-2 text-left transition-colors active:scale-[0.98] ${
              compact ? '' : 'sm:min-h-0'
            } ${selected ? 'ring-2 ring-[#FFC53D] bg-[#FFC53D]/18' : ''}`}
            style={
              selected
                ? undefined
                : hovered
                  ? { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
                  : blocked
                    ? { opacity: 0.55 }
                    : undefined
            }
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <span className="w-8 shrink-0 font-semibold text-white/55">
                {POSITION_LABEL_PT[player.position]}
              </span>
              <span className="truncate text-white/85">
                {player.name}
                {player.injuredDays > 0
                  ? ' · Lesionado'
                  : player.suspensionMatches > 0
                    ? ' · Suspenso'
                    : ''}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-2 tabular-nums">
              {selected ? (
                <span className="rounded-[2px] bg-[#F59E0B] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111412]">
                  Trocar
                </span>
              ) : (
                <span className="text-white/55">{player.stamina}%</span>
              )}
              <strong className="font-display text-sm text-white">{player.overall}</strong>
            </span>
          </button>
        );
      })}
    </div>
  );

  /* MOBILE PAISAGEM: Split 2 colunas lado a lado (campo à esquerda, abas Titulares / Banco / Instruções à direita com scroll independente) */
  if (isLandscapeCompact) {
    const sp = resolveClubSetPieceTactics(userClub);
    const updateSetPiece = (patch: Partial<SetPieceTactics>) => {
      onUpdateTactics({ setPieceTactics: { ...sp, ...patch } });
    };

    return (
      <div className="grid h-[calc(100dvh-60px)] grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] gap-2 overflow-hidden">
        {/* Coluna Esquerda: Prancheta Touch + Controles Enxutos */}
        <section
          aria-label="Campo Tático"
          className="tactical-grid-overlay flex min-h-0 flex-col rounded-[12px] border border-white/[0.08] bg-[#1D201E]/95 p-2"
        >
          <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto pb-1.5">
            <select
              aria-label="Formação tática"
              value={userClub.formation}
              onChange={(e) => {
                setDraftCustomSlots(null);
                setBoardMode('swap');
                setConfirmNotice(null);
                setSelectedZoneId(null);
                onUpdateTactics({
                  formation: e.target.value as FormationId,
                  customSlots: null,
                });
              }}
              className="focus-ring h-8 shrink-0 rounded-[8px] border border-white/[0.12] bg-[#191C1A] px-1.5 text-[11px] font-bold tabular-nums text-white"
            >
              {ALL_FORMATIONS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>

            <div className="inline-flex shrink-0 rounded-[8px] border border-white/[0.08] bg-[#191C1A] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => handleToggleBoardMode('swap')}
                aria-pressed={boardMode === 'swap'}
                className="focus-ring inline-flex h-7 items-center gap-1 rounded-[6px] px-1.5 font-semibold active:scale-[0.97]"
                style={
                  boardMode === 'swap'
                    ? { backgroundColor: 'var(--color-accent)', color: '#0B1220' }
                    : { color: 'rgba(255, 255, 255, 0.72)' }
                }
              >
                <SwapNodesIcon className="h-3 w-3" aria-hidden />
                <span>Trocar</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleBoardMode('free')}
                aria-pressed={boardMode === 'free'}
                className="focus-ring inline-flex h-7 items-center gap-1 rounded-[6px] px-1.5 font-semibold active:scale-[0.97]"
                style={
                  boardMode === 'free'
                    ? { backgroundColor: 'var(--color-accent)', color: '#0B1220' }
                    : { color: 'rgba(255, 255, 255, 0.72)' }
                }
              >
                <FreeMoveIcon className="h-3 w-3" aria-hidden />
                <span>Livre</span>
              </button>
            </div>

            {isCustomActive && (
              <button
                type="button"
                onClick={handleResetCustomShape}
                className="focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-[8px] border border-white/[0.1] bg-white/[0.05] px-1.5 text-[10px] font-semibold text-white/85 active:scale-[0.97]"
              >
                <ResumeCycleIcon className="h-3 w-3" aria-hidden />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowZones((prev) => !prev)}
              aria-pressed={showZones}
              className="focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-1.5 text-[10px] font-semibold text-white/85 active:scale-[0.97]"
              style={
                showZones
                  ? { backgroundColor: 'rgba(108, 196, 245, 0.16)', color: '#6CC4F5' }
                  : undefined
              }
            >
              <PitchZonesIcon className="h-3 w-3" aria-hidden />
              <span>Zonas</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateTactics({ autoPick: true })}
              className="focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-1.5 text-[10px] font-semibold text-white/85 active:scale-[0.97]"
            >
              <AutoPickIcon className="h-3.5 w-3.5" aria-hidden />
              <span>Auto</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmLineup}
              className="btn-confirm focus-ring ml-auto inline-flex h-9 shrink-0 items-center gap-1 rounded-[8px] px-2.5 text-[11px] font-bold active:scale-[0.97]"
            >
              <CheckCircleIcon className="h-3.5 w-3.5" aria-hidden />
              <span>OK</span>
            </button>
          </div>

          {renderTapToSwapBanner(true)}

          {!selectedPlayerObj && confirmNotice && (
            <div
              role="status"
              className="mb-1.5 flex shrink-0 items-center gap-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold"
              style={{ color: blockedStarters.length > 0 ? '#EF4444' : '#FFC53D' }}
            >
              <AlertCircleIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{confirmNotice}</span>
            </div>
          )}

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {renderPitchSvg(true)}
          </div>

          <div className="mt-1 flex shrink-0 items-center justify-between gap-2 text-[10px] font-semibold tabular-nums text-white/70">
            <span className="truncate">
              {oppClub ? `vs ${oppClub.shortName} · ` : ''}
              Entr. <strong className="text-[#10B981]">{strength.cohesion}%</strong> · Fam.{' '}
              <strong style={{ color: cm16Overview.familiarity >= 78 ? '#10B981' : '#FFC53D' }}>
                {cm16Overview.familiarity}%
              </strong>
            </span>
            <span className="shrink-0">
              ATQ {Math.round(strength.attack)} · MEI {Math.round(strength.midfield)} · DEF{' '}
              {Math.round(strength.defense)}
            </span>
          </div>
        </section>

        {/* Coluna Direita: Abas Compactas (Titulares / Banco / Instruções) com scroll independente */}
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-[12px] border border-white/[0.08] bg-[#1D201E]/95">
          <div
            role="tablist"
            aria-label="Seções da prancheta"
            className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-black/25 p-1.5"
          >
            {(
              [
                { id: 'titulares', label: `Titulares (${starters.length})` },
                { id: 'banco', label: `Banco (${bench.length})` },
                { id: 'instrucoes', label: 'Instruções' },
              ] as const
            ).map((tab) => {
              const active = landscapeSideTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLandscapeSideTab(tab.id)}
                  className={`focus-ring min-h-[36px] flex-1 shrink-0 whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[11px] font-bold transition-colors active:scale-[0.97] ${
                    active
                      ? 'bg-[#6CC4F5]/20 text-white ring-1 ring-[#6CC4F5]/60'
                      : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="game-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
            {landscapeSideTab === 'titulares' && renderStartersRows(true)}

            {landscapeSideTab === 'banco' && renderBenchRows(true)}

            {landscapeSideTab === 'instrucoes' && (
              <div className="space-y-2.5 text-xs">
                {/* Função Individual do Atleta */}
                {inspectedStarter && (
                  <div className="rounded-[10px] border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-1.5">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6CC4F5]">
                          Função · {POSITION_LABEL_PT[inspectedSlotPos]}
                        </div>
                        <div className="truncate font-display text-sm font-bold uppercase text-white">
                          {inspectedStarter.name}
                        </div>
                      </div>
                      <span
                        className="shrink-0 font-bold tabular-nums"
                        style={{ color: inspectedSuitability >= 80 ? '#10B981' : '#FFC53D' }}
                      >
                        {inspectedSuitability}%
                      </span>
                    </div>

                    <select
                      aria-label="Papel tático do jogador selecionado"
                      value={inspectedRoleDef.id}
                      onChange={(e) => {
                        const nextDef = getRoleDefById(e.target.value, inspectedSlotPos);
                        const nextDuty = nextDef.allowedDuties.includes(inspectedAssignment.duty)
                          ? inspectedAssignment.duty
                          : nextDef.defaultDuty;
                        updateSlotRole(safeInspectedIdx, nextDef.id, nextDuty);
                      }}
                      className="focus-ring mt-2 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      {inspectedRoleOptions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label.replace(/\s*&\s*/g, ' e ')} ({computeRoleSuitability(inspectedStarter, r.id, inspectedSlotPos)}%)
                        </option>
                      ))}
                    </select>

                    <div className="mt-2 grid grid-cols-3 gap-1">
                      {(['defender', 'apoiar', 'atacar'] as PlayerDuty[]).map((dutyOption) => {
                        const allowed = inspectedRoleDef.allowedDuties.includes(dutyOption);
                        const active = inspectedAssignment.duty === dutyOption;
                        return (
                          <button
                            key={dutyOption}
                            type="button"
                            disabled={!allowed}
                            onClick={() => updateSlotRole(safeInspectedIdx, inspectedRoleDef.id, dutyOption)}
                            className="focus-ring min-h-[38px] rounded-[8px] px-1.5 py-1 text-[10px] font-bold uppercase active:scale-[0.97] disabled:opacity-35"
                            style={
                              active
                                ? {
                                    backgroundColor:
                                      dutyOption === 'atacar'
                                        ? '#10B981'
                                        : dutyOption === 'apoiar'
                                          ? '#6CC4F5'
                                          : '#D9E2EA',
                                    color: '#060D1A',
                                  }
                                : { backgroundColor: 'rgba(255, 255, 255, 0.05)', color: 'rgba(255, 255, 255, 0.75)' }
                            }
                          >
                            {DUTY_LABEL_PT[dutyOption]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Parâmetros Base */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Estilo</span>
                    <select
                      value={userClub.tacticalStyle}
                      onChange={(e) => onUpdateTactics({ tacticalStyle: e.target.value as TacticalStyle })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      <option value="equilibrado">Equilíbrio</option>
                      <option value="posse">Posse de Bola</option>
                      <option value="contra-ataque">Contra-ataque</option>
                      <option value="pressao_alta">Pressão Alta</option>
                      <option value="bloco_baixo">Bloco Baixo</option>
                      <option value="pelas_laterais">Pelas Laterais</option>
                      <option value="jogo_direto">Jogo Direto</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Mentalidade</span>
                    <select
                      value={userClub.mentality}
                      onChange={(e) => onUpdateTactics({ mentality: e.target.value as Mentality })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      <option value="defensiva">Defensiva</option>
                      <option value="equilibrada">Equilibrada</option>
                      <option value="ofensiva">Ofensiva</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Linha</span>
                    <select
                      value={userClub.defensiveLine}
                      onChange={(e) => onUpdateTactics({ defensiveLine: e.target.value as DefensiveLine })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      <option value="baixa">Baixa</option>
                      <option value="media">Média</option>
                      <option value="alta">Alta</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Ritmo</span>
                    <select
                      value={userClub.tempo}
                      onChange={(e) => onUpdateTactics({ tempo: e.target.value as MatchTempo })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      <option value="lento">Cadenciado</option>
                      <option value="medio">Médio</option>
                      <option value="rapido">Acelerado</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Largura</span>
                    <select
                      value={userClub.width ?? 'normal'}
                      onChange={(e) => onUpdateTactics({ width: e.target.value as FieldWidth })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      <option value="fechada">Fechada</option>
                      <option value="normal">Normal</option>
                      <option value="aberta">Aberta</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Passe</span>
                    <select
                      value={instructions.passingStyle}
                      onChange={(e) =>
                        updateTeamInstruction({
                          passingStyle: e.target.value as Cm16TeamInstructions['passingStyle'],
                        })
                      }
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      <option value="curto">Curto</option>
                      <option value="misto">Misto</option>
                      <option value="direto">Direto</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-3 rounded-[8px] border border-white/[0.08] bg-white/[0.03] px-2.5 py-2">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-white/85">
                    <input
                      type="checkbox"
                      checked={instructions.offsideTrap}
                      onChange={(e) => updateTeamInstruction({ offsideTrap: e.target.checked })}
                      className="h-4 w-4 accent-[#6CC4F5]"
                    />
                    <span>Impedimento</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-white/85">
                    <input
                      type="checkbox"
                      checked={instructions.counterPress}
                      onChange={(e) => updateTeamInstruction({ counterPress: e.target.checked })}
                      className="h-4 w-4 accent-[#10B981]"
                    />
                    <span>Contra-Pressão</span>
                  </label>
                </div>

                {/* Cobradores e Bolas Paradas */}
                <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-2">
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Capitão</span>
                    <select
                      value={userClub.captainId ?? ''}
                      onChange={(e) => onUpdateTactics({ captainId: e.target.value })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      {starters.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortName} (L{p.attributes.ldr})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Pênaltis</span>
                    <select
                      value={userClub.penaltyTakerId ?? ''}
                      onChange={(e) => onUpdateTactics({ penaltyTakerId: e.target.value })}
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      {starters.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortName} (F{p.attributes.sho})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Escanteio</span>
                    <select
                      value={sp.cornerAttack}
                      onChange={(e) =>
                        updateSetPiece({ cornerAttack: e.target.value as CornerAttackRoutine })
                      }
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      {CORNER_ATTACK_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase text-white/55">Marcação BP</span>
                    <select
                      value={sp.defensiveMarking}
                      onChange={(e) =>
                        updateSetPiece({
                          defensiveMarking: e.target.value as SetPieceDefenseMarking,
                        })
                      }
                      className="focus-ring mt-1 min-h-[40px] w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-semibold text-white"
                    >
                      {SET_PIECE_DEFENSE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    );
  }

  /* DESKTOP 3 COLUNAS SEM SCROLL (min-width: 1200px e min-height: 600px) */
  if (isDesktopThreeCol) {
    const sp = resolveClubSetPieceTactics(userClub);
    const spMod = computeSetPieceModifiers(userClub);
    const partnerships = computeClubPitchPartnerships(userClub);
    const updateSetPiece = (patch: Partial<SetPieceTactics>) => {
      onUpdateTactics({ setPieceTactics: { ...sp, ...patch } });
    };
    const selectedStarterIdx = selectedPlayerId
      ? starters.findIndex((p) => p.id === selectedPlayerId)
      : -1;
    const selectedStarterSlotPos: PlayerPosition | null =
      selectedStarterIdx >= 0
        ? (activeSlots[selectedStarterIdx]?.role ?? starters[selectedStarterIdx]?.position ?? null)
        : null;

    const mentalityOptions: Array<{ id: Mentality; label: string; hint: string }> = [
      { id: 'defensiva', label: 'Defensiva', hint: 'Bloco compacto' },
      { id: 'equilibrada', label: 'Equilibrada', hint: 'Controle de jogo' },
      { id: 'ofensiva', label: 'Ofensiva', hint: 'Pressão e volume' },
    ];

    const tempoOptions: Array<{ id: MatchTempo; label: string }> = [
      { id: 'lento', label: 'Lento' },
      { id: 'medio', label: 'Médio' },
      { id: 'rapido', label: 'Rápido' },
    ];

    const pressingOptions: Array<{ id: Pressing; label: string }> = [
      { id: 'baixo', label: 'Baixa' },
      { id: 'medio', label: 'Média' },
      { id: 'alto', label: 'Alta' },
    ];

    const widthOptions: Array<{ id: FieldWidth; label: string }> = [
      { id: 'fechada', label: 'Fechada' },
      { id: 'normal', label: 'Normal' },
      { id: 'aberta', label: 'Aberta' },
    ];

    const lineOptions: Array<{ id: DefensiveLine; label: string }> = [
      { id: 'baixa', label: 'Baixa' },
      { id: 'media', label: 'Média' },
      { id: 'alta', label: 'Alta' },
    ];

    const clubAccentSegmentStyle = {
      background:
        'linear-gradient(180deg, color-mix(in srgb, var(--club-primary) 42%, #191C1A), color-mix(in srgb, var(--club-primary) 22%, #191C1A))',
      borderColor: 'var(--club-primary)',
      color: '#FFFFFF',
    } as const;

    return (
      <div className="flex h-[calc(100dvh-112px)] min-h-[500px] flex-col gap-2.5 overflow-hidden">
        {/* CAMADA 1 — Faixa Compacta Editorial "Minha Ideia de Jogo" (1 linha, ~40px, zero scroll) */}
        <section
          aria-label="Minha ideia de jogo"
          className="p-surface flex min-h-[40px] shrink-0 items-center justify-between gap-3 overflow-hidden px-3 py-1.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-5 w-[3px] shrink-0 rounded-full"
              style={{ backgroundColor: 'var(--club-primary)' }}
            />
            <span className="font-display shrink-0 whitespace-nowrap text-[15px] font-bold uppercase tracking-[0.03em] text-white">
              {tacticsStory.title}
            </span>
            <span className="shrink-0 text-white/25" aria-hidden="true">
              ·
            </span>
            <p
              title={tacticsStory.summary}
              className="min-w-0 flex-1 truncate text-[11px] text-[var(--color-text-secondary)]"
            >
              {tacticsStory.summary}
            </p>
            <StatusPill
              tone="warning"
              size="xs"
              dot
              title={`Ponto de atenção: ${tacticsStory.vulnerability}`}
              className="hidden max-w-[190px] shrink-0 xl:inline-flex 2xl:max-w-[260px]"
            >
              <span className="truncate">Atenção: {tacticsStory.vulnerability}</span>
            </StatusPill>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {blockedStarters.length > 0 && (
              <>
                <StatusPill tone="danger" size="xs" dot>
                  {blockedStarters.length}{' '}
                  {blockedStarters.length === 1 ? 'titular impedido' : 'titulares impedidos'}
                </StatusPill>
                <StateButton
                  variant="danger"
                  size="sm"
                  className="!min-h-[28px] !px-2.5 !py-1 !text-[11px]"
                  icon={<AutoPickIcon className="h-3 w-3" aria-hidden />}
                  onClick={() => {
                    onUpdateTactics({ autoPick: true });
                    setConfirmNotice('Titulares impedidos corrigidos automaticamente pelo Melhor XI.');
                  }}
                >
                  Corrigir com Melhor XI
                </StateButton>
              </>
            )}

            {nextOpponentScout && (
              <StatusPill
                tone="info"
                size="xs"
                title={`${nextOpponentScout.opponentName} (${nextOpponentScout.opponentFormation}) — ${nextOpponentScout.counterRecommendation.detail.replace(/\s*&\s*/g, ' e ')}`}
                className="max-w-[270px] 2xl:max-w-[360px]"
              >
                <span className="truncate">
                  Próximo: <strong className="text-white">{nextOpponentScout.opponentShort}</strong> (
                  {nextOpponentScout.opponentFormation}) · Olheiro:{' '}
                  {nextOpponentScout.counterRecommendation.headline.replace(/\s*&\s*/g, ' e ')}
                </span>
              </StatusPill>
            )}
          </div>
        </section>

        <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)_390px] gap-3 overflow-hidden 2xl:grid-cols-[256px_minmax(0,1fr)_450px]">
        {/* COLUNA 1 (ESQUERDA, COMPACTA): Formação, Mentalidade, Ritmo, Pressão/Largura e Bolas Paradas */}
        <aside
          aria-label="Controles táticos do time"
          className="p-surface flex min-h-0 flex-col overflow-hidden"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#151816]/90 px-3 py-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: 'var(--club-primary)' }}
                aria-hidden
              />
              <span className="truncate font-display text-sm font-bold uppercase tracking-wider text-white">
                {isCustomActive
                  ? `${sectorCount.def}-${sectorCount.mid}-${sectorCount.fwd} Livre`
                  : userClub.formation}
              </span>
            </div>
            <span
              className="shrink-0 rounded-[2px] border border-white/[0.08] bg-[#141716] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider tabular-nums"
              style={{ color: cm16Overview.familiarity >= 78 ? '#4ADE80' : '#FCD34D' }}
            >
              Fam. {cm16Overview.familiarity}%
            </span>
          </div>

          <div className="game-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5 text-xs">
            {/* Formação e Estilo */}
            <div className="grid grid-cols-2 gap-1.5">
              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                  Formação
                </span>
                <select
                  aria-label="Formação tática"
                  value={userClub.formation}
                  onChange={(e) => {
                    setDraftCustomSlots(null);
                    setBoardMode('swap');
                    setConfirmNotice(null);
                    setSelectedZoneId(null);
                    onUpdateTactics({
                      formation: e.target.value as FormationId,
                      customSlots: null,
                    });
                  }}
                  className="focus-ring mt-1 h-8 w-full rounded-[8px] border border-white/[0.12] bg-[#111412] px-2 text-xs font-bold tabular-nums text-white"
                >
                  {ALL_FORMATIONS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                  Estilo
                </span>
                <select
                  aria-label="Estilo tático"
                  value={userClub.tacticalStyle}
                  onChange={(e) =>
                    onUpdateTactics({ tacticalStyle: e.target.value as TacticalStyle })
                  }
                  className="focus-ring mt-1 h-8 w-full rounded-[8px] border border-white/[0.12] bg-[#111412] px-1.5 text-[11px] font-semibold text-white"
                >
                  <option value="equilibrado">Equilíbrio</option>
                  <option value="posse">Posse</option>
                  <option value="contra-ataque">Contra-ataque</option>
                  <option value="pressao_alta">Pressão Alta</option>
                  <option value="bloco_baixo">Bloco Baixo</option>
                  <option value="pelas_laterais">Laterais</option>
                  <option value="jogo_direto">Jogo Direto</option>
                </select>
              </label>
            </div>

            {/* Mentalidade (botões empilhados com destaque na cor do clube --club-primary) */}
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                Mentalidade
              </div>
              <div className="space-y-1">
                {mentalityOptions.map((opt) => {
                  const active = userClub.mentality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateTactics({ mentality: opt.id })}
                      className={`focus-ring flex w-full items-center justify-between rounded-[8px] border px-2.5 py-1.5 text-left transition-colors ${
                        active
                          ? 'text-white'
                          : 'border-white/[0.08] bg-[#111412]/80 text-white/65 hover:border-white/[0.16] hover:text-white'
                      }`}
                      style={
                        active
                          ? {
                              background:
                                'linear-gradient(90deg, color-mix(in srgb, var(--club-primary) 42%, #191C1A), color-mix(in srgb, var(--club-primary) 14%, #191C1A))',
                              borderColor: 'var(--club-primary)',
                              boxShadow: 'inset 3px 0 0 var(--club-primary)',
                            }
                          : undefined
                      }
                    >
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: active
                              ? 'var(--club-primary)'
                              : 'rgba(255,255,255,0.22)',
                          }}
                          aria-hidden
                        />
                        {opt.label}
                      </span>
                      <span
                        className={`text-[10px] ${active ? 'text-white/85' : 'text-white/40'}`}
                      >
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ritmo */}
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                Ritmo
              </div>
              <div className="grid grid-cols-3 gap-1">
                {tempoOptions.map((opt) => {
                  const active = userClub.tempo === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateTactics({ tempo: opt.id })}
                      className={`focus-ring rounded-[7px] border py-1 text-[11px] font-bold transition-colors ${
                        active
                          ? ''
                          : 'border-white/[0.08] bg-[#111412]/80 text-white/60 hover:text-white'
                      }`}
                      style={active ? clubAccentSegmentStyle : undefined}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pressão, Linha e Largura */}
            <div className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-[#111412]/65 p-2">
              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                  <span>Pressão</span>
                  <span className="text-white/35">Marcação</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {pressingOptions.map((opt) => {
                    const active = userClub.pressing === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateTactics({ pressing: opt.id })}
                        className={`focus-ring rounded-[6px] border py-1 text-[10px] font-bold transition-colors ${
                          active
                            ? ''
                            : 'border-white/[0.08] bg-[#1D201E] text-white/60 hover:text-white'
                        }`}
                        style={active ? clubAccentSegmentStyle : undefined}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                  Largura
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {widthOptions.map((opt) => {
                    const active = (userClub.width ?? 'normal') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateTactics({ width: opt.id })}
                        className={`focus-ring rounded-[6px] border py-1 text-[10px] font-bold transition-colors ${
                          active
                            ? ''
                            : 'border-white/[0.08] bg-[#1D201E] text-white/60 hover:text-white'
                        }`}
                        style={active ? clubAccentSegmentStyle : undefined}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                  Linha Defensiva
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {lineOptions.map((opt) => {
                    const active = userClub.defensiveLine === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateTactics({ defensiveLine: opt.id })}
                        className={`focus-ring rounded-[6px] border py-1 text-[10px] font-bold transition-colors ${
                          active
                            ? ''
                            : 'border-white/[0.08] bg-[#1D201E] text-white/60 hover:text-white'
                        }`}
                        style={active ? clubAccentSegmentStyle : undefined}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bolas Paradas (Capitão, Pênaltis, Faltas, Escanteios) */}
            <div className="rounded-[10px] border border-white/[0.07] bg-[#111412]/65 p-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#FFC53D]">
                  Bolas Paradas
                </span>
                <span className="text-[10px] tabular-nums text-white/45">
                  ATQ {spMod.attackBonus >= 0 ? `+${spMod.attackBonus.toFixed(1)}` : spMod.attackBonus.toFixed(1)}
                </span>
              </div>
              <div className="space-y-1">
                <label className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-1.5">
                  <span className="text-[9px] font-semibold uppercase text-white/55">Capitão</span>
                  <select
                    aria-label="Capitão da equipe"
                    value={userClub.captainId ?? ''}
                    onChange={(e) => onUpdateTactics({ captainId: e.target.value })}
                    className="focus-ring h-7 min-w-0 w-full truncate rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] font-semibold text-white"
                  >
                    {starters.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortName} (L{p.attributes.ldr})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-1.5">
                  <span className="text-[9px] font-semibold uppercase text-white/55">Pênaltis</span>
                  <select
                    aria-label="Cobrador de pênaltis"
                    value={userClub.penaltyTakerId ?? ''}
                    onChange={(e) => onUpdateTactics({ penaltyTakerId: e.target.value })}
                    className="focus-ring h-7 min-w-0 w-full truncate rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] font-semibold text-white"
                  >
                    {starters.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortName} (F{p.attributes.sho})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-1.5">
                  <span className="text-[9px] font-semibold uppercase text-white/55">Faltas</span>
                  <select
                    aria-label="Cobrador de faltas"
                    value={userClub.freeKickTakerId ?? userClub.penaltyTakerId ?? ''}
                    onChange={(e) => onUpdateTactics({ freeKickTakerId: e.target.value })}
                    className="focus-ring h-7 min-w-0 w-full truncate rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] font-semibold text-white"
                  >
                    {starters.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortName} (P{p.attributes.pas})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-1.5">
                  <span className="text-[9px] font-semibold uppercase text-white/55">Escanteios</span>
                  <select
                    aria-label="Cobrador de escanteios"
                    value={
                      userClub.cornerTakerId ??
                      userClub.freeKickTakerId ??
                      userClub.penaltyTakerId ??
                      ''
                    }
                    onChange={(e) => onUpdateTactics({ cornerTakerId: e.target.value })}
                    className="focus-ring h-7 min-w-0 w-full truncate rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] font-semibold text-white"
                  >
                    {starters.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortName} (C{p.attributes.crossing ?? p.attributes.pas})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Instruções Avançadas (expansível sob demanda dentro da coluna 1) */}
            <div className="border-t border-white/[0.08] pt-2">
              <button
                type="button"
                aria-expanded={showInstructionsDrawer}
                onClick={() => setShowInstructionsDrawer((prev) => !prev)}
                className="focus-ring flex w-full items-center justify-between rounded-[8px] border border-white/[0.1] bg-[#111412] px-2.5 py-1.5 text-[11px] font-semibold text-[#6CC4F5] hover:bg-white/[0.06]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersControlIcon className="h-3.5 w-3.5" aria-hidden />
                  <span>Instruções Avançadas</span>
                </span>
                {showInstructionsDrawer ? (
                  <ChevronUpIcon className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <ChevronDownIcon className="h-3.5 w-3.5" aria-hidden />
                )}
              </button>

              {showInstructionsDrawer && (
                <div className="mt-2 space-y-2 rounded-[9px] border border-white/[0.07] bg-[#111412]/70 p-2 text-[11px]">
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Passe</span>
                      <select
                        value={instructions.passingStyle}
                        onChange={(e) =>
                          updateTeamInstruction({
                            passingStyle: e.target.value as Cm16TeamInstructions['passingStyle'],
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        <option value="curto">Curto</option>
                        <option value="misto">Misto</option>
                        <option value="direto">Direto</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Desarme</span>
                      <select
                        value={instructions.tackling}
                        onChange={(e) =>
                          updateTeamInstruction({
                            tackling: e.target.value as Cm16TeamInstructions['tackling'],
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        <option value="leve">Cauteloso</option>
                        <option value="normal">Normal</option>
                        <option value="duro">Duro</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Foco Ataque</span>
                      <select
                        value={instructions.attackFocus}
                        onChange={(e) =>
                          updateTeamInstruction({
                            attackFocus: e.target.value as Cm16TeamInstructions['attackFocus'],
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        <option value="centro">Centro</option>
                        <option value="misto">Misto</option>
                        <option value="pontas">Pontas</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Marcação</span>
                      <select
                        value={instructions.marking}
                        onChange={(e) =>
                          updateTeamInstruction({
                            marking: e.target.value as Cm16TeamInstructions['marking'],
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        <option value="zona">Zona</option>
                        <option value="individual">Individual</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-0.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-white/80">
                      <input
                        type="checkbox"
                        checked={instructions.offsideTrap}
                        onChange={(e) => updateTeamInstruction({ offsideTrap: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#6CC4F5]"
                      />
                      <span>Impedimento</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-white/80">
                      <input
                        type="checkbox"
                        checked={instructions.counterPress}
                        onChange={(e) => updateTeamInstruction({ counterPress: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#10B981]"
                      />
                      <span>Contra-Pressão</span>
                    </label>
                  </div>

                  <div className="space-y-1.5 border-t border-white/[0.06] pt-1.5">
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Escanteio Ofensivo</span>
                      <select
                        value={sp.cornerAttack}
                        onChange={(e) =>
                          updateSetPiece({ cornerAttack: e.target.value as CornerAttackRoutine })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        {CORNER_ATTACK_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Falta Ofensiva</span>
                      <select
                        value={sp.freeKickAttack}
                        onChange={(e) =>
                          updateSetPiece({
                            freeKickAttack: e.target.value as FreeKickAttackRoutine,
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        {FREE_KICK_ATTACK_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Marcação Bola Parada</span>
                      <select
                        value={sp.defensiveMarking}
                        onChange={(e) =>
                          updateSetPiece({
                            defensiveMarking: e.target.value as SetPieceDefenseMarking,
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        {SET_PIECE_DEFENSE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[9px] uppercase text-white/50">Saída de Bola</span>
                      <select
                        value={extraInstructions.defenseBuildUp}
                        onChange={(e) =>
                          updateExtraInstructions({
                            defenseBuildUp: e.target.value as DefenseBuildUpMode,
                          })
                        }
                        className="focus-ring mt-0.5 h-7 w-full rounded-[6px] border border-white/[0.1] bg-[#1D201E] px-1.5 text-[11px] text-white"
                      >
                        <option value="curto">Saída curta</option>
                        <option value="equilibrado">Equilibrada</option>
                        <option value="direto">Ligação direta</option>
                      </select>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* COLUNA 2 (CENTRO, ROLAGEM INTERNA INDEPENDENTE): Tabela Unificada 11 Titulares + Reservas */}
        <section
          aria-label="Lista de titulares e reservas"
          className="p-surface flex min-h-0 flex-col overflow-hidden"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#151816]/90 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Escalação
              </span>
              <span className="text-[11px] font-medium tabular-nums text-white/50">
                11 Titulares · {bench.length} Reservas
              </span>
              {oppClub && (
                <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#60A5FA] bg-[#141716] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                  vs {oppClub.shortName}
                </span>
              )}
            </div>

            {selectedPlayerObj ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#F59E0B] bg-[#F59E0B]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#FBBF24]"
              >
                <span className="truncate">
                  Trocar <strong className="text-white">{selectedPlayerObj.shortName}</strong> · clique no alvo
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPlayerId(null)}
                  className="focus-ring rounded-[2px] border border-[#F59E0B]/35 bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FBBF24] hover:bg-black/65"
                >
                  Cancelar
                </button>
              </div>
            ) : confirmNotice ? (
              <div
                role="status"
                className="flex max-w-[55%] items-center gap-1.5 truncate rounded-[2px] border border-white/[0.08] border-l-[3px] bg-[#141716] px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  color: blockedStarters.length > 0 ? '#F87171' : '#FBBF24',
                  borderLeftColor: blockedStarters.length > 0 ? '#EF4444' : '#F59E0B',
                }}
              >
                <AlertCircleIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{confirmNotice}</span>
              </div>
            ) : (
              <span className="hidden text-[11px] text-white/45 xl:inline">
                Clique em dois atletas para trocar de vaga
              </span>
            )}
          </div>

          <div className="game-scrollbar min-h-0 flex-1 overflow-y-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#0A1426]">
                <tr className="border-b border-white/[0.08] text-[10px] font-bold uppercase tracking-[0.1em] text-white/45">
                  <th scope="col" className="w-12 py-2 pl-3 pr-1.5">Slot</th>
                  <th scope="col" className="w-12 px-1.5 py-2 text-right">Fam%</th>
                  <th scope="col" className="px-2 py-2">Nome</th>
                  <th scope="col" className="w-14 px-1.5 py-2 text-center">Pos</th>
                  <th scope="col" className="w-14 px-1.5 py-2 text-center">OVR</th>
                  <th scope="col" className="w-24 px-2 py-2 text-right">Cond%</th>
                  <th scope="col" className="w-12 py-2 pl-1.5 pr-3 text-right">Nota</th>
                </tr>
              </thead>
              <tbody>
                {/* 11 Titulares */}
                {starters.map((player, idx) => {
                  const slotPos = activeSlots[idx]?.role ?? player.position;
                  const assignedRole =
                    userClub.slotRoles?.[idx] ?? getDefaultRoleForPosition(slotPos);
                  const roleDef = getRoleDefById(assignedRole.roleId, slotPos);
                  const fitPct = computeRoleSuitability(player, roleDef.id, slotPos);
                  const selected = selectedPlayerId === player.id;
                  const inspected = safeInspectedIdx === idx;
                  const hovered = hoverTargetId === player.id;
                  const blocked = player.injuredDays > 0 || player.suspensionMatches > 0;
                  const isCap = userClub.captainId === player.id;
                  const condColor = getConditionColor(player.stamina);
                  const avgRatingText =
                    player.appearances > 0 ? player.averageRating.toFixed(1) : '—';

                  return (
                    <tr
                      key={player.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedPlayerId(player.id);
                        e.dataTransfer.setData('text/plain', player.id);
                      }}
                      onDragEnd={() => {
                        setDraggedPlayerId(null);
                        setHoverTargetId(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setHoverTargetId(player.id);
                      }}
                      onDragLeave={() =>
                        setHoverTargetId((prev) => (prev === player.id ? null : prev))
                      }
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
                        setDraggedPlayerId(null);
                        setHoverTargetId(null);
                        if (sourceId) {
                          trySwapWithGuard(sourceId, player.id);
                          setSelectedPlayerId(null);
                        }
                      }}
                      onClick={() => {
                        setInspectedSlotIdx(idx);
                        handleSelectOrSwap(player.id);
                      }}
                      className={`h-[34px] cursor-pointer border-b border-white/[0.05] transition-colors ${
                        selected
                          ? 'bg-[#FFC53D]/18 ring-1 ring-inset ring-[#FFC53D]/80'
                          : hovered
                            ? 'bg-[#10B981]/20'
                            : inspected
                              ? 'bg-[#6CC4F5]/10'
                              : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <td className="py-1 pl-3 pr-1.5">
                        <span className="inline-flex items-center gap-1 font-bold tabular-nums text-[#6CC4F5]">
                          {POSITION_LABEL_PT[slotPos]}
                        </span>
                      </td>
                      <td
                        className="px-1.5 py-1 text-right text-[11px] font-bold tabular-nums"
                        style={{ color: getFamiliarityColor(fitPct) }}
                      >
                        {fitPct}%
                      </td>
                      <td className="max-w-[180px] px-2 py-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="truncate font-semibold text-white">
                            {player.shortName}
                          </span>
                          {isCap && (
                            <span
                              title="Capitão"
                              className="shrink-0 rounded bg-[#FFC53D]/20 px-1 text-[9px] font-bold text-[#FFC53D]"
                            >
                              C
                            </span>
                          )}
                          <span className="hidden truncate text-[10px] text-white/45 2xl:inline">
                            {roleDef.shortLabel}
                          </span>
                          {blocked && (
                            <span className="shrink-0 rounded bg-[#EF4444]/20 px-1 text-[9px] font-bold text-[#FCA5A5]">
                              {player.injuredDays > 0 ? 'DM' : 'SUSP'}
                            </span>
                          )}
                          {selected && (
                            <span className="ml-auto shrink-0 rounded-[2px] bg-[#F59E0B] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111412]">
                              Trocar
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-1.5 py-1 text-center">
                        <span
                          className={`inline-flex min-w-[34px] items-center justify-center rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider leading-none ${getTacticsPosPillClasses(
                            player.position
                          )}`}
                        >
                          {POSITION_LABEL_PT[player.position]}
                        </span>
                      </td>
                      <td className="px-1.5 py-1 text-center">
                        <span
                          className={`inline-flex min-w-[32px] items-center justify-center rounded-[2px] border px-2 py-0.5 font-display text-[13px] font-bold leading-none tabular-nums ${getTacticsOvrPillClasses(
                            player.overall
                          )}`}
                        >
                          {player.overall}
                        </span>
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex items-center justify-end gap-1.5 tabular-nums">
                          <div className="h-1.5 w-10 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, Math.min(100, player.stamina))}%`,
                                backgroundColor: condColor,
                              }}
                            />
                          </div>
                          <span
                            className="w-7 text-right text-[11px] font-semibold"
                            style={{ color: player.stamina < 70 ? condColor : 'rgba(255,255,255,0.75)' }}
                          >
                            {player.stamina}%
                          </span>
                        </div>
                      </td>
                      <td
                        className="py-1 pl-1.5 pr-3 text-right text-[11px] font-bold tabular-nums"
                        style={{
                          color:
                            player.appearances === 0
                              ? 'rgba(255,255,255,0.35)'
                              : player.averageRating >= 7.2
                                ? '#4ADE80'
                                : player.averageRating < 6.5
                                  ? '#FCD34D'
                                  : 'rgba(255,255,255,0.85)',
                        }}
                      >
                        {avgRatingText}
                      </td>
                    </tr>
                  );
                })}

                {/* Separador de Banco de Reservas */}
                <tr className="border-y border-white/[0.08] bg-[#111412]">
                  <td
                    colSpan={7}
                    className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/50"
                  >
                    Banco de Reservas ({bench.length})
                    {selectedStarterSlotPos
                      ? ` · Fam% calculada para vaga ${POSITION_LABEL_PT[selectedStarterSlotPos]}`
                      : ''}
                  </td>
                </tr>

                {/* Reservas */}
                {bench.map((player) => {
                  const selected = selectedPlayerId === player.id;
                  const hovered = hoverTargetId === player.id;
                  const blocked = player.injuredDays > 0 || player.suspensionMatches > 0;
                  const condColor = getConditionColor(player.stamina);
                  const avgRatingText =
                    player.appearances > 0 ? player.averageRating.toFixed(1) : '—';
                  const swapFitPct = selectedStarterSlotPos
                    ? Math.round(getPositionFitScore(player, selectedStarterSlotPos) * 100)
                    : null;

                  return (
                    <tr
                      key={player.id}
                      draggable={!blocked}
                      onDragStart={(e) => {
                        if (blocked) {
                          e.preventDefault();
                          setConfirmNotice(
                            `${player.shortName} está indisponível e não pode ser escalado.`
                          );
                          return;
                        }
                        setDraggedPlayerId(player.id);
                        e.dataTransfer.setData('text/plain', player.id);
                      }}
                      onDragEnd={() => {
                        setDraggedPlayerId(null);
                        setHoverTargetId(null);
                      }}
                      onDragOver={(e) => {
                        if (!blocked) {
                          e.preventDefault();
                          setHoverTargetId(player.id);
                        }
                      }}
                      onDragLeave={() =>
                        setHoverTargetId((prev) => (prev === player.id ? null : prev))
                      }
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
                        setDraggedPlayerId(null);
                        setHoverTargetId(null);
                        if (sourceId) {
                          trySwapWithGuard(sourceId, player.id);
                          setSelectedPlayerId(null);
                        }
                      }}
                      onClick={() => handleSelectOrSwap(player.id)}
                      className={`h-[33px] cursor-pointer border-b border-white/[0.045] transition-colors ${
                        selected
                          ? 'bg-[#FFC53D]/18 ring-1 ring-inset ring-[#FFC53D]/80'
                          : hovered
                            ? 'bg-[#10B981]/20'
                            : blocked
                              ? 'opacity-55 hover:bg-white/[0.02]'
                              : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <td className="py-1 pl-3 pr-1.5 text-[10px] font-bold uppercase text-white/35">
                        RES
                      </td>
                      <td
                        className="px-1.5 py-1 text-right text-[11px] font-bold tabular-nums"
                        style={{
                          color:
                            swapFitPct !== null
                              ? getFamiliarityColor(swapFitPct)
                              : 'rgba(255,255,255,0.28)',
                        }}
                      >
                        {swapFitPct !== null ? `${swapFitPct}%` : '—'}
                      </td>
                      <td className="max-w-[180px] px-2 py-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="truncate font-medium text-white/85">
                            {player.shortName}
                          </span>
                          {blocked && (
                            <span className="shrink-0 rounded bg-[#EF4444]/20 px-1 text-[9px] font-bold text-[#FCA5A5]">
                              {player.injuredDays > 0 ? `DM ${player.injuredDays}d` : `SUSP ${player.suspensionMatches}j`}
                            </span>
                          )}
                          {selected && (
                            <span className="ml-auto shrink-0 rounded-[2px] bg-[#F59E0B] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111412]">
                              Trocar
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-1.5 py-1 text-center">
                        <span
                          className={`inline-flex min-w-[34px] items-center justify-center rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider leading-none ${getTacticsPosPillClasses(
                            player.position
                          )}`}
                        >
                          {POSITION_LABEL_PT[player.position]}
                        </span>
                      </td>
                      <td className="px-1.5 py-1 text-center">
                        <span
                          className={`inline-flex min-w-[32px] items-center justify-center rounded-[2px] border px-2 py-0.5 font-display text-[13px] font-bold leading-none tabular-nums ${getTacticsOvrPillClasses(
                            player.overall
                          )}`}
                        >
                          {player.overall}
                        </span>
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex items-center justify-end gap-1.5 tabular-nums">
                          <div className="h-1.5 w-10 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, Math.min(100, player.stamina))}%`,
                                backgroundColor: condColor,
                              }}
                            />
                          </div>
                          <span
                            className="w-7 text-right text-[11px] font-semibold"
                            style={{ color: player.stamina < 70 ? condColor : 'rgba(255,255,255,0.65)' }}
                          >
                            {player.stamina}%
                          </span>
                        </div>
                      </td>
                      <td
                        className="py-1 pl-1.5 pr-3 text-right text-[11px] font-bold tabular-nums"
                        style={{
                          color:
                            player.appearances === 0
                              ? 'rgba(255,255,255,0.3)'
                              : player.averageRating >= 7.2
                                ? '#4ADE80'
                                : player.averageRating < 6.5
                                  ? '#FCD34D'
                                  : 'rgba(255,255,255,0.75)',
                        }}
                      >
                        {avgRatingText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* COLUNA 3 (DIREITA): Campo Tático Limpo + Anéis de Familiaridade + Setor/Entrosamento + Botões Rápidos */}
        <section
          aria-label="Campo Tático e Função Individual"
          className="p-surface tactical-grid-overlay flex min-h-0 flex-col overflow-hidden p-2.5"
        >
          {/* Botões rápidos: Trocar / Livre / Zonas / Melhor XI / Confirmar */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-white/[0.07] pb-2">
            <div className="inline-flex rounded-[8px] border border-white/[0.08] bg-[#111412] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => handleToggleBoardMode('swap')}
                aria-pressed={boardMode === 'swap'}
                className="focus-ring inline-flex h-7 items-center gap-1 rounded-[6px] px-2 font-semibold transition-colors"
                style={
                  boardMode === 'swap'
                    ? { backgroundColor: 'var(--color-accent)', color: '#0B1220' }
                    : { color: 'rgba(255, 255, 255, 0.7)' }
                }
              >
                <SwapNodesIcon className="h-3 w-3" aria-hidden />
                <span>Trocar</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleBoardMode('free')}
                aria-pressed={boardMode === 'free'}
                className="focus-ring inline-flex h-7 items-center gap-1 rounded-[6px] px-2 font-semibold transition-colors"
                style={
                  boardMode === 'free'
                    ? { backgroundColor: 'var(--color-accent)', color: '#0B1220' }
                    : { color: 'rgba(255, 255, 255, 0.7)' }
                }
              >
                <FreeMoveIcon className="h-3 w-3" aria-hidden />
                <span>Livre</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowZones((prev) => !prev)}
              aria-pressed={showZones}
              className="focus-ring inline-flex h-8 items-center gap-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08]"
              style={
                showZones
                  ? { backgroundColor: 'rgba(108, 196, 245, 0.16)', color: '#6CC4F5' }
                  : undefined
              }
            >
              <PitchZonesIcon className="h-3 w-3" aria-hidden />
              <span>Zonas</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateTactics({ autoPick: true })}
              className="focus-ring inline-flex h-8 items-center gap-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08]"
            >
              <AutoPickIcon className="h-3.5 w-3.5" aria-hidden />
              <span>Melhor XI</span>
            </button>

            {isCustomActive && (
              <button
                type="button"
                onClick={handleResetCustomShape}
                title="Restaurar esquema padrão"
                className="focus-ring inline-flex h-8 items-center gap-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08]"
              >
                <ResumeCycleIcon className="h-3 w-3" aria-hidden />
              </button>
            )}

            <button
              type="button"
              onClick={handleConfirmLineup}
              className="btn-confirm focus-ring ml-auto inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-[11px] font-bold"
            >
              <CheckCircleIcon className="h-3.5 w-3.5" aria-hidden />
              <span>OK</span>
            </button>
          </div>

          {/* Setor / Entrosamento / Forças */}
          <div className="flex shrink-0 items-center justify-between gap-2 py-1.5 text-[11px] font-semibold tabular-nums">
            <span className="truncate text-white">
              {formatPitchSectorHeader(zoneOccupancy)} · Entr.{' '}
              <strong className="text-[#4ADE80]">{strength.cohesion}%</strong>
            </span>
            <span className="shrink-0 text-white/65">
              ATQ <strong className="text-white">{Math.round(strength.attack)}</strong> · MEI{' '}
              <strong className="text-white">{Math.round(strength.midfield)}</strong> · DEF{' '}
              <strong className="text-white">{Math.round(strength.defense)}</strong>
            </span>
          </div>

          {/* Campo Tático com 11 Jogadores + Anéis de Familiaridade */}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {renderPitchSvg(false, true)}
          </div>

          {/* Inspetor Compacto da Função Individual + Força vs Atenção + Duplas/Zonas */}
          <div className="mt-2 shrink-0 space-y-1.5 border-t border-white/[0.07] pt-2">
            {/* Leitura ao vivo da Ideia de Jogo: Força vs. Atenção */}
            <div
              aria-label="Força e atenção da ideia de jogo"
              className="grid grid-cols-2 gap-2 rounded-[8px] border border-white/[0.07] bg-[#111412]/75 px-2 py-1.5 text-[10px] leading-snug"
            >
              <div className="min-w-0" title={tacticsStory.strength}>
                <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-[#4ADE80]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" aria-hidden="true" />
                  Força
                </span>
                <p className="mt-0.5 line-clamp-2 text-white/80">{tacticsStory.strength}</p>
              </div>
              <div className="min-w-0 border-l border-white/[0.07] pl-2" title={tacticsStory.vulnerability}>
                <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-[#FFC53D]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFC53D]" aria-hidden="true" />
                  Atenção
                </span>
                <p className="mt-0.5 line-clamp-2 text-white/75">{tacticsStory.vulnerability}</p>
              </div>
            </div>

            {inspectedStarter && (
              <div className="rounded-[9px] border border-white/[0.07] bg-[#111412]/80 p-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`inline-flex shrink-0 items-center justify-center rounded-[2px] border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider leading-none ${getTacticsPosPillClasses(
                        inspectedSlotPos
                      )}`}
                    >
                      {POSITION_LABEL_PT[inspectedSlotPos]}
                    </span>
                    <span className="truncate font-display text-sm font-bold uppercase text-white">
                      {inspectedStarter.shortName}
                    </span>
                    <span
                      className="shrink-0 text-[11px] font-bold tabular-nums"
                      style={{ color: getFamiliarityColor(inspectedSuitability) }}
                    >
                      {inspectedSuitability}%
                    </span>
                  </div>

                  <div className="grid shrink-0 grid-cols-3 gap-1">
                    {(['defender', 'apoiar', 'atacar'] as PlayerDuty[]).map((dutyOption) => {
                      const allowed = inspectedRoleDef.allowedDuties.includes(dutyOption);
                      const active = inspectedAssignment.duty === dutyOption;
                      return (
                        <button
                          key={dutyOption}
                          type="button"
                          disabled={!allowed}
                          onClick={() =>
                            updateSlotRole(safeInspectedIdx, inspectedRoleDef.id, dutyOption)
                          }
                          className="focus-ring rounded-[6px] px-1.5 py-0.5 text-[10px] font-bold uppercase disabled:opacity-35"
                          style={
                            active
                              ? {
                                  backgroundColor:
                                    dutyOption === 'atacar'
                                      ? '#10B981'
                                      : dutyOption === 'apoiar'
                                        ? '#6CC4F5'
                                        : '#D9E2EA',
                                  color: '#060D1A',
                                }
                              : {
                                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                  color: 'rgba(255, 255, 255, 0.72)',
                                }
                          }
                        >
                          {DUTY_SHORT_PT[dutyOption]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <select
                  aria-label="Papel tático do jogador selecionado"
                  value={inspectedRoleDef.id}
                  onChange={(e) => {
                    const nextDef = getRoleDefById(e.target.value, inspectedSlotPos);
                    const nextDuty = nextDef.allowedDuties.includes(inspectedAssignment.duty)
                      ? inspectedAssignment.duty
                      : nextDef.defaultDuty;
                    updateSlotRole(safeInspectedIdx, nextDef.id, nextDuty);
                  }}
                  className="focus-ring mt-1.5 h-7 w-full rounded-[7px] border border-white/[0.1] bg-[#1D201E] px-2 text-[11px] font-semibold text-white"
                >
                  {inspectedRoleOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label.replace(/\s*&\s*/g, ' e ')} (
                      {computeRoleSuitability(inspectedStarter, r.id, inspectedSlotPos)}%)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-[8px] border border-white/[0.07] bg-[#111412]/65 px-2.5 py-1.5 text-[10px] tabular-nums">
              <span className="truncate font-semibold text-[#6CC4F5]">
                {zoneOccupancy.summary}
              </span>
              {partnerships.links.length > 0 ? (
                <span className="shrink-0 font-bold text-[#36D399]">
                  {partnerships.links.length} dupla(s) · +{partnerships.attackBonus}A/+{partnerships.midfieldBonus}M/+{partnerships.defenseBonus}D
                </span>
              ) : (
                <span className="shrink-0 text-white/45">Sem duplas formadas</span>
              )}
            </div>
          </div>
        </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-3.5">
      {/* Faixa Editorial "Minha Ideia de Jogo" (Tablet / Desktop Compacto / Mobile Retrato) */}
      <section
        aria-label="Minha ideia de jogo"
        className="p-surface flex flex-wrap items-center justify-between gap-2 px-3 py-2"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-5 w-[3px] shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--club-primary)' }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold uppercase tracking-[0.03em] text-white sm:text-base">
                {tacticsStory.title}
              </span>
              {nextOpponentScout && (
                <StatusPill
                  tone="info"
                  size="xs"
                  title={nextOpponentScout.counterRecommendation.detail.replace(/\s*&\s*/g, ' e ')}
                >
                  Próximo: {nextOpponentScout.opponentShort} ({nextOpponentScout.opponentFormation}) ·{' '}
                  {nextOpponentScout.counterRecommendation.headline.replace(/\s*&\s*/g, ' e ')}
                </StatusPill>
              )}
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--color-text-secondary)]">
              {tacticsStory.summary}
            </p>
          </div>
        </div>

        {blockedStarters.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <StatusPill tone="danger" size="xs" dot>
              {blockedStarters.length}{' '}
              {blockedStarters.length === 1 ? 'titular impedido' : 'titulares impedidos'}
            </StatusPill>
            <StateButton
              variant="danger"
              size="sm"
              className="!min-h-[30px] !px-2.5 !py-1 !text-[11px]"
              icon={<AutoPickIcon className="h-3 w-3" aria-hidden />}
              onClick={() => {
                onUpdateTactics({ autoPick: true });
                setConfirmNotice('Titulares impedidos corrigidos automaticamente pelo Melhor XI.');
              }}
            >
              Corrigir com Melhor XI
            </StateButton>
          </div>
        )}
      </section>

      {/* Top Controls Bar */}
      <div className="p-surface p-3 sm:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-2.5">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-2xl">
              Prancheta {oppClub ? `· vs ${oppClub.shortName}` : ''} ·{' '}
              {isCustomActive
                ? `${sectorCount.def}-${sectorCount.mid}-${sectorCount.fwd} (Livre)`
                : userClub.formation}
            </h1>
            <p className="hidden text-xs text-white/55 sm:block">
              {boardMode === 'free'
                ? 'Arraste qualquer jogador pelo campo para ajustar seu setor e função livremente.'
                : 'Arraste do banco ao campo ou toque em dois atletas para trocar de vaga.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="inline-flex rounded-[10px] border border-white/[0.08] bg-[#191C1A] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleToggleBoardMode('swap')}
                aria-pressed={boardMode === 'swap'}
                className="focus-ring inline-flex min-h-[44px] items-center gap-1 rounded-[9px] px-2 py-1.5 font-semibold transition-colors sm:min-h-0 sm:px-2.5"
                style={
                  boardMode === 'swap'
                    ? { backgroundColor: 'var(--color-accent)', color: '#0B1220' }
                    : { color: 'rgba(255, 255, 255, 0.7)' }
                }
              >
                <SwapNodesIcon className="h-3.5 w-3.5" aria-hidden />
                <span className="sm:hidden">Trocar</span>
                <span className="hidden sm:inline">Trocar vagas</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleBoardMode('free')}
                aria-pressed={boardMode === 'free'}
                className="focus-ring inline-flex min-h-[44px] items-center gap-1 rounded-[9px] px-2 py-1.5 font-semibold transition-colors sm:min-h-0 sm:px-2.5"
                style={
                  boardMode === 'free'
                    ? { backgroundColor: 'var(--color-accent)', color: '#0B1220' }
                    : { color: 'rgba(255, 255, 255, 0.7)' }
                }
              >
                <FreeMoveIcon className="h-3.5 w-3.5" aria-hidden />
                <span className="sm:hidden">Livre</span>
                <span className="hidden sm:inline">Prancheta Livre</span>
              </button>
            </div>

            {isCustomActive && (
              <button
                type="button"
                onClick={handleResetCustomShape}
                className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-xs font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:px-3"
              >
                <ResumeCycleIcon className="h-3.5 w-3.5" aria-hidden />
                <span className="sm:hidden">Restaurar</span>
                <span className="hidden sm:inline">Restaurar esquema</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowZones((prev) => !prev)}
              aria-pressed={showZones}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-xs font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:gap-1.5 sm:px-3"
              style={
                showZones
                  ? { backgroundColor: 'rgba(108, 196, 245, 0.16)', color: '#6CC4F5' }
                  : undefined
              }
            >
              <PitchZonesIcon className="h-3.5 w-3.5" aria-hidden />
              <span>Zonas</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateTactics({ autoPick: true })}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-xs font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:gap-1.5 sm:px-3"
            >
              <AutoPickIcon className="h-3.5 w-3.5" aria-hidden />
              <span className="sm:hidden">Auto</span>
              <span className="hidden sm:inline">Escalar melhor XI</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmLineup}
              className="btn-confirm focus-ring inline-flex min-h-[44px] items-center gap-1 rounded-[9px] px-3 py-2 text-xs font-bold sm:min-h-0 sm:gap-1.5 sm:px-4"
            >
              <CheckCircleIcon className="h-3.5 w-3.5" aria-hidden />
              <span className="sm:hidden">Confirmar</span>
              <span className="hidden sm:inline">Confirmar escalação</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Row: Formação (<select>) + Estilo (<select>) + Instruções toggle (keeps pitch above fold!) */}
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:hidden">
          <label className="block text-xs">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
              Formação
            </span>
            <select
              aria-label="Formação tática"
              value={userClub.formation}
              onChange={(e) => {
                setDraftCustomSlots(null);
                setBoardMode('swap');
                setConfirmNotice(null);
                setSelectedZoneId(null);
                onUpdateTactics({
                  formation: e.target.value as FormationId,
                  customSlots: null,
                });
              }}
              className="focus-ring mt-0.5 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-bold tabular-nums text-white"
            >
              {ALL_FORMATIONS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
              Estilo
            </span>
            <select
              aria-label="Estilo tático"
              value={userClub.tacticalStyle}
              onChange={(e) => onUpdateTactics({ tacticalStyle: e.target.value as TacticalStyle })}
              className="focus-ring mt-0.5 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white"
            >
              <option value="equilibrado">Equilíbrio</option>
              <option value="posse">Posse de Bola</option>
              <option value="contra-ataque">Contra-ataque</option>
              <option value="pressao_alta">Pressão Alta</option>
              <option value="bloco_baixo">Bloco Baixo</option>
              <option value="pelas_laterais">Pelas Laterais</option>
              <option value="jogo_direto">Jogo Direto</option>
            </select>
          </label>
        </div>

        {/* Desktop 10 Quick Formation Presets + Collapsible Instructions Toggle */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 sm:mt-2.5">
          <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
            {ALL_FORMATIONS.map((fmt) => {
              const active = !isCustomActive && userClub.formation === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setDraftCustomSlots(null);
                    setBoardMode('swap');
                    setConfirmNotice(null);
                    setSelectedZoneId(null);
                    onUpdateTactics({ formation: fmt, customSlots: null });
                  }}
                  aria-pressed={active}
                  className="focus-ring min-h-[44px] rounded-[9px] border px-2.5 py-1 text-xs font-bold tabular-nums transition-colors sm:min-h-0"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--color-accent)',
                          color: '#0B1220',
                          borderColor: 'var(--color-accent)',
                        }
                      : {
                          backgroundColor: 'rgba(21, 24, 22, 0.82)',
                          borderColor: 'rgba(255, 255, 255, 0.1)',
                          color: 'rgba(255, 255, 255, 0.8)',
                        }
                  }
                >
                  {fmt}
                </button>
              );
            })}
          </div>

          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <span className="rounded-[9px] border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white/75">
              Fam.{' '}
              <strong style={{ color: cm16Overview.familiarity >= 78 ? '#10B981' : '#FFC53D' }}>
                {cm16Overview.familiarity}%
              </strong>
            </span>
            <button
              type="button"
              aria-expanded={showInstructionsDrawer}
              onClick={() => setShowInstructionsDrawer((prev) => !prev)}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[9px] border border-white/[0.12] bg-[#191C1A] px-3 py-1.5 text-xs font-semibold text-[#6CC4F5] transition-colors hover:bg-white/[0.08] sm:min-h-0"
            >
              <SlidersControlIcon className="h-3.5 w-3.5" aria-hidden />
              <span className="sm:hidden">Ajustes e Bolas Paradas</span>
              <span className="hidden sm:inline">Instruções e Bolas Paradas</span>
              {showInstructionsDrawer ? (
                <ChevronUpIcon className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <ChevronDownIcon className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
          </div>
        </div>

        {renderTapToSwapBanner(false)}

        {confirmNotice && (
          <div
            role="status"
            className="mt-2.5 flex items-center gap-2 rounded-[10px] border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs font-semibold"
            style={{
              color: blockedStarters.length > 0 ? '#EF4444' : '#FFC53D',
            }}
          >
            <AlertCircleIcon className="h-4 w-4 shrink-0" aria-hidden />
            <span>{confirmNotice}</span>
          </div>
        )}

        {/* Core 5 Match Tactical Parameters (Always visible on sm+; folded under drawer on mobile) */}
        <div
          className={`mt-2.5 gap-2 sm:grid sm:grid-cols-5 ${
            showInstructionsDrawer ? 'grid grid-cols-2 border-t border-white/[0.08] pt-2.5 sm:border-t-0 sm:pt-0' : 'hidden'
          }`}
        >
          <label className="hidden text-xs sm:block">
            <span className="text-white/55">Estilo</span>
            <select
              value={userClub.tacticalStyle}
              onChange={(e) => onUpdateTactics({ tacticalStyle: e.target.value as TacticalStyle })}
              className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
            >
              <option value="equilibrado">Equilíbrio</option>
              <option value="posse">Posse de Bola</option>
              <option value="contra-ataque">Contra-ataque</option>
              <option value="pressao_alta">Pressão Alta</option>
              <option value="bloco_baixo">Bloco Baixo</option>
              <option value="pelas_laterais">Pelas Laterais</option>
              <option value="jogo_direto">Jogo Direto</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="text-white/55">Mentalidade</span>
            <select
              value={userClub.mentality}
              onChange={(e) => onUpdateTactics({ mentality: e.target.value as Mentality })}
              className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
            >
              <option value="defensiva">Defensiva</option>
              <option value="equilibrada">Equilibrada</option>
              <option value="ofensiva">Ofensiva</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="text-white/55">Linha</span>
            <select
              value={userClub.defensiveLine}
              onChange={(e) => onUpdateTactics({ defensiveLine: e.target.value as DefensiveLine })}
              className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
            >
              <option value="baixa">Baixa</option>
              <option value="media">Média</option>
              <option value="alta">Alta</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="text-white/55">Ritmo</span>
            <select
              value={userClub.tempo}
              onChange={(e) => onUpdateTactics({ tempo: e.target.value as MatchTempo })}
              className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
            >
              <option value="lento">Cadenciado</option>
              <option value="medio">Médio</option>
              <option value="rapido">Acelerado</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="text-white/55">Largura</span>
            <select
              value={userClub.width ?? 'normal'}
              onChange={(e) => onUpdateTactics({ width: e.target.value as FieldWidth })}
              className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
            >
              <option value="fechada">Fechada</option>
              <option value="normal">Normal</option>
              <option value="aberta">Aberta</option>
            </select>
          </label>
        </div>

        {/* Collapsible Drawer: Set Pieces, Collective Instructions & Extra Instructions */}
        {showInstructionsDrawer && (
          <div className="mt-3 space-y-3 border-t border-white/[0.08] pt-3">
            {/* Set Pieces */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block text-xs">
                <span className="text-white/55">Capitão</span>
                <select
                  value={userClub.captainId ?? ''}
                  onChange={(e) => onUpdateTactics({ captainId: e.target.value })}
                  className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                >
                  {starters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} (L{p.attributes.ldr})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="text-white/55">Pênaltis</span>
                <select
                  value={userClub.penaltyTakerId ?? ''}
                  onChange={(e) => onUpdateTactics({ penaltyTakerId: e.target.value })}
                  className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                >
                  {starters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} (F{p.attributes.sho})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="text-white/55">Faltas</span>
                <select
                  value={userClub.freeKickTakerId ?? userClub.penaltyTakerId ?? ''}
                  onChange={(e) => onUpdateTactics({ freeKickTakerId: e.target.value })}
                  className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                >
                  {starters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} (P{p.attributes.pas})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="text-white/55">Escanteios</span>
                <select
                  value={userClub.cornerTakerId ?? userClub.freeKickTakerId ?? userClub.penaltyTakerId ?? ''}
                  onChange={(e) => onUpdateTactics({ cornerTakerId: e.target.value })}
                  className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                >
                  {starters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} (C{p.attributes.crossing ?? p.attributes.pas})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Team Instructions and Familiarity Bar */}
            <div className="grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-3 lg:grid-cols-12">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-8">
                <label className="block text-xs">
                  <span className="text-white/55">Estilo de Passe</span>
                  <select
                    aria-label="Estilo de passe coletivo"
                    value={instructions.passingStyle}
                    onChange={(e) =>
                      updateTeamInstruction({
                        passingStyle: e.target.value as Cm16TeamInstructions['passingStyle'],
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="curto">Curto (Toque)</option>
                    <option value="misto">Misto</option>
                    <option value="direto">Direto (Vertical)</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-white/55">Desarme</span>
                  <select
                    aria-label="Intensidade de desarme"
                    value={instructions.tackling}
                    onChange={(e) =>
                      updateTeamInstruction({
                        tackling: e.target.value as Cm16TeamInstructions['tackling'],
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="leve">Cauteloso</option>
                    <option value="normal">Normal</option>
                    <option value="duro">Duro (Pegada)</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-white/55">Foco de Ataque</span>
                  <select
                    aria-label="Foco de ataque coletivo"
                    value={instructions.attackFocus}
                    onChange={(e) =>
                      updateTeamInstruction({
                        attackFocus: e.target.value as Cm16TeamInstructions['attackFocus'],
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="centro">Pelo Centro</option>
                    <option value="misto">Misto</option>
                    <option value="pontas">Pelas Pontas</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-white/55">Marcação</span>
                  <select
                    aria-label="Tipo de marcação"
                    value={instructions.marking}
                    onChange={(e) =>
                      updateTeamInstruction({
                        marking: e.target.value as Cm16TeamInstructions['marking'],
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="zona">Por Zona</option>
                    <option value="individual">Individual (H/H)</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col justify-between gap-2 lg:col-span-4">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-white/85">
                    <input
                      type="checkbox"
                      checked={instructions.offsideTrap}
                      onChange={(e) => updateTeamInstruction({ offsideTrap: e.target.checked })}
                      className="h-4 w-4 accent-[#6CC4F5]"
                    />
                    <span>Linha de Impedimento</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-white/85">
                    <input
                      type="checkbox"
                      checked={instructions.counterPress}
                      onChange={(e) => updateTeamInstruction({ counterPress: e.target.checked })}
                      className="h-4 w-4 accent-[#10B981]"
                    />
                    <span>Contra-Pressão</span>
                  </label>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="text-white/55">
                      Familiaridade Tática · Adeq. Funções {cm16Overview.avgRoleSuitability}%
                    </span>
                    <strong style={{ color: cm16Overview.familiarity >= 78 ? '#10B981' : '#FFC53D' }}>
                      {cm16Overview.familiarity}%
                    </strong>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${cm16Overview.familiarity}%`,
                        backgroundColor: cm16Overview.familiarity >= 78 ? '#10B981' : '#FFC53D',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Instruções Extras de Jogo */}
            <div className="border-t border-white/[0.08] pt-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6CC4F5]">
                  Instruções Extras de Jogo
                </span>
                <span className="text-[11px] text-white/50">
                  {extraInstructions.defenseBuildUp === 'curto'
                    ? 'Saída curta'
                    : extraInstructions.defenseBuildUp === 'direto'
                      ? 'Ligação direta'
                      : 'Saída equilibrada'}{' '}
                  ·{' '}
                  {extraInstructions.fullbackSupport === 'subir_juntos'
                    ? 'Laterais avançados'
                    : extraInstructions.fullbackSupport === 'ficar_atras'
                      ? 'Laterais presos'
                      : 'Laterais equilibrados'}{' '}
                  ·{' '}
                  {extraInstructions.setPiecePosture === 'mista'
                    ? 'Bola parada mista'
                    : extraInstructions.setPiecePosture === 'zona'
                      ? 'Bola parada em zona'
                      : 'Bola parada individual'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <label className="block text-xs">
                  <span className="text-white/55">Construção desde a Defesa</span>
                  <select
                    aria-label="Construção desde a defesa"
                    value={extraInstructions.defenseBuildUp}
                    onChange={(e) =>
                      updateExtraInstructions({
                        defenseBuildUp: e.target.value as DefenseBuildUpMode,
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="curto">Sair jogando curto</option>
                    <option value="equilibrado">Equilibrada</option>
                    <option value="direto">Ligação direta</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-white/55">Apoio dos Laterais</span>
                  <select
                    aria-label="Apoio dos laterais"
                    value={extraInstructions.fullbackSupport}
                    onChange={(e) =>
                      updateExtraInstructions({
                        fullbackSupport: e.target.value as FullbackSupportMode,
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="equilibrado">Equilibrado</option>
                    <option value="subir_juntos">Subir juntos</option>
                    <option value="ficar_atras">Ficar atrás</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-white/55">Postura nas Bolas Paradas</span>
                  <select
                    aria-label="Postura nas bolas paradas"
                    value={extraInstructions.setPiecePosture}
                    onChange={(e) =>
                      updateExtraInstructions({
                        setPiecePosture: e.target.value as SetPiecePostureMode,
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="mista">Marcação mista</option>
                    <option value="zona">Zona</option>
                    <option value="individual">Individual</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-white/55">Transição Ofensiva</span>
                  <select
                    aria-label="Transição ofensiva"
                    value={extraInstructions.offensiveTransition}
                    onChange={(e) =>
                      updateExtraInstructions({
                        offensiveTransition: e.target.value as OffensiveTransitionMode,
                      })
                    }
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    <option value="equilibrada">Equilibrada</option>
                    <option value="contra_rapido">Contra-ataque rápido</option>
                    <option value="armacao_lenta">Armação paciente</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Bolas Paradas Ensaiadas (persistidas no clube e aplicadas na simulação) */}
            {(() => {
              const sp = resolveClubSetPieceTactics(userClub);
              const spMod = computeSetPieceModifiers(userClub);
              const updateSetPiece = (patch: Partial<SetPieceTactics>) => {
                onUpdateTactics({
                  setPieceTactics: {
                    ...sp,
                    ...patch,
                  },
                });
              };
              return (
                <div className="border-t border-white/[0.08] pt-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFC53D]">
                      Bolas Paradas Ensaiadas
                    </span>
                    <span className="text-[11px] tabular-nums text-white/60">
                      Ataque {spMod.attackBonus >= 0 ? `+${spMod.attackBonus.toFixed(1)}` : spMod.attackBonus.toFixed(1)} · Defesa{' '}
                      {spMod.defenseBonus >= 0 ? `+${spMod.defenseBonus.toFixed(1)}` : spMod.defenseBonus.toFixed(1)} ·{' '}
                      {spMod.summary}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="block text-xs">
                      <span className="text-white/55">Escanteio Ofensivo</span>
                      <select
                        aria-label="Jogada de escanteio ofensivo"
                        value={sp.cornerAttack}
                        onChange={(e) =>
                          updateSetPiece({ cornerAttack: e.target.value as CornerAttackRoutine })
                        }
                        className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                      >
                        {CORNER_ATTACK_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs">
                      <span className="text-white/55">Falta Ofensiva</span>
                      <select
                        aria-label="Jogada de falta ofensiva"
                        value={sp.freeKickAttack}
                        onChange={(e) =>
                          updateSetPiece({ freeKickAttack: e.target.value as FreeKickAttackRoutine })
                        }
                        className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                      >
                        {FREE_KICK_ATTACK_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs">
                      <span className="text-white/55">Marcação Defensiva</span>
                      <select
                        aria-label="Marcação defensiva em bola parada"
                        value={sp.defensiveMarking}
                        onChange={(e) =>
                          updateSetPiece({
                            defensiveMarking: e.target.value as SetPieceDefenseMarking,
                          })
                        }
                        className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                      >
                        {SET_PIECE_DEFENSE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })()}

            {(cm16Overview.summaryNotes.length > 0 || (strength.reasons ?? []).length > 0) && (
              <div className="text-xs text-white/55">
                Leitura tática: {(cm16Overview.summaryNotes[0] ?? (strength.reasons ?? [])[0] ?? '').replace(/\s*&\s*/g, ' e ')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Horizontal Pitch + Bench / Out-of-squad */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-12">
        <div className="p-surface tactical-grid-overlay p-3 sm:p-4 lg:col-span-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:mb-3 sm:gap-2 sm:text-xs">
            <span className="font-semibold tabular-nums text-white">
              {formatPitchSectorHeader(zoneOccupancy)} · Entr.{' '}
              {strength.cohesion}%
            </span>
            <span className="font-semibold tabular-nums text-white/60">
              ATQ {Math.round(strength.attack)} · MEI {Math.round(strength.midfield)} · DEF{' '}
              {Math.round(strength.defense)}
            </span>
            {showZones && (
              <span className="font-semibold tabular-nums text-[#6CC4F5]">{zoneOccupancy.summary}</span>
            )}
          </div>

          {renderPitchSvg(false)}

          {/* Força vs. Atenção da ideia de jogo atual */}
          <div
            aria-label="Força e atenção da ideia de jogo"
            className="mt-2.5 grid grid-cols-1 gap-2 rounded-[8px] border border-white/[0.07] bg-[#111412]/75 p-2.5 text-[11px] leading-snug sm:grid-cols-2"
          >
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#4ADE80]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" aria-hidden="true" />
                Força da ideia
              </span>
              <p className="mt-0.5 text-white/85">{tacticsStory.strength}</p>
            </div>
            <div className="min-w-0 border-t border-white/[0.07] pt-2 sm:border-l sm:border-t-0 sm:pl-2.5 sm:pt-0">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#FFC53D]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFC53D]" aria-hidden="true" />
                Ponto de atenção
              </span>
              <p className="mt-0.5 text-white/75">{tacticsStory.vulnerability}</p>
            </div>
          </div>

          {showZones && (
            <TacticalZoneReadout
              occupancy={zoneOccupancy}
              players={userClub.players}
              selectedZoneId={selectedZoneId}
              onSelectZone={handleSelectZone}
            />
          )}

          {/* Entrosamento de Duplas Readout */}
          {(() => {
            const pMod = computeClubPitchPartnerships(userClub);
            return (
              <div
                aria-label="Entrosamento de Duplas"
                className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-white/[0.08] bg-[#191C1A]/80 px-3 py-2 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-bold uppercase tracking-wide text-[#36D399]">
                    Entrosamento de Duplas
                  </span>
                  {pMod.links.length === 0 ? (
                    <span className="text-[#9EB2C9]">
                      Mantenha os mesmos titulares juntos para formar conexões verdes no campo.
                    </span>
                  ) : (
                    pMod.links.map((lk) => (
                      <span key={lk.id} className="text-white/85 tabular-nums">
                        <strong style={{ color: lk.level === 'forte' ? '#36D399' : '#FFC53D' }}>
                          {lk.playerAName}–{lk.playerBName}
                        </strong>{' '}
                        <span className="text-[#9EB2C9]">({lk.label} · {lk.matchesTogether}j)</span>
                      </span>
                    ))
                  )}
                </div>
                {pMod.links.length > 0 && (
                  <span className="font-bold text-[#36D399] tabular-nums shrink-0">
                    +{pMod.attackBonus} ATQ · +{pMod.midfieldBonus} MEI · +{pMod.defenseBonus} DEF
                  </span>
                )}
              </div>
            );
          })()}

          <div className="mt-3">
            <TacticalPitchSideTable
              club={effectiveClub}
              selectedSlotIndex={safeInspectedIdx}
              onSelectSlot={(slotIdx) => setInspectedSlotIdx(slotIdx)}
            />
          </div>
        </div>

        {/* Individual Role Inspector + Starters + Bench */}
        <div className="space-y-4 lg:col-span-4">
          {inspectedStarter && (
            <section
              className="p-surface p-4"
              aria-label="Função e tarefa individual do atleta"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6CC4F5]">
                    Função Individual · {POSITION_LABEL_PT[inspectedSlotPos]}
                  </div>
                  <h2 className="truncate font-display text-base font-bold uppercase text-white">
                    {inspectedStarter.name}
                  </h2>
                </div>
                <div className="shrink-0 text-right text-xs tabular-nums">
                  <div
                    style={{ color: inspectedSuitability >= 80 ? '#10B981' : '#FFC53D' }}
                    className="font-bold"
                  >
                    {inspectedSuitability}% Adeq.
                  </div>
                  <div className="text-[10px] text-white/50">
                    OVR {inspectedStarter.overall}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2.5 text-xs">
                <label className="block">
                  <span className="text-white/55">Papel Tático</span>
                  <select
                    aria-label="Papel tático do jogador selecionado"
                    value={inspectedRoleDef.id}
                    onChange={(e) => {
                      const nextDef = getRoleDefById(e.target.value, inspectedSlotPos);
                      const nextDuty = nextDef.allowedDuties.includes(inspectedAssignment.duty)
                        ? inspectedAssignment.duty
                        : nextDef.defaultDuty;
                      updateSlotRole(safeInspectedIdx, nextDef.id, nextDuty);
                    }}
                    className="focus-ring mt-1 min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                  >
                    {inspectedRoleOptions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label.replace(/\s*&\s*/g, ' e ')} ({computeRoleSuitability(inspectedStarter, r.id, inspectedSlotPos)}%)
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <div className="mb-1 text-white/55">
                    Tarefa em Campo
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['defender', 'apoiar', 'atacar'] as PlayerDuty[]).map((dutyOption) => {
                      const allowed = inspectedRoleDef.allowedDuties.includes(dutyOption);
                      const active = inspectedAssignment.duty === dutyOption;
                      return (
                        <button
                          key={dutyOption}
                          type="button"
                          disabled={!allowed}
                          onClick={() => updateSlotRole(safeInspectedIdx, inspectedRoleDef.id, dutyOption)}
                          className="focus-ring min-h-[44px] rounded-[9px] px-2 py-1.5 text-[11px] font-bold uppercase whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-0"
                          style={
                            active
                              ? {
                                  backgroundColor:
                                    dutyOption === 'atacar'
                                      ? '#10B981'
                                      : dutyOption === 'apoiar'
                                        ? '#6CC4F5'
                                        : '#D9E2EA',
                                  color: '#060D1A',
                                }
                              : { backgroundColor: 'rgba(255, 255, 255, 0.05)', color: 'rgba(255, 255, 255, 0.75)' }
                          }
                        >
                          {DUTY_LABEL_PT[dutyOption]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[11px] leading-snug text-white/55">
                  {inspectedRoleDef.desc.replace(/\s*&\s*/g, ' e ')}
                </p>
              </div>
            </section>
          )}

          <section className="p-surface p-4">
            <h2 className="border-b border-white/[0.07] pb-2 font-display text-base font-bold uppercase text-white">
              11 Titulares · toque para função ou troca
            </h2>
            {renderStartersRows(false)}
          </section>

          <section className="p-surface p-4">
            <h2 className="border-b border-white/[0.07] pb-2 font-display text-base font-bold uppercase text-white">
              Banco de Reservas ({bench.length})
            </h2>
            {renderBenchRows(false)}
          </section>
        </div>
      </div>
    </div>
  );
}
