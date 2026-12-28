import {
  createSeededRng,
  runMatchSimulation,
  selectOpponentLineup,
  computeSimStandings,
  buildRoundRobinSchedule,
  rolloverToNextSeason,
  runDailySimulationCycle,
  computeSimMarketValue,
  estimateFairWeeklyWage,
  type CalibrationReport,
  type OpponentCoachProfile,
  type SimClub,
  type SimPlayer,
  type SimPosition,
} from '../index';

const POSITIONS_22: SimPosition[] = [
  'GK', 'GK',
  'CB', 'CB', 'CB', 'CB',
  'LB', 'LB', 'RB', 'RB',
  'DM', 'DM', 'CM', 'CM', 'CM', 'AM',
  'LW', 'LW', 'RW', 'RW',
  'ST', 'ST',
];

export function buildCalibrationClub(
  idx: number,
  reputation: number,
  profile: OpponentCoachProfile,
  rngSeed: number
): SimClub {
  const rng = createSeededRng(rngSeed);
  const tier = reputation >= 81 ? 'grande' : reputation >= 75 ? 'medio' : 'pequeno';
  const players: SimPlayer[] = POSITIONS_22.map((pos, pIdx) => {
    const isStarterTier = pIdx < 11;
    const age = rng.int(19, 33);
    const overall = Math.max(60, Math.min(89, Math.round(reputation - (isStarterTier ? 2 : 6) + rng.int(-3, 3))));
    const potential = Math.max(overall, Math.min(93, age <= 23 ? overall + rng.int(3, 10) : overall + 1));
    const p: SimPlayer = {
      id: `cal-c${idx}-p${pIdx}`,
      name: `Jogador ${idx}-${pIdx}`,
      shortName: `J. ${idx}-${pIdx}`,
      age,
      position: pos,
      secondaryPositions: [],
      overall,
      potential,
      stamina: 90,
      morale: 76,
      form: 75,
      goals: 0,
      assists: 0,
      appearances: 0,
      averageRating: 6.7,
      yellowCards: 0,
      redCards: 0,
      injuredDays: 0,
      suspensionMatches: 0,
      contractYears: rng.int(1, 4),
      weeklyWage: estimateFairWeeklyWage(overall, age),
      marketValue: 500_000,
      squadRole: isStarterTier ? 'Titular' : 'Rodízio',
      importance: pIdx === 2 ? 'Pilar' : isStarterTier ? 'Titular' : 'Rodízio',
      status: 'active',
      transferListed: false,
      attributes: {
        pac: pos === 'LW' || pos === 'RW' ? overall + 4 : overall,
        sho: pos === 'ST' ? overall + 5 : overall - 5,
        pas: overall + (pos === 'CM' || pos === 'AM' ? 4 : -2),
        dri: overall,
        def: pos === 'CB' || pos === 'DM' ? overall + 5 : overall - 10,
        phy: overall,
        vis: overall,
        dec: overall,
        ldr: overall - 4,
        gk: pos === 'GK' ? overall + 2 : 24,
      },
    };
    p.marketValue = computeSimMarketValue(p);
    return p;
  });

  const youthAcademy: SimPlayer[] = [1, 2, 3, 4, 5].map((y) => {
    const pos = POSITIONS_22[y * 3];
    const overall = Math.max(58, reputation - 13);
    const potential = Math.min(90, overall + 12);
    const yp: SimPlayer = {
      id: `cal-c${idx}-y${y}`,
      name: `Base ${idx}-${y}`,
      shortName: `B. ${idx}-${y}`,
      age: rng.int(16, 18),
      position: pos,
      secondaryPositions: [],
      overall,
      potential,
      stamina: 92,
      morale: 82,
      form: 75,
      goals: 0,
      assists: 0,
      appearances: 0,
      averageRating: 6.6,
      yellowCards: 0,
      redCards: 0,
      injuredDays: 0,
      suspensionMatches: 0,
      contractYears: 3,
      weeklyWage: 3200,
      marketValue: 220_000,
      squadRole: 'Jovem',
      status: 'active',
      transferListed: false,
      isYouthProspect: true,
      attributes: {
        pac: overall + 2,
        sho: overall - 3,
        pas: overall,
        dri: overall,
        def: overall - 4,
        phy: overall - 2,
        vis: overall,
        dec: overall - 2,
        ldr: 52,
        gk: pos === 'GK' ? overall + 1 : 22,
      },
    };
    yp.marketValue = computeSimMarketValue(yp);
    return yp;
  });

  const club: SimClub = {
    id: `cal-c${idx}`,
    name: `Clube Calibração ${idx}`,
    shortName: `C${String(idx).padStart(2, '0')}`,
    tier,
    cohesion: 78,
    budget: tier === 'grande' ? 32_000_000 : tier === 'medio' ? 16_000_000 : 8_000_000,
    weeklyWageBudget: 1_200_000,
    reputation,
    fanBase: reputation,
    stadiumCapacity: tier === 'grande' ? 48_000 : tier === 'medio' ? 30_000 : 18_000,
    ticketPrice: 55,
    formation: '4-3-3',
    mentality: 'equilibrada',
    pressing: 'medio',
    tacticalStyle: 'equilibrado',
    defensiveLine: 'media',
    tempo: 'medio',
    width: 'normal',
    coachProfile: profile,
    captainId: players[2].id,
    penaltyTakerId: players[20].id,
    startingIds: [],
    players,
    youthAcademy,
  };

  club.startingIds = selectOpponentLineup(club).value.startingIds;
  return club;
}

