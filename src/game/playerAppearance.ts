/**
 * Gerador determinístico de características Low Poly 3D por jogador.
 * Núcleo 100% TypeScript puro (sem React, DOM, Capacitor, Tauri ou aleatoriedade não-determinística).
 */

export type PlayerFaceShape = 'oval' | 'quadrado' | 'afilado' | 'largo';
export type PlayerHairStyle =
  | 'curto'
  | 'degrade_fade'
  | 'ondulado'
  | 'moicano'
  | 'topete'
  | 'preso'
  | 'dreads'
  | 'trancas'
  | 'afro'
  | 'mullet'
  | 'longo_faixa'
  | 'calvo';
export type PlayerBeardStyle = 'nenhuma' | 'por_fazer' | 'curta' | 'cheia' | 'cavanhaque';
export type PlayerTattooStyle =
  | 'nenhuma'
  | 'antebraco_dir'
  | 'manga_esq'
  | 'manga_dir'
  | 'duas_mangas'
  | 'mangas_e_pescoco';

export interface Player3DAppearance {
  skinTone: number;
  faceShape: PlayerFaceShape;
  hairStyle: PlayerHairStyle;
  hairColor: string;
  beardStyle: PlayerBeardStyle;
  eyeColor: string;
  faceWidth: number;
  headHeight: number;
  shoulderWidth: number;
  tattooStyle: PlayerTattooStyle;
  heightScale: number;
  tattooSeed: number;
  isGoalkeeper: boolean;
  isCaptain?: boolean;
}

export interface PlayerAppearanceInput {
  id: string;
  name: string;
  nationality?: string;
  age?: number;
  position?: string;
  heightCm?: number;
  isCaptain?: boolean;
  appearance?: Partial<Player3DAppearance>;
}

type NationalityGroup =
  | 'brasil'
  | 'sul_cone'
  | 'sul_andino_caribe'
  | 'mediterraneo'
  | 'norte_europa'
  | 'franca'
  | 'africa_subsaariana'
  | 'norte_africa_oriente'
  | 'leste_asiatico'
  | 'global';

interface WeightedOption<T> {
  value: T;
  weight: number;
}

interface RegionalAppearanceProfile {
  skinTones: ReadonlyArray<WeightedOption<number>>;
  hairStyles: ReadonlyArray<WeightedOption<PlayerHairStyle>>;
  hairColors: ReadonlyArray<WeightedOption<string>>;
  eyeColors: ReadonlyArray<WeightedOption<string>>;
  beardBoost: number;
  tattooBoost: number;
}

const HAIR_COLORS = {
  black: '#181B22',
  darkBrown: '#2E1F17',
  brown: '#553724',
  darkBlonde: '#86623F',
  blonde: '#C4A46C',
  red: '#6E3622',
  gray: '#7A8390',
} as const;

const EYE_COLORS = {
  darkBrown: '#2E1D14',
  brown: '#5A3A22',
  hazel: '#6E5A36',
  green: '#3F6248',
  blue: '#355C8C',
} as const;

