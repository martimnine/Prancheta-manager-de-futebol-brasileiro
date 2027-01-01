/**
 * Nova HUD Tática do Prancheta (3 colunas) — camada de apresentação.
 *
 * Conecta os componentes visuais do pacote `prancheta-tactics` aos dados
 * e ações reais do jogo via `onUpdateTactics` / `onSwapPlayers`.
 * Não altera backend, store nem regras de negócio.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildOppositionScoutReport,
  computeCm16TacticalOverview,
  computeRoleSuitability,
  getDefaultRoleForPosition,
} from '../game/cm16Systems';
import { computeStandings, evaluateClubTacticalStrength } from '../game/matchEngine';
import { computeSetPieceModifiers, resolveClubSetPieceTactics } from '../game/setPieceTactics';
import { getNextUserFixture, getUserClub } from '../game/simulationLoop';
import { getPositionFitScore } from '../game/worldGenerator';
import {
  buildPresetCustomSlots,
  computePitchZoneOccupancy,
  inferRoleFromPitchCoords,
} from '../sim';
import { computeClubPitchPartnerships } from '../game/pranchetaProEngine';
import type {
  Cm16TeamInstructions,
  CustomTacticSlot,
  GameState,
  Player,
  PlayerPosition,
} from '../game/types';
import { DEFAULT_CM16_INSTRUCTIONS, PLAYER_ROLES_BY_POSITION, getRoleDefById } from '../game/cm16Systems';
import type { ActiveDragState } from './activeDrag';
import {
  applyCustomSlotOverrides,
  clampToPitchTrapezoid,
  findPitchSwapTarget,
  type Point2D,
} from './pitchDrag';
import { PITCH_VIEWBOX, unprojectFieldPoint } from './pitchGeometry';
import type { DutyCode, PranchetaPlayer, ZoneHeatCell } from './types';
import { HeroTacticalPitch } from './components/HeroTacticalPitch';
import { CoachingControlsPanel } from './components/CoachingControlsPanel';
import { SquadRosterStrip } from './components/SquadRosterStrip';
import { CoachingReportPanel } from './components/CoachingReportPanel';
import {
  ADVANCED_INSTRUCTION_OPTIONS,
  buildAllFormationDefinitions,
  buildVisualReport,
  clubToSetPieces,
  clubToSettings,
  dutyFromPkg,
  pitchPctToSvg,
  sectorOfPosition,
  settingsToPatch,
  toFormationDefinition,
  toPranchetaPlayer,
} from './adapter';

export interface PranchetaTacticsScreenProps {
  state: GameState;
  onUpdateTactics: (patch: {
    formation?: import('../game/types').FormationId;
    customSlots?: CustomTacticSlot[] | null;
    slotRoles?: Record<number, import('../game/types').SlotRoleAssignment>;
    teamInstructions?: Cm16TeamInstructions;
    mentality?: import('../game/types').Mentality;
    pressing?: import('../game/types').Pressing;
    tacticalStyle?: import('../game/types').TacticalStyle;
    defensiveLine?: import('../game/types').DefensiveLine;
    tempo?: import('../game/types').MatchTempo;
    width?: import('../game/types').FieldWidth;
    captainId?: string | null;
    penaltyTakerId?: string | null;
    freeKickTakerId?: string | null;
    cornerTakerId?: string | null;
    setPieceTactics?: import('../game/types').SetPieceTactics;
    autoPick?: boolean;
  }) => void;
  onSwapPlayers: (playerIdA: string, playerIdB: string) => void;
}

const DRAG_THRESHOLD_PX = 6;

export const PranchetaTacticsScreen: React.FC<PranchetaTacticsScreenProps> = ({
  state,
  onUpdateTactics,
  onSwapPlayers,
}) => {
  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const oppClub = nextFix
    ? state.clubs.find(
        (c) => c.id === (nextFix.homeClubId === userClub.id ? nextFix.awayClubId : nextFix.homeClubId),
      )
    : null;

  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [inspectedSlotIdx, setInspectedSlotIdx] = useState<number>(10);
  const [confirmNotice, setConfirmNotice] = useState<string | null>(null);
  const [boardMode, setBoardMode] = useState<'swap' | 'free'>(
    'free',
  );
  const [showZones, setShowZones] = useState(true);
  const [draftCustomSlots, setDraftCustomSlots] = useState<CustomTacticSlot[] | null>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [confirmedFlash, setConfirmedFlash] = useState(false);
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const dragStateRef = useRef<ActiveDragState | null>(null);
  dragStateRef.current = dragState;
  // Throttle do arrasto: coalesce pointermove em um rAF por frame e
  // cacheia o retângulo da mesa (evita layout thrash a cada evento).
  const rafIdRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{ x: number; y: number } | null>(null);
  const pitchRectRef = useRef<DOMRect | null>(null);
  // Retângulo da lista (cacheado no início do drag) para hit-test geométrico
  // do drop na lista — substitui o elementsFromPoint a cada frame.
  const rosterRectRef = useRef<DOMRect | null>(null);

  const activeSlots: CustomTacticSlot[] = useMemo(() => {
    if (draftCustomSlots && draftCustomSlots.length === 11) return draftCustomSlots;
    if (Array.isArray(userClub.customSlots) && userClub.customSlots.length === 11) {
      return userClub.customSlots;
    }
    return buildPresetCustomSlots(userClub.formation);
  }, [draftCustomSlots, userClub.customSlots, userClub.formation]);

  const isCustomActive =
    Boolean(draftCustomSlots) ||
    (Array.isArray(userClub.customSlots) && userClub.customSlots.length === 11);

  const startersReal = useMemo(
    () =>
      userClub.startingIds
        .map((id) => userClub.players.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p)),
    [userClub.players, userClub.startingIds],
  );
  const starterIdSet = useMemo(() => new Set(startersReal.map((s) => s.id)), [startersReal]);
  const benchReal = useMemo(
    () =>
      userClub.players
        .filter((p) => !starterIdSet.has(p.id))
        .sort((a, b) => b.overall - a.overall),
    [userClub.players, starterIdSet],
  );

  const blockedStarters = startersReal.filter((p) => p.injuredDays > 0 || p.suspensionMatches > 0);
  const effectiveClub = useMemo(
    () => (draftCustomSlots ? { ...userClub, customSlots: draftCustomSlots } : userClub),
    [draftCustomSlots, userClub],
  );
  const strength = useMemo(() => evaluateClubTacticalStrength(effectiveClub, true), [effectiveClub]);
  const cm16Overview = useMemo(() => computeCm16TacticalOverview(effectiveClub), [effectiveClub]);
  const zoneOccupancy = useMemo(
    () => computePitchZoneOccupancy(userClub.formation, activeSlots, userClub.startingIds),
    [activeSlots, userClub.formation, userClub.startingIds],
  );

  const nextOpponentScout = useMemo(() => {
    if (!nextFix || !oppClub) return null;
    const standings = computeStandings(
      state.clubs,
      state.fixtures,
      nextFix.competitionId ?? state.leagueId,
      state.competitions,
    );
    return buildOppositionScoutReport(effectiveClub, oppClub, standings);
  }, [nextFix, oppClub, state.clubs, state.fixtures, state.leagueId, state.competitions, effectiveClub]);

  const instructions: Cm16TeamInstructions = useMemo(
    () => ({ ...DEFAULT_CM16_INSTRUCTIONS, ...(userClub.teamInstructions ?? {}) }),
    [userClub.teamInstructions],
  );

  /* ---------- conversões para os componentes visuais ---------- */

  const settings = useMemo(
    () => clubToSettings(userClub, instructionsToAdvancedIds(instructions)),
    [userClub, instructions],
  );
  const setPieces = useMemo(() => clubToSetPieces(userClub, startersReal), [userClub, startersReal]);

  const baseFormation = useMemo(
    () => toFormationDefinition(userClub.formation, activeSlots),
    [userClub.formation, activeSlots],
  );
  const allFormations = useMemo(
    () => buildAllFormationDefinitions(userClub.formation, activeSlots),
    [userClub.formation, activeSlots],
  );

  const familiarityOf = useCallback(
    (playerId: string, slotIndex: number | null) => {
      if (slotIndex !== null) {
        const slotPos = activeSlots[slotIndex]?.role;
        const player = startersReal[slotIndex];
        if (slotPos && player && player.id === playerId) {
          return getPositionFitScore(player, slotPos);
        }
      }
      const p = userClub.players.find((x) => x.id === playerId);
      return p ? getPositionFitScore(p, p.position) : 75;
    },
    [activeSlots, startersReal, userClub.players],
  );

  const startersVisual = useMemo<PranchetaPlayer[]>(
    () =>
      startersReal.map((p, idx) =>
        toPranchetaPlayer(
          p,
          { slotIndex: idx, slotPosition: activeSlots[idx]?.role ?? p.position, isStarter: true, familiarity: familiarityOf(p.id, idx) },
          userClub,
        ),
      ),
    [startersReal, activeSlots, userClub, familiarityOf],
  );
  const benchVisual = useMemo<PranchetaPlayer[]>(
    () =>
      benchReal.map((p) =>
        toPranchetaPlayer(
          p,
          { slotIndex: null, slotPosition: p.position, isStarter: false, familiarity: familiarityOf(p.id, null) },
          userClub,
        ),
      ),
    [benchReal, userClub, familiarityOf],
  );

  const spResolved = useMemo(() => resolveClubSetPieceTactics({ setPieceTactics: userClub.setPieceTactics }), [userClub.setPieceTactics]);
  const spModifiers = useMemo(() => computeSetPieceModifiers(userClub), [userClub]);

  const zoneHeat = useMemo<ZoneHeatCell[]>(() => {
    const occ = zoneOccupancy as unknown as Record<string, unknown>;
    const cells = (occ.zones ?? occ.cells ?? []) as Array<Record<string, unknown>>;
    if (Array.isArray(cells) && cells.length > 0) {
      return cells.slice(0, 9).map((c, i) => {
        const intensity = Number(c.intensity ?? c.score ?? c.occupancy ?? 50);
        return {
          id: String(c.id ?? `zone-${i}`),
          label: String(c.label ?? `Z${i + 1}`),
          intensity,
          status: intensity >= 65 ? 'dominant' : intensity >= 45 ? 'balanced' : 'vulnerable',
        } as ZoneHeatCell;
      });
    }
    return Array.from({ length: 9 }, (_, i) => ({
      id: `zone-${i}`,
      label: ['AE1', 'AC1', 'AD1', 'ME1', 'MC1', 'MD1', 'DE1', 'DC2', 'DD1'][i],
      intensity: 50,
      status: 'balanced' as const,
    }));
  }, [zoneOccupancy]);

  const synergyLinks = useMemo(() => {
    try {
      return computeClubPitchPartnerships(userClub).links.map((l) => ({
        fromSlotIndex: l.slotA,
        toSlotIndex: l.slotB,
        strength: (l.level === 'forte' ? 'strong' : 'good') as 'strong' | 'good',
      }));
    } catch {
      return [] as { fromSlotIndex: number; toSlotIndex: number; strength: 'strong' | 'good' }[];
    }
  }, [userClub]);

  const report = useMemo(() => {
    const strengths: { title: string; detail: string }[] = [
      {
        title: 'Ataque',
        detail: `Força ${Math.round(strength.attack)} · bônus CM16 ${cm16Overview.attackBonus >= 0 ? '+' : ''}${cm16Overview.attackBonus}`,
      },
      {
        title: 'Defesa',
        detail: `Força ${Math.round(strength.defense)} · bônus CM16 ${cm16Overview.defenseBonus >= 0 ? '+' : ''}${cm16Overview.defenseBonus}`,
      },
    ];
    (cm16Overview.summaryNotes ?? []).slice(0, 2).forEach((note) => {
      strengths.push({ title: 'Comissão técnica', detail: note });
    });
    const scoutNote = nextOpponentScout
      ? `${nextOpponentScout.counterRecommendation?.headline ?? ''} ${nextOpponentScout.counterRecommendation?.detail ?? ''}`.trim() ||
        nextOpponentScout.strengths?.[0] ||
        'Sem relatório do próximo adversário.'
      : 'Sem relatório do próximo adversário.';
    const spBonus =
      (spModifiers as unknown as Record<string, number>).attackBonus ?? 0;
    return buildVisualReport({
      club: userClub,
      starters: startersReal,
      slots: activeSlots,
      formation: baseFormation,
      cohesion: strength.cohesion,
      familiarityAvg: cm16Overview.familiarity,
      ratings: {
        atq: strength.attack,
        mei: strength.midfield,
        def: strength.defense,
        ovr: Math.round(
          (strength.attack + strength.midfield + strength.defense + strength.goalkeeper) / 4,
        ),
      },
      zoneHeat,
      synergyLinks,
      strengths,
      opponentAlert: {
        club: oppClub?.shortName ?? '—',
        formation: oppClub?.formation ?? '—',
        note: scoutNote,
      },
      setPieceBonus: spBonus,
    });
  }, [userClub, startersReal, activeSlots, baseFormation, strength, cm16Overview, zoneHeat, synergyLinks, oppClub, nextOpponentScout, spModifiers]);

  const effectiveFormation = useMemo(
    () => applyCustomSlotOverrides(baseFormation, {}),
    [baseFormation],
  );

  const selectedVisual = useMemo(() => {
    const id = selectedPlayerId ?? startersVisual[inspectedSlotIdx]?.id ?? startersVisual[0]?.id;
    const s = startersVisual.find((p) => p.id === id);
    if (s) return { player: s, isStarter: true };
    const b = benchVisual.find((p) => p.id === id);
    if (b) return { player: b, isStarter: false };
    return { player: startersVisual[0], isStarter: true };
  }, [selectedPlayerId, startersVisual, benchVisual, inspectedSlotIdx]);

  const latestRef = useRef({ effectiveFormation, startersVisual, benchVisual, boardMode, activeSlots });
  latestRef.current = { effectiveFormation, startersVisual, benchVisual, boardMode, activeSlots };

  /* ---------- ações reais ---------- */

  const trySwapWithGuard = useCallback(
    (idA: string, idB: string) => {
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
          `${blockedPlayer.shortName} está ${blockedPlayer.injuredDays > 0 ? 'lesionado' : 'suspenso'} e não pode assumir vaga titular.`,
        );
        return;
      }
      setConfirmNotice(null);
      onSwapPlayers(idA, idB);
    },
    [userClub.players, starterIdSet, onSwapPlayers],
  );

  const handleSettingsChange = useCallback(
    (next: typeof settings) => {
      const patch = settingsToPatch(next, userClub.formation);
      const teamInstructions = advancedIdsToInstructions(next.advancedInstructions, instructions);
      onUpdateTactics({ ...patch, teamInstructions });
      if (patch.formation) setDraftCustomSlots(null);
    },
    [userClub.formation, instructions, onUpdateTactics],
  );

  const handleSetPiecesChange = useCallback(
    (next: typeof setPieces) => {
      onUpdateTactics({
        captainId: next.captainId || null,
        penaltyTakerId: next.penaltyTakerId || null,
        freeKickTakerId: next.freeKickTakerId || null,
        cornerTakerId: next.cornerTakerId || null,
      });
    },
    [onUpdateTactics],
  );

  const handleConfirm = useCallback(() => {
    if (blockedStarters.length > 0) {
      setConfirmNotice(
        `Titular impedido: ${blockedStarters[0].name} está ${blockedStarters[0].injuredDays > 0 ? 'lesionado' : 'suspenso'}. Troque o atleta antes de confirmar.`,
      );
      return;
    }
    if (draftCustomSlots) {
      onUpdateTactics({ customSlots: draftCustomSlots });
      setDraftCustomSlots(null);
    }
    const shapeLabel = isCustomActive ? `${baseFormation.structureLabel} (Livre)` : userClub.formation;
    setConfirmNotice(`Escalação ${shapeLabel} confirmada (Entrosamento ${strength.cohesion}%).`);
    setConfirmedFlash(true);
    window.setTimeout(() => setConfirmedFlash(false), 1400);
  }, [blockedStarters, draftCustomSlots, isCustomActive, baseFormation, userClub.formation, strength.cohesion, onUpdateTactics]);

  const handleToggleBoardMode = useCallback(
    (mode: 'swap' | 'free') => {
      setBoardMode(mode);
      setSelectedPlayerId(null);
      setDragState(null);
      if (mode === 'free' && (!userClub.customSlots || userClub.customSlots.length !== 11)) {
        const initialCustom = buildPresetCustomSlots(userClub.formation);
        onUpdateTactics({ customSlots: initialCustom });
      }
    },
    [userClub.customSlots, userClub.formation, onUpdateTactics],
  );

  const handleResetCustom = useCallback(() => {
    setDraftCustomSlots(null);
    setBoardMode('swap');
    onUpdateTactics({ customSlots: null });
    setConfirmNotice(`Prancheta restaurada para o esquema ${userClub.formation}.`);
  }, [userClub.formation, onUpdateTactics]);

  const handlePickBestEleven = useCallback(() => {
    onUpdateTactics({ autoPick: true });
    setSwapMode(false);
    setSwapSourceId(null);
    setConfirmNotice('Titulares impedidos corrigidos automaticamente pelo Melhor XI.');
  }, [onUpdateTactics]);

  const handleChangePlayerRole = useCallback(
    (playerId: string, roleLabel: string) => {
      const slotIndex = startersReal.findIndex((p) => p.id === playerId);
      if (slotIndex < 0) return;
      const slotPos: PlayerPosition = activeSlots[slotIndex]?.role ?? startersReal[slotIndex].position;
      const roleDef = (PLAYER_ROLES_BY_POSITION[slotPos] ?? []).find((r) => r.label === roleLabel);
      if (!roleDef) return;
      const current = userClub.slotRoles?.[slotIndex] ?? getDefaultRoleForPosition(slotPos);
      onUpdateTactics({ slotRoles: { ...(userClub.slotRoles ?? {}), [slotIndex]: { roleId: roleDef.id, duty: current.duty } } });
    },
    [startersReal, activeSlots, userClub.slotRoles, onUpdateTactics],
  );

  const handleChangePlayerDuty = useCallback(
    (playerId: string, duty: DutyCode) => {
      const slotIndex = startersReal.findIndex((p) => p.id === playerId);
      if (slotIndex < 0) return;
      const slotPos: PlayerPosition = activeSlots[slotIndex]?.role ?? startersReal[slotIndex].position;
      const current = userClub.slotRoles?.[slotIndex] ?? getDefaultRoleForPosition(slotPos);
      onUpdateTactics({ slotRoles: { ...(userClub.slotRoles ?? {}), [slotIndex]: { roleId: current.roleId, duty: dutyFromPkg(duty) } } });
    },
    [startersReal, activeSlots, userClub.slotRoles, onUpdateTactics],
  );

  const handlePlayerClick = useCallback(
    (player: PranchetaPlayer) => {
      if (suppressClickRef.current) return;
      const idx = startersVisual.findIndex((p) => p.id === player.id);
      if (idx >= 0) setInspectedSlotIdx(idx);
      if (swapMode) {
        if (!swapSourceId) {
          setSwapSourceId(player.id);
          setSelectedPlayerId(player.id);
          return;
        }
        if (swapSourceId === player.id) {
          setSwapSourceId(null);
          return;
        }
        trySwapWithGuard(swapSourceId, player.id);
        setSelectedPlayerId(player.id);
        setSwapSourceId(null);
        setSwapMode(false);
        return;
      }
      setSelectedPlayerId(player.id);
    },
    [swapMode, swapSourceId, startersVisual, trySwapWithGuard],
  );

  const handleQuickSwapStart = useCallback(
    (player: PranchetaPlayer) => {
      if (swapMode && swapSourceId && swapSourceId !== player.id) {
        trySwapWithGuard(swapSourceId, player.id);
        setSelectedPlayerId(player.id);
        setSwapSourceId(null);
        setSwapMode(false);
        return;
      }
      setSwapMode(true);
      setSwapSourceId(player.id);
      setSelectedPlayerId(player.id);
    },
    [swapMode, swapSourceId, trySwapWithGuard],
  );

  // Callbacks estáveis da mesa: o HeroTacticalPitch é memoizado e só
  // re-renderiza quando dragState/props mudam de verdade.
  const handleToggleSwapMode = useCallback(() => {
    setSwapMode((p) => !p);
    setSwapSourceId(null);
  }, []);
  const handleToggleFreeMode = useCallback(() => {
    handleToggleBoardMode(boardMode === 'free' ? 'swap' : 'free');
  }, [boardMode, handleToggleBoardMode]);

  /* ---------- drag & move (janela, 60fps) ---------- */

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSwapMode(false);
        setSwapSourceId(null);
        setDragState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!dragState) return;
    // Geometria da mesa cacheada no início do arrasto (a página não rola
    // durante o drag — scroll travado pelo blur + touch-none).
    const pitchEl = pitchRef.current;
    pitchRectRef.current = pitchEl ? pitchEl.getBoundingClientRect() : null;
    // Lista de escalação/banco: retângulo cacheado para o hit-test do drop.
    // (elementsFromPoint varria o SVG inteiro a cada frame e causava lag
    // ao encostar nos cantos da mesa.)
    rosterRectRef.current = document.querySelector<HTMLElement>('[data-testid="roster-list-scroll"]')?.getBoundingClientRect() ?? null;

    const flushPointer = () => {
      rafIdRef.current = null;
      const pending = pendingPointerRef.current;
      pendingPointerRef.current = null;
      if (!pending) return;
      const current = dragStateRef.current;
      if (!current) return;
      const dist = Math.hypot(pending.x - current.startClientX, pending.y - current.startClientY);
      const isDragging = current.isDragging || dist >= DRAG_THRESHOLD_PX;
      if (!isDragging) return;

      const { effectiveFormation: form } = latestRef.current;

      // Hit-test 100% geométrico (retângulos cacheados): zero layout, zero
      // varredura de DOM por frame — é isso que mantém o arrasto liso.
      const rosterRect = rosterRectRef.current;
      const insideRoster =
        rosterRect !== null &&
        pending.x >= rosterRect.left && pending.x <= rosterRect.right &&
        pending.y >= rosterRect.top && pending.y <= rosterRect.bottom;
      let hoverRosterPlayerId: string | null = null;
      if (insideRoster) {
        // A lista rola: o retângulo cacheado não muda, mas o scrollTop sim.
        // Lê só o scrollTop atual (sem forçar layout) e mapeia para a linha.
        const listEl = document.querySelector<HTMLElement>('[data-testid="roster-list-scroll"]');
        const rowEl = listEl?.querySelector<HTMLElement>('[data-roster-player-id]');
        if (listEl && rowEl) {
          const rowRect = rowEl.getBoundingClientRect();
          const rowH = rowRect.height || 36;
          const relY = pending.y - rowRect.top;
          const idx = Math.floor(relY / rowH);
          const rows = listEl.querySelectorAll<HTMLElement>('[data-roster-player-id]');
          const target = rows[idx];
          const targetId = target?.dataset.rosterPlayerId ?? null;
          if (targetId && targetId !== current.player.id) hoverRosterPlayerId = targetId;
        }
      }

      let pitchPoint: Point2D | null = null;
      let hoverPitchSlotIndex: number | null = null;
      const rect = pitchRectRef.current;
      if (rect && !hoverRosterPlayerId) {
        const grace = current.source === 'pitch' ? 28 : 4;
        const insidePitch =
          pending.x >= rect.left - grace && pending.x <= rect.right + grace &&
          pending.y >= rect.top - grace && pending.y <= rect.bottom + grace;
        if (insidePitch && rect.width > 0 && rect.height > 0) {
          // Inversa da projeção 3D: ponteiro -> ponto lógico do gramado,
          // para o card seguir o cursor e cair onde foi solto.
          const svgX = ((pending.x - rect.left) / rect.width) * PITCH_VIEWBOX.width;
          const svgY = ((pending.y - rect.top) / rect.height) * PITCH_VIEWBOX.height;
          const logical = unprojectFieldPoint(svgX, svgY);
          const rawX = logical.u * 100;
          const rawY = logical.v * 100;
          const isGk = current.source === 'pitch' && current.sourceSlotIndex === 0;
          pitchPoint = clampToPitchTrapezoid(rawX, rawY, isGk);
          const hitRadius = current.source === 'roster' && current.sourceSlotIndex === null ? 13 : 7.5;
          hoverPitchSlotIndex = findPitchSwapTarget(rawX, rawY, form.slots, current.sourceSlotIndex, hitRadius);
        }
      }

      // Early-exit: se nada mudou visualmente, não re-renderiza.
      const prev = current.pitchPoint;
      const pointUnchanged =
        (prev === null && pitchPoint === null) ||
        (prev !== null && pitchPoint !== null && prev.x === pitchPoint.x && prev.y === pitchPoint.y);
      if (
        pointUnchanged &&
        current.hoverPitchSlotIndex === hoverPitchSlotIndex &&
        current.hoverRosterPlayerId === hoverRosterPlayerId &&
        current.clientX === pending.x &&
        current.clientY === pending.y
      ) {
        return;
      }

      const nextState: ActiveDragState = { ...current, clientX: pending.x, clientY: pending.y, isDragging: true, pitchPoint, hoverPitchSlotIndex, hoverRosterPlayerId };
      // Atualiza o ref já: o pointerup (flush síncrono) lê daqui e precisa
      // da posição mais recente, não do último render.
      dragStateRef.current = nextState;
      setDragState(nextState);
    };

    const handlePointerMove = (e: PointerEvent) => {
      // Coalesce: guarda a última posição e processa no máximo 1x/frame.
      pendingPointerRef.current = { x: e.clientX, y: e.clientY };
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(flushPointer);
      }
    };

    const handlePointerUp = () => {
      // Aplica a última posição pendente antes de soltar (drop preciso).
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      flushPointer();
      const current = dragStateRef.current;
      if (!current) return;
      if (current.isDragging) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 60);
        const { startersVisual: curStarters, boardMode: mode, activeSlots: slots } = latestRef.current;

        if (current.hoverRosterPlayerId) {
          trySwapWithGuard(current.player.id, current.hoverRosterPlayerId);
          setSelectedPlayerId(current.player.id);
          setSwapMode(false);
          setSwapSourceId(null);
        } else if (current.source === 'pitch' && current.sourceSlotIndex !== null && current.pitchPoint && mode === 'free') {
          // Modo Livre: soltar em qualquer ponto do campo MOVE o jogador
          // (inclusive perto de outro atleta) — troca só no modo Trocar
          // ou arrastando para a lista/banco.
          const slotIdx = current.sourceSlotIndex;
          const pt = current.pitchPoint;
          const fallbackRole = slots[slotIdx]?.role ?? 'CM';
          const svgSlot = pitchPctToSvg(pt, fallbackRole);
          const nextRole = inferRoleFromPitchCoords(svgSlot.x, svgSlot.y, slotIdx);
          const committed = slots.map((s, i) => (i === slotIdx ? { x: svgSlot.x, y: svgSlot.y, role: nextRole } : { ...s }));
          onUpdateTactics({ customSlots: committed });
          setSelectedPlayerId(current.player.id);
          setConfirmNotice('Posicionamento livre salvo.');
        } else if (current.hoverPitchSlotIndex !== null) {
          const target = curStarters[current.hoverPitchSlotIndex];
          if (target && target.id !== current.player.id) {
            trySwapWithGuard(current.player.id, target.id);
            setSelectedPlayerId(current.player.id);
            setSwapMode(false);
            setSwapSourceId(null);
          }
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      pendingPointerRef.current = null;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState !== null, trySwapWithGuard, onUpdateTactics]);

  const handleStartPitchDrag = useCallback((player: PranchetaPlayer, slotIndex: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    // Sem foco no botão durante o arrasto: foco + reposicionamento no drop
    // fazia o navegador rolar a página ("desce o scroll" ao soltar).
    e.currentTarget.blur();
    // Não congelar rascunho aqui: o activeSlots passaria a ler o snapshot
    // antigo e reverteria a posição ao soltar. O commit usa latestRef.
    setDragState({
      player, source: 'pitch', sourceSlotIndex: slotIndex,
      startClientX: e.clientX, startClientY: e.clientY, clientX: e.clientX, clientY: e.clientY,
      isDragging: false, pitchPoint: null, hoverPitchSlotIndex: null, hoverRosterPlayerId: null,
    });
  }, [boardMode, activeSlots]);

  const handleStartRosterDrag = useCallback((player: PranchetaPlayer, starterIndex: number | null, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).blur?.();
    setDragState({
      player, source: 'roster', sourceSlotIndex: starterIndex,
      startClientX: e.clientX, startClientY: e.clientY, clientX: e.clientX, clientY: e.clientY,
      isDragging: false, pitchPoint: null, hoverPitchSlotIndex: null, hoverRosterPlayerId: null,
    });
  }, []);

  const hasCustomPositions = isCustomActive || Boolean(draftCustomSlots);
  const freeMode = boardMode === 'free';
  const showFloatingGhost = dragState?.isDragging && (dragState.source === 'roster' || Boolean(dragState.hoverRosterPlayerId));

  return (
    <div
      data-testid="prancheta-tactics-root"
      className={`relative flex flex-col text-white select-none ${dragState?.isDragging ? 'cursor-grabbing' : ''}`}
      style={{ backgroundColor: '#111412' }}
    >
      {confirmNotice && (
        <div className="relative z-20 mx-3 mt-2 rounded-[4px] border border-[#FFC53D]/50 bg-[#282B28] px-3 py-2 text-[12px] font-semibold text-[#FFE9A8]" role="status">
          {confirmNotice}
        </div>
      )}

      <main className="relative z-10 flex flex-col lg:flex-row">
        <CoachingControlsPanel
          settings={settings}
          onChangeSettings={handleSettingsChange}
          setPieces={setPieces}
          onChangeSetPieces={handleSetPiecesChange}
          starters={startersVisual}
          familiarityAvg={report.familiarityAvg}
          setPieceBonus={report.setPieceBonus}
          formations={allFormations}
          advancedInstructionOptions={ADVANCED_INSTRUCTION_OPTIONS}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <HeroTacticalPitch
            pitchRef={pitchRef}
            formation={effectiveFormation}
            starters={startersVisual}
            report={report}
            selectedPlayerId={selectedVisual.player.id}
            captainId={setPieces.captainId}
            swapMode={swapMode}
            swapSourceId={swapSourceId}
            freeMode={freeMode}
            hasCustomPositions={hasCustomPositions}
            showZones={showZones}
            confirmedFlash={confirmedFlash}
            dragState={dragState}
            onToggleSwapMode={handleToggleSwapMode}
            onToggleFreeMode={handleToggleFreeMode}
            onResetCustomPositions={handleResetCustom}
            onToggleZones={() => setShowZones((p) => !p)}
            onPickBestEleven={handlePickBestEleven}
            onConfirmTactics={handleConfirm}
            onSelectStarter={handlePlayerClick}
            onStartPitchDrag={handleStartPitchDrag}
          />

          <SquadRosterStrip
            formation={effectiveFormation}
            starters={startersVisual}
            bench={benchVisual}
            selectedPlayerId={selectedVisual.player.id}
            captainId={setPieces.captainId}
            swapMode={swapMode}
            swapSourceId={swapSourceId}
            draggingPlayerId={dragState?.isDragging ? dragState.player.id : null}
            hoverDropPlayerId={dragState?.isDragging ? dragState.hoverRosterPlayerId : null}
            onSelectPlayer={handlePlayerClick}
            onQuickSwapStart={handleQuickSwapStart}
            onStartRosterDrag={handleStartRosterDrag}
          />
        </div>

        <CoachingReportPanel
          selectedPlayer={selectedVisual.player}
          isSelectedStarter={selectedVisual.isStarter}
          isSelectedCaptain={selectedVisual.player.id === setPieces.captainId}
          report={report}
          onChangePlayerRole={handleChangePlayerRole}
          onChangePlayerDuty={handleChangePlayerDuty}
        />
      </main>

      {showFloatingGhost && dragState && (
        <div
          data-testid="drag-floating-ghost"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
          style={{ left: dragState.clientX, top: dragState.clientY }}
        >
          <div className="px-2.5 py-1.5 rounded-[5px] bg-[#282B28] border border-[#FFC53D] shadow-[0_14px_30px_rgba(0,0,0,0.78)] flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded-[3px] bg-[#FFC53D] text-[#1C1E1C] font-display text-[12px] font-bold tracking-wider leading-none">
              {dragState.player.position}
            </span>
            <span className="font-display text-[15px] font-bold uppercase tracking-wide text-white leading-none">
              {dragState.player.name}
            </span>
            <span className="font-display text-[15px] font-bold text-[#4ADE80] tabular-nums leading-none">
              {dragState.player.ovr}
            </span>
            {(dragState.hoverPitchSlotIndex !== null || dragState.hoverRosterPlayerId !== null) && (
              <span className="ml-1 px-1.5 py-0.5 rounded-[3px] bg-[#FFC53D] text-[#1A1202] text-[9.5px] font-extrabold uppercase tracking-wider leading-none">
                Trocar
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------- tradução das instruções avançadas ---------- */

function instructionsToAdvancedIds(ins: Cm16TeamInstructions): string[] {
  const ids: string[] = [];
  if (ins.passingStyle === 'curto') ids.push('passing-curto');
  if (ins.passingStyle === 'direto') ids.push('passing-direto');
  if (ins.tackling === 'duro') ids.push('tackling-duro');
  if (ins.attackFocus === 'pontas') ids.push('attack-pontas');
  if (ins.attackFocus === 'centro') ids.push('attack-centro');
  if (ins.marking === 'individual') ids.push('marking-individual');
  if (ins.offsideTrap) ids.push('offside-trap');
  if (ins.counterPress) ids.push('counter-press');
  return ids;
}

function advancedIdsToInstructions(ids: string[], base: Cm16TeamInstructions): Cm16TeamInstructions {
  return {
    ...base,
    passingStyle: ids.includes('passing-direto') ? 'direto' : ids.includes('passing-curto') ? 'curto' : 'misto',
    tackling: ids.includes('tackling-duro') ? 'duro' : base.tackling === 'duro' ? 'normal' : base.tackling,
    attackFocus: ids.includes('attack-pontas') ? 'pontas' : ids.includes('attack-centro') ? 'centro' : 'misto',
    marking: ids.includes('marking-individual') ? 'individual' : 'zona',
    offsideTrap: ids.includes('offside-trap'),
    counterPress: ids.includes('counter-press'),
  };
}
