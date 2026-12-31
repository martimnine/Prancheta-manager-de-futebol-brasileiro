import { getSimPositionGroup, type LiveMatchSideState } from '../sim';
import { resolveMatchEnvironment } from '../sim/match/environment';
import type { Club } from './types';
import type { LiveHalftimeSnapshot } from './matchEngine';

export interface AssistantLiveTip {
  tag: string;
  tagColor: string;
  message: string;
  telemetry: string;
}

/**
 * Selects a sensible default substitution pair: the most fatigued outfield starter
 * paired with the strongest available bench player in the same position group
 * (never pairing a goalkeeper to replace an outfield player unless no outfield bench exists).
 */
export function pickSmartLiveSubPair(
  side: LiveMatchSideState,
  club: Club,
  excludedOutIds: ReadonlySet<string> = new Set(),
  excludedInIds: ReadonlySet<string> = new Set()
): { outPlayerId: string; inPlayerId: string } {
  const playerMap = new Map(club.players.map((p) => [p.id, p]));

  const eligibleOnPitch = side.onPitchIds.filter(
    (id) => !side.redCardedIds.has(id) && !excludedOutIds.has(id)
  );
  const outfieldOnPitch = eligibleOnPitch.filter((id) => playerMap.get(id)?.position !== 'GK');
  const outPool = outfieldOnPitch.length > 0 ? outfieldOnPitch : eligibleOnPitch;

  const outPlayerId =
    [...outPool].sort(
      (a, b) => (side.staminaById[a] ?? 80) - (side.staminaById[b] ?? 80)
    )[0] ?? '';

  const eligibleBench = side.benchIds.filter((id) => !excludedInIds.has(id));
  if (!outPlayerId || eligibleBench.length === 0) {
    return { outPlayerId, inPlayerId: eligibleBench[0] ?? '' };
  }

  const outPlayer = playerMap.get(outPlayerId);
  const outGroup = outPlayer ? getSimPositionGroup(outPlayer.position) : 'MID';

  const benchPlayers = eligibleBench
    .map((id) => playerMap.get(id))
    .filter((p): p is Club['players'][number] => Boolean(p));

  const sameGroup = benchPlayers
    .filter((p) => getSimPositionGroup(p.position) === outGroup)
    .sort((a, b) => b.overall - a.overall);

  if (sameGroup.length > 0) {
    return { outPlayerId, inPlayerId: sameGroup[0].id };
  }

  const nonGkBench =
    outGroup === 'GK'
      ? benchPlayers
      : benchPlayers.filter((p) => p.position !== 'GK');

  const fallbackPool = nonGkBench.length > 0 ? nonGkBench : benchPlayers;
  const bestFallback = [...fallbackPool].sort((a, b) => b.overall - a.overall)[0];

  return {
    outPlayerId,
    inPlayerId: bestFallback?.id ?? eligibleBench[0] ?? '',
  };
}

/**
 * Pure tactical assistant readout during live play (IMR-01 + IMR-02).
 * Combines live score, stamina, red cards, recent AI opponent tactical shifts, and weather.
 */
