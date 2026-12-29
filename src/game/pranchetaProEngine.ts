import type {
  Club,
  DefensiveLine,
  FormationId,
  MatchFixture,
  MatchShotPoint,
  MatchTempo,
  Mentality,
  OpponentMatchInstruction,
  Player,
  Pressing,
} from './types';
import { FORMATION_SLOTS, getPositionGroup } from './worldGenerator';

export interface PitchPartnershipLink {
  id: string;
  slotA: number;
  slotB: number;
  playerAId: string;
  playerBId: string;
  playerAName: string;
  playerBName: string;
  matchesTogether: number;
  level: 'forte' | 'formando';
  label: string;
}

export interface PartnershipModifiers {
  attackBonus: number;
  midfieldBonus: number;
  defenseBonus: number;
  cohesionBonus: number;
  strongCount: number;
  formingCount: number;
  links: PitchPartnershipLink[];
}

export interface OpponentDossier {
  opponentId: string;
  opponentName: string;
  opponentShortName: string;
  formation: FormationId;
  mentality: Mentality;
  pressing: Pressing;
  recentForm: Array<'V' | 'E' | 'D'>;
  goalsScoredRecent: number;
  goalsConcededRecent: number;
  topThreat: {
    id: string;
    name: string;
    position: string;
    overall: number;
    goals: number;
    assists: number;
    reason: string;
  };
  weakSector: 'esquerdo' | 'direito' | 'centro';
  weakSectorLabel: string;
  strongSector: 'esquerdo' | 'direito' | 'centro';
  strongSectorLabel: string;
  analystHeadline: string;
  counterPreset: {
    label: string;
    mentality: Mentality;
    pressing: Pressing;
    defensiveLine: DefensiveLine;
    tempo: MatchTempo;
    instruction: OpponentMatchInstruction;
  };
}

export interface PostMatchXRay {
  fixtureId: string;
  homeShort: string;
  awayShort: string;
  homeGoals: number;
  awayGoals: number;
  homeXG: number;
  awayXG: number;
  shots: MatchShotPoint[];
  motm: { name: string; rating: number; clubShort: string };
  userTopPerformers: Array<{ id: string; name: string; pos: string; rating: number }>;
  userLowPerformers: Array<{ id: string; name: string; pos: string; rating: number }>;
  tacticalVerdict: string;
  substitutionImpact: string;
}

export function partnershipKey(aId: string, bId: string): string {
  return aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
}

