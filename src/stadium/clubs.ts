/**
 * Official 2026 Brasileirão Série A — 20 Clubs & Authentic 3D Stadium Adaptation Profiles.
 * Pure TypeScript data module (zero DOM / Three.js imports) so Antigravity and Node tests
 * can consume every stadium configuration directly.
 */

import type { StandSpec } from './dimensions';
import {
  CLUB_VARIATIONS,
  FALLBACK_VARIATION,
  type ClubExteriorSpec,
  type ClubInteriorSpec,
} from './clubVariations';

export type RoofStyle =
  | 'full_modern'
  | 'full_dome'
  | 'ribbed_modern'
  | 'arch_truss'
  | 'partial_cantilever'
  | 'north_only'
  | 'horseshoe_open'
  | 'open_bowl';

export type TurfType = 'natural' | 'hybrid' | 'synthetic';

export type TrackStyle = 'none' | 'blue_athletics' | 'terracotta_athletics' | 'dark_ring';

export interface ClubStadiumProfile {
  /** Unique slug identifier for routing, exports, and manifests. */
  id: string;
  /** Club display name. */
  club: string;
  /** Short 3-letter club code. */
  code: string;
  /** Official stadium name. */
  stadium: string;
  /** City and state abbreviation. */
  city: string;
  /** Official seating capacity (approx.). */
  capacity: number;
  /** Whether the stadium shares its venue with another club (e.g. Maracanã). */
  sharedVenueGroup?: string;
  /** Primary visual theme hex pair (used subtly for UI accent swatch & LED boards). */
  primaryHex: string;
  secondaryHex: string;
  /** Short Portuguese architectural note shown in selector. */
  architectureNote: string;
  /** Pitch & surround dimensions override. */
  pitch: {
    turfType: TurfType;
    stripeCount: number;
    turfLight: string;
    turfDark: string;
    turfRunoff: string;
    runoffX: number;
    runoffZ: number;
    trackStyle: TrackStyle;
  };
  /** Stand bowl geometry tailored to each venue. */
  stands: {
    north: Omit<StandSpec, 'innerOffset'>;
    end: Omit<StandSpec, 'innerOffset'>;
    south: Omit<StandSpec, 'innerOffset'>;
    standOffset: number;
    frontWallHeight: number;
    concreteHex: string;
    aisleHex: string;
    /** Lower concrete accent band between lower and upper tiers (e.g. Mineirão, MorumBIS). */
    tierBandHex: string;
    /** Spectator occupancy ratio (0..1). */
    crowdDensity: number;
  };
  /** Roof silhouette & structural material signature. */
  roof: {
    style: RoofStyle;
    deckHex: string;
    steelHex: string;
    fasciaHex: string;
    /** Tall steel lattice corner floodlight towers for open/traditional stadiums. */
    showCornerTowers: boolean;
    /** Classic arched/columned monument facade behind one end (São Januário). */
    classicMonumentFacade?: boolean;
  };
  /** Neutral dark perimeter LED fascia tones (strictly zero text/logos). */
  boards: {
    glowHex: string;
    accentHex: string;
  };
  /** Subtle stadium-specific crowd clothing palette (muted dark tones, zero individual faces). */
  crowdPalette: readonly number[];
  /** Atmosphere & lighting tint (preserves dark premium management tone). */
  atmosphere: {
    skyHex: string;
    fogDensity: number;
    keyHex: string;
    keyIntensity: number;
    hemiSkyHex: string;
    hemiIntensity: number;
    exposure: number;
    poolHex: string;
  };
  /** Exterior shell architecture and Brazilian urban surroundings. */
  exterior: ClubExteriorSpec;
  /** Interior variation details (lighting rigs, boards, VIP/press, access, goals, flags). */
  interior: ClubInteriorSpec;
}

/**
 * Shared neutral dark tones blended into every club crowd so spectators never look like neon blobs.
 */
export const NEUTRAL_CROWD_BASE: readonly number[] = [
  0x1d232d,
  0x262c36,
  0x333944,
  0x3f434b,
  0x4e4d4c,
];

type RawClubStadiumProfile = Omit<ClubStadiumProfile, 'exterior' | 'interior'>;

