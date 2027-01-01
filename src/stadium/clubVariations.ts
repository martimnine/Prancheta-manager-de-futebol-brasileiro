/**
 * Pure per-club exterior architecture, Brazilian urban surroundings,
 * and interior variation descriptors for all 20 official 2026 Brasileirão Série A stadiums.
 * Zero DOM / Three.js imports so layout math and Node unit tests can consume it directly.
 */

export type FacadeStyle =
  | 'brutalist_fins'
  | 'metal_louver'
  | 'tension_membrane'
  | 'glass_curtain'
  | 'historic_columns'
  | 'open_ramps';

export type UrbanContextType =
  | 'dense_metropolis'
  | 'hills_and_city'
  | 'coastal_breeze'
  | 'suburban_brazil'
  | 'parkland';

export type LightingRigType =
  | 'corner_towers'
  | 'roof_integrated'
  | 'sideline_masts'
  | 'hybrid_ring';

export type BoardPatternType =
  | 'solid_glow'
  | 'segmented_blocks'
  | 'double_ribbon'
  | 'corner_angled'
  | 'minimal_low';

export type VipSide = 'north' | 'south' | 'east' | 'west';

export type TunnelSide =
  | 'north_center'
  | 'north_west'
  | 'north_east'
  | 'west_center'
  | 'east_center'
  | 'south_west';

export type GoalStyle =
  | 'modern_box'
  | 'classic_d'
  | 'deep_tension'
  | 'angled_stanchion';

export type CornerFlagShape = 'pennant' | 'rectangle' | 'split_tail';

export type ExteriorRoofVariant =
  | 'full_modern'
  | 'full_dome'
  | 'ribbed_modern'
  | 'arch_truss'
  | 'partial_cantilever'
  | 'north_only'
  | 'horseshoe_open'
  | 'open_bowl';

export interface ClubExteriorSpec {
  facadeStyle: FacadeStyle;
  facadeHex: string;
  accentHex: string;
  roofCrownVariant: ExteriorRoofVariant;
  urbanContext: UrbanContextType;
  hasAccessRamps: boolean;
  gateCount: 4 | 6 | 8;
  hillHeight: number;
  treeDensity: number;
  buildingDensity: number;
  nightWindowHex: string;
  groundTintHex: string;
}

export interface ClubInteriorSpec {
  lighting: {
    rig: LightingRigType;
    poleCount: 0 | 4 | 6 | 8;
    poleHeight: number;
    bankRows: 2 | 3 | 4;
    angleBias: number;
  };
  boards: {
    height: number;
    pattern: BoardPatternType;
    doubleTier: boolean;
  };
  vipPress: {
    side: VipSide;
    level: 'mid' | 'upper';
    spanFraction: number;
    hasPressCabin: boolean;
    glassHex: string;
    frameHex: string;
  };
  access: {
    tunnelSide: TunnelSide;
    aisleSpacingNorth: number;
    aisleSpacingEnd: number;
    vomitoryPattern: 'standard' | 'wide' | 'corner_heavy';
    dugoutsPosition: 'north_split' | 'north_west' | 'north_east';
  };
  goalDetail: {
    style: GoalStyle;
    netTintHex: string;
    postThickness: number;
  };
  cornerFlag: {
    shape: CornerFlagShape;
    colorHex: string;
    poleHeight: number;
  };
}

export interface ClubVariationBundle {
  exterior: ClubExteriorSpec;
  interior: ClubInteriorSpec;
}