const REGIONAL_PROFILES: Record<NationalityGroup, RegionalAppearanceProfile> = {
  brasil: {
    skinTones: [
      { value: 0, weight: 8 },
      { value: 1, weight: 18 },
      { value: 2, weight: 26 },
      { value: 3, weight: 24 },
      { value: 4, weight: 16 },
      { value: 5, weight: 8 },
    ],
    hairStyles: [
      { value: 'degrade_fade', weight: 26 },
      { value: 'curto', weight: 20 },
      { value: 'topete', weight: 11 },
      { value: 'ondulado', weight: 10 },
      { value: 'moicano', weight: 8 },
      { value: 'afro', weight: 7 },
      { value: 'dreads', weight: 5 },
      { value: 'trancas', weight: 4 },
      { value: 'mullet', weight: 3 },
      { value: 'preso', weight: 2 },
      { value: 'longo_faixa', weight: 1 },
      { value: 'calvo', weight: 3 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 52 },
      { value: HAIR_COLORS.darkBrown, weight: 28 },
      { value: HAIR_COLORS.brown, weight: 11 },
      { value: HAIR_COLORS.darkBlonde, weight: 5 },
      { value: HAIR_COLORS.blonde, weight: 4 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 56 },
      { value: EYE_COLORS.brown, weight: 26 },
      { value: EYE_COLORS.hazel, weight: 9 },
      { value: EYE_COLORS.green, weight: 5 },
      { value: EYE_COLORS.blue, weight: 4 },
    ],
    beardBoost: 0.02,
    tattooBoost: 0.08,
  },
  sul_cone: {
    skinTones: [
      { value: 0, weight: 22 },
      { value: 1, weight: 36 },
      { value: 2, weight: 28 },
      { value: 3, weight: 12 },
      { value: 4, weight: 2 },
    ],
    hairStyles: [
      { value: 'curto', weight: 24 },
      { value: 'degrade_fade', weight: 20 },
      { value: 'ondulado', weight: 16 },
      { value: 'topete', weight: 12 },
      { value: 'mullet', weight: 9 },
      { value: 'moicano', weight: 6 },
      { value: 'preso', weight: 5 },
      { value: 'longo_faixa', weight: 3 },
      { value: 'calvo', weight: 4 },
      { value: 'afro', weight: 1 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 36 },
      { value: HAIR_COLORS.darkBrown, weight: 36 },
      { value: HAIR_COLORS.brown, weight: 18 },
      { value: HAIR_COLORS.darkBlonde, weight: 7 },
      { value: HAIR_COLORS.blonde, weight: 3 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 42 },
      { value: EYE_COLORS.brown, weight: 30 },
      { value: EYE_COLORS.hazel, weight: 12 },
      { value: EYE_COLORS.green, weight: 9 },
      { value: EYE_COLORS.blue, weight: 7 },
    ],
    beardBoost: 0.08,
    tattooBoost: 0.1,
  },
  sul_andino_caribe: {
    skinTones: [
      { value: 1, weight: 10 },
      { value: 2, weight: 26 },
      { value: 3, weight: 30 },
      { value: 4, weight: 22 },
      { value: 5, weight: 12 },
    ],
    hairStyles: [
      { value: 'degrade_fade', weight: 26 },
      { value: 'curto', weight: 22 },
      { value: 'moicano', weight: 12 },
      { value: 'afro', weight: 10 },
      { value: 'dreads', weight: 8 },
      { value: 'trancas', weight: 7 },
      { value: 'ondulado', weight: 6 },
      { value: 'topete', weight: 4 },
      { value: 'preso', weight: 2 },
      { value: 'calvo', weight: 3 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 68 },
      { value: HAIR_COLORS.darkBrown, weight: 24 },
      { value: HAIR_COLORS.brown, weight: 6 },
      { value: HAIR_COLORS.darkBlonde, weight: 2 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 70 },
      { value: EYE_COLORS.brown, weight: 22 },
      { value: EYE_COLORS.hazel, weight: 6 },
      { value: EYE_COLORS.green, weight: 2 },
    ],
    beardBoost: 0.0,
    tattooBoost: 0.06,
  },
  mediterraneo: {
    skinTones: [
      { value: 0, weight: 18 },
      { value: 1, weight: 38 },
      { value: 2, weight: 32 },
      { value: 3, weight: 10 },
      { value: 4, weight: 2 },
    ],
    hairStyles: [
      { value: 'curto', weight: 24 },
      { value: 'topete', weight: 18 },
      { value: 'ondulado', weight: 18 },
      { value: 'degrade_fade', weight: 16 },
      { value: 'preso', weight: 6 },
      { value: 'moicano', weight: 5 },
      { value: 'mullet', weight: 4 },
      { value: 'longo_faixa', weight: 3 },
      { value: 'calvo', weight: 5 },
      { value: 'afro', weight: 1 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 32 },
      { value: HAIR_COLORS.darkBrown, weight: 40 },
      { value: HAIR_COLORS.brown, weight: 18 },
      { value: HAIR_COLORS.darkBlonde, weight: 7 },
      { value: HAIR_COLORS.blonde, weight: 3 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 42 },
      { value: EYE_COLORS.brown, weight: 30 },
      { value: EYE_COLORS.hazel, weight: 14 },
      { value: EYE_COLORS.green, weight: 8 },
      { value: EYE_COLORS.blue, weight: 6 },
    ],
    beardBoost: 0.14,
    tattooBoost: 0.04,
  },
  norte_europa: {
    skinTones: [
      { value: 0, weight: 44 },
      { value: 1, weight: 36 },
      { value: 2, weight: 10 },
      { value: 3, weight: 5 },
      { value: 4, weight: 5 },
    ],
    hairStyles: [
      { value: 'curto', weight: 26 },
      { value: 'topete', weight: 18 },
      { value: 'ondulado', weight: 17 },
      { value: 'degrade_fade', weight: 14 },
      { value: 'longo_faixa', weight: 7 },
      { value: 'preso', weight: 6 },
      { value: 'mullet', weight: 4 },
      { value: 'moicano', weight: 3 },
      { value: 'calvo', weight: 4 },
      { value: 'afro', weight: 1 },
    ],
    hairColors: [
      { value: HAIR_COLORS.darkBlonde, weight: 28 },
      { value: HAIR_COLORS.blonde, weight: 24 },
      { value: HAIR_COLORS.brown, weight: 24 },
      { value: HAIR_COLORS.darkBrown, weight: 14 },
      { value: HAIR_COLORS.red, weight: 5 },
      { value: HAIR_COLORS.black, weight: 5 },
    ],
    eyeColors: [
      { value: EYE_COLORS.blue, weight: 40 },
      { value: EYE_COLORS.green, weight: 20 },
      { value: EYE_COLORS.hazel, weight: 16 },
      { value: EYE_COLORS.brown, weight: 16 },
      { value: EYE_COLORS.darkBrown, weight: 8 },
    ],
    beardBoost: 0.04,
    tattooBoost: -0.02,
  },
  franca: {
    skinTones: [
      { value: 0, weight: 16 },
      { value: 1, weight: 22 },
      { value: 2, weight: 14 },
      { value: 3, weight: 14 },
      { value: 4, weight: 18 },
      { value: 5, weight: 16 },
    ],
    hairStyles: [
      { value: 'degrade_fade', weight: 24 },
      { value: 'curto', weight: 20 },
      { value: 'afro', weight: 12 },
      { value: 'dreads', weight: 9 },
      { value: 'trancas', weight: 8 },
      { value: 'ondulado', weight: 10 },
      { value: 'topete', weight: 7 },
      { value: 'moicano', weight: 4 },
      { value: 'preso', weight: 3 },
      { value: 'calvo', weight: 3 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 46 },
      { value: HAIR_COLORS.darkBrown, weight: 26 },
      { value: HAIR_COLORS.brown, weight: 16 },
      { value: HAIR_COLORS.darkBlonde, weight: 8 },
      { value: HAIR_COLORS.blonde, weight: 4 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 48 },
      { value: EYE_COLORS.brown, weight: 22 },
      { value: EYE_COLORS.hazel, weight: 12 },
      { value: EYE_COLORS.blue, weight: 10 },
      { value: EYE_COLORS.green, weight: 8 },
    ],
    beardBoost: 0.06,
    tattooBoost: -0.02,
  },
  africa_subsaariana: {
    skinTones: [
      { value: 4, weight: 42 },
      { value: 5, weight: 58 },
    ],
    hairStyles: [
      { value: 'degrade_fade', weight: 24 },
      { value: 'curto', weight: 22 },
      { value: 'afro', weight: 18 },
      { value: 'dreads', weight: 14 },
      { value: 'trancas', weight: 12 },
      { value: 'moicano', weight: 5 },
      { value: 'calvo', weight: 5 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 90 },
      { value: HAIR_COLORS.darkBrown, weight: 10 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 86 },
      { value: EYE_COLORS.brown, weight: 14 },
    ],
    beardBoost: 0.02,
    tattooBoost: -0.14,
  },
  norte_africa_oriente: {
    skinTones: [
      { value: 1, weight: 12 },
      { value: 2, weight: 38 },
      { value: 3, weight: 36 },
      { value: 4, weight: 14 },
    ],
    hairStyles: [
      { value: 'degrade_fade', weight: 24 },
      { value: 'curto', weight: 24 },
      { value: 'ondulado', weight: 20 },
      { value: 'topete', weight: 12 },
      { value: 'afro', weight: 10 },
      { value: 'moicano', weight: 5 },
      { value: 'calvo', weight: 5 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 74 },
      { value: HAIR_COLORS.darkBrown, weight: 22 },
      { value: HAIR_COLORS.brown, weight: 4 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 66 },
      { value: EYE_COLORS.brown, weight: 24 },
      { value: EYE_COLORS.hazel, weight: 7 },
      { value: EYE_COLORS.green, weight: 3 },
    ],
    beardBoost: 0.18,
    tattooBoost: -0.22,
  },
  leste_asiatico: {
    skinTones: [
      { value: 0, weight: 28 },
      { value: 1, weight: 54 },
      { value: 2, weight: 18 },
    ],
    hairStyles: [
      { value: 'curto', weight: 36 },
      { value: 'ondulado', weight: 24 },
      { value: 'topete', weight: 18 },
      { value: 'degrade_fade', weight: 10 },
      { value: 'mullet', weight: 6 },
      { value: 'preso', weight: 4 },
      { value: 'calvo', weight: 2 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 84 },
      { value: HAIR_COLORS.darkBrown, weight: 14 },
      { value: HAIR_COLORS.darkBlonde, weight: 2 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 88 },
      { value: EYE_COLORS.brown, weight: 12 },
    ],
    beardBoost: -0.18,
    tattooBoost: -0.24,
  },
  global: {
    skinTones: [
      { value: 0, weight: 16 },
      { value: 1, weight: 22 },
      { value: 2, weight: 22 },
      { value: 3, weight: 18 },
      { value: 4, weight: 12 },
      { value: 5, weight: 10 },
    ],
    hairStyles: [
      { value: 'curto', weight: 22 },
      { value: 'degrade_fade', weight: 20 },
      { value: 'ondulado', weight: 14 },
      { value: 'topete', weight: 11 },
      { value: 'moicano', weight: 7 },
      { value: 'afro', weight: 7 },
      { value: 'dreads', weight: 5 },
      { value: 'trancas', weight: 4 },
      { value: 'mullet', weight: 3 },
      { value: 'preso', weight: 3 },
      { value: 'longo_faixa', weight: 2 },
      { value: 'calvo', weight: 2 },
    ],
    hairColors: [
      { value: HAIR_COLORS.black, weight: 46 },
      { value: HAIR_COLORS.darkBrown, weight: 26 },
      { value: HAIR_COLORS.brown, weight: 14 },
      { value: HAIR_COLORS.darkBlonde, weight: 8 },
      { value: HAIR_COLORS.blonde, weight: 6 },
    ],
    eyeColors: [
      { value: EYE_COLORS.darkBrown, weight: 50 },
      { value: EYE_COLORS.brown, weight: 24 },
      { value: EYE_COLORS.hazel, weight: 10 },
      { value: EYE_COLORS.green, weight: 8 },
      { value: EYE_COLORS.blue, weight: 8 },
    ],
    beardBoost: 0,
    tattooBoost: 0,
  },
};

