import { useEffect, useMemo, useState } from 'react';
import { Pencil, PlusCircle, Shield, UserCog, X } from 'lucide-react';
import {
  applyClubEdit,
  applyPlayerEdit,
  createCustomPlayerInClub,
} from '../../game/clubEditorEngine';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import type { GameState, PlayerPosition } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';

interface ClubEditorModalProps {
  isOpen: boolean;
  state: GameState;
  onApplyState: (nextState: GameState, feedback: string) => void;
  onClose: () => void;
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

  // Edit player form
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [playerName, setPlayerName] = useState('');
  const [playerPos, setPlayerPos] = useState<PlayerPosition>('ST');
  const [playerAge, setPlayerAge] = useState<number>(24);
  const [playerOvr, setPlayerOvr] = useState<number>(76);
  const [playerPot, setPlayerPot] = useState<number>(80);

  // Create player form
  const [newName, setNewName] = useState('');
  const [newPos, setNewPos] = useState<PlayerPosition>('ST');
  const [newAge, setNewAge] = useState<number>(19);
  const [newOvr, setNewOvr] = useState<number>(74);
  const [newPot, setNewPot] = useState<number>(85);
  const [newNationality, setNewNationality] = useState('Brasil');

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
      setPlayerPos(current.position);
      setPlayerAge(current.age);
      setPlayerOvr(current.overall);
      setPlayerPot(current.potential);
    }
  }, [selectedClub?.id]);

  const selectedPlayer = useMemo(
    () => selectedClub?.players.find((p) => p.id === selectedPlayerId) ?? null,
    [selectedClub, selectedPlayerId]
  );

  useEffect(() => {
    if (!selectedPlayer) return;
    setPlayerName(selectedPlayer.name);
    setPlayerPos(selectedPlayer.position);
    setPlayerAge(selectedPlayer.age);
    setPlayerOvr(selectedPlayer.overall);
    setPlayerPot(selectedPlayer.potential);
  }, [selectedPlayer?.id]);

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
    const msg = `Clube ${clubName.trim()} atualizado no save.`;
    setFeedback(msg);
    onApplyState(res.state, msg);
  };

  const handleSavePlayer = () => {
    if (!selectedPlayer) return;
    setError(null);
    const res = applyPlayerEdit(state, selectedClub.id, selectedPlayer.id, {
      name: playerName,
      position: playerPos,
      age: playerAge,
      overall: playerOvr,
      potential: Math.max(playerOvr, playerPot),
    });
    if (res.error) {
      setError(res.error);
      return;
    }
    const msg = `Atleta ${playerName.trim()} (${playerOvr} OVR) atualizado no ${selectedClub.shortName}.`;
    setFeedback(msg);
    onApplyState(res.state, msg);
  };

  const handleCreatePlayer = () => {
    setError(null);
    const res = createCustomPlayerInClub(state, selectedClub.id, {
      name: newName,
      position: newPos,
      age: newAge,
      overall: newOvr,
      potential: Math.max(newOvr, newPot),
      nationality: newNationality,
    });
    if (res.error || !res.createdPlayer) {
      setError(res.error ?? 'Não foi possível criar o atleta.');
      return;
    }
    const msg = `${res.createdPlayer.name} (${res.createdPlayer.overall} OVR) adicionado ao ${selectedClub.shortName}.`;
    setFeedback(msg);
    setNewName('');
    onApplyState(res.state, msg);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editor rápido de clubes e atletas"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[14px] border border-white/[0.12] bg-[#0B1526] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Pencil className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Editor Prancheta
              </h2>
              <p className="text-[11px] text-white/55">
                Personalize clubes, atletas e crie promessas direto na carreira ativa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="focus-ring inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[9px] border border-white/[0.1] bg-white/[0.04] text-white/75 hover:bg-white/[0.1] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Club selector + Tabs */}
        <div className="border-b border-white/[0.08] bg-[#08101E] px-4 py-3 sm:px-5">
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
                className="focus-ring min-h-[40px] flex-1 rounded-[9px] border border-white/[0.12] bg-[#0B1526] px-2.5 py-1.5 text-xs font-semibold text-white sm:min-h-0"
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
                { id: 'club', label: 'Clube', icon: Shield },
                { id: 'player', label: 'Editar Atleta', icon: UserCog },
                { id: 'create', label: 'Criar Atleta', icon: PlusCircle },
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
              <div className="flex items-center gap-4 rounded-[10px] border border-white/[0.08] bg-[#08101E] p-3.5">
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
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-white/70">Sigla (2–3 letras)</span>
                  <input
                    type="text"
                    value={clubShort}
                    onChange={(e) => setClubShort(e.target.value.toUpperCase().slice(0, 3))}
                    maxLength={3}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs font-bold uppercase text-white"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-semibold text-white/70">Estádio</span>
                  <input
                    type="text"
                    value={clubStadium}
                    onChange={(e) => setClubStadium(e.target.value)}
                    maxLength={48}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="flex items-center justify-between rounded-[9px] border border-white/[0.1] bg-[#08101E] px-3 py-2">
                  <span className="font-semibold text-white/70">Cor Primária</span>
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    aria-label="Cor primária do clube"
                    className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>

                <label className="flex items-center justify-between rounded-[9px] border border-white/[0.1] bg-[#08101E] px-3 py-2">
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
                  className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs font-semibold text-white"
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
                    <label className="block sm:col-span-2">
                      <span className="font-semibold text-white/70">Nome do Atleta</span>
                      <input
                        type="text"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        maxLength={40}
                        className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs text-white"
                      />
                    </label>

                    <label className="block">
                      <span className="font-semibold text-white/70">Posição</span>
                      <select
                        value={playerPos}
                        onChange={(e) => setPlayerPos(e.target.value as PlayerPosition)}
                        className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs font-semibold text-white"
                      >
                        {ALL_POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {POSITION_LABEL_PT[pos]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="font-semibold text-white/70">Idade ({playerAge} anos)</span>
                      <input
                        type="number"
                        min={16}
                        max={42}
                        value={playerAge}
                        onChange={(e) => setPlayerAge(Number(e.target.value))}
                        className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs tabular-nums text-white"
                      />
                    </label>

                    <label className="block">
                      <span className="flex justify-between font-semibold text-white/70">
                        <span>Overall</span>
                        <strong className="tabular-nums text-[#6CC4F5]">{playerOvr}</strong>
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={95}
                        value={playerOvr}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setPlayerOvr(v);
                          if (playerPot < v) setPlayerPot(v);
                        }}
                        className="mt-2 w-full accent-[#6CC4F5]"
                      />
                    </label>

                    <label className="block">
                      <span className="flex justify-between font-semibold text-white/70">
                        <span>Potencial</span>
                        <strong className="tabular-nums text-[#FFC53D]">{Math.max(playerOvr, playerPot)}</strong>
                      </span>
                      <input
                        type="range"
                        min={playerOvr}
                        max={99}
                        value={Math.max(playerOvr, playerPot)}
                        onChange={(e) => setPlayerPot(Number(e.target.value))}
                        className="mt-2 w-full accent-[#FFC53D]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-white/[0.08] bg-[#08101E] px-3 py-2.5 text-[11px] text-white/60">
                    <span>Valor atual: {formatCurrencyShortBRL(selectedPlayer.marketValue)}</span>
                    <button
                      type="button"
                      onClick={handleSavePlayer}
                      className="btn-confirm focus-ring min-h-[42px] rounded-[9px] px-4 py-1.5 text-xs font-bold sm:min-h-0"
                    >
                      Salvar Atleta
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
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs text-white placeholder:text-white/35"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-white/70">Posição</span>
                  <select
                    value={newPos}
                    onChange={(e) => setNewPos(e.target.value as PlayerPosition)}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs font-semibold text-white"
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
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-white/70">Idade ({newAge}a)</span>
                  <input
                    type="number"
                    min={16}
                    max={40}
                    value={newAge}
                    onChange={(e) => setNewAge(Number(e.target.value))}
                    className="focus-ring mt-1 min-h-[42px] w-full rounded-[9px] border border-white/[0.12] bg-[#08101E] px-3 py-2 text-xs tabular-nums text-white"
                  />
                </label>

                <div className="space-y-2">
                  <label className="block">
                    <span className="flex justify-between font-semibold text-white/70">
                      <span>OVR inicial</span>
                      <strong className="tabular-nums text-[#6CC4F5]">{newOvr}</strong>
                    </span>
                    <input
                      type="range"
                      min={50}
                      max={95}
                      value={newOvr}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setNewOvr(v);
                        if (newPot < v) setNewPot(v);
                      }}
                      className="mt-1 w-full accent-[#6CC4F5]"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between font-semibold text-white/70">
                      <span>Potencial</span>
                      <strong className="tabular-nums text-[#FFC53D]">{Math.max(newOvr, newPot)}</strong>
                    </span>
                    <input
                      type="range"
                      min={newOvr}
                      max={99}
                      value={Math.max(newOvr, newPot)}
                      onChange={(e) => setNewPot(Number(e.target.value))}
                      className="mt-1 w-full accent-[#FFC53D]"
                    />
                  </label>
                </div>
              </div>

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
  );
}
