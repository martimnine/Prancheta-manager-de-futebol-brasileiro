import type { Club, Player, PlayerPosition } from './types';

export interface CeremonyPlayerSummary {
  id: string;
  name: string;
  nationality?: string;
  age?: number;
  position?: PlayerPosition;
  heightCm?: number;
  isCaptain?: boolean;
}

export function pickClubCaptainOrStar(club: Club): CeremonyPlayerSummary {
  const byCaptain = club.captainId
    ? club.players.find((p) => p.id === club.captainId)
    : undefined;
  if (byCaptain) {
    return {
      id: byCaptain.id,
      name: byCaptain.name,
      nationality: byCaptain.nationality,
      age: byCaptain.age,
      position: byCaptain.position,
      heightCm: byCaptain.heightCm,
      isCaptain: true,
    };
  }
  const sorted = [...club.players].sort(
    (a, b) => b.overall - a.overall || b.averageRating - a.averageRating
  );
  const star: Player | undefined = sorted[0];
  if (star) {
    return {
      id: star.id,
      name: star.name,
      nationality: star.nationality,
      age: star.age,
      position: star.position,
      heightCm: star.heightCm,
      isCaptain: true,
    };
  }
  return {
    id: `${club.id}-captain`,
    name: `Capitão ${club.shortName}`,
    nationality: 'Brasil',
    age: 27,
    position: 'CM',
    heightCm: 180,
    isCaptain: true,
  };
}

export function isWebGLAvailableSafe(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}
