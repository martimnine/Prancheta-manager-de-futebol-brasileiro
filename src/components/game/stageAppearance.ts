import type { ClothUniforms } from '../../3d/stylizedPbrTextures';
import type { CoachAppearance } from '../../game/types';
import type { PortraitAppearance } from './PortraitAvatar';

export type StageCharacterAppearance = PortraitAppearance &
  Partial<
    Pick<
      CoachAppearance,
      'faceWidth' | 'headHeight' | 'shoulderWidth' | 'glasses' | 'tattooStyle' | 'outfitColor' | 'accentColor'
    >
  >;

export type PressStageCameraShot = 'speaker' | 'coach';

export type StageActionCue = 'idle' | 'talk' | 'sign' | 'nod' | 'enter';

export interface PressConference3DStageProps {
  clubPrimary: string;
  clubSecondary?: string;
  clubShortName: string;
  clubName?: string;
  modeKind?: 'press' | 'scene';
  sceneMode?: 'press' | 'signing' | 'farewell' | 'conversation';
  actionCue?: StageActionCue;
  cameraShot: PressStageCameraShot;
  coachSeed?: string | number;
  coachAppearance?: StageCharacterAppearance;
  interlocutorSeed?: string | number;
  interlocutorRole?: 'president' | 'reporter' | 'player';
  speakerRole?: 'president' | 'reporter' | 'player';
  interlocutorAppearance?: StageCharacterAppearance;
  triggerFlashKey?: string;
  onWebGLError?: () => void;
  className?: string;
}

export type Player3DHairStyle =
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

export type Player3DBeardStyle =
  | 'nenhuma'
  | 'por_fazer'
  | 'curta'
  | 'cheia'
  | 'cavanhaque';

export type Player3DTattooStyle =
  | 'nenhuma'
  | 'antebraco_dir'
  | 'manga_esq'
  | 'manga_dir'
  | 'duas_mangas'
  | 'mangas_e_pescoco';

export interface Player3DAppearanceOptions {
  clubSecondary?: string;
  clubHint?: {
    id?: string;
    name?: string;
    shortName?: string;
    badgePattern?: string;
  };
  isGoalkeeper?: boolean;
  isCaptain?: boolean;
  shirtNumber?: number;
  hairStyleOverride?: Player3DHairStyle | string;
  beardStyleOverride?: Player3DBeardStyle | string;
  faceShapeOverride?: 'oval' | 'quadrado' | 'afilado' | string;
  heightScale?: number;
  tattooStyle?: Player3DTattooStyle | string;
  tattooSeed?: number;
  interlocutorSeed?: string | number;
  clothUniforms?: ClothUniforms;
  humanizedTestMode?: boolean;
  playerAge?: number;
  heightCm?: number;
  weightKg?: number;
  position?: string;
}

export type NegotiationMood = 'neutral' | 'thinking' | 'accepted' | 'rejected';

export interface Negotiation3DStageProps {
  negotiationMood: NegotiationMood;
  actionCue?: StageActionCue;
  clubPrimary?: string;
  sellerClubPrimary?: string;
  coachSeed?: string | number;
  coachAppearance?: StageCharacterAppearance;
  sellerSeed?: string | number;
  economyMode?: boolean;
  className?: string;
}

export interface ResolvedCharacterStyle {
  skinHex: string;
  faceShape: 'oval' | 'quadrado' | 'afilado';
  hairStyle: 'curto' | 'moicano' | 'calvo' | 'ondulado' | 'preso';
  hairColor: string;
  beardStyle: 'nenhuma' | 'curta' | 'cheia' | 'cavanhaque';
  eyeStyle: 'normal' | 'focado' | 'largo';
  eyeColor: string;
  mouthStyle: 'serio' | 'confiante' | 'sorriso';
  bodyType: 'atletico' | 'medio' | 'forte';
  outfit: 'agasalho' | 'terno' | 'polo' | 'camisa';
  faceWidth: number;
  headHeight: number;
  shoulderWidth: number;
  glasses: 'nenhum' | 'executivo' | 'esportivo';
  tattooStyle: 'nenhuma' | 'antebraco_dir' | 'manga_esq' | 'manga_dir' | 'duas_mangas' | 'mangas_e_pescoco';
  tattooSeed: number;
  outfitColor?: string;
  accentColor?: string;
}

