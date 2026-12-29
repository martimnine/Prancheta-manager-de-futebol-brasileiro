import type { DecisionResult, BoardStatusUpdate, SimClub } from '../types';

export interface BoardEvalInput {
  club: SimClub;
  opponent: SimClub;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  currentRank: number;
  targetRankMax: number;
  previousConfidence: number;
  ultimatumRemaining: number | null;
}

/**
 * Board confidence rules from IA_DO_GAME.md:
 * - Reacts to result vs club expectation, season rank objective, and finances
 * - < 35: formal board alert
 * - < 20: 3-match ultimatum; failure to recover triggers firing
 */
export function evaluateBoardConfidence(
  input: BoardEvalInput
): DecisionResult<BoardStatusUpdate> {
  const {
    club,
    opponent,
    isHome,
    goalsFor,
    goalsAgainst,
    currentRank,
    targetRankMax,
    previousConfidence,
    ultimatumRemaining,
  } = input;

  const reasons: string[] = [];
  const repGap = club.reputation - opponent.reputation + (isHome ? 3 : -3);
  const won = goalsFor > goalsAgainst;
  const drew = goalsFor === goalsAgainst;

  let delta = 0;

  if (won) {
    // Expected win against much weaker side gives modest +3; upset win gives +7
    delta += repGap <= -4 ? 7 : repGap >= 6 ? 3 : 5;
    reasons.push(
      repGap <= -4
        ? `Vitória expressiva contra adversário mais forte elevou respaldo da diretoria.`
        : `Resultado positivo manteve o ambiente favorável na diretoria.`
    );
  } else if (drew) {
    delta += repGap >= 6 ? -2 : repGap <= -5 ? 2 : 0;
    if (delta !== 0) {
      reasons.push(
        delta > 0
          ? `Empate fora das projeções contra rival superior somou pontos com a gestão.`
          : `Empate abaixo da expectativa diante de rival inferior cobrou leve desgaste.`
      );
    }
  } else {
    delta -= repGap >= 4 ? 7 : 5;
    reasons.push(
      repGap >= 4
        ? `Derrota inesperada em duelo onde o ${club.shortName} era favorito gerou forte cobrança.`
        : `Derrota na rodada pesou negativamente na avaliação da cúpula.`
    );
  }

  // Objective rank pressure
  if (currentRank <= targetRankMax) {
    delta += 1;
  } else if (currentRank >= targetRankMax + 4) {
    delta -= 2;
    reasons.push(`Posição (${currentRank}º) distante da meta (top ${targetRankMax}) pressiona o cargo.`);
  }

  // Financial discipline
  if (club.budget < 0) {
    delta -= 2;
    reasons.push(`Saldo negativo em caixa prejudica a nota de governança.`);
  }

  // Persistent club profile effects (patience / crowd pressure)
  const archetypes = club.clubProfile?.archetypes ?? [];
  if (!won) {
    if (archetypes.includes('troca_muito_treinador')) {
      delta -= 1;
      reasons.push(`Cultura imediatista do clube acelera a cobrança sobre resultados.`);
    } else if (archetypes.includes('protege_treinador') && !drew) {
      delta += 1;
      reasons.push(`Diretoria costuma dar respaldo de médio prazo ao trabalho técnico.`);
    }
  }
  if (isHome && archetypes.includes('torcida_grande')) {
    delta += won ? 1 : drew ? 0 : -1;
  }

  const nextConfidence = Math.max(5, Math.min(99, Math.round(previousConfidence + delta)));
  const alertActive = nextConfidence < 35;

  let nextUltimatum = ultimatumRemaining;
  let fired = false;

  if (nextConfidence >= 38 && nextUltimatum !== null) {
    nextUltimatum = null;
    reasons.push(`Reação em campo encerrou o ultimato da diretoria.`);
  } else if (nextUltimatum !== null) {
    if (won && nextConfidence >= 30) {
      nextUltimatum = null;
      reasons.push(`Vitória decisiva durante o ultimato devolveu fôlego ao comando técnico.`);
    } else {
      nextUltimatum = nextUltimatum - 1;
      if (nextUltimatum <= 0 && nextConfidence < 32) {
        fired = true;
        reasons.push(`Ultimato de 3 jogos não cumprido com confiança em ${nextConfidence}%: demissão recomendada.`);
      } else {
        reasons.push(`Ultimato ativo: restam ${Math.max(1, nextUltimatum)} partida(s) para recuperar resultados.`);
      }
    }
  } else if (nextConfidence < 20) {
    nextUltimatum = 3;
    reasons.push(`Confiança crítica (${nextConfidence}% < 20%): diretoria impôs ultimato de 3 jogos!`);
  } else if (alertActive) {
    reasons.push(`Confiança em ${nextConfidence}% (< 35%): alerta formal emitido pelo conselho.`);
  }

  return {
    value: {
      confidence: nextConfidence,
      delta,
      alertActive,
      ultimatumRemaining: nextUltimatum,
      fired,
      reasons,
    },
    reasons,
  };
}