const RAW_SERIE_A_STADIUMS: readonly RawClubStadiumProfile[] = [
  {
    id: 'flamengo-maracana',
    club: 'Flamengo',
    code: 'FLA',
    stadium: 'Maracanã',
    city: 'Rio de Janeiro, RJ',
    capacity: 78838,
    sharedVenueGroup: 'maracana',
    primaryHex: '#b8252a',
    secondaryHex: '#181a1f',
    architectureNote: 'Monumental fechado · cobertura tensionada clara · torcida rubro-negra',
    pitch: {
      turfType: 'hybrid',
      stripeCount: 18,
      turfLight: '#2e5830',
      turfDark: '#244726',
      turfRunoff: '#182e1a',
      runoffX: 6.4,
      runoffZ: 5.6,
      trackStyle: 'dark_ring',
    },
    stands: {
      north: { rows: 24, rowDepth: 0.94, rowRise: 0.54, roofFrontHeight: 21.0, roofBackHeight: 18.6, roofOverhang: -7.0 },
      end: { rows: 25, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 21.8, roofBackHeight: 19.2, roofOverhang: -7.6 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.8,
      frontWallHeight: 1.35,
      concreteHex: '#1a2029',
      aisleHex: '#313946',
      tierBandHex: '#404856',
      crowdDensity: 0.94,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#1e2630',
      steelHex: '#2a3340',
      fasciaHex: '#151b24',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#5c1f24',
      accentHex: '#d4484d',
    },
    crowdPalette: [0x8c2026, 0x6e1a1e, 0x1a1d24, 0x262930, 0x451c20, 0x9e9c9a, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a0f17',
      fogDensity: 0.0038,
      keyHex: '#ffedd2',
      keyIntensity: 1.56,
      hemiSkyHex: '#6382b0',
      hemiIntensity: 0.56,
      exposure: 0.94,
      poolHex: '#e6eeff',
    },
  },
  {
    id: 'fluminense-maracana',
    club: 'Fluminense',
    code: 'FLU',
    stadium: 'Maracanã',
    city: 'Rio de Janeiro, RJ',
    capacity: 78838,
    sharedVenueGroup: 'maracana',
    primaryHex: '#7d1e31',
    secondaryHex: '#1e5b41',
    architectureNote: 'Monumental fechado · configuração tricolor grená, verde e branca',
    pitch: {
      turfType: 'hybrid',
      stripeCount: 18,
      turfLight: '#2c562f',
      turfDark: '#234626',
      turfRunoff: '#172e1a',
      runoffX: 6.4,
      runoffZ: 5.6,
      trackStyle: 'dark_ring',
    },
    stands: {
      north: { rows: 24, rowDepth: 0.94, rowRise: 0.54, roofFrontHeight: 21.0, roofBackHeight: 18.6, roofOverhang: -7.0 },
      end: { rows: 25, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 21.8, roofBackHeight: 19.2, roofOverhang: -7.6 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.8,
      frontWallHeight: 1.35,
      concreteHex: '#1a2029',
      aisleHex: '#313946',
      tierBandHex: '#404856',
      crowdDensity: 0.91,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#1e2630',
      steelHex: '#2a3340',
      fasciaHex: '#151b24',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#4f1e29',
      accentHex: '#2b8a63',
    },
    crowdPalette: [0x6e1e2e, 0x205941, 0x8a8e94, 0x521825, 0x244738, 0xa8a49e, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a0f16',
      fogDensity: 0.0038,
      keyHex: '#ffefd6',
      keyIntensity: 1.54,
      hemiSkyHex: '#5f82a8',
      hemiIntensity: 0.55,
      exposure: 0.94,
      poolHex: '#e2f0ea',
    },
  },
  {
    id: 'palmeiras-allianz-parque',
    club: 'Palmeiras',
    code: 'PAL',
    stadium: 'Allianz Parque',
    city: 'São Paulo, SP',
    capacity: 43713,
    primaryHex: '#1e6b45',
    secondaryHex: '#d5ddd8',
    architectureNote: 'Caldeirão metálico fechado · grama sintética · LED verde-esmeralda',
    pitch: {
      turfType: 'synthetic',
      stripeCount: 18,
      turfLight: '#285937',
      turfDark: '#20492d',
      turfRunoff: '#142c1c',
      runoffX: 5.0,
      runoffZ: 4.4,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 22, rowDepth: 0.88, rowRise: 0.62, roofFrontHeight: 20.6, roofBackHeight: 18.2, roofOverhang: -6.8 },
      end: { rows: 23, rowDepth: 0.88, rowRise: 0.62, roofFrontHeight: 21.4, roofBackHeight: 18.8, roofOverhang: -7.4 },
      south: { rows: 4, rowDepth: 0.84, rowRise: 0.36, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.35,
      frontWallHeight: 1.25,
      concreteHex: '#141a20',
      aisleHex: '#28323a',
      tierBandHex: '#1f4d35',
      crowdDensity: 0.95,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#12181f',
      steelHex: '#313a45',
      fasciaHex: '#10161c',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#184730',
      accentHex: '#38a86f',
    },
    crowdPalette: [0x1c593a, 0x16422c, 0x245e40, 0x8f9993, 0x2c4236, 0x6e7872, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#081016',
      fogDensity: 0.0036,
      keyHex: '#eef5ee',
      keyIntensity: 1.58,
      hemiSkyHex: '#5a7e8f',
      hemiIntensity: 0.56,
      exposure: 0.95,
      poolHex: '#d8f0e2',
    },
  },
  {
    id: 'corinthians-neo-quimica',
    club: 'Corinthians',
    code: 'COR',
    stadium: 'Neo Química Arena',
    city: 'São Paulo, SP',
    capacity: 49205,
    primaryHex: '#d6dbe0',
    secondaryHex: '#161a20',
    architectureNote: 'Cobertura retangular imponente · arquibancadas muito íngremes · LED frio',
    pitch: {
      turfType: 'hybrid',
      stripeCount: 20,
      turfLight: '#2a542f',
      turfDark: '#214426',
      turfRunoff: '#141a18',
      runoffX: 4.8,
      runoffZ: 4.2,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 23, rowDepth: 0.86, rowRise: 0.64, roofFrontHeight: 21.8, roofBackHeight: 19.6, roofOverhang: -6.2 },
      end: { rows: 24, rowDepth: 0.86, rowRise: 0.66, roofFrontHeight: 22.8, roofBackHeight: 20.4, roofOverhang: -6.8 },
      south: { rows: 4, rowDepth: 0.84, rowRise: 0.36, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.3,
      frontWallHeight: 1.15,
      concreteHex: '#181d24',
      aisleHex: '#2f353f',
      tierBandHex: '#585f6b',
      crowdDensity: 0.96,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#1b2029',
      steelHex: '#3c434f',
      fasciaHex: '#131820',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#2b323d',
      accentHex: '#c8d2de',
    },
    crowdPalette: [0x14171c, 0x1e2229, 0x9fa5ad, 0x7a808a, 0x2d323a, 0xb8bdc4, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#090d14',
      fogDensity: 0.0036,
      keyHex: '#f0f3f8',
      keyIntensity: 1.62,
      hemiSkyHex: '#667f9e',
      hemiIntensity: 0.56,
      exposure: 0.96,
      poolHex: '#e6eefb',
    },
  },
  {
    id: 'sao-paulo-morumbis',
    club: 'São Paulo',
    code: 'SAO',
    stadium: 'MorumBIS',
    city: 'São Paulo, SP',
    capacity: 66795,
    primaryHex: '#b8282b',
    secondaryHex: '#20242c',
    architectureNote: '3 anéis amplos descobertos · pista perimetral escura · 4 torres altas',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#2e572f',
      turfDark: '#254726',
      turfRunoff: '#1b311d',
      runoffX: 8.6,
      runoffZ: 7.4,
      trackStyle: 'dark_ring',
    },
    stands: {
      north: { rows: 25, rowDepth: 0.96, rowRise: 0.52, roofFrontHeight: 20.4, roofBackHeight: 18.0, roofOverhang: -10.5 },
      end: { rows: 24, rowDepth: 0.95, rowRise: 0.52, roofFrontHeight: 19.6, roofBackHeight: 17.4, roofOverhang: -10.5 },
      south: { rows: 5, rowDepth: 0.88, rowRise: 0.36, roofFrontHeight: 3.4, roofBackHeight: 2.8, roofOverhang: 0 },
      standOffset: 2.2,
      frontWallHeight: 1.5,
      concreteHex: '#1d2129',
      aisleHex: '#353a44',
      tierBandHex: '#6e2326',
      crowdDensity: 0.9,
    },
    roof: {
      style: 'open_bowl',
      deckHex: '#151920',
      steelHex: '#28303b',
      fasciaHex: '#12161c',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#591c20',
      accentHex: '#cf3e42',
    },
    crowdPalette: [0x852124, 0x191b20, 0x9ea2a8, 0x5c1a1d, 0x767a80, 0x262930, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a0e16',
      fogDensity: 0.0039,
      keyHex: '#ffebd0',
      keyIntensity: 1.52,
      hemiSkyHex: '#5f7aa6',
      hemiIntensity: 0.54,
      exposure: 0.93,
      poolHex: '#fff1de',
    },
  },
  {
    id: 'santos-vila-belmiro',
    club: 'Santos',
    code: 'SAN',
    stadium: 'Vila Belmiro',
    city: 'Santos, SP',
    capacity: 16068,
    primaryHex: '#d9dde2',
    secondaryHex: '#1a1e24',
    architectureNote: 'Alçapão ultra-compacto · arquibancadas coladas na linha lateral',
    pitch: {
      turfType: 'natural',
      stripeCount: 16,
      turfLight: '#2d5731',
      turfDark: '#234627',
      turfRunoff: '#19321b',
      runoffX: 4.0,
      runoffZ: 3.4,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 16, rowDepth: 0.84, rowRise: 0.58, roofFrontHeight: 15.8, roofBackHeight: 14.0, roofOverhang: -5.8 },
      end: { rows: 17, rowDepth: 0.82, rowRise: 0.58, roofFrontHeight: 16.0, roofBackHeight: 14.2, roofOverhang: -6.4 },
      south: { rows: 3, rowDepth: 0.8, rowRise: 0.34, roofFrontHeight: 2.6, roofBackHeight: 2.2, roofOverhang: 0 },
      standOffset: 1.15,
      frontWallHeight: 1.1,
      concreteHex: '#1a1f27',
      aisleHex: '#333b47',
      tierBandHex: '#5a6069',
      crowdDensity: 0.95,
    },
    roof: {
      style: 'partial_cantilever',
      deckHex: '#161b23',
      steelHex: '#2b3440',
      fasciaHex: '#12161d',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#2c323c',
      accentHex: '#cfd4db',
    },
    crowdPalette: [0x9ea3aa, 0x16191f, 0x7d838c, 0x242830, 0xb8bcc2, 0x3b4048, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a1019',
      fogDensity: 0.004,
      keyHex: '#ffe9c9',
      keyIntensity: 1.5,
      hemiSkyHex: '#5b7ba8',
      hemiIntensity: 0.55,
      exposure: 0.93,
      poolHex: '#fff0db',
    },
  },
  {
    id: 'botafogo-nilton-santos',
    club: 'Botafogo',
    code: 'BOT',
    stadium: 'Nilton Santos',
    city: 'Rio de Janeiro, RJ',
    capacity: 44661,
    primaryHex: '#d2d6dc',
    secondaryHex: '#171b22',
    architectureNote: 'Pista olímpica azul · dois grandes arcos metálicos no topo da cobertura',
    pitch: {
      turfType: 'synthetic',
      stripeCount: 18,
      turfLight: '#285634',
      turfDark: '#20452a',
      turfRunoff: '#16301d',
      runoffX: 9.2,
      runoffZ: 7.8,
      trackStyle: 'blue_athletics',
    },
    stands: {
      north: { rows: 20, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 18.8, roofBackHeight: 16.6, roofOverhang: -6.8 },
      end: { rows: 19, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 18.2, roofBackHeight: 16.0, roofOverhang: -7.5 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 2.4,
      frontWallHeight: 1.4,
      concreteHex: '#19202a',
      aisleHex: '#2f3a4a',
      tierBandHex: '#465468',
      crowdDensity: 0.88,
    },
    roof: {
      style: 'arch_truss',
      deckHex: '#1e2632',
      steelHex: '#5c6a7d',
      fasciaHex: '#151c26',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#233042',
      accentHex: '#c8d2de',
    },
    crowdPalette: [0x15181e, 0x9aa0a8, 0x262b33, 0x777d85, 0xb4b9bf, 0x353a42, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#09101a',
      fogDensity: 0.0036,
      keyHex: '#eef2f9',
      keyIntensity: 1.56,
      hemiSkyHex: '#5f82b5',
      hemiIntensity: 0.57,
      exposure: 0.94,
      poolHex: '#dbe8ff',
    },
  },
  {
    id: 'vasco-sao-januario',
    club: 'Vasco da Gama',
    code: 'VAS',
    stadium: 'São Januário',
    city: 'Rio de Janeiro, RJ',
    capacity: 21880,
    primaryHex: '#b82a2e',
    secondaryHex: '#1b1e24',
    architectureNote: 'Caldeirão histórico · fachada monumental clássica · torres tradicionais',
    pitch: {
      turfType: 'natural',
      stripeCount: 16,
      turfLight: '#2c542c',
      turfDark: '#234423',
      turfRunoff: '#182f18',
      runoffX: 4.5,
      runoffZ: 4.0,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 18, rowDepth: 0.86, rowRise: 0.58, roofFrontHeight: 17.2, roofBackHeight: 15.2, roofOverhang: -6.2 },
      end: { rows: 18, rowDepth: 0.86, rowRise: 0.56, roofFrontHeight: 16.5, roofBackHeight: 14.5, roofOverhang: -7.0 },
      south: { rows: 4, rowDepth: 0.82, rowRise: 0.35, roofFrontHeight: 2.8, roofBackHeight: 2.4, roofOverhang: 0 },
      standOffset: 1.35,
      frontWallHeight: 1.25,
      concreteHex: '#1f2024',
      aisleHex: '#35363d',
      tierBandHex: '#5f2527',
      crowdDensity: 0.95,
    },
    roof: {
      style: 'north_only',
      deckHex: '#181a1f',
      steelHex: '#2f323b',
      fasciaHex: '#14161a',
      showCornerTowers: true,
      classicMonumentFacade: true,
    },
    boards: {
      glowHex: '#382023',
      accentHex: '#c43e42',
    },
    crowdPalette: [0x15171c, 0x9fa1a6, 0x7a1e22, 0x262930, 0x808388, 0x5c191c, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0b0e15',
      fogDensity: 0.004,
      keyHex: '#ffe8c6',
      keyIntensity: 1.5,
      hemiSkyHex: '#5c78a0',
      hemiIntensity: 0.53,
      exposure: 0.93,
      poolHex: '#ffeed6',
    },
  },
  {
    id: 'cruzeiro-mineirao',
    club: 'Cruzeiro',
    code: 'CRU',
    stadium: 'Mineirão',
    city: 'Belo Horizonte, MG',
    capacity: 61846,
    primaryHex: '#2259a8',
    secondaryHex: '#dce4f0',
    architectureNote: 'Tigela monumental fechada · anel duplo · cobertura cinza-clara',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#2c5730',
      turfDark: '#234727',
      turfRunoff: '#18301a',
      runoffX: 6.2,
      runoffZ: 5.4,
      trackStyle: 'dark_ring',
    },
    stands: {
      north: { rows: 24, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 20.8, roofBackHeight: 18.6, roofOverhang: -7.0 },
      end: { rows: 24, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 21.0, roofBackHeight: 18.8, roofOverhang: -7.5 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.7,
      frontWallHeight: 1.35,
      concreteHex: '#18202c',
      aisleHex: '#2d394d',
      tierBandHex: '#264d88',
      crowdDensity: 0.92,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#1d2430',
      steelHex: '#3c485b',
      fasciaHex: '#161c26',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#1b3e73',
      accentHex: '#4f86d6',
    },
    crowdPalette: [0x1c4a8c, 0x245aa8, 0x16396b, 0x9aa6b8, 0x3b6096, 0xb8c0cc, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#09101a',
      fogDensity: 0.0038,
      keyHex: '#edf2fa',
      keyIntensity: 1.56,
      hemiSkyHex: '#5a80bf',
      hemiIntensity: 0.57,
      exposure: 0.94,
      poolHex: '#d8e6ff',
    },
  },
  {
    id: 'atletico-mg-arena-mrv',
    club: 'Atlético-MG',
    code: 'CAM',
    stadium: 'Arena MRV',
    city: 'Belo Horizonte, MG',
    capacity: 44892,
    primaryHex: '#c8ced6',
    secondaryHex: '#14171c',
    architectureNote: 'Arena ultra-moderna fechada · pele metálica grafite · torcida alvinegra',
    pitch: {
      turfType: 'synthetic',
      stripeCount: 18,
      turfLight: '#285432',
      turfDark: '#204428',
      turfRunoff: '#142a1a',
      runoffX: 4.9,
      runoffZ: 4.3,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 22, rowDepth: 0.88, rowRise: 0.62, roofFrontHeight: 21.0, roofBackHeight: 18.8, roofOverhang: -6.8 },
      end: { rows: 23, rowDepth: 0.88, rowRise: 0.62, roofFrontHeight: 21.6, roofBackHeight: 19.2, roofOverhang: -7.2 },
      south: { rows: 4, rowDepth: 0.84, rowRise: 0.36, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.35,
      frontWallHeight: 1.2,
      concreteHex: '#161a20',
      aisleHex: '#2b3038',
      tierBandHex: '#4f5560',
      crowdDensity: 0.94,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#161b23',
      steelHex: '#353c48',
      fasciaHex: '#12161c',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#262b33',
      accentHex: '#b8c0ca',
    },
    crowdPalette: [0x14171c, 0x9aa0a8, 0x22262e, 0x767c85, 0x353a42, 0xbec3ca, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#090d14',
      fogDensity: 0.0036,
      keyHex: '#f1f3f7',
      keyIntensity: 1.6,
      hemiSkyHex: '#637a99',
      hemiIntensity: 0.55,
      exposure: 0.95,
      poolHex: '#e8eef7',
    },
  },
  {
    id: 'gremio-arena',
    club: 'Grêmio',
    code: 'GRE',
    stadium: 'Arena do Grêmio',
    city: 'Porto Alegre, RS',
    capacity: 55662,
    primaryHex: '#2680b8',
    secondaryHex: '#181c22',
    architectureNote: '3 níveis modernos fechados · setor popular íngreme · LED celeste',
    pitch: {
      turfType: 'hybrid',
      stripeCount: 18,
      turfLight: '#2a5530',
      turfDark: '#214526',
      turfRunoff: '#162d1a',
      runoffX: 5.4,
      runoffZ: 4.8,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 23, rowDepth: 0.88, rowRise: 0.6, roofFrontHeight: 21.2, roofBackHeight: 18.8, roofOverhang: -6.8 },
      end: { rows: 24, rowDepth: 0.88, rowRise: 0.62, roofFrontHeight: 22.0, roofBackHeight: 19.4, roofOverhang: -7.4 },
      south: { rows: 4, rowDepth: 0.84, rowRise: 0.36, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.4,
      frontWallHeight: 1.2,
      concreteHex: '#161d26',
      aisleHex: '#293545',
      tierBandHex: '#1e5b85',
      crowdDensity: 0.93,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#141c26',
      steelHex: '#334052',
      fasciaHex: '#111720',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#1a4969',
      accentHex: '#4da8e0',
    },
    crowdPalette: [0x1f6896, 0x164c6e, 0x161a21, 0x2d78a6, 0x8d97a3, 0x252b34, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#08101a',
      fogDensity: 0.0038,
      keyHex: '#edf4fc',
      keyIntensity: 1.56,
      hemiSkyHex: '#5983b5',
      hemiIntensity: 0.56,
      exposure: 0.94,
      poolHex: '#d9ecff',
    },
  },
  {
    id: 'internacional-beira-rio',
    club: 'Internacional',
    code: 'INT',
    stadium: 'Beira-Rio',
    city: 'Porto Alegre, RS',
    capacity: 50842,
    primaryHex: '#b82528',
    secondaryHex: '#e2dcd8',
    architectureNote: 'Cobertura icônica em gomos e nervuras brancas em balanço · LED vermelho',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#2c562e',
      turfDark: '#234625',
      turfRunoff: '#172e19',
      runoffX: 5.8,
      runoffZ: 5.0,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 22, rowDepth: 0.9, rowRise: 0.58, roofFrontHeight: 20.6, roofBackHeight: 18.2, roofOverhang: -6.8 },
      end: { rows: 23, rowDepth: 0.9, rowRise: 0.58, roofFrontHeight: 21.2, roofBackHeight: 18.6, roofOverhang: -7.4 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.5,
      frontWallHeight: 1.25,
      concreteHex: '#1b1d24',
      aisleHex: '#333640',
      tierBandHex: '#732124',
      crowdDensity: 0.92,
    },
    roof: {
      style: 'ribbed_modern',
      deckHex: '#1f242e',
      steelHex: '#6c7685',
      fasciaHex: '#181c24',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#5c1e20',
      accentHex: '#d64547',
    },
    crowdPalette: [0x912124, 0x6e1a1c, 0xa82e30, 0xa4a09e, 0x52171a, 0xc2bebc, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0c0d14',
      fogDensity: 0.0038,
      keyHex: '#ffe9d6',
      keyIntensity: 1.55,
      hemiSkyHex: '#786e96',
      hemiIntensity: 0.54,
      exposure: 0.94,
      poolHex: '#ffdfd4',
    },
  },
  {
    id: 'athletico-pr-ligga-arena',
    club: 'Athletico-PR',
    code: 'CAP',
    stadium: 'Ligga Arena',
    city: 'Curitiba, PR',
    capacity: 42372,
    primaryHex: '#b32227',
    secondaryHex: '#181a20',
    architectureNote: 'Bowl ultra-fechado moderno · grama sintética escura · aço grafite',
    pitch: {
      turfType: 'synthetic',
      stripeCount: 18,
      turfLight: '#245230',
      turfDark: '#1c4125',
      turfRunoff: '#122618',
      runoffX: 4.8,
      runoffZ: 4.2,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 22, rowDepth: 0.86, rowRise: 0.62, roofFrontHeight: 20.6, roofBackHeight: 18.6, roofOverhang: -6.4 },
      end: { rows: 22, rowDepth: 0.86, rowRise: 0.62, roofFrontHeight: 21.0, roofBackHeight: 18.8, roofOverhang: -7.0 },
      south: { rows: 4, rowDepth: 0.84, rowRise: 0.36, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.3,
      frontWallHeight: 1.15,
      concreteHex: '#15181e',
      aisleHex: '#282c34',
      tierBandHex: '#591c20',
      crowdDensity: 0.93,
    },
    roof: {
      style: 'full_dome',
      deckHex: '#12161c',
      steelHex: '#282f3a',
      fasciaHex: '#101318',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#541a1e',
      accentHex: '#cf3a3f',
    },
    crowdPalette: [0x7d1c22, 0x15171d, 0x5c161a, 0x242730, 0x91262b, 0x3b3e46, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#080b12',
      fogDensity: 0.0037,
      keyHex: '#f5eae2',
      keyIntensity: 1.58,
      hemiSkyHex: '#596b88',
      hemiIntensity: 0.54,
      exposure: 0.95,
      poolHex: '#e6ebf5',
    },
  },
  {
    id: 'coritiba-couto-pereira',
    club: 'Coritiba',
    code: 'CFC',
    stadium: 'Couto Pereira',
    city: 'Curitiba, PR',
    capacity: 40502,
    primaryHex: '#206b42',
    secondaryHex: '#dce2de',
    architectureNote: 'Estádio clássico de 2 anéis · cobertura principal · torres nos cantos',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#2c5832',
      turfDark: '#234728',
      turfRunoff: '#18321c',
      runoffX: 5.8,
      runoffZ: 5.2,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 22, rowDepth: 0.9, rowRise: 0.56, roofFrontHeight: 19.2, roofBackHeight: 17.0, roofOverhang: -7.0 },
      end: { rows: 21, rowDepth: 0.9, rowRise: 0.54, roofFrontHeight: 18.2, roofBackHeight: 16.0, roofOverhang: -8.0 },
      south: { rows: 4, rowDepth: 0.84, rowRise: 0.35, roofFrontHeight: 2.9, roofBackHeight: 2.5, roofOverhang: 0 },
      standOffset: 1.6,
      frontWallHeight: 1.35,
      concreteHex: '#18211d',
      aisleHex: '#2d3b34',
      tierBandHex: '#224f36',
      crowdDensity: 0.89,
    },
    roof: {
      style: 'partial_cantilever',
      deckHex: '#151c19',
      steelHex: '#2d3b35',
      fasciaHex: '#121815',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#18422b',
      accentHex: '#43a86f',
    },
    crowdPalette: [0x1b5736, 0x9aa69f, 0x246b44, 0x164028, 0xb8c0bb, 0x334039, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#091116',
      fogDensity: 0.004,
      keyHex: '#eef4e8',
      keyIntensity: 1.52,
      hemiSkyHex: '#5a7e8f',
      hemiIntensity: 0.55,
      exposure: 0.93,
      poolHex: '#e2f2e8',
    },
  },
  {
    id: 'bahia-fonte-nova',
    club: 'Bahia',
    code: 'BAH',
    stadium: 'Arena Fonte Nova',
    city: 'Salvador, BA',
    capacity: 47907,
    primaryHex: '#23599c',
    secondaryHex: '#b82e35',
    architectureNote: 'Ferradura aberta icônica · cobertura leve de membrana · clima de Salvador',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#305c31',
      turfDark: '#264b27',
      turfRunoff: '#1a351b',
      runoffX: 6.0,
      runoffZ: 5.2,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 22, rowDepth: 0.9, rowRise: 0.56, roofFrontHeight: 19.6, roofBackHeight: 17.4, roofOverhang: -7.2 },
      end: { rows: 21, rowDepth: 0.9, rowRise: 0.54, roofFrontHeight: 19.0, roofBackHeight: 16.8, roofOverhang: -7.8 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.65,
      frontWallHeight: 1.35,
      concreteHex: '#19202b',
      aisleHex: '#2e3a4c',
      tierBandHex: '#224a80',
      crowdDensity: 0.92,
    },
    roof: {
      style: 'horseshoe_open',
      deckHex: '#1d242e',
      steelHex: '#505b6d',
      fasciaHex: '#161c24',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#1b3e6e',
      accentHex: '#cf484f',
    },
    crowdPalette: [0x1c4a82, 0x8a262b, 0x245aa0, 0x9aa2ad, 0x163861, 0xb8bec4, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a111c',
      fogDensity: 0.0038,
      keyHex: '#ffebd0',
      keyIntensity: 1.56,
      hemiSkyHex: '#5c84ba',
      hemiIntensity: 0.57,
      exposure: 0.94,
      poolHex: '#e4eeff',
    },
  },
  {
    id: 'vitoria-barradao',
    club: 'Vitória',
    code: 'VIT',
    stadium: 'Barradão',
    city: 'Salvador, BA',
    capacity: 30618,
    primaryHex: '#b02428',
    secondaryHex: '#17191f',
    architectureNote: 'Bacia aberta raiz · sem cobertura · 4 torres de refletores clássicas',
    pitch: {
      turfType: 'natural',
      stripeCount: 16,
      turfLight: '#2e572e',
      turfDark: '#244724',
      turfRunoff: '#193019',
      runoffX: 6.2,
      runoffZ: 5.5,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 19, rowDepth: 0.94, rowRise: 0.5, roofFrontHeight: 16.0, roofBackHeight: 14.0, roofOverhang: -10.0 },
      end: { rows: 18, rowDepth: 0.94, rowRise: 0.5, roofFrontHeight: 15.6, roofBackHeight: 13.8, roofOverhang: -10.0 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.34, roofFrontHeight: 2.8, roofBackHeight: 2.4, roofOverhang: 0 },
      standOffset: 1.85,
      frontWallHeight: 1.4,
      concreteHex: '#1b1b20',
      aisleHex: '#33333c',
      tierBandHex: '#591c1e',
      crowdDensity: 0.88,
    },
    roof: {
      style: 'open_bowl',
      deckHex: '#15171d',
      steelHex: '#282c36',
      fasciaHex: '#121419',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#521a1c',
      accentHex: '#c93c40',
    },
    crowdPalette: [0x821e22, 0x16181e, 0x5c181b, 0x262830, 0x992a2e, 0x453b3c, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0b0e14',
      fogDensity: 0.0041,
      keyHex: '#ffe5c2',
      keyIntensity: 1.5,
      hemiSkyHex: '#5e789e',
      hemiIntensity: 0.52,
      exposure: 0.93,
      poolHex: '#ffebd0',
    },
  },
  {
    id: 'remo-mangueirao',
    club: 'Remo',
    code: 'REM',
    stadium: 'Mangueirão',
    city: 'Belém, PA',
    capacity: 53635,
    primaryHex: '#1c3b6b',
    secondaryHex: '#d8dee6',
    architectureNote: 'Gigante amazônico · pista terracota · cobertura principal em concreto',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#315d32',
      turfDark: '#274d28',
      turfRunoff: '#1b381c',
      runoffX: 9.0,
      runoffZ: 7.6,
      trackStyle: 'terracotta_athletics',
    },
    stands: {
      north: { rows: 23, rowDepth: 0.94, rowRise: 0.54, roofFrontHeight: 20.6, roofBackHeight: 18.2, roofOverhang: -7.2 },
      end: { rows: 21, rowDepth: 0.94, rowRise: 0.52, roofFrontHeight: 19.0, roofBackHeight: 16.8, roofOverhang: -8.6 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 2.3,
      frontWallHeight: 1.45,
      concreteHex: '#1b2029',
      aisleHex: '#313946',
      tierBandHex: '#1e365e',
      crowdDensity: 0.91,
    },
    roof: {
      style: 'north_only',
      deckHex: '#1c232d',
      steelHex: '#3a4657',
      fasciaHex: '#151b24',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#193057',
      accentHex: '#4f7bb8',
    },
    crowdPalette: [0x1a345c, 0x132645, 0x9aa4b2, 0x264473, 0xb8c0cc, 0x2b3545, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a111a',
      fogDensity: 0.0039,
      keyHex: '#ffe9cc',
      keyIntensity: 1.54,
      hemiSkyHex: '#5c7fa8',
      hemiIntensity: 0.55,
      exposure: 0.94,
      poolHex: '#fff0d8',
    },
  },
  {
    id: 'chapecoense-arena-conda',
    club: 'Chapecoense',
    code: 'CHA',
    stadium: 'Arena Condá',
    city: 'Chapecó, SC',
    capacity: 20089,
    primaryHex: '#1e7346',
    secondaryHex: '#dce4df',
    architectureNote: 'Compacto catarinense · descoberto atrás dos gols · refletores altos',
    pitch: {
      turfType: 'natural',
      stripeCount: 16,
      turfLight: '#2e5932',
      turfDark: '#244828',
      turfRunoff: '#19321b',
      runoffX: 4.8,
      runoffZ: 4.4,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 16, rowDepth: 0.88, rowRise: 0.55, roofFrontHeight: 15.8, roofBackHeight: 14.0, roofOverhang: -6.4 },
      end: { rows: 15, rowDepth: 0.88, rowRise: 0.54, roofFrontHeight: 15.2, roofBackHeight: 13.6, roofOverhang: -7.5 },
      south: { rows: 3, rowDepth: 0.82, rowRise: 0.34, roofFrontHeight: 2.6, roofBackHeight: 2.2, roofOverhang: 0 },
      standOffset: 1.4,
      frontWallHeight: 1.2,
      concreteHex: '#17211c',
      aisleHex: '#2b3a32',
      tierBandHex: '#22593a',
      crowdDensity: 0.87,
    },
    roof: {
      style: 'north_only',
      deckHex: '#151d18',
      steelHex: '#2b3a32',
      fasciaHex: '#121815',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#18472e',
      accentHex: '#3db371',
    },
    crowdPalette: [0x1c613b, 0x164a2d, 0x9ea8a2, 0x26784b, 0xb6bfb9, 0x2f4037, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#081115',
      fogDensity: 0.004,
      keyHex: '#eff5ea',
      keyIntensity: 1.52,
      hemiSkyHex: '#597f8a',
      hemiIntensity: 0.54,
      exposure: 0.94,
      poolHex: '#e2f2e6',
    },
  },
  {
    id: 'mirassol-maiao',
    club: 'Mirassol',
    code: 'MIR',
    stadium: 'Campos Maia (Maião)',
    city: 'Mirassol, SP',
    capacity: 15000,
    primaryHex: '#c9a628',
    secondaryHex: '#245937',
    architectureNote: 'Estádio de interior paulista · anéis baixos descobertos · 4 torres',
    pitch: {
      turfType: 'natural',
      stripeCount: 16,
      turfLight: '#305a31',
      turfDark: '#264927',
      turfRunoff: '#1a331b',
      runoffX: 5.0,
      runoffZ: 4.5,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 14, rowDepth: 0.9, rowRise: 0.52, roofFrontHeight: 14.5, roofBackHeight: 12.8, roofOverhang: -6.8 },
      end: { rows: 13, rowDepth: 0.9, rowRise: 0.52, roofFrontHeight: 13.8, roofBackHeight: 12.2, roofOverhang: -8.0 },
      south: { rows: 3, rowDepth: 0.82, rowRise: 0.34, roofFrontHeight: 2.6, roofBackHeight: 2.2, roofOverhang: 0 },
      standOffset: 1.55,
      frontWallHeight: 1.2,
      concreteHex: '#1c1f22',
      aisleHex: '#33383e',
      tierBandHex: '#7d6822',
      crowdDensity: 0.84,
    },
    roof: {
      style: 'north_only',
      deckHex: '#171b20',
      steelHex: '#30363e',
      fasciaHex: '#14171c',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#4f4318',
      accentHex: '#d4b337',
    },
    crowdPalette: [0x9e8324, 0x225233, 0x7a661e, 0x1a3d27, 0x9fa39e, 0x4f482b, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0c1015',
      fogDensity: 0.0041,
      keyHex: '#ffebd0',
      keyIntensity: 1.5,
      hemiSkyHex: '#637a99',
      hemiIntensity: 0.54,
      exposure: 0.93,
      poolHex: '#fff0d6',
    },
  },
  {
    id: 'bragantino-cicero-souza-marques',
    club: 'RB Bragantino',
    code: 'RBB',
    stadium: 'Cícero de Souza Marques',
    city: 'Bragança Paulista, SP',
    capacity: 12000,
    primaryHex: '#b82532',
    secondaryHex: '#d6dbe2',
    architectureNote: 'Estádio compacto moderno · cobertura metálica leve · LED vermelho/branco',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#2c572f',
      turfDark: '#234726',
      turfRunoff: '#18301a',
      runoffX: 4.8,
      runoffZ: 4.2,
      trackStyle: 'none',
    },
    stands: {
      north: { rows: 15, rowDepth: 0.88, rowRise: 0.56, roofFrontHeight: 15.8, roofBackHeight: 14.2, roofOverhang: -6.2 },
      end: { rows: 14, rowDepth: 0.88, rowRise: 0.54, roofFrontHeight: 15.2, roofBackHeight: 13.6, roofOverhang: -7.0 },
      south: { rows: 3, rowDepth: 0.82, rowRise: 0.34, roofFrontHeight: 2.6, roofBackHeight: 2.2, roofOverhang: 0 },
      standOffset: 1.35,
      frontWallHeight: 1.15,
      concreteHex: '#181c24',
      aisleHex: '#2f3542',
      tierBandHex: '#732129',
      crowdDensity: 0.86,
    },
    roof: {
      style: 'partial_cantilever',
      deckHex: '#161b24',
      steelHex: '#353e4d',
      fasciaHex: '#131720',
      showCornerTowers: true,
    },
    boards: {
      glowHex: '#541b22',
      accentHex: '#d64550',
    },
    crowdPalette: [0x8f222c, 0x9fa5ad, 0x6b1b22, 0x1e2430, 0xb8bec6, 0x3b3538, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#0a0f17',
      fogDensity: 0.0039,
      keyHex: '#f5efe8',
      keyIntensity: 1.54,
      hemiSkyHex: '#5f7ea8',
      hemiIntensity: 0.55,
      exposure: 0.94,
      poolHex: '#f0e6e8',
    },
  },
  {
    id: 'fortaleza-castelao',
    club: 'Fortaleza',
    code: 'FOR',
    stadium: 'Arena Castelão',
    city: 'Fortaleza, CE',
    capacity: 63903,
    primaryHex: '#1b4d96',
    secondaryHex: '#b8242e',
    architectureNote: 'Monumental cearense · cobertura moderna em balanço · LED azul, vermelho e branco',
    pitch: {
      turfType: 'natural',
      stripeCount: 18,
      turfLight: '#2f5b31',
      turfDark: '#254a27',
      turfRunoff: '#19321b',
      runoffX: 6.2,
      runoffZ: 5.4,
      trackStyle: 'dark_ring',
    },
    stands: {
      north: { rows: 24, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 20.8, roofBackHeight: 18.6, roofOverhang: -6.8 },
      end: { rows: 24, rowDepth: 0.92, rowRise: 0.54, roofFrontHeight: 21.2, roofBackHeight: 18.8, roofOverhang: -7.2 },
      south: { rows: 4, rowDepth: 0.85, rowRise: 0.35, roofFrontHeight: 3.0, roofBackHeight: 2.6, roofOverhang: 0 },
      standOffset: 1.65,
      frontWallHeight: 1.35,
      concreteHex: '#18202c',
      aisleHex: '#2d394a',
      tierBandHex: '#1b4d96',
      crowdDensity: 0.93,
    },
    roof: {
      style: 'full_modern',
      deckHex: '#1c2430',
      steelHex: '#3f4c60',
      fasciaHex: '#141b26',
      showCornerTowers: false,
    },
    boards: {
      glowHex: '#1b3d70',
      accentHex: '#d4424b',
    },
    crowdPalette: [0x1b4d96, 0xb8242e, 0xd8dee6, 0x16386e, 0x8a1c24, 0x26487a, ...NEUTRAL_CROWD_BASE],
    atmosphere: {
      skyHex: '#09111b',
      fogDensity: 0.0037,
      keyHex: '#ffedd2',
      keyIntensity: 1.56,
      hemiSkyHex: '#5f86bf',
      hemiIntensity: 0.57,
      exposure: 0.94,
      poolHex: '#e2ecff',
    },
  },
];

