import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { INDIVIDUAL_TRAINING_LABELS } from '../../../game/cm16Systems';
import {
  INTENSIVE_TREATMENT_COST_BRL,
  MAX_MENTORING_PAIRS,
  RETRAINABLE_POSITIONS_BY_BASE,
} from '../../../game/clubLifeEngine';
import { computePlayerPersonality } from '../../../game/deepSystems';
import {
  formatCurrencyShortBRL,
  previewSquadShirtNumberChange,
  selectSaleBuyerClub,
} from '../../../game/simulationLoop';
import type {
  Club,
  GameState,
  IndividualTrainingFocus,
  PlayerPosition,
  PlayerPromise,
} from '../../../game/types';
import { POSITION_LABEL_PT } from '../../../game/worldGenerator';
import {
  CheckMarkIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseCrossIcon,
  MedicalCrossIcon,
  SocialFeedIcon,
} from '../PranchetaIcons';
import { CountryFlagBadge } from './CountryFlagBadge';
import {
  FitnessBoltIcon,
  MoraleFaceIcon,
  SentimentCircleBadge,
  SharpnessGemIcon,
} from './StatusIcons';
import {
  buildDetailedAttributeGroups,
  getOvrAccentHex,
  sanitizeDisplayAmpersand,
  type SquadHubPlayerRow,
  type SquadHubTab,
} from './squadHubAdapter';
import {
  deriveSummary,
  deriveTraits,
  getSummaryBoxClass,
  type HubTraitItem,
} from '../transferHub/transferHubAdapter';

// PRESERVAÇÃO INEGOCIÁVEL DO NOSSO MODELO 3D LOW-POLY (player_3d.glb)
const Player3DPreview = lazy(() =>
  import('../Player3DPreview').then((m) => ({ default: m.Player3DPreview }))
);

export interface SquadHubInspectorProps {
  row: SquadHubPlayerRow;
  club: Club;
  state: GameState;
  marketOpen: boolean;
  activeTab: SquadHubTab;
  onSelectTab?: (tab: SquadHubTab) => void;
  onRenewContract: (playerId: string, extraYears?: number, weeklyWage?: number) => void;
  onSellPlayer: (playerId: string) => void;
  onLoanPlayer?: (playerId: string, targetClubId: string) => void;
  onToggleLoanList?: (playerId: string) => void;
  onAcceptLoanOffer?: (offerId: string) => void;
  onRejectLoanOffer?: (offerId: string) => void;
  onStartPlayerConversation?: (playerId: string) => void;
  onAnswerConversation?: (conversationId: string, decision: 'accept' | 'decline') => void;
  onSetIndividualTraining?: (playerId: string, focus: IndividualTrainingFocus) => void;
  onSetPositionRetraining?: (playerId: string, targetPosition: PlayerPosition | null) => string;
  onCreateMentoringPair?: (mentorId: string, menteeId: string) => string;
  onRemoveMentoringPair?: (pairId: string) => void;
  onMedicalRiskDecision?: (playerId: string, mode: 'poupar' | 'intensivo' | 'sacrificio') => string;
  onRegisterPromise?: (playerId: string, kind: PlayerPromise['kind']) => string;
  onPraisePlayer?: (playerId: string) => void;
  onCriticizePlayer?: (playerId: string) => void;
  onReassignShirtNumber?: (playerId: string, chosenNumber: number) => void;
  onInlineFeedback?: (msg: string) => void;
  onCloseMobileSheet?: () => void;
}

