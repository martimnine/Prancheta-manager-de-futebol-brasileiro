import type {
  Club,
  CornerAttackRoutine,
  FreeKickAttackRoutine,
  SetPieceDefenseMarking,
  SetPieceTactics,
} from './types';
import {
  computeSimSetPieceModifiers,
  DEFAULT_SIM_SET_PIECE_TACTICS,
  resolveSimClubSetPieceTactics,
  type SimSetPieceSimModifiers,
} from '../sim/match/setPieces';

export const DEFAULT_SET_PIECE_TACTICS: SetPieceTactics = DEFAULT_SIM_SET_PIECE_TACTICS;

export const CORNER_ATTACK_OPTIONS: ReadonlyArray<{
  id: CornerAttackRoutine;
  label: string;
  desc: string;
}> = [
  {
    id: 'primeiro_pau',
    label: '1º Pau (Desvio)',
    desc: 'Bola fechada buscando desvio rápido no primeiro poste (+ameaça aérea).',
  },
  {
    id: 'segundo_pau',
    label: '2º Pau (Sobreposição)',
    desc: 'Cruzamento aberto para infiltração dos zagueiros e meias no lado oposto.',
  },
  {
    id: 'curto',
    label: 'Escanteio Curto',
    desc: 'Mantém posse, reduz contra-ataques rivais e busca triangulação na quina.',
  },
  {
    id: 'area',
    label: 'Miolo da Área',
    desc: 'Cobrança clássica na marca do pênalti buscando o melhor cabeceador.',
  },
];

export const FREE_KICK_ATTACK_OPTIONS: ReadonlyArray<{
  id: FreeKickAttackRoutine;
  label: string;
  desc: string;
}> = [
  {
    id: 'direto',
    label: 'Chute Direto',
    desc: 'Prioriza finalização direta do batedor oficial quando próximo à área.',
  },
  {
    id: 'cruzamento',
    label: 'Bola na Área',
    desc: 'Alça a bola para os jogadores de força física e estatura decidirem.',
  },
  {
    id: 'ensaiada',
    label: 'Jogada Ensaiada',
    desc: 'Passe vertical curto para surpreender a barreira (+precisão se entrosamento alto).',
  },
];

export const SET_PIECE_DEFENSE_OPTIONS: ReadonlyArray<{
  id: SetPieceDefenseMarking;
  label: string;
  desc: string;
}> = [
  {
    id: 'zona',
    label: 'Marcação por Zona',
    desc: 'Protege a pequena área contra desvios no 1º pau e escanteios fechados.',
  },
  {
    id: 'individual',
    label: 'Marcação Individual',
    desc: 'Cola nos cabeceadores rivais, eficaz contra bolas alçadas no miolo.',
  },
  {
    id: 'mista',
    label: 'Marcação Mista',
    desc: 'Combina proteção da pequena área com encaixe nos principais rivais.',
  },
];

export function resolveClubSetPieceTactics(club?: Pick<Club, 'setPieceTactics'> | null): SetPieceTactics {
  return resolveSimClubSetPieceTactics(club);
}

export type SetPieceSimModifiers = SimSetPieceSimModifiers;

/**
 * Pure deterministic calculation of how a club's set-piece routines interact with its squad attributes
 * (shooting, passing, physicality, defending) and the opponent's defensive marking.
 */
export function computeSetPieceModifiers(
  club: Pick<Club, 'players' | 'startingIds' | 'cornerTakerId' | 'freeKickTakerId' | 'setPieceTactics' | 'cohesion'>,
  opponent?: Pick<Club, 'setPieceTactics'> | null
): SetPieceSimModifiers {
  return computeSimSetPieceModifiers(club, opponent);
}
