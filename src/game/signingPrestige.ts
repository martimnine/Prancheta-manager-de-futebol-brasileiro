import { computeStandings } from './matchEngine';
import type { Club, GameState, Player } from './types';

const SOUTH_AMERICAN_COUNTRIES = new Set([
  'brasil',
  'argentina',
  'uruguai',
  'chile',
  'colombia',
  'paraguai',
  'equador',
  'peru',
  'bolivia',
  'venezuela',
]);

const EUROPEAN_COUNTRIES = new Set([
  'espanha',
  'inglaterra',
  'italia',
  'alemanha',
  'franca',
  'portugal',
  'holanda',
  'belgica',
  'noruega',
  'suecia',
  'dinamarca',
  'polonia',
  'croacia',
  'suica',
  'austria',
  'escocia',
  'irlanda',
  'grecia',
  'turquia',
]);

function normalizeCountryKey(value?: string): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface ClubSigningPrestigeEvaluation {
  allowed: boolean;
  prestigeScore: number;
  requiredPrestige: number;
  wageMultiplier: number;
  reasons: string[];
}

/**
 * Avalia o Prestígio Global (0–100) do clube do usuário para contratar um atleta,
 * combinando reputação base, divisão, títulos na carreira (Nacional, Copa, Continental, Mundial),
 * estrutura (Estádio + CT), receita comercial/sócios e posição atual na liga.
 *
 * Aplica regra realista de mercado Brasil/América do Sul vs Elite Europeia:
 * atletas de elite europeia/mundial (OVR >= 84, idade <= 31) exigem prestígio global
 * elevado (conquistado via títulos continentais/Mundial, estrutura top e forte receita comercial),
 * enquanto veteranos (idade >= 33) e atletas sul-americanos têm exigência reduzida.
 */
