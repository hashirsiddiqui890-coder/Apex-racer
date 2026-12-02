import {
  findClosestTrackPoint,
  isInPitBoxZone,
  isInPitLaneBounds,
  isPitCorridorProgress,
  isPitWallProgress,
  PIT_LANE_CONFIG,
  sampleTrackAtProgress,
  type TrackDefinition,
  type TrackSample,
} from './track';
import type { CarSetupProfile, DrivingMode, GearboxMode, PitStopPhase, TyreCompound } from './types';

export interface CarInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  drsRequested: boolean;
  ersRequested?: boolean;
  inSlipstream?: boolean;
  shiftUp?: boolean;
  shiftDown?: boolean;
}

export interface CarPhysicsState {
  id: string;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number; // radians, forward = (sin(yaw), cos(yaw))
  vx: number; // world velocity x (m/s)
  vz: number; // world velocity z (m/s)
  angularVelocity: number; // yaw rate (rad/s)
  speedMs: number;
  longAccelMs2: number;
  steerAngle: number; // current front wheel steer angle (rad)
  wheelSpinAngle: number; // cumulative wheel rotation (rad)
  pitch: number; // chassis suspension pitch (rad)
  roll: number; // chassis suspension roll (rad)
  gear: number; // -1 = R, 0 = N, 1..8
  rpm: number;
  throttle: number;
  brake: number;
  drsAvailable: boolean;
  drsActive: boolean;
  ersPct: number; // 0..100 battery SoC
  ersActive: boolean;
  inSlipstream: boolean;
  tyreTempC: number;
  tyreWearPct: number;
  tyreGripPct: number; // 0..100 effective tyre grip readout
  tyreCompound: TyreCompound;
  offTrack: boolean;
  onKerb: boolean;
  wrongWay: boolean;
  lateralSlip: number; // 0..1+ for audio screech & skidmarks
  hitFlashTimer: number;
  // Track & Lap state
  closestSampleIndex: number;
  trackProgress: number; // 0..1
  lateralOffset: number;
  lap: number; // 1-indexed current lap
  maxProgressInLap: number;
  sectorReached: number; // 0, 1, 2
  currentLapTimeMs: number;
  lastLapTimeMs: number | null;
  bestLapTimeMs: number | null;
  totalTimeMs: number;
  sectorTimesMs: [number | null, number | null, number | null];
  sectorStartTimeMs: number;
  finished: boolean;
  performanceMultiplier: number; // team/driver car pace factor
  // Track limits & FIA penalties
  trackLimitWarnings: number;
  penaltySeconds: number;
  currentLapInvalidated: boolean;
  offTrackDurationSec: number;
  trackLimitCooldownSec: number;
  collisionPenaltyCooldownSec: number;
  // Pit stop state
  pitPhase: PitStopPhase;
  pitRequested: boolean;
  pitNextCompound: TyreCompound;
  pitServiceTimerSec: number;
  pitStopsCompleted: number;
  pitSpeedCooldownSec: number;
  pitBoxTargetT: number;
  // Fuel & FFB telemetry
  fuelKg: number;
  fuelCapacityKg: number;
  fuelBurnPerLapKg: number;
  ffbTorque: number; // -1..+1 self-aligning wheel torque
  // Crash damage & thermal state
  damagePct: number; // 0..100
  frontWingDamaged: boolean;
  retiredCrash: boolean;
  engineTempC: number;
}

export interface PhysicsStepOptions {
  drivingMode: DrivingMode;
  gearboxMode: GearboxMode;
  totalLaps: number;
  allowMovement: boolean;
  trackWetness?: number;
  setup?: CarSetupProfile;
  damageMultiplier?: number;
  tyreWearMultiplier?: number;
  fuelBurnEnabled?: boolean;
  ffbStrength?: number;
  allowPostFinishDonuts?: boolean;
}

const DEFAULT_PHYSICS_SETUP: CarSetupProfile = {
  frontWing: 28,
  rearWing: 30,
  suspensionStiffness: 6,
  rideHeightMm: 22,
  frontTyrePsi: 23.2,
  rearTyrePsi: 21.2,
  fuelLoadKg: 42,
};

const GEAR_RATIOS = [0, 3.6, 2.75, 2.18, 1.76, 1.44, 1.21, 1.04, 0.91]; // index 1..8
const MAX_RPM = 13200;
const IDLE_RPM = 4200;

export function createCarPhysicsState(params: {
  id: string;
  isPlayer: boolean;
  x: number;
  z: number;
  yaw: number;
  sampleIndex: number;
  trackProgress: number;
  tyreCompound: TyreCompound;
  performanceMultiplier?: number;
  pitBoxTargetT?: number;
  fuelLoadKg?: number;
}): CarPhysicsState {
  const startFuel = Math.max(8, Math.min(110, params.fuelLoadKg ?? 42));
  return {
    id: params.id,
    isPlayer: params.isPlayer,
    x: params.x,
    y: 0,
    z: params.z,
    yaw: params.yaw,
    vx: 0,
    vz: 0,
    angularVelocity: 0,
    speedMs: 0,
    longAccelMs2: 0,
    steerAngle: 0,
    wheelSpinAngle: 0,
    pitch: 0,
    roll: 0,
    gear: 1,
    rpm: IDLE_RPM,
    throttle: 0,
    brake: 0,
    drsAvailable: false,
    drsActive: false,
    ersPct: 100,
    ersActive: false,
    inSlipstream: false,
    tyreTempC: 86,
    tyreWearPct: 0,
    tyreGripPct: 100,
    tyreCompound: params.tyreCompound,
    offTrack: false,
    onKerb: false,
    wrongWay: false,
    lateralSlip: 0,
    hitFlashTimer: 0,
    closestSampleIndex: params.sampleIndex,
    trackProgress: params.trackProgress,
    lateralOffset: 0,
    lap: 1,
    maxProgressInLap: 0,
    sectorReached: 0,
    currentLapTimeMs: 0,
    lastLapTimeMs: null,
    bestLapTimeMs: null,
    totalTimeMs: 0,
    sectorTimesMs: [null, null, null],
    sectorStartTimeMs: 0,
    finished: false,
    performanceMultiplier: params.performanceMultiplier ?? 1.0,
    trackLimitWarnings: 0,
    penaltySeconds: 0,
    currentLapInvalidated: false,
    offTrackDurationSec: 0,
    trackLimitCooldownSec: 0,
    collisionPenaltyCooldownSec: 0,
    pitPhase: 'none',
    pitRequested: false,
    pitNextCompound: params.tyreCompound,
    pitServiceTimerSec: 0,
    pitStopsCompleted: 0,
    pitSpeedCooldownSec: 0,
    pitBoxTargetT: params.pitBoxTargetT ?? PIT_LANE_CONFIG.boxTargetT,
    fuelKg: startFuel,
    fuelCapacityKg: Math.max(startFuel, 50),
    fuelBurnPerLapKg: 1.65,
    ffbTorque: 0,
    damagePct: 0,
    frontWingDamaged: false,
    retiredCrash: false,
    engineTempC: 88,
  };
}

