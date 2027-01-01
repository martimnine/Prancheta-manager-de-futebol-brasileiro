import { resolvePlayer3DAppearance, type Player3DAppearance } from './playerAppearance';
import { calculateOverall } from './playerOverall';
import type { Club, GameState, Player, PlayerAttributes, PlayerPosition } from './types';

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function buildShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? 'Atleta';
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

export function buildBalancedAttributesForPosition(
  position: PlayerPosition,
  overall: number
): PlayerAttributes {
  const ovr = clampInt(overall, 45, 96);
  const bump = (delta: number) => clampInt(ovr + delta, 35, 99);

  if (position === 'GK') {
    return {
      pac: bump(-14),
      sho: bump(-20),
      pas: bump(-8),
      dri: bump(-14),
      def: bump(-10),
      phy: bump(+2),
      vis: bump(-6),
      dec: bump(+2),
      ldr: bump(0),
      gk: bump(+4),
    };
  }
  if (position === 'CB') {
    return {
      pac: bump(-4),
      sho: bump(-16),
      pas: bump(-5),
      dri: bump(-9),
      def: bump(+5),
      phy: bump(+4),
      vis: bump(-4),
      dec: bump(+3),
      ldr: bump(+2),
      gk: 18,
    };
  }
  if (position === 'LB' || position === 'RB') {
    return {
      pac: bump(+4),
      sho: bump(-10),
      pas: bump(0),
      dri: bump(+1),
      def: bump(+2),
      phy: bump(0),
      vis: bump(-1),
      dec: bump(0),
      ldr: bump(-3),
      gk: 16,
    };
  }
  if (position === 'DM') {
    return {
      pac: bump(-2),
      sho: bump(-8),
      pas: bump(+2),
      dri: bump(-1),
      def: bump(+4),
      phy: bump(+3),
      vis: bump(+1),
      dec: bump(+3),
      ldr: bump(+2),
      gk: 16,
    };
  }
  if (position === 'CM') {
    return {
      pac: bump(0),
      sho: bump(-2),
      pas: bump(+4),
      dri: bump(+2),
      def: bump(-1),
      phy: bump(0),
      vis: bump(+4),
      dec: bump(+2),
      ldr: bump(0),
      gk: 16,
    };
  }
  if (position === 'AM') {
    return {
      pac: bump(+1),
      sho: bump(+2),
      pas: bump(+5),
      dri: bump(+4),
      def: bump(-14),
      phy: bump(-5),
      vis: bump(+6),
      dec: bump(+3),
      ldr: bump(-1),
      gk: 15,
    };
  }
  if (position === 'LW' || position === 'RW') {
    return {
      pac: bump(+6),
      sho: bump(+2),
      pas: bump(+1),
      dri: bump(+5),
      def: bump(-18),
      phy: bump(-6),
      vis: bump(+1),
      dec: bump(0),
      ldr: bump(-4),
      gk: 15,
    };
  }
  // ST
  return {
    pac: bump(+3),
    sho: bump(+6),
    pas: bump(-5),
    dri: bump(+1),
    def: bump(-22),
    phy: bump(+2),
    vis: bump(-2),
    dec: bump(+3),
    ldr: bump(-1),
    gk: 15,
  };
}

export function estimateEditedMarketValue(overall: number, age: number, potential: number): number {
  const base = Math.pow(Math.max(1, overall - 52), 2.15) * 22_000;
  const ageFactor = age <= 22 ? 1.3 : age <= 27 ? 1.1 : age <= 31 ? 0.85 : 0.55;
  const potFactor = 1 + Math.max(0, potential - overall) * 0.03;
  return Math.max(200_000, Math.round((base * ageFactor * potFactor) / 50_000) * 50_000);
}

export function applyClubEdit(
  state: GameState,
  clubId: string,
  patch: {
    name?: string;
    shortName?: string;
    stadium?: string;
    primaryColor?: string;
    secondaryColor?: string;
  }
): { state: GameState; error?: string } {
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { state, error: 'Clube não encontrado.' };

  const cleanName = patch.name !== undefined ? patch.name.trim() : club.name;
  const cleanShort =
    patch.shortName !== undefined
      ? patch.shortName
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 3)
      : club.shortName;
  const cleanStadium = patch.stadium !== undefined ? patch.stadium.trim() : club.stadium;

  if (cleanName.length < 3) {
    return { state, error: 'O nome do clube precisa ter ao menos 3 caracteres.' };
  }
  if (patch.shortName !== undefined && cleanShort.length < 2) {
    return { state, error: 'A sigla do clube precisa ter 2 ou 3 letras.' };
  }

  const colorsChanged =
    (patch.primaryColor !== undefined && patch.primaryColor !== club.colors.primary) ||
    (patch.secondaryColor !== undefined && patch.secondaryColor !== club.colors.secondary);

  const nextClubs = state.clubs.map((c) => {
    if (c.id !== clubId) return c;
    return {
      ...c,
      name: cleanName,
      shortName: cleanShort,
      stadium: cleanStadium.length >= 3 ? cleanStadium : c.stadium,
      colors: colorsChanged
        ? {
            ...c.colors,
            primary: patch.primaryColor || c.colors.primary,
            secondary: patch.secondaryColor || c.colors.secondary,
          }
        : c.colors,
    };
  });

  return { state: { ...state, clubs: nextClubs } };
}

