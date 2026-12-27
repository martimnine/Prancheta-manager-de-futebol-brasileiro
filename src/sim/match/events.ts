import type { SimClub, SimMatchEvent, SimPlayer } from '../types';

export function formatGoalEvent(params: {
  minute: number;
  club: SimClub;
  scorer: SimPlayer;
  assister: SimPlayer | null;
  isPenalty: boolean;
  isCounterAttack: boolean;
}): SimMatchEvent {
  const { minute, club, scorer, assister, isPenalty, isCounterAttack } = params;

  if (isPenalty) {
    return {
      minute,
      type: 'goal',
      clubId: club.id,
      playerName: scorer.name,
      text: `GOL DE PÊNALTI do ${club.shortName}! ${scorer.name} bate firme e converte aos ${minute}'.`,
    };
  }

  if (isCounterAttack && assister) {
    return {
      minute,
      type: 'goal',
      clubId: club.id,
      playerName: scorer.name,
      assistName: assister.name,
      text: `GOL do ${club.shortName}! Contra-ataque fulminante puxado por ${assister.name} e concluído por ${scorer.name}!`,
    };
  }

  return {
    minute,
    type: 'goal',
    clubId: club.id,
    playerName: scorer.name,
    assistName: assister?.name,
    text: assister
      ? `GOL do ${club.shortName}! ${scorer.name} finaliza após passe de ${assister.name}.`
      : `GOL do ${club.shortName}! ${scorer.name} aproveita a sobra e manda para a rede!`,
  };
}

export function formatSavedChanceEvent(params: {
  minute: number;
  atkClub: SimClub;
  defClub: SimClub;
  shooter: SimPlayer;
}): SimMatchEvent {
  return {
    minute: params.minute,
    type: 'chance',
    clubId: params.atkClub.id,
    playerName: params.shooter.name,
    text: `Grande chance! ${params.shooter.name} (${params.atkClub.shortName}) finaliza com perigo para defesa segura do goleiro do ${params.defClub.shortName}.`,
  };
}

export function formatSubstitutionEvent(params: {
  minute: number;
  club: SimClub;
  playerOut: SimPlayer;
  playerIn: SimPlayer;
  reason: string;
}): SimMatchEvent {
  return {
    minute: params.minute,
    type: 'sub',
    clubId: params.club.id,
    playerName: params.playerIn.name,
    assistName: params.playerOut.name,
    text: `Substituição no ${params.club.shortName}: entra ${params.playerIn.shortName} no lugar de ${params.playerOut.shortName}. (${params.reason})`,
  };
}

export function buildMatchTacticalSummary(params: {
  homeClub: SimClub;
  awayClub: SimClub;
  homeGoals: number;
  awayGoals: number;
  homePossession: number;
  awayPossession: number;
  homeXG: number;
  awayXG: number;
  homeCohesion: number;
  awayCohesion: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
}): string {
  const {
    homeClub,
    awayClub,
    homeGoals,
    awayGoals,
    homePossession,
    awayPossession,
    homeXG,
    awayXG,
    homeCohesion,
    awayCohesion,
    homeShotsOnTarget,
    awayShotsOnTarget,
  } = params;

  if (homeGoals > awayGoals) {
    if (homePossession >= 54) {
      return `${homeClub.shortName} controlou o meio-campo (${homePossession}% posse, xG ${homeXG.toFixed(2)}) e transformou ${homeShotsOnTarget} finalizações no alvo em vitória (entrosamento ${homeCohesion}%).`;
    }
    return `${homeClub.shortName} foi letal nas transições diante da torcida (xG ${homeXG.toFixed(2)} x ${awayXG.toFixed(2)}) e segurou a pressão visitante.`;
  }

  if (awayGoals > homeGoals) {
    if (awayPossession >= 52) {
      return `${awayClub.shortName} impôs ritmo fora de casa (${awayPossession}% posse, xG ${awayXG.toFixed(2)}) e aproveitou melhor os espaços (entrosamento ${awayCohesion}%).`;
    }
    return `${awayClub.shortName} resistiu bem e foi cirúrgico nos contra-ataques (${awayShotsOnTarget} no alvo, xG ${awayXG.toFixed(2)}) para vencer como visitante.`;
  }

  return `Duelo tático parelho (${homePossession}% x ${awayPossession}% posse · xG ${homeXG.toFixed(2)} x ${awayXG.toFixed(2)}), com defesas atentas dividindo os pontos.`;
}
