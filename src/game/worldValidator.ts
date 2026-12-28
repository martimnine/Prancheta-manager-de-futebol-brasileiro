import { computeStandings } from './matchEngine';
import type { GameState, PlayerPosition } from './types';

export type ValidationSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface WorldValidationError {
  code: string;
  severity: ValidationSeverity;
  entityType:
    | 'world'
    | 'club'
    | 'player'
    | 'fixture'
    | 'standings'
    | 'finance'
    | 'coach'
    | 'profile'
    | 'national_team'
    | 'competition'
    | 'award';
  entityId: string;
  message: string;
}

export interface WorldValidationSummary {
  valid: boolean;
  checkedAt: string;
  counts: Record<ValidationSeverity, number>;
  errors: WorldValidationError[];
}

const VALID_POSITIONS = new Set<PlayerPosition>(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST']);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * Global World Validator (Prompt 5):
 * Verifies every structural, sporting, financial, and data-profile invariant in a GameState.
 */
export function validateGameWorld(state: GameState): WorldValidationSummary {
  const errors: WorldValidationError[] = [];
  const push = (
    code: string,
    severity: ValidationSeverity,
    entityType: WorldValidationError['entityType'],
    entityId: string,
    message: string
  ) => {
    errors.push({ code, severity, entityType, entityId, message });
  };

  if (!state || !Array.isArray(state.clubs) || state.clubs.length === 0) {
    push('WORLD_EMPTY_CLUBS', 'critical', 'world', 'root', 'Estado de jogo sem clubes válidos.');
    return buildSummary(errors);
  }

  // 1. Club uniqueness & Coach binding
  const clubIds = new Set<string>();
  for (const club of state.clubs) {
    if (!club.id) {
      push('CLUB_MISSING_ID', 'critical', 'club', 'unknown', 'Clube sem identificador.');
      continue;
    }
    if (clubIds.has(club.id)) {
      push('CLUB_DUPLICATE_ID', 'critical', 'club', club.id, `ID de clube duplicado: ${club.id}.`);
    }
    clubIds.add(club.id);

    if (!club.leagueId || !club.leagueId.trim()) {
      push('CLUB_MISSING_LEAGUE', 'high', 'club', club.id, `Clube ${club.name} sem liga associada.`);
    }
    if (!isFiniteNumber(club.budget)) {
      push('CLUB_BUDGET_NAN', 'critical', 'club', club.id, `Orçamento inválido (NaN/Infinity) em ${club.name}.`);
    }
    if (!isFiniteNumber(club.reputation) || club.reputation < 1 || club.reputation > 100) {
      push('CLUB_REPUTATION_RANGE', 'medium', 'club', club.id, `Reputação fora de 1-100 em ${club.name}.`);
    }
    if (club.cohesion !== undefined && (!isFiniteNumber(club.cohesion) || club.cohesion < 0 || club.cohesion > 100)) {
      push('CLUB_COHESION_RANGE', 'low', 'club', club.id, `Entrosamento fora de 0-100 em ${club.name}.`);
    }
  }

  if (!clubIds.has(state.userClubId)) {
    push(
      'USER_CLUB_MISSING',
      'critical',
      'coach',
      state.userClubId,
      `Clube controlado pelo usuário (${state.userClubId}) não existe na lista de clubes.`
    );
  }

  if (!state.coach || !state.coach.name?.trim()) {
    push('COACH_MISSING_NAME', 'high', 'coach', 'coach', 'Perfil de técnico sem nome definido.');
  }

  // 2. Player global uniqueness & invariants across clubs + free agents
  const globalPlayerOwner = new Map<string, string>();
  const validatePlayer = (p: GameState['clubs'][number]['players'][number], ownerLabel: string) => {
    if (!p.id) {
      push('PLAYER_MISSING_ID', 'critical', 'player', ownerLabel, `Jogador sem ID em ${ownerLabel}.`);
      return;
    }
    const existingOwner = globalPlayerOwner.get(p.id);
    if (existingOwner) {
      push(
        'PLAYER_DUPLICATE_GLOBAL',
        'critical',
        'player',
        p.id,
        `Jogador ${p.name} (${p.id}) aparece duplicado em ${existingOwner} e ${ownerLabel}.`
      );
    } else {
      globalPlayerOwner.set(p.id, ownerLabel);
    }

    if (!VALID_POSITIONS.has(p.position)) {
      push('PLAYER_INVALID_POSITION', 'high', 'player', p.id, `Posição inválida (${String(p.position)}) em ${p.name}.`);
    }
    if (!isFiniteNumber(p.age) || p.age < 15 || p.age > 50) {
      push('PLAYER_INVALID_AGE', 'high', 'player', p.id, `Idade fora do intervalo (15-50) em ${p.name}: ${p.age}.`);
    }
    if (!isFiniteNumber(p.overall) || p.overall < 1 || p.overall > 99) {
      push('PLAYER_INVALID_OVR', 'critical', 'player', p.id, `Overall inválido (${p.overall}) em ${p.name}.`);
    }
    if (!isFiniteNumber(p.potential) || p.potential < 1 || p.potential > 99) {
      push('PLAYER_INVALID_POT', 'high', 'player', p.id, `Potencial inválido (${p.potential}) em ${p.name}.`);
    }
    if (!isFiniteNumber(p.weeklyWage) || p.weeklyWage < 0) {
      push('PLAYER_NEGATIVE_WAGE', 'high', 'player', p.id, `Salário semanal inválido (${p.weeklyWage}) em ${p.name}.`);
    }
    if (!isFiniteNumber(p.marketValue) || p.marketValue < 0) {
      push('PLAYER_NEGATIVE_VALUE', 'high', 'player', p.id, `Valor de mercado inválido (${p.marketValue}) em ${p.name}.`);
    }
    if (!isFiniteNumber(p.stamina) || p.stamina < 0 || p.stamina > 100) {
      push('PLAYER_STAMINA_RANGE', 'medium', 'player', p.id, `Condição física fora de 0-100 em ${p.name}.`);
    }
    if (!isFiniteNumber(p.morale) || p.morale < 0 || p.morale > 100) {
      push('PLAYER_MORALE_RANGE', 'medium', 'player', p.id, `Moral fora de 0-100 em ${p.name}.`);
    }
    if (
      !isFiniteNumber(p.injuredDays) ||
      p.injuredDays < 0 ||
      !isFiniteNumber(p.suspensionMatches) ||
      p.suspensionMatches < 0
    ) {
      push('PLAYER_NEGATIVE_UNAVAILABILITY', 'medium', 'player', p.id, `Lesão/suspensão negativa ou não finita em ${p.name}.`);
    }
    if (
      !isFiniteNumber(p.goals) ||
      p.goals < 0 ||
      !isFiniteNumber(p.assists) ||
      p.assists < 0 ||
      (p.minutesPlayed !== undefined && (!isFiniteNumber(p.minutesPlayed) || p.minutesPlayed < 0)) ||
      (p.xg !== undefined && (!isFiniteNumber(p.xg) || p.xg < 0)) ||
      (p.xa !== undefined && (!isFiniteNumber(p.xa) || p.xa < 0)) ||
      (p.shots !== undefined && (!isFiniteNumber(p.shots) || p.shots < 0))
    ) {
      push('PLAYER_NEGATIVE_DEEP_STATS', 'high', 'player', p.id, `Estatísticas negativas ou não finitas em ${p.name}.`);
    }
    if (
      p.ratingProvenance &&
      (!isFiniteNumber(p.ratingProvenance.finalRating) ||
        p.ratingProvenance.finalRating < 1 ||
        p.ratingProvenance.finalRating > 99)
    ) {
      push(
        'PLAYER_PROVENANCE_RATING_RANGE',
        'high',
        'player',
        p.id,
        `ratingProvenance.finalRating fora de 1-99 em ${p.name}.`
      );
    }
  };

  for (const club of state.clubs) {
    const clubPlayerIds = new Set<string>();
    for (const p of club.players) {
      validatePlayer(p, club.id);
      clubPlayerIds.add(p.id);
    }

    if (club.players.length < 11) {
      push('CLUB_UNDERMANNED', 'high', 'club', club.id, `${club.name} tem menos de 11 jogadores (${club.players.length}).`);
    }

    // Starting XI integrity
    const starterSet = new Set<string>();
    for (const sid of club.startingIds) {
      if (starterSet.has(sid)) {
        push('LINEUP_DUPLICATE_STARTER', 'critical', 'club', club.id, `Titular duplicado (${sid}) em ${club.name}.`);
      }
      starterSet.add(sid);
      if (!clubPlayerIds.has(sid)) {
        push('LINEUP_FOREIGN_PLAYER', 'critical', 'club', club.id, `Titular (${sid}) não pertence ao elenco de ${club.name}.`);
      }
    }
    if (club.startingIds.length > 11) {
      push('LINEUP_TOO_MANY_STARTERS', 'critical', 'club', club.id, `${club.name} possui ${club.startingIds.length} titulares (máximo 11).`);
    }
  }

  for (const fa of state.freeAgents ?? []) {
    validatePlayer(fa, 'freeAgents');
  }

  // 3. Fixtures integrity
  const fixtureIds = new Set<string>();
  const fixtureSignatureSet = new Set<string>();
  for (const fix of state.fixtures ?? []) {
    if (fixtureIds.has(fix.id)) {
      push('FIXTURE_DUPLICATE_ID', 'critical', 'fixture', fix.id, `Fixture duplicado: ${fix.id}.`);
    }
    fixtureIds.add(fix.id);

    if (fix.homeClubId === fix.awayClubId) {
      push('FIXTURE_SELF_MATCH', 'critical', 'fixture', fix.id, `Clube ${fix.homeClubId} escalado contra si mesmo.`);
    }
    if (!clubIds.has(fix.homeClubId) || !clubIds.has(fix.awayClubId)) {
      push('FIXTURE_UNKNOWN_CLUB', 'critical', 'fixture', fix.id, `Fixture ${fix.id} referencia clube inexistente.`);
    }
    if (fix.played && (!isFiniteNumber(fix.homeGoals) || !isFiniteNumber(fix.awayGoals) || fix.homeGoals < 0 || fix.awayGoals < 0)) {
      push('FIXTURE_INVALID_SCORE', 'critical', 'fixture', fix.id, `Placar inválido em ${fix.id}.`);
    }
    const sig = `${fix.competitionId ?? state.leagueId}|${fix.round}|${fix.day}|${fix.homeClubId}|${fix.awayClubId}`;
    if (fixtureSignatureSet.has(sig)) {
      push('FIXTURE_DUPLICATE_SCHEDULE', 'high', 'fixture', fix.id, `Partida duplicada no calendário (${sig}).`);
    }
    fixtureSignatureSet.add(sig);
  }

  // 4. Standings mathematical consistency
  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  for (const row of standings) {
    const expectedPts = row.won * 3 + row.drawn;
    const expectedGd = row.goalsFor - row.goalsAgainst;
    if (row.points !== expectedPts) {
      push('STANDINGS_POINTS_MISMATCH', 'critical', 'standings', row.clubId, `Pontuação inconsistente para ${row.clubId}.`);
    }
    if (row.goalDiff !== expectedGd) {
      push('STANDINGS_GD_MISMATCH', 'critical', 'standings', row.clubId, `Saldo de gols inconsistente para ${row.clubId}.`);
    }
    if (row.played !== row.won + row.drawn + row.lost) {
      push('STANDINGS_PLAYED_MISMATCH', 'critical', 'standings', row.clubId, `Jogos disputados != V+E+D para ${row.clubId}.`);
    }
  }

  // 5. Financial ledger validity
  const financeIds = new Set<string>();
  for (const f of state.finances ?? []) {
    if (!isFiniteNumber(f.amount)) {
      push('FINANCE_AMOUNT_NAN', 'critical', 'finance', f.id, `Lançamento financeiro inválido: ${f.label}.`);
    }
    if (financeIds.has(f.id)) {
      push('FINANCE_DUPLICATE_ID', 'medium', 'finance', f.id, `ID financeiro duplicado: ${f.id}.`);
    }
    financeIds.add(f.id);
  }

  // 6. Competitions & schedules sanity
  for (const comp of state.competitions ?? []) {
    if (comp.type === 'league' && (!Array.isArray(comp.clubIds) || comp.clubIds.length < 2)) {
      push(
        'LEAGUE_WITHOUT_CLUBS',
        'high',
        'competition',
        comp.id,
        `Liga ${comp.name} possui menos de 2 clubes participantes.`
      );
    }
    if (comp.type === 'league' && (!Array.isArray(comp.fixtures) || comp.fixtures.length === 0)) {
      push(
        'COMPETITION_WITHOUT_SCHEDULE',
        'medium',
        'competition',
        comp.id,
        `Liga ${comp.name} não possui partidas geradas no calendário.`
      );
    }
  }

  // 7. National teams & international fixtures sanity
  const allPlayerIds = new Set<string>(globalPlayerOwner.keys());
  const ntIds = new Set<string>();
  for (const nt of state.nationalTeams ?? []) {
    if (ntIds.has(nt.id)) {
      push('NATIONAL_TEAM_DUPLICATE_ID', 'critical', 'national_team', nt.id, `Seleção duplicada: ${nt.id}.`);
    }
    ntIds.add(nt.id);
    if (nt.calledUpPlayerIds.length > 26) {
      push(
        'NATIONAL_TEAM_TOO_MANY_CALLED',
        'high',
        'national_team',
        nt.id,
        `Seleção ${nt.name} possui ${nt.calledUpPlayerIds.length} convocados (limite 26).`
      );
    }
    for (const pid of nt.calledUpPlayerIds) {
      if (!allPlayerIds.has(pid)) {
        push(
          'NATIONAL_TEAM_UNKNOWN_PLAYER',
          'high',
          'national_team',
          nt.id,
          `Convocado (${pid}) da seleção ${nt.name} não existe na base de jogadores.`
        );
      }
    }
  }
  if (state.userNationalTeamId && !ntIds.has(state.userNationalTeamId)) {
    push(
      'USER_NATIONAL_TEAM_MISSING',
      'high',
      'national_team',
      state.userNationalTeamId,
      `Seleção controlada pelo usuário (${state.userNationalTeamId}) não encontrada.`
    );
  }

  // 8. Awards history integrity
  for (const report of state.awardsHistory ?? []) {
    const cats = [
      report.bestInWorld,
      report.bestInLeague,
      report.bestYoungPlayer,
      report.topScorer,
      report.topAssister,
      report.bestCoach,
    ].filter(Boolean);
    for (const cat of cats) {
      if (cat.winner && !cat.winner.name?.trim()) {
        push('AWARD_EMPTY_WINNER', 'medium', 'award', cat.id, `Prêmio ${cat.title} sem nome de vencedor.`);
      }
      if (cat.winner && (!isFiniteNumber(cat.winner.score) || cat.winner.score < 0)) {
        push('AWARD_INVALID_SCORE', 'high', 'award', cat.id, `Pontuação inválida no prêmio ${cat.title}.`);
      }
    }
  }

  // 9. Strict fictional vs private-real profile isolation
  if ((state.dataProfile ?? 'fictional') === 'fictional') {
    if (state.coach?.assetOrigin === 'google-drive') {
      push(
        'PROFILE_PRIVATE_LEAK_COACH',
        'high',
        'profile',
        'coach',
        'Save no perfil Fictício Público está referenciando retrato privado do Google Drive.'
      );
    }
    if (
      state.dataPackId &&
      !['fictional-default', 'fictional-br-2026', 'prancheta-fictional-2026'].includes(state.dataPackId)
    ) {
      push(
        'PROFILE_PRIVATE_LEAK_PACK',
        'high',
        'profile',
        state.dataPackId,
        `Perfil fictício associado a pacote externo (${state.dataPackId}).`
      );
    }
    for (const club of state.clubs) {
      if (club.id.startsWith('real-')) {
        push(
          'PROFILE_PRIVATE_LEAK_CLUB',
          'high',
          'profile',
          club.id,
          `Perfil fictício contém clube privado (${club.name}).`
        );
      }
    }
    for (const nt of state.nationalTeams ?? []) {
      if (nt.id.startsWith('nat-') || nt.id.startsWith('nt-real-')) {
        push(
          'PROFILE_PRIVATE_LEAK_NT',
          'high',
          'profile',
          nt.id,
          `Perfil fictício contém seleção real privada (${nt.name}).`
        );
      }
    }
  }

  return buildSummary(errors);
}

function buildSummary(errors: WorldValidationError[]): WorldValidationSummary {
  const counts: Record<ValidationSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const err of errors) {
    counts[err.severity]++;
  }
  return {
    valid: counts.critical === 0 && counts.high === 0,
    checkedAt: new Date().toISOString(),
    counts,
    errors,
  };
}