export function buildAssistantLiveTip(
  snapshot: LiveHalftimeSnapshot,
  minute: number,
  homePossPct: number,
  userClubId: string
): AssistantLiveTip {
  const isHome = snapshot.homeClub.id === userClubId;
  const userSide = isHome ? snapshot.homeSide : snapshot.awaySide;
  const oppSide = isHome ? snapshot.awaySide : snapshot.homeSide;
  const userClub = isHome ? snapshot.homeClub : snapshot.awayClub;

  const userGoals = isHome ? snapshot.homeGoals : snapshot.awayGoals;
  const oppGoals = isHome ? snapshot.awayGoals : snapshot.homeGoals;
  const goalDiff = userGoals - oppGoals;

  const userPoss = isHome ? homePossPct : 100 - homePossPct;
  const userShots = isHome ? snapshot.homeShots : snapshot.awayShots;
  const oppShots = isHome ? snapshot.awayShots : snapshot.homeShots;

  const activeOnPitch = userSide.onPitchIds.filter((id) => !userSide.redCardedIds.has(id));
  const avgStamina =
    activeOnPitch.length > 0
      ? Math.round(
          activeOnPitch.reduce((acc, id) => acc + (userSide.staminaById[id] ?? 80), 0) /
            activeOnPitch.length
        )
      : 80;

  let mostTiredName = '';
  let lowestStam = 101;
  for (const id of activeOnPitch) {
    const st = Math.round(userSide.staminaById[id] ?? 80);
    if (st < lowestStam) {
      lowestStam = st;
      mostTiredName = userClub.players.find((p) => p.id === id)?.shortName ?? '';
    }
  }

  const subsLeft = Math.max(0, userSide.maxSubs - userSide.subsUsed);
  const telemetry = `Fôlego médio ${avgStamina}% · ${subsLeft} ${subsLeft === 1 ? 'substituição disponível' : 'substituições disponíveis'}`;

  if (userSide.redCardedIds.size > oppSide.redCardedIds.size) {
    return {
      tag: 'EXPULSÃO',
      tagColor: '#F87171',
      message: 'Com um a menos em campo, feche o meio-campo e explore a transição rápida pelos lados.',
      telemetry,
    };
  }

  if (oppSide.redCardedIds.size > userSide.redCardedIds.size) {
    return {
      tag: 'VANTAGEM NUMÉRICA',
      tagColor: '#4ADE80',
      message: 'Adversário com um a menos — acelere o ritmo e pressione alto para ampliar o placar.',
      telemetry,
    };
  }

  const oppShift = snapshot.lastOpponentTacticalShift;
  if (
    oppShift &&
    oppShift.clubId !== userClubId &&
    minute >= oppShift.minute &&
    minute - oppShift.minute <= 10
  ) {
    if (oppShift.mentality === 'ofensiva') {
      return {
        tag: 'RESPOSTA RIVAL',
        tagColor: '#FFC53D',
        message: `${oppShift.clubShort} subiu para Ofensiva aos ${oppShift.minute}' — explore as costas da zaga no Contra-Ataque.`,
        telemetry,
      };
    }
    if (oppShift.mentality === 'defensiva') {
      return {
        tag: 'RESPOSTA RIVAL',
        tagColor: '#6CC4F5',
        message: `${oppShift.clubShort} fechou as linhas aos ${oppShift.minute}' — abra o jogo pelas pontas ou aumente a pressão.`,
        telemetry,
      };
    }
  }

  if (minute >= 55 && avgStamina < 68 && subsLeft > 0) {
    return {
      tag: 'ALERTA FÍSICO',
      tagColor: '#FFC53D',
      message:
        mostTiredName && lowestStam < 60
          ? `Fôlego caindo no 2º tempo (${mostTiredName} em ${lowestStam}%): hora de mexer no banco.`
          : 'Fôlego caindo no 2º tempo: hora de mexer no banco para recuperar intensidade.',
      telemetry,
    };
  }

  if (minute >= 16 && userPoss >= 56 && userShots <= Math.max(2, oppShots)) {
    return {
      tag: 'LEITURA TÁTICA',
      tagColor: '#6CC4F5',
      message: 'Estamos dominando a posse mas finalizando pouco — tente atacar mais direto.',
      telemetry,
    };
  }

  if (minute >= 65 && goalDiff < 0) {
    return {
      tag: 'REAÇÃO',
      tagColor: '#F87171',
      message: 'Placar adverso na reta final: suba a mentalidade para Ofensiva e pressione a saída.',
      telemetry,
    };
  }

  if (minute >= 72 && goalDiff > 0) {
    return {
      tag: 'GESTÃO',
      tagColor: '#4ADE80',
      message: 'Vantagem importante nos minutos finais: cadencie o ritmo e proteja a entrada da área.',
      telemetry,
    };
  }

  if (minute >= 20 && oppShots >= userShots + 4) {
    return {
      tag: 'DEFESA',
      tagColor: '#FFC53D',
      message: 'Adversário finalizando com facilidade — recue a linha de pressão e compacte o meio.',
      telemetry,
    };
  }

  if (goalDiff < 0 && minute >= 18) {
    return {
      tag: 'AJUSTE',
      tagColor: '#FFC53D',
      message: 'Atrás no placar: aumente o ritmo e peça mais presença ofensiva na beira de campo.',
      telemetry,
    };
  }

  if (goalDiff >= 2) {
    return {
      tag: 'CONTROLE',
      tagColor: '#4ADE80',
      message: 'Controle sólido da partida; administre a posse e poupe o fôlego dos titulares.',
      telemetry,
    };
  }

  const env = resolveMatchEnvironment(snapshot.fixture);
  if (minute >= 12 && minute <= 35 && env.id === 'moderate_rain') {
    return {
      tag: 'GRAMADO PESADO',
      tagColor: '#6CC4F5',
      message: 'Chuva deixa a bola pesada no contato — evite passes arriscados atrás e busque chutes de média distância.',
      telemetry,
    };
  }

  if (minute >= 35 && minute <= 65 && env.id === 'heat' && avgStamina < 76) {
    return {
      tag: 'CALOR INTENSO',
      tagColor: '#FFC53D',
      message: `Calor de ${env.temperatureC}°C acelera o desgaste — dosar o ritmo agora preserva o 2º tempo.`,
      telemetry,
    };
  }

  if (minute < 15) {
    return {
      tag: 'OBSERVAÇÃO',
      tagColor: '#6CC4F5',
      message: 'Início estudado — observe os espaços nas costas dos laterais antes de mudar o plano.',
      telemetry,
    };
  }

  return {
    tag: 'EQUILÍBRIO',
    tagColor: '#6CC4F5',
    message: 'Jogo parelho no meio-campo; uma mudança de ritmo ou instrução da beira pode destravar.',
    telemetry,
  };
}
