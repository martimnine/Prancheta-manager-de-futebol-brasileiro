import {
  NEUTRAL_CROWD_BASE,
  SERIE_A_STADIUMS,
  getClubStadiumById,
  type ClubStadiumProfile,
} from './clubs';
import type { MaquetteStageId } from './maquetteStages';

export interface ResolveClubStadiumProfileParams {
  clubId: string;
  clubName: string;
  clubShortName: string;
  stadiumName: string;
  stadiumCapacity: number;
  clubPrimary: string;
  clubSecondary: string;
}

function normalizeText(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeSlug(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'clube';
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function parseHexColor(hex: string, fallback: string): [number, number, number] {
  const clean = (hex || '').trim().replace(/^#/, '');
  const valid =
    /^[0-9a-fA-F]{6}$/.test(clean)
      ? clean
      : /^[0-9a-fA-F]{3}$/.test(clean)
        ? clean
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : fallback.replace(/^#/, '');
  const num = parseInt(valid, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHexString(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function toHexInt(r: number, g: number, b: number): number {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (clamp(r) << 16) | (clamp(g) << 8) | clamp(b);
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function luminance(rgb: [number, number, number]): number {
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
}

interface SerieAMatchRule {
  profileId: string;
  clubIds: readonly string[];
  nameTokens: readonly string[];
  stadiumTokens: readonly string[];
  shortCodes: readonly string[];
}

const SERIE_A_MATCH_RULES: readonly SerieAMatchRule[] = [
  {
    profileId: 'fluminense-maracana',
    clubIds: ['fluminense', 'fluminense-maracana', 'bra_flu', 'clb-laranjeiras'],
    nameTokens: ['fluminense', 'laranjeiras', 'tricolor das laranjeiras'],
    stadiumTokens: ['laranjeiras', 'estadio guanabara'],
    shortCodes: ['flu'],
  },
  {
    profileId: 'flamengo-maracana',
    clubIds: ['flamengo', 'flamengo-maracana', 'bra_fla', 'clb-rubro'],
    nameTokens: ['flamengo', 'rubro-negro carioca', 'rubro negro carioca'],
    stadiumTokens: ['maracana'],
    shortCodes: ['fla', 'rnc'],
  },
  {
    profileId: 'palmeiras-allianz-parque',
    clubIds: ['palmeiras', 'palmeiras-allianz-parque', 'bra_pal', 'clb-alviverde'],
    nameTokens: ['palmeiras', 'alviverde paulista', 'palestra italia'],
    stadiumTokens: ['allianz parque', 'parque palestra', 'palestra'],
    shortCodes: ['pal', 'avp'],
  },
  {
    profileId: 'corinthians-neo-quimica',
    clubIds: ['corinthians', 'corinthians-neo-quimica', 'bra_cor', 'clb-paulistano'],
    nameTokens: ['corinthians', 'atletico paulistano', 'timao'],
    stadiumTokens: ['neo quimica', 'itaquera', 'arena leste', 'arena corinthians'],
    shortCodes: ['cor', 'atp'],
  },
  {
    profileId: 'sao-paulo-morumbis',
    clubIds: ['sao-paulo', 'sao_paulo', 'sao-paulo-morumbis', 'bra_sao', 'clb-soberano'],
    nameTokens: ['sao paulo', 'tricolor do morumbi', 'soberano'],
    stadiumTokens: ['morumbis', 'morumbi'],
    shortCodes: ['sao', 'spfc', 'trm'],
  },
  {
    profileId: 'santos-vila-belmiro',
    clubIds: ['santos', 'santos-vila-belmiro', 'bra_san', 'clb-litoral'],
    nameTokens: ['santos', 'peixe do litoral'],
    stadiumTokens: ['vila belmiro', 'urbano caldeira', 'vila oceanica'],
    shortCodes: ['san', 'pxl'],
  },
  {
    profileId: 'botafogo-nilton-santos',
    clubIds: ['botafogo', 'botafogo-nilton-santos', 'bra_bot', 'clb-estrela'],
    nameTokens: ['botafogo', 'estrela solitaria'],
    stadiumTokens: ['nilton santos', 'engenhao', 'engenho olimpico'],
    shortCodes: ['bot', 'est'],
  },
  {
    profileId: 'vasco-sao-januario',
    clubIds: ['vasco', 'vasco-da-gama', 'vasco-sao-januario', 'bra_vas', 'clb-colina'],
    nameTokens: ['vasco', 'gigante da colina'],
    stadiumTokens: ['sao januario'],
    shortCodes: ['vas', 'gig'],
  },
  {
    profileId: 'cruzeiro-mineirao',
    clubIds: ['cruzeiro', 'cruzeiro-mineirao', 'bra_cru', 'clb-celeste'],
    nameTokens: ['cruzeiro', 'celeste mineiro'],
    stadiumTokens: ['mineirao', 'magalhaes pinto', 'estadio pampulha'],
    shortCodes: ['cru', 'cel'],
  },
  {
    profileId: 'atletico-mg-arena-mrv',
    clubIds: ['atletico-mg', 'atletico_mg', 'atletico-mg-arena-mrv', 'bra_cam', 'clb-galo-ouro'],
    nameTokens: ['atletico-mg', 'atletico mg', 'atletico mineiro', 'alvinegro das gerais'],
    stadiumTokens: ['arena mrv', 'arena horto novo'],
    shortCodes: ['cam', 'amg'],
  },
  {
    profileId: 'gremio-arena',
    clubIds: ['gremio', 'gremio-arena', 'bra_gre', 'clb-tricolor-sul'],
    nameTokens: ['gremio', 'tricolor do sul'],
    stadiumTokens: ['arena do gremio', 'arena guaiba'],
    shortCodes: ['gre', 'trs'],
  },
  {
    profileId: 'internacional-beira-rio',
    clubIds: ['internacional', 'internacional-beira-rio', 'bra_int', 'clb-colorado'],
    nameTokens: ['internacional', 'colorado gaucho'],
    stadiumTokens: ['beira-rio', 'beira rio', 'beira-lago'],
    shortCodes: ['int', 'col'],
  },
  {
    profileId: 'athletico-pr-ligga-arena',
    clubIds: ['athletico-pr', 'athletico_pr', 'athletico-pr-ligga-arena', 'bra_cap', 'clb-furacao'],
    nameTokens: ['athletico', 'furacao paranaense'],
    stadiumTokens: ['ligga arena', 'arena da baixada', 'baixada pinheiros', 'mario celso petraglia'],
    shortCodes: ['cap', 'fur'],
  },
  {
    profileId: 'coritiba-couto-pereira',
    clubIds: ['coritiba', 'coritiba-couto-pereira', 'bra_cfc', 'clb-b-coxa'],
    nameTokens: ['coritiba', 'alviverde paranaense'],
    stadiumTokens: ['couto pereira', 'couto pinheiros'],
    shortCodes: ['cfc', 'apa'],
  },
  {
    profileId: 'bahia-fonte-nova',
    clubIds: ['bahia', 'bahia-fonte-nova', 'bra_bah', 'clb-esquadrao'],
    nameTokens: ['bahia', 'esquadrao baiano'],
    stadiumTokens: ['fonte nova'],
    shortCodes: ['bah', 'esq'],
  },
  {
    profileId: 'vitoria-barradao',
    clubIds: ['vitoria', 'vitoria-barradao', 'bra_vit', 'clb-vitoria-ba'],
    nameTokens: ['ec vitoria', 'esporte clube vitoria', 'vitoria', 'leao da barra'],
    stadiumTokens: ['barradao', 'manoel barradas'],
    shortCodes: ['vit', 'lba'],
  },
  {
    profileId: 'remo-mangueirao',
    clubIds: ['remo', 'remo-mangueirao', 'bra_rem', 'clb-remo'],
    nameTokens: ['clube do remo', 'remo'],
    stadiumTokens: ['mangueirao', 'jornalista edgar proenca'],
    shortCodes: ['rem'],
  },
  {
    profileId: 'chapecoense-arena-conda',
    clubIds: ['chapecoense', 'chapecoense-arena-conda', 'bra_cha', 'clb-chape'],
    nameTokens: ['chapecoense', 'chape'],
    stadiumTokens: ['arena conda'],
    shortCodes: ['cha'],
  },
  {
    profileId: 'mirassol-maiao',
    clubIds: ['mirassol', 'mirassol-maiao', 'bra_mir', 'clb-mirassol'],
    nameTokens: ['mirassol'],
    stadiumTokens: ['campos maia', 'maiao', 'jose maria de campos maia'],
    shortCodes: ['mir'],
  },
  {
    profileId: 'bragantino-cicero-souza-marques',
    clubIds: [
      'bragantino',
      'rb-bragantino',
      'bragantino-cicero-souza-marques',
      'bra_rbb',
      'clb-braganca',
    ],
    nameTokens: ['bragantino', 'braganca paulista'],
    stadiumTokens: ['cicero de souza', 'nabi abi chedid', 'arena nabi'],
    shortCodes: ['rbb', 'bra'],
  },
  {
    profileId: 'fortaleza-castelao',
    clubIds: ['fortaleza', 'fortaleza-castelao', 'bra_for', 'clb-leao'],
    nameTokens: ['fortaleza', 'leao do nordeste'],
    stadiumTokens: ['arena castelao', 'castelao', 'castelo do sol'],
    shortCodes: ['for', 'leo'],
  },
];

function matchExactSerieAProfile(
  params: ResolveClubStadiumProfileParams,
): ClubStadiumProfile | null {
  const normId = normalizeText(params.clubId);
  const normName = normalizeText(params.clubName);
  const normShort = normalizeText(params.clubShortName);
  const normStadium = normalizeText(params.stadiumName);

  // 1. Exact clubId match (highest priority — disambiguates fictional IDs like clb-laranjeiras)
  for (const rule of SERIE_A_MATCH_RULES) {
    if (rule.clubIds.includes(normId)) {
      return getClubStadiumById(rule.profileId);
    }
  }

  // 2. Club name match
  for (const rule of SERIE_A_MATCH_RULES) {
    if (
      rule.nameTokens.some((tok) => {
        if (tok === 'remo' || tok === 'vitoria') {
          return normName === tok || normName.startsWith(`${tok} `) || normName.endsWith(` ${tok}`);
        }
        return normName.includes(tok);
      })
    ) {
      return getClubStadiumById(rule.profileId);
    }
  }

  // 3. Stadium name match (excluding shared Maracanã if club isn't Carioca)
  for (const rule of SERIE_A_MATCH_RULES) {
    if (rule.stadiumTokens.some((tok) => normStadium.includes(tok))) {
      if (rule.profileId === 'flamengo-maracana' && normName.includes('fluminense')) {
        return getClubStadiumById('fluminense-maracana');
      }
      return getClubStadiumById(rule.profileId);
    }
  }

  // 4. Short code match
  for (const rule of SERIE_A_MATCH_RULES) {
    if (rule.shortCodes.includes(normShort)) {
      return getClubStadiumById(rule.profileId);
    }
  }

  return null;
}

function selectArchetypeBaseProfile(
  params: ResolveClubStadiumProfileParams,
): ClubStadiumProfile {
  const hay = normalizeText(`${params.clubId} ${params.clubName} ${params.stadiumName}`);
  const cap = Math.max(0, Number(params.stadiumCapacity) || 20000);
  const seed = hashString(`${params.clubId}:${params.stadiumName}:${params.clubName}`);

  if (hay.includes('olimpic') || hay.includes('wembley') || hay.includes('atletismo')) {
    return getClubStadiumById(cap >= 50000 ? 'remo-mangueirao' : 'botafogo-nilton-santos');
  }

  if (hay.includes('bombonera') || hay.includes('anfield') || hay.includes('caldeirao') || hay.includes('ilha do retiro') || hay.includes('aflitos')) {
    if (cap >= 40000) return getClubStadiumById('athletico-pr-ligga-arena');
    if (cap >= 22000) return getClubStadiumById('vasco-sao-januario');
    return getClubStadiumById('santos-vila-belmiro');
  }

  if (hay.includes('arena') || hay.includes('park') || hay.includes('emirates') || hay.includes('etihad')) {
    if (cap >= 50000) return getClubStadiumById('gremio-arena');
    if (cap >= 34000) return getClubStadiumById('palmeiras-allianz-parque');
    return getClubStadiumById('bragantino-cicero-souza-marques');
  }

  if (cap >= 60000) {
    const pool = ['flamengo-maracana', 'cruzeiro-mineirao', 'sao-paulo-morumbis'];
    return getClubStadiumById(pool[seed % pool.length]);
  }
  if (cap >= 45000) {
    const pool = ['gremio-arena', 'internacional-beira-rio', 'bahia-fonte-nova', 'fortaleza-castelao'];
    return getClubStadiumById(pool[seed % pool.length]);
  }
  if (cap >= 34000) {
    const pool = ['palmeiras-allianz-parque', 'coritiba-couto-pereira', 'athletico-pr-ligga-arena', 'atletico-mg-arena-mrv'];
    return getClubStadiumById(pool[seed % pool.length]);
  }
  if (cap >= 22000) {
    const pool = ['vitoria-barradao', 'vasco-sao-januario', 'chapecoense-arena-conda'];
    return getClubStadiumById(pool[seed % pool.length]);
  }
  const smallPool = ['santos-vila-belmiro', 'mirassol-maiao', 'bragantino-cicero-souza-marques'];
  return getClubStadiumById(smallPool[seed % smallPool.length]);
}

function buildClubCrowdPalette(
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number],
): readonly number[] {
  const darkBase: [number, number, number] = [20, 24, 31];
  const mutedPrimaryA = mixRgb(primaryRgb, darkBase, 0.28);
  const mutedPrimaryB = mixRgb(primaryRgb, darkBase, 0.48);
  const mutedPrimaryC = mixRgb(primaryRgb, [210, 214, 220], 0.15);
  const mutedSecondaryA = mixRgb(secondaryRgb, darkBase, 0.34);
  const mutedSecondaryB = mixRgb(secondaryRgb, darkBase, 0.52);

  return [
    toHexInt(...mutedPrimaryA),
    toHexInt(...mutedPrimaryB),
    toHexInt(...mutedSecondaryA),
    toHexInt(...mutedPrimaryC),
    toHexInt(...mutedSecondaryB),
    ...NEUTRAL_CROWD_BASE,
  ];
}

/**
 * Resolves any club in Prancheta (real Série A, fictional Série A, Série B/C/D,
 * South America, Europe, or custom clubs) to a rich 3D ClubStadiumProfile.
 */
export function resolveClubStadiumProfile(
  params: ResolveClubStadiumProfileParams,
): ClubStadiumProfile {
  const exactSerieA = matchExactSerieAProfile(params);
  if (exactSerieA) {
    return exactSerieA;
  }

  const base = selectArchetypeBaseProfile(params);
  const primaryRgb = parseHexColor(params.clubPrimary, base.primaryHex);
  const secondaryRgb = parseHexColor(params.clubSecondary, base.secondaryHex);

  const primaryHex = toHexString(...primaryRgb);
  const secondaryHex = toHexString(...secondaryRgb);

  // Darkened rich glow for perimeter LED fascia and bright accent trim
  const darkAnchor: [number, number, number] = [18, 22, 28];
  const brightAnchor: [number, number, number] = [235, 240, 246];
  const glowRgb = mixRgb(primaryRgb, darkAnchor, 0.52);
  const accentSource = luminance(primaryRgb) < 0.16 ? secondaryRgb : primaryRgb;
  const accentRgb = mixRgb(accentSource, brightAnchor, 0.22);
  const tierBandRgb = mixRgb(primaryRgb, darkAnchor, 0.44);

  const customId = `custom-${normalizeSlug(params.clubId || params.clubName)}-${base.id}`;

  return {
    ...base,
    id: customId,
    club: params.clubName || base.club,
    code: (params.clubShortName || base.code).slice(0, 4).toUpperCase(),
    stadium: params.stadiumName || base.stadium,
    capacity: Math.max(1000, Math.round(params.stadiumCapacity || base.capacity)),
    primaryHex,
    secondaryHex,
    stands: {
      ...base.stands,
      tierBandHex: toHexString(...tierBandRgb),
    },
    boards: {
      glowHex: toHexString(...glowRgb),
      accentHex: toHexString(...accentRgb),
    },
    crowdPalette: buildClubCrowdPalette(primaryRgb, secondaryRgb),
  };
}

/**
 * Maps Prancheta's 1..5 stadium level (plus Naming Rights status) to the
 * 5-stage architectural maquette evolution system.
 */
export function mapStadiumLevelToMaquetteStage(
  level: number,
  hasNamingRights?: boolean,
): MaquetteStageId {
  if (hasNamingRights) return 'naming-rights';
  if (level <= 2) return 'level-1-2';
  if (level === 3) return 'level-3';
  if (level === 4) return 'level-4';
  return 'level-5';
}

export { SERIE_A_STADIUMS };