export function evaluateClubPrestigeForSigning(
  state: GameState,
  targetPlayer: Player,
  sellerClub?: Club | null
): ClubSigningPrestigeEvaluation {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];

  // 1. Reputação base do clube
  const repComponent = Math.round(userClub.reputation * 0.62);

  // 2. Divisão / Tier (Série A / B / C / D)
  const clubLeague = state.competitions?.find((c) => c.id === userClub.leagueId);
  const leagueIdLower = (userClub.leagueId ?? '').toLowerCase();
  const tier =
    clubLeague?.tier ??
    (leagueIdLower.includes('serie-d')
      ? 4
      : leagueIdLower.includes('serie-c')
        ? 3
        : leagueIdLower.includes('serie-b')
          ? 2
          : 1);
  const tierDelta = tier === 1 ? 4 : tier === 2 ? -12 : tier === 3 ? -22 : -30;

  // 3. Títulos conquistados na carreira (Nacional, Copa, Continental/Libertadores, Mundial de Clubes)
  const careerTrophies = (state.trophies ?? []).filter(
    (t) =>
      normalizeCountryKey(t.clubName) === normalizeCountryKey(userClub.name) ||
      normalizeCountryKey(t.clubName) === normalizeCountryKey(userClub.shortName)
  );
  const historicalWins = (state.historicalRecords ?? []).filter(
    (r) =>
      r.winnerClubId === userClub.id &&
      r.season >= state.seasonYear - 25 &&
      !careerTrophies.some(
        (t) =>
          t.year === r.season &&
          normalizeCountryKey(t.competition) === normalizeCountryKey(r.competitionName)
      )
  );

  let worldTitles = 0;
  let continentalTitles = 0;
  let nationalLeagueTitles = 0;
  let cupTitles = 0;

  const classifyTitle = (labelRaw: string) => {
    const label = normalizeCountryKey(labelRaw);
    if (label.includes('mundial') || label.includes('world cup') || label.includes('intercontinental')) {
      worldTitles += 1;
    } else if (
      label.includes('libertadores') ||
      label.includes('champions') ||
      label.includes('continental') ||
      label.includes('sul-americana') ||
      label.includes('sulamericana')
    ) {
      continentalTitles += 1;
    } else if (label.includes('copa')) {
      cupTitles += 1;
    } else {
      nationalLeagueTitles += 1;
    }
  };

  for (const t of careerTrophies) classifyTitle(`${t.title} ${t.competition}`);
  for (const h of historicalWins) classifyTitle(h.competitionName);

  const recordedHistoryTitles = state.clubHistory?.[userClub.id]?.titles ?? 0;
  const classifiedCount = worldTitles + continentalTitles + nationalLeagueTitles + cupTitles;
  const extraHistoryTitles = Math.max(0, recordedHistoryTitles - classifiedCount);

  const titleBonus = Math.min(
    26,
    Math.min(24, worldTitles * 12) +
      Math.min(16, continentalTitles * 7) +
      Math.min(12, nationalLeagueTitles * 4) +
      Math.min(9, cupTitles * 3) +
      Math.min(9, extraHistoryTitles * 3)
  );

  // 4. Estrutura (Estádio + CT)
  const stadiumLevel = userClub.facilities?.stadiumLevel ?? 2;
  const ctLevel = userClub.facilities?.ctLevel ?? 2;
  const facilitiesScore = Math.round(((stadiumLevel + ctLevel) / 10) * 12);

  // 5. Receita comercial / vendas de camisas / sócios
  const sponsorMonthly = userClub.sponsor?.monthlyIncome ?? 0;
  const socioCount = userClub.socioCount ?? 0;
  const recentCommercial = state.finances
    .filter(
      (f) =>
        f.amount > 0 &&
        (f.category === 'patrocinio' ||
          f.category === 'bilheteria' ||
          /camisa|comercial|merchandising|patroc/i.test(f.label))
    )
    .slice(0, 12)
    .reduce((sum, f) => sum + f.amount, 0);
  const commercialRaw =
    Math.min(4, sponsorMonthly / 900_000) +
    Math.min(4, socioCount / 30_000 + userClub.fanBase / 50) +
    Math.min(2, recentCommercial / 4_000_000);
  const commercialScore = Math.round(Math.max(0, Math.min(10, commercialRaw)));

  // 6. Posição atual na tabela
  const standings = computeStandings(state.clubs, state.fixtures, userClub.leagueId, state.competitions);
  const userRowIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const userRow = userRowIdx >= 0 ? standings[userRowIdx] : null;
  let positionDelta = 0;
  if (userRow && userRow.played > 0) {
    const rank = userRowIdx + 1;
    if (rank === 1) positionDelta = 4;
    else if (rank <= 4) positionDelta = 2;
    else if (standings.length >= 8 && rank >= standings.length - 3) positionDelta = -4;
  }

  const prestigeScore = Math.max(
    0,
    Math.min(100, repComponent + tierDelta + titleBonus + facilitiesScore + commercialScore + positionDelta)
  );

  // Avalia contexto geográfico e nível do atleta-alvo
  const userCountryKey = normalizeCountryKey(userClub.country);
  const isUserSouthAmerican =
    userClub.continent === 'América do Sul' ||
    (userClub.continent !== 'Europa' && SOUTH_AMERICAN_COUNTRIES.has(userCountryKey));

  const sellerCountryKey = normalizeCountryKey(sellerClub?.country);
  const isSellerEuropean =
    sellerClub?.continent === 'Europa' || EUROPEAN_COUNTRIES.has(sellerCountryKey);
  const isFreeAgent = !sellerClub;

  const playerNatKey = normalizeCountryKey(targetPlayer.nationality);
  const isSouthAmericanPlayer = SOUTH_AMERICAN_COUNTRIES.has(playerNatKey);

  // Regra de mercado: Brasil/América do Sul tentando contratar estrela de elite europeia/mundial
  const isEliteTarget =
    (isSellerEuropean && targetPlayer.overall >= 84) ||
    (isFreeAgent && targetPlayer.overall >= 85) ||
    (!isSouthAmericanPlayer && targetPlayer.overall >= 85);

  if (!isUserSouthAmerican || !isEliteTarget) {
    const baselineRequired = Math.max(20, Math.min(78, targetPlayer.overall - 12));
    return {
      allowed: true,
      prestigeScore,
      requiredPrestige: baselineRequired,
      wageMultiplier: 1.0,
      reasons: [
        `Prestígio global (${prestigeScore}/100) compatível com a negociação por ${targetPlayer.name}.`,
      ],
    };
  }

  // Exigência base por faixa de OVR para estrelas de elite europeia/mundial
  let requiredPrestige =
    targetPlayer.overall >= 90 ? 94 : targetPlayer.overall >= 87 ? 88 : 82;

  // Ajuste realista: veteranos (33+) e atletas sul-americanos têm exigência reduzida
  if (targetPlayer.age >= 33) {
    requiredPrestige -= 18;
  } else if (targetPlayer.age === 32) {
    requiredPrestige -= 6;
  }

  if (isSouthAmericanPlayer) {
    requiredPrestige -= 7;
  }

  requiredPrestige = Math.max(55, Math.min(98, requiredPrestige));

  const allowed = prestigeScore >= requiredPrestige;
  const deficit = Math.max(0, requiredPrestige - prestigeScore);
  const wageMultiplier = allowed
    ? Math.round((1.06 + Math.max(0, (targetPlayer.overall - 83) * 0.025)) * 100) / 100
    : Math.round((1.28 + Math.min(0.32, deficit * 0.015)) * 100) / 100;

  if (!allowed) {
    const reasons: string[] = [
      `Prestígio global insuficiente (${prestigeScore}/${requiredPrestige}): atletas de elite europeia exigem títulos continentais/Mundial, estrutura top e forte receita comercial.`,
    ];
    if (continentalTitles === 0 && worldTitles === 0) {
      reasons.push(
        `Falta peso internacional recente: conquiste títulos continentais (Libertadores) ou o Mundial de Clubes para atrair ${targetPlayer.name} (OVR ${targetPlayer.overall}).`
      );
    }
    if (stadiumLevel < 4 || ctLevel < 4) {
      reasons.push(
        `Estrutura abaixo do padrão europeu (Estádio Nv.${stadiumLevel}, CT Nv.${ctLevel}): eleve o Estádio e o CT para ampliar o prestígio do clube.`
      );
    }
    if (commercialScore < 7) {
      reasons.push(
        `Receita comercial e base de sócios ainda limitadas (${commercialScore}/10): fortaleça patrocínios e vendas de camisas.`
      );
    }
    return {
      allowed: false,
      prestigeScore,
      requiredPrestige,
      wageMultiplier,
      reasons,
    };
  }

  return {
    allowed: true,
    prestigeScore,
    requiredPrestige,
    wageMultiplier,
    reasons: [
      `Prestígio global aprovado (${prestigeScore}/${requiredPrestige}): ${userClub.shortName} tem estatura internacional para atrair ${targetPlayer.name}.`,
    ],
  };
}