const SKIN_TONES = [
  '#F1C6A6',
  '#E2AF89',
  '#CE9267',
  '#B17349',
  '#8B5334',
  '#623A24',
] as const;

const HAIR_COLORS = [
  '#181B22',
  '#2E1F17',
  '#553724',
  '#86623F',
  '#7A8390',
  '#6E3622',
] as const;

const EYE_COLORS = [
  '#2E1D14',
  '#5E4226',
  '#855C28',
  '#356649',
  '#3B6B94',
  '#4B5D70',
] as const;

const FACE_SHAPES = ['oval', 'quadrado', 'afilado'] as const;
const BEARD_STYLES = ['nenhuma', 'curta', 'cheia', 'cavanhaque'] as const;
const EYE_STYLES = ['normal', 'focado', 'largo'] as const;
const MOUTH_STYLES = ['serio', 'confiante', 'sorriso'] as const;
const BODY_TYPES = ['atletico', 'medio', 'forte'] as const;

let cachedWebGLSupport: boolean | null = null;

export function isWebGLAvailable(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGLSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = Boolean(gl);
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

export function hashSeed(input: string | number): number {
  const s = String(input);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [29, 78, 216];
}

export function mixHexCss(hexA: string, hexB: string, weightA: number): string {
  const [r1, g1, b1] = parseHexToRgb(hexA);
  const [r2, g2, b2] = parseHexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(r1 * w + r2 * (1 - w));
  const g = Math.round(g1 * w + g2 * (1 - w));
  const b = Math.round(b1 * w + b2 * (1 - w));
  return `rgb(${r}, ${g}, ${b})`;
}

export function clampRange(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function resolvePlayerAppearanceByMeta(
  name?: string,
  nationality?: string,
  seed?: string | number,
): StageCharacterAppearance {
  const norm = (val?: string) =>
    (val ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const nat = norm(nationality);
  const fullName = norm(name);
  const h = hashSeed(seed ?? `${fullName}|${nat || 'br'}`);
  const h2 = hashSeed(`${seed ?? fullName}-hair-meta`);

  const pick = <T,>(arr: readonly T[], hashVal: number): T =>
    arr[hashVal % arr.length];

  const isSubSaharan =
    /(niger|senegal|gana|ghana|camar|cameroon|costa do marfim|ivory|cote d|angola|mocambique|mozambique|cabo verde|guine|mali|congo|africa do sul|south africa|kenya|quenia|togo|benin|burkina|gabao|gabon|zambia|zimbabwe|gambia|burundi|ruanda|etiopia)/.test(
      nat,
    ) ||
    (!nat &&
      /\b(diallo|koulibaly|osimhen|traore|mendy|camara|ndiaye|sarr|mane|kante|ndidi|iwobi|balde|fofana|sangare|bakayoko|toure|keita|kone|cisse|diouf|mensah|boateng|partey|kudus|aboubakar|onana|zaha)\b/.test(
        fullName,
      ));

  if (isSubSaharan) {
    return {
      outfit: 'camisa',
      skinTone: pick([4, 5, 4, 5, 3] as const, h),
      hairColor: pick(['#181B22', '#181B22', '#2E1F17'] as const, h2),
      hairStyle: pick(['curto', 'moicano', 'curto', 'preso'] as const, h2 >>> 3),
    };
  }

  const isEastAsia =
    /(japao|japan|coreia|korea|china|tailandia|thailand|vietna|vietnam|indonesia|filipinas|taiwan|singapura)/.test(
      nat,
    ) ||
    (!nat &&
      /\b(tanaka|sato|suzuki|takahashi|watanabe|nakamura|yamamoto|kobayashi|mitoma|kubo|endo|kamada|kim|park|lee|son|hwang|cho|kang|chen|wang|li|zhang|wu|liu)\b/.test(
        fullName,
      ));

  if (isEastAsia) {
    return {
      outfit: 'camisa',
      skinTone: pick([1, 2, 1, 0, 2] as const, h),
      hairColor: pick(['#181B22', '#181B22', '#2E1F17'] as const, h2),
      hairStyle: pick(['curto', 'ondulado', 'curto'] as const, h2 >>> 3),
    };
  }

  const isMena =
    /(marrocos|morocco|egito|egypt|argelia|algeria|tunisia|arabia|saudi|qatar|catar|emirados|ira|iran|turquia|turkey|iraque|jordania|libano)/.test(
      nat,
    ) ||
    (!nat &&
      /\b(hakimi|ziyech|mahrez|salah|elneny|mazraoui|amrabat|bounou|ennedy|en-nesyri|yilmaz|demir|calhanoglu|guler|al-)\b/.test(
        fullName,
      ));

  if (isMena) {
    return {
      outfit: 'camisa',
      skinTone: pick([2, 3, 2, 1, 3] as const, h),
      hairColor: pick(['#181B22', '#2E1F17', '#181B22'] as const, h2),
      hairStyle: pick(['curto', 'ondulado', 'curto'] as const, h2 >>> 3),
    };
  }

  const isNorthEastEurope =
    /(alemanha|germany|holanda|netherlands|paises baixos|inglaterra|england|escocia|scotland|irlanda|ireland|gales|wales|suica|switzerland|austria|suecia|sweden|noruega|norway|dinamarca|denmark|finlandia|finland|islandia|polonia|poland|russia|ucrania|ukraine|croacia|croatia|servia|serbia|tcheca|czech|eslovaquia|eslovenia|belgica|belgium|hungria|romenia|bulgaria|bosnia|montenegro)/.test(
      nat,
    ) ||
    (!nat &&
      /\b(muller|mueller|schmidt|weber|wagner|becker|hoffmann|kimmich|havertz|wirtz|musiala|hansen|jensen|nielsen|eriksen|haaland|odegaard|ibrahimovic|lindstrom|kowalski|lewandowski|zielinski|modric|kovacic|vlahovic|mitrovic|van dijk|de jong|dejong|depay|kane|foden|palmer|rice|smith|taylor|wilson|brown|clark)\b/.test(
        fullName,
      ));

  if (isNorthEastEurope) {
    return {
      outfit: 'camisa',
      skinTone: pick([0, 1, 0, 1, 2] as const, h),
      hairColor: pick(['#86623F', '#553724', '#2E1F17', '#86623F', '#6E3622'] as const, h2),
      hairStyle: pick(['curto', 'ondulado', 'curto', 'moicano'] as const, h2 >>> 3),
    };
  }

  if (/(franca|france)/.test(nat)) {
    return {
      outfit: 'camisa',
      skinTone: pick([0, 1, 2, 4, 1, 3, 5] as const, h),
      hairColor: pick(['#181B22', '#2E1F17', '#553724', '#86623F'] as const, h2),
      hairStyle: pick(['curto', 'moicano', 'ondulado', 'curto'] as const, h2 >>> 3),
    };
  }

  if (/(portugal|espanha|spain|italia|italy|grecia|greece)/.test(nat)) {
    return {
      outfit: 'camisa',
      skinTone: pick([0, 1, 1, 2, 1] as const, h),
      hairColor: pick(['#2E1F17', '#181B22', '#553724', '#86623F'] as const, h2),
      hairStyle: pick(['curto', 'ondulado', 'curto'] as const, h2 >>> 3),
    };
  }

  if (/(argentin|uruguai|uruguay|chile|paraguai|paraguay)/.test(nat)) {
    return {
      outfit: 'camisa',
      skinTone: pick([0, 1, 1, 2, 2] as const, h),
      hairColor: pick(['#181B22', '#2E1F17', '#553724', '#86623F'] as const, h2),
      hairStyle: pick(['curto', 'ondulado', 'curto', 'moicano'] as const, h2 >>> 3),
    };
  }

  if (/(jamaica|equador|ecuador|panama|haiti|trinidad)/.test(nat)) {
    return {
      outfit: 'camisa',
      skinTone: pick([3, 4, 5, 3, 4] as const, h),
      hairColor: pick(['#181B22', '#181B22', '#2E1F17'] as const, h2),
      hairStyle: pick(['curto', 'moicano', 'preso'] as const, h2 >>> 3),
    };
  }

  if (/(colombia|venezuela|peru|bolivia|mexico|estados unidos|eua|usa|canada|costa rica|honduras)/.test(nat)) {
    return {
      outfit: 'camisa',
      skinTone: pick([1, 2, 3, 2, 3, 4] as const, h),
      hairColor: pick(['#181B22', '#2E1F17', '#181B22', '#553724'] as const, h2),
      hairStyle: pick(['curto', 'ondulado', 'moicano', 'curto'] as const, h2 >>> 3),
    };
  }

  return {
    outfit: 'camisa',
    skinTone: pick([1, 2, 3, 4, 2, 3, 1, 5] as const, h),
    hairColor: pick(['#181B22', '#2E1F17', '#181B22', '#553724', '#86623F'] as const, h2),
    hairStyle: pick(['curto', 'moicano', 'ondulado', 'curto', 'preso'] as const, h2 >>> 3),
  };
}

export function resolveCharacterStyle(
  seed: string | number,
  appearance?: StageCharacterAppearance,
): ResolvedCharacterStyle {
  const h = hashSeed(seed);
  const h2 = hashSeed(`${seed}-3d-stage`);

  const skinIdx =
    appearance?.skinTone !== undefined
      ? Math.abs(Math.floor(appearance.skinTone)) % SKIN_TONES.length
      : h % SKIN_TONES.length;

  const hairStyle =
    appearance?.hairStyle ??
    (() => {
      const roll = (h >>> 6) % 10;
      if (roll < 4) return 'curto';
      if (roll < 6) return 'ondulado';
      if (roll < 8) return 'moicano';
      if (roll === 8) return 'preso';
      return 'calvo';
    })();

  const beardStyle =
    appearance?.beardStyle ??
    (() => {
      const roll = (h >>> 13) % 10;
      if (roll < 5) return 'nenhuma';
      if (roll < 8) return 'curta';
      if (roll === 8) return 'cavanhaque';
      return 'cheia';
    })();

  return {
    skinHex: SKIN_TONES[skinIdx] ?? SKIN_TONES[1],
    faceShape: appearance?.faceShape ?? FACE_SHAPES[(h >>> 3) % FACE_SHAPES.length] ?? 'oval',
    hairStyle,
    hairColor:
      appearance?.hairColor ?? HAIR_COLORS[(h >>> 10) % HAIR_COLORS.length] ?? '#1C1917',
    beardStyle,
    eyeStyle: appearance?.eyeStyle ?? EYE_STYLES[(h2 >>> 2) % EYE_STYLES.length] ?? 'normal',
    eyeColor: appearance?.eyeColor ?? EYE_COLORS[(h2 >>> 5) % EYE_COLORS.length] ?? '#3B2F2F',
    mouthStyle:
      appearance?.mouthStyle ?? MOUTH_STYLES[(h2 >>> 8) % MOUTH_STYLES.length] ?? 'confiante',
    bodyType: appearance?.bodyType ?? BODY_TYPES[(h2 >>> 11) % BODY_TYPES.length] ?? 'medio',
    outfit: appearance?.outfit ?? 'terno',
    faceWidth: clampRange(appearance?.faceWidth, 0.86, 1.16, 1.0),
    headHeight: clampRange(appearance?.headHeight, 0.9, 1.12, 1.0),
    shoulderWidth: clampRange(appearance?.shoulderWidth, 0.86, 1.18, 1.0),
    glasses: appearance?.glasses ?? 'nenhum',
    tattooStyle: appearance?.tattooStyle ?? 'nenhuma',
    tattooSeed: h,
    outfitColor: appearance?.outfitColor?.trim() || undefined,
    accentColor: appearance?.accentColor?.trim() || undefined,
  };
}

export function resolveGoalkeeperKitColors(clubPrimary: string): {
  primary: string;
  secondary: string;
  shorts: string;
} {
  const [r, g, b] = parseHexToRgb(clubPrimary || '#1D4ED8');
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const isGreenDominant = g > r + 24 && g > b + 20;
  const isYellowOrOrange = r > 185 && g > 120 && b < 110;
  const isRedDominant = r > g + 35 && r > b + 35;
  const isLowSaturation = max - min < 28;

  if (isGreenDominant) {
    return { primary: '#EA580C', secondary: '#1E1B4B', shorts: '#18181B' };
  }
  if (isYellowOrOrange) {
    return { primary: '#0F766E', secondary: '#CCFBF1', shorts: '#0F172A' };
  }
  if (isRedDominant) {
    return { primary: '#10B981', secondary: '#064E3B', shorts: '#0F172A' };
  }
  if (isLowSaturation) {
    return { primary: '#0EA5E9', secondary: '#0C4A6E', shorts: '#0F172A' };
  }
  return { primary: '#EAB308', secondary: '#1E293B', shorts: '#111827' };
}
