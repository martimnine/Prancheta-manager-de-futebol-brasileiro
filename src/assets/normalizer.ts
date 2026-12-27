import type { DataProfileId } from '../data/packs/types';
import { CLUB_TEMPLATES } from '../data/seed/clubs';
import type {
  AssetCategory,
  AssetEntityAlias,
  AssetEntityType,
  AssetLicenseType,
  AssetManifestEntry,
  AssetOverrideRule,
} from './types';

const VARIANT_TOKENS = [
  'dark',
  'light',
  'mobile',
  'desktop',
  'home',
  'away',
  'third',
  'titular',
  'reserva',
  'alternativo',
  'retrato',
  'portrait',
  'avatar',
  'masculino',
  'feminino',
  'jovem',
  'veterano',
  'classico',
  'moderno',
  'brasil',
  'europa',
  '16x9',
  '16-9',
];

const PUBLIC_ALLOWED_LICENSES: ReadonlySet<AssetLicenseType> = new Set(['own', 'cc0', 'cc-by']);

export function normalizeAssetKey(rawName: string): string {
  const withoutExt = rawName.replace(/\.[^.]+$/, '');
  return withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function extractFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function isSupportedAssetMime(mimeType: string, fileName: string): boolean {
  const ext = extractFileExtension(fileName);
  if (mimeType.startsWith('image/')) return true;
  if (mimeType === 'text/html' || ext === 'html' || ext === 'htm') return true;
  if (mimeType.startsWith('font/') || ['woff', 'woff2', 'ttf', 'otf'].includes(ext)) return true;
  if (mimeType.startsWith('audio/') || ['mp3', 'ogg', 'wav', 'webm'].includes(ext)) return true;
  if (mimeType === 'application/json' || ext === 'json') return true;
  if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'avif'].includes(ext)) return true;
  return false;
}

export function detectVariants(originalName: string, folderPath = ''): string[] {
  const haystack = `${normalizeAssetKey(folderPath)}-${normalizeAssetKey(originalName)}`;
  const tokens = new Set(haystack.split('-').filter(Boolean));
  const found: string[] = [];
  for (const variant of VARIANT_TOKENS) {
    if (variant.includes('-') ? haystack.includes(variant) : tokens.has(variant)) {
      found.push(variant);
    }
  }
  return found;
}

export function inferAssetCategory(
  originalName: string,
  folderPath = '',
  mimeType = ''
): { category: AssetCategory; entityType: AssetEntityType } {
  const ext = extractFileExtension(originalName);
  const fullKey = `${normalizeAssetKey(folderPath)}/${normalizeAssetKey(originalName)}`;

  if (mimeType === 'text/html' || ext === 'html' || ext === 'htm') {
    const isComponent =
      fullKey.includes('component') || fullKey.includes('card') || fullKey.includes('modal');
    return {
      category: isComponent ? 'html-component' : 'html-screen',
      entityType: 'screen',
    };
  }
  if (mimeType.startsWith('font/') || ['woff', 'woff2', 'ttf', 'otf'].includes(ext)) {
    return { category: 'font', entityType: 'ui' };
  }
  if (mimeType.startsWith('audio/') || ['mp3', 'ogg', 'wav'].includes(ext)) {
    return { category: 'audio', entityType: 'audio' };
  }
  if (
    fullKey.includes('tecnico') ||
    fullKey.includes('treinador') ||
    fullKey.includes('coach') ||
    fullKey.includes('manager')
  ) {
    const isAvatar = fullKey.includes('avatar') || fullKey.includes('thumb');
    return {
      category: isAvatar ? 'coach-avatar' : 'coach-portrait',
      entityType: 'coach',
    };
  }
  if (
    fullKey.includes('escudo') ||
    fullKey.includes('crest') ||
    fullKey.includes('badge') ||
    fullKey.includes('brasao')
  ) {
    return { category: 'club-crest', entityType: 'club' };
  }
  if (
    fullKey.includes('uniforme') ||
    fullKey.includes('camisa') ||
    fullKey.includes('kit') ||
    fullKey.includes('jersey')
  ) {
    return { category: 'club-kit', entityType: 'club' };
  }
  if (
    fullKey.includes('jogador') ||
    fullKey.includes('atleta') ||
    fullKey.includes('player') ||
    fullKey.includes('rosto') ||
    fullKey.includes('face')
  ) {
    return { category: 'player-photo', entityType: 'player' };
  }
  if (
    fullKey.includes('comissao') ||
    fullKey.includes('staff') ||
    fullKey.includes('auxiliar') ||
    fullKey.includes('olheiro') ||
    fullKey.includes('medico') ||
    fullKey.includes('diretor')
  ) {
    return { category: 'staff-photo', entityType: 'staff' };
  }
  if (fullKey.includes('estadio') || fullKey.includes('stadium') || fullKey.includes('arena')) {
    return {
      category: fullKey.includes('fundo') || fullKey.includes('bg') ? 'background' : 'stadium',
      entityType: 'stadium',
    };
  }
  if (
    fullKey.includes('fundo') ||
    fullKey.includes('background') ||
    fullKey.includes('vestiario') ||
    fullKey.includes('coletiva') ||
    fullKey.includes('treinamento')
  ) {
    return { category: 'background', entityType: 'ui' };
  }
  if (fullKey.includes('logo') || fullKey.includes('marca') || fullKey.includes('trofeu')) {
    return { category: 'logo', entityType: 'ui' };
  }
  if (fullKey.includes('icon') || fullKey.includes('icone')) {
    return { category: 'icon', entityType: 'ui' };
  }
  if (fullKey.includes('textura') || fullKey.includes('texture') || fullKey.includes('gramado')) {
    return { category: 'texture', entityType: 'ui' };
  }
  return { category: 'other', entityType: 'unknown' };
}

