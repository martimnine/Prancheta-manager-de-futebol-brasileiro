import type { MatchEnvironment, MatchWeatherId } from '../../sim/match/environment';

export interface RainStreak {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  opacity: number;
}

export interface PitchWeatherVisuals {
  weatherId: MatchWeatherId;
  turfBase: string;
  turfStripe: string;
  wetSheenOpacity: number;
  heatGlowOpacity: number;
  cloudTintOpacity: number;
  wearOpacity: number;
  showRain: boolean;
  rainStreaks: RainStreak[];
  footerWeatherLabel: string;
  footerPitchShort: string;
}

const TURF_PALETTES: Record<MatchWeatherId, { base: string; stripe: string }> = {
  clear: { base: '#133D29', stripe: '#174831' },
  mild_wet: { base: '#103526', stripe: '#14402E' },
  moderate_rain: { base: '#0C2D22', stripe: '#10382A' },
  heat: { base: '#1A4329', stripe: '#204E30' },
  cloudy: { base: '#123728', stripe: '#164230' },
  neutral: { base: '#133D29', stripe: '#174831' },
};

function shortPitchSummary(environment: MatchEnvironment): string {
  const firstSegment = environment.pitchLabel.split('·')[0]?.trim();
  return firstSegment || 'Gramado firme';
}

/**
 * Computes deterministic, reduced-motion-safe visual parameters for the 2D live pitch
 * derived exclusively from the simulated MatchEnvironment and match minute (IMR-02).
 */
export function resolvePitchWeatherVisuals(
  environment: MatchEnvironment,
  minute: number,
  options: { reducedMotion: boolean; economyMode: boolean }
): PitchWeatherVisuals {
  const clampedMinute = Math.max(0, Math.min(90, Math.round(minute)));
  const palette = TURF_PALETTES[environment.id] ?? TURF_PALETTES.clear;

  const progress = clampedMinute / 90;
  // Wet surfaces show slightly stronger central wear by the final 20 minutes.
  const wearMultiplier = 0.75 + environment.surfaceWetness * 0.75;
  const wearOpacity = Number((progress * 0.14 * wearMultiplier).toFixed(3));

  const wetSheenOpacity =
    environment.surfaceWetness >= 0.45
      ? Number(Math.min(0.2, (environment.surfaceWetness - 0.35) * 0.28).toFixed(3))
      : 0;

  const heatGlowOpacity = environment.id === 'heat' ? 0.11 : 0;
  const cloudTintOpacity =
    environment.id === 'moderate_rain'
      ? 0.16
      : environment.id === 'cloudy'
        ? 0.08
        : environment.id === 'mild_wet'
          ? 0.06
          : 0;

  const allowWeatherMotion = !options.reducedMotion && !options.economyMode;
  const isRaining = environment.precipitationMmPerHour >= 0.3;
  const showRain = isRaining && allowWeatherMotion;

  const rainStreaks: RainStreak[] = [];
  if (showRain) {
    const streakCount = environment.precipitationMmPerHour >= 2.0 ? 28 : 12;
    const windRad = ((environment.windDirectionDeg % 360) * Math.PI) / 180;
    const windTilt = Math.cos(windRad) * Math.min(12, 4 + environment.windSpeedKph * 0.22);
    const dropLen = environment.precipitationMmPerHour >= 2.0 ? 22 : 14;
    const phaseShiftX = (clampedMinute * 19) % 72;
    const phaseShiftY = (clampedMinute * 13) % 44;

    for (let i = 0; i < streakCount; i++) {
      const col = (i * 97 + phaseShiftX * 3) % 720;
      const row = (i * 59 + phaseShiftY * 4) % 400;
      const x1 = 20 + col;
      const y1 = 16 + row;
      rainStreaks.push({
        x1: Math.round(x1),
        y1: Math.round(y1),
        x2: Math.round(x1 + windTilt),
        y2: Math.round(y1 + dropLen),
        opacity: environment.precipitationMmPerHour >= 2.0 ? 0.28 : 0.16,
      });
    }
  }

  return {
    weatherId: environment.id,
    turfBase: palette.base,
    turfStripe: palette.stripe,
    wetSheenOpacity,
    heatGlowOpacity,
    cloudTintOpacity,
    wearOpacity,
    showRain,
    rainStreaks,
    footerWeatherLabel: environment.weatherLabel,
    footerPitchShort: shortPitchSummary(environment),
  };
}
