import {
  NEUTRAL_MATCH_ENVIRONMENT,
  type MatchEnvironment,
} from './environment';

const GRAVITY_MPS2 = 9.81;
const BALL_RADIUS_M = 0.11;
const BALL_MASS_KG = 0.43;
const BALL_DRAG_COEFFICIENT = 0.25;
const AIR_DENSITY_KG_M3 = 1.225;
const BALL_AREA_M2 = Math.PI * BALL_RADIUS_M ** 2;
const AIR_DRAG_FACTOR = (0.5 * AIR_DENSITY_KG_M3 * BALL_DRAG_COEFFICIENT * BALL_AREA_M2) / BALL_MASS_KG;
const STEP_SECONDS = 0.02;
const MAX_FLIGHT_SECONDS = 4;
const GOAL_HEIGHT_M = 2.44;

export interface BallTrajectoryInput {
  distanceM: number;
  initialSpeedMps: number;
  launchAngleDeg: number;
  lateralAimDeg: number;
  attackDirection: 1 | -1;
  environment: MatchEnvironment;
}

export interface BallTrajectory {
  reachedGoalPlane: boolean;
  lateralAtGoalM: number;
  heightAtGoalM: number;
  arrivalSpeedMps: number;
  elapsedSeconds: number;
  traveledDistanceM: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Integra uma trajetória 3D com passo fixo de 20 ms. O vento atua pelo vetor
 * de velocidade relativa do ar; ao tocar o gramado, gravidade e resistência ao
 * rolamento desaceleram a bola. O resultado é puro e reproduzível.
 */
export function simulateBallTrajectory(input: BallTrajectoryInput): BallTrajectory {
  const distanceM = clamp(input.distanceM, 5, 50);
  const launchAngle = (clamp(input.launchAngleDeg, 1, 55) * Math.PI) / 180;
  const aimAngle = (clamp(input.lateralAimDeg, -12, 12) * Math.PI) / 180;
  const speed = clamp(input.initialSpeedMps, 8, 40);
  const windSpeedMps = clamp(input.environment.windSpeedKph, 0, 60) / 3.6;
  const directionDegrees = ((input.environment.windDirectionDeg % 360) + 360) % 360;
  const windDirection = (directionDegrees * Math.PI) / 180;
  const windX = Math.cos(windDirection) * windSpeedMps * input.attackDirection;
  const windY = Math.sin(windDirection) * windSpeedMps;
  const temperatureC = clamp(input.environment.temperatureC, -10, 50);
  const airDensityRatio = 288.15 / (273.15 + temperatureC);
  const wetBallDragMultiplier =
    1 + clamp(input.environment.surfaceWetness, 0, 1) * 0.025 + clamp(input.environment.precipitationMmPerHour, 0, 20) * 0.001;
  const dragFactor = AIR_DRAG_FACTOR * airDensityRatio * wetBallDragMultiplier;

  let x = 0;
  let y = 0;
  let z = BALL_RADIUS_M;
  let vx = speed * Math.cos(launchAngle) * Math.cos(aimAngle);
  let vy = speed * Math.cos(launchAngle) * Math.sin(aimAngle);
  let vz = speed * Math.sin(launchAngle);
  let elapsed = 0;
  let onGround = false;

  while (elapsed < MAX_FLIGHT_SECONDS && x < distanceM && Math.hypot(vx, vy) > 0.25) {
    const previous = { x, y, z, vx, vy, vz };
    if (onGround) {
      const horizontalSpeed = Math.hypot(vx, vy);
      const rollingFriction = clamp(input.environment.rollingResistance, 0.01, 0.4);
      const airDragDeceleration = dragFactor * horizontalSpeed * horizontalSpeed;
      const surfaceDeceleration = GRAVITY_MPS2 * rollingFriction;
      const nextSpeed = Math.max(0, horizontalSpeed - (airDragDeceleration + surfaceDeceleration) * STEP_SECONDS);
      const scale = horizontalSpeed > 0 ? nextSpeed / horizontalSpeed : 0;
      vx *= scale;
      vy *= scale;
      x += (previous.vx + vx) * 0.5 * STEP_SECONDS;
      y += (previous.vy + vy) * 0.5 * STEP_SECONDS;
      z = BALL_RADIUS_M;
      vz = 0;
    } else {
      const relativeX = vx - windX;
      const relativeY = vy - windY;
      const relativeSpeed = Math.hypot(relativeX, relativeY, vz);
      const dragScale = dragFactor * relativeSpeed;
      const ax = -dragScale * relativeX;
      const ay = -dragScale * relativeY;
      const az = -GRAVITY_MPS2 - dragScale * vz;
      vx += ax * STEP_SECONDS;
      vy += ay * STEP_SECONDS;
      vz += az * STEP_SECONDS;
      x += (previous.vx + vx) * 0.5 * STEP_SECONDS;
      y += (previous.vy + vy) * 0.5 * STEP_SECONDS;
      z += (previous.vz + vz) * 0.5 * STEP_SECONDS;
      if (z <= BALL_RADIUS_M && vz < 0) {
        z = BALL_RADIUS_M;
        vz = 0;
        onGround = true;
      }
    }

    elapsed += STEP_SECONDS;
    if (x >= distanceM) {
      const segmentLength = x - previous.x;
      const fraction = segmentLength > 0 ? clamp((distanceM - previous.x) / segmentLength, 0, 1) : 1;
      const yAtPlane = previous.y + (y - previous.y) * fraction;
      const zAtPlane = previous.z + (z - previous.z) * fraction;
      const vxAtPlane = previous.vx + (vx - previous.vx) * fraction;
      const vyAtPlane = previous.vy + (vy - previous.vy) * fraction;
      const vzAtPlane = previous.vz + (vz - previous.vz) * fraction;
      return {
        reachedGoalPlane: true,
        lateralAtGoalM: yAtPlane,
        heightAtGoalM: Math.max(BALL_RADIUS_M, zAtPlane),
        arrivalSpeedMps: Math.hypot(vxAtPlane, vyAtPlane, vzAtPlane),
        elapsedSeconds: elapsed - STEP_SECONDS + STEP_SECONDS * fraction,
        traveledDistanceM: distanceM,
      };
    }
  }

  return {
    reachedGoalPlane: false,
    lateralAtGoalM: y,
    heightAtGoalM: z,
    arrivalSpeedMps: Math.hypot(vx, vy, vz),
    elapsedSeconds: elapsed,
    traveledDistanceM: x,
  };
}

function trajectoryQuality(input: BallTrajectoryInput, trajectory: BallTrajectory): number {
  const lateralQuality = 1 / (1 + (Math.abs(trajectory.lateralAtGoalM) / 3.66) ** 2 * 0.22);
  const verticalQuality = trajectory.heightAtGoalM <= GOAL_HEIGHT_M
    ? 1 - Math.max(0, trajectory.heightAtGoalM - 1.1) * 0.035
    : 0.68;
  const speedRatio = clamp(trajectory.arrivalSpeedMps / Math.max(1, input.initialSpeedMps), 0.3, 1.1);
  const reachPenalty = trajectory.reachedGoalPlane
    ? 1
    : clamp(0.72 - (input.distanceM - trajectory.traveledDistanceM) / Math.max(20, input.distanceM) * 0.35, 0.35, 0.72);
  return clamp(lateralQuality * verticalQuality * (0.82 + speedRatio * 0.18) * reachPenalty, 0.2, 1.2);
}

/**
 * Converte a diferença física entre a trajetória no ambiente real e a trajetória
 * neutra em ajuste limitado de conversão. O mesmo cálculo é usado pelos motores
 * completo, ao vivo e worker; não consome nenhum valor do RNG de gameplay.
 */
export function evaluateShotWeatherImpact(input: BallTrajectoryInput): {
  multiplier: number;
  trajectory: BallTrajectory;
  neutralTrajectory: BallTrajectory;
} {
  const trajectory = simulateBallTrajectory(input);
  const neutralInput: BallTrajectoryInput = {
    ...input,
    environment: NEUTRAL_MATCH_ENVIRONMENT,
  };
  const neutralTrajectory = simulateBallTrajectory(neutralInput);

  if (input.environment.id === 'neutral') {
    return { multiplier: 1, trajectory, neutralTrajectory };
  }

  const neutralQuality = trajectoryQuality(neutralInput, neutralTrajectory);
  const weatherQuality = trajectoryQuality(input, trajectory);
  const multiplier = clamp(weatherQuality / Math.max(0.2, neutralQuality), 0.85, 1.15);
  return {
    multiplier: Number(multiplier.toFixed(4)),
    trajectory,
    neutralTrajectory,
  };
}