/**
 * Safe Auto-Repair (Prompt 5):
 * ONLY fills missing unambiguous defaults and clamps bounded cosmetic indices.
 * NEVER fabricates money, alters match scores, or silently deletes conflicting players.
 */
export function repairGameWorldSafe(state: GameState): {
  state: GameState;
  repairedFields: string[];
} {
  const repairedFields: string[] = [];
  let next: GameState = { ...state };

  if (!next.dataProfile) {
    next.dataProfile = 'fictional';
    repairedFields.push('dataProfile -> fictional');
  }
  if (!next.trainingIntensity) {
    next.trainingIntensity = 'media';
    repairedFields.push('trainingIntensity -> media');
  }
  if (!Array.isArray(next.worldMemory)) {
    next.worldMemory = [];
    repairedFields.push('worldMemory -> []');
  }
  if (!Array.isArray(next.finances)) {
    next.finances = [];
    repairedFields.push('finances -> []');
  }
  if (!Array.isArray(next.news)) {
    next.news = [];
    repairedFields.push('news -> []');
  }
  if (!Array.isArray(next.trophies)) {
    next.trophies = [];
    repairedFields.push('trophies -> []');
  }
  if (!Array.isArray(next.freeAgents)) {
    next.freeAgents = [];
    repairedFields.push('freeAgents -> []');
  }

  const nextClubs = next.clubs.map((club) => {
    let changed = false;
    let cohesion = club.cohesion ?? 75;
    if (!isFiniteNumber(cohesion) || cohesion < 0 || cohesion > 100) {
      cohesion = Math.max(0, Math.min(100, isFiniteNumber(cohesion) ? cohesion : 75));
      changed = true;
      repairedFields.push(`${club.id}.cohesion clamped`);
    }
    const nextPlayers = club.players.map((p) => {
      let pChanged = false;
      let stamina = p.stamina;
      let morale = p.morale;
      if (!isFiniteNumber(stamina) || stamina < 0 || stamina > 100) {
        stamina = Math.max(0, Math.min(100, isFiniteNumber(stamina) ? stamina : 75));
        pChanged = true;
      }
      if (!isFiniteNumber(morale) || morale < 0 || morale > 100) {
        morale = Math.max(0, Math.min(100, isFiniteNumber(morale) ? morale : 70));
        pChanged = true;
      }
      if (!pChanged) return p;
      changed = true;
      return { ...p, stamina, morale };
    });
    return changed ? { ...club, cohesion, players: nextPlayers } : club;
  });

  next = { ...next, clubs: nextClubs };

  if (next.dataProfile === 'fictional' && next.coach?.assetOrigin === 'google-drive') {
    next = {
      ...next,
      coach: {
        ...next.coach,
        portraitAssetId: undefined,
        portraitUrl: undefined,
        assetOrigin: 'generated-fallback',
      },
    };
    repairedFields.push('coach.portrait cleared for fictional isolation');
  }

  return { state: next, repairedFields };
}
