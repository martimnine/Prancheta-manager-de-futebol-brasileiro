import type { PlayerPosition } from '../../game/types';
import type {
  DataPack,
  DataPackValidationIssue,
  DataPackValidationResult,
} from './types';

const VALID_POSITIONS = new Set<PlayerPosition>([
  'GK',
  'CB',
  'LB',
  'RB',
  'DM',
  'CM',
  'AM',
  'LW',
  'RW',
  'ST',
]);

export interface ValidateDataPackOptions {
  allowIncompleteFallback?: boolean;
  minSquadSize?: number;
  maxSquadSize?: number;
  minGoalkeepers?: number;
}

export function validateDataPack(
  input: unknown,
  options: ValidateDataPackOptions = {}
): DataPackValidationResult {
  const errors: DataPackValidationIssue[] = [];
  const warnings: DataPackValidationIssue[] = [];
  const minSquadSize = options.minSquadSize ?? 23;
  const maxSquadSize = options.maxSquadSize ?? 35;
  const minGoalkeepers = options.minGoalkeepers ?? 2;
  const allowFallback = Boolean(options.allowIncompleteFallback);

  if (!input || typeof input !== 'object') {
    errors.push({
      level: 'error',
      code: 'INVALID_JSON',
      message: 'Estrutura do DataPack inválida: esperado objeto JSON.',
    });
    return {
      valid: false,
      errors,
      warnings,
      summary: {
        profile: 'unknown',
        clubCount: 0,
        namedPlayerCount: 0,
        freeAgentCount: 0,
        staffCount: 0,
        competitionCount: 0,
        clubsNeedingFallback: [],
      },
    };
  }

  const pack = input as Partial<DataPack>;
  const profile =
    pack.profile === 'fictional' || pack.profile === 'private-real'
      ? pack.profile
      : 'unknown';

  if (profile === 'unknown') {
    errors.push({
      level: 'error',
      code: 'INVALID_PROFILE',
      message: 'Perfil do DataPack inválido. Use "fictional" ou "private-real".',
    });
  }

  const clubs = Array.isArray(pack.clubs) ? pack.clubs : [];
  const players = Array.isArray(pack.players) ? pack.players : [];
  const staff = Array.isArray(pack.staff) ? pack.staff : [];
  const competitions = Array.isArray(pack.competitions) ? pack.competitions : [];

  if (clubs.length === 0) {
    errors.push({
      level: 'error',
      code: 'NO_CLUBS',
      message: 'O DataPack precisa conter pelo menos 1 clube.',
    });
  }

  if (competitions.length === 0) {
    errors.push({
      level: 'error',
      code: 'NO_COMPETITIONS',
      message: 'O DataPack precisa definir pelo menos 1 competição.',
    });
  }

  const clubIds = new Set<string>();
  for (const club of clubs) {
    if (!club?.id) continue;
    if (clubIds.has(club.id)) {
      errors.push({
        level: 'error',
        code: 'DUPLICATE_CLUB_ID',
        entityId: club.id,
        message: `ID de clube duplicado: "${club.id}".`,
      });
    } else {
      clubIds.add(club.id);
    }
  }

  const compIds = new Set<string>();
  for (const comp of competitions) {
    if (!comp?.id) continue;
    if (compIds.has(comp.id)) {
      errors.push({
        level: 'error',
        code: 'DUPLICATE_COMPETITION_ID',
        entityId: comp.id,
        message: `ID de competição duplicado: "${comp.id}".`,
      });
    } else {
      compIds.add(comp.id);
    }
    if (Array.isArray(comp.clubIds)) {
      for (const cid of comp.clubIds) {
        if (!clubIds.has(cid)) {
          errors.push({
            level: 'error',
            code: 'MISSING_CLUB_REF',
            entityId: cid,
            message: `Competição "${comp.name}" referencia clube inexistente: "${cid}".`,
          });
        }
      }
    }
  }

  const playerIds = new Set<string>();
  const seniorCountByClub = new Map<string, number>();
  const gkCountByClub = new Map<string, number>();
  let freeAgentCount = 0;

  for (const player of players) {
    if (!player) continue;
    if (typeof player.name !== 'string' || player.name.trim() === '') {
      errors.push({
        level: 'error',
        code: 'INVALID_PLAYER_NAME',
        entityId: typeof player.id === 'string' ? player.id : undefined,
        message: `Atleta "${typeof player.id === 'string' ? player.id : 'sem ID'}" precisa ter um nome válido.`,
      });
    }
    if (!player.id) continue;
    if (playerIds.has(player.id)) {
      errors.push({
        level: 'error',
        code: 'DUPLICATE_PLAYER_ID',
        entityId: player.id,
        message: `ID de jogador duplicado: "${player.id}" (${player.name}).`,
      });
    } else {
      playerIds.add(player.id);
    }

    if (!VALID_POSITIONS.has(player.position)) {
      errors.push({
        level: 'error',
        code: 'INVALID_POSITION',
        entityId: player.id,
        message: `Posição inválida "${String(player.position)}" para atleta "${player.name}".`,
      });
    }

    if (player.secondaryPositions) {
      for (const sec of player.secondaryPositions) {
        if (!VALID_POSITIONS.has(sec)) {
          errors.push({
            level: 'error',
            code: 'INVALID_POSITION',
            entityId: player.id,
            message: `Posição secundária inválida "${String(sec)}" para atleta "${player.name}".`,
          });
        }
      }
    }

    if (player.clubId === null) {
      freeAgentCount++;
    } else if (typeof player.clubId !== 'string' || player.clubId.trim() === '') {
      errors.push({
        level: 'error',
        code: 'ORPHAN_PLAYER_NO_CLUB',
        entityId: player.id,
        message: `Atleta "${player.name}" (${player.id}) está sem clube definido (use null explicitamente para agente livre).`,
      });
    } else if (!clubIds.has(player.clubId)) {
      errors.push({
        level: 'error',
        code: 'MISSING_CLUB_REF',
        entityId: player.id,
        message: `Atleta "${player.name}" referencia clube inexistente "${player.clubId}".`,
      });
    } else if (!player.isYouthProspect) {
      seniorCountByClub.set(player.clubId, (seniorCountByClub.get(player.clubId) ?? 0) + 1);
      if (player.position === 'GK') {
        gkCountByClub.set(player.clubId, (gkCountByClub.get(player.clubId) ?? 0) + 1);
      }
    }
  }

  const staffIds = new Set<string>();
  for (const st of staff) {
    if (!st?.id) continue;
    if (staffIds.has(st.id)) {
      errors.push({
        level: 'error',
        code: 'DUPLICATE_STAFF_ID',
        entityId: st.id,
        message: `ID de membro de comissão duplicado: "${st.id}".`,
      });
    } else {
      staffIds.add(st.id);
    }
    if (st.clubId && !clubIds.has(st.clubId)) {
      errors.push({
        level: 'error',
        code: 'MISSING_CLUB_REF',
        entityId: st.id,
        message: `Profissional "${st.name}" referencia clube inexistente "${st.clubId}".`,
      });
    }
  }

  const clubsNeedingFallback: string[] = [];
  for (const club of clubs) {
    const seniorCount = seniorCountByClub.get(club.id) ?? 0;
    const gkCount = gkCountByClub.get(club.id) ?? 0;

    if (gkCount < minGoalkeepers) {
      clubsNeedingFallback.push(club.id);
      const issue: DataPackValidationIssue = {
        level: allowFallback ? 'warning' : 'error',
        code: 'MISSING_GOALKEEPERS',
        entityId: club.id,
        message: `Clube "${club.name}" possui ${gkCount} goleiro(s) (mínimo recomendado: ${minGoalkeepers}).`,
      };
      if (allowFallback) warnings.push(issue);
      else errors.push(issue);
    }

    if (seniorCount < minSquadSize) {
      if (!clubsNeedingFallback.includes(club.id)) {
        clubsNeedingFallback.push(club.id);
      }
      const issue: DataPackValidationIssue = {
        level: allowFallback ? 'warning' : 'error',
        code: 'INCOMPLETE_SQUAD',
        entityId: club.id,
        message: `Elenco de "${club.name}" possui ${seniorCount} profissionais (ideal: ${minSquadSize}–${maxSquadSize}).`,
      };
      if (allowFallback) warnings.push(issue);
      else errors.push(issue);
    } else if (seniorCount > maxSquadSize) {
      warnings.push({
        level: 'warning',
        code: 'OVERSIZED_SQUAD',
        entityId: club.id,
        message: `Clube "${club.name}" excede ${maxSquadSize} profissionais (${seniorCount}).`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      profile,
      clubCount: clubs.length,
      namedPlayerCount: players.length,
      freeAgentCount,
      staffCount: staff.length,
      competitionCount: competitions.length,
      clubsNeedingFallback,
    },
  };
}
