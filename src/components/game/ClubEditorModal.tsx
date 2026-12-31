import { createPortal } from 'react-dom';
import { useEffect, useMemo, useState } from 'react';
import {
  CloseCrossIcon,
  CoachSettingsIcon,
  EditPencilIcon,
  NationalCrestIcon,
  PlusCircleIcon,
} from './PranchetaIcons';
import {
  applyClubEdit,
  createCustomPlayerInClub,
  estimateEditedMarketValue,
  renamePlayerPreservingCore,
} from '../../game/clubEditorEngine';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import type { Club, GameState, PlayerPosition } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';

interface ClubEditorModalProps {
  isOpen: boolean;
  state: GameState;
  onApplyState: (nextState: GameState, feedback: string) => void;
  onClose: () => void;
}

type NewPlayerArrivalProfile = 'promessa' | 'reforco' | 'titular';

const ARRIVAL_PROFILES: ReadonlyArray<{
  id: NewPlayerArrivalProfile;
  label: string;
  description: string;
}> = [
  {
    id: 'promessa',
    label: 'Promessa da base',
    description: 'Chega em desenvolvimento com maior margem de evolução.',
  },
  {
    id: 'reforco',
    label: 'Reforço do elenco',
    description: 'Peça equilibrada de rotação para a divisão atual.',
  },
  {
    id: 'titular',
    label: 'Titular do clube',
    description: 'Pronto para disputar vaga no time principal.',
  },
];

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function resolveDivisionCap(club: Club): number {
  const league = (club.leagueId ?? '').toLowerCase();
  if (league.includes('serie-d') || league.includes('serie_d')) return 68;
  if (league.includes('serie-c') || league.includes('serie_c')) return 73;
  if (league.includes('serie-b') || league.includes('serie_b')) return 77;
  if (club.tier === 'grande') return 83;
  if (club.tier === 'medio') return 79;
  return 75;
}

function computeAutoCreatedPlayerRatings(
  club: Club,
  input: {
    name: string;
    position: PlayerPosition;
    nationality: string;
    age: number;
    profile: NewPlayerArrivalProfile;
    seasonYear: number;
  }
): { age: number; overall: number; potential: number; marketValue: number } {
  const age = clampInt(input.age, 16, 38);
  const topStarters = [...club.players]
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 11);
  const squadAvg =
    topStarters.length > 0
      ? topStarters.reduce((acc, player) => acc + player.overall, 0) / topStarters.length
      : Math.max(58, club.reputation - 4);

  const clubAnchor = Math.round(squadAvg * 0.65 + (club.reputation - 3) * 0.35);
  const divCap = resolveDivisionCap(club);

  const profileOvrDelta =
    input.profile === 'promessa' ? -7 : input.profile === 'reforco' ? -2 : 1;

  const ageOvrAdj =
    age <= 18
      ? -4
      : age <= 20
        ? -2
        : age <= 23
          ? -1
          : age <= 29
            ? 0
            : age <= 33
              ? -1
              : -3;

  const seedPayload = `${club.id}|${input.seasonYear}|${input.position}|${age}|${input.profile}|${input.name.trim().toLowerCase()}|${input.nationality.trim().toLowerCase()}`;
  const nudge = (deterministicHash(seedPayload) % 3) - 1;

  const overall = clampInt(clubAnchor + profileOvrDelta + ageOvrAdj + nudge, 52, divCap);

  const ageHeadroom =
    age <= 18
      ? 13
      : age <= 20
        ? 10
        : age <= 22
          ? 7
          : age <= 24
            ? 4
            : age <= 26
              ? 2
              : age <= 28
                ? 1
                : 0;

  const profilePotBonus =
    input.profile === 'promessa' && age <= 23
      ? 3
      : input.profile === 'reforco' && age <= 25
        ? 1
        : 0;

  const potCap = Math.min(89, divCap + (age <= 21 ? 6 : 3));
  const potential = clampInt(
    Math.max(overall, overall + ageHeadroom + profilePotBonus),
    overall,
    potCap
  );

  return {
    age,
    overall,
    potential,
    marketValue: estimateEditedMarketValue(overall, age, potential),
  };
}

