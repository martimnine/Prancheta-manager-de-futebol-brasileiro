import React, { useMemo, useState } from 'react';
import {
  buildOpponentDossier,
  buildPostMatchXRay,
  computeOpponentInstructionEffect,
} from '../../game/pranchetaProEngine';
import {
  projectOpponentComparison,
  type OpponentMetricComparisonRow,
} from '../../game/tableProjections';
import type {
  Club,
  DefensiveLine,
  MatchFixture,
  MatchShotPoint,
  MatchTempo,
  Mentality,
  OpponentMatchInstruction,
  PlayerPosition,
  Pressing,
} from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { DataTable, type DataTableColumn } from '../data/DataTable';

function formatPosPt(pos: string): string {
  return POSITION_LABEL_PT[pos as PlayerPosition] ?? pos;
}

interface PreMatchDossierCardProps {
  userClub: Club;
  opponent: Club;
  fixture: MatchFixture;
  allFixtures: MatchFixture[];
  instruction: OpponentMatchInstruction | null | undefined;
  onUpdateInstruction: (next: OpponentMatchInstruction | null) => void;
  onApplyCounterTactic: (patch: {
    mentality: Mentality;
    pressing: Pressing;
    defensiveLine: DefensiveLine;
    tempo: MatchTempo;
    instruction: OpponentMatchInstruction;
  }) => void;
}

