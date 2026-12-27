export type MatchWeatherId = 'clear' | 'mild_wet' | 'moderate_rain' | 'heat' | 'cloudy' | 'neutral';

/** Snapshot imutável e serializável de ambiente; velocidades em km/h, chuva em mm/h. */
export interface MatchEnvironment {
  id: MatchWeatherId;
  weatherLabel: string;
  pitchLabel: string;
  temperatureC: number;
  windSpeedKph: number;
  /** Para onde o vento sopra no referencial do campo: 0° = avanço local, 90° = lateral positiva. */
  windDirectionDeg: number;
  precipitationMmPerHour: number;
  /** Umidade superficial normalizada em [0, 1]. */
  surfaceWetness: number;
  /** Coeficiente físico de resistência ao rolamento, não um modificador de stamina. */
  rollingResistance: number;
}

interface WeatherProfile {
  id: Exclude<MatchWeatherId, 'neutral'>;
  weather: string;
  pitch: string;
  temperatureC: number;
  windMinKph: number;
  windMaxKph: number;
  precipitationMmPerHour: number;
  surfaceWetness: number;
  rollingResistance: number;
}

const WEATHER_PROFILES: readonly WeatherProfile[] = [
  {
    id: 'clear',
    weather: 'Céu limpo · 24°C',
    pitch: 'Gramado firme · rolamento equilibrado',
    temperatureC: 24,
    windMinKph: 0,
    windMaxKph: 8,
    precipitationMmPerHour: 0,
    surfaceWetness: 0.12,
    rollingResistance: 0.16,
  },
  {
    id: 'mild_wet',
    weather: 'Noite amena · 19°C',
    pitch: 'Gramado úmido · menor resistência no rolamento',
    temperatureC: 19,
    windMinKph: 5,
    windMaxKph: 18,
    precipitationMmPerHour: 0.4,
    surfaceWetness: 0.58,
    rollingResistance: 0.11,
  },
  {
    id: 'moderate_rain',
    weather: 'Chuva moderada · 17°C',
    pitch: 'Gramado encharcado · maior resistência no contato',
    temperatureC: 17,
    windMinKph: 12,
    windMaxKph: 36,
    precipitationMmPerHour: 4.5,
    surfaceWetness: 0.96,
    rollingResistance: 0.24,
  },
  {
    id: 'heat',
    weather: 'Calor intenso · 32°C',
    pitch: 'Gramado seco · quique firme e rolamento mais lento',
    temperatureC: 32,
    windMinKph: 0,
    windMaxKph: 14,
    precipitationMmPerHour: 0,
    surfaceWetness: 0.04,
    rollingResistance: 0.22,
  },
  {
    id: 'cloudy',
    weather: 'Nublado · 21°C',
    pitch: 'Gramado em boas condições · resposta equilibrada',
    temperatureC: 21,
    windMinKph: 0,
    windMaxKph: 12,
    precipitationMmPerHour: 0,
    surfaceWetness: 0.24,
    rollingResistance: 0.16,
  },
];

/** Ambiente de referência para testes e para chamadas antigas sem fixture. */
export const NEUTRAL_MATCH_ENVIRONMENT: MatchEnvironment = Object.freeze({
  id: 'neutral',
  weatherLabel: 'Condições neutras',
  pitchLabel: 'Superfície de referência',
  temperatureC: 21,
  windSpeedKph: 0,
  windDirectionDeg: 0,
  precipitationMmPerHour: 0,
  surfaceWetness: 0.12,
  rollingResistance: 0.16,
});

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isEnvironment(value: unknown): value is MatchEnvironment {
  if (!value || typeof value !== 'object') return false;
  const env = value as Partial<MatchEnvironment>;
  const validId = WEATHER_PROFILES.some((profile) => profile.id === env.id) || env.id === 'neutral';
  return Boolean(
    validId &&
      typeof env.weatherLabel === 'string' &&
      typeof env.pitchLabel === 'string' &&
      Number.isFinite(env.temperatureC) &&
      Number.isFinite(env.windSpeedKph) && env.windSpeedKph! >= 0 && env.windSpeedKph! <= 60 &&
      Number.isFinite(env.windDirectionDeg) && env.windDirectionDeg! >= 0 && env.windDirectionDeg! < 360 &&
      Number.isFinite(env.precipitationMmPerHour) && env.precipitationMmPerHour! >= 0 && env.precipitationMmPerHour! <= 80 &&
      Number.isFinite(env.surfaceWetness) && env.surfaceWetness! >= 0 && env.surfaceWetness! <= 1 &&
      Number.isFinite(env.rollingResistance) && env.rollingResistance! >= 0.01 && env.rollingResistance! <= 0.4
  );
}

/**
 * Produz o mesmo ambiente para a mesma fixture/dia em simulação local, worker,
 * partida ao vivo e briefing. Nunca lê relógio, rede ou RNG de gameplay.
 */
export function resolveMatchEnvironment(fixture: {
  id: string;
  day: number;
  environment?: MatchEnvironment;
}): MatchEnvironment {
  if (isEnvironment(fixture.environment)) return fixture.environment;

  const key = `${fixture.id}:${fixture.day}`;
  const profile = WEATHER_PROFILES[hashString(key) % WEATHER_PROFILES.length];
  const windSeed = hashString(`${key}:wind`);
  const directionSeed = hashString(`${key}:direction`);
  const windRange = profile.windMaxKph - profile.windMinKph + 1;
  const windSpeedKph = profile.windMinKph + (windSeed % windRange);

  return {
    id: profile.id,
    weatherLabel: `${profile.weather} · vento ${windSpeedKph} km/h`,
    pitchLabel: profile.pitch,
    temperatureC: profile.temperatureC,
    windSpeedKph,
    windDirectionDeg: directionSeed % 360,
    precipitationMmPerHour: profile.precipitationMmPerHour,
    surfaceWetness: profile.surfaceWetness,
    rollingResistance: profile.rollingResistance,
  };
}

export function withMatchEnvironment<T extends { id: string; day: number; environment?: MatchEnvironment }>(
  fixture: T
): T & { environment: MatchEnvironment } {
  return { ...fixture, environment: resolveMatchEnvironment(fixture) };
}