const ALL_POSITIONS: PlayerPosition[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'DM',
  'CM',
  'AM',
  'LW',
  'RW',
  'ST',
];

export function ClubEditorModal({
  isOpen,
  state,
  onApplyState,
  onClose,
}: ClubEditorModalProps) {
  const [tab, setTab] = useState<'club' | 'player' | 'create'>('club');
  const [selectedClubId, setSelectedClubId] = useState<string>(state.userClubId);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedClub = useMemo(
    () => state.clubs.find((c) => c.id === selectedClubId) ?? state.clubs[0],
    [state.clubs, selectedClubId]
  );

  // Club form
  const [clubName, setClubName] = useState('');
  const [clubShort, setClubShort] = useState('');
  const [clubStadium, setClubStadium] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#10B981');
  const [secondaryColor, setSecondaryColor] = useState('#FFFFFF');

  // Edit player form (anti-cheat: apenas Nome e Nacionalidade; OVR/Potencial/Idade preservados)
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [playerName, setPlayerName] = useState('');
  const [playerNationality, setPlayerNationality] = useState('Brasil');

  // Create player form (OVR e Potencial calculados automaticamente)
  const [newName, setNewName] = useState('');
  const [newPos, setNewPos] = useState<PlayerPosition>('ST');
  const [newAge, setNewAge] = useState<number>(19);
  const [newNationality, setNewNationality] = useState('Brasil');
  const [newArrivalProfile, setNewArrivalProfile] = useState<NewPlayerArrivalProfile>('reforco');

  useEffect(() => {
    if (!isOpen) return;
    setSelectedClubId(state.userClubId);
    setError(null);
    setFeedback(null);
  }, [isOpen, state.userClubId]);

  useEffect(() => {
    if (!selectedClub) return;
    setClubName(selectedClub.name);
    setClubShort(selectedClub.shortName);
    setClubStadium(selectedClub.stadium);
    setPrimaryColor(selectedClub.colors.primary);
    setSecondaryColor(selectedClub.colors.secondary);

    const sortedPlayers = [...selectedClub.players].sort((a, b) => b.overall - a.overall);
    const current = sortedPlayers.find((p) => p.id === selectedPlayerId) ?? sortedPlayers[0];
    if (current) {
      setSelectedPlayerId(current.id);
      setPlayerName(current.name);
      setPlayerNationality(current.nationality || 'Brasil');
    }
  }, [selectedClub?.id]);

  const selectedPlayer = useMemo(
    () => selectedClub?.players.find((p) => p.id === selectedPlayerId) ?? null,
    [selectedClub, selectedPlayerId]
  );

  useEffect(() => {
    if (!selectedPlayer) return;
    setPlayerName(selectedPlayer.name);
    setPlayerNationality(selectedPlayer.nationality || 'Brasil');
  }, [selectedPlayer?.id]);

  const autoCreatedPreview = useMemo(() => {
    if (!selectedClub) return null;
    return computeAutoCreatedPlayerRatings(selectedClub, {
      name: newName,
      position: newPos,
      nationality: newNationality,
      age: newAge,
      profile: newArrivalProfile,
      seasonYear: state.seasonYear,
    });
  }, [selectedClub, newName, newPos, newNationality, newAge, newArrivalProfile, state.seasonYear]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !selectedClub) return null;

  const sortedClubPlayers = [...selectedClub.players].sort(
    (a, b) => b.overall - a.overall || a.name.localeCompare(b.name)
  );

  const handleSaveClub = () => {
    setError(null);
    const res = applyClubEdit(state, selectedClub.id, {
      name: clubName,
      shortName: clubShort,
      stadium: clubStadium,
      primaryColor,
      secondaryColor,
    });
    if (res.error) {
      setError(res.error);
      return;
    }
    const msg = `Clube ${clubName.trim()} atualizado na carreira.`;
    setFeedback(msg);
    onApplyState(res.state, msg);
  };

  const handleSavePlayer = () => {
    if (!selectedPlayer) return;
    setError(null);
    const cleanNationality = playerNationality.trim();
    if (cleanNationality.length < 2) {
      setError('Informe uma nacionalidade válida para o atleta.');
      return;
    }

    const res = renamePlayerPreservingCore(state, selectedClub.id, selectedPlayer.id, playerName);
    if (res.error) {
      setError(res.error);
      return;
    }

    let nextState = res.state;
    if (cleanNationality !== selectedPlayer.nationality) {
      nextState = {
        ...nextState,
        clubs: nextState.clubs.map((club) =>
          club.id !== selectedClub.id
            ? club
            : {
                ...club,
                players: club.players.map((p) =>
                  p.id === selectedPlayer.id ? { ...p, nationality: cleanNationality } : p
                ),
              }
        ),
      };
    }

    const msg = `Atleta ${playerName.trim()} atualizado no ${selectedClub.shortName} (OVR, potencial e idade preservados).`;
    setFeedback(msg);
    onApplyState(nextState, msg);
  };

  const handleCreatePlayer = () => {
    if (!autoCreatedPreview) return;
    setError(null);
    const cleanNationality = newNationality.trim() || 'Brasil';
    const res = createCustomPlayerInClub(state, selectedClub.id, {
      name: newName,
      position: newPos,
      age: autoCreatedPreview.age,
      overall: autoCreatedPreview.overall,
      potential: autoCreatedPreview.potential,
      nationality: cleanNationality,
    });
    if (res.error || !res.createdPlayer) {
      setError(res.error ?? 'Não foi possível criar o atleta.');
      return;
    }
    const msg = `${res.createdPlayer.name} (${res.createdPlayer.overall} OVR / POT ${res.createdPlayer.potential}) adicionado ao ${selectedClub.shortName}.`;
    setFeedback(msg);
    setNewName('');
    onApplyState(res.state, msg);
  };

  return createPortal(
    (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editor rápido de clubes e atletas"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[4px] border border-white/[0.12] bg-[#191C1A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <EditPencilIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Editor Prancheta
              </h2>
              <p className="text-[11px] text-white/55">
                Personalize clubes, renomeie atletas e crie novos jogadores equilibrados na carreira ativa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="focus-ring inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[9px] border border-white/[0.1] bg-white/[0.04] text-white/75 hover:bg-white/[0.1] hover:text-white"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Club selector + Tabs */}
        <div className="border-b border-white/[0.08] bg-[#151816] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <label className="flex flex-1 items-center gap-2 text-xs">
              <span className="shrink-0 font-semibold text-white/60">Clube alvo:</span>
              <select
                aria-label="Selecionar clube para editar"
                value={selectedClub.id}
                onChange={(e) => {
                  setSelectedClubId(e.target.value);
                  setError(null);
                  setFeedback(null);
                }}
                className="focus-ring min-h-[40px] flex-1 rounded-[9px] border border-white/[0.12] bg-[#191C1A] px-2.5 py-1.5 text-xs font-semibold text-white sm:min-h-0"
              >
                {state.clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.shortName}){c.id === state.userClubId ? ' · Seu Clube' : ''}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-1" role="tablist" aria-label="Abas do editor">
              {([
                { id: 'club', label: 'Clube', icon: NationalCrestIcon },
                { id: 'player', label: 'Editar Atleta', icon: CoachSettingsIcon },
                { id: 'create', label: 'Criar Atleta', icon: PlusCircleIcon },
              ] as const).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(item.id);
                      setError(null);
                      setFeedback(null);
                    }}
                    className={`focus-ring inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] border px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-0 ${
                      active
                        ? 'border-[#FFC53D]/60 bg-[#FFC53D]/15 text-[#FFC53D]'
                        : 'border-white/[0.08] bg-white/[0.03] text-white/65 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-xs sm:px-5">
          {error && (
            <div className="rounded-[9px] border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 font-semibold text-[#FCA5A5]">
              {error}
            </div>
          )}
          {feedback && !error && (
            <div className="rounded-[9px] border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 font-semibold text-[#10B981]">
              {feedback}
            </div>
          )}

          {tab === 'club' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 rounded-[10px] border border-white/[0.08] bg-[#151816] p-3.5">
                <ClubCrest
                  shortName={(clubShort || selectedClub.shortName).toUpperCase().slice(0, 3)}
                  colors={{
                    primary: primaryColor,
                    secondary: secondaryColor,
                    accent: selectedClub.colors.accent,
                  }}
                  pattern={selectedClub.badgePattern}
                  tier={selectedClub.tier}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-xl font-bold uppercase text-white">
                    {clubName || selectedClub.name}
                  </div>
                  <div className="text-[11px] text-white/55">
                    {clubStadium || selectedClub.stadium} · Elenco: {selectedClub.players.length} atletas
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="font-semibold text-white/70">Nome do Clube</span>
                  <input
                    type="text"
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    maxLength={40}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-white/70">Sigla (2–3 letras)</span>
                  <input
                    type="text"
                    value={clubShort}
                    onChange={(e) => setClubShort(e.target.value.toUpperCase().slice(0, 3))}
                    maxLength={3}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs font-bold uppercase text-white"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-semibold text-white/70">Estádio</span>
                  <input
                    type="text"
                    value={clubStadium}
                    onChange={(e) => setClubStadium(e.target.value)}
                    maxLength={48}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="flex items-center justify-between rounded-[9px] border border-white/[0.1] bg-[#151816] px-3 py-2">
                  <span className="font-semibold text-white/70">Cor Primária</span>
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    aria-label="Cor primária do clube"
                    className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>

                <label className="flex items-center justify-between rounded-[9px] border border-white/[0.1] bg-[#151816] px-3 py-2">
                  <span className="font-semibold text-white/70">Cor Secundária</span>
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    aria-label="Cor secundária do clube"
                    className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveClub}
                  className="btn-confirm focus-ring min-h-[44px] rounded-[9px] px-4 py-2 text-xs font-bold sm:min-h-0"
                >
                  Salvar Alterações do Clube
                </button>
              </div>
            </div>
          )}

          {tab === 'player' && (
            <div className="space-y-4">
              <label className="block">
                <span className="font-semibold text-white/70">Selecionar Atleta ({sortedClubPlayers.length})</span>
                <select
                  aria-label="Selecionar atleta para editar"
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                  className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs font-semibold text-white"
                >
                  {sortedClubPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {POSITION_LABEL_PT[p.position]} · {p.name} · OVR {p.overall} / POT {p.potential} ({p.age}a)
                    </option>
                  ))}
                </select>
              </label>

              {selectedPlayer && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="font-semibold text-white/70">Nome do Atleta</span>
                      <input
                        type="text"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        maxLength={40}
                        className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs text-white"
                      />
                    </label>

                    <label className="block">
                      <span className="font-semibold text-white/70">Nacionalidade</span>
                      <input
                        type="text"
                        value={playerNationality}
                        onChange={(e) => setPlayerNationality(e.target.value)}
                        maxLength={24}
                        className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs text-white"
                      />
                    </label>
                  </div>

                  <div className="rounded-[10px] border border-white/[0.08] bg-[#151816] p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#A6ACA7]">
                      Dados esportivos protegidos (somente leitura)
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                        <div className="text-[10px] text-white/50">Posição</div>
                        <div className="font-bold text-white">
                          {POSITION_LABEL_PT[selectedPlayer.position]}
                        </div>
                      </div>
                      <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                        <div className="text-[10px] text-white/50">Idade</div>
                        <div className="font-bold tabular-nums text-white">
                          {selectedPlayer.age} anos
                        </div>
                      </div>
                      <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                        <div className="text-[10px] text-white/50">Nota Geral (OVR)</div>
                        <div className="font-bold tabular-nums text-[#6CC4F5]">
                          {selectedPlayer.overall}
                        </div>
                      </div>
                      <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                        <div className="text-[10px] text-white/50">Potencial</div>
                        <div className="font-bold tabular-nums text-[#FFC53D]">
                          {selectedPlayer.potential}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-white/[0.08] bg-[#151816] px-3 py-2.5 text-[11px] text-white/60">
                    <span>Valor atual: {formatCurrencyShortBRL(selectedPlayer.marketValue)}</span>
                    <button
                      type="button"
                      onClick={handleSavePlayer}
                      className="btn-confirm focus-ring min-h-[42px] rounded-[9px] px-4 py-1.5 text-xs font-bold sm:min-h-0"
                    >
                      Salvar Identidade do Atleta
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'create' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="font-semibold text-white/70">Nome do Novo Atleta</span>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex.: Gabriel Nogueira"
                    maxLength={40}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs text-white placeholder:text-white/35"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-white/70">Posição</span>
                  <select
                    value={newPos}
                    onChange={(e) => setNewPos(e.target.value as PlayerPosition)}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs font-semibold text-white"
                  >
                    {ALL_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {POSITION_LABEL_PT[pos]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-white/70">Nacionalidade</span>
                  <input
                    type="text"
                    value={newNationality}
                    onChange={(e) => setNewNationality(e.target.value)}
                    maxLength={24}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-semibold text-white/70">
                    Idade (16 a 38 anos)
                  </span>
                  <input
                    type="number"
                    min={16}
                    max={38}
                    value={Number.isFinite(newAge) ? newAge : ''}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setNewAge(raw === '' ? Number.NaN : Number(raw));
                    }}
                    onBlur={() => setNewAge((prev) => clampInt(Number.isFinite(prev) ? prev : 19, 16, 38))}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#151816] px-3 py-2 text-xs tabular-nums text-white"
                  />
                </label>

                <div className="sm:col-span-2">
                  <span className="block font-semibold text-white/70">Perfil de chegada</span>
                  <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {ARRIVAL_PROFILES.map((profile) => {
                      const active = newArrivalProfile === profile.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setNewArrivalProfile(profile.id)}
                          className={`focus-ring rounded-[9px] border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#FFC53D]/60 bg-[#FFC53D]/12 text-white'
                              : 'border-white/[0.08] bg-[#151816] text-white/70 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-bold">{profile.label}</div>
                          <div className="mt-0.5 text-[10px] leading-snug text-white/55">
                            {profile.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {autoCreatedPreview && (
                <div className="rounded-[10px] border border-[#6CC4F5]/25 bg-[#151816] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6CC4F5]">
                      Prévia automática do atleta
                    </span>
                    <span className="text-[10px] font-semibold text-white/55">
                      Calculado automaticamente pelo nível do clube e idade
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                      <div className="text-[10px] text-white/50">OVR estimado</div>
                      <div className="text-sm font-bold tabular-nums text-[#6CC4F5]">
                        {autoCreatedPreview.overall}
                      </div>
                    </div>
                    <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                      <div className="text-[10px] text-white/50">Potencial</div>
                      <div className="text-sm font-bold tabular-nums text-[#FFC53D]">
                        {autoCreatedPreview.potential}
                      </div>
                    </div>
                    <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                      <div className="text-[10px] text-white/50">Valor de mercado</div>
                      <div className="text-sm font-bold tabular-nums text-[#36D399]">
                        {formatCurrencyShortBRL(autoCreatedPreview.marketValue)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] tabular-nums text-white/55">
                  Elenco do {selectedClub.shortName}: {selectedClub.players.length}/35
                </span>
                <button
                  type="button"
                  disabled={selectedClub.players.length >= 35 || newName.trim().length < 2}
                  onClick={handleCreatePlayer}
                  className="btn-confirm focus-ring min-h-[44px] rounded-[9px] px-4 py-2 text-xs font-bold disabled:opacity-45 sm:min-h-0"
                >
                  Adicionar ao Elenco
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
    ),
    document.body,
  );
}