export function runCalibrationSuite(options?: {
  matches?: number;
  seasons?: number;
  seed?: number;
}): CalibrationReport {
  const matchCount = options?.matches ?? 10_000;
  const seasonCount = options?.seasons ?? 10;
  const rng = createSeededRng(options?.seed ?? 202607);

  const profiles: OpponentCoachProfile[] = ['ofensivo', 'equilibrado', 'reativo', 'formador'];
  const reps = [83, 82, 81, 80, 79, 78, 77, 77, 76, 76, 75, 75, 74, 74, 73, 73, 72, 72, 71, 70];

  const baseClubs: SimClub[] = reps.map((rep, idx) =>
    buildCalibrationClub(idx + 1, rep, profiles[idx % profiles.length], 5000 + idx * 17)
  );

  // Part 1: 10,000 matches calibration
  let totalGoals = 0;
  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  let upsets = 0;
  let eligibleUpsetMatches = 0;
  let comebacks = 0;
  let routs = 0;
  let totalHomeShots = 0;
  let totalAwayShots = 0;
  let totalHomeXG = 0;
  let totalAwayXG = 0;
  let totalInjuries = 0;
  let totalYellows = 0;
  let totalReds = 0;
  let totalSubs = 0;

  for (let m = 0; m < matchCount; m++) {
    const hIdx = m % baseClubs.length;
    const aOffset = 1 + (Math.floor(m / baseClubs.length) % (baseClubs.length - 1));
    const aIdx = (hIdx + aOffset) % baseClubs.length;
    const home = baseClubs[hIdx];
    const away = baseClubs[aIdx];

    const res = runMatchSimulation(
      {
        id: `cal-m-${m}`,
        round: (m % 38) + 1,
        day: (m % 150) + 1,
        homeClubId: home.id,
        awayClubId: away.id,
        played: false,
        homeGoals: null,
        awayGoals: null,
        events: [],
        stats: null,
      },
      home,
      away,
      { rng: rng.fork(m) }
    );

    const hg = res.fixture.homeGoals ?? 0;
    const ag = res.fixture.awayGoals ?? 0;
    totalGoals += hg + ag;
    totalHomeShots += res.fixture.stats?.homeShots ?? 0;
    totalAwayShots += res.fixture.stats?.awayShots ?? 0;
    totalHomeXG += res.fixture.stats?.homeXG ?? 0;
    totalAwayXG += res.fixture.stats?.awayXG ?? 0;
    totalInjuries += res.injuredPlayerIds.length;
    totalYellows += res.yellowCardPlayerIds.length;
    totalReds += res.redCardPlayerIds.length;
    totalSubs += res.homeSubInIds.length + res.awaySubInIds.length;

    const htHomeGoals = res.fixture.events.filter(
      (e) => (e.type === 'goal' || e.type === 'penalty') && e.clubId === home.id && e.minute <= 45
    ).length;
    const htAwayGoals = res.fixture.events.filter(
      (e) => (e.type === 'goal' || e.type === 'penalty') && e.clubId === away.id && e.minute <= 45
    ).length;
    if ((htHomeGoals < htAwayGoals && hg > ag) || (htAwayGoals < htHomeGoals && ag > hg)) {
      comebacks++;
    }
    if (Math.abs(hg - ag) >= 3) {
      routs++;
    }

    if (hg > ag) homeWins++;
    else if (hg < ag) awayWins++;
    else draws++;

    // Clear upset when club with <= -4 reputation wins
    if (away.reputation - home.reputation >= 4) {
      eligibleUpsetMatches++;
      if (hg > ag) upsets++;
    } else if (home.reputation - away.reputation >= 4) {
      eligibleUpsetMatches++;
      if (ag > hg) upsets++;
    }
  }

  // Part 2: 10 full automated seasons (20 clubs, 38 rounds each)
  let seasonClubs = baseClubs.map((c) => ({
    ...c,
    players: c.players.map((p) => ({ ...p })),
    youthAcademy: c.youthAcademy.map((y) => ({ ...y })),
  }));
  let freeAgents: SimPlayer[] = [];
  let minSquadSizeObserved = 999;
  let maxSquadSizeObserved = 0;
  let injuredOrSuspendedStartersDetected = 0;
  let bigClubTop4Slots = 0;
  let totalTop4Slots = 0;
  let parityStdDevSum = 0;

  const avgOvrOfClubs = (clubs: SimClub[]) => {
    const all = clubs.flatMap((c) => c.players);
    return all.reduce((s, p) => s + p.overall, 0) / Math.max(1, all.length);
  };
  const initialAvgOverall = Number(avgOvrOfClubs(seasonClubs).toFixed(2));

  for (let s = 0; s < seasonCount; s++) {
    let fixtures = buildRoundRobinSchedule(seasonClubs.map((c) => c.id), 4);
    let currentDay = 1;
    const maxDay = fixtures.reduce((m, f) => Math.max(m, f.day), 1);

    for (let day = 1; day <= maxDay; day++) {
      // Simulate fixtures due on this day
      const due = fixtures.filter((f) => !f.played && f.day === day);
      if (due.length > 0) {
        const clubMap = new Map(seasonClubs.map((c) => [c.id, c]));
        fixtures = fixtures.map((fix) => {
          if (fix.played || fix.day !== day) return fix;
          const home = clubMap.get(fix.homeClubId)!;
          const away = clubMap.get(fix.awayClubId)!;

          // Verify never fielding injured or suspended
          const sim = runMatchSimulation(fix, home, away, { rng: rng.fork(`s${s}-${fix.id}`) });
          const hMap = new Map(home.players.map((p) => [p.id, p]));
          const aMap = new Map(away.players.map((p) => [p.id, p]));
          sim.homeStarterIds.forEach((id) => {
            const p = hMap.get(id);
            if (p && (p.injuredDays > 0 || p.suspensionMatches > 0)) {
              injuredOrSuspendedStartersDetected++;
            }
          });
          sim.awayStarterIds.forEach((id) => {
            const p = aMap.get(id);
            if (p && (p.injuredDays > 0 || p.suspensionMatches > 0)) {
              injuredOrSuspendedStartersDetected++;
            }
          });

          // Apply match stats & stamina & bookings
          const applyClubPostMatch = (club: SimClub, isHome: boolean) => {
            const starters = new Set(isHome ? sim.homeStarterIds : sim.awayStarterIds);
            const subIns = new Set(isHome ? sim.homeSubInIds : sim.awaySubInIds);
            const staminaEnd = isHome ? sim.homeStaminaEnd : sim.awayStaminaEnd;
            club.players = club.players.map((p) => {
              const played = starters.has(p.id) || subIns.has(p.id);
              const inj = sim.injuredPlayerIds.find((i) => i.playerId === p.id);
              const yellows = sim.yellowCardPlayerIds.filter((id) => id === p.id).length;
              const red = sim.redCardPlayerIds.includes(p.id);
              const hitYellowSusp = yellows > 0 && (p.yellowCards + yellows) % 3 === 0;
              const nextSusp = red || hitYellowSusp ? 1 : Math.max(0, played ? p.suspensionMatches - 1 : p.suspensionMatches);
              const nextInj = inj ? inj.days : p.injuredDays;
              return {
                ...p,
                appearances: p.appearances + (played ? 1 : 0),
                stamina: Math.round(staminaEnd[p.id] ?? p.stamina),
                yellowCards: p.yellowCards + yellows,
                redCards: p.redCards + (red ? 1 : 0),
                injuredDays: nextInj,
                suspensionMatches: nextSusp,
                status: nextInj > 0 ? 'injured' : nextSusp > 0 ? 'suspended' : 'active',
              };
            });
          };

          applyClubPostMatch(home, true);
          applyClubPostMatch(away, false);
          return sim.fixture;
        });
        seasonClubs = Array.from(clubMap.values());
      }

      // Run daily simulation loop cycle (passing non-existent userClubId so all 20 clubs are AI managed)
      const dayOut = runDailySimulationCycle(
        {
          currentDay,
          userClubId: '__ai_only__',
          trainingFocus: 'tatico',
          clubs: seasonClubs,
          fixtures,
          freeAgents,
          hasPendingPress: false,
          hasPendingScene: false,
          hasUnresolvedUrgentConversation: false,
        },
        rng.fork(`s${s}-d${day}`)
      );
      currentDay = dayOut.value.nextDay;
      seasonClubs = dayOut.value.clubs;
      freeAgents = dayOut.value.freeAgents;
    }

    seasonClubs.forEach((c) => {
      minSquadSizeObserved = Math.min(minSquadSizeObserved, c.players.length);
      maxSquadSizeObserved = Math.max(maxSquadSizeObserved, c.players.length);
    });

    const standings = computeSimStandings(seasonClubs, fixtures);
    const clubTierById = new Map(seasonClubs.map((c) => [c.id, c.tier]));
    const top4 = standings.slice(0, 4);
    totalTop4Slots += top4.length;
    bigClubTop4Slots += top4.filter((r) => clubTierById.get(r.clubId) === 'grande').length;
    const meanPts = standings.reduce((acc, r) => acc + r.points, 0) / Math.max(1, standings.length);
    const variance =
      standings.reduce((acc, r) => acc + (r.points - meanPts) ** 2, 0) / Math.max(1, standings.length);
    parityStdDevSum += Math.sqrt(variance);

    const rolled = rolloverToNextSeason({
      clubs: seasonClubs,
      freeAgents,
      standings,
      nextYear: 2027 + s,
      rng: rng.fork(`roll-${s}`),
    });
    seasonClubs = rolled.clubs;
    freeAgents = rolled.freeAgents;

    seasonClubs.forEach((c) => {
      minSquadSizeObserved = Math.min(minSquadSizeObserved, c.players.length);
      maxSquadSizeObserved = Math.max(maxSquadSizeObserved, c.players.length);
    });
  }

  const bankruptClubsCount = seasonClubs.filter((c) => c.budget < -5_000_000).length;
  const finalAvgOverall = Number(avgOvrOfClubs(seasonClubs).toFixed(2));

  const partialReport: Omit<CalibrationReport, 'anomalies'> = {
    matchesSimulated: matchCount,
    avgGoalsPerMatch: Number((totalGoals / matchCount).toFixed(3)),
    homeWinRate: Number(((homeWins / matchCount) * 100).toFixed(2)),
    drawRate: Number(((draws / matchCount) * 100).toFixed(2)),
    awayWinRate: Number(((awayWins / matchCount) * 100).toFixed(2)),
    upsetRate: Number(((upsets / Math.max(1, eligibleUpsetMatches)) * 100).toFixed(2)),
    comebackRate: Number(((comebacks / matchCount) * 100).toFixed(2)),
    routRate: Number(((routs / matchCount) * 100).toFixed(2)),
    avgHomeShots: Number((totalHomeShots / matchCount).toFixed(2)),
    avgAwayShots: Number((totalAwayShots / matchCount).toFixed(2)),
    avgHomeXG: Number((totalHomeXG / matchCount).toFixed(3)),
    avgAwayXG: Number((totalAwayXG / matchCount).toFixed(3)),
    avgInjuriesPerMatch: Number((totalInjuries / matchCount).toFixed(4)),
    avgYellowsPerMatch: Number((totalYellows / matchCount).toFixed(2)),
    avgRedsPerMatch: Number((totalReds / matchCount).toFixed(3)),
    avgSubsPerMatch: Number((totalSubs / matchCount).toFixed(2)),
    bigClubDominancePct: Number(((bigClubTop4Slots / Math.max(1, totalTop4Slots)) * 100).toFixed(2)),
    leagueParityStdDev: Number((parityStdDevSum / Math.max(1, seasonCount)).toFixed(2)),
    seasonsSimulated: seasonCount,
    bankruptClubsCount,
    minSquadSizeObserved,
    maxSquadSizeObserved,
    initialAvgOverall,
    finalAvgOverall,
    injuredOrSuspendedStartersDetected,
  };

  return {
    ...partialReport,
    anomalies: evaluateCalibrationAnomalies(partialReport),
  };
}

