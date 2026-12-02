import type { CarInput, CarPhysicsState } from './physics';
import { sampleTrackInterpolated, type TrackDefinition } from './track';
import type { DifficultyLevel } from './types';

export interface AiAgentMeta {
  id: string;
  skillRating: number;
  aggression: number;
  preferredLane: number; // -2.5 .. +2.5 meters
  laneOffsetCurrent: number;
}

const DIFFICULTY_SCALE: Record<DifficultyLevel, { pace: number; cornerSpeed: number }> = {
  beginner: { pace: 0.84, cornerSpeed: 0.84 },
  amateur: { pace: 0.93, cornerSpeed: 0.93 },
  professional: { pace: 1.0, cornerSpeed: 1.0 },
  legend: { pace: 1.04, cornerSpeed: 1.04 },
};

export function computeAiInput(
  car: CarPhysicsState,
  meta: AiAgentMeta,
  allCars: CarPhysicsState[],
  track: TrackDefinition,
  difficulty: DifficultyLevel,
  dt: number,
  trackWetness = 0
): CarInput {
  const diff = DIFFICULTY_SCALE[difficulty];
  const paceFactor = diff.pace * (0.96 + meta.skillRating * 0.05);

  // Weather Pit Strategy: AI pits for Inter/Wet tyres when rain arrives, or Mediums when track dries, or to repair heavy wing damage
  if (!car.finished && car.pitPhase !== 'servicing' && car.pitPhase !== 'exiting') {
    const isSlick = car.tyreCompound === 'soft' || car.tyreCompound === 'medium' || car.tyreCompound === 'hard';
    if (trackWetness >= 0.65 && car.tyreCompound !== 'wet') {
      car.pitRequested = true;
      car.pitNextCompound = 'wet';
    } else if (trackWetness >= 0.28 && trackWetness < 0.65 && isSlick) {
      car.pitRequested = true;
      car.pitNextCompound = 'inter';
    } else if (trackWetness < 0.12 && !isSlick) {
      car.pitRequested = true;
      car.pitNextCompound = 'medium';
    } else if (car.damagePct >= 45) {
      car.pitRequested = true;
      car.pitNextCompound = trackWetness >= 0.65 ? 'wet' : trackWetness >= 0.28 ? 'inter' : 'medium';
    }
  }

  // Look ahead for steering target (scales with speed)
  const steerLookAheadMeters = Math.max(16, Math.min(36, 15 + car.speedMs * 0.28));
  const steerProgress = (car.trackProgress + steerLookAheadMeters / track.totalLength) % 1;
  const steerSample = sampleTrackInterpolated(track, steerProgress);

  let desiredLane = meta.preferredLane;
  if (Math.abs(steerSample.curvature) > 0.008) {
    desiredLane = Math.sign(steerSample.curvature) * 3.8;
  }

  for (const other of allCars) {
    if (other.id === car.id) continue;
    const dx = other.x - car.x;
    const dz = other.z - car.z;
    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const rightX = -Math.cos(car.yaw);
    const rightZ = Math.sin(car.yaw);

    const aheadDist = dx * fwdX + dz * fwdZ;
    const sideDist = dx * rightX + dz * rightZ;

    if (aheadDist > 0 && aheadDist < 22 && Math.abs(sideDist) < 3.2) {
      if (other.lateralOffset >= 0) {
        desiredLane = Math.max(-5.5, other.lateralOffset - 4.0);
      } else {
        desiredLane = Math.min(5.5, other.lateralOffset + 4.0);
      }
      break;
    }
  }

  meta.laneOffsetCurrent +=
    (desiredLane - meta.laneOffsetCurrent) * (1 - Math.exp(-3.5 * Math.min(dt, 0.05)));

  const targetX = steerSample.x + steerSample.nx * meta.laneOffsetCurrent;
  const targetZ = steerSample.z + steerSample.nz * meta.laneOffsetCurrent;

  const toTargetX = targetX - car.x;
  const toTargetZ = targetZ - car.z;
  const desiredYaw = Math.atan2(toTargetX, toTargetZ);
  let yawError = desiredYaw - car.yaw;
  while (yawError > Math.PI) yawError -= Math.PI * 2;
  while (yawError < -Math.PI) yawError += Math.PI * 2;

  const steer = Math.max(-1, Math.min(1, yawError * 2.45));

  // Cornering speed lookahead across 3 distances
  let maxCurvature = 0.0005;
  const lookDistances = [28, 55, 85];
  for (const d of lookDistances) {
    const p = (car.trackProgress + d / track.totalLength) % 1;
    const s = sampleTrackInterpolated(track, p);
    maxCurvature = Math.max(maxCurvature, Math.abs(s.curvature));
  }

  // Scale cornering grip target cleanly with wetness and tyre compound so AI matches player pace
  const wetCornerScale =
    trackWetness > 0.15
      ? car.tyreCompound === 'wet'
        ? 0.92
        : car.tyreCompound === 'inter'
          ? 0.90
          : Math.max(0.62, 1 - trackWetness * 0.38)
      : 1.0;
  const effectiveLateralG = 31.5 * diff.cornerSpeed * paceFactor * wetCornerScale;
  const targetSpeed = Math.min(96 * paceFactor, Math.sqrt(effectiveLateralG / maxCurvature));

  let throttle = 1.0;
  let brake = 0.0;

  if (car.speedMs > targetSpeed + 4.2) {
    throttle = 0.0;
    brake = Math.min(1.0, (car.speedMs - targetSpeed) / 13);
  } else if (car.speedMs > targetSpeed) {
    throttle = 0.35;
    brake = 0.12;
  } else {
    throttle = Math.min(1.0, 0.85 + (targetSpeed - car.speedMs) * 0.06);
  }

  if (Math.abs(steer) > 0.78 && car.speedMs > 30) {
    throttle *= 0.86;
  }

  const drsRequested = car.drsAvailable && Math.abs(steer) < 0.22 && throttle > 0.85;
  const ersRequested =
    car.ersPct > 18 && throttle > 0.88 && Math.abs(steer) < 0.2 && car.speedMs > 28;

  return {
    throttle,
    brake,
    steer,
    drsRequested,
    ersRequested,
  };
}
