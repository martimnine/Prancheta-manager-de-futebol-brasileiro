export const BRAND_CONFIG = {
  title: 'Prancheta',
  shortBadge: 'PRN',
  tagline: 'A decisão é sua.',
  subtitle: 'Seu clube, seu plano · Temporada 2026',
  version: 'v0.3.0-beta',
  seasonYear: 2026,
  palette: {
    bg: '#0B1220',
    panel: '#172235',
    header: '#D9E2EA',
    headerText: '#101828',
    text: '#F5F7FA',
    primary: '#0F3D33',
    accent: '#C8F031',
    confirm: '#157A3A',
    action: '#FFC53D',
    danger: '#C62828',
    info: '#6CC4F5',
  },
} as const;

export const GAME_TITLE = BRAND_CONFIG.title;
export const GAME_TAGLINE = BRAND_CONFIG.tagline;
export const GAME_VERSION = BRAND_CONFIG.version;
export const CURRENT_SAVE_VERSION = '2.0';
export const SEASON_YEAR = BRAND_CONFIG.seasonYear;
export const SAVE_STORAGE_KEY = 'prancheta:saves:v1';
export const SAVE_INDEX_STORAGE_KEY = 'prancheta:saves:index:v1';
export const LEGACY_SAVE_STORAGE_KEYS = ['gestorfc26:saves:v1', 'manager26:saves:v1'];
export const SETTINGS_STORAGE_KEY = 'prancheta:settings:v1';
export const LEGACY_SETTINGS_STORAGE_KEYS = ['gestorfc26:settings:v1'];
export const PRIVATE_DATAPACK_STORAGE_KEY = 'prancheta:datapack:private:v1';
export const ACTIVE_DATAPROFILE_STORAGE_KEY = 'prancheta:activeProfile:v1';

export const DATA_PROFILE_LABELS = {
  fictional: 'Universo fictício',
  'private-real': 'Base real privada',
} as const;

