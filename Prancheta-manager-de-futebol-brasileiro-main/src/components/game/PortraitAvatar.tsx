import { useId } from 'react';

export interface PortraitAppearance {
  skinTone?: number;
  faceShape?: 'oval' | 'quadrado' | 'afilado';
  hairStyle?: 'curto' | 'moicano' | 'calvo' | 'ondulado' | 'preso';
  hairColor?: string;
  beardStyle?: 'nenhuma' | 'curta' | 'cheia' | 'cavanhaque';
  eyeStyle?: 'normal' | 'focado' | 'largo';
  eyeColor?: string;
  mouthStyle?: 'serio' | 'confiante' | 'sorriso';
  bodyType?: 'atletico' | 'medio' | 'forte';
  outfit?: 'agasalho' | 'terno' | 'polo' | 'camisa';
  tattooStyle?: 'nenhuma' | 'antebraco_dir' | 'manga_esq' | 'manga_dir' | 'duas_mangas' | 'mangas_e_pescoco';
}

export interface PortraitAvatarProps {
  seed: string | number;
  name?: string;
  accentColor?: string;
  size?: number;
  appearance?: PortraitAppearance;
}

interface SkinPalette {
  highlight: string;
  base: string;
  midShadow: string;
  deepShadow: string;
  lip: string;
  blush: string;
}

const SKIN_PALETTES: readonly SkinPalette[] = [
  {
    highlight: '#FBE0CB',
    base: '#F1C6A6',
    midShadow: '#D79E78',
    deepShadow: '#AC7351',
    lip: '#C27A67',
    blush: '#E49482',
  },
  {
    highlight: '#F3CCA9',
    base: '#E2AF89',
    midShadow: '#C48A61',
    deepShadow: '#98613E',
    lip: '#B26C59',
    blush: '#D68670',
  },
  {
    highlight: '#E3B087',
    base: '#CE9267',
    midShadow: '#AB6E46',
    deepShadow: '#7E4A2B',
    lip: '#9B5B48',
    blush: '#BF735B',
  },
  {
    highlight: '#C98E64',
    base: '#B17349',
    midShadow: '#8B5330',
    deepShadow: '#62371E',
    lip: '#814839',
    blush: '#9E5A44',
  },
  {
    highlight: '#A56C4A',
    base: '#8B5334',
    midShadow: '#693B22',
    deepShadow: '#462514',
    lip: '#69392C',
    blush: '#7E4534',
  },
  {
    highlight: '#7C4E35',
    base: '#623A24',
    midShadow: '#472716',
    deepShadow: '#2E170C',
    lip: '#4F2A20',
    blush: '#5C3124',
  },
];

const HAIR_COLORS = ['#181B22', '#2E1F17', '#553724', '#86623F', '#7A8390', '#6E3622'] as const;
const EYE_COLORS = ['#2E1D14', '#5E4226', '#855C28', '#356649', '#3B6B94', '#4B5D70'] as const;
const FACE_SHAPES = ['oval', 'quadrado', 'afilado'] as const;
const HAIR_STYLES = ['curto', 'moicano', 'calvo', 'ondulado', 'preso'] as const;
const BEARD_STYLES = ['nenhuma', 'curta', 'cheia', 'cavanhaque'] as const;
const EYE_STYLES = ['normal', 'focado', 'largo'] as const;
const MOUTH_STYLES = ['serio', 'confiante', 'sorriso'] as const;
const BODY_TYPES = ['atletico', 'medio', 'forte'] as const;