export function SquadHubInspector({
  row,
  club,
  state,
  marketOpen,
  activeTab,
  onSelectTab,
  onRenewContract,
  onSellPlayer,
  onLoanPlayer,
  onToggleLoanList,
  onAcceptLoanOffer,
  onRejectLoanOffer,
  onStartPlayerConversation,
  onAnswerConversation,
  onSetIndividualTraining,
  onSetPositionRetraining,
  onCreateMentoringPair,
  onRemoveMentoringPair,
  onMedicalRiskDecision,
  onRegisterPromise,
  onPraisePlayer,
  onCriticizePlayer,
  onReassignShirtNumber,
  onInlineFeedback,
  onCloseMobileSheet,
}: SquadHubInspectorProps) {
  const { player } = row;
  const ovrHex = getOvrAccentHex(player.overall);

  // Estados compactos de ações sob demanda (não poluem a visualização limpa do FIFA)
  const [showPromiseBox, setShowPromiseBox] = useState(false);
  const [promiseKind, setPromiseKind] = useState<PlayerPromise['kind']>('titularidade');
  const [showCtDrawer, setShowCtDrawer] = useState(false);
  const [retrainTarget, setRetrainTarget] = useState<PlayerPosition | ''>('');
  const [selectedMentorPartnerId, setSelectedMentorPartnerId] = useState<string>('');
  const [showRenewBox, setShowRenewBox] = useState(false);
  const [renewYears, setRenewYears] = useState<number>(2);
  const [renewWagePct, setRenewWagePct] = useState<number>(12);
  const [showDirectLoanBox, setShowDirectLoanBox] = useState(false);
  const [directLoanClubId, setDirectLoanClubId] = useState<string>('');
  const [confirmSell, setConfirmSell] = useState(false);
  const [showShirtModal, setShowShirtModal] = useState(false);
  const [selectedShirtNumber, setSelectedShirtNumber] = useState<number>(row.shirtNumber);
  const [hoveredShirtNumber, setHoveredShirtNumber] = useState<number | null>(null);

  useEffect(() => {
    setShowPromiseBox(false);
    setShowRenewBox(false);
    setShowDirectLoanBox(false);
    setConfirmSell(false);
    setRetrainTarget('');
    setSelectedMentorPartnerId('');
    setShowShirtModal(false);
    setSelectedShirtNumber(row.shirtNumber);
    setHoveredShirtNumber(null);
  }, [player.id]);

  useEffect(() => {
    if (!showShirtModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowShirtModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showShirtModal]);

  const ownerByShirtNumber = useMemo(() => {
    const map = new Map<number, (typeof club.players)[number]>();
    for (const p of club.players) {
      if (typeof p.shirtNumber === 'number' && p.shirtNumber >= 1 && p.shirtNumber <= 99) {
        map.set(Math.floor(p.shirtNumber), p);
      }
    }
    return map;
  }, [club.players]);

  const shirtNumberPreview = useMemo(() => {
    if (!showShirtModal) return null;
    return previewSquadShirtNumberChange(state, player.id, selectedShirtNumber);
  }, [showShirtModal, state, player.id, selectedShirtNumber]);

  const inspectedShirtNumber = hoveredShirtNumber ?? selectedShirtNumber;
  const inspectedShirtOwner = ownerByShirtNumber.get(inspectedShirtNumber) ?? null;

  const personality = useMemo(() => computePlayerPersonality(player), [player]);
  const detailedGroups = useMemo(
    () => buildDetailedAttributeGroups(player, personality),
    [player, personality]
  );

  const playerConversations = useMemo(
    () => (state.conversations ?? []).filter((c) => c.playerId === player.id && !c.resolved),
    [state.conversations, player.id]
  );

  const playerPromises = useMemo(
    () => (state.activePromises ?? []).filter((pr) => pr.playerId === player.id && pr.status === 'ativa'),
    [state.activePromises, player.id]
  );

  const allowedRetrainPositions = useMemo(() => {
    if (player.position === 'GK') return [];
    const base = RETRAINABLE_POSITIONS_BY_BASE[player.position] ?? [];
    return base.filter(
      (pos) => pos !== player.position && !(player.secondaryPositions ?? []).includes(pos)
    );
  }, [player]);

  const activeMentoringPairs = club.mentoringPairs ?? [];
  const playerMentoringPair = useMemo(
    () =>
      activeMentoringPairs.find(
        (mp) => mp.mentorId === player.id || mp.menteeId === player.id
      ) ?? null,
    [activeMentoringPairs, player.id]
  );

  const mentoringCandidates = useMemo(() => {
    if (player.age >= 26) {
      return club.players
        .filter((p) => p.id !== player.id && p.age <= 23)
        .sort((a, b) => b.potential - a.potential);
    }
    if (player.age <= 23) {
      return club.players
        .filter((p) => p.id !== player.id && p.age >= 26)
        .sort((a, b) => b.attributes.ldr + b.overall - (a.attributes.ldr + a.overall));
    }
    return [];
  }, [club.players, player.id, player.age]);

  const playerMap = useMemo(
    () => new Map(club.players.map((p) => [p.id, p])),
    [club.players]
  );

  const loanDestinationClubs = useMemo(
    () =>
      state.clubs
        .filter((c) => c.id !== club.id)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [state.clubs, club.id]
  );

  const playerLoanOffers = useMemo(
    () => (state.loanOffers ?? []).filter((o) => o.playerId === player.id),
    [state.loanOffers, player.id]
  );

  const currentFocus: IndividualTrainingFocus = player.individualTraining ?? 'equilibrado';

  const unifiedSummary = useMemo(() => deriveSummary(player), [player]);
  const unifiedTraits = useMemo(() => deriveTraits(player), [player]);
  const skillMoves = useMemo(
    () => Math.max(1, Math.min(5, Math.round((player.attributes.dri - 45) / 10))),
    [player.attributes.dri]
  );
  const weakFoot = useMemo(
    () => (player.preferredFoot === 'both' ? 5 : Math.max(2, Math.min(4, Math.round((player.attributes.pas - 50) / 12) + 2))),
    [player.preferredFoot, player.attributes.pas]
  );
  const attackWorkRate = player.attributes.pac + player.attributes.sho >= 150 ? 'Alta' : player.attributes.pac + player.attributes.sho >= 120 ? 'Média' : 'Baixa';
  const defenseWorkRate = player.attributes.def + player.attributes.phy >= 148 ? 'Alta' : player.attributes.def + player.attributes.phy >= 118 ? 'Média' : 'Baixa';

  const INSPECTOR_PAGES: Array<{ id: SquadHubTab; label: string }> = [
    { id: 'status', label: 'Situação' },
    { id: 'attributes', label: 'Visão Geral' },
    { id: 'financial', label: 'Contrato e Valor' },
    { id: 'stats', label: 'Estatísticas' },
  ];
  const currentPageIndex = Math.max(0, INSPECTOR_PAGES.findIndex((p) => p.id === activeTab));

  const renderTraitGlyph = (icon: HubTraitItem['icon']) => {
    switch (icon) {
      case 'zap':
        return (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M9 1.5L3.5 9h4.2L7 14.5 12.5 7H8.3L9 1.5z" />
          </svg>
        );
      case 'shield':
        return (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4l5-2z" />
          </svg>
        );
      case 'target':
      case 'crosshair':
        return (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="8" cy="8" r="5" />
            <circle cx="8" cy="8" r="1.8" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M8 2l1.6 3.7L13.5 7l-3.2 2.4.9 3.9L8 11.3 4.8 13.3l.9-3.9L2.5 7l3.9-1.3L8 2z" />
          </svg>
        );
    }
  };

  return (
    <section
      aria-label={`Inspetor do atleta ${player.name}`}
      className="flex min-h-0 flex-1 flex-col items-stretch gap-3 lg:flex-row"
    >
      {/* Mobile sheet back header */}
      {onCloseMobileSheet && (
        <div className="flex shrink-0 items-center justify-between rounded-[10px] border border-white/[0.08] bg-[#141517] px-3 py-2 lg:hidden">
          <button
            type="button"
            onClick={onCloseMobileSheet}
            className="focus-ring inline-flex items-center gap-1.5 text-xs font-semibold text-white"
          >
            <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
            <span>Voltar ao elenco</span>
          </button>
          <span className="text-[11px] font-medium text-[#9b9fa7]">Ficha do Atleta</span>
        </div>
      )}

      {/* COLUNA 2 (CENTRO): Card do PlayerInspector harmonizado em Ardósia Noturna (rodapé de setas fixo sem sobreposição) */}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-white/[0.08] bg-[#161917]/92">
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-3 lg:px-6 lg:pt-5">
        {/* Cabeçalho de Identidade idêntico ao PlayerInspector.tsx */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline">
              <span
                className="text-[22px] font-bold leading-none tabular-nums"
                style={{ color: ovrHex }}
              >
                {player.overall}
              </span>
              <span className="mx-2 text-[18px] font-light leading-none text-white/25">|</span>
              <span className="text-[19px] font-medium leading-none tracking-wide text-[#b5b8c0]">
                {row.positionLabel}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium tabular-nums text-[#8d9199]">
              {onReassignShirtNumber ? (
                <button
                  type="button"
                  title="Alterar número da camisa"
                  aria-label={`Alterar número da camisa de ${player.name}, atualmente ${row.shirtNumber}`}
                  onClick={() => {
                    setSelectedShirtNumber(row.shirtNumber);
                    setHoveredShirtNumber(null);
                    setShowShirtModal(true);
                  }}
                  className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-[#e6e8ec] transition-colors hover:border-[#eab308]/60 hover:bg-white/[0.1] hover:text-white"
                >
                  <span>Nº {row.shirtNumber}</span>
                  <span className="text-[10px] font-medium text-[#9b9fa7]">Alterar Nº</span>
                </button>
              ) : (
                <span>Nº {row.shirtNumber}</span>
              )}
              {row.isStarter && <span>· Titular</span>}
            </div>
          </div>

          {row.firstName && (
            <p className="mt-1.5 text-[13px] font-medium leading-tight text-[#9b9fa7]">
              {row.firstName}
            </p>
          )}

          <div className="mt-0.5 flex items-center gap-2.5">
            <CountryFlagBadge
              code={row.countryCode}
              label={player.nationality}
              className="h-4 w-6 shrink-0 rounded-[2px] shadow-sm ring-1 ring-white/15"
            />
            <h2 className="truncate text-[25px] font-bold leading-tight tracking-tight text-white lg:text-[27px]">
              {row.lastName}
            </h2>
          </div>

          {/* Grade Bio 3 Colunas idêntica ao protótipo */}
          <div className="mt-3.5 grid grid-cols-[54px_1fr_76px] gap-3 border-b border-white/[0.08] pb-3.5">
            <div>
              <div className="text-[11px] font-medium text-[#8d9199]">Idade</div>
              <div className="mt-0.5 text-[13px] font-semibold tabular-nums text-white">
                {player.age}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#8d9199]">Altura e Peso</div>
              <div className="mt-0.5 whitespace-nowrap text-[13px] font-semibold tabular-nums text-white">
                {row.heightWeightLabel}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#8d9199]">Pé Pref.</div>
              <div className="mt-0.5 text-[13px] font-semibold text-white">
                {row.preferredFootPt}
              </div>
            </div>
          </div>
        </div>

        {/* ===================== SUB-ABA 1: SITUAÇÃO ===================== */}
        {activeTab === 'status' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
            <div>
              <h3 className="mb-2 text-[13.5px] font-semibold text-white">Situação do Atleta</h3>
              <dl className="grid grid-cols-[118px_1fr] gap-y-1.5 text-[13px]">
                <dt className="text-[#8e929a]">Situação</dt>
                <dd className="font-medium text-[#f2f4f7]">{row.statusSummary}</dd>

                <dt className="text-[#8e929a]">Papel no Elenco</dt>
                <dd className="font-medium text-[#f2f4f7]">
                  {row.rolePt}
                  {row.isCaptain ? ' · Capitão' : ''}
                  {player.loanListed ? ' · Empréstimo' : ''}
                  {player.transferListed ? ' · Transferência' : ''}
                </dd>

                <dt className="text-[#8e929a]">Forma</dt>
                <dd className="font-medium text-[#f2f4f7]">{row.formLabelPt}</dd>

                <dt className="text-[#8e929a]">Disponibilidade</dt>
                <dd
                  data-testid="player-availability"
                  className={`font-medium ${
                    row.availabilityTone === 'danger'
                      ? 'text-[#ef5b5b]'
                      : row.availabilityTone === 'warning'
                        ? 'text-[#ebb222]'
                        : 'text-[#f2f4f7]'
                  }`}
                >
                  {row.availabilityLabel}
                </dd>
              </dl>

              <h3 className="mt-4 mb-2 text-[13.5px] font-semibold text-white">Impacto em Campo</h3>
              <dl className="grid grid-cols-[118px_1fr] gap-y-1.5 text-[13px]">
                <dt className="text-[#8e929a]">Condição</dt>
                <dd className="flex items-center gap-2 font-semibold tabular-nums text-[#28d157]">
                  <FitnessBoltIcon />
                  <span>{player.stamina}</span>
                </dd>

                <dt className="text-[#8e929a]">Ritmo</dt>
                <dd className="flex items-center gap-2 font-semibold tabular-nums text-[#ebb222]">
                  <SharpnessGemIcon />
                  <span>{row.sharpnessValue}</span>
                </dd>

                <dt className="text-[#8e929a]">Moral</dt>
                <dd className="flex items-center gap-2 font-medium">
                  <MoraleFaceIcon morale={row.moraleLevelPt} size="sm" />
                  <span
                    className={
                      row.moraleLevelPt === 'Feliz'
                        ? 'text-[#28d157]'
                        : row.moraleLevelPt === 'Satisfeito'
                          ? 'text-[#ebb222]'
                          : 'text-[#eb5348]'
                    }
                  >
                    {row.moraleLevelPt}
                  </span>
                </dd>
              </dl>

              {/* DM (aparece somente quando lesionado ou no sacrifício) */}
              {(player.injuredDays > 0 || player.playingOnInjection) && onMedicalRiskDecision && (
                <div className="mt-3.5 space-y-2 rounded-[10px] border border-[#e34b4b]/35 bg-[#e34b4b]/10 p-2.5 text-[11.5px]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#fca5a5]">
                    <MedicalCrossIcon className="h-3.5 w-3.5" aria-hidden />
                    <span>Decisão Médica (DM)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInlineFeedback?.(onMedicalRiskDecision(player.id, 'poupar'))}
                      className="focus-ring rounded-[7px] border border-white/15 bg-white/[0.06] py-1.5 text-[11px] font-semibold text-white hover:bg-white/[0.12]"
                    >
                      Poupar
                    </button>
                    <button
                      type="button"
                      disabled={player.playingOnInjection || player.medicalRiskMode === 'intensivo'}
                      onClick={() => onInlineFeedback?.(onMedicalRiskDecision(player.id, 'intensivo'))}
                      className="focus-ring rounded-[7px] bg-[#2563eb] py-1.5 text-[11px] font-semibold text-white hover:bg-[#3b82f6] disabled:opacity-40"
                    >
                      Intensivo ({(INTENSIVE_TREATMENT_COST_BRL / 1000).toFixed(0)}k)
                    </button>
                    <button
                      type="button"
                      disabled={player.playingOnInjection || player.injuredDays > 8}
                      onClick={() => onInlineFeedback?.(onMedicalRiskDecision(player.id, 'sacrificio'))}
                      className="focus-ring rounded-[7px] bg-[#b45309] py-1.5 text-[11px] font-semibold text-white hover:bg-[#d97706] disabled:opacity-40"
                    >
                      Sacrifício
                    </button>
                  </div>
                </div>
              )}

              {/* Conversas pendentes deste atleta */}
              {playerConversations.length > 0 && (
                <div className="mt-3.5 space-y-2 rounded-[10px] border border-white/[0.08] bg-white/[0.03] p-2.5 text-[11.5px]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#38bdf8]">
                    <SocialFeedIcon className="h-3.5 w-3.5" aria-hidden />
                    <span>Conversa Aberta ({playerConversations.length})</span>
                  </div>
                  {playerConversations.map((c) => (
                    <div key={c.id} className="space-y-1.5">
                      <p className="text-[#d8dbe2]">
                        &ldquo;{sanitizeDisplayAmpersand(c.message)}&rdquo;
                      </p>
                      {onAnswerConversation && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAnswerConversation(c.id, 'accept')}
                            className="focus-ring flex-1 rounded-[7px] bg-[#24c953] py-1.5 text-[11px] font-bold text-[#0c1a10] hover:bg-[#28d157]"
                          >
                            Atender (+Moral)
                          </button>
                          <button
                            type="button"
                            onClick={() => onAnswerConversation(c.id, 'decline')}
                            className="focus-ring flex-1 rounded-[7px] border border-white/15 bg-white/[0.05] py-1.5 text-[11px] font-semibold text-white/85 hover:bg-white/[0.1]"
                          >
                            Pedir paciência
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rodapé 2x2 de bolinhas de sentimento + Faixa compacta de ações do vestiário */}
            <div className="mt-3 border-t border-white/[0.08] pt-3">
              <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#d8dbe2]">Desempenho</span>
                  <SentimentCircleBadge sentiment={row.statusBadges.desempenho} label="Desempenho" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#d8dbe2]">Tempo de Jogo</span>
                  <SentimentCircleBadge sentiment={row.statusBadges.tempoDeJogo} label="Tempo de Jogo" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#d8dbe2]">Desempenho do Time</span>
                  <SentimentCircleBadge sentiment={row.statusBadges.equipe} label="Desempenho do Time" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#d8dbe2]">Contrato</span>
                  <SentimentCircleBadge sentiment={row.statusBadges.contrato} label="Contrato" />
                </div>
              </div>

              {/* Faixa discreta de ações do vestiário */}
              {(onPraisePlayer || onCriticizePlayer || onRegisterPromise || onStartPlayerConversation) && (
                <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onPraisePlayer && (
                      <button
                        type="button"
                        onClick={() => onPraisePlayer(player.id)}
                        className="focus-ring flex-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#d8dbe2] transition-colors hover:border-[#28d157]/45 hover:bg-[#28d157]/12 hover:text-white"
                      >
                        Elogiar
                      </button>
                    )}
                    {onCriticizePlayer && (
                      <button
                        type="button"
                        onClick={() => onCriticizePlayer(player.id)}
                        className="focus-ring flex-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#d8dbe2] transition-colors hover:border-[#ebb222]/45 hover:bg-[#ebb222]/12 hover:text-white"
                      >
                        Cobrar
                      </button>
                    )}
                    {onRegisterPromise && (
                      <button
                        type="button"
                        onClick={() => setShowPromiseBox((prev) => !prev)}
                        className={`focus-ring flex-1 rounded-[8px] border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
                          showPromiseBox
                            ? 'border-white/30 bg-white text-[#121316]'
                            : 'border-white/[0.1] bg-white/[0.04] text-[#d8dbe2] hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        Promessa{playerPromises.length > 0 ? ` (${playerPromises.length})` : ''}
                      </button>
                    )}
                    {onStartPlayerConversation && (
                      <button
                        type="button"
                        onClick={() => onStartPlayerConversation(player.id)}
                        className="focus-ring rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#d8dbe2] hover:bg-white/[0.08] hover:text-white"
                      >
                        Conversa
                      </button>
                    )}
                  </div>

                  {showPromiseBox && onRegisterPromise && (
                    <div className="flex items-center gap-1.5 rounded-[8px] border border-white/[0.08] bg-[#101113]/80 p-2">
                      <select
                        aria-label="Tipo de promessa ao atleta"
                        value={promiseKind}
                        onChange={(e) => setPromiseKind(e.target.value as PlayerPromise['kind'])}
                        className="focus-ring h-7 min-w-0 flex-1 rounded-[6px] border border-white/[0.1] bg-[#181a1e] px-2 text-[11px] text-white"
                      >
                        <option value="titularidade">3 jogos titular (30d)</option>
                        <option value="minutos">Sequência 3 jogos (30d)</option>
                        <option value="renovacao">Renovar contrato (30d)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          onInlineFeedback?.(onRegisterPromise(player.id, promiseKind));
                          setShowPromiseBox(false);
                        }}
                        className="focus-ring h-7 shrink-0 rounded-[6px] bg-white px-2.5 text-[11px] font-bold text-[#121316]"
                      >
                        Firmar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================== SUB-ABA 2: ESTATÍSTICAS ===================== */}
        {activeTab === 'stats' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
            <div>
              <h3 className="mb-2.5 text-[13.5px] font-semibold text-white">
                Estatísticas da Temporada
              </h3>
              <dl className="grid grid-cols-[148px_1fr] gap-y-2 text-[13px] tabular-nums">
                <dt className="text-[#8e929a]">Jogos</dt>
                <dd className="font-semibold text-white">
                  {player.appearances} ({row.estimatedStarts} titular)
                </dd>

                <dt className="text-[#8e929a]">Minutos</dt>
                <dd className="font-semibold text-white">{row.estimatedMinutes}&apos;</dd>

                <dt className="text-[#8e929a]">Gols / Assistências</dt>
                <dd className="font-semibold text-white">
                  {player.goals}G · {player.assists}A
                </dd>

                <dt className="text-[#8e929a]">Jogos s/ Gol</dt>
                <dd className="font-semibold text-white">
                  {player.cleanSheets ?? 0}
                  {player.position === 'GK' && typeof player.saves === 'number'
                    ? ` (${player.saves} defesas)`
                    : ''}
                </dd>

                <dt className="text-[#8e929a]">Precisão de Passe</dt>
                <dd className="font-semibold text-[#28d157]">{row.passAccuracyPct}%</dd>

                <dt className="text-[#8e929a]">Desarmes Ganhos</dt>
                <dd className="font-semibold text-white">{row.tacklesWonPct}%</dd>

                <dt className="text-[#8e929a]">Disciplina</dt>
                <dd className="font-semibold text-white">
                  {player.yellowCards} CA · {player.redCards} CV
                </dd>

                <dt className="text-[#8e929a]">Seleção</dt>
                <dd className="font-semibold text-white">
                  {player.internationalCaps ?? 0} jogos
                  {(player.internationalGoals ?? 0) > 0
                    ? ` · ${player.internationalGoals}G`
                    : ''}
                </dd>
              </dl>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[13px]">
              <span className="text-[#8e929a]">Nota Média</span>
              <span className="text-[16px] font-bold tabular-nums text-[#28d157]">
                {player.appearances > 0 ? player.averageRating.toFixed(1) : '—'}
              </span>
            </div>
          </div>
        )}

        {/* ===================== SUB-ABA 3: VISÃO GERAL E ATRIBUTOS (UNIFICADO COM MERCADO) ===================== */}
        {activeTab === 'attributes' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
            <div>
              {/* Fintas / Perna ruim / Valor / Dedicação (idêntico ao Mercado) */}
              <div className="grid grid-cols-3 gap-2 border-b border-white/[0.08] pb-3 text-[11px]">
                <div className="space-y-1.5">
                  <div>
                    <div className="text-[#8e929a]">Fintas</div>
                    <div className="mt-0.5 tracking-tight text-[#EAB308]" aria-label={`Fintas: ${skillMoves} de 5`}>
                      {'★'.repeat(skillMoves)}
                      <span className="text-white/20">{'★'.repeat(5 - skillMoves)}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e929a]">Perna ruim</div>
                    <div className="mt-0.5 tracking-tight text-[#EAB308]" aria-label={`Perna ruim: ${weakFoot} de 5`}>
                      {'★'.repeat(weakFoot)}
                      <span className="text-white/20">{'★'.repeat(5 - weakFoot)}</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div>
                    <div className="text-[#8e929a]">Valor de Mercado</div>
                    <div className="mt-0.5 text-[12px] font-bold tabular-nums text-[#22C55E]">
                      {formatCurrencyShortBRL(player.marketValue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e929a]">Salário</div>
                    <div className="mt-0.5 text-[12px] font-semibold tabular-nums text-white">
                      {formatCurrencyShortBRL(player.weeklyWage)}/sem
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div>
                    <div className="text-[#8e929a]">Dedicação Ataque</div>
                    <div className="mt-0.5 text-[12px] font-semibold text-white">{attackWorkRate}</div>
                  </div>
                  <div>
                    <div className="text-[#8e929a]">Dedicação Defesa</div>
                    <div className="mt-0.5 text-[12px] font-semibold text-white">{defenseWorkRate}</div>
                  </div>
                </div>
              </div>

              {/* Resumo (6 caixas) + Características Hexagonais (fonte única com o Mercado) */}
              <div className="mt-3 grid grid-cols-12 gap-3 border-b border-white/[0.08] pb-3">
                <div className="col-span-7">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9b9fa7]">
                    Resumo
                  </div>
                  <div className="space-y-1.5">
                    {[
                      { label: 'Cap. atlética', value: unifiedSummary.capAtletica },
                      { label: 'Hab. técnica', value: unifiedSummary.habTecnica },
                      { label: 'Finalizações', value: unifiedSummary.finalizacoes },
                      { label: 'Passes', value: unifiedSummary.passes },
                      { label: 'Defesa', value: unifiedSummary.defesa },
                      { label: 'Mentalidade', value: unifiedSummary.mentalidade },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate text-[#d8dbe2]">{item.label}</span>
                        <span
                          className={`inline-flex w-8 justify-center rounded-[2px] py-0.5 text-[11px] font-extrabold tabular-nums ${getSummaryBoxClass(
                            item.value
                          )}`}
                        >
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-span-5">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9b9fa7]">
                      Características
                    </span>
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-[2px] bg-white/90 text-[10px] font-extrabold tabular-nums text-[#111412]">
                      {unifiedTraits.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[0, 1, 2, 3, 4, 5].map((slot) => {
                      const trait = unifiedTraits[slot];
                      return (
                        <div
                          key={slot}
                          title={trait ? `${trait.label}: ${trait.shortDesc}` : 'Slot vazio'}
                          className="relative flex h-10 w-9 items-center justify-center"
                        >
                          <svg viewBox="0 0 40 44" className="h-full w-full" aria-hidden="true">
                            <polygon
                              points="20,2 38,12 38,32 20,42 2,32 2,12"
                              fill={trait ? 'rgba(220,38,38,0.28)' : 'rgba(255,255,255,0.08)'}
                              stroke={trait ? '#FCA5A5' : 'rgba(255,255,255,0.14)'}
                              strokeWidth={trait ? '1.6' : '1'}
                            />
                          </svg>
                          {trait && (
                            <div className="pointer-events-none absolute flex items-center justify-center">
                              {renderTraitGlyph(trait.icon)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {unifiedTraits.length > 0 && (
                    <p className="mt-1.5 text-[10px] leading-snug text-[#c4cbc7]">
                      <strong className="text-white">{unifiedTraits.map((t) => t.label).join(' · ')}</strong>
                    </p>
                  )}
                </div>
              </div>

              <h3 className="mt-3.5 mb-2 text-[13.5px] font-semibold text-white">
                Principais Destaques
              </h3>
              <div className="space-y-2">
                {row.attributeHighlights.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="text-[#c8cbd2]">{item.label}</span>
                      <span
                        className="font-bold tabular-nums"
                        style={{ color: getOvrAccentHex(item.value) }}
                      >
                        {item.value}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${item.value}%`,
                          backgroundColor: getOvrAccentHex(item.value),
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Seção recolhível discreta: Treino Individual, Retreino, Mentoria e 16 Atributos */}
              <div className="mt-3.5 border-t border-white/[0.07] pt-2.5">
                <button
                  type="button"
                  onClick={() => setShowCtDrawer((prev) => !prev)}
                  className="focus-ring flex w-full items-center justify-between rounded-[8px] border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11.5px] font-semibold text-[#d8dbe2] hover:bg-white/[0.06] hover:text-white"
                >
                  <span>Treino, Mentoria e 16 Atributos</span>
                  {showCtDrawer ? (
                    <ChevronUpIcon className="h-3.5 w-3.5 text-[#9b9fa7]" aria-hidden />
                  ) : (
                    <ChevronDownIcon className="h-3.5 w-3.5 text-[#9b9fa7]" aria-hidden />
                  )}
                </button>

                {showCtDrawer && (
                  <div className="mt-2.5 space-y-3 rounded-[10px] border border-white/[0.07] bg-[#101113]/85 p-3 text-[11.5px]">
                    {/* Treino Individual */}
                    {onSetIndividualTraining && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[#8e929a]">
                          Treino Individual
                        </span>
                        <select
                          aria-label="Foco de treino individual"
                          value={currentFocus}
                          onChange={(e) =>
                            onSetIndividualTraining(
                              player.id,
                              e.target.value as IndividualTrainingFocus
                            )
                          }
                          className="focus-ring h-8 w-full rounded-[7px] border border-white/[0.1] bg-[#181a1e] px-2 text-xs text-white"
                        >
                          {(Object.keys(INDIVIDUAL_TRAINING_LABELS) as IndividualTrainingFocus[]).map(
                            (focusKey) => (
                              <option key={focusKey} value={focusKey}>
                                {sanitizeDisplayAmpersand(INDIVIDUAL_TRAINING_LABELS[focusKey].label)}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                    )}

                    {/* Retreino de Posição */}
                    {onSetPositionRetraining && (
                      <div className="space-y-1.5 border-t border-white/[0.06] pt-2">
                        <div className="text-[11px] font-medium text-[#8e929a]">
                          Retreino de Posição
                        </div>
                        {player.positionRetraining ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-white tabular-nums">
                              {POSITION_LABEL_PT[player.position]} →{' '}
                              <strong className="text-[#28d157]">
                                {POSITION_LABEL_PT[player.positionRetraining.targetPosition]}
                              </strong>{' '}
                              ({Math.round(player.positionRetraining.progress)}%)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onInlineFeedback?.(onSetPositionRetraining(player.id, null))
                              }
                              className="text-[11px] font-semibold text-[#ef5b5b] hover:underline"
                            >
                              Parar
                            </button>
                          </div>
                        ) : allowedRetrainPositions.length > 0 ? (
                          <div className="flex gap-1.5">
                            <select
                              aria-label="Nova posição para retreino"
                              value={retrainTarget || allowedRetrainPositions[0]}
                              onChange={(e) => setRetrainTarget(e.target.value as PlayerPosition)}
                              className="focus-ring h-7 min-w-0 flex-1 rounded-[6px] border border-white/[0.1] bg-[#181a1e] px-2 text-[11px] text-white"
                            >
                              {allowedRetrainPositions.map((pos) => (
                                <option key={pos} value={pos}>
                                  Aprender {POSITION_LABEL_PT[pos]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const target = (retrainTarget ||
                                  allowedRetrainPositions[0]) as PlayerPosition;
                                onInlineFeedback?.(onSetPositionRetraining(player.id, target));
                              }}
                              className="focus-ring h-7 shrink-0 rounded-[6px] bg-white px-2.5 text-[11px] font-bold text-[#121316]"
                            >
                              Iniciar
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#8e929a]">
                            Sem posições novas disponíveis para adaptação.
                          </p>
                        )}
                      </div>
                    )}

                    {/* Mentoria */}
                    {onCreateMentoringPair && onRemoveMentoringPair && (
                      <div className="space-y-1.5 border-t border-white/[0.06] pt-2">
                        <div className="flex items-center justify-between text-[11px] text-[#8e929a]">
                          <span>Mentoria</span>
                          <span className="tabular-nums">
                            {activeMentoringPairs.length}/{MAX_MENTORING_PAIRS}
                          </span>
                        </div>
                        {playerMentoringPair ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-white tabular-nums">
                              {playerMap.get(playerMentoringPair.mentorId)?.shortName ?? 'Mentor'} →{' '}
                              <strong>
                                {playerMap.get(playerMentoringPair.menteeId)?.shortName ?? 'Jovem'}
                              </strong>{' '}
                              ({Math.round(playerMentoringPair.progress)}%)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onRemoveMentoringPair(playerMentoringPair.id);
                                onInlineFeedback?.('Mentoria encerrada.');
                              }}
                              className="shrink-0 text-[11px] font-semibold text-[#ef5b5b] hover:underline"
                            >
                              Encerrar
                            </button>
                          </div>
                        ) : mentoringCandidates.length > 0 ? (
                          <div className="flex gap-1.5">
                            <select
                              aria-label="Parceiro de mentoria"
                              value={selectedMentorPartnerId || mentoringCandidates[0]?.id || ''}
                              onChange={(e) => setSelectedMentorPartnerId(e.target.value)}
                              className="focus-ring h-7 min-w-0 flex-1 rounded-[6px] border border-white/[0.1] bg-[#181a1e] px-2 text-[11px] text-white"
                            >
                              {mentoringCandidates.map((cand) => (
                                <option key={cand.id} value={cand.id}>
                                  {cand.shortName} ({cand.age}a)
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={activeMentoringPairs.length >= MAX_MENTORING_PAIRS}
                              onClick={() => {
                                const partnerId =
                                  selectedMentorPartnerId || mentoringCandidates[0]?.id;
                                if (!partnerId) return;
                                const msg =
                                  player.age >= 26
                                    ? onCreateMentoringPair(player.id, partnerId)
                                    : onCreateMentoringPair(partnerId, player.id);
                                onInlineFeedback?.(msg);
                              }}
                              className="focus-ring h-7 shrink-0 rounded-[6px] bg-[#24c953] px-2.5 text-[11px] font-bold text-[#0c1a10] disabled:opacity-40"
                            >
                              Criar
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#8e929a]">
                            Elegível para veteranos (26+) e jovens (até 23).
                          </p>
                        )}
                      </div>
                    )}

                    {/* Grade compacta dos 16 Atributos Reais */}
                    <div className="border-t border-white/[0.06] pt-2">
                      <div className="mb-1.5 text-[11px] font-medium text-[#8e929a]">
                        Atributos Detalhados
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums">
                        {[
                          ...detailedGroups.tecnicos,
                          ...detailedGroups.mentais,
                          ...detailedGroups.fisicos,
                        ].map((attr) => (
                          <div key={attr.key} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[#9b9fa7]">{attr.label}</span>
                            <span
                              className="font-bold"
                              style={{ color: getOvrAccentHex(attr.value) }}
                            >
                              {attr.value}
                              {attr.boostedByTraining ? ' ↑' : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[12.5px]">
              <span className="text-[#8e929a]">Teto de Potencial</span>
              <span className="font-bold tabular-nums text-[#28d157]">
                {player.potential} GER
              </span>
            </div>
          </div>
        )}

        {/* ===================== SUB-ABA 4: CONTRATO E FINANÇAS ===================== */}
        {activeTab === 'financial' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
            <div>
              <h3 className="mb-2.5 text-[13.5px] font-semibold text-white">
                Contrato e Avaliação
              </h3>
              <dl className="grid grid-cols-[138px_1fr] gap-y-2 text-[13px]">
                <dt className="text-[#8e929a]">Salário Semanal</dt>
                <dd className="font-semibold tabular-nums text-white">
                  {formatCurrencyShortBRL(player.weeklyWage)}
                </dd>

                <dt className="text-[#8e929a]">Valor de Mercado</dt>
                <dd className="font-semibold tabular-nums text-[#28d157]">
                  {formatCurrencyShortBRL(player.marketValue)}
                </dd>

                <dt className="text-[#8e929a]">Multa Rescisória</dt>
                <dd className="font-semibold tabular-nums text-white">
                  {player.contractClauses?.releaseClauseAmount
                    ? formatCurrencyShortBRL(player.contractClauses.releaseClauseAmount)
                    : 'Sem cláusula'}
                </dd>

                <dt className="text-[#8e929a]">Contrato até</dt>
                <dd className="font-semibold tabular-nums text-white">
                  Dez/{state.seasonYear + Math.max(0, player.contractYears)}
                </dd>

                <dt className="text-[#8e929a]">Tempo Restante</dt>
                <dd
                  className={`font-semibold tabular-nums ${
                    player.contractYears <= 1 ? 'text-[#ebb222]' : 'text-white'
                  }`}
                >
                  {player.contractYears} {player.contractYears === 1 ? 'ano' : 'anos'}
                </dd>

                <dt className="text-[#8e929a]">Luvas Estimadas</dt>
                <dd className="font-semibold tabular-nums text-white">
                  {formatCurrencyShortBRL(row.signingBonusEstimate)}
                </dd>
              </dl>

              {/* Propostas de Empréstimo Recebidas (quando existirem) */}
              {playerLoanOffers.length > 0 && (
                <div className="mt-3 space-y-1.5 rounded-[10px] border border-white/[0.08] bg-white/[0.03] p-2.5 text-[11.5px]">
                  <div className="font-semibold text-[#38bdf8]">
                    Propostas de Empréstimo ({playerLoanOffers.length})
                  </div>
                  {playerLoanOffers.map((offer) => (
                    <div key={offer.id} className="space-y-1.5 border-t border-white/[0.06] pt-1.5 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-white">
                          {offer.fromClubName}
                        </span>
                        <span className="shrink-0 tabular-nums text-[#28d157]">
                          {offer.wageSharePct}% sal. · {offer.weeks} sem.
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={!onAcceptLoanOffer}
                          onClick={() => onAcceptLoanOffer?.(offer.id)}
                          className="focus-ring inline-flex flex-1 items-center justify-center gap-1 rounded-[7px] bg-[#24c953] py-1 text-[11px] font-bold text-[#0c1a10]"
                        >
                          <CheckMarkIcon className="h-3 w-3" aria-hidden />
                          <span>Aceitar</span>
                        </button>
                        <button
                          type="button"
                          disabled={!onRejectLoanOffer}
                          onClick={() => onRejectLoanOffer?.(offer.id)}
                          className="focus-ring inline-flex flex-1 items-center justify-center gap-1 rounded-[7px] border border-white/15 bg-white/[0.05] py-1 text-[11px] font-semibold text-white/85"
                        >
                          <CloseCrossIcon className="h-3 w-3" aria-hidden />
                          <span>Recusar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rodapé Satisfação Contratual + Ações Reais de Contrato/Mercado */}
            <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-[#d8dbe2]">Satisfação Contratual</span>
                <SentimentCircleBadge
                  sentiment={row.statusBadges.contrato}
                  label="Satisfação contratual"
                />
              </div>

              {confirmSell ? (
                <div className="space-y-2 rounded-[10px] border border-[#e34b4b]/40 bg-[#e34b4b]/10 p-2.5 text-[11.5px]">
                  {(() => {
                    const saleAmount = Math.round(player.marketValue * 0.9);
                    const buyer = selectSaleBuyerClub(state, player, saleAmount);
                    return (
                      <>
                        <p className="font-medium text-white">
                          {buyer
                            ? `Vender ${player.shortName} para ${buyer.name} por ${formatCurrencyShortBRL(
                                saleAmount
                              )}?`
                            : `Nenhum clube pode comprar ${player.shortName} agora.`}
                        </p>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={!buyer}
                            onClick={() => {
                              onSellPlayer(player.id);
                              setConfirmSell(false);
                            }}
                            className="focus-ring flex-1 rounded-[7px] bg-[#e34b4b] py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                          >
                            Confirmar Venda
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmSell(false)}
                            className="focus-ring flex-1 rounded-[7px] border border-white/15 bg-white/[0.06] py-1.5 text-[11px] font-semibold text-white"
                          >
                            Cancelar
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRenewBox((prev) => !prev);
                        setShowDirectLoanBox(false);
                      }}
                      className={`focus-ring flex-1 rounded-[8px] px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
                        showRenewBox
                          ? 'bg-white text-[#121316]'
                          : 'border border-[#28d157]/40 bg-[#28d157]/12 text-[#86efac] hover:bg-[#28d157]/20'
                      }`}
                    >
                      Renovar
                    </button>
                    {onToggleLoanList && (
                      <button
                        type="button"
                        onClick={() => onToggleLoanList(player.id)}
                        className="focus-ring flex-1 rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#d8dbe2] hover:bg-white/[0.08] hover:text-white"
                      >
                        {player.loanListed ? 'Tirar Lista' : 'Lista Empr.'}
                      </button>
                    )}
                    {onLoanPlayer && loanDestinationClubs.length > 0 && (
                      <button
                        type="button"
                        disabled={!marketOpen}
                        title={!marketOpen ? 'Janela fechada' : undefined}
                        onClick={() => {
                          setShowDirectLoanBox((prev) => !prev);
                          setShowRenewBox(false);
                        }}
                        className="focus-ring rounded-[8px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#d8dbe2] hover:bg-white/[0.08] hover:text-white disabled:opacity-40"
                      >
                        Emprestar
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!marketOpen}
                      title={!marketOpen ? 'Janela fechada' : undefined}
                      onClick={() => setConfirmSell(true)}
                      className="focus-ring rounded-[8px] border border-[#e34b4b]/35 bg-[#e34b4b]/10 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#fca5a5] hover:bg-[#e34b4b]/20 disabled:opacity-40"
                    >
                      Vender
                    </button>
                  </div>

                  {showRenewBox && (
                    <div className="space-y-2 rounded-[10px] border border-white/[0.08] bg-[#101113]/85 p-2.5 text-[11.5px]">
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Anos extras de contrato"
                          value={renewYears}
                          onChange={(e) => setRenewYears(Number(e.target.value))}
                          className="focus-ring h-7 rounded-[6px] border border-white/[0.1] bg-[#181a1e] px-2 text-[11px] text-white"
                        >
                          <option value={1}>+1 ano</option>
                          <option value={2}>+2 anos</option>
                          <option value={3}>+3 anos</option>
                        </select>
                        <select
                          aria-label="Reajuste salarial"
                          value={renewWagePct}
                          onChange={(e) => setRenewWagePct(Number(e.target.value))}
                          className="focus-ring h-7 rounded-[6px] border border-white/[0.1] bg-[#181a1e] px-2 text-[11px] text-white"
                        >
                          <option value={-10}>-10%</option>
                          <option value={5}>+5%</option>
                          <option value={12}>+12%</option>
                          <option value={20}>+20%</option>
                        </select>
                      </div>
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-[#8e929a]">
                          Novo:{' '}
                          <strong className="text-white">
                            {formatCurrencyShortBRL(
                              Math.round(player.weeklyWage * (1 + renewWagePct / 100))
                            )}
                            /sem
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onRenewContract(
                              player.id,
                              renewYears,
                              Math.round(player.weeklyWage * (1 + renewWagePct / 100))
                            );
                            setShowRenewBox(false);
                          }}
                          className="focus-ring rounded-[6px] bg-[#24c953] px-3 py-1 text-[11px] font-bold text-[#0c1a10]"
                        >
                          Assinar
                        </button>
                      </div>
                    </div>
                  )}

                  {showDirectLoanBox && onLoanPlayer && loanDestinationClubs.length > 0 && (
                    <div className="flex items-center gap-1.5 rounded-[10px] border border-white/[0.08] bg-[#101113]/85 p-2">
                      <select
                        aria-label="Clube destino para empréstimo"
                        value={directLoanClubId || loanDestinationClubs[0]?.id || ''}
                        onChange={(e) => setDirectLoanClubId(e.target.value)}
                        className="focus-ring h-7 min-w-0 flex-1 rounded-[6px] border border-white/[0.1] bg-[#181a1e] px-2 text-[11px] text-white"
                      >
                        {loanDestinationClubs.slice(0, 40).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = directLoanClubId || loanDestinationClubs[0]?.id;
                          if (targetId) {
                            onLoanPlayer(player.id, targetId);
                            setShowDirectLoanBox(false);
                          }
                        }}
                        className="focus-ring h-7 shrink-0 rounded-[6px] bg-white px-2.5 text-[11px] font-bold text-[#121316]"
                      >
                        Enviar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        </div>

        {/* Rodapé fixo de paginação estilo Mercado (< ● ○ ○ ○ >) — nunca sobrepõe conteúdo */}
        {onSelectTab && (
          <div className="flex shrink-0 items-center justify-between border-t border-white/[0.08] bg-[#121513]/95 px-5 py-2.5 text-[11px] lg:px-6">
            <span className="font-semibold uppercase tracking-wider text-[#9b9fa7]">
              {INSPECTOR_PAGES[currentPageIndex]?.label ?? 'Situação'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Página anterior da ficha"
                onClick={() =>
                  onSelectTab(
                    INSPECTOR_PAGES[(currentPageIndex + INSPECTOR_PAGES.length - 1) % INSPECTOR_PAGES.length].id
                  )
                }
                className="focus-ring flex h-6 w-6 items-center justify-center rounded-[3px] border border-white/12 bg-white/[0.04] text-[#c8cbd2] hover:bg-white/12 hover:text-white"
              >
                ‹
              </button>
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Páginas da ficha do atleta">
                {INSPECTOR_PAGES.map((pg, idx) => (
                  <button
                    key={pg.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === currentPageIndex}
                    aria-label={pg.label}
                    title={pg.label}
                    onClick={() => onSelectTab(pg.id)}
                    className={`min-h-0 min-w-0 h-2 w-2 p-0 rounded-full transition-colors ${
                      idx === currentPageIndex
                        ? 'bg-[#DC2626] shadow-[0_0_6px_rgba(220,38,38,0.8)]'
                        : 'bg-white/30 hover:bg-white/65'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Próxima página da ficha"
                onClick={() =>
                  onSelectTab(INSPECTOR_PAGES[(currentPageIndex + 1) % INSPECTOR_PAGES.length].id)
                }
                className="focus-ring flex h-6 w-6 items-center justify-center rounded-[3px] border border-white/12 bg-white/[0.04] text-[#c8cbd2] hover:bg-white/12 hover:text-white"
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>

      {/* COLUNA 3 (DIREITA): Slot Visual 3D Full-Body Sem Borda — EXCLUSIVAMENTE NOSSO Player3DPreview Low-Poly */}
      <div className="relative h-[340px] w-full shrink-0 lg:h-full lg:w-[270px] xl:w-[310px]">
        <Suspense
          fallback={
            <div className="flex h-full min-h-[340px] w-full items-center justify-center text-xs text-[#9b9fa7]">
              Carregando modelo 3D...
            </div>
          }
        >
          <Player3DPreview
            player={player}
            clubPrimary={club.colors.primary}
            clubSecondary={club.colors.secondary}
            clubId={club.id}
            clubName={club.name}
            clubShortName={club.shortName}
            clubBadgePattern={club.badgePattern}
            shirtNumber={row.shirtNumber}
            isCaptain={row.isCaptain}
            fullBodyBorderless
            className="h-full min-h-[340px]"
          />
        </Suspense>
      </div>

      {/* Modal editorial compacto de numeração e impacto no vestiário */}
      {showShirtModal && onReassignShirtNumber && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Alterar numeração de ${player.name}`}
          onClick={() => setShowShirtModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-[6px] border border-white/[0.14] bg-[#111513] text-[#f4f5f7] shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
          >
            {/* Cabeçalho */}
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.1] px-4 py-3">
              <div className="min-w-0">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#9b9fa7]">
                  Numeração do Elenco
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                  <h3 className="truncate text-[16px] font-bold text-white">{player.name}</h3>
                  <span className="text-[12px] font-semibold tabular-nums" style={{ color: ovrHex }}>
                    GER {player.overall}
                  </span>
                  <span className="text-[11.5px] text-[#9b9fa7]">
                    {row.positionLabel} · Atual Nº {row.shirtNumber}
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar janela de numeração"
                onClick={() => setShowShirtModal(false)}
                className="focus-ring inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-white/10 bg-white/[0.04] text-[#9b9fa7] hover:bg-white/10 hover:text-white"
              >
                <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>

            {/* Corpo rolável */}
            <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {/* Legenda e status do número sob foco */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2 text-[11px]">
                <div className="flex items-center gap-3 text-[#9b9fa7]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] border border-[#eab308] bg-[#eab308]/30" />
                    <span>Icônicas (1, 7, 9, 10, 11)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-white/55" />
                    <span>Em uso</span>
                  </span>
                </div>
                <div className="font-medium tabular-nums text-[#d8dbe2]">
                  {inspectedShirtOwner ? (
                    inspectedShirtOwner.id === player.id ? (
                      <span>Nº {inspectedShirtNumber} · Atual deste atleta</span>
                    ) : (
                      <span>
                        Nº {inspectedShirtNumber} · {inspectedShirtOwner.shortName} (GER{' '}
                        {inspectedShirtOwner.overall})
                      </span>
                    )
                  ) : (
                    <span className="text-[#28d157]">Nº {inspectedShirtNumber} · Disponível</span>
                  )}
                </div>
              </div>

              {/* Grade compacta 1-99 */}
              <div className="grid grid-cols-10 gap-1 sm:grid-cols-11">
                {Array.from({ length: 99 }, (_, idx) => {
                  const num = idx + 1;
                  const isIconic = num === 1 || num === 7 || num === 9 || num === 10 || num === 11;
                  const owner = ownerByShirtNumber.get(num) ?? null;
                  const isCurrent = num === row.shirtNumber;
                  const isSelected = num === selectedShirtNumber;
                  const isGkOnlyLocked = num === 1 && player.position !== 'GK';

                  let cellClass =
                    'border-white/[0.08] bg-white/[0.03] text-[#d5d8de] hover:border-white/30 hover:bg-white/[0.09]';
                  if (isGkOnlyLocked) {
                    cellClass =
                      'border-white/[0.05] bg-white/[0.015] text-white/25 cursor-not-allowed';
                  } else if (isSelected) {
                    cellClass =
                      'border-white bg-white text-[#111513] font-bold shadow-[0_0_0_1px_rgba(255,255,255,0.45)]';
                  } else if (isCurrent) {
                    cellClass =
                      'border-[#28d157]/70 bg-[#28d157]/15 text-[#bbf7d0] font-semibold';
                  } else if (isIconic) {
                    cellClass =
                      'border-[#eab308]/55 bg-[#eab308]/12 text-[#fde047] font-semibold hover:border-[#facc15] hover:bg-[#eab308]/22';
                  } else if (owner) {
                    cellClass =
                      'border-white/[0.1] bg-white/[0.05] text-[#9fa4ae] hover:border-white/30 hover:text-white';
                  }

                  const tooltip = isGkOnlyLocked
                    ? 'Camisa #1 exclusiva de goleiros'
                    : owner
                      ? owner.id === player.id
                        ? `#${num} · Atual de ${player.shortName}`
                        : `#${num} · ${owner.shortName} (GER ${owner.overall})`
                      : `#${num} · Disponível`;

                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={isGkOnlyLocked}
                      title={tooltip}
                      aria-label={tooltip}
                      aria-pressed={isSelected}
                      onMouseEnter={() => setHoveredShirtNumber(num)}
                      onMouseLeave={() => setHoveredShirtNumber(null)}
                      onFocus={() => setHoveredShirtNumber(num)}
                      onClick={() => setSelectedShirtNumber(num)}
                      className={`focus-ring relative flex h-7 cursor-pointer items-center justify-center rounded-[3px] border text-[11.5px] tabular-nums transition-colors ${cellClass}`}
                    >
                      <span>{num}</span>
                      {owner && !isCurrent && !isSelected && !isGkOnlyLocked && (
                        <span
                          aria-hidden="true"
                          className={`absolute right-0.5 bottom-0.5 h-1 w-1 rounded-full ${
                            isIconic ? 'bg-[#facc15]' : 'bg-white/50'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Caixa de Preview de Impacto no Vestiário */}
              {shirtNumberPreview && (
                <div
                  className={`rounded-[4px] border px-3.5 py-2.5 text-[12px] ${
                    shirtNumberPreview.tone === 'danger'
                      ? 'border-[#ef5b5b]/50 bg-[#ef5b5b]/12 text-[#fee2e2]'
                      : shirtNumberPreview.tone === 'warning'
                        ? 'border-[#eab308]/45 bg-[#eab308]/10 text-[#fef3c7]'
                        : shirtNumberPreview.tone === 'positive'
                          ? 'border-[#28d157]/40 bg-[#28d157]/10 text-[#d1fae5]'
                          : 'border-white/[0.12] bg-white/[0.04] text-[#d5d8de]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {shirtNumberPreview.headline}
                    </span>
                    {shirtNumberPreview.isIconic && (
                      <span className="shrink-0 rounded-[3px] border border-[#eab308]/50 bg-[#eab308]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#fde047]">
                        Camisa Icônica
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug opacity-90">
                    {shirtNumberPreview.detail}
                  </p>

                  {selectedShirtNumber !== row.shirtNumber && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/10 pt-2 text-[11.5px] font-semibold tabular-nums">
                      {shirtNumberPreview.previousOwner && (
                        <span
                          className={
                            shirtNumberPreview.previousOwnerMoraleDelta < 0
                              ? 'text-[#fca5a5]'
                              : 'text-[#d5d8de]'
                          }
                        >
                          {shirtNumberPreview.previousOwner.name} (GER{' '}
                          {shirtNumberPreview.previousOwner.overall}):{' '}
                          {shirtNumberPreview.previousOwnerMoraleDelta > 0
                            ? `+${shirtNumberPreview.previousOwnerMoraleDelta}`
                            : shirtNumberPreview.previousOwnerMoraleDelta}{' '}
                          Moral
                        </span>
                      )}
                      {shirtNumberPreview.previousOwner && (
                        <span className="text-white/35">·</span>
                      )}
                      <span
                        className={
                          shirtNumberPreview.targetMoraleDelta > 0
                            ? 'text-[#86efac]'
                            : shirtNumberPreview.targetMoraleDelta < 0
                              ? 'text-[#fca5a5]'
                              : 'text-[#d5d8de]'
                        }
                      >
                        {shirtNumberPreview.targetPlayerName} (GER {shirtNumberPreview.targetOvr}):{' '}
                        {shirtNumberPreview.targetMoraleDelta > 0
                          ? `+${shirtNumberPreview.targetMoraleDelta}`
                          : shirtNumberPreview.targetMoraleDelta}{' '}
                        Moral
                      </span>
                    </div>
                  )}

                  {shirtNumberPreview.previousOwner && (
                    <div className="mt-1 text-[11px] opacity-80 tabular-nums">
                      Troca automática: {shirtNumberPreview.previousOwner.name} assume a Nº{' '}
                      {shirtNumberPreview.previousOwner.newNumber}.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Rodapé de ações */}
            <div className="flex items-center justify-end gap-2 border-t border-white/[0.1] bg-[#0e1210] px-4 py-2.5">
              <button
                type="button"
                onClick={() => setShowShirtModal(false)}
                className="focus-ring cursor-pointer rounded-[4px] border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-medium text-[#c5c8d0] transition-colors hover:bg-white/10 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={selectedShirtNumber === row.shirtNumber}
                onClick={() => {
                  onReassignShirtNumber(player.id, selectedShirtNumber);
                  setShowShirtModal(false);
                }}
                className="focus-ring cursor-pointer rounded-[4px] border border-white/20 bg-white px-4 py-1.5 text-[12px] font-bold tabular-nums text-[#111513] transition-colors hover:bg-[#e5e7eb] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Confirmar Nº {selectedShirtNumber}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
