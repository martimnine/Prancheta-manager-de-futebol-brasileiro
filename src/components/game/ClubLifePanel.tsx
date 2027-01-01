import React, { useMemo, useState } from 'react';
import {
  computeDressingRoomSnapshot,
  INTENSIVE_TREATMENT_COST_BRL,
  MAX_MENTORING_PAIRS,
  RETRAINABLE_POSITIONS_BY_BASE,
} from '../../game/clubLifeEngine';
import type {
  Club,
  GameState,
  PlayerPosition,
  PlayerPromise,
  TeamMeetingTone,
} from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';

interface ClubLifePanelProps {
  state: GameState;
  club: Club;
  onSetPositionRetraining: (playerId: string, targetPosition: PlayerPosition | null) => string;
  onCreateMentoringPair: (mentorId: string, menteeId: string) => string;
  onRemoveMentoringPair: (pairId: string) => void;
  onMedicalRiskDecision: (playerId: string, mode: 'poupar' | 'intensivo' | 'sacrificio') => string;
  onRegisterPromise: (playerId: string, kind: PlayerPromise['kind']) => string;
  onHoldTeamMeeting: (tone: TeamMeetingTone) => string;
}

export function ClubLifePanel({
  state,
  club,
  onSetPositionRetraining,
  onCreateMentoringPair,
  onRemoveMentoringPair,
  onMedicalRiskDecision,
  onRegisterPromise,
  onHoldTeamMeeting,
}: ClubLifePanelProps) {
  const [subSection, setSubSection] = useState<'ct' | 'dm' | 'vestiario'>('ct');
  const [feedback, setFeedback] = useState<string | null>(null);

  // CT states
  const outfieldPlayers = useMemo(
    () =>
      [...club.players]
        .filter((p) => p.position !== 'GK')
        .sort((a, b) => b.overall - a.overall),
    [club.players]
  );
  const [retrainPlayerId, setRetrainPlayerId] = useState<string>(outfieldPlayers[0]?.id ?? '');
  const selectedRetrainPlayer =
    outfieldPlayers.find((p) => p.id === retrainPlayerId) ?? outfieldPlayers[0] ?? null;

  const allowedTargetPositions = useMemo(() => {
    if (!selectedRetrainPlayer) return [];
    const base = RETRAINABLE_POSITIONS_BY_BASE[selectedRetrainPlayer.position] ?? [];
    return base.filter(
      (pos) =>
        pos !== selectedRetrainPlayer.position &&
        !selectedRetrainPlayer.secondaryPositions.includes(pos)
    );
  }, [selectedRetrainPlayer]);
  const [retrainTargetPos, setRetrainTargetPos] = useState<PlayerPosition | ''>('');

  const mentors = useMemo(
    () =>
      club.players
        .filter((p) => p.age >= 26)
        .sort((a, b) => (b.attributes.ldr + b.overall) - (a.attributes.ldr + a.overall)),
    [club.players]
  );
  const mentees = useMemo(
    () =>
      club.players
        .filter((p) => p.age <= 23)
        .sort((a, b) => b.potential - a.potential),
    [club.players]
  );
  const [mentorId, setMentorId] = useState<string>(mentors[0]?.id ?? '');
  const [menteeId, setMenteeId] = useState<string>(mentees[0]?.id ?? '');

  // DM states
  const dmPlayers = useMemo(
    () => club.players.filter((p) => p.injuredDays > 0 || p.playingOnInjection),
    [club.players]
  );

  // Dressing room states
  const dressingRoom = useMemo(
    () => computeDressingRoomSnapshot(club, state.currentDay, state.lastTeamMeetingDay),
    [club, state.currentDay, state.lastTeamMeetingDay]
  );
  const [promisePlayerId, setPromisePlayerId] = useState<string>(
    club.players.find((p) => p.morale < 75)?.id ?? club.players[0]?.id ?? ''
  );
  const [promiseKind, setPromiseKind] = useState<PlayerPromise['kind']>('titularidade');

  const pMap = useMemo(() => new Map(club.players.map((p) => [p.id, p])), [club.players]);
  const activeRetraining = useMemo(
    () => club.players.filter((p) => Boolean(p.positionRetraining)),
    [club.players]
  );

  const handleStartRetrain = () => {
    if (!selectedRetrainPlayer) return;
    const chosen = (retrainTargetPos || allowedTargetPositions[0]) as PlayerPosition | undefined;
    if (!chosen) return;
    const msg = onSetPositionRetraining(selectedRetrainPlayer.id, chosen);
    setFeedback(msg);
  };

  const handleCreatePair = () => {
    const mId = mentorId || mentors[0]?.id;
    const yId = menteeId || mentees[0]?.id;
    if (!mId || !yId) return;
    setFeedback(onCreateMentoringPair(mId, yId));
  };

  return (
    <section
      aria-label="Centro de Treinamento, Departamento Médico e Vestiário Vivo"
      className="stadium-panel p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#6CC4F5]">
            CT · DM · Vestiário Vivo
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Nova posição, mentoria de veteranos, risco médico e liderança de grupo
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#151816] p-1 border border-white/10">
          {(
            [
              ['ct', 'CT e Mentoria'],
              ['dm', `DM (${dmPlayers.length})`],
              ['vestiario', 'Vestiário'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubSection(id)}
              className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                subSection === id
                  ? 'bg-[#2E7CF6] text-white'
                  : 'text-[#9EB2C9] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-md border border-[#36D399]/35 bg-[#16231C] px-3 py-2 text-xs text-[#A7F3D0]"
        >
          {feedback}
        </div>
      )}

      {subSection === 'ct' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Position Retraining */}
          <div className="rounded-lg border border-white/10 bg-[#191C1A]/70 p-3 space-y-2.5">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-white">
                Retreinamento de Nova Posição
              </h4>
              <p className="text-[11px] text-[#9EB2C9]">
                Ao completar 100%, o atleta aprende a posição como secundária natural.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block text-[11px] text-[#9EB2C9]">
                <span>Atleta</span>
                <select
                  aria-label="Atleta para retreinamento de posição"
                  value={selectedRetrainPlayer?.id ?? ''}
                  onChange={(e) => {
                    setRetrainPlayerId(e.target.value);
                    setRetrainTargetPos('');
                  }}
                  className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
                >
                  {outfieldPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} ({POSITION_LABEL_PT[p.position]} · {p.age}a)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-[11px] text-[#9EB2C9]">
                <span>Nova Posição</span>
                <select
                  aria-label="Nova posição para treinar"
                  value={retrainTargetPos || allowedTargetPositions[0] || ''}
                  onChange={(e) => setRetrainTargetPos(e.target.value as PlayerPosition)}
                  disabled={allowedTargetPositions.length === 0}
                  className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white disabled:opacity-50"
                >
                  {allowedTargetPositions.length === 0 ? (
                    <option value="">Já domina as compatíveis</option>
                  ) : (
                    allowedTargetPositions.map((pos) => (
                      <option key={pos} value={pos}>
                        {POSITION_LABEL_PT[pos]}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={handleStartRetrain}
              disabled={allowedTargetPositions.length === 0}
              className="w-full min-h-[40px] rounded-md bg-[#2E7CF6] px-3 py-2 text-xs font-bold text-white hover:bg-[#3B88FF] disabled:opacity-40 transition-colors"
            >
              Iniciar Adaptação de Posição
            </button>

            {activeRetraining.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[11px] text-[#9EB2C9]">Em andamento no CT</div>
                {activeRetraining.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">
                          {p.shortName} ({POSITION_LABEL_PT[p.position]} →{' '}
                          {p.positionRetraining ? POSITION_LABEL_PT[p.positionRetraining.targetPosition] : ''})
                        </span>
                        <span className="text-[#36D399] tabular-nums">
                          {Math.round(p.positionRetraining?.progress ?? 0)}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#36D399]"
                          style={{ width: `${Math.min(100, p.positionRetraining?.progress ?? 0)}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFeedback(onSetPositionRetraining(p.id, null))}
                      className="focus-ring inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-[3px] px-2 text-[11px] font-semibold leading-none text-[#F87171] transition-colors hover:bg-[#F87171]/10"
                    >
                      Parar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Veteran Mentoring */}
          <div className="rounded-lg border border-white/10 bg-[#191C1A]/70 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-white">
                  Mentoria de Veteranos
                </h4>
                <p className="text-[11px] text-[#9EB2C9]">
                  Experiente (26+) apadrinha jovem (até 23) acelerando decisão, liderança e GER.
                </p>
              </div>
              <span className="text-xs text-[#9EB2C9] tabular-nums">
                {(club.mentoringPairs ?? []).length}/{MAX_MENTORING_PAIRS}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block text-[11px] text-[#9EB2C9]">
                <span>Mentor (26+ anos)</span>
                <select
                  aria-label="Selecionar mentor veterano"
                  value={mentorId || mentors[0]?.id || ''}
                  onChange={(e) => setMentorId(e.target.value)}
                  className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
                >
                  {mentors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} ({p.age}a · LDR {p.attributes.ldr})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-[11px] text-[#9EB2C9]">
                <span>Joia (até 23 anos)</span>
                <select
                  aria-label="Selecionar jovem mentorado"
                  value={menteeId || mentees[0]?.id || ''}
                  onChange={(e) => setMenteeId(e.target.value)}
                  className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
                >
                  {mentees.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} ({p.age}a · POT {p.potential})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={handleCreatePair}
              disabled={
                mentors.length === 0 ||
                mentees.length === 0 ||
                (club.mentoringPairs ?? []).length >= MAX_MENTORING_PAIRS
              }
              className="w-full min-h-[40px] rounded-md bg-[#1D6F52] px-3 py-2 text-xs font-bold text-white hover:bg-[#238563] disabled:opacity-40 transition-colors"
            >
              Criar Dupla de Mentoria
            </button>

            {(club.mentoringPairs ?? []).length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                {(club.mentoringPairs ?? []).map((mp) => {
                  const m = pMap.get(mp.mentorId);
                  const y = pMap.get(mp.menteeId);
                  return (
                    <div key={mp.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-white truncate">
                            {m?.shortName ?? 'Mentor'} → <strong>{y?.shortName ?? 'Jovem'}</strong>
                          </span>
                          <span className="text-[#FFC53D] tabular-nums">
                            {Math.round(mp.progress)}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#FFC53D]"
                            style={{ width: `${Math.min(100, mp.progress)}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveMentoringPair(mp.id)}
                        className="focus-ring inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-[3px] px-2 text-[11px] font-semibold leading-none text-[#F87171] transition-colors hover:bg-[#F87171]/10"
                      >
                        Encerrar
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {subSection === 'dm' && (
        <div className="space-y-2.5">
          {dmPlayers.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-[#191C1A]/70 p-4 text-xs text-[#9EB2C9]">
              Departamento Médico zerado no momento. Quando algum jogador sofrer lesão leve (até 8 dias), você poderá optar por <strong className="text-white">Poupar</strong>, pagar <strong className="text-white">Tratamento Intensivo</strong> ou escalar <strong className="text-[#FFC53D]">No Sacrifício (Infiltração)</strong>.
            </div>
          ) : (
            <div className="space-y-2">
              {dmPlayers.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-white/10 bg-[#191C1A]/80 p-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      {p.name} ({POSITION_LABEL_PT[p.position]} · GER {p.overall})
                    </div>
                    <div className="text-[11px] text-[#9EB2C9] mt-0.5 tabular-nums">
                      {p.playingOnInjection
                        ? 'Liberado no sacrifício (infiltração ativa · fôlego máx. 82% · risco pós-jogo)'
                        : `${p.injuryType ?? 'Lesão muscular'} · ${p.injuredDays} dia(s) fora`}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFeedback(onMedicalRiskDecision(p.id, 'poupar'))}
                      className="min-h-[38px] rounded-[3px] border border-white/15 bg-[#1D201E] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#282B28]"
                    >
                      Poupar
                    </button>
                    <button
                      type="button"
                      disabled={p.playingOnInjection || p.medicalRiskMode === 'intensivo'}
                      onClick={() => setFeedback(onMedicalRiskDecision(p.id, 'intensivo'))}
                      className="min-h-[38px] rounded-md bg-[#2E7CF6] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#3B88FF] disabled:opacity-40"
                    >
                      Intensivo (R$ {(INTENSIVE_TREATMENT_COST_BRL / 1000).toFixed(0)}k)
                    </button>
                    <button
                      type="button"
                      disabled={p.playingOnInjection || p.injuredDays > 8}
                      onClick={() => setFeedback(onMedicalRiskDecision(p.id, 'sacrificio'))}
                      className="min-h-[38px] rounded-md bg-[#B45309] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#D97706] disabled:opacity-40"
                    >
                      No Sacrifício
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subSection === 'vestiario' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Leaders + Team Meeting */}
          <div className="rounded-lg border border-white/10 bg-[#191C1A]/70 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-white">
                  Hierarquia e Clima do Vestiário
                </h4>
                <div className="text-[11px] text-[#9EB2C9] mt-0.5">
                  {dressingRoom.moodLabel} · Moral efetiva{' '}
                  <strong className="text-white tabular-nums">{dressingRoom.averageMorale}/100</strong>
                </div>
              </div>
              <span
                className={`text-xs font-bold tabular-nums ${
                  dressingRoom.moodTone === 'alta'
                    ? 'text-[#36D399]'
                    : dressingRoom.moodTone === 'tensao'
                      ? 'text-[#F87171]'
                      : 'text-[#FFC53D]'
                }`}
              >
                Entros. {dressingRoom.cohesionImpact >= 0 ? `+${dressingRoom.cohesionImpact}` : dressingRoom.cohesionImpact}
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              {dressingRoom.leaders.map((ldr) => (
                <div
                  key={ldr.playerId}
                  className="flex items-center justify-between gap-2 border-b border-white/5 pb-1 last:border-b-0"
                >
                  <span className="text-white truncate">
                    {ldr.name}{' '}
                    <span className="text-[#9EB2C9]">
                      ({POSITION_LABEL_PT[ldr.position]} · {ldr.tier === 'capitão' ? 'Capitão' : ldr.tier === 'lider' ? 'Líder' : 'Influente'})
                    </span>
                  </span>
                  <span className="text-[11px] text-[#9EB2C9] tabular-nums shrink-0">
                    LDR {ldr.leadership} · Moral {ldr.morale}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-white">Reunião de Elenco</span>
                <span className="text-[#9EB2C9] tabular-nums">
                  {dressingRoom.canHoldMeeting
                    ? 'Disponível agora'
                    : `Próxima em ${dressingRoom.daysUntilNextMeeting} dia(s)`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['apoiar', 'Apoiar Grupo'],
                    ['cobrar', 'Cobrar Foco'],
                    ['unir_decisao', 'Pacto Decisivo'],
                  ] as const
                ).map(([tone, label]) => (
                  <button
                    key={tone}
                    type="button"
                    disabled={!dressingRoom.canHoldMeeting}
                    onClick={() => setFeedback(onHoldTeamMeeting(tone))}
                    className="min-h-[40px] rounded-[3px] border border-white/15 bg-[#1D201E] px-2 py-1.5 text-[11px] font-bold text-white hover:bg-[#282B28] disabled:opacity-40 transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Enforced Player Promises */}
          <div className="rounded-lg border border-white/10 bg-[#191C1A]/70 p-3 space-y-2.5">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-white">
                Promessas do Vestiário
              </h4>
              <p className="text-[11px] text-[#9EB2C9]">
                Firmar promessa sobe a moral agora, mas quebrar o prazo derruba a confiança do atleta.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block text-[11px] text-[#9EB2C9]">
                <span>Jogador</span>
                <select
                  aria-label="Jogador para firmar promessa"
                  value={promisePlayerId}
                  onChange={(e) => setPromisePlayerId(e.target.value)}
                  className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
                >
                  {club.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} ({POSITION_LABEL_PT[p.position]} · Moral {p.morale})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-[11px] text-[#9EB2C9]">
                <span>Compromisso</span>
                <select
                  aria-label="Tipo de promessa ao jogador"
                  value={promiseKind}
                  onChange={(e) => setPromiseKind(e.target.value as PlayerPromise['kind'])}
                  className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="titularidade">3 jogos como titular (30d)</option>
                  <option value="minutos">Sequência em 3 partidas (30d)</option>
                  <option value="renovacao">Renovar contrato (30d)</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={() => setFeedback(onRegisterPromise(promisePlayerId, promiseKind))}
              className="w-full min-h-[40px] rounded-md bg-[#2E7CF6] px-3 py-2 text-xs font-bold text-white hover:bg-[#3B88FF] transition-colors"
            >
              Firmar Promessa com Atleta
            </button>

            <div className="space-y-1.5 pt-2 border-t border-white/10">
              {(state.activePromises ?? []).length === 0 ? (
                <p className="text-[11px] text-[#9EB2C9]">Nenhuma promessa ativa registrada.</p>
              ) : (
                (state.activePromises ?? []).slice(0, 5).map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between gap-2 text-xs border-b border-white/5 pb-1 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-white">{pr.playerName}</span>
                      <span className="text-[#9EB2C9]"> · {pr.label}</span>
                    </div>
                    <span
                      className={`text-[11px] font-bold tabular-nums shrink-0 ${
                        pr.status === 'cumprida'
                          ? 'text-[#36D399]'
                          : pr.status === 'quebrada'
                            ? 'text-[#F87171]'
                            : 'text-[#FFC53D]'
                      }`}
                    >
                      {pr.status === 'ativa'
                        ? `${pr.matchesFulfilled}/${pr.targetMatches} · D${pr.deadlineDay}`
                        : pr.status === 'cumprida'
                          ? 'Cumprida'
                          : 'Quebrada'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