function deterministicPairHash(a: string, b: string): number {
  const s = partnershipKey(a, b);
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Computes active pitch partnerships between starters in complementary slots
 * (CB-CB, LB-LW, RB-RW, DM-CM, CM-AM, ST-ST / AM-ST).
 */
export function computeClubPitchPartnerships(club: Club): PartnershipModifiers {
  const slots = FORMATION_SLOTS[club.formation] ?? FORMATION_SLOTS['4-2-3-1'];
  const pMap = new Map(club.players.map((p) => [p.id, p]));
  const stored = club.playerPartnerships ?? {};

  const starters = club.startingIds
    .slice(0, 11)
    .map((id, idx) => ({ idx, id, player: pMap.get(id) ?? null, slotPos: slots[idx] ?? 'CM' }));

  const candidatePairs: Array<[number, number, string]> = [];

  const findByPos = (pos: string[]) =>
    starters.filter((s) => s.player && pos.includes(s.slotPos));

  const cbs = findByPos(['CB']);
  if (cbs.length >= 2) {
    candidatePairs.push([cbs[0].idx, cbs[1].idx, 'Dupla de zaga']);
    if (cbs.length >= 3) {
      candidatePairs.push([cbs[1].idx, cbs[2].idx, 'Trio de zaga']);
    }
  }

  const lb = findByPos(['LB'])[0];
  const lw = findByPos(['LW'])[0];
  if (lb && lw) candidatePairs.push([lb.idx, lw.idx, 'Corredor esquerdo']);

  const rb = findByPos(['RB'])[0];
  const rw = findByPos(['RW'])[0];
  if (rb && rw) candidatePairs.push([rb.idx, rw.idx, 'Corredor direito']);

  const mids = findByPos(['DM', 'CM', 'AM']);
  if (mids.length >= 2) {
    candidatePairs.push([mids[0].idx, mids[1].idx, 'Eixo de meio-campo']);
  }

  const sts = findByPos(['ST']);
  const am = findByPos(['AM'])[0];
  if (sts.length >= 2) {
    candidatePairs.push([sts[0].idx, sts[1].idx, 'Dupla de ataque']);
  } else if (sts.length === 1 && am) {
    candidatePairs.push([am.idx, sts[0].idx, 'Conexão 10 e 9']);
  } else if (sts.length === 1 && (lw || rw)) {
    const winger = lw ?? rw;
    if (winger) candidatePairs.push([winger.idx, sts[0].idx, 'Parceria ofensiva']);
  }

  const links: PitchPartnershipLink[] = [];
  let attackBonus = 0;
  let midfieldBonus = 0;
  let defenseBonus = 0;
  let strongCount = 0;
  let formingCount = 0;

  for (const [slotA, slotB, label] of candidatePairs) {
    const sa = starters[slotA];
    const sb = starters[slotB];
    if (!sa?.player || !sb?.player) continue;

    const key = partnershipKey(sa.id, sb.id);
    const savedMatches = stored[key];
    // Deterministic baseline affinity if pair hasn't been logged yet
    const sameNat = sa.player.nationality === sb.player.nationality ? 2 : 0;
    const sharedExp = Math.min(8, Math.floor(Math.min(sa.player.appearances, sb.player.appearances) * 0.7));
    const seedAffinity = (deterministicPairHash(sa.id, sb.id) % 5) + sameNat + sharedExp;
    const matchesTogether = savedMatches !== undefined ? savedMatches : seedAffinity;

    if (matchesTogether < 4) continue;
    const level: 'forte' | 'formando' = matchesTogether >= 8 ? 'forte' : 'formando';
    if (level === 'forte') strongCount += 1;
    else formingCount += 1;

    links.push({
      id: key,
      slotA,
      slotB,
      playerAId: sa.id,
      playerBId: sb.id,
      playerAName: sa.player.shortName,
      playerBName: sb.player.shortName,
      matchesTogether,
      level,
      label,
    });

    const boost = level === 'forte' ? 1.4 : 0.65;
    const gA = getPositionGroup(sa.slotPos);
    const gB = getPositionGroup(sb.slotPos);
    if (gA === 'DEF' && gB === 'DEF') defenseBonus += boost;
    else if (gA === 'FWD' || gB === 'FWD') attackBonus += boost;
    else midfieldBonus += boost;
  }

  const cohesionBonus = Math.min(8, strongCount * 2 + formingCount);

  return {
    attackBonus: Number(Math.min(4.2, attackBonus).toFixed(2)),
    midfieldBonus: Number(Math.min(3.8, midfieldBonus).toFixed(2)),
    defenseBonus: Number(Math.min(4.2, defenseBonus).toFixed(2)),
    cohesionBonus,
    strongCount,
    formingCount,
    links,
  };
}

/**
 * Increments persisted partnership match counters for a club's active starters after a played match.
 */
export function recordMatchPartnershipsForClub(
  club: Club,
  playedStarterIds: readonly string[]
): Record<string, number> {
  const next: Record<string, number> = { ...(club.playerPartnerships ?? {}) };
  const ids = playedStarterIds.slice(0, 11);
  // Record adjacent structural pairs + key sector links
  for (let i = 1; i < ids.length; i += 1) {
    for (let j = i + 1; j < Math.min(ids.length, i + 4); j += 1) {
      const k = partnershipKey(ids[i], ids[j]);
      next[k] = Math.min(99, (next[k] ?? 3) + 1);
    }
  }
  return next;
}

/**
 * Generates a deterministic Pre-Match Analyst Dossier for the user's upcoming opponent.
 */
export function buildOpponentDossier(
  userClub: Club,
  opponent: Club,
  allFixtures: readonly MatchFixture[],
  fixtureId?: string | null
): OpponentDossier {
  const recent = allFixtures
    .filter(
      (f) =>
        f.played &&
        f.homeGoals !== null &&
        f.awayGoals !== null &&
        (f.homeClubId === opponent.id || f.awayClubId === opponent.id)
    )
    .slice(-5);

  const recentForm: Array<'V' | 'E' | 'D'> = [];
  let goalsScoredRecent = 0;
  let goalsConcededRecent = 0;
  for (const f of recent) {
    const isHome = f.homeClubId === opponent.id;
    const gf = isHome ? (f.homeGoals ?? 0) : (f.awayGoals ?? 0);
    const ga = isHome ? (f.awayGoals ?? 0) : (f.homeGoals ?? 0);
    goalsScoredRecent += gf;
    goalsConcededRecent += ga;
    recentForm.push(gf > ga ? 'V' : gf === ga ? 'E' : 'D');
  }

  const starterSet = new Set(opponent.startingIds);
  const candidates = opponent.players.filter(
    (p) => p.position !== 'GK' && p.injuredDays === 0 && p.suspensionMatches === 0
  );
  const sortedThreats = [...candidates].sort((a, b) => {
    const scoreA = a.overall * 1.4 + a.goals * 4 + a.assists * 2.5 + (starterSet.has(a.id) ? 8 : 0);
    const scoreB = b.overall * 1.4 + b.goals * 4 + b.assists * 2.5 + (starterSet.has(b.id) ? 8 : 0);
    return scoreB - scoreA || a.id.localeCompare(b.id);
  });
  const top = sortedThreats[0] ?? opponent.players[0];

  const sectorAvg = (positions: string[]) => {
    const group = opponent.players.filter(
      (p) => starterSet.has(p.id) && positions.includes(p.position)
    );
    if (group.length === 0) return 66;
    return group.reduce((acc, p) => acc + p.overall, 0) / group.length;
  };

  const leftScore = sectorAvg(['LB', 'LW']);
  const rightScore = sectorAvg(['RB', 'RW']);
  const centerScore = sectorAvg(['CB', 'DM', 'CM', 'AM', 'ST']);

  const sectors: Array<{ id: 'esquerdo' | 'direito' | 'centro'; score: number; label: string }> = [
    { id: 'esquerdo', score: leftScore, label: 'Lado Esquerdo' },
    { id: 'direito', score: rightScore, label: 'Lado Direito' },
    { id: 'centro', score: centerScore, label: 'Corredor Central' },
  ];
  const sortedByWeak = [...sectors].sort((a, b) => a.score - b.score);
  const weak = sortedByWeak[0];
  const strong = sortedByWeak[sortedByWeak.length - 1];

  const userAvg =
    userClub.players
      .filter((p) => userClub.startingIds.includes(p.id))
      .reduce((acc, p) => acc + p.overall, 0) / Math.max(1, userClub.startingIds.length);
  const oppAvg =
    opponent.players
      .filter((p) => starterSet.has(p.id))
      .reduce((acc, p) => acc + p.overall, 0) / Math.max(1, opponent.startingIds.length);

  const oppIsOffensive = opponent.mentality === 'ofensiva' || opponent.pressing === 'alto';
  const counterMentality: Mentality =
    userAvg >= oppAvg + 3 ? 'ofensiva' : oppIsOffensive ? 'equilibrada' : 'ofensiva';
  const counterPressing: Pressing = oppIsOffensive ? 'medio' : 'alto';
  const counterLine: DefensiveLine = opponent.mentality === 'ofensiva' ? 'baixa' : 'media';
  const counterTempo: MatchTempo = opponent.pressing === 'alto' ? 'rapido' : 'medio';

  const counterPresetLabel =
    oppIsOffensive
      ? `Contra-golpe rápido explorando o ${weak.label.toLowerCase()}`
      : `Pressão adiantada travando ${top.shortName}`;

  const analystHeadline =
    goalsConcededRecent >= 7
      ? `${opponent.shortName} sofreu ${goalsConcededRecent} gols nos últimos ${recent.length} jogos — espaço claro no ${weak.label.toLowerCase()}.`
      : goalsScoredRecent >= 8
        ? `${opponent.shortName} vive fase artilheira (${goalsScoredRecent} gols recentes); neutralizar ${top.shortName} é prioridade.`
        : `${opponent.shortName} arma no ${opponent.formation} com força no ${strong.label.toLowerCase()} e brecha pelo ${weak.label.toLowerCase()}.`;

  return {
    opponentId: opponent.id,
    opponentName: opponent.name,
    opponentShortName: opponent.shortName,
    formation: opponent.formation,
    mentality: opponent.mentality,
    pressing: opponent.pressing,
    recentForm,
    goalsScoredRecent,
    goalsConcededRecent,
    topThreat: {
      id: top.id,
      name: top.shortName,
      position: top.position,
      overall: top.overall,
      goals: top.goals,
      assists: top.assists,
      reason:
        top.goals >= 3
          ? `${top.goals} gols na temporada · OVR ${top.overall}`
          : `Principal referência técnica · OVR ${top.overall}`,
    },
    weakSector: weak.id,
    weakSectorLabel: weak.label,
    strongSector: strong.id,
    strongSectorLabel: strong.label,
    analystHeadline,
    counterPreset: {
      label: counterPresetLabel,
      mentality: counterMentality,
      pressing: counterPressing,
      defensiveLine: counterLine,
      tempo: counterTempo,
      instruction: {
        targetFixtureId: fixtureId ?? null,
        markTargetPlayerId: top.id,
        targetPressing: top.overall >= 78 ? 'duro' : 'normal',
        blockFlank: strong.id,
      },
    },
  };
}

/**
 * Evaluates how a manager's pre-match OpponentInstruction modifies match ratings.
 * Pure & deterministic — consumed by matchEngine.ts.
 */
export function computeOpponentInstructionEffect(
  instruction: OpponentMatchInstruction | null | undefined,
  opponent: Club
): {
  opponentAttackPenalty: number;
  userDefenseBonus: number;
  extraFoulRisk: number;
  summary: string | null;
} {
  if (!instruction) {
    return { opponentAttackPenalty: 0, userDefenseBonus: 0, extraFoulRisk: 0, summary: null };
  }

  let opponentAttackPenalty = 0;
  let userDefenseBonus = 0;
  let extraFoulRisk = 0;
  const parts: string[] = [];

  if (instruction.markTargetPlayerId) {
    const target = opponent.players.find((p) => p.id === instruction.markTargetPlayerId);
    if (target) {
      opponentAttackPenalty += target.overall >= 78 ? 2.1 : 1.3;
      userDefenseBonus += 0.9;
      parts.push(`Marcação em ${target.shortName}`);
    }
  }

  if (instruction.targetPressing === 'duro') {
    opponentAttackPenalty += 0.9;
    extraFoulRisk += 0.16;
    parts.push('Desarme duro');
  }

  if (instruction.blockFlank && instruction.blockFlank !== 'nenhum') {
    userDefenseBonus += 1.25;
    const flankLabel =
      instruction.blockFlank === 'esquerdo'
        ? 'lado esquerdo'
        : instruction.blockFlank === 'direito'
          ? 'lado direito'
          : 'corredor central';
    parts.push(`Fechar ${flankLabel}`);
  }

  return {
    opponentAttackPenalty: Number(opponentAttackPenalty.toFixed(2)),
    userDefenseBonus: Number(userDefenseBonus.toFixed(2)),
    extraFoulRisk: Number(extraFoulRisk.toFixed(2)),
    summary: parts.length > 0 ? parts.join(' · ') : null,
  };
}

/**
 * Deterministically builds a visual Shot Map (xG coordinates on a 100x100 pitch)
 * from a played MatchFixture when explicit shot coordinates aren't already stored.
 */
export function buildShotMapFromFixture(
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club
): MatchShotPoint[] {
  if (fixture.shotMap && fixture.shotMap.length > 0) {
    return fixture.shotMap;
  }

  const shots: MatchShotPoint[] = [];
  const totalHomeShots = Math.max(fixture.homeGoals ?? 0, fixture.stats?.homeShots ?? 6);
  const totalAwayShots = Math.max(fixture.awayGoals ?? 0, fixture.stats?.awayShots ?? 5);
  const homeOnTarget = Math.max(fixture.homeGoals ?? 0, fixture.stats?.homeShotsOnTarget ?? 2);
  const awayOnTarget = Math.max(fixture.awayGoals ?? 0, fixture.stats?.awayShotsOnTarget ?? 2);

  const goalEvents = fixture.events.filter((e) => e.type === 'goal');
  const homeGoalEvents = goalEvents.filter((e) => e.clubId === homeClub.id);
  const awayGoalEvents = goalEvents.filter((e) => e.clubId === awayClub.id);

  const hashNum = (seed: string) => {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (Math.abs(h) % 1000) / 1000;
  };

  const addSideShots = (
    side: 'home' | 'away',
    count: number,
    onTargetCount: number,
    goals: typeof goalEvents,
    club: Club
  ) => {
    const attackers = club.players.filter((p) => p.position !== 'GK');
    for (let i = 0; i < Math.min(18, count); i += 1) {
      const isGoal = i < goals.length;
      const onTarget = isGoal || i < onTargetCount;
      const r1 = hashNum(`${fixture.id}-${side}-${i}-x`);
      const r2 = hashNum(`${fixture.id}-${side}-${i}-y`);
      const r3 = hashNum(`${fixture.id}-${side}-${i}-m`);

      // Home attacks right (x: 68..96), Away attacks left (x: 4..32)
      const depth = isGoal ? 0.65 + r1 * 0.3 : onTarget ? 0.35 + r1 * 0.52 : 0.1 + r1 * 0.68;
      const x = side === 'home' ? 68 + depth * 28 : 32 - depth * 28;
      const spread = isGoal ? 28 : 54;
      const y = 50 + (r2 - 0.5) * spread;
      const distFromGoal = Math.hypot(side === 'home' ? 100 - x : x, (y - 50) * 0.72);
      const xg = Number(
        Math.max(0.04, Math.min(0.78, (isGoal ? 0.24 : 0.08) + Math.max(0, 32 - distFromGoal) * 0.014)).toFixed(2)
      );

      const fallbackShooter = attackers[i % Math.max(1, attackers.length)];
      shots.push({
        id: `${fixture.id}-${side}-s${i}`,
        minute: isGoal ? goals[i].minute : Math.max(2, Math.min(89, Math.round(6 + r3 * 82))),
        side,
        playerName: isGoal ? goals[i].playerName : fallbackShooter?.shortName ?? club.shortName,
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        xg,
        isGoal,
        onTarget,
      });
    }
  };

  addSideShots('home', totalHomeShots, homeOnTarget, homeGoalEvents, homeClub);
  addSideShots('away', totalAwayShots, awayOnTarget, awayGoalEvents, awayClub);

  return shots.sort((a, b) => a.minute - b.minute);
}

/**
 * Builds the full Post-Match Analytical X-Ray report for MatchdayView.
 */
export function buildPostMatchXRay(
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club,
  userClubId: string
): PostMatchXRay {
  const shots = buildShotMapFromFixture(fixture, homeClub, awayClub);
  const homeXG =
    fixture.stats?.homeXG ??
    Number(shots.filter((s) => s.side === 'home').reduce((a, s) => a + s.xg, 0).toFixed(2));
  const awayXG =
    fixture.stats?.awayXG ??
    Number(shots.filter((s) => s.side === 'away').reduce((a, s) => a + s.xg, 0).toFixed(2));

  const userIsHome = fixture.homeClubId === userClubId;
  const userClub = userIsHome ? homeClub : awayClub;
  const userGoals = userIsHome ? (fixture.homeGoals ?? 0) : (fixture.awayGoals ?? 0);
  const oppGoals = userIsHome ? (fixture.awayGoals ?? 0) : (fixture.homeGoals ?? 0);
  const userXG = userIsHome ? homeXG : awayXG;
  const oppXG = userIsHome ? awayXG : homeXG;

  const ratingsMap = fixture.playerRatings ?? {};
  const userStarters = userClub.startingIds
    .map((id) => userClub.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const scoredUser = userStarters.map((p, idx) => {
    const fallback = Number(
      Math.max(5.1, Math.min(9.2, 6.4 + (userGoals - oppGoals) * 0.35 + ((idx % 3) - 1) * 0.25)).toFixed(1)
    );
    return {
      id: p.id,
      name: p.shortName,
      pos: p.position,
      rating: ratingsMap[p.id] ?? fallback,
    };
  });
  scoredUser.sort((a, b) => b.rating - a.rating);

  const motmName = fixture.stats?.manOfTheMatch ?? scoredUser[0]?.name ?? userClub.shortName;
  const motmRating =
    scoredUser.find((p) => p.name === motmName)?.rating ??
    Math.max(7.4, scoredUser[0]?.rating ?? 7.6);
  const motmClubShort =
    userClub.players.some((p) => p.shortName === motmName || p.name === motmName)
      ? userClub.shortName
      : userIsHome
        ? awayClub.shortName
        : homeClub.shortName;

  let tacticalVerdict = 'Equilíbrio tático entre volume criado e eficiência nas duas áreas.';
  if (userGoals > oppGoals && userXG >= oppXG) {
    tacticalVerdict = `Domínio consistente: ${userClub.shortName} criou mais perigo (${userXG.toFixed(2)} xG) e converteu com autoridade.`;
  } else if (userGoals > oppGoals && userXG < oppXG) {
    tacticalVerdict = `Vitória cirúrgica: time sofreu pressão (${oppXG.toFixed(2)} xG rival), mas foi letal nas chances claras.`;
  } else if (userGoals < oppGoals && userXG > oppXG + 0.35) {
    tacticalVerdict = `Derrota injusta nos números: ${userClub.shortName} produziu ${userXG.toFixed(2)} xG, mas pecou na pontaria.`;
  } else if (userGoals < oppGoals) {
    tacticalVerdict = `Adversário controlou as zonas de finalização (${oppXG.toFixed(2)} xG). Vale revisar marcação e compactação.`;
  }

  const userSubs = fixture.events.filter((e) => e.type === 'sub' && e.clubId === userClubId).length;
  const substitutionImpact =
    userSubs > 0
      ? `${userSubs} substituição(ões) aplicada(s) mantiveram o fôlego e ritmo na reta final.`
      : 'Sem substituições registradas — o 11 inicial sustentou o plano de jogo.';

  return {
    fixtureId: fixture.id,
    homeShort: homeClub.shortName,
    awayShort: awayClub.shortName,
    homeGoals: fixture.homeGoals ?? 0,
    awayGoals: fixture.awayGoals ?? 0,
    homeXG,
    awayXG,
    shots,
    motm: { name: motmName, rating: motmRating, clubShort: motmClubShort },
    userTopPerformers: scoredUser.slice(0, 3),
    userLowPerformers: scoredUser.slice(-2).reverse(),
    tacticalVerdict,
    substitutionImpact,
  };
}