export const SERIE_A_STADIUMS: readonly ClubStadiumProfile[] = RAW_SERIE_A_STADIUMS.map((base) => {
  const variation = CLUB_VARIATIONS[base.id] ?? FALLBACK_VARIATION;
  return {
    ...base,
    exterior: variation.exterior,
    interior: variation.interior,
  };
});

export const DEFAULT_CLUB_ID = SERIE_A_STADIUMS[0].id;

export function getClubStadiumById(id: string): ClubStadiumProfile {
  return SERIE_A_STADIUMS.find((entry) => entry.id === id) ?? SERIE_A_STADIUMS[0];
}

export function getStandSpecWithOffset(
  profile: ClubStadiumProfile,
  side: 'north' | 'end' | 'south',
): StandSpec {
  const boardX = 52.5 + profile.pitch.runoffX;
  const boardZ = 34 + profile.pitch.runoffZ;
  const innerOffset = (side === 'end' ? boardX : boardZ) + profile.stands.standOffset;
  return {
    ...profile.stands[side],
    innerOffset,
  };
}

export function filterClubStadiums(query: string): ClubStadiumProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...SERIE_A_STADIUMS];
  return SERIE_A_STADIUMS.filter(
    (item) =>
      item.club.toLowerCase().includes(q) ||
      item.stadium.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q),
  );
}