function freezePlayerAppearanceBeforeRename(player: Player): Partial<Player3DAppearance> {
  const resolved = resolvePlayer3DAppearance(player);
  const frozen: Partial<Player3DAppearance> = {
    skinTone: resolved.skinTone,
    faceShape: resolved.faceShape,
    hairStyle: resolved.hairStyle,
    hairColor: resolved.hairColor,
    beardStyle: resolved.beardStyle,
    eyeColor: resolved.eyeColor,
    faceWidth: resolved.faceWidth,
    headHeight: resolved.headHeight,
    shoulderWidth: resolved.shoulderWidth,
    tattooStyle: resolved.tattooStyle,
    heightScale: resolved.heightScale,
    tattooSeed: resolved.tattooSeed,
  };
  if (player.appearance?.isGoalkeeper !== undefined) {
    frozen.isGoalkeeper = player.appearance.isGoalkeeper;
  }
  if (player.appearance?.isCaptain !== undefined) {
    frozen.isCaptain = player.appearance.isCaptain;
  }
  return frozen;
}

/**
 * Renomeia um atleta preservando 100% do núcleo esportivo e visual:
 * nenhum atributo, overall, potencial, idade, valor de mercado, ID, posição,
 * histórico ou aparência 3D resolvida é recalculado ou perdido.
 */
export function renamePlayerPreservingCore(
  state: GameState,
  clubId: string,
  playerId: string,
  newName: string
): { state: GameState; error?: string } {
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { state, error: 'Clube não encontrado.' };

  const inSenior = club.players.find((p) => p.id === playerId);
  const inYouth = inSenior ? undefined : (club.youthAcademy ?? []).find((p) => p.id === playerId);
  const player = inSenior ?? inYouth;
  if (!player) return { state, error: 'Atleta não encontrado.' };

  const cleanName = newName.trim();
  if (cleanName.length < 2) {
    return { state, error: 'Nome do atleta inválido.' };
  }

  if (cleanName === player.name) {
    return { state };
  }

  const nextPlayer: Player = {
    ...player,
    name: cleanName,
    shortName: buildShortName(cleanName),
    appearance: freezePlayerAppearanceBeforeRename(player),
  };

  const nextClubs = state.clubs.map((c) => {
    if (c.id !== clubId) return c;
    if (inSenior) {
      return {
        ...c,
        players: c.players.map((p) => (p.id === playerId ? nextPlayer : p)),
      };
    }
    return {
      ...c,
      youthAcademy: (c.youthAcademy ?? []).map((p) => (p.id === playerId ? nextPlayer : p)),
    };
  });

  return { state: { ...state, clubs: nextClubs } };
}

