import type {
  DecisionResult,
  OpponentCoachProfile,
  SimClub,
  SimTactics,
} from '../types';
import type { SeededRng } from '../rng';
import { computeTeamSectorRatings } from '../match/ratings';
import { inferCoachProfile } from './lineup';

/**
 * Computes pre-match tactical plan for an AI-managed opponent club based on
 * its coach profile and relative strength vs the opponent.
 */
export function buildPreMatchOpponentTactics(
  club: SimClub,
  opponent: SimClub,
  isHome: boolean,
  _rng?: SeededRng
): DecisionResult<SimTactics> {
  const profile: OpponentCoachProfile = inferCoachProfile(club);
  const selfStr = computeTeamSectorRatings(club, { isHome });
  const oppStr = computeTeamSectorRatings(opponent, { isHome: !isHome });

  const selfPower = (selfStr.attack + selfStr.midfield + selfStr.defense) / 3;
  const oppPower = (oppStr.attack + oppStr.midfield + oppStr.defense) / 3;
  const diff = selfPower - oppPower;

  const reasons: string[] = [];
  let tactics: SimTactics = {
    formation: club.formation,
    mentality: club.mentality,
    pressing: club.pressing,
    tacticalStyle: club.tacticalStyle,
    defensiveLine: club.defensiveLine,
    tempo: club.tempo,
    width: club.width ?? 'normal',
  };

  if (profile === 'ofensivo') {
    tactics = {
      ...tactics,
      mentality: diff >= -5 ? 'ofensiva' : 'equilibrada',
      pressing: 'alto',
      defensiveLine: diff >= 0 ? 'alta' : 'media',
      tempo: 'rapido',
      width: 'aberta',
      tacticalStyle: 'pressao_alta',
    };
    reasons.push(`${club.shortName} (perfil ofensivo) joga com linhas adiantadas, largura aberta e ritmo alto.`);
  } else if (profile === 'reativo') {
    tactics = {
      ...tactics,
      mentality: diff > 8 ? 'equilibrada' : 'defensiva',
      pressing: 'baixo',
      defensiveLine: 'baixa',
      tempo: 'medio',
      width: 'fechada',
      tacticalStyle: 'contra-ataque',
    };
    reasons.push(`${club.shortName} (perfil reativo) fecha o corredor central e aposta na transição rápida.`);
  } else if (profile === 'formador') {
    tactics = {
      ...tactics,
      mentality: diff >= 3 ? 'ofensiva' : 'equilibrada',
      pressing: 'medio',
      defensiveLine: 'media',
      tempo: 'medio',
      width: 'normal',
      tacticalStyle: 'posse',
    };
    reasons.push(`${club.shortName} (perfil formador) busca posse organizada para valorizar jovens no setor central.`);
  } else {
    tactics = {
      ...tactics,
      mentality: diff >= 5 ? 'ofensiva' : diff <= -6 ? 'defensiva' : 'equilibrada',
      pressing: isHome && diff >= -2 ? 'alto' : 'medio',
      defensiveLine: diff <= -6 ? 'baixa' : 'media',
      tempo: 'medio',
      width: diff >= 4 ? 'aberta' : 'normal',
      tacticalStyle: diff >= 4 ? 'posse' : diff <= -5 ? 'contra-ataque' : 'equilibrado',
    };
    reasons.push(`${club.shortName} (perfil equilibrado) calibrou postura pela força relativa (${diff >= 0 ? '+' : ''}${diff.toFixed(1)} OVR).`);
  }

  return { value: tactics, reasons };
}