type PartialAppearancePreset = Partial<Omit<Player3DAppearance, 'isGoalkeeper' | 'isCaptain'>>;

interface CuratedPresetSpec {
  aliases: string[];
  preset: PartialAppearancePreset;
}

/**
 * Catálogo curado de semelhança real (60+ atletas conhecidos) ativado exclusivamente
 * quando o nome normalizado existir no save ou DataPack privado/comunidade.
 * Na versão fictícia oficial, nenhum desses nomes existe e 100% usa o gerador determinístico.
 */
const CURATED_PRESET_SPECS: ReadonlyArray<CuratedPresetSpec> = [
  // === BRASILEIRÃO E SELEÇÃO BRASILEIRA ===
  {
    aliases: ['vinicius junior', 'vini jr', 'vinicius jr'],
    preset: {
      skinTone: 5,
      faceShape: 'oval',
      hairStyle: 'trancas',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'antebraco_dir',
      heightScale: 0.98,
    },
  },
  {
    aliases: ['neymar jr', 'neymar', 'neymar junior'],
    preset: {
      skinTone: 2,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'cavanhaque',
      eyeColor: EYE_COLORS.hazel,
      tattooStyle: 'mangas_e_pescoco',
      heightScale: 0.98,
    },
  },
  {
    aliases: ['rodrygo', 'rodrygo goes'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'antebraco_dir',
      heightScale: 0.97,
    },
  },
  {
    aliases: ['raphinha', 'raphael dias belloli'],
    preset: {
      skinTone: 2,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.98,
    },
  },
  {
    aliases: ['endrick', 'endrick felipe'],
    preset: {
      skinTone: 4,
      faceShape: 'quadrado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.96,
      shoulderWidth: 1.07,
    },
  },
  {
    aliases: ['estevao', 'estevao willian'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.98,
    },
  },
  {
    aliases: ['pedro', 'pedro guilherme'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.04,
      shoulderWidth: 1.07,
    },
  },
  {
    aliases: ['arrascaeta', 'giorgian de arrascaeta', 'de arrascaeta'],
    preset: {
      skinTone: 1,
      faceShape: 'oval',
      hairStyle: 'ondulado',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.97,
    },
  },
  {
    aliases: ['gabigol', 'gabriel barbosa'],
    preset: {
      skinTone: 3,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['bruno henrique'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'moicano',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 1.03,
    },
  },
  {
    aliases: ['gerson', 'gerson santos'],
    preset: {
      skinTone: 4,
      faceShape: 'quadrado',
      hairStyle: 'dreads',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 1.03,
      shoulderWidth: 1.08,
    },
  },
  {
    aliases: ['leo ortiz', 'leonardo ortiz'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.brown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.04,
    },
  },
  {
    aliases: ['agustin rossi', 'rossi'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'manga_esq',
      heightScale: 1.06,
      shoulderWidth: 1.11,
    },
  },
  {
    aliases: ['luiz araujo'],
    preset: {
      skinTone: 2,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.98,
    },
  },
  {
    aliases: ['de la cruz', 'nicolas de la cruz'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'mangas_e_pescoco',
      heightScale: 0.94,
    },
  },
  {
    aliases: ['weverton', 'weverton pereira'],
    preset: {
      skinTone: 3,
      faceShape: 'quadrado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.05,
      shoulderWidth: 1.1,
    },
  },
  {
    aliases: ['gustavo gomez'],
    preset: {
      skinTone: 2,
      faceShape: 'quadrado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'manga_esq',
      heightScale: 1.04,
      shoulderWidth: 1.1,
    },
  },
  {
    aliases: ['raphael veiga'],
    preset: {
      skinTone: 1,
      faceShape: 'oval',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'manga_dir',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['lucas moura'],
    preset: {
      skinTone: 2,
      faceShape: 'oval',
      hairStyle: 'calvo',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.96,
    },
  },
  {
    aliases: ['calleri', 'jonathan calleri'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'ondulado',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 1.02,
    },
  },
  {
    aliases: ['hulk', 'givanildo hulk'],
    preset: {
      skinTone: 2,
      faceShape: 'largo',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.01,
      shoulderWidth: 1.15,
    },
  },
  {
    aliases: ['paulinho', 'paulo henrique sampaio'],
    preset: {
      skinTone: 3,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['memphis depay', 'depay'],
    preset: {
      skinTone: 4,
      faceShape: 'quadrado',
      hairStyle: 'trancas',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'mangas_e_pescoco',
      heightScale: 0.99,
      shoulderWidth: 1.08,
    },
  },
  {
    aliases: ['yuri alberto'],
    preset: {
      skinTone: 1,
      faceShape: 'afilado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.brown,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'manga_esq',
      heightScale: 1.02,
    },
  },
  {
    aliases: ['garro', 'rodrigo garro'],
    preset: {
      skinTone: 1,
      faceShape: 'afilado',
      hairStyle: 'mullet',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.97,
    },
  },
  {
    aliases: ['thiago silva'],
    preset: {
      skinTone: 3,
      faceShape: 'quadrado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.02,
      shoulderWidth: 1.08,
    },
  },
  {
    aliases: ['arias', 'jhon arias'],
    preset: {
      skinTone: 4,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'antebraco_dir',
      heightScale: 0.94,
    },
  },
  {
    aliases: ['savarino', 'jefferson savarino'],
    preset: {
      skinTone: 2,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'manga_dir',
      heightScale: 0.94,
    },
  },
  {
    aliases: ['igor jesus'],
    preset: {
      skinTone: 3,
      faceShape: 'quadrado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'duas_mangas',
      heightScale: 1.0,
    },
  },
  {
    aliases: ['almada', 'thiago almada'],
    preset: {
      skinTone: 2,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'mangas_e_pescoco',
      heightScale: 0.95,
    },
  },
  {
    aliases: ['alan patrick'],
    preset: {
      skinTone: 2,
      faceShape: 'oval',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'antebraco_dir',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['borre', 'rafael borre', 'rafael santos borre'],
    preset: {
      skinTone: 4,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'manga_esq',
      heightScale: 0.97,
    },
  },
  {
    aliases: ['matheus pereira'],
    preset: {
      skinTone: 2,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.98,
    },
  },
  {
    aliases: ['alisson', 'alisson becker'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'ondulado',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'cheia',
      eyeColor: EYE_COLORS.green,
      tattooStyle: 'nenhuma',
      heightScale: 1.06,
      shoulderWidth: 1.12,
    },
  },
  {
    aliases: ['ederson', 'ederson moraes'],
    preset: {
      skinTone: 2,
      faceShape: 'quadrado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'mangas_e_pescoco',
      heightScale: 1.05,
      shoulderWidth: 1.12,
    },
  },
  {
    aliases: ['marquinhos', 'marcos aoas correa'],
    preset: {
      skinTone: 2,
      faceShape: 'afilado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 1.02,
    },
  },
  {
    aliases: ['bruno guimaraes'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 1.02,
    },
  },
  {
    aliases: ['paqueta', 'lucas paqueta'],
    preset: {
      skinTone: 2,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'manga_esq',
      heightScale: 1.0,
    },
  },

  // === ELITE MUNDIAL ===
  {
    aliases: ['kylian mbappe', 'mbappe'],
    preset: {
      skinTone: 4,
      faceShape: 'oval',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['erling haaland', 'haaland'],
    preset: {
      skinTone: 0,
      faceShape: 'quadrado',
      hairStyle: 'longo_faixa',
      hairColor: HAIR_COLORS.blonde,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.blue,
      tattooStyle: 'nenhuma',
      heightScale: 1.07,
      shoulderWidth: 1.13,
    },
  },
  {
    aliases: ['lionel messi', 'messi'],
    preset: {
      skinTone: 1,
      faceShape: 'oval',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'cheia',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'manga_dir',
      heightScale: 0.94,
    },
  },
  {
    aliases: ['cristiano ronaldo', 'cr7'],
    preset: {
      skinTone: 2,
      faceShape: 'quadrado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 1.04,
      shoulderWidth: 1.09,
    },
  },
  {
    aliases: ['jude bellingham', 'bellingham'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 1.04,
    },
  },
  {
    aliases: ['lamine yamal', 'yamal'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'dreads',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['florian wirtz', 'wirtz'],
    preset: {
      skinTone: 0,
      faceShape: 'afilado',
      hairStyle: 'ondulado',
      hairColor: HAIR_COLORS.darkBlonde,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.blue,
      tattooStyle: 'nenhuma',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['unai simon'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.brown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'nenhuma',
      heightScale: 1.05,
      shoulderWidth: 1.11,
    },
  },
  {
    aliases: ['mohamed salah', 'salah'],
    preset: {
      skinTone: 2,
      faceShape: 'oval',
      hairStyle: 'afro',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'cheia',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.97,
    },
  },
  {
    aliases: ['harry kane', 'kane'],
    preset: {
      skinTone: 0,
      faceShape: 'quadrado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBlonde,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.blue,
      tattooStyle: 'nenhuma',
      heightScale: 1.05,
      shoulderWidth: 1.09,
    },
  },
  {
    aliases: ['rodri', 'rodrigo hernandez'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'nenhuma',
      heightScale: 1.06,
      shoulderWidth: 1.1,
    },
  },
  {
    aliases: ['federico valverde', 'valverde'],
    preset: {
      skinTone: 1,
      faceShape: 'afilado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.02,
    },
  },
  {
    aliases: ['thibaut courtois', 'courtois'],
    preset: {
      skinTone: 0,
      faceShape: 'afilado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.brown,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.blue,
      tattooStyle: 'antebraco_dir',
      heightScale: 1.08,
      shoulderWidth: 1.12,
    },
  },
  {
    aliases: ['emiliano martinez', 'dibu martinez'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 1.07,
      shoulderWidth: 1.12,
    },
  },
  {
    aliases: ['lautaro martinez'],
    preset: {
      skinTone: 1,
      faceShape: 'quadrado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'por_fazer',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'duas_mangas',
      heightScale: 0.97,
    },
  },
  {
    aliases: ['julian alvarez'],
    preset: {
      skinTone: 1,
      faceShape: 'oval',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'nenhuma',
      heightScale: 0.95,
    },
  },
  {
    aliases: ['bruno fernandes'],
    preset: {
      skinTone: 1,
      faceShape: 'afilado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.brown,
      tattooStyle: 'manga_dir',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['jamal musiala', 'musiala'],
    preset: {
      skinTone: 3,
      faceShape: 'afilado',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 1.02,
    },
  },
  {
    aliases: ['bukayo saka', 'saka'],
    preset: {
      skinTone: 5,
      faceShape: 'oval',
      hairStyle: 'degrade_fade',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 0.99,
    },
  },
  {
    aliases: ['cole palmer', 'palmer'],
    preset: {
      skinTone: 0,
      faceShape: 'afilado',
      hairStyle: 'curto',
      hairColor: HAIR_COLORS.darkBlonde,
      beardStyle: 'nenhuma',
      eyeColor: EYE_COLORS.blue,
      tattooStyle: 'nenhuma',
      heightScale: 1.04,
    },
  },
  {
    aliases: ['virgil van dijk', 'van dijk'],
    preset: {
      skinTone: 3,
      faceShape: 'quadrado',
      hairStyle: 'preso',
      hairColor: HAIR_COLORS.black,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.darkBrown,
      tattooStyle: 'nenhuma',
      heightScale: 1.07,
      shoulderWidth: 1.14,
    },
  },
  {
    aliases: ['robert lewandowski', 'lewandowski'],
    preset: {
      skinTone: 0,
      faceShape: 'quadrado',
      hairStyle: 'topete',
      hairColor: HAIR_COLORS.darkBrown,
      beardStyle: 'curta',
      eyeColor: EYE_COLORS.blue,
      tattooStyle: 'nenhuma',
      heightScale: 1.03,
      shoulderWidth: 1.08,
    },
  },
];

const KNOWN_ARCHETYPE_PRESETS: Record<string, PartialAppearancePreset> = {};
for (const entry of CURATED_PRESET_SPECS) {
  for (const alias of entry.aliases) {
    KNOWN_ARCHETYPE_PRESETS[alias] = entry.preset;
  }
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function hashFnv1a(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createDeterministicStream(seed: number): () => number {
  let state = seed >>> 0 || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(options: ReadonlyArray<WeightedOption<T>>, roll: number): T {
  const total = options.reduce((sum, opt) => sum + opt.weight, 0);
  let target = roll * total;
  for (const opt of options) {
    target -= opt.weight;
    if (target <= 0) return opt.value;
  }
  return options[options.length - 1].value;
}

function resolveNationalityGroup(nationality?: string): NationalityGroup {
  if (!nationality) return 'global';
  const norm = normalizeText(nationality);

  if (norm === 'brasil' || norm === 'brazil') return 'brasil';
  if (
    norm === 'argentina' ||
    norm === 'uruguai' ||
    norm === 'uruguay' ||
    norm === 'chile' ||
    norm === 'paraguai' ||
    norm === 'paraguay'
  ) {
    return 'sul_cone';
  }
  if (
    norm === 'colombia' ||
    norm === 'equador' ||
    norm === 'ecuador' ||
    norm === 'venezuela' ||
    norm === 'peru' ||
    norm === 'bolivia' ||
    norm === 'panama' ||
    norm === 'mexico'
  ) {
    return 'sul_andino_caribe';
  }
  if (
    norm === 'espanha' ||
    norm === 'spain' ||
    norm === 'portugal' ||
    norm === 'italia' ||
    norm === 'italy' ||
    norm === 'grecia' ||
    norm === 'turquia'
  ) {
    return 'mediterraneo';
  }
  if (norm === 'franca' || norm === 'france') {
    return 'franca';
  }
  if (
    norm === 'alemanha' ||
    norm === 'germany' ||
    norm === 'inglaterra' ||
    norm === 'england' ||
    norm === 'holanda' ||
    norm === 'paises baixos' ||
    norm === 'netherlands' ||
    norm === 'belgica' ||
    norm === 'belgium' ||
    norm === 'noruega' ||
    norm === 'norway' ||
    norm === 'suecia' ||
    norm === 'dinamarca' ||
    norm === 'polonia' ||
    norm === 'croacia' ||
    norm === 'austria' ||
    norm === 'suica' ||
    norm === 'escocia' ||
    norm === 'irlanda' ||
    norm === 'pais de gales'
  ) {
    return 'norte_europa';
  }
  if (
    norm === 'angola' ||
    norm === 'nigeria' ||
    norm === 'senegal' ||
    norm === 'costa do marfim' ||
    norm === 'camaroes' ||
    norm === 'gana' ||
    norm === 'mali' ||
    norm === 'africa do sul' ||
    norm === 'cabo verde' ||
    norm === 'mocambique' ||
    norm === 'guine-bissau'
  ) {
    return 'africa_subsaariana';
  }
  if (
    norm === 'egito' ||
    norm === 'egypt' ||
    norm === 'marrocos' ||
    norm === 'argelia' ||
    norm === 'tunisia' ||
    norm === 'arabia saudita' ||
    norm === 'ira'
  ) {
    return 'norte_africa_oriente';
  }
  if (
    norm === 'japao' ||
    norm === 'japan' ||
    norm === 'coreia do sul' ||
    norm === 'south korea' ||
    norm === 'china'
  ) {
    return 'leste_asiatico';
  }
  return 'global';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function resolvePlayer3DAppearance(player: PlayerAppearanceInput): Player3DAppearance {
  const seed = hashFnv1a(`${player.id}::${player.name}`);
  const tattooSeed = hashFnv1a(`${player.id}::tattoo::${player.name}`);
  const next = createDeterministicStream(seed);

  const group = resolveNationalityGroup(player.nationality);
  const profile = REGIONAL_PROFILES[group];
  const age = player.age ?? 25;
  const pos = (player.position ?? 'CM').toUpperCase();
  const isGoalkeeper = pos === 'GK';

  const skinTone = pickWeighted(profile.skinTones, next());
  const faceShape = pickWeighted<PlayerFaceShape>(
    [
      { value: 'oval', weight: 40 },
      { value: 'quadrado', weight: pos === 'CB' || pos === 'GK' ? 34 : 24 },
      { value: 'afilado', weight: pos === 'LW' || pos === 'RW' || pos === 'AM' ? 32 : 22 },
      { value: 'largo', weight: pos === 'CB' || pos === 'GK' || pos === 'ST' || pos === 'DM' ? 18 : 12 },
    ],
    next()
  );

  // Cabelo com ajuste por idade (mais velhos têm maior chance de calvície e fios grisalhos)
  const hairRoll = next();
  const baldChance = age >= 36 ? 0.26 : age >= 32 ? 0.13 : age >= 28 ? 0.05 : 0.01;
  let hairStyle: PlayerHairStyle =
    hairRoll < baldChance ? 'calvo' : pickWeighted(profile.hairStyles, next());

  // Se o tom de pele for 4 ou 5, evitar cabelo loiro artificial salvo exceção estilizada rara
  let hairColor = pickWeighted(profile.hairColors, next());
  if (skinTone >= 4 && (hairColor === HAIR_COLORS.blonde || hairColor === HAIR_COLORS.red)) {
    hairColor = next() < 0.08 ? HAIR_COLORS.blonde : HAIR_COLORS.black;
  }
  const grayRoll = next();
  if (age >= 37 && grayRoll < 0.35) {
    hairColor = HAIR_COLORS.gray;
  } else if (age >= 33 && grayRoll < 0.14) {
    hairColor = HAIR_COLORS.gray;
  }

  // Barba coerente com idade e perfil regional
  const beardRoll = next();
  const baseBeardProb =
    age <= 19 ? 0.08 : age <= 22 ? 0.26 : age <= 27 ? 0.5 : age <= 32 ? 0.66 : 0.74;
  const effectiveBeardProb = clamp(baseBeardProb + profile.beardBoost, 0.04, 0.9);
  let beardStyle: PlayerBeardStyle = 'nenhuma';
  if (beardRoll < effectiveBeardProb) {
    beardStyle = pickWeighted<PlayerBeardStyle>(
      [
        { value: 'por_fazer', weight: age <= 25 ? 36 : 24 },
        { value: 'curta', weight: 40 },
        { value: 'cheia', weight: age >= 28 ? 26 : 12 },
        { value: 'cavanhaque', weight: age <= 26 ? 18 : 12 },
      ],
      next()
    );
  }

  // Olhos coerentes com perfil regional e tom de pele
  let eyeColor = pickWeighted(profile.eyeColors, next());
  if (skinTone >= 4 && (eyeColor === EYE_COLORS.blue || eyeColor === EYE_COLORS.green)) {
    eyeColor = next() < 0.05 ? eyeColor : EYE_COLORS.darkBrown;
  }

  // Tatuagens determinísticas coerentes com idade, posição e região (~35% na média geral)
  const tattooRoll = next();
  const ageTattooBase =
    age <= 18 ? 0.12 : age <= 21 ? 0.24 : age <= 26 ? 0.35 : age <= 31 ? 0.39 : 0.32;
  const posTattooDelta =
    pos === 'LW' || pos === 'RW' || pos === 'ST' || pos === 'AM'
      ? 0.05
      : pos === 'GK'
        ? -0.04
        : 0;
  const effectiveTattooProb = clamp(ageTattooBase + posTattooDelta + profile.tattooBoost, 0.04, 0.72);
  let tattooStyle: PlayerTattooStyle = 'nenhuma';
  if (tattooRoll < effectiveTattooProb) {
    tattooStyle = pickWeighted<PlayerTattooStyle>(
      [
        { value: 'antebraco_dir', weight: 32 },
        { value: 'manga_esq', weight: 22 },
        { value: 'manga_dir', weight: 20 },
        { value: 'duas_mangas', weight: 18 },
        { value: 'mangas_e_pescoco', weight: age >= 21 ? 8 : 3 },
      ],
      next()
    );
  }

  // Proporções faciais e corporais coerentes com posição e altura
  const faceShapeWidthDelta =
    faceShape === 'largo'
      ? 0.05
      : faceShape === 'quadrado'
        ? 0.03
        : faceShape === 'afilado'
          ? -0.03
          : 0;
  const faceWidth = round2(clamp(0.93 + next() * 0.14 + faceShapeWidthDelta, 0.9, 1.12));
  const headHeight = round2(clamp(0.95 + next() * 0.1, 0.92, 1.08));

  const posShoulderDelta =
    pos === 'GK'
      ? 0.07
      : pos === 'CB'
        ? 0.06
        : pos === 'DM' || pos === 'ST'
          ? 0.03
          : pos === 'LW' || pos === 'RW' || pos === 'AM'
            ? -0.02
            : 0;
  const heightShoulderDelta =
    typeof player.heightCm === 'number' && Number.isFinite(player.heightCm)
      ? clamp((player.heightCm - 180) * 0.0022, -0.04, 0.05)
      : 0;
  const shoulderWidth = round2(
    clamp(0.96 + next() * 0.08 + posShoulderDelta + heightShoulderDelta, 0.9, 1.18)
  );

  // Escala de altura corporal (0.94..1.08) coerente com heightCm ou posição
  const heightNoise = next();
  const posHeightBase =
    pos === 'GK'
      ? 1.05
      : pos === 'CB'
        ? 1.03
        : pos === 'ST' || pos === 'DM'
          ? 1.01
          : pos === 'LW' || pos === 'RW' || pos === 'AM'
            ? 0.97
            : 1.0;
  const heightScale =
    typeof player.heightCm === 'number' && Number.isFinite(player.heightCm)
      ? round2(clamp(1 + (player.heightCm - 180) * 0.0045, 0.94, 1.08))
      : round2(clamp(posHeightBase + (heightNoise - 0.5) * 0.06, 0.94, 1.08));

  // Aplica preset opcional caso corresponda a arquétipo conhecido da base privada
  const preset = KNOWN_ARCHETYPE_PRESETS[normalizeText(player.name)];
  if (preset) {
    hairStyle = preset.hairStyle ?? hairStyle;
    hairColor = preset.hairColor ?? hairColor;
    beardStyle = preset.beardStyle ?? beardStyle;
    eyeColor = preset.eyeColor ?? eyeColor;
    tattooStyle = preset.tattooStyle ?? tattooStyle;
  }

  const baseAppearance: Player3DAppearance = {
    skinTone: preset?.skinTone ?? skinTone,
    faceShape: preset?.faceShape ?? faceShape,
    hairStyle,
    hairColor,
    beardStyle,
    eyeColor,
    faceWidth: preset?.faceWidth ?? faceWidth,
    headHeight: preset?.headHeight ?? headHeight,
    shoulderWidth: preset?.shoulderWidth ?? shoulderWidth,
    tattooStyle,
    heightScale: preset?.heightScale ?? heightScale,
    tattooSeed: preset?.tattooSeed ?? tattooSeed,
    isGoalkeeper,
  };

  if (player.isCaptain !== undefined) {
    baseAppearance.isCaptain = player.isCaptain;
  }

  // Override explícito (ex.: DataPacks da comunidade ou base privada customizada)
  const override = player.appearance;
  if (!override) {
    return baseAppearance;
  }

  const merged: Player3DAppearance = {
    skinTone: override.skinTone ?? baseAppearance.skinTone,
    faceShape: override.faceShape ?? baseAppearance.faceShape,
    hairStyle: override.hairStyle ?? baseAppearance.hairStyle,
    hairColor: override.hairColor ?? baseAppearance.hairColor,
    beardStyle: override.beardStyle ?? baseAppearance.beardStyle,
    eyeColor: override.eyeColor ?? baseAppearance.eyeColor,
    faceWidth: override.faceWidth ?? baseAppearance.faceWidth,
    headHeight: override.headHeight ?? baseAppearance.headHeight,
    shoulderWidth: override.shoulderWidth ?? baseAppearance.shoulderWidth,
    tattooStyle: override.tattooStyle ?? baseAppearance.tattooStyle,
    heightScale:
      override.heightScale !== undefined
        ? round2(clamp(override.heightScale, 0.94, 1.08))
        : baseAppearance.heightScale,
    tattooSeed: override.tattooSeed ?? baseAppearance.tattooSeed,
    isGoalkeeper: override.isGoalkeeper ?? baseAppearance.isGoalkeeper,
  };

  const resolvedCaptain = override.isCaptain ?? baseAppearance.isCaptain;
  if (resolvedCaptain !== undefined) {
    merged.isCaptain = resolvedCaptain;
  }

  return merged;
}