export function applyPlayerEdit(
  state: GameState,
  clubId: string,
  playerId: string,
  patch: {
    name?: string;
    position?: PlayerPosition;
    age?: number;
    overall?: number;
    potential?: number;
  }
): { state: GameState; error?: string } {
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { state, error: 'Clube não encontrado.' };
  const player = club.players.find((p) => p.id === playerId);
  if (!player) return { state, error: 'Atleta não encontrado.' };

  const cleanName = patch.name !== undefined ? patch.name.trim() : player.name;
  if (cleanName.length < 2) {
    return { state, error: 'Nome do atleta inválido.' };
  }

  const positionChanged = patch.position !== undefined && patch.position !== player.position;
  const candidateAge = patch.age !== undefined ? clampInt(patch.age, 16, 42) : player.age;
  const ageChanged = patch.age !== undefined && candidateAge !== player.age;
  const candidateOvr = patch.overall !== undefined ? clampInt(patch.overall, 45, 96) : player.overall;
  const overallChanged = patch.overall !== undefined && candidateOvr !== player.overall;
  const candidatePot =
    patch.potential !== undefined
      ? clampInt(Math.max(candidateOvr, patch.potential), candidateOvr, 99)
      : Math.max(candidateOvr, player.potential);
  const potentialChanged = candidatePot !== player.potential;
  const nameChanged = cleanName !== player.name;

  // Se nenhum atributo esportivo/etário mudou, aplica exclusivamente a renomeação segura sem recálculo.
  if (!positionChanged && !ageChanged && !overallChanged && !potentialChanged) {
    return nameChanged
      ? renamePlayerPreservingCore(state, clubId, playerId, cleanName)
      : { state };
  }

  const nextPos = positionChanged ? patch.position! : player.position;
  const nextAge = ageChanged ? candidateAge : player.age;
  const nextPot = potentialChanged ? candidatePot : player.potential;

  // Overall é calculado dos atributos: se o editor pediu um overall-alvo,
  // os atributos são reconstruídos nessa faixa e o overall final é o cálculo.
  const rebuiltAttributes =
    positionChanged || overallChanged
      ? buildBalancedAttributesForPosition(nextPos, overallChanged ? candidateOvr : player.overall)
      : player.attributes;
  const nextOvr = calculateOverall(nextPos, rebuiltAttributes);

  const nextPlayer: Player = {
    ...player,
    name: cleanName,
    shortName: nameChanged ? buildShortName(cleanName) : player.shortName,
    position: nextPos,
    age: nextAge,
    overall: nextOvr,
    potential: nextPot,
    attributes: rebuiltAttributes,
    marketValue:
      overallChanged || ageChanged || potentialChanged
        ? estimateEditedMarketValue(nextOvr, nextAge, nextPot)
        : player.marketValue,
    ...(nameChanged ? { appearance: freezePlayerAppearanceBeforeRename(player) } : {}),
  };

  const nextClubs = state.clubs.map((c) =>
    c.id === clubId
      ? { ...c, players: c.players.map((p) => (p.id === playerId ? nextPlayer : p)) }
      : c
  );

  return { state: { ...state, clubs: nextClubs } };
}

export function createCustomPlayerInClub(
  state: GameState,
  clubId: string,
  input: {
    name: string;
    position: PlayerPosition;
    age: number;
    overall: number;
    potential: number;
    nationality?: string;
  }
): { state: GameState; createdPlayer?: Player; error?: string } {
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { state, error: 'Clube não encontrado.' };
  if (club.players.length >= 35) {
    return { state, error: 'Elenco já atingiu o limite máximo de 35 atletas.' };
  }

  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { state, error: 'Informe um nome válido para o novo atleta.' };
  }

  const age = clampInt(input.age, 16, 40);
  const overall = clampInt(input.overall, 45, 95);
  const potential = clampInt(Math.max(overall, input.potential), overall, 99);
  const existingCustomCount = club.players.filter((p) => p.id.startsWith(`custom-${clubId}-`)).length;
  const id = `custom-${clubId}-${state.seasonYear}-${existingCustomCount + 1}`;
  const usedNumbers = new Set(club.players.map((p) => p.shirtNumber ?? 0));
  let shirtNumber = 25;
  while (usedNumbers.has(shirtNumber) && shirtNumber < 99) shirtNumber += 1;

  const marketValue = estimateEditedMarketValue(overall, age, potential);
  const weeklyWage = Math.max(8_000, Math.round((marketValue * 0.0065) / 1_000) * 1_000);

  const createdPlayer: Player = {
    id,
    name: cleanName,
    shortName: buildShortName(cleanName),
    age,
    nationality: input.nationality?.trim() || 'Brasil',
    position: input.position,
    secondaryPositions: [],
    preferredFoot: 'right',
    overall,
    potential,
    attributes: buildBalancedAttributesForPosition(input.position, overall),
    stamina: 95,
    morale: 85,
    form: 75,
    goals: 0,
    assists: 0,
    appearances: 0,
    averageRating: 6.8,
    yellowCards: 0,
    redCards: 0,
    injuredDays: 0,
    suspensionMatches: 0,
    marketValue,
    weeklyWage,
    contractYears: 3,
    shirtNumber,
    status: 'active',
    transferListed: false,
    squadRole: overall >= 76 ? 'Titular' : age <= 20 ? 'Jovem' : 'Rodízio',
    importance: overall >= 80 ? 'Pilar' : overall >= 74 ? 'Titular' : 'Rodízio',
  };

  const nextClubs = state.clubs.map((c) =>
    c.id === clubId ? { ...c, players: [...c.players, createdPlayer] } : c
  );

  return { state: { ...state, clubs: nextClubs }, createdPlayer };
}
