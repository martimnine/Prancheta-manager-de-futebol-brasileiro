export const MATCH_VISUAL_PROFILES = ['compact', 'broadcast', 'cinematic', 'tactical'] as const;

export type MatchVisualProfile = (typeof MATCH_VISUAL_PROFILES)[number];

export interface MatchVisualConstraints {
  economyMode?: boolean;
  reduceMotion?: boolean;
  prefersReducedMotion?: boolean;
}

export interface EffectiveMatchVisualSettings {
  requestedProfile: MatchVisualProfile;
  effectiveProfile: MatchVisualProfile;
  economyMode: boolean;
  reducedMotion: boolean;
  ballTrail: boolean;
  pressureField: boolean;
  atmosphere: boolean;
  cameraEmphasis: boolean;
  goalImpact: boolean;
  playerMotion: boolean;
  eventLabels: boolean;
}

const PROFILE_FEATURES: Record<MatchVisualProfile, Omit<EffectiveMatchVisualSettings, 'requestedProfile' | 'effectiveProfile' | 'economyMode' | 'reducedMotion'>> = {
  compact: {
    ballTrail: false,
    pressureField: false,
    atmosphere: false,
    cameraEmphasis: false,
    goalImpact: false,
    playerMotion: true,
    eventLabels: true,
  },
  broadcast: {
    ballTrail: true,
    pressureField: true,
    atmosphere: true,
    cameraEmphasis: false,
    goalImpact: true,
    playerMotion: true,
    eventLabels: true,
  },
  cinematic: {
    ballTrail: true,
    pressureField: true,
    atmosphere: true,
    cameraEmphasis: true,
    goalImpact: true,
    playerMotion: true,
    eventLabels: true,
  },
  tactical: {
    ballTrail: false,
    pressureField: true,
    atmosphere: false,
    cameraEmphasis: false,
    goalImpact: true,
    playerMotion: true,
    eventLabels: true,
  },
};

/** Resolve render-only options. These flags never feed back into match simulation. */
export function resolveMatchVisualSettings(
  requestedProfile: MatchVisualProfile,
  constraints: MatchVisualConstraints = {}
): EffectiveMatchVisualSettings {
  const economyMode = constraints.economyMode === true;
  const reducedMotion = constraints.reduceMotion === true || constraints.prefersReducedMotion === true;
  const effectiveProfile = economyMode ? 'compact' : requestedProfile;
  const features = PROFILE_FEATURES[effectiveProfile];

  return {
    requestedProfile,
    effectiveProfile,
    economyMode,
    reducedMotion,
    ...features,
    ballTrail: features.ballTrail && !reducedMotion,
    pressureField: features.pressureField && !reducedMotion,
    atmosphere: features.atmosphere && !reducedMotion,
    cameraEmphasis: features.cameraEmphasis && !reducedMotion,
    goalImpact: features.goalImpact && !reducedMotion,
    playerMotion: features.playerMotion && !reducedMotion,
  };
}