export function evaluateCalibrationAnomalies(report: Omit<CalibrationReport, 'anomalies'>): string[] {
  const anomalies: string[] = [];
  if (report.avgGoalsPerMatch < 2.0 || report.avgGoalsPerMatch > 2.95) {
    anomalies.push(`Média de gols/jogo fora da faixa saudável: ${report.avgGoalsPerMatch}`);
  }
  if (report.homeWinRate < 40 || report.homeWinRate > 56) {
    anomalies.push(`Taxa de vitória mandante fora da faixa: ${report.homeWinRate}%`);
  }
  if (report.drawRate < 17 || report.drawRate > 35) {
    anomalies.push(`Taxa de empate fora da faixa: ${report.drawRate}%`);
  }
  if (report.bankruptClubsCount > 0) {
    anomalies.push(`Clubes falidos detectados: ${report.bankruptClubsCount}`);
  }
  if (report.minSquadSizeObserved < 20 || report.maxSquadSizeObserved > 35) {
    anomalies.push(
      `Elenco fora dos limites operacionais (${report.minSquadSizeObserved}..${report.maxSquadSizeObserved})`
    );
  }
  if (report.injuredOrSuspendedStartersDetected > 0) {
    anomalies.push(`Titulares indisponíveis escalados: ${report.injuredOrSuspendedStartersDetected}`);
  }
  if (Math.abs(report.finalAvgOverall - report.initialAvgOverall) > 4.0) {
    anomalies.push(
      `Inflação/deflação excessiva de OVR (${report.initialAvgOverall} -> ${report.finalAvgOverall})`
    );
  }
  if (report.bigClubDominancePct > 95) {
    anomalies.push(`Concentração excessiva no G4 pelos grandes: ${report.bigClubDominancePct}%`);
  }
  return anomalies;
}

// Run when executed directly from CLI via `npx tsx src/sim/__tests__/calibrate.ts`
const isDirectCli =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('calibrate');

if (isDirectCli) {
  const report = runCalibrationSuite();
  console.log('=== PRANCHETA IA CALIBRATION REPORT ===');
  console.log(JSON.stringify(report, null, 2));
}