function getCompoundSpec(compound: TyreCompound): {
  grip: number;
  wetGrip: number;
  wearRate: number;
  optimalTemp: number;
  warmupRate: number;
} {
  switch (compound) {
    case 'soft':
      return { grip: 1.15, wetGrip: 0.44, wearRate: 0.085, optimalTemp: 94, warmupRate: 1.25 };
    case 'medium':
      return { grip: 1.07, wetGrip: 0.46, wearRate: 0.048, optimalTemp: 97, warmupRate: 1.0 };
    case 'hard':
      return { grip: 1.0, wetGrip: 0.43, wearRate: 0.026, optimalTemp: 100, warmupRate: 0.78 };
    case 'inter':
      return { grip: 0.96, wetGrip: 0.98, wearRate: 0.052, optimalTemp: 80, warmupRate: 1.15 };
    case 'wet':
      return { grip: 0.87, wetGrip: 1.07, wearRate: 0.045, optimalTemp: 72, warmupRate: 1.05 };
  }
}

export function stepCarPhysics(
  car: CarPhysicsState,
  input: CarInput,
  track: TrackDefinition,
  dt: number,
  options: PhysicsStepOptions
): {
  crossedFinish: boolean;
  collidedBarrier: boolean;
  collidedTyreWall: boolean;
  crashSeverity: number;
  pitServicing: boolean;
  pitCompletedCompound: TyreCompound | null;
  penaltyEvent: { title: string; detail: string; severity: 'warning' | 'penalty' } | null;
} {
  const clampedDt = Math.min(dt, 0.05);
  if (car.hitFlashTimer > 0) {
    car.hitFlashTimer = Math.max(0, car.hitFlashTimer - clampedDt);
  }
  if (car.trackLimitCooldownSec > 0) {
    car.trackLimitCooldownSec = Math.max(0, car.trackLimitCooldownSec - clampedDt);
  }
  if (car.collisionPenaltyCooldownSec > 0) {
    car.collisionPenaltyCooldownSec = Math.max(0, car.collisionPenaltyCooldownSec - clampedDt);
  }
  if (car.pitSpeedCooldownSec > 0) {
    car.pitSpeedCooldownSec = Math.max(0, car.pitSpeedCooldownSec - clampedDt);
  }

  // Stationary / grid countdown: allow revving engine smoothly on the grid!
  if (!options.allowMovement) {
    const targetRpm = IDLE_RPM + input.throttle * (MAX_RPM - IDLE_RPM) * 0.86;
    car.rpm += (targetRpm - car.rpm) * (1 - Math.exp(-12 * clampedDt));
    car.throttle = input.throttle;
    car.brake = input.brake;
    car.steerAngle += (input.steer * 0.35 - car.steerAngle) * (1 - Math.exp(-10 * clampedDt));
    return {
      crossedFinish: false,
      collidedBarrier: false,
      collidedTyreWall: false,
      crashSeverity: 0,
      pitServicing: false,
      pitCompletedCompound: null,
      penaltyEvent: null,
    };
  }

  // Retired from terminal crash damage: coast rapidly to a halt
  if (car.retiredCrash) {
    car.vx *= Math.exp(-4.5 * clampedDt);
    car.vz *= Math.exp(-4.5 * clampedDt);
    car.x += car.vx * clampedDt;
    car.z += car.vz * clampedDt;
    car.speedMs = Math.hypot(car.vx, car.vz);
    car.throttle = 0;
    car.brake = 1;
    car.rpm += (IDLE_RPM - car.rpm) * (1 - Math.exp(-10 * clampedDt));
    car.drsActive = false;
    car.ersActive = false;
    return {
      crossedFinish: false,
      collidedBarrier: false,
      collidedTyreWall: false,
      crashSeverity: 0,
      pitServicing: false,
      pitCompletedCompound: null,
      penaltyEvent: null,
    };
  }

  // Handle Active Pit Box Tyre Service (car lifted on front & rear jacks for 2.3s)
  if (car.pitPhase === 'servicing') {
    const boxSample = sampleTrackAtProgress(track, car.pitBoxTargetT);
    const boxX = boxSample.x + boxSample.nx * PIT_LANE_CONFIG.laneCenterOffset;
    const boxZ = boxSample.z + boxSample.nz * PIT_LANE_CONFIG.laneCenterOffset;
    const boxYaw = Math.atan2(boxSample.tx, boxSample.tz);

    const alignAlpha = 1 - Math.exp(-12 * clampedDt);
    car.x += (boxX - car.x) * alignAlpha;
    car.z += (boxZ - car.z) * alignAlpha;
    let yawDiff = boxYaw - car.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    car.yaw += yawDiff * alignAlpha;

    car.vx = 0;
    car.vz = 0;
    car.speedMs = 0;
    car.angularVelocity = 0;
    car.longAccelMs2 = 0;
    car.lateralSlip = 0;
    car.gear = 1;
    car.drsActive = false;
    car.ersActive = false;
    car.throttle = input.throttle;
    car.brake = 0;
    const revRpm = 5800 + input.throttle * 4800;
    car.rpm += (revRpm - car.rpm) * (1 - Math.exp(-14 * clampedDt));
    car.roll *= 0.85;

    car.totalTimeMs += clampedDt * 1000;
    car.currentLapTimeMs += clampedDt * 1000;
    car.pitServiceTimerSec += clampedDt;

    const p = Math.min(1, car.pitServiceTimerSec / PIT_LANE_CONFIG.serviceDurationSec);
    if (p < 0.12) {
      // Braking suspension settle
      car.y = 0;
      car.pitch = -0.022 * (1 - p / 0.12);
    } else if (p < 0.25) {
      // Front jack engages slightly ahead of rear jack, lifting chassis +0.17m
      const liftT = (p - 0.12) / 0.13;
      const smooth = liftT * liftT * (3 - 2 * liftT);
      car.y = smooth * 0.17;
      car.pitch = Math.sin(liftT * Math.PI) * 0.018;
    } else if (p < 0.80) {
      // Car elevated steady on front + rear jacks during 4-wheel swap
      car.y = 0.17;
      car.pitch = 0.002;
    } else if (p < 0.94) {
      // Jacks drop car back onto tarmac with suspension compression bounce
      const dropT = (p - 0.80) / 0.14;
      const bounce = dropT > 0.72 ? Math.sin(((dropT - 0.72) / 0.28) * Math.PI) * -0.016 : 0;
      car.y = Math.max(0, (1 - dropT) * 0.17 + bounce);
      car.pitch = -Math.sin(dropT * Math.PI) * 0.016;
    } else {
      car.y = 0;
      car.pitch = 0;
    }

    if (car.pitServiceTimerSec >= PIT_LANE_CONFIG.serviceDurationSec) {
      const repairedDamage = car.damagePct >= 10;
      car.y = 0;
      car.pitch = 0;
      car.tyreCompound = car.pitNextCompound;
      car.tyreWearPct = 0;
      car.tyreTempC = 86;
      car.tyreGripPct = 100;
      if (car.fuelKg < 14) {
        car.fuelKg = Math.min(car.fuelCapacityKg, car.fuelKg + 18);
      }
      car.damagePct = 0;
      car.frontWingDamaged = false;
      car.pitStopsCompleted += 1;
      car.pitRequested = false;
      car.pitPhase = 'exiting';
      car.pitServiceTimerSec = 0;
      return {
        crossedFinish: false,
        collidedBarrier: false,
        collidedTyreWall: false,
        crashSeverity: 0,
        pitServicing: false,
        pitCompletedCompound: car.tyreCompound,
        penaltyEvent: {
          title: 'Green Light — Go!',
          detail: repairedDamage
            ? `Wing repaired & ${car.tyreCompound.toUpperCase()} tyres fitted (${PIT_LANE_CONFIG.serviceDurationSec.toFixed(1)}s)`
            : `Fresh ${car.tyreCompound.toUpperCase()} tyres fitted (${PIT_LANE_CONFIG.serviceDurationSec.toFixed(1)}s stop)`,
          severity: 'warning',
        },
      };
    }

    return {
      crossedFinish: false,
      collidedBarrier: false,
      collidedTyreWall: false,
      crashSeverity: 0,
      pitServicing: true,
      pitCompletedCompound: null,
      penaltyEvent: null,
    };
  }
  car.y = 0;

  const fwdX = Math.sin(car.yaw);
  const fwdZ = Math.cos(car.yaw);
  const rightX = -Math.cos(car.yaw);
  const rightZ = Math.sin(car.yaw);

  // Decompose current world velocity into car local frame
  let vForward = car.vx * fwdX + car.vz * fwdZ;
  let vLateral = car.vx * rightX + car.vz * rightZ;
  const speed = Math.hypot(vForward, vLateral);
  car.speedMs = speed;

  // Closest track sample evaluation
  const closest = findClosestTrackPoint(track, car.x, car.z, car.closestSampleIndex);
  const sample: TrackSample = closest.sample;

  const prevProgress = car.trackProgress;
  car.closestSampleIndex = sample.index;
  car.trackProgress = sample.t;
  car.lateralOffset = closest.lateralOffset;

  const inPitLane = isInPitLaneBounds(sample.t, closest.lateralOffset);
  const inPitBox = isInPitBoxZone(sample.t, closest.lateralOffset, car.pitBoxTargetT);

  // Update Pit Phase transitions
  if (car.pitPhase === 'exiting') {
    if (!isPitCorridorProgress(sample.t) || closest.lateralOffset < 8.5) {
      car.pitPhase = car.pitRequested ? 'requested' : 'none';
    }
  } else if (inPitLane) {
    car.pitPhase = 'in_lane';
  } else if (car.pitRequested) {
    car.pitPhase = 'requested';
  } else {
    car.pitPhase = 'none';
  }

  const absLat = Math.abs(closest.lateralOffset);
  car.onKerb = !inPitLane && absLat >= sample.halfWidth - 0.7 && absLat <= sample.halfWidth + 1.35;
  car.offTrack = !inPitLane && absLat > sample.halfWidth + 1.25;
  const forwardDotTrack = fwdX * sample.tx + fwdZ * sample.tz;
  car.wrongWay = speed > 4 && forwardDotTrack < -0.35;

  // Slipstream & DRS availability
  car.inSlipstream = Boolean(input.inSlipstream) && !inPitLane && speed > 28;
  car.drsAvailable = sample.drsZone && !car.offTrack && !inPitLane && speed > 36;
  if (!car.drsAvailable || input.brake > 0.15) {
    car.drsActive = false;
  } else if (input.drsRequested) {
    car.drsActive = true;
  }

  // ERS MGU-K Harvesting (under braking) & Overtake Deployment
  if (input.brake > 0.2 && speed > 18) {
    car.ersPct = Math.min(100, car.ersPct + input.brake * 11.5 * clampedDt);
  }
  const wantsErs = Boolean(input.ersRequested) && !inPitLane && input.throttle > 0.65 && car.ersPct > 2;
  car.ersActive = wantsErs;
  if (car.ersActive) {
    car.ersPct = Math.max(0, car.ersPct - 15.5 * clampedDt);
  } else if (input.throttle > 0.1 && speed > 12) {
    // Subtle MGU-H regeneration at high RPM
    car.ersPct = Math.min(100, car.ersPct + 1.1 * clampedDt);
  }

  // Gearbox logic (supports clean Automatic & Manual Reverse Gear!)
  const isManual = car.isPlayer && options.gearboxMode === 'manual';
  if (isManual) {
    if (input.shiftUp && car.gear < 8) {
      car.gear = car.gear <= 0 ? 1 : car.gear + 1;
    } else if (input.shiftDown && car.gear > -1) {
      car.gear = car.gear === 1 ? -1 : car.gear - 1;
    }
  } else {
    if (vForward < 0.7 && input.brake > 0.25 && input.throttle < 0.1) {
      car.gear = -1;
    } else if (car.gear === -1) {
      if (input.throttle > 0.2 && vForward >= -0.8) {
        car.gear = 1;
      }
      // Otherwise stay in Reverse (-1) while stationary or reversing!
    } else if (car.gear < 1) {
      car.gear = 1;
    }
  }

  const absSpeed = Math.abs(vForward);
  const effectiveGear = Math.max(1, car.gear);
  const gearRatio = GEAR_RATIOS[effectiveGear] ?? 1.0;
  const wheelBasedRpm = IDLE_RPM + absSpeed * gearRatio * 102;

  if (!isManual && car.gear >= 1) {
    if (wheelBasedRpm > 12350 && car.gear < 8 && input.throttle > 0.2) {
      car.gear++;
    } else if (wheelBasedRpm < 7000 && car.gear > 1) {
      car.gear--;
    }
  }

  const activeRatio = car.gear === -1 ? 3.5 : GEAR_RATIOS[Math.max(1, car.gear)];
  const targetRpm = Math.min(
    MAX_RPM,
    Math.max(IDLE_RPM, IDLE_RPM + absSpeed * activeRatio * 102 + input.throttle * 1200)
  );
  car.rpm += (targetRpm - car.rpm) * (1 - Math.exp(-16 * clampedDt));

  // Mode tuning parameters (Arcade vs Realistic vs Simulator)
  const modeTuning = {
    arcade: {
      gripBonus: 1.24,
      lateralDamp: 11.8,
      steerResponsiveness: 10.5,
      offTrackGrip: 0.78,
      offTrackDrag: 0.9,
      spinRisk: 0.0,
      loadSensitivity: 0.08,
    },
    realistic: {
      gripBonus: 1.05,
      lateralDamp: 8.4,
      steerResponsiveness: 8.8,
      offTrackGrip: 0.58,
      offTrackDrag: 1.75,
      spinRisk: 0.28,
      loadSensitivity: 0.16,
    },
    simulator: {
      gripBonus: 0.96,
      lateralDamp: 7.0,
      steerResponsiveness: 7.6,
      offTrackGrip: 0.44,
      offTrackDrag: 2.6,
      spinRisk: 0.56,
      loadSensitivity: 0.24,
    },
  }[options.drivingMode];

  // Advanced Physics: Weather + Compound + Custom Setup (Wings, Suspension, Ride Height, Tyre PSI, Fuel)
  const setup = options.setup ?? DEFAULT_PHYSICS_SETUP;
  const damageMult = options.damageMultiplier ?? 1.0;
  const tyreWearMult = options.tyreWearMultiplier ?? 1.0;
  const fuelBurnOn = options.fuelBurnEnabled !== false;
  const ffbStrength = options.ffbStrength ?? 1.0;

  const avgWing = (setup.frontWing + setup.rearWing) * 0.5; // 1..50 (balanced ~29)
  const avgWingNorm = avgWing / 29; // ~0.42 (low drag) .. 1.0 (balanced) .. 1.65 (max downforce)
  const wingBalanceDelta = (setup.frontWing - setup.rearWing) * 0.0055; // + = sharper nose
  const rideHeightGroundEffect = 1 + (22 - setup.rideHeightMm) * 0.0055; // lower ride height = stronger floor suction
  const suspNorm = (setup.suspensionStiffness - 6) * 0.04; // stiffer = sharper turn-in & less roll
  const psiFrontPenalty = Math.abs(setup.frontTyrePsi - 23.0) * 0.012;
  const psiRearPenalty = Math.abs(setup.rearTyrePsi - 21.0) * 0.012;
  const psiGripScale = Math.max(0.92, 1.015 - psiFrontPenalty - psiRearPenalty);

  const wetness = Math.max(0, Math.min(1, options.trackWetness ?? 0));
  const compound = getCompoundSpec(car.tyreCompound);
  const isSlick = car.tyreCompound === 'soft' || car.tyreCompound === 'medium' || car.tyreCompound === 'hard';
  let effectiveCompoundGrip = compound.grip;
  if (isSlick) {
    const wetBlend = Math.pow(wetness, 0.72);
    effectiveCompoundGrip = compound.grip * (1 - wetBlend) + compound.wetGrip * wetBlend;
  } else if (car.tyreCompound === 'inter') {
    if (wetness < 0.16) {
      effectiveCompoundGrip = 0.78 + (wetness / 0.16) * 0.16;
    } else if (wetness <= 0.72) {
      effectiveCompoundGrip = 1.04;
    } else {
      effectiveCompoundGrip = 0.95;
    }
  } else {
    if (wetness < 0.18) {
      effectiveCompoundGrip = 0.64 + (wetness / 0.18) * 0.24;
    } else {
      effectiveCompoundGrip = 0.98 + wetness * 0.12;
    }
  }

  const slickAquaplane = isSlick
    ? Math.pow(wetness, 0.9) * 0.62
    : car.tyreCompound === 'inter'
      ? Math.max(0, wetness - 0.65) * 0.30
      : 0;

  const wearPenalty = 1 - Math.min(0.32, car.tyreWearPct * 0.0032);
  const tempDelta = Math.abs(car.tyreTempC - compound.optimalTemp);
  const thermalFactor = Math.max(0.72, 1 - Math.max(0, tempDelta - 12) * 0.0052);
  const wetGripRatio = effectiveCompoundGrip / Math.max(0.8, compound.grip);
  car.tyreGripPct = Math.round(Math.max(26, Math.min(100, wearPenalty * thermalFactor * wetGripRatio * psiGripScale * 100)));

  const kerbRidePenalty = car.onKerb && setup.rideHeightMm < 16 ? 0.88 : 0.94;
  const surfaceGrip = car.offTrack ? modeTuning.offTrackGrip : car.onKerb ? kerbRidePenalty : 1.0;

  // Aerodynamic downforce (front/rear wings + ground-effect ride height)
  const drsAeroScale = car.drsActive ? 0.74 : 1.0;
  const dirtyAirScale = car.inSlipstream && speed > 42 ? 0.91 : 1.0;
  const damageAeroScale = car.frontWingDamaged
    ? Math.max(0.68, 1 - (car.damagePct / 100) * 0.32)
    : 1 - (car.damagePct / 100) * 0.12;
  const setupAeroArea = (2.68 + avgWingNorm * 0.48) * Math.max(0.88, Math.min(1.12, rideHeightGroundEffect));
  const aeroDownforceN =
    0.5 * 1.225 * setupAeroArea * drsAeroScale * dirtyAirScale * damageAeroScale * (speed * speed);

  // Longitudinal weight transfer between front & rear axles (mass scales with live fuel!)
  const carMassKg = 768 + (fuelBurnOn ? car.fuelKg * 0.85 : 34);
  const staticWeightN = carMassKg * 9.81;
  const longTransferN = Math.max(-2600, Math.min(2600, (car.longAccelMs2 * carMassKg * 0.31) / 3.4));
  const frontLoadN = Math.max(1400, staticWeightN * 0.46 + aeroDownforceN * (0.42 + wingBalanceDelta) - longTransferN);
  const rearLoadN = Math.max(1400, staticWeightN * 0.54 + aeroDownforceN * (0.58 - wingBalanceDelta) + longTransferN);

  const frontLoadFactor = Math.pow(frontLoadN / (staticWeightN * 0.46), 1 - modeTuning.loadSensitivity);
  const rearLoadFactor = Math.pow(rearLoadN / (staticWeightN * 0.54), 1 - modeTuning.loadSensitivity);
  const axleBalanceGrip = 0.46 * frontLoadFactor + 0.54 * rearLoadFactor;

  const totalGrip =
    effectiveCompoundGrip *
    psiGripScale *
    modeTuning.gripBonus *
    wearPenalty *
    thermalFactor *
    surfaceGrip *
    Math.min(2.6, axleBalanceGrip);

  // Engine drive force + MGU-K launch & ERS overtake boost + fuel weight/starvation
  const outOfFuel = fuelBurnOn && car.fuelKg <= 0.05;
  const torqueCurve = 0.78 + 0.22 * Math.sin(Math.min(1, car.rpm / 12200) * Math.PI * 0.85);
  const mgukLaunchBoost = car.gear >= 1 && car.gear <= 3 ? 1.24 : 1.0;
  const ersDeployBoost = car.ersActive && !outOfFuel ? 1.15 : 1.0;
  const fuelMassAccelScale = 798 / carMassKg;
  const damagePowerScale = (1 - (car.damagePct / 100) * 0.15) * (outOfFuel ? 0.52 : 1.0);
  const wetDriveTraction = Math.max(0.45, 1 - slickAquaplane * 0.85);
  const dryWetTractionPenalty = !isSlick && wetness < 0.16 ? (car.tyreCompound === 'wet' ? 0.84 : 0.92) : 1.0;
  const baseDriveAccel =
    car.gear === -1
      ? 14.0
      : (25.0 * (gearRatio / 2.2) * 0.58 + 12.2) *
        torqueCurve *
        mgukLaunchBoost *
        ersDeployBoost *
        damagePowerScale *
        fuelMassAccelScale *
        wetDriveTraction *
        dryWetTractionPenalty *
        car.performanceMultiplier;

  let throttleEff = input.throttle;
  let brakeEff = input.brake;
  let steerInputEff = input.steer;

  // Pit Assist Guidance when Box Requested & Pit Corridor / Pit Speed Limiter (player & AI!)
  let pitSpeedingPenalty: { title: string; detail: string; severity: 'warning' | 'penalty' } | null = null;
  if (
    car.pitRequested &&
    !inPitLane &&
    vForward > 1.5 &&
    sample.t >= PIT_LANE_CONFIG.entryStartT &&
    sample.t < PIT_LANE_CONFIG.wallStartT - 0.002 &&
    closest.lateralOffset > -7.5
  ) {
    if (!car.isPlayer || input.steer < 0.35) {
      const lookProgress = ((sample.t + 14 / track.totalLength) % 1 + 1) % 1;
      const lookSample = sampleTrackAtProgress(track, lookProgress);
      const aimX = lookSample.x + lookSample.nx * PIT_LANE_CONFIG.laneCenterOffset;
      const aimZ = lookSample.z + lookSample.nz * PIT_LANE_CONFIG.laneCenterOffset;
      const aimYaw = Math.atan2(aimX - car.x, aimZ - car.z);
      let yawErr = aimYaw - car.yaw;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      steerInputEff = Math.max(-1.0, Math.min(1.0, yawErr * 2.8));
      if (vForward > 16) {
        throttleEff = 0;
        brakeEff = Math.max(brakeEff, Math.min(0.95, (vForward - 16) * 0.16));
      } else {
        throttleEff = Math.min(throttleEff, 0.55);
      }
    }
  }

  if (inPitLane && vForward >= -0.5) {
    if (car.pitRequested || car.pitPhase === 'exiting') {
      const targetLat =
        car.pitPhase === 'exiting' && sample.t > PIT_LANE_CONFIG.wallEndT && sample.t < 0.5
          ? 3.5
          : PIT_LANE_CONFIG.laneCenterOffset;
      if (!car.isPlayer || Math.abs(input.steer) < 0.3) {
        const lookProgress = ((sample.t + 12 / track.totalLength) % 1 + 1) % 1;
        const lookSample = sampleTrackAtProgress(track, lookProgress);
        const aimX = lookSample.x + lookSample.nx * targetLat;
        const aimZ = lookSample.z + lookSample.nz * targetLat;
        const aimYaw = Math.atan2(aimX - car.x, aimZ - car.z);
        let yawErr = aimYaw - car.yaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        steerInputEff = Math.max(-1.0, Math.min(1.0, yawErr * 2.8));
      }
    }

    // FIA Pit Speed Limiter (80 km/h) + Pit Speeding Penalty check
    if (car.isPlayer && isPitWallProgress(sample.t) && vForward > PIT_LANE_CONFIG.speedLimitMs + 5.2 && !car.pitRequested) {
      if (car.pitSpeedCooldownSec <= 0) {
        car.pitSpeedCooldownSec = 4.0;
        car.penaltySeconds += 5;
        pitSpeedingPenalty = {
          title: '+5s Pit Lane Speeding',
          detail: 'Exceeded 80 km/h pit lane limit',
          severity: 'penalty',
        };
      }
    }

    const entryLimitMs =
      car.pitRequested && !isPitWallProgress(sample.t) && sample.t > 0.8
        ? 16.5
        : PIT_LANE_CONFIG.speedLimitMs;
    if ((car.pitRequested || isPitWallProgress(sample.t)) && vForward > entryLimitMs) {
      throttleEff = 0;
      brakeEff = Math.max(brakeEff, Math.min(1.0, (vForward - entryLimitMs) * 0.22));
    }

    // Trigger Smooth Pit Box Mark Stop
    if (inPitBox && car.pitPhase !== 'exiting' && (car.pitRequested || (car.isPlayer && vForward < 22))) {
      const boxSample = sampleTrackAtProgress(track, car.pitBoxTargetT);
      const boxX = boxSample.x + boxSample.nx * PIT_LANE_CONFIG.laneCenterOffset;
      const boxZ = boxSample.z + boxSample.nz * PIT_LANE_CONFIG.laneCenterOffset;
      const distToBox = Math.hypot(boxX - car.x, boxZ - car.z);
      const aheadDot = (boxX - car.x) * fwdX + (boxZ - car.z) * fwdZ;

      if (distToBox <= 3.6 && Math.abs(vForward) <= 2.6) {
        car.pitPhase = 'servicing';
        car.pitServiceTimerSec = 0;
        car.vx = 0;
        car.vz = 0;
        car.speedMs = 0;
        return {
          crossedFinish: false,
          collidedBarrier: false,
          collidedTyreWall: false,
          crashSeverity: 0,
          pitServicing: true,
          pitCompletedCompound: null,
          penaltyEvent: pitSpeedingPenalty,
        };
      } else if (aheadDot > -2.0 && distToBox < 28) {
        const desiredSpeed = Math.max(0.8, Math.min(18, (distToBox - 1.2) * 0.82));
        if (vForward > desiredSpeed) {
          throttleEff = 0;
          brakeEff = Math.min(0.96, (vForward - desiredSpeed) * 0.22 + 0.3);
        } else if (vForward < desiredSpeed - 1.2 && car.pitRequested) {
          throttleEff = 0.28;
          brakeEff = 0;
        }
      }
    }
  }

  // Wheelspin traction challenge in low gears under hard throttle & steering (amplified on wet slicks)
  let wheelspinSlip = 0;
  if (
    options.drivingMode !== 'arcade' &&
    car.gear >= 1 &&
    car.gear <= 2 &&
    throttleEff > 0.82 &&
    speed > 4 &&
    speed < 36
  ) {
    const tractionDemand = throttleEff * (1 + Math.abs(steerInputEff) * 0.55);
    const availableRearTraction = rearLoadFactor * effectiveCompoundGrip * wearPenalty * surfaceGrip;
    if (tractionDemand > availableRearTraction * 1.05) {
      wheelspinSlip = (tractionDemand - availableRearTraction) * (modeTuning.spinRisk + slickAquaplane * 0.4) * 0.65;
      if (options.drivingMode === 'simulator') {
        throttleEff *= 0.9;
      }
    }
  }

  let longAccel = 0;
  if (car.gear === -1) {
    if (isManual) {
      if (throttleEff > 0.05 && vForward > -22) {
        longAccel -= throttleEff * 14.5;
      }
      if (brakeEff > 0.05 && vForward < -0.3) {
        longAccel += brakeEff * 28.0;
      }
    } else {
      if (brakeEff > 0.05 && vForward > -22) {
        longAccel -= brakeEff * 14.5;
      }
      if (throttleEff > 0.05 && vForward < -0.3) {
        longAccel += throttleEff * 28.0;
      }
    }
  } else {
    longAccel += throttleEff * baseDriveAccel;
  }

  // Carbon-ceramic brakes scale with front load, downforce & track wetness
  let brakeLockupSlip = 0;
  if (car.gear >= 1 && brakeEff > 0) {
    const wetBrakePenalty = 1 - slickAquaplane * 0.72;
    const brakeCapacity = (33.5 + 14.0 * Math.min(1, frontLoadN / 7500)) * surfaceGrip * wetBrakePenalty;
    const brakeForce = brakeEff * brakeCapacity;
    if (brakeEff > 0.85 && speed > 12 && speed < 48 && options.drivingMode !== 'arcade') {
      brakeLockupSlip = (brakeEff - 0.82) * (2.2 + slickAquaplane * 1.8) * (1 - Math.min(0.6, speed / 75));
    }
    if (vForward > 0.5) {
      longAccel -= brakeForce * (1 - brakeLockupSlip * 0.12);
    } else if (vForward > -0.5) {
      vForward = 0;
    }
  }

  // Aerodynamic drag (scales with setup wing angle, DRS, Slipstream tow!) + rolling resistance + standing water drag
  const baseDragFromWings = 0.00215 + avgWingNorm * 0.00033;
  let dragCoeff = car.drsActive ? baseDragFromWings * 0.81 : baseDragFromWings;
  if (car.inSlipstream) {
    dragCoeff *= 0.82;
  }
  const aeroDrag = dragCoeff * vForward * Math.abs(vForward);
  const wetWaterDrag = wetness * 0.065 * Math.abs(vForward);
  const dryWetTreadDrag = !isSlick && wetness < 0.16 ? (car.tyreCompound === 'wet' ? 0.042 : 0.022) * Math.abs(vForward) : 0;
  const rollingResist = 0.65 + wetWaterDrag + dryWetTreadDrag + (car.offTrack ? modeTuning.offTrackDrag * Math.abs(vForward) * 0.14 : 0);
  longAccel -= aeroDrag + Math.sign(vForward) * rollingResist;
  car.longAccelMs2 = longAccel;

  // Update forward velocity
  vForward += longAccel * clampedDt;
  if (car.gear >= 1 && throttleEff < 0.05 && brakeEff > 0.05 && Math.abs(vForward) < 0.4) {
    vForward = 0;
  }
  const wingTopSpeedAdjust = (1.0 - avgWingNorm) * 4.5;
  const topSpeedBonus =
    (car.drsActive ? 5.2 : 0) +
    (car.ersActive && !outOfFuel ? 4.2 : 0) +
    (car.inSlipstream ? 3.5 : 0) +
    wingTopSpeedAdjust;
  const wrongTyreTopSpeedScale =
    !isSlick && wetness < 0.16
      ? car.tyreCompound === 'wet'
        ? 0.87
        : 0.93
      : isSlick && wetness > 0.55
        ? 0.92
        : 1.0;
  const maxSpeedDamageScale = (1 - (car.damagePct / 100) * 0.14) * (outOfFuel ? 0.62 : 1.0);
  const maxSpeedMs = (91.2 + topSpeedBonus) * car.performanceMultiplier * maxSpeedDamageScale * wrongTyreTopSpeedScale;
  vForward = Math.max(-22, Math.min(maxSpeedMs, vForward));

  // Speed-sensitive steering angle (stiffer suspension sharpens initial turn-in slightly)
  const speedRatio = Math.min(1, speed / 78);
  const maxSteerAngle = 0.44 - 0.27 * Math.pow(speedRatio, 0.82);
  const targetSteer = steerInputEff * maxSteerAngle;
  car.steerAngle +=
    (targetSteer - car.steerAngle) *
    (1 - Math.exp(-modeTuning.steerResponsiveness * (1 + suspNorm * 0.8) * clampedDt));

  // Pacejka-inspired front/rear slip-angle yaw dynamics
  const wheelbase = 3.4;
  const directionSign = vForward >= -0.2 ? 1 : -1;
  const kinematicYawRate =
    (Math.min(Math.abs(vForward), 88) / wheelbase) * Math.tan(car.steerAngle) * directionSign;

  // Front load & wing integrity limit max cornering yaw
  const frontUndersteerScale =
    Math.min(1.22, frontLoadFactor) *
    (1 - brakeLockupSlip * 0.28) *
    (car.frontWingDamaged ? 0.86 : 1.0);
  const maxCorneringYaw =
    (3.45 * totalGrip * frontUndersteerScale) / Math.max(8, Math.abs(vForward));
  const clampedYawRate =
    Math.abs(kinematicYawRate) > maxCorneringYaw && Math.abs(vForward) > 12
      ? Math.sign(kinematicYawRate) *
        (maxCorneringYaw + (Math.abs(kinematicYawRate) - maxCorneringYaw) * 0.24)
      : kinematicYawRate;

  const donutSpinActive =
    Boolean(car.finished && options.allowPostFinishDonuts && !car.retiredCrash) &&
    input.throttle > 0.35 &&
    Math.abs(input.steer) > 0.22;

  const slipKick =
    ((modeTuning.spinRisk + slickAquaplane * 0.35) * Math.max(0, throttleEff - 0.72) * (car.gear <= 2 ? 0.52 : 0.12) +
      wheelspinSlip * 0.45) *
      Math.sign(car.steerAngle) +
    (donutSpinActive ? Math.sign(input.steer) * input.throttle * 2.65 : 0);

  car.angularVelocity +=
    (clampedYawRate + slipKick - car.angularVelocity) * (1 - Math.exp(-13 * clampedDt));
  car.yaw += car.angularVelocity * clampedDt;

  // Lateral slip damping (aquaplaning reduces lateral grip on slicks in heavy rain)
  const lateralGripDamp =
    modeTuning.lateralDamp *
    (car.offTrack ? 0.52 : 1.0) *
    (1 - slickAquaplane * 0.58) *
    (donutSpinActive ? 0.42 : 1.0) *
    Math.min(1.55, totalGrip * Math.min(1.15, rearLoadFactor));
  vLateral += (vForward * car.angularVelocity * 0.115 - vLateral * lateralGripDamp) * clampedDt;
  car.lateralSlip = Math.min(
    1.6,
    Math.abs(vLateral) / 9.2 + wheelspinSlip * 0.55 + brakeLockupSlip * 0.45 + (donutSpinActive ? 0.95 : 0)
  );

  // Reconstruct world velocity and advance position
  const newFwdX = Math.sin(car.yaw);
  const newFwdZ = Math.cos(car.yaw);
  const newRightX = -Math.cos(car.yaw);
  const newRightZ = Math.sin(car.yaw);

  car.vx = newFwdX * vForward + newRightX * vLateral;
  car.vz = newFwdZ * vForward + newRightZ * vLateral;
  car.x += car.vx * clampedDt;
  car.z += car.vz * clampedDt;

  // Wheel spin, chassis suspension pitch/roll (scales with suspensionStiffness) & FFB self-aligning torque
  car.wheelSpinAngle += (vForward / 0.34) * clampedDt;
  const suspTravelScale = 1.0 - suspNorm * 1.4;
  const targetPitch = Math.max(-0.048, Math.min(0.048, -longAccel * 0.00125 * suspTravelScale));
  const targetRoll = Math.max(
    -0.06,
    Math.min(0.06, car.angularVelocity * Math.min(speed, 48) * 0.001 * suspTravelScale)
  );
  car.pitch += (targetPitch - car.pitch) * (1 - Math.exp(-10 * clampedDt));
  car.roll += (targetRoll - car.roll) * (1 - Math.exp(-10 * clampedDt));

  const rawFfb =
    (car.angularVelocity * Math.min(1.2, speed / 35) * 0.36 - vLateral * 0.045) *
      (1 - slickAquaplane * 0.42) +
    (car.onKerb && speed > 8 ? Math.sin(car.wheelSpinAngle * 3.2) * 0.25 : 0);
  car.ffbTorque = Math.max(-1, Math.min(1, rawFfb * ffbStrength));

  car.throttle = throttleEff;
  car.brake = brakeEff;

  // Tyre temperature, pressure & wear dynamics + Fuel Burn per Lap
  const workHeat =
    (Math.abs(car.angularVelocity) * speed * 0.068 +
      brakeEff * 9.5 +
      wheelspinSlip * 12) *
    clampedDt;
  const wetCoolingOffset = wetness * 18;
  const psiHeatOffset = (23.0 - setup.frontTyrePsi) * 2.2;
  const dryTreadOverheat =
    !isSlick && wetness < 0.18
      ? (car.tyreCompound === 'wet' ? 48 : 32) * (1 - wetness / 0.18) * Math.min(1, speed / 26)
      : 0;
  const targetTemp =
    76 - wetCoolingOffset + psiHeatOffset + dryTreadOverheat + Math.min(54, workHeat * 26 * compound.warmupRate + speed * 0.24);
  const thermalRate = dryTreadOverheat > 5 ? 1.15 : 0.55;
  car.tyreTempC += (targetTemp - car.tyreTempC) * (1 - Math.exp(-thermalRate * clampedDt));
  if (!inPitLane) {
    const dryWetWearMult = !isSlick && wetness < 0.16 ? (car.tyreCompound === 'wet' ? 4.4 : 2.8) : 1.0;
    const psiWearMult = 1 + (psiFrontPenalty + psiRearPenalty) * 2.4;
    car.tyreWearPct = Math.min(
      100,
      car.tyreWearPct +
        compound.wearRate *
          dryWetWearMult *
          psiWearMult *
          tyreWearMult *
          (0.45 + car.lateralSlip * 1.55 + (car.offTrack ? 1.6 : 0)) *
          clampedDt
    );

    if (fuelBurnOn && car.fuelKg > 0) {
      const burnRateKgSec = 0.012 + input.throttle * 0.048 + (car.ersActive ? 0.008 : 0);
      car.fuelKg = Math.max(0, car.fuelKg - burnRateKgSec * clampedDt);
      const instantLapBurn = burnRateKgSec * 24; // calibrated for ~1.6-2.0 km lap duration (~25-32s)
      car.fuelBurnPerLapKg += (instantLapBurn - car.fuelBurnPerLapKg) * (1 - Math.exp(-0.4 * clampedDt));
    }
  }

  // Power-unit thermal model (climbs on sustained full throttle + ERS + damage, cools on lift-and-coast)
  const rpmRatio = Math.max(0, (car.rpm - IDLE_RPM) / (MAX_RPM - IDLE_RPM));
  const coolingDeficit = Math.max(0, 1 - speed / 48) * 9.5 + car.damagePct * 0.22;
  const targetEngineTemp =
    84 +
    input.throttle * (16 + rpmRatio * 12) +
    (car.ersActive ? 12 : 0) +
    coolingDeficit -
    wetness * 5 -
    (input.throttle < 0.18 ? 10 : 0);
  car.engineTempC = Math.max(
    76,
    Math.min(126, car.engineTempC + (targetEngineTemp - car.engineTempC) * (1 - Math.exp(-0.22 * clampedDt)))
  );

  // Full 8-Point Car Hull Containment vs Tyre Guardrails, Armco Barriers & Pit Wall (zero wall phasing!)
  let collidedBarrier = false;
  let collidedTyreWall = false;
  let crashSeverity = 0;
  let penaltyEvent: { title: string; detail: string; severity: 'warning' | 'penalty' } | null =
    pitSpeedingPenalty;

  const postMove = findClosestTrackPoint(track, car.x, car.z, car.closestSampleIndex);
  const inPostCorridor = isPitCorridorProgress(postMove.sample.t);
  const inPostPitWall = isPitWallProgress(postMove.sample.t);

  const postFwdX = Math.sin(car.yaw);
  const postFwdZ = Math.cos(car.yaw);
  const postRightX = -Math.cos(car.yaw);
  const postRightZ = Math.sin(car.yaw);

  // Local chassis perimeter offsets (right, forward) covering nosecone, front wing, sidepods, rear wheels
  const hullOffsets: ReadonlyArray<readonly [number, number]> = [
    [0, 2.82],
    [-1.02, 2.38],
    [1.02, 2.38],
    [-1.02, 0.0],
    [1.02, 0.0],
    [-1.02, -2.18],
    [1.02, -2.18],
    [0, -2.35],
  ];

  let minHullLat = Infinity;
  let maxHullLat = -Infinity;
  let minHullForwardSum = 0;
  let maxHullForwardSum = 0;
  let minCount = 0;
  let maxCount = 0;

  for (let h = 0; h < hullOffsets.length; h++) {
    const [hr, hf] = hullOffsets[h];
    const hx = car.x + postRightX * hr + postFwdX * hf;
    const hz = car.z + postRightZ * hr + postFwdZ * hf;
    const hLat =
      (hx - postMove.sample.x) * postMove.sample.nx +
      (hz - postMove.sample.z) * postMove.sample.nz;
    if (hLat < minHullLat) {
      minHullLat = hLat;
      minHullForwardSum = hf;
      minCount = 1;
    } else if (Math.abs(hLat - minHullLat) < 0.05) {
      minHullForwardSum += hf;
      minCount++;
    }
    if (hLat > maxHullLat) {
      maxHullLat = hLat;
      maxHullForwardSum = hf;
      maxCount = 1;
    } else if (Math.abs(hLat - maxHullLat) < 0.05) {
      maxHullForwardSum += hf;
      maxCount++;
    }
  }

  const isCornerZone = Math.abs(postMove.sample.curvature) > 0.0045;
  const outerCornerSide = postMove.sample.curvature > 0 ? -1 : 1;
  // Inner face of corner tyre stack (14.3 - 0.6 = 13.7m) vs straight tyre stack (15.35 - 0.6 = 14.75m)
  const leftWallLat = -(isCornerZone && outerCornerSide === -1 ? 13.7 : 14.75);
  const rightWallLat = inPostCorridor
    ? PIT_LANE_CONFIG.laneMaxOffset - 0.15
    : isCornerZone && outerCornerSide === 1
      ? 13.7
      : 14.75;

  if (minHullLat < leftWallLat || maxHullLat > rightWallLat) {
    collidedBarrier = true;
    const hitLeft = minHullLat < leftWallLat;
    collidedTyreWall = !(inPostCorridor && !hitLeft);
    const sign = hitLeft ? -1 : 1;
    const pushDist = hitLeft ? leftWallLat - minHullLat : rightWallLat - maxHullLat;
    car.x += postMove.sample.nx * pushDist;
    car.z += postMove.sample.nz * pushDist;

    const vn = car.vx * postMove.sample.nx + car.vz * postMove.sample.nz;
    if (vn * sign > 0) {
      const impactVel = Math.abs(vn);
      const rebound = collidedTyreWall ? 1.18 : 1.24;
      const damp = collidedTyreWall ? 0.76 : 0.82;
      car.vx -= postMove.sample.nx * vn * rebound;
      car.vz -= postMove.sample.nz * vn * rebound;
      car.vx *= damp;
      car.vz *= damp;
      car.hitFlashTimer = 0.08;

      // Deflect yaw away from wall when nose or tail strikes at an angle
      const contactForwardAvg = hitLeft
        ? minHullForwardSum / Math.max(1, minCount)
        : maxHullForwardSum / Math.max(1, maxCount);
      if (Math.abs(contactForwardAvg) > 0.5 && impactVel > 4) {
        const yawTorqueSign = (hitLeft ? -1 : 1) * Math.sign(contactForwardAvg);
        car.angularVelocity += yawTorqueSign * Math.min(3.5, impactVel * 0.11);
      }

      if (impactVel > 6.5) {
        const sev = Math.min(1, (impactVel - 6.5) / 28);
        crashSeverity = Math.max(crashSeverity, sev);
        const dmgGain = sev * (collidedTyreWall ? 38 : 48) * damageMult;
        const prevWing = car.frontWingDamaged;
        car.damagePct = Math.min(100, car.damagePct + dmgGain);
        if (car.damagePct >= 25) car.frontWingDamaged = true;
        if (sev > 0.35) {
          car.angularVelocity += (sign * -1) * sev * 2.6;
        }
        if (car.damagePct >= 100 && !car.finished) {
          car.retiredCrash = true;
          car.finished = true;
          car.vx = 0;
          car.vz = 0;
          car.speedMs = 0;
          penaltyEvent = {
            title: 'Heavy Crash — Car Retired',
            detail: 'Terminal chassis & suspension impact · Race Over',
            severity: 'penalty',
          };
        } else if (!prevWing && car.frontWingDamaged) {
          penaltyEvent = {
            title: 'Front Wing Damaged!',
            detail: 'Aero grip reduced · Box [B] to repair in Pit Lane',
            severity: 'warning',
          };
        }
      }
    }
  } else if (inPostPitWall) {
    // Concrete pit wall centered at 10.2m (half-thickness 0.35m -> [9.85, 10.55])
    const pitWallMin = 9.85;
    const pitWallMax = 10.55;
    const onPitSide = postMove.lateralOffset >= 10.2;
    const overlapPit = onPitSide ? pitWallMax - minHullLat : maxHullLat - pitWallMin;
    if (overlapPit > 0 && minHullLat < pitWallMax && maxHullLat > pitWallMin) {
      collidedBarrier = true;
      const pushDir = onPitSide ? 1 : -1;
      car.x += postMove.sample.nx * pushDir * overlapPit;
      car.z += postMove.sample.nz * pushDir * overlapPit;
      const vn = car.vx * postMove.sample.nx + car.vz * postMove.sample.nz;
      const hitSign = onPitSide ? -1 : 1;
      if (vn * hitSign > 0) {
        const impactVel = Math.abs(vn);
        car.vx -= postMove.sample.nx * vn * 1.15;
        car.vz -= postMove.sample.nz * vn * 1.15;
        car.vx *= 0.85;
        car.vz *= 0.85;
        car.hitFlashTimer = 0.06;
        if (impactVel > 6.5) {
          const sev = Math.min(1, (impactVel - 6.5) / 28);
          crashSeverity = Math.max(crashSeverity, sev);
          car.damagePct = Math.min(100, car.damagePct + sev * 34 * damageMult);
          if (car.damagePct >= 25) car.frontWingDamaged = true;
          if (car.damagePct >= 100 && !car.finished) {
            car.retiredCrash = true;
            car.finished = true;
            car.vx = 0;
            car.vz = 0;
            car.speedMs = 0;
          }
        }
      }
    }
  }

  // FIA Track Limits Enforcement (exempt inside Pit Lane)
  const postAbsLat = Math.abs(postMove.lateralOffset);
  const postInPitLane = isInPitLaneBounds(postMove.sample.t, postMove.lateralOffset);
  const trackLimitMargin = postMove.sample.halfWidth + 1.45;

  if (!car.finished && !postInPitLane && postAbsLat > trackLimitMargin && car.speedMs > 10) {
    car.offTrackDurationSec += clampedDt;
    const isSevereCut = postAbsLat > postMove.sample.halfWidth + 3.1 && car.speedMs > 22;
    if (car.trackLimitCooldownSec <= 0 && (car.offTrackDurationSec >= 0.36 || isSevereCut)) {
      car.trackLimitCooldownSec = 2.6;
      car.trackLimitWarnings += 1;
      car.currentLapInvalidated = true;

      if (isSevereCut || car.trackLimitWarnings >= 3) {
        car.penaltySeconds += 5;
        penaltyEvent = {
          title: isSevereCut ? '+5s Corner Cut Penalty' : '+5s Track Limits Penalty',
          detail: isSevereCut
            ? 'Leaving track & gaining an advantage · Lap deleted'
            : `Track Limits Strike ${car.trackLimitWarnings}/3 · +5s added`,
          severity: 'penalty',
        };
      } else {
        penaltyEvent = {
          title: `Track Limits Warning (${car.trackLimitWarnings}/3)`,
          detail: 'Current lap deleted · 3rd strike issues +5s penalty',
          severity: 'warning',
        };
      }
    }
  } else {
    car.offTrackDurationSec = 0;
  }

  // Lap & Sector timing updates (frozen once official finish flag is crossed!)
  const effectiveT = postMove.sample.t;
  if (!car.finished) {
    car.totalTimeMs += clampedDt * 1000;
    car.currentLapTimeMs += clampedDt * 1000;

    if (car.sectorReached === 0 && effectiveT >= 0.33 && effectiveT < 0.75) {
      car.sectorTimesMs[0] = car.currentLapTimeMs - car.sectorStartTimeMs;
      car.sectorStartTimeMs = car.currentLapTimeMs;
      car.sectorReached = 1;
    } else if (car.sectorReached === 1 && effectiveT >= 0.66 && effectiveT < 0.98) {
      car.sectorTimesMs[1] = car.currentLapTimeMs - car.sectorStartTimeMs;
      car.sectorStartTimeMs = car.currentLapTimeMs;
      car.sectorReached = 2;
    }

    if (effectiveT > 0.15 && effectiveT < 0.96) {
      car.maxProgressInLap = Math.max(car.maxProgressInLap, effectiveT);
    }
  }

  let crossedFinish = false;
  if (!car.finished && !car.retiredCrash && prevProgress > 0.85 && effectiveT < 0.15 && car.maxProgressInLap > 0.72) {
    crossedFinish = true;
    car.sectorTimesMs[2] = car.currentLapTimeMs - car.sectorStartTimeMs;
    car.lastLapTimeMs = car.currentLapTimeMs;
    if (
      !car.currentLapInvalidated &&
      (car.bestLapTimeMs === null || car.currentLapTimeMs < car.bestLapTimeMs)
    ) {
      car.bestLapTimeMs = car.currentLapTimeMs;
    }

    if (options.totalLaps > 0 && car.lap >= options.totalLaps) {
      car.finished = true;
    } else {
      car.lap += 1;
      car.currentLapTimeMs = 0;
      car.sectorStartTimeMs = 0;
      car.sectorReached = 0;
      car.maxProgressInLap = 0;
      car.sectorTimesMs = [null, null, null];
      car.currentLapInvalidated = false;
    }
  }

  car.closestSampleIndex = postMove.sample.index;
  car.trackProgress = effectiveT;
  car.lateralOffset = postMove.lateralOffset;

  return {
    crossedFinish,
    collidedBarrier,
    collidedTyreWall,
    crashSeverity,
    pitServicing: false,
    pitCompletedCompound: null,
    penaltyEvent,
  };
}