export const CLUB_VARIATIONS: Readonly<Record<string, ClubVariationBundle>> = {
  'flamengo-maracana': {
    exterior: {
      facadeStyle: 'brutalist_fins',
      facadeHex: '#252c36',
      accentHex: '#9e262b',
      roofCrownVariant: 'full_modern',
      urbanContext: 'hills_and_city',
      hasAccessRamps: true,
      gateCount: 8,
      hillHeight: 78,
      treeDensity: 0.72,
      buildingDensity: 0.78,
      nightWindowHex: '#ffd89c',
      groundTintHex: '#0d141c',
    },
    interior: {
      lighting: { rig: 'hybrid_ring', poleCount: 4, poleHeight: 12, bankRows: 3, angleBias: 0.34 },
      boards: { height: 1.18, pattern: 'double_ribbon', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.56, hasPressCabin: true, glassHex: '#5f7894', frameHex: '#181e28' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 14.5, aisleSpacingEnd: 13.0, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'modern_box', netTintHex: '#e6ebf0', postThickness: 0.09 },
      cornerFlag: { shape: 'rectangle', colorHex: '#b8252a', poleHeight: 1.6 },
    },
  },
  'fluminense-maracana': {
    exterior: {
      facadeStyle: 'brutalist_fins',
      facadeHex: '#252c36',
      accentHex: '#1f6346',
      roofCrownVariant: 'full_modern',
      urbanContext: 'hills_and_city',
      hasAccessRamps: true,
      gateCount: 8,
      hillHeight: 78,
      treeDensity: 0.72,
      buildingDensity: 0.78,
      nightWindowHex: '#ffe3b3',
      groundTintHex: '#0d141c',
    },
    interior: {
      lighting: { rig: 'hybrid_ring', poleCount: 4, poleHeight: 12, bankRows: 3, angleBias: 0.34 },
      boards: { height: 1.15, pattern: 'segmented_blocks', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.52, hasPressCabin: true, glassHex: '#5b7d72', frameHex: '#1a2126' },
      access: { tunnelSide: 'north_west', aisleSpacingNorth: 14.5, aisleSpacingEnd: 13.0, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'modern_box', netTintHex: '#dfe8e4', postThickness: 0.088 },
      cornerFlag: { shape: 'pennant', colorHex: '#7d1e31', poleHeight: 1.56 },
    },
  },
  'palmeiras-allianz-parque': {
    exterior: {
      facadeStyle: 'metal_louver',
      facadeHex: '#1b222a',
      accentHex: '#228052',
      roofCrownVariant: 'full_modern',
      urbanContext: 'dense_metropolis',
      hasAccessRamps: false,
      gateCount: 6,
      hillHeight: 34,
      treeDensity: 0.52,
      buildingDensity: 0.96,
      nightWindowHex: '#d7ebe2',
      groundTintHex: '#0b1015',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 3, angleBias: 0.42 },
      boards: { height: 1.24, pattern: 'double_ribbon', doubleTier: true },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.68, hasPressCabin: true, glassHex: '#537568', frameHex: '#101816' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 13.0, aisleSpacingEnd: 11.8, vomitoryPattern: 'standard', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'deep_tension', netTintHex: '#d8e6de', postThickness: 0.095 },
      cornerFlag: { shape: 'rectangle', colorHex: '#228052', poleHeight: 1.62 },
    },
  },
  'corinthians-neo-quimica': {
    exterior: {
      facadeStyle: 'glass_curtain',
      facadeHex: '#202630',
      accentHex: '#c8d2de',
      roofCrownVariant: 'full_modern',
      urbanContext: 'dense_metropolis',
      hasAccessRamps: false,
      gateCount: 8,
      hillHeight: 38,
      treeDensity: 0.46,
      buildingDensity: 0.88,
      nightWindowHex: '#e3ecf8',
      groundTintHex: '#0c1016',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 4, angleBias: 0.45 },
      boards: { height: 1.38, pattern: 'corner_angled', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.74, hasPressCabin: true, glassHex: '#6c7c92', frameHex: '#13171f' },
      access: { tunnelSide: 'north_east', aisleSpacingNorth: 12.2, aisleSpacingEnd: 11.5, vomitoryPattern: 'corner_heavy', dugoutsPosition: 'north_east' },
      goalDetail: { style: 'modern_box', netTintHex: '#ebeff5', postThickness: 0.096 },
      cornerFlag: { shape: 'split_tail', colorHex: '#d6dbe0', poleHeight: 1.65 },
    },
  },
  'sao-paulo-morumbis': {
    exterior: {
      facadeStyle: 'open_ramps',
      facadeHex: '#262b35',
      accentHex: '#9e2629',
      roofCrownVariant: 'open_bowl',
      urbanContext: 'dense_metropolis',
      hasAccessRamps: true,
      gateCount: 8,
      hillHeight: 46,
      treeDensity: 0.68,
      buildingDensity: 0.86,
      nightWindowHex: '#ffdfa8',
      groundTintHex: '#0c1016',
    },
    interior: {
      lighting: { rig: 'corner_towers', poleCount: 4, poleHeight: 24, bankRows: 4, angleBias: 0.28 },
      boards: { height: 1.05, pattern: 'solid_glow', doubleTier: false },
      vipPress: { side: 'west', level: 'upper', spanFraction: 0.62, hasPressCabin: true, glassHex: '#6d6268', frameHex: '#1d1b20' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 16.0, aisleSpacingEnd: 14.2, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'classic_d', netTintHex: '#e6e2dc', postThickness: 0.088 },
      cornerFlag: { shape: 'pennant', colorHex: '#b8282b', poleHeight: 1.54 },
    },
  },
  'santos-vila-belmiro': {
    exterior: {
      facadeStyle: 'historic_columns',
      facadeHex: '#222730',
      accentHex: '#cbd2dc',
      roofCrownVariant: 'partial_cantilever',
      urbanContext: 'coastal_breeze',
      hasAccessRamps: false,
      gateCount: 4,
      hillHeight: 36,
      treeDensity: 0.62,
      buildingDensity: 0.74,
      nightWindowHex: '#ffe9be',
      groundTintHex: '#0c1118',
    },
    interior: {
      lighting: { rig: 'sideline_masts', poleCount: 6, poleHeight: 18, bankRows: 2, angleBias: 0.36 },
      boards: { height: 0.92, pattern: 'minimal_low', doubleTier: false },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.44, hasPressCabin: true, glassHex: '#6f7885', frameHex: '#1b2029' },
      access: { tunnelSide: 'east_center', aisleSpacingNorth: 12.0, aisleSpacingEnd: 11.0, vomitoryPattern: 'standard', dugoutsPosition: 'north_west' },
      goalDetail: { style: 'classic_d', netTintHex: '#eef1f5', postThickness: 0.08 },
      cornerFlag: { shape: 'rectangle', colorHex: '#d9dde2', poleHeight: 1.5 },
    },
  },
  'botafogo-nilton-santos': {
    exterior: {
      facadeStyle: 'tension_membrane',
      facadeHex: '#212a36',
      accentHex: '#c8d2de',
      roofCrownVariant: 'arch_truss',
      urbanContext: 'hills_and_city',
      hasAccessRamps: true,
      gateCount: 6,
      hillHeight: 82,
      treeDensity: 0.66,
      buildingDensity: 0.72,
      nightWindowHex: '#dce8f8',
      groundTintHex: '#0b1119',
    },
    interior: {
      lighting: { rig: 'hybrid_ring', poleCount: 4, poleHeight: 15, bankRows: 3, angleBias: 0.35 },
      boards: { height: 1.08, pattern: 'segmented_blocks', doubleTier: false },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.58, hasPressCabin: true, glassHex: '#5c7290', frameHex: '#171f2a' },
      access: { tunnelSide: 'west_center', aisleSpacingNorth: 15.2, aisleSpacingEnd: 13.8, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'deep_tension', netTintHex: '#dfe6f0', postThickness: 0.09 },
      cornerFlag: { shape: 'split_tail', colorHex: '#cfd6de', poleHeight: 1.58 },
    },
  },
  'vasco-sao-januario': {
    exterior: {
      facadeStyle: 'historic_columns',
      facadeHex: '#2c2928',
      accentHex: '#9e2a2e',
      roofCrownVariant: 'north_only',
      urbanContext: 'hills_and_city',
      hasAccessRamps: false,
      gateCount: 4,
      hillHeight: 74,
      treeDensity: 0.65,
      buildingDensity: 0.82,
      nightWindowHex: '#ffdca8',
      groundTintHex: '#0d1016',
    },
    interior: {
      lighting: { rig: 'corner_towers', poleCount: 4, poleHeight: 22, bankRows: 3, angleBias: 0.3 },
      boards: { height: 0.96, pattern: 'segmented_blocks', doubleTier: false },
      vipPress: { side: 'east', level: 'mid', spanFraction: 0.48, hasPressCabin: false, glassHex: '#736560', frameHex: '#252120' },
      access: { tunnelSide: 'east_center', aisleSpacingNorth: 12.6, aisleSpacingEnd: 12.0, vomitoryPattern: 'standard', dugoutsPosition: 'north_east' },
      goalDetail: { style: 'angled_stanchion', netTintHex: '#e2dcd6', postThickness: 0.084 },
      cornerFlag: { shape: 'pennant', colorHex: '#b82a2e', poleHeight: 1.52 },
    },
  },
  'cruzeiro-mineirao': {
    exterior: {
      facadeStyle: 'brutalist_fins',
      facadeHex: '#222b38',
      accentHex: '#2d68bd',
      roofCrownVariant: 'full_modern',
      urbanContext: 'hills_and_city',
      hasAccessRamps: true,
      gateCount: 8,
      hillHeight: 68,
      treeDensity: 0.78,
      buildingDensity: 0.66,
      nightWindowHex: '#cfe0fa',
      groundTintHex: '#0b111a',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 3, angleBias: 0.38 },
      boards: { height: 1.2, pattern: 'double_ribbon', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.62, hasPressCabin: true, glassHex: '#4f73a3', frameHex: '#152030' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 14.0, aisleSpacingEnd: 12.8, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'modern_box', netTintHex: '#dce6f5', postThickness: 0.092 },
      cornerFlag: { shape: 'rectangle', colorHex: '#2259a8', poleHeight: 1.58 },
    },
  },
  'atletico-mg-arena-mrv': {
    exterior: {
      facadeStyle: 'metal_louver',
      facadeHex: '#1a1f28',
      accentHex: '#cbd2dc',
      roofCrownVariant: 'full_modern',
      urbanContext: 'hills_and_city',
      hasAccessRamps: false,
      gateCount: 6,
      hillHeight: 66,
      treeDensity: 0.64,
      buildingDensity: 0.68,
      nightWindowHex: '#e6ecf5',
      groundTintHex: '#0a0e14',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 4, angleBias: 0.44 },
      boards: { height: 1.32, pattern: 'corner_angled', doubleTier: true },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.66, hasPressCabin: true, glassHex: '#636d7d', frameHex: '#12161d' },
      access: { tunnelSide: 'north_west', aisleSpacingNorth: 12.8, aisleSpacingEnd: 11.8, vomitoryPattern: 'corner_heavy', dugoutsPosition: 'north_west' },
      goalDetail: { style: 'deep_tension', netTintHex: '#e5e9ee', postThickness: 0.095 },
      cornerFlag: { shape: 'split_tail', colorHex: '#c8ced6', poleHeight: 1.64 },
    },
  },
  'gremio-arena': {
    exterior: {
      facadeStyle: 'glass_curtain',
      facadeHex: '#19222e',
      accentHex: '#2d8ac4',
      roofCrownVariant: 'full_modern',
      urbanContext: 'suburban_brazil',
      hasAccessRamps: true,
      gateCount: 6,
      hillHeight: 42,
      treeDensity: 0.56,
      buildingDensity: 0.72,
      nightWindowHex: '#cde6fa',
      groundTintHex: '#091018',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 3, angleBias: 0.4 },
      boards: { height: 1.22, pattern: 'double_ribbon', doubleTier: true },
      vipPress: { side: 'west', level: 'mid', spanFraction: 0.54, hasPressCabin: true, glassHex: '#4f7ea3', frameHex: '#131b26' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 13.5, aisleSpacingEnd: 12.2, vomitoryPattern: 'standard', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'modern_box', netTintHex: '#d8e8f5', postThickness: 0.092 },
      cornerFlag: { shape: 'rectangle', colorHex: '#2680b8', poleHeight: 1.6 },
    },
  },
  'internacional-beira-rio': {
    exterior: {
      facadeStyle: 'tension_membrane',
      facadeHex: '#222630',
      accentHex: '#bf2c30',
      roofCrownVariant: 'ribbed_modern',
      urbanContext: 'coastal_breeze',
      hasAccessRamps: false,
      gateCount: 6,
      hillHeight: 48,
      treeDensity: 0.82,
      buildingDensity: 0.64,
      nightWindowHex: '#ffd8cc',
      groundTintHex: '#0c0e15',
    },
    interior: {
      lighting: { rig: 'hybrid_ring', poleCount: 4, poleHeight: 13, bankRows: 3, angleBias: 0.36 },
      boards: { height: 1.18, pattern: 'solid_glow', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.6, hasPressCabin: true, glassHex: '#805f62', frameHex: '#1a1d24' },
      access: { tunnelSide: 'north_east', aisleSpacingNorth: 14.2, aisleSpacingEnd: 12.6, vomitoryPattern: 'wide', dugoutsPosition: 'north_east' },
      goalDetail: { style: 'deep_tension', netTintHex: '#ece3e0', postThickness: 0.092 },
      cornerFlag: { shape: 'pennant', colorHex: '#b82528', poleHeight: 1.62 },
    },
  },
  'athletico-pr-ligga-arena': {
    exterior: {
      facadeStyle: 'metal_louver',
      facadeHex: '#171b22',
      accentHex: '#b8262c',
      roofCrownVariant: 'full_dome',
      urbanContext: 'dense_metropolis',
      hasAccessRamps: false,
      gateCount: 6,
      hillHeight: 36,
      treeDensity: 0.58,
      buildingDensity: 0.84,
      nightWindowHex: '#f0e0d6',
      groundTintHex: '#090c12',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 4, angleBias: 0.46 },
      boards: { height: 1.34, pattern: 'corner_angled', doubleTier: true },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.72, hasPressCabin: true, glassHex: '#73565a', frameHex: '#12151c' },
      access: { tunnelSide: 'west_center', aisleSpacingNorth: 12.0, aisleSpacingEnd: 11.2, vomitoryPattern: 'corner_heavy', dugoutsPosition: 'north_west' },
      goalDetail: { style: 'modern_box', netTintHex: '#e6dce0', postThickness: 0.096 },
      cornerFlag: { shape: 'split_tail', colorHex: '#b32227', poleHeight: 1.64 },
    },
  },
  'coritiba-couto-pereira': {
    exterior: {
      facadeStyle: 'open_ramps',
      facadeHex: '#1d2621',
      accentHex: '#25784a',
      roofCrownVariant: 'partial_cantilever',
      urbanContext: 'parkland',
      hasAccessRamps: true,
      gateCount: 4,
      hillHeight: 40,
      treeDensity: 0.9,
      buildingDensity: 0.62,
      nightWindowHex: '#e0f0df',
      groundTintHex: '#0a120f',
    },
    interior: {
      lighting: { rig: 'corner_towers', poleCount: 4, poleHeight: 21, bankRows: 3, angleBias: 0.3 },
      boards: { height: 1.0, pattern: 'segmented_blocks', doubleTier: false },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.46, hasPressCabin: true, glassHex: '#527361', frameHex: '#151e1a' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 13.8, aisleSpacingEnd: 12.5, vomitoryPattern: 'standard', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'angled_stanchion', netTintHex: '#dde8e1', postThickness: 0.085 },
      cornerFlag: { shape: 'pennant', colorHex: '#206b42', poleHeight: 1.54 },
    },
  },
  'bahia-fonte-nova': {
    exterior: {
      facadeStyle: 'tension_membrane',
      facadeHex: '#212a36',
      accentHex: '#2a68b8',
      roofCrownVariant: 'horseshoe_open',
      urbanContext: 'coastal_breeze',
      hasAccessRamps: true,
      gateCount: 6,
      hillHeight: 62,
      treeDensity: 0.76,
      buildingDensity: 0.74,
      nightWindowHex: '#ffe6bf',
      groundTintHex: '#0a111a',
    },
    interior: {
      lighting: { rig: 'hybrid_ring', poleCount: 4, poleHeight: 14, bankRows: 3, angleBias: 0.37 },
      boards: { height: 1.12, pattern: 'segmented_blocks', doubleTier: false },
      vipPress: { side: 'west', level: 'upper', spanFraction: 0.56, hasPressCabin: true, glassHex: '#557094', frameHex: '#171f2b' },
      access: { tunnelSide: 'south_west', aisleSpacingNorth: 14.5, aisleSpacingEnd: 13.2, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'deep_tension', netTintHex: '#e2ebf5', postThickness: 0.09 },
      cornerFlag: { shape: 'rectangle', colorHex: '#23599c', poleHeight: 1.58 },
    },
  },
  'vitoria-barradao': {
    exterior: {
      facadeStyle: 'open_ramps',
      facadeHex: '#242228',
      accentHex: '#b02428',
      roofCrownVariant: 'open_bowl',
      urbanContext: 'hills_and_city',
      hasAccessRamps: false,
      gateCount: 4,
      hillHeight: 60,
      treeDensity: 0.8,
      buildingDensity: 0.52,
      nightWindowHex: '#ffdca8',
      groundTintHex: '#0c0e14',
    },
    interior: {
      lighting: { rig: 'corner_towers', poleCount: 6, poleHeight: 23, bankRows: 3, angleBias: 0.27 },
      boards: { height: 0.94, pattern: 'minimal_low', doubleTier: false },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.38, hasPressCabin: true, glassHex: '#6e5c5e', frameHex: '#1c1a20' },
      access: { tunnelSide: 'north_west', aisleSpacingNorth: 15.0, aisleSpacingEnd: 13.6, vomitoryPattern: 'standard', dugoutsPosition: 'north_east' },
      goalDetail: { style: 'angled_stanchion', netTintHex: '#e0dcdc', postThickness: 0.082 },
      cornerFlag: { shape: 'pennant', colorHex: '#b02428', poleHeight: 1.52 },
    },
  },
  'remo-mangueirao': {
    exterior: {
      facadeStyle: 'brutalist_fins',
      facadeHex: '#222833',
      accentHex: '#264d88',
      roofCrownVariant: 'north_only',
      urbanContext: 'parkland',
      hasAccessRamps: true,
      gateCount: 6,
      hillHeight: 28,
      treeDensity: 0.96,
      buildingDensity: 0.44,
      nightWindowHex: '#ffebbf',
      groundTintHex: '#0a1216',
    },
    interior: {
      lighting: { rig: 'sideline_masts', poleCount: 8, poleHeight: 20, bankRows: 3, angleBias: 0.32 },
      boards: { height: 1.02, pattern: 'solid_glow', doubleTier: false },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.54, hasPressCabin: true, glassHex: '#506485', frameHex: '#161e2b' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 15.5, aisleSpacingEnd: 14.0, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'classic_d', netTintHex: '#dde3ec', postThickness: 0.086 },
      cornerFlag: { shape: 'rectangle', colorHex: '#1c3b6b', poleHeight: 1.55 },
    },
  },
  'chapecoense-arena-conda': {
    exterior: {
      facadeStyle: 'open_ramps',
      facadeHex: '#1c2620',
      accentHex: '#268050',
      roofCrownVariant: 'north_only',
      urbanContext: 'suburban_brazil',
      hasAccessRamps: false,
      gateCount: 4,
      hillHeight: 52,
      treeDensity: 0.84,
      buildingDensity: 0.54,
      nightWindowHex: '#e6f2de',
      groundTintHex: '#091210',
    },
    interior: {
      lighting: { rig: 'corner_towers', poleCount: 4, poleHeight: 20, bankRows: 2, angleBias: 0.32 },
      boards: { height: 0.95, pattern: 'segmented_blocks', doubleTier: false },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.42, hasPressCabin: true, glassHex: '#50735e', frameHex: '#141e18' },
      access: { tunnelSide: 'north_east', aisleSpacingNorth: 13.0, aisleSpacingEnd: 12.0, vomitoryPattern: 'standard', dugoutsPosition: 'north_west' },
      goalDetail: { style: 'angled_stanchion', netTintHex: '#dce8df', postThickness: 0.084 },
      cornerFlag: { shape: 'pennant', colorHex: '#1e7346', poleHeight: 1.52 },
    },
  },
  'mirassol-maiao': {
    exterior: {
      facadeStyle: 'open_ramps',
      facadeHex: '#24272b',
      accentHex: '#b89828',
      roofCrownVariant: 'north_only',
      urbanContext: 'suburban_brazil',
      hasAccessRamps: false,
      gateCount: 4,
      hillHeight: 30,
      treeDensity: 0.88,
      buildingDensity: 0.42,
      nightWindowHex: '#ffe9b8',
      groundTintHex: '#0c1012',
    },
    interior: {
      lighting: { rig: 'sideline_masts', poleCount: 6, poleHeight: 19, bankRows: 2, angleBias: 0.33 },
      boards: { height: 0.88, pattern: 'minimal_low', doubleTier: false },
      vipPress: { side: 'north', level: 'upper', spanFraction: 0.34, hasPressCabin: false, glassHex: '#7d7453', frameHex: '#1d1d1c' },
      access: { tunnelSide: 'west_center', aisleSpacingNorth: 13.6, aisleSpacingEnd: 12.4, vomitoryPattern: 'standard', dugoutsPosition: 'north_east' },
      goalDetail: { style: 'classic_d', netTintHex: '#eae6d8', postThickness: 0.08 },
      cornerFlag: { shape: 'rectangle', colorHex: '#c9a628', poleHeight: 1.5 },
    },
  },
  'bragantino-cicero-souza-marques': {
    exterior: {
      facadeStyle: 'metal_louver',
      facadeHex: '#1e222b',
      accentHex: '#b82532',
      roofCrownVariant: 'partial_cantilever',
      urbanContext: 'suburban_brazil',
      hasAccessRamps: false,
      gateCount: 4,
      hillHeight: 46,
      treeDensity: 0.78,
      buildingDensity: 0.56,
      nightWindowHex: '#f2e0e0',
      groundTintHex: '#0a0f16',
    },
    interior: {
      lighting: { rig: 'sideline_masts', poleCount: 6, poleHeight: 18, bankRows: 3, angleBias: 0.36 },
      boards: { height: 1.12, pattern: 'double_ribbon', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.5, hasPressCabin: true, glassHex: '#7a595f', frameHex: '#181a24' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 12.4, aisleSpacingEnd: 11.4, vomitoryPattern: 'corner_heavy', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'modern_box', netTintHex: '#ebe4e6', postThickness: 0.088 },
      cornerFlag: { shape: 'split_tail', colorHex: '#b82532', poleHeight: 1.58 },
    },
  },
  'fortaleza-castelao': {
    exterior: {
      facadeStyle: 'brutalist_fins',
      facadeHex: '#202733',
      accentHex: '#1b4d96',
      roofCrownVariant: 'full_modern',
      urbanContext: 'coastal_breeze',
      hasAccessRamps: true,
      gateCount: 8,
      hillHeight: 24,
      treeDensity: 0.7,
      buildingDensity: 0.68,
      nightWindowHex: '#d8e6f8',
      groundTintHex: '#0a111a',
    },
    interior: {
      lighting: { rig: 'roof_integrated', poleCount: 0, poleHeight: 0, bankRows: 4, angleBias: 0.42 },
      boards: { height: 1.2, pattern: 'double_ribbon', doubleTier: true },
      vipPress: { side: 'north', level: 'mid', spanFraction: 0.62, hasPressCabin: true, glassHex: '#4f6d96', frameHex: '#131b29' },
      access: { tunnelSide: 'north_center', aisleSpacingNorth: 14.2, aisleSpacingEnd: 12.8, vomitoryPattern: 'wide', dugoutsPosition: 'north_split' },
      goalDetail: { style: 'modern_box', netTintHex: '#e2eaf5', postThickness: 0.092 },
      cornerFlag: { shape: 'rectangle', colorHex: '#1b4d96', poleHeight: 1.6 },
    },
  },
};

export const FALLBACK_VARIATION: ClubVariationBundle = CLUB_VARIATIONS['flamengo-maracana'];