export function buildDefaultClubAliases(): AssetEntityAlias[] {
  return CLUB_TEMPLATES.map((club) => ({
    entityType: 'club',
    entityId: club.id,
    displayName: club.name,
    aliases: [
      club.id,
      club.name,
      club.shortName,
      normalizeAssetKey(club.name),
      normalizeAssetKey(club.shortName),
      normalizeAssetKey(club.stadium),
    ],
  }));
}

export function matchAssetToEntity(
  entry: Pick<AssetManifestEntry, 'originalName' | 'normalizedKey' | 'category' | 'entityType'>,
  aliases: AssetEntityAlias[],
  overrides: Record<string, AssetOverrideRule> = {}
): {
  entityId?: string;
  entityType: AssetEntityType;
  category: AssetCategory;
  candidateEntityIds: string[];
  usageStatus: AssetManifestEntry['usageStatus'];
  notes?: string;
} {
  const override = overrides[entry.originalName] ?? overrides[entry.normalizedKey];
  if (override) {
    return {
      entityId: override.entityId,
      entityType: override.entityType,
      category: override.category,
      candidateEntityIds: [override.entityId],
      usageStatus: 'used',
      notes: 'Vínculo confirmado por override manual.',
    };
  }

  if (entry.entityType === 'coach' || entry.entityType === 'ui' || entry.entityType === 'screen') {
    return {
      entityId: entry.entityType === 'coach' ? `coach-gallery:${entry.normalizedKey}` : undefined,
      entityType: entry.entityType,
      category: entry.category,
      candidateEntityIds: [],
      usageStatus: 'used',
    };
  }

  const keyTokens = new Set(entry.normalizedKey.split('-').filter((t) => t.length >= 2));
  const scored: Array<{ entityId: string; entityType: AssetEntityType; score: number }> = [];

  for (const item of aliases) {
    if (entry.entityType !== 'unknown' && item.entityType !== entry.entityType) {
      if (!(entry.entityType === 'stadium' && item.entityType === 'club')) {
        continue;
      }
    }
    let bestScore = 0;
    for (const rawAlias of item.aliases) {
      const aliasKey = normalizeAssetKey(rawAlias);
      if (!aliasKey || aliasKey.length < 2) continue;
      if (entry.normalizedKey === aliasKey) {
        bestScore = Math.max(bestScore, 100);
      } else if (aliasKey.length >= 4 && entry.normalizedKey.includes(aliasKey)) {
        bestScore = Math.max(bestScore, 80);
      } else if (aliasKey.length === 3 && keyTokens.has(aliasKey)) {
        bestScore = Math.max(bestScore, 68);
      } else {
        const aliasTokens = aliasKey.split('-').filter((t) => t.length >= 3);
        if (aliasTokens.length >= 2) {
          const overlap = aliasTokens.filter((t) => keyTokens.has(t)).length;
          if (overlap === aliasTokens.length) {
            bestScore = Math.max(bestScore, 76);
          } else if (overlap >= 2) {
            bestScore = Math.max(bestScore, 55);
          }
        }
      }
    }
    if (bestScore >= 55) {
      scored.push({ entityId: item.entityId, entityType: item.entityType, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) {
    return {
      entityType: entry.entityType,
      category: entry.category,
      candidateEntityIds: [],
      usageStatus: 'unmatched',
      notes: 'Nenhuma entidade correspondente encontrada pelo nome do arquivo.',
    };
  }

  if (scored.length >= 2 && scored[0].score - scored[1].score <= 8) {
    return {
      entityType: entry.entityType,
      category: entry.category,
      candidateEntityIds: scored.slice(0, 4).map((s) => s.entityId),
      usageStatus: 'ambiguous',
      notes: `Correspondência ambígua entre ${scored.slice(0, 3).map((s) => s.entityId).join(', ')}. Confirme via override.`,
    };
  }

  return {
    entityId: scored[0].entityId,
    entityType: scored[0].entityType,
    category: entry.category,
    candidateEntityIds: [scored[0].entityId],
    usageStatus: 'used',
  };
}

export function isLicenseAllowedForProfile(
  license: AssetLicenseType,
  profile: DataProfileId
): boolean {
  if (profile === 'private-real') {
    return license !== 'unknown' || true;
  }
  return PUBLIC_ALLOWED_LICENSES.has(license);
}

export function isPublicLicenseApproved(license: AssetLicenseType): boolean {
  return PUBLIC_ALLOWED_LICENSES.has(license);
}

export function filterManifestByProfile(
  entries: AssetManifestEntry[],
  profile: DataProfileId
): AssetManifestEntry[] {
  if (profile === 'fictional') {
    return entries.filter(
      (e) =>
        e.profile === 'fictional' &&
        e.origin !== 'google-drive' &&
        e.license !== 'private-drive' &&
        isPublicLicenseApproved(e.license)
    );
  }
  return entries;
}