function hashSeed(input: string | number): number {
  const s = String(input);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shadeHex(hex: string | undefined, amount: number): string {
  if (!hex || typeof hex !== 'string') return '#1E293B';
  const cleaned = hex.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(cleaned);
  if (!match) return cleaned || '#1E293B';
  let raw = match[1];
  if (raw.length === 3) {
    raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  }
  const num = parseInt(raw, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) + 255 * amount);
  const g = clamp(((num >> 8) & 255) + 255 * amount);
  const b = clamp((num & 255) + 255 * amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function getFacePath(shape: 'oval' | 'quadrado' | 'afilado'): string {
  switch (shape) {
    case 'quadrado':
      return 'M37.5 41 C37.5 26, 46 21, 60 21 C74 21, 82.5 26, 82.5 41 L82 59 C81.5 68.5, 76.5 74.5, 69 77.2 C65 78.7, 55 78.7, 51 77.2 C43.5 74.5, 38.5 68.5, 38 59 Z';
    case 'afilado':
      return 'M39 42 C39 26.5, 47.5 21, 60 21 C72.5 21, 81 26.5, 81 42 L79.5 58 C78 67, 71.5 74.5, 63.5 78.5 C61.2 79.6, 58.8 79.6, 56.5 78.5 C48.5 74.5, 42 67, 40.5 58 Z';
    case 'oval':
    default:
      return 'M38 42 C38 26, 46.5 21, 60 21 C73.5 21, 82 26, 82 42 L81 58 C80 68.5, 72.5 76.5, 63.8 78.6 C61.3 79.2, 58.7 79.2, 56.2 78.6 C47.5 76.5, 40 68.5, 39 58 Z';
  }
}

export function PortraitAvatar({
  seed,
  name,
  accentColor = '#157A3A',
  size = 48,
  appearance,
}: PortraitAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const h = hashSeed(seed);
  const h2 = hashSeed(`${seed}-studio-25d`);

  // Resolve appearance deterministically from seed when not provided
  const skinIndex =
    appearance?.skinTone !== undefined
      ? Math.abs(Math.floor(appearance.skinTone)) % SKIN_PALETTES.length
      : h % SKIN_PALETTES.length;
  const skin = SKIN_PALETTES[skinIndex];

  const faceShape = appearance?.faceShape ?? FACE_SHAPES[(h >>> 3) % FACE_SHAPES.length];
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
  const hairColor = appearance?.hairColor ?? HAIR_COLORS[(h >>> 10) % HAIR_COLORS.length] ?? '#1C1917';
  const beardStyle =
    appearance?.beardStyle ??
    (() => {
      const roll = (h >>> 13) % 10;
      if (roll < 5) return 'nenhuma';
      if (roll < 8) return 'curta';
      if (roll === 8) return 'cavanhaque';
      return 'cheia';
    })();
  const eyeStyle = appearance?.eyeStyle ?? EYE_STYLES[(h2 >>> 2) % EYE_STYLES.length] ?? 'normal';
  const eyeColor = appearance?.eyeColor ?? EYE_COLORS[(h2 >>> 5) % EYE_COLORS.length] ?? '#3B2F2F';
  const mouthStyle = appearance?.mouthStyle ?? MOUTH_STYLES[(h2 >>> 8) % MOUTH_STYLES.length] ?? 'confiante';
  const bodyType = appearance?.bodyType ?? BODY_TYPES[(h2 >>> 11) % BODY_TYPES.length] ?? 'medio';
  const outfit = appearance?.outfit ?? 'camisa';

  // Derived color tones for 2.5D lighting
  const hairLight = shadeHex(hairColor, 0.16);
  const hairDark = shadeHex(hairColor, -0.18);
  const accentLight = shadeHex(accentColor, 0.14);
  const accentDark = shadeHex(accentColor, -0.2);
  const accentDeep = shadeHex(accentColor, -0.34);
  const eyeDark = shadeHex(eyeColor, -0.25);

  const facePath = getFacePath(faceShape);

  // Body geometry by bodyType
  const neckHalfW = bodyType === 'forte' ? 12.2 : bodyType === 'atletico' ? 10.6 : 11.2;
  const shoulderPath =
    bodyType === 'forte'
      ? 'M5 120 C8 97, 21 89, 44 85.5 L76 85.5 C99 89, 112 97, 115 120 Z'
      : bodyType === 'atletico'
        ? 'M9 120 C12 98, 25 90.5, 46 87 L74 87 C95 90.5, 108 98, 111 120 Z'
        : 'M11 120 C14 99, 27 91.5, 47 87.5 L73 87.5 C93 91.5, 106 99, 109 120 Z';

  // Eye geometry by eyeStyle
  const eyeRx = eyeStyle === 'largo' ? 5.1 : eyeStyle === 'focado' ? 4.7 : 4.6;
  const eyeRy = eyeStyle === 'largo' ? 3.2 : eyeStyle === 'focado' ? 2.15 : 2.65;
  const irisR = eyeStyle === 'largo' ? 2.3 : eyeStyle === 'focado' ? 1.85 : 2.05;
  const browTilt = eyeStyle === 'focado' ? 1.5 : eyeStyle === 'largo' ? -0.6 : 0.4;

  // Unique SVG def IDs
  const idBg = `bg-${uid}`;
  const idRim = `rim-${uid}`;
  const idFaceClip = `fclip-${uid}`;
  const idSkinGrad = `skin-${uid}`;
  const idNeckGrad = `neck-${uid}`;
  const idHairGrad = `hair-${uid}`;
  const idOutfitGrad = `outfit-${uid}`;
  const idSuitGrad = `suit-${uid}`;
  const idBeardFade = `beard-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role={name ? 'img' : undefined}
      aria-label={name}
      aria-hidden={!name}
      className="shrink-0 rounded-[6px] border"
      style={{
        backgroundColor: 'var(--color-bg-secondary)',
        borderColor: 'var(--color-border-strong)',
      }}
    >
      <defs>
        {/* Studio dark vignette background */}
        <radialGradient id={idBg} cx="35%" cy="24%" r="80%">
          <stop offset="0%" stopColor="#26354D" />
          <stop offset="55%" stopColor="#152033" />
          <stop offset="100%" stopColor="#0B111C" />
        </radialGradient>

        {/* Subtle club-accent studio rim light */}
        <radialGradient id={idRim} cx="82%" cy="22%" r="60%">
          <stop offset="0%" stopColor={accentLight} stopOpacity="0.32" />
          <stop offset="65%" stopColor={accentColor} stopOpacity="0.06" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
        </radialGradient>

        {/* 2.5D volumetric face skin gradient (studio key light top-left) */}
        <radialGradient id={idSkinGrad} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor={skin.highlight} />
          <stop offset="46%" stopColor={skin.base} />
          <stop offset="82%" stopColor={skin.midShadow} />
          <stop offset="100%" stopColor={skin.deepShadow} />
        </radialGradient>

        {/* Cylindrical neck shading */}
        <linearGradient id={idNeckGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={skin.midShadow} />
          <stop offset="35%" stopColor={skin.base} />
          <stop offset="75%" stopColor={skin.midShadow} />
          <stop offset="100%" stopColor={skin.deepShadow} />
        </linearGradient>

        {/* Volumetric hair gradient */}
        <linearGradient id={idHairGrad} x1="20%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={hairLight} />
          <stop offset="45%" stopColor={hairColor} />
          <stop offset="100%" stopColor={hairDark} />
        </linearGradient>

        {/* Club accent outfit gradient */}
        <linearGradient id={idOutfitGrad} x1="15%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={accentLight} />
          <stop offset="48%" stopColor={accentColor} />
          <stop offset="100%" stopColor={accentDark} />
        </linearGradient>

        {/* Tailored charcoal/navy suit gradient */}
        <linearGradient id={idSuitGrad} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#2F3B4F" />
          <stop offset="52%" stopColor="#1E2736" />
          <stop offset="100%" stopColor="#111722" />
        </linearGradient>

        {/* Soft top-fade gradient for beard integration */}
        <linearGradient id={idBeardFade} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hairColor} stopOpacity="0.45" />
          <stop offset="35%" stopColor={hairColor} stopOpacity="0.9" />
          <stop offset="100%" stopColor={hairDark} stopOpacity="0.96" />
        </linearGradient>

        <clipPath id={idFaceClip}>
          <path d={facePath} />
        </clipPath>
      </defs>

      {/* 1. Studio Backdrop */}
      <rect width="120" height="120" fill={`url(#${idBg})`} />
      <rect width="120" height="120" fill={`url(#${idRim})`} />

      {/* 2. Back Hair Layer (for longer / tied styles) */}
      {hairStyle === 'preso' && (
        <g>
          <circle cx="60" cy="18.5" r="9.5" fill={`url(#${idHairGrad})`} />
          <path
            d="M52.5 21.5 Q60 17.5 67.5 21.5"
            fill="none"
            stroke={hairDark}
            strokeWidth="2.2"
          />
          <ellipse cx="57" cy="15.5" rx="3.2" ry="1.5" fill={hairLight} opacity="0.45" />
        </g>
      )}
      {hairStyle === 'ondulado' && (
        <path
          d="M34 45 C31 28, 42 14, 60 14 C78 14, 89 28, 86 45 C86.5 53, 84 60, 80.5 63 L39.5 63 C36 60, 33.5 53, 34 45 Z"
          fill={hairDark}
        />
      )}

      {/* 3. Shoulders & Outfit */}
      <g>
        {outfit === 'camisa' && (
          <>
            <path d={shoulderPath} fill={`url(#${idOutfitGrad})`} />
            {/* Subtle diagonal jersey weave highlight */}
            <path
              d="M22 120 L48 88 L59 88 L33 120 Z"
              fill="#FFFFFF"
              opacity="0.07"
            />
            <path
              d="M72 120 L92 94 L101 97 L84 120 Z"
              fill="#000000"
              opacity="0.14"
            />
            {/* Shoulder seam piping */}
            <path
              d="M17 104 Q32 94 46 88"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="1.4"
            />
            <path
              d="M103 104 Q88 94 74 88"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.25"
              strokeWidth="1.4"
            />
            {/* V-neck / athletic collar */}
            <path
              d="M44.5 87 L60 104 L75.5 87 L71 86 L60 98.5 L49 86 Z"
              fill="#F1F5F9"
              opacity="0.92"
            />
            <path
              d="M46.5 87.5 L60 101.5 L73.5 87.5"
              fill="none"
              stroke={accentDeep}
              strokeWidth="1.3"
            />
            {/* Chest club badge emblem */}
            <path
              d="M74 102.5 L79.5 104 V108 C79.5 110.4 76.75 112 74 113 C71.25 112 68.5 110.4 68.5 108 V104 Z"
              fill="#F8FAFC"
              fillOpacity="0.88"
              stroke={accentDeep}
              strokeWidth="0.9"
            />
            <circle cx="74" cy="107.2" r="1.7" fill={accentColor} />
          </>
        )}

        {outfit === 'agasalho' && (
          <>
            <path d={shoulderPath} fill={`url(#${idSuitGrad})`} />
            {/* Accent shoulder panels */}
            <path
              d="M11 112 C16 97, 29 90, 45 87 L48 94 C34 97, 23 103, 18 116 Z"
              fill={`url(#${idOutfitGrad})`}
            />
            <path
              d="M109 112 C104 97, 91 90, 75 87 L72 94 C86 97, 97 103, 102 116 Z"
              fill={`url(#${idOutfitGrad})`}
              opacity="0.88"
            />
            {/* Standing zip collar */}
            <path
              d="M44 86.5 L49 98.5 L60 101 L71 98.5 L76 86.5 L72 82.5 L60 88 L48 82.5 Z"
              fill="#182232"
              stroke="#334155"
              strokeWidth="0.8"
            />
            {/* Central zipper track */}
            <line x1="60" y1="100" x2="60" y2="120" stroke="#94A3B8" strokeWidth="1.6" />
            <line x1="60" y1="100" x2="60" y2="120" stroke="#0F172A" strokeWidth="0.6" strokeDasharray="1.8 1.5" />
            <rect x="58.6" y="101.5" width="2.8" height="4.2" rx="0.8" fill="#CBD5E1" />
            {/* Subtle crest */}
            <circle cx="75" cy="106.5" r="3.4" fill={accentColor} stroke="#E2E8F0" strokeWidth="0.9" />
          </>
        )}

        {outfit === 'terno' && (
          <>
            {/* Jacket base */}
            <path d={shoulderPath} fill={`url(#${idSuitGrad})`} />
            {/* Crisp white dress shirt V */}
            <path d="M47 87 L60 116 L73 87 Z" fill="#F1F5F9" />
            {/* Silk tie in accent color */}
            <path d="M56.8 92.5 L63.2 92.5 L61.8 98.5 L58.2 98.5 Z" fill={accentDark} />
            <path d="M58.2 98.5 L61.8 98.5 L63.4 118 L60 120 L56.6 118 Z" fill={`url(#${idOutfitGrad})`} />
            {/* Shirt collar wings */}
            <path d="M47.5 87 L56.5 96 L59.5 92.5 L50.5 84.5 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.6" />
            <path d="M72.5 87 L63.5 96 L60.5 92.5 L69.5 84.5 Z" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="0.6" />
            {/* Structured jacket lapels */}
            <path d="M47 87 L39.5 99 L46 102.5 L58.5 119 L55.5 103 Z" fill="#2A3649" stroke="#0F172A" strokeWidth="0.7" />
            <path d="M73 87 L80.5 99 L74 102.5 L61.5 119 L64.5 103 Z" fill="#1A2332" stroke="#0F172A" strokeWidth="0.7" />
            {/* Pocket square */}
            <path d="M74 109.5 L81.5 107.5 L80.5 111.5 L74.5 111.5 Z" fill={accentLight} />
          </>
        )}

        {outfit === 'polo' && (
          <>
            <path d={shoulderPath} fill={`url(#${idOutfitGrad})`} />
            {/* Center button placket */}
            <path d="M56.8 97 L63.2 97 L63.2 114 L56.8 114 Z" fill={accentDark} opacity="0.78" />
            <circle cx="60" cy="102.5" r="1.2" fill="#F8FAFC" />
            <circle cx="60" cy="108.5" r="1.2" fill="#F8FAFC" />
            {/* Folded polo collar */}
            <path d="M45 86 L56 100 L60 95 L49 83.5 Z" fill={accentLight} stroke={accentDeep} strokeWidth="0.8" />
            <path d="M75 86 L64 100 L60 95 L71 83.5 Z" fill={accentDark} stroke={accentDeep} strokeWidth="0.8" />
            {/* Embroidered emblem */}
            <circle cx="74.5" cy="105.5" r="2.6" fill="#F8FAFC" opacity="0.85" />
          </>
        )}
      </g>

      {/* 4. Neck & Cast Shadow from Jaw */}
      <g>
        <path
          d={`M${60 - neckHalfW} 71 L${60 + neckHalfW} 71 L${60 + neckHalfW + 1.8} 91 C${60 + neckHalfW} 96.5, ${60 - neckHalfW} 96.5, ${60 - neckHalfW - 1.8} 91 Z`}
          fill={`url(#${idNeckGrad})`}
        />
        {/* Cast shadow under chin */}
        <path
          d={`M${60 - neckHalfW} 74 C53 84.5, 67 84.5, ${60 + neckHalfW} 74 L${60 + neckHalfW} 71 L${60 - neckHalfW} 71 Z`}
          fill={skin.deepShadow}
          opacity="0.52"
        />
        {/* Subtle clavicle hollow */}
        <path
          d="M55 91 Q60 93.2 65 91"
          fill="none"
          stroke={skin.deepShadow}
          strokeWidth="1"
          opacity="0.32"
          strokeLinecap="round"
        />
      </g>

      {/* 5. Ears with Inner Helix Shading */}
      <g>
        {/* Left ear (lit side) */}
        <ellipse cx="37.2" cy="54.5" rx="3.8" ry="6.6" fill={skin.base} stroke={skin.midShadow} strokeWidth="0.7" />
        <path
          d="M37.4 51.2 C35.5 52.8, 35.5 56.5, 37.5 57.8"
          fill="none"
          stroke={skin.deepShadow}
          strokeWidth="1.05"
          strokeLinecap="round"
          opacity="0.6"
        />
        {/* Right ear (shadow side) */}
        <ellipse cx="82.8" cy="54.5" rx="3.8" ry="6.6" fill={skin.midShadow} stroke={skin.deepShadow} strokeWidth="0.7" />
        <path
          d="M82.6 51.2 C84.5 52.8, 84.5 56.5, 82.5 57.8"
          fill="none"
          stroke={skin.deepShadow}
          strokeWidth="1.05"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>

      {/* 6. Head & Volumetric 2.5D Facial Shading */}
      <g>
        <path d={facePath} fill={`url(#${idSkinGrad})`} />

        {/* Clipped lighting & contour overlays */}
        <g clipPath={`url(#${idFaceClip})`}>
          {/* Right-side ambient contour shadow */}
          <path
            d="M73 20 C80 35, 81 58, 72 80 L88 80 L88 20 Z"
            fill={skin.deepShadow}
            opacity="0.22"
          />
          {/* Left cheekbone studio key highlight */}
          <ellipse cx="47.5" cy="56.5" rx="6.5" ry="3.8" fill={skin.highlight} opacity="0.34" />
          {/* Subtle warm cheek blush */}
          <ellipse cx="46.5" cy="59.5" rx="5.5" ry="2.8" fill={skin.blush} opacity="0.16" />
          <ellipse cx="73.5" cy="59.5" rx="5.5" ry="2.8" fill={skin.blush} opacity="0.12" />
          {/* Forehead sheen (stronger when bald) */}
          <ellipse
            cx="54"
            cy="31"
            rx={hairStyle === 'calvo' ? 11 : 7}
            ry={hairStyle === 'calvo' ? 5.5 : 3}
            fill="#FFFFFF"
            opacity={hairStyle === 'calvo' ? 0.16 : 0.08}
          />
          {/* Subtle lower-jaw rim bounce light */}
          <path
            d="M72 75 C77.5 71.5, 80.5 64, 81.2 55"
            fill="none"
            stroke={accentLight}
            strokeWidth="1.6"
            opacity="0.24"
          />
        </g>

        {/* Crisp subtle jawline contour */}
        <path
          d={facePath}
          fill="none"
          stroke={skin.deepShadow}
          strokeWidth="0.75"
          strokeOpacity="0.45"
        />
      </g>

      {/* 7. Eyes & Eyebrows */}
      <g>
        {/* Left Eye */}
        <g>
          {/* Upper eyelid crease */}
          <path
            d={`M${49.5 - eyeRx - 0.6} ${49.6 - eyeRy - 1.2} Q49.5 ${49.6 - eyeRy - 2.6} ${49.5 + eyeRx + 0.5} ${49.6 - eyeRy - 0.9}`}
            fill="none"
            stroke={skin.deepShadow}
            strokeWidth="0.9"
            opacity="0.48"
            strokeLinecap="round"
          />
          {/* Sclera */}
          <ellipse cx="49.5" cy="50.5" rx={eyeRx} ry={eyeRy} fill="#F4F6F9" />
          {/* Iris + limbal ring */}
          <circle cx="49.8" cy="50.6" r={irisR} fill={eyeColor} stroke={eyeDark} strokeWidth="0.55" />
          {/* Pupil */}
          <circle cx="49.8" cy="50.6" r={irisR * 0.48} fill="#0B0F17" />
          {/* Studio catchlight */}
          <circle cx={49.8 - irisR * 0.36} cy={50.6 - irisR * 0.36} r="0.72" fill="#FFFFFF" />
          {/* Upper lash line & shadow */}
          <path
            d={`M${49.5 - eyeRx - 0.3} 50.4 Q49.5 ${50.5 - eyeRy - 1.05} ${49.5 + eyeRx + 0.3} 50.5`}
            fill="none"
            stroke="#161A22"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </g>

        {/* Right Eye */}
        <g>
          <path
            d={`M${70.5 - eyeRx - 0.5} ${49.6 - eyeRy - 0.9} Q70.5 ${49.6 - eyeRy - 2.6} ${70.5 + eyeRx + 0.6} ${49.6 - eyeRy - 1.2}`}
            fill="none"
            stroke={skin.deepShadow}
            strokeWidth="0.9"
            opacity="0.48"
            strokeLinecap="round"
          />
          <ellipse cx="70.5" cy="50.5" rx={eyeRx} ry={eyeRy} fill="#EDF1F6" />
          <circle cx="70.2" cy="50.6" r={irisR} fill={eyeColor} stroke={eyeDark} strokeWidth="0.55" />
          <circle cx="70.2" cy="50.6" r={irisR * 0.48} fill="#0B0F17" />
          <circle cx={70.2 - irisR * 0.36} cy={50.6 - irisR * 0.36} r="0.72" fill="#FFFFFF" />
          <path
            d={`M${70.5 - eyeRx - 0.3} 50.5 Q70.5 ${50.5 - eyeRy - 1.05} ${70.5 + eyeRx + 0.3} 50.4`}
            fill="none"
            stroke="#161A22"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </g>

        {/* Eyebrows */}
        <path
          d={`M43.2 ${44.5 - browTilt * 0.4} Q49.2 ${42.2 - browTilt * 0.2} 55.2 ${44 + browTilt * 0.7}`}
          fill="none"
          stroke={hairColor}
          strokeWidth="2.35"
          strokeLinecap="round"
        />
        <path
          d={`M64.8 ${44 + browTilt * 0.7} Q70.8 ${42.2 - browTilt * 0.2} 76.8 ${44.5 - browTilt * 0.4}`}
          fill="none"
          stroke={hairColor}
          strokeWidth="2.35"
          strokeLinecap="round"
        />
      </g>

      {/* 8. Subtle 2.5D Nose */}
      <g>
        {/* Nose bridge light */}
        <path
          d="M59.2 49.5 L58.6 59.2"
          fill="none"
          stroke={skin.highlight}
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Nose side shadow */}
        <path
          d="M61.2 49.5 L62.3 59.5"
          fill="none"
          stroke={skin.midShadow}
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.6"
        />
        {/* Nose tip underside shadow */}
        <path
          d="M56.2 60.4 Q60 62.6 63.8 60.4"
          fill="none"
          stroke={skin.deepShadow}
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.68"
        />
        {/* Subtle nostrils */}
        <ellipse cx="57.6" cy="60.6" rx="1.15" ry="0.6" fill={skin.deepShadow} opacity="0.55" />
        <ellipse cx="62.4" cy="60.6" rx="1.15" ry="0.6" fill={skin.deepShadow} opacity="0.55" />
      </g>

      {/* 9. Beard Layer (clipped cleanly to face where appropriate) */}
      {beardStyle !== 'nenhuma' && (
        <g clipPath={beardStyle === 'curta' ? `url(#${idFaceClip})` : undefined}>
          {beardStyle === 'curta' && (
            <>
              <path
                d="M37.5 55 C38 66, 44 79.5, 60 80.5 C76 79.5, 82 66, 82.5 55 C79.5 62, 74.5 67.5, 67.5 67.8 C64.5 65.5, 55.5 65.5, 52.5 67.8 C45.5 67.5, 40.5 62, 37.5 55 Z"
                fill={`url(#${idBeardFade})`}
              />
              {/* Mustache */}
              <path
                d="M52.2 67.2 Q60 63.8 67.8 67.2 Q64 68.4 60 67.6 Q56 68.4 52.2 67.2 Z"
                fill={hairColor}
                opacity="0.88"
              />
            </>
          )}

          {beardStyle === 'cheia' && (
            <>
              <path
                d="M38.2 54 C37.2 66.5, 43.5 81.5, 60 83.2 C76.5 81.5, 82.8 66.5, 81.8 54 C79.2 61.5, 74.5 66.2, 68 66.5 C64.5 64.2, 55.5 64.2, 52 66.5 C45.5 66.2, 40.8 61.5, 38.2 54 Z"
                fill={`url(#${idHairGrad})`}
              />
              <path
                d="M51.5 67.2 Q60 63.4 68.5 67.2 Q64 69 60 68 Q56 69 51.5 67.2 Z"
                fill={hairDark}
              />
            </>
          )}

          {beardStyle === 'cavanhaque' && (
            <>
              <path
                d="M51.8 67.2 Q60 63.8 68.2 67.2 Q65 68.6 60 67.6 Q55 68.6 51.8 67.2 Z"
                fill={hairColor}
                opacity="0.92"
              />
              <path
                d="M52.5 72.5 C53.2 78.2, 56.2 80.5, 60 80.6 C63.8 80.5, 66.8 78.2, 67.5 72.5 C64.5 74.6, 55.5 74.6, 52.5 72.5 Z"
                fill={`url(#${idHairGrad})`}
              />
            </>
          )}
        </g>
      )}

      {/* 10. Expressive Mouth */}
      <g>
        {mouthStyle === 'serio' && (
          <>
            <path
              d="M53.5 69.2 Q60 68.4 66.5 69.2"
              fill="none"
              stroke={skin.deepShadow}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M55.8 71.1 Q60 72.2 64.2 71.1"
              fill="none"
              stroke={skin.lip}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.72"
            />
          </>
        )}

        {mouthStyle === 'confiante' && (
          <>
            <path
              d="M53.2 69.5 Q60.5 70.6 67.2 67.9"
              fill="none"
              stroke={skin.deepShadow}
              strokeWidth="1.55"
              strokeLinecap="round"
            />
            <path
              d="M56 71.3 Q60.8 72.4 65 70.6"
              fill="none"
              stroke={skin.lip}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.75"
            />
          </>
        )}

        {mouthStyle === 'sorriso' && (
          <>
            <path
              d="M52.5 68.2 Q60 74.2 67.5 68.2 Q60 69.4 52.5 68.2 Z"
              fill="#F8FAFC"
              stroke={skin.deepShadow}
              strokeWidth="0.9"
            />
            <path
              d="M52.5 68.2 Q60 69.8 67.5 68.2"
              fill="none"
              stroke={skin.lip}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M55.2 72.4 Q60 74.2 64.8 72.4"
              fill="none"
              stroke={skin.lip}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.75"
            />
          </>
        )}
      </g>

      {/* 11. Front Hair Volume & Specular Sheen */}
      {hairStyle === 'curto' && (
        <g>
          <path
            d="M36.5 46 C35.5 27, 45 16.5, 60 16.5 C75 16.5, 84.5 27, 83.5 46 C81.5 39.5, 79 35, 75.5 32.5 C70.5 29.5, 49.5 29.5, 44.5 32.5 C41 35, 38.5 39.5, 36.5 46 Z"
            fill={`url(#${idHairGrad})`}
          />
          {/* Subtle modern fade taper & specular sheen */}
          <path
            d="M46 25 C53 21.5, 66 21.5, 73 25"
            fill="none"
            stroke={hairLight}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.48"
          />
        </g>
      )}

      {hairStyle === 'moicano' && (
        <g>
          {/* Tapered side shadow */}
          <path
            d="M37.5 45 C37 37, 40 31, 46 29 L46 34 C41.5 36.5, 39.2 40.5, 38.2 45 Z"
            fill={hairDark}
            opacity="0.45"
          />
          <path
            d="M82.5 45 C83 37, 80 31, 74 29 L74 34 C78.5 36.5, 80.8 40.5, 81.8 45 Z"
            fill={hairDark}
            opacity="0.45"
          />
          {/* Elevated central sculpted crest */}
          <path
            d="M46.5 32 C46 22, 51 11.5, 60 11 C69 11.5, 74 22, 73.5 32 C68 29, 52 29, 46.5 32 Z"
            fill={`url(#${idHairGrad})`}
          />
          <path
            d="M52 21 C56 15.5, 64 15.5, 68 21"
            fill="none"
            stroke={hairLight}
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.52"
          />
        </g>
      )}

      {hairStyle === 'ondulado' && (
        <g>
          <path
            d="M35.5 48 C34 27, 44.5 15, 60 15 C75.5 15, 86 27, 84.5 48 C81.5 40, 77.5 34.5, 72 32 C66.5 29.5, 59 33, 52.5 31.5 C46 30, 40.5 35.5, 35.5 48 Z"
            fill={`url(#${idHairGrad})`}
          />
          <path
            d="M44 27 C52 21, 65 21, 74 26.5"
            fill="none"
            stroke={hairLight}
            strokeWidth="2.3"
            strokeLinecap="round"
            opacity="0.46"
          />
          <path
            d="M48 31.5 C54 28.5, 62 29.5, 68 28.5"
            fill="none"
            stroke={hairDark}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.55"
          />
        </g>
      )}

      {hairStyle === 'preso' && (
        <g>
          <path
            d="M37 45.5 C36.5 27, 46.5 17.5, 60 17.5 C73.5 17.5, 83.5 27, 83 45.5 C80.5 37.5, 76.5 32, 72 29.5 C66 26.8, 54 26.8, 48 29.5 C43.5 32, 39.5 37.5, 37 45.5 Z"
            fill={`url(#${idHairGrad})`}
          />
          {/* Slicked-back comb lines */}
          <path
            d="M48 25.5 Q60 21 72 25.5"
            fill="none"
            stroke={hairLight}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.48"
          />
        </g>
      )}

      {/* 12. Subtle broadcast inner frame vignette */}
      <rect
        x="0.5"
        y="0.5"
        width="119"
        height="119"
        rx="5"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.06"
        strokeWidth="1"
      />
    </svg>
  );
}