export function resolveCarCollisions(
  cars: CarPhysicsState[],
  damageMultiplier = 1.0
): Array<{
  a: string;
  b: string;
  impact: number;
  crashA: boolean;
  crashB: boolean;
  penaltyCarId?: string;
}> {
  const events: Array<{
    a: string;
    b: string;
    impact: number;
    crashA: boolean;
    crashB: boolean;
    penaltyCarId?: string;
  }> = [];
  const radius = 1.95;
  const minDist = radius * 2;
  const minDistSq = minDist * minDist;

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 0.0001 && dSq < minDistSq) {
        const dist = Math.sqrt(dSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relNormalVel = rvx * nx + rvz * nz;
        if (relNormalVel < 0) {
          const impulse = -relNormalVel * 0.65;
          a.vx -= nx * impulse;
          a.vz -= nz * impulse;
          b.vx += nx * impulse;
          b.vz += nz * impulse;
          const closingSpeed = Math.abs(relNormalVel);
          if (closingSpeed > 3.5) {
            a.hitFlashTimer = 0.08;
            b.hitFlashTimer = 0.08;
            const impact = Math.min(1, closingSpeed / 25);
            let penaltyCarId: string | undefined;
            let crashA = false;
            let crashB = false;

            if (closingSpeed > 6.5) {
              const sev = Math.min(1, (closingSpeed - 6.5) / 24);
              const dmg = sev * 26 * damageMultiplier;
              a.damagePct = Math.min(100, a.damagePct + dmg);
              b.damagePct = Math.min(100, b.damagePct + dmg);
              if (a.damagePct >= 30) a.frontWingDamaged = true;
              if (b.damagePct >= 30) b.frontWingDamaged = true;
              if (sev > 0.35) {
                a.angularVelocity += (Math.random() - 0.5) * sev * 3.0;
                b.angularVelocity += (Math.random() - 0.5) * sev * 3.0;
              }
              crashA = sev >= 0.25;
              crashB = sev >= 0.25;
              if (a.damagePct >= 100 && !a.finished) {
                a.retiredCrash = true;
                a.finished = true;
                a.vx = 0;
                a.vz = 0;
              }
              if (b.damagePct >= 100 && !b.finished) {
                b.retiredCrash = true;
                b.finished = true;
                b.vx = 0;
                b.vz = 0;
              }
            }

            if (closingSpeed > 10.5) {
              const aApproach = a.vx * nx + a.vz * nz;
              const bApproach = -(b.vx * nx + b.vz * nz);
              const offender = aApproach >= bApproach ? a : b;
              if (!offender.finished && offender.collisionPenaltyCooldownSec <= 0) {
                offender.collisionPenaltyCooldownSec = 3.2;
                offender.penaltySeconds += 5;
                penaltyCarId = offender.id;
              }
            }
            events.push({ a: a.id, b: b.id, impact, crashA, crashB, penaltyCarId });
          }
        }
      }
    }
  }
  return events;
}