export function PreMatchDossierCard({
  userClub,
  opponent,
  fixture,
  allFixtures,
  instruction,
  onUpdateInstruction,
  onApplyCounterTactic,
}: PreMatchDossierCardProps) {
  const [appliedNote, setAppliedNote] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState(false);

  const dossier = useMemo(
    () => buildOpponentDossier(userClub, opponent, allFixtures, fixture.id),
    [userClub, opponent, allFixtures, fixture.id]
  );

  const comparison = useMemo(
    () => projectOpponentComparison(userClub, opponent, allFixtures),
    [userClub, opponent, allFixtures]
  );

  const activeInst: OpponentMatchInstruction = instruction ?? {
    targetFixtureId: fixture.id,
    markTargetPlayerId: null,
    targetPressing: 'normal',
    blockFlank: 'nenhum',
  };

  const effect = useMemo(
    () => computeOpponentInstructionEffect(instruction, opponent),
    [instruction, opponent]
  );

  const opponentOutfield = useMemo(
    () =>
      [...opponent.players]
        .filter((p) => p.position !== 'GK')
        .sort((a, b) => b.overall - a.overall)
        .slice(0, 10),
    [opponent.players]
  );

  const h2hColumns = useMemo<DataTableColumn<OpponentMetricComparisonRow>[]>(
    () => [
      {
        id: 'indicator',
        label: 'Indicador',
        sticky: true,
        essential: true,
        sortable: false,
        render: (r) => <span className="font-semibold text-white">{r.indicator}</span>,
      },
      {
        id: 'userValue',
        label: userClub.shortName,
        essential: true,
        align: 'right',
        sortable: false,
        render: (r) => (
          <span
            className={`font-mono font-bold ${
              r.advantage === 'user'
                ? 'text-[#36D399]'
                : r.advantage === 'opponent'
                  ? 'text-[#F87171]'
                  : 'text-white'
            }`}
          >
            {r.userValue}
          </span>
        ),
      },
      {
        id: 'opponentValue',
        label: opponent.shortName,
        essential: true,
        align: 'right',
        sortable: false,
        render: (r) => (
          <span
            className={`font-mono font-bold ${
              r.advantage === 'opponent'
                ? 'text-[#FFC53D]'
                : r.advantage === 'user'
                  ? 'text-[#9EB2C9]'
                  : 'text-white'
            }`}
          >
            {r.opponentValue}
          </span>
        ),
      },
    ],
    [opponent.shortName, userClub.shortName]
  );

  const handleConfirmApplyPreset = () => {
    onApplyCounterTactic({
      mentality: dossier.counterPreset.mentality,
      pressing: dossier.counterPreset.pressing,
      defensiveLine: dossier.counterPreset.defensiveLine,
      tempo: dossier.counterPreset.tempo,
      instruction: dossier.counterPreset.instruction,
    });
    setPendingConfirm(false);
    setAppliedNote(`Contra-tática confirmada e aplicada: ${dossier.counterPreset.label}`);
  };

  const patchInst = (partial: Partial<OpponentMatchInstruction>) => {
    onUpdateInstruction({
      targetFixtureId: fixture.id,
      markTargetPlayerId: activeInst.markTargetPlayerId,
      targetPressing: activeInst.targetPressing,
      blockFlank: activeInst.blockFlank,
      ...partial,
    });
  };

  return (
    <section
      aria-label="Dossiê Pré-Jogo do Analista"
      className="stadium-panel p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#6CC4F5]">
            Relatório Comparativo · {userClub.shortName} vs {opponent.shortName}
          </h3>
          <p className="text-xs text-[#C6D4E5] mt-0.5">{dossier.analystHeadline}</p>
        </div>
        {!pendingConfirm ? (
          <button
            type="button"
            onClick={() => setPendingConfirm(true)}
            className="min-h-[38px] rounded-md bg-[#2E7CF6] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#3B88FF] transition-colors whitespace-nowrap shrink-0"
          >
            Revisar Contra-Tática
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#FFC53D]/40 bg-[#07111F] px-2.5 py-1.5 text-xs">
            <span className="text-[#FFC53D] font-semibold">
              Alterar tática para {dossier.counterPreset.label}?
            </span>
            <button
              type="button"
              onClick={handleConfirmApplyPreset}
              className="min-h-[32px] rounded bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#15803D]"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setPendingConfirm(false)}
              className="min-h-[32px] rounded border border-white/15 px-2.5 py-1 text-[11px] text-[#C6D4E5] hover:bg-white/10"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>

      {/* Evidência de dados e recomendação */}
      <div className="rounded-lg border border-white/10 bg-[#07111F]/90 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-[#6CC4F5]">Recomendação com evidência: </span>
          <span className="text-white font-semibold">{comparison.evidenceRecommendation.label}</span>
          <span className="text-[#9EB2C9]"> — {comparison.evidenceRecommendation.reason}</span>
        </div>
        <span className="text-[11px] font-mono text-[#9EB2C9] tabular-nums">
          Amostra: {comparison.userMatchesSample}j ({userClub.shortName}) vs {comparison.opponentMatchesSample}j ({opponent.shortName})
        </span>
      </div>

      {/* Tabela Comparativa Objetiva (Prioridade 5) */}
      <DataTable
        ariaLabel="Tabela comparativa objetiva contra o adversário"
        rows={comparison.rows}
        columns={h2hColumns}
        getRowId={(r) => r.id}
        compact
        maxHeightClass="max-h-[300px]"
      />

      {/* Leitura de Setores, Ameaça, Vulnerável & Provável Escalação */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 border-t border-white/10 pt-2.5 text-xs">
        <div>
          <div className="text-[11px] text-[#9EB2C9]">Esquema e Momento</div>
          <div className="font-bold text-white mt-0.5 tabular-nums">
            {dossier.formation} ·{' '}
            {dossier.recentForm.length > 0 ? dossier.recentForm.join('-') : 'Estreia'}
          </div>
          <div className="text-[11px] text-[#9EB2C9] tabular-nums">
            {dossier.goalsScoredRecent} GP / {dossier.goalsConcededRecent} GC recentes
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#9EB2C9]">Principal Ameaça</div>
          <div className="font-bold text-[#FFC53D] mt-0.5">
            {dossier.topThreat.name} ({formatPosPt(dossier.topThreat.position)})
          </div>
          <div className="text-[11px] text-[#9EB2C9]">{dossier.topThreat.reason}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#9EB2C9]">Alvo Vulnerável Rival</div>
          {comparison.vulnerableOpponentPlayer ? (
            <>
              <div className="font-bold text-[#36D399] mt-0.5">
                {comparison.vulnerableOpponentPlayer.name} ({formatPosPt(comparison.vulnerableOpponentPlayer.position)})
              </div>
              <div className="text-[11px] text-[#9EB2C9]">
                {comparison.vulnerableOpponentPlayer.reason}
              </div>
            </>
          ) : (
            <div className="text-[#9EB2C9] mt-0.5">Sem ponto fraco evidente</div>
          )}
        </div>
        <div>
          <div className="text-[11px] text-[#9EB2C9]">Leitura de Setores</div>
          <div className="font-bold text-[#36D399] mt-0.5">
            Brecha: {dossier.weakSectorLabel}
          </div>
          <div className="text-[11px] text-[#9EB2C9]">
            Forte deles: {dossier.strongSectorLabel}
          </div>
        </div>
      </div>

      {/* Provável XI e Banco do Adversário */}
      {comparison.probableOpponentXI.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 border-t border-white/10 pt-2.5 text-[11px]">
          <div className="rounded-lg border border-white/10 bg-[#07111F]/70 p-2.5">
            <div className="font-bold uppercase tracking-wide text-[#6CC4F5] mb-1">
              Provável XI de {opponent.shortName}
            </div>
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[#D8E5F4]">
              {comparison.probableOpponentXI.map((p) => (
                <span key={p.id} className="tabular-nums">
                  <strong className="text-white">{p.name}</strong> ({formatPosPt(p.position)} {p.overall})
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#07111F]/70 p-2.5">
            <div className="font-bold uppercase tracking-wide text-[#9EB2C9] mb-1">
              Banco Provável
            </div>
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[#9EB2C9]">
              {comparison.probableOpponentBench.length > 0 ? (
                comparison.probableOpponentBench.map((p) => (
                  <span key={p.id} className="tabular-nums">
                    {p.name} ({formatPosPt(p.position)} {p.overall})
                  </span>
                ))
              ) : (
                <span>N/D</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Opponent Instructions */}
      <div className="border-t border-white/10 pt-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-white">Instruções sobre o Adversário</span>
          {effect.summary ? (
            <span className="text-[11px] text-[#36D399] tabular-nums">
              Ativo: {effect.summary} (+{effect.userDefenseBonus} DEF / -{effect.opponentAttackPenalty} ATQ rival)
            </span>
          ) : (
            <span className="text-[11px] text-[#9EB2C9]">Sem marcação especial configurada</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <label className="block text-[11px] text-[#9EB2C9]">
            <span>Marcação Individual</span>
            <select
              aria-label="Marcação individual no adversário"
              value={activeInst.markTargetPlayerId ?? ''}
              onChange={(e) => patchInst({ markTargetPlayerId: e.target.value || null })}
              className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="">Nenhuma (zona livre)</option>
              {opponentOutfield.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName} ({POSITION_LABEL_PT[p.position]} · OVR {p.overall})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[11px] text-[#9EB2C9]">
            <span>Intensidade no Alvo</span>
            <select
              aria-label="Intensidade do desarme no alvo"
              value={activeInst.targetPressing}
              onChange={(e) =>
                patchInst({ targetPressing: e.target.value as 'normal' | 'duro' })
              }
              className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="normal">Normal (menor risco de falta)</option>
              <option value="duro">Desarme duro (trava criação)</option>
            </select>
          </label>

          <label className="block text-[11px] text-[#9EB2C9]">
            <span>Fechar Setor Rival</span>
            <select
              aria-label="Fechar setor do adversário"
              value={activeInst.blockFlank}
              onChange={(e) =>
                patchInst({
                  blockFlank: e.target.value as 'nenhum' | 'esquerdo' | 'direito' | 'centro',
                })
              }
              className="stadium-panel mt-1 w-full min-h-[40px] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="nenhum">Distribuído</option>
              <option value="esquerdo">Fechar Lado Esquerdo</option>
              <option value="direito">Fechar Lado Direito</option>
              <option value="centro">Fechar Corredor Central</option>
            </select>
          </label>
        </div>

        {appliedNote && (
          <p className="text-[11px] font-semibold text-[#36D399]">{appliedNote}</p>
        )}
      </div>
    </section>
  );
}

interface PostMatchXRayPanelProps {
  fixture: MatchFixture;
  homeClub: Club;
  awayClub: Club;
  userClubId: string;
}

export function PostMatchXRayPanel({
  fixture,
  homeClub,
  awayClub,
  userClubId,
}: PostMatchXRayPanelProps) {
  const [selectedShot, setSelectedShot] = useState<MatchShotPoint | null>(null);

  const xray = useMemo(
    () => buildPostMatchXRay(fixture, homeClub, awayClub, userClubId),
    [fixture, homeClub, awayClub, userClubId]
  );

  return (
    <section
      aria-label="Raio-X Pós-Jogo e Mapa de Finalizações"
      className="stadium-panel p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#6CC4F5]">
            Raio-X Pós-Jogo · Mapa de Finalizações (xG)
          </h3>
          <p className="text-xs text-[#C6D4E5] mt-0.5">{xray.tacticalVerdict}</p>
        </div>
        <div className="text-xs text-[#9EB2C9] tabular-nums">
          <span>
            {xray.homeShort} <strong className="text-[#36D399]">{xray.homeXG.toFixed(2)} xG</strong>
          </span>
          <span className="mx-1.5">·</span>
          <span>
            {xray.awayShort} <strong className="text-[#FFC53D]">{xray.awayXG.toFixed(2)} xG</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
        {/* SVG Broadcast Shot Map Pitch */}
        <div className="lg:col-span-7 space-y-1.5">
          <div className="rounded-lg border border-white/10 bg-[#07131F] p-2">
            <svg
              viewBox="0 0 400 220"
              className="w-full h-auto block"
              role="img"
              aria-label={`Mapa de finalizações ${xray.homeShort} contra ${xray.awayShort}`}
            >
              {/* Pitch turf */}
              <rect x="8" y="8" width="384" height="204" rx="6" fill="#0B2A1E" stroke="#2D6A4F" strokeWidth="1.5" />
              {/* Stripes */}
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <rect
                  key={i}
                  x={8 + i * 64}
                  y="8"
                  width="32"
                  height="204"
                  fill="#0E3426"
                  opacity="0.55"
                />
              ))}
              {/* Halfway line & center circle */}
              <line x1="200" y1="8" x2="200" y2="212" stroke="#4D8B6F" strokeWidth="1.2" />
              <circle cx="200" cy="110" r="28" fill="none" stroke="#4D8B6F" strokeWidth="1.2" />
              <circle cx="200" cy="110" r="2.2" fill="#74B49B" />
              {/* Left penalty box (Away attack target) */}
              <rect x="8" y="54" width="56" height="112" fill="none" stroke="#4D8B6F" strokeWidth="1.2" />
              <rect x="8" y="82" width="20" height="56" fill="none" stroke="#4D8B6F" strokeWidth="1.1" />
              {/* Right penalty box (Home attack target) */}
              <rect x="336" y="54" width="56" height="112" fill="none" stroke="#4D8B6F" strokeWidth="1.2" />
              <rect x="372" y="82" width="20" height="56" fill="none" stroke="#4D8B6F" strokeWidth="1.1" />

              {/* Direction labels */}
              <text x="20" y="24" fill="#FFC53D" fontSize="9" fontWeight="700">
                ← {xray.awayShort} ataca
              </text>
              <text x="380" y="24" textAnchor="end" fill="#36D399" fontSize="9" fontWeight="700">
                {xray.homeShort} ataca →
              </text>

              {/* Shot points scaled by xG */}
              {xray.shots.map((shot) => {
                const cx = 8 + (shot.x / 100) * 384;
                const cy = 8 + (shot.y / 100) * 204;
                const r = Math.max(3.5, Math.min(9.5, 3 + shot.xg * 10));
                const isHome = shot.side === 'home';
                const fill = shot.isGoal
                  ? isHome
                    ? '#36D399'
                    : '#FFC53D'
                  : shot.onTarget
                    ? isHome
                      ? '#6CC4F5'
                      : '#FB923C'
                    : '#64748B';
                const isSelected = selectedShot?.id === shot.id;
                return (
                  <g
                    key={shot.id}
                    onClick={() => setSelectedShot(shot)}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={fill}
                      fillOpacity={shot.isGoal ? 0.95 : shot.onTarget ? 0.72 : 0.45}
                      stroke={shot.isGoal || isSelected ? '#FFFFFF' : 'none'}
                      strokeWidth={shot.isGoal ? 1.8 : 1.2}
                    >
                      <title>{`${shot.minute}' ${shot.playerName} · xG ${shot.xg.toFixed(2)}${shot.isGoal ? ' (GOL)' : shot.onTarget ? ' (No alvo)' : ' (Pra fora)'}`}</title>
                    </circle>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9EB2C9]">
            <span>
              Tamanho do ponto = qualidade da chance (xG) · Borda branca = Gol · Clique num chute para detalhar
            </span>
            {selectedShot && (
              <span className="font-semibold text-white tabular-nums">
                {selectedShot.minute}&apos; {selectedShot.playerName} · {selectedShot.xg.toFixed(2)} xG{' '}
                {selectedShot.isGoal ? '(GOL)' : selectedShot.onTarget ? '(No alvo)' : '(Fora)'}
              </span>
            )}
          </div>
        </div>

        {/* Ratings & Man of the Match */}
        <div className="lg:col-span-5 space-y-2.5 text-xs">
          <div className="rounded-lg border border-white/10 bg-[#0B1526]/80 p-3">
            <div className="text-[11px] text-[#9EB2C9]">Craque do Jogo</div>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="font-display text-sm font-bold text-[#FFC53D] truncate">
                {xray.motm.name}
              </span>
              <span className="font-mono text-sm font-bold text-white tabular-nums">
                {xray.motm.rating.toFixed(1)} · {xray.motm.clubShort}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0B1526]/80 p-3 space-y-1.5">
            <div className="text-[11px] text-[#9EB2C9]">Melhores Notas do Seu Time</div>
            {xray.userTopPerformers.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2">
                <span className="text-white truncate">
                  {p.name} <span className="text-[#9EB2C9]">({formatPosPt(p.pos)})</span>
                </span>
                <span className="font-mono font-bold text-[#36D399] tabular-nums">
                  {p.rating.toFixed(1)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0B1526]/80 p-3 space-y-1">
            <div className="text-[11px] text-[#9EB2C9]">Abaixo da Média & Banco</div>
            {xray.userLowPerformers.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2">
                <span className="text-[#C6D4E5] truncate">
                  {p.name} <span className="text-[#9EB2C9]">({formatPosPt(p.pos)})</span>
                </span>
                <span className="font-mono font-semibold text-[#F87171] tabular-nums">
                  {p.rating.toFixed(1)}
                </span>
              </div>
            ))}
            <p className="text-[11px] text-[#9EB2C9] pt-1 border-t border-white/10">
              {xray.substitutionImpact}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
