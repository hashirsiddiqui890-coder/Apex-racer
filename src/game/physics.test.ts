import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIT_LANE_CONFIG,
  TEST_CIRCUIT,
  computeGridTransform,
  findClosestTrackPoint,
  getPitStallProgress,
  sampleTrackAtProgress,
} from './track';
import {
  createCarPhysicsState,
  resolveCarCollisions,
  stepCarPhysics,
} from './physics';
import { computeAiInput } from './ai';
import {
  buildSortedStandings,
  computeCelebrationStage,
  computeRaceAwards,
  finalizeUnfinishedCars,
  formatLapTimeMs,
} from './raceState';
import { createRandomWeatherSchedule, evaluateWeatherSchedule } from './weather';

test('Silvervale GP circuit is a continuous closed loop with valid length and sectors', () => {
  assert.ok(TEST_CIRCUIT.totalLength > 1200, 'Track length should exceed 1200m');
  assert.equal(TEST_CIRCUIT.samples.length, TEST_CIRCUIT.sampleCount);

  const first = TEST_CIRCUIT.samples[0];
  const last = TEST_CIRCUIT.samples[TEST_CIRCUIT.sampleCount - 1];
  const closureDist = Math.hypot(first.x - last.x, first.z - last.z);
  assert.ok(closureDist < 6, `Loop closure gap ${closureDist}m should be under 6m`);

  const s0 = sampleTrackAtProgress(TEST_CIRCUIT, 0.1);
  const s1 = sampleTrackAtProgress(TEST_CIRCUIT, 0.5);
  const s2 = sampleTrackAtProgress(TEST_CIRCUIT, 0.85);
  assert.equal(s0.sector, 0);
  assert.equal(s1.sector, 1);
  assert.equal(s2.sector, 2);
});

test('Grid slot 0 spawns behind start line facing track tangent cleanly', () => {
  const slot0 = computeGridTransform(TEST_CIRCUIT, 0);
  const closest = findClosestTrackPoint(TEST_CIRCUIT, slot0.x, slot0.z);
  assert.ok(Math.abs(closest.lateralOffset) < 4, 'Car spawns within track asphalt width');
  assert.ok(closest.sample.t > 0.9, 'Grid slot is just before start/finish line');
});

test('Car accelerates under throttle, shifts gears, and brakes smoothly', () => {
  const slot = computeGridTransform(TEST_CIRCUIT, 0);
  const car = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: slot.x,
    z: slot.z,
    yaw: slot.heading,
    sampleIndex: slot.sampleIndex,
    trackProgress: 0.99,
    tyreCompound: 'soft',
  });

  // Simulate 3 seconds of full throttle
  for (let i = 0; i < 180; i++) {
    stepCarPhysics(
      car,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      {
        drivingMode: 'realistic',
        gearboxMode: 'automatic',
        totalLaps: 3,
        allowMovement: true,
      }
    );
  }

  assert.ok(car.speedMs > 45, `Expected speed > 45 m/s after 3s, got ${car.speedMs}`);
  assert.ok(car.gear >= 4, `Expected gear >= 4 at high speed, got ${car.gear}`);

  const speedBeforeBrake = car.speedMs;
  for (let i = 0; i < 60; i++) {
    stepCarPhysics(
      car,
      { throttle: 0, brake: 1, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      {
        drivingMode: 'realistic',
        gearboxMode: 'automatic',
        totalLaps: 3,
        allowMovement: true,
      }
    );
  }
  assert.ok(car.speedMs < speedBeforeBrake - 15, 'Braking should significantly reduce speed');
});

test('Steering turns the car heading in the expected direction', () => {
  const slot = computeGridTransform(TEST_CIRCUIT, 0);
  const car = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: slot.x,
    z: slot.z,
    yaw: slot.heading,
    sampleIndex: slot.sampleIndex,
    trackProgress: 0.99,
    tyreCompound: 'medium',
  });
  const initialYaw = car.yaw;

  for (let i = 0; i < 90; i++) {
    stepCarPhysics(
      car,
      { throttle: 0.7, brake: 0, steer: 1, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      {
        drivingMode: 'arcade',
        gearboxMode: 'automatic',
        totalLaps: 3,
        allowMovement: true,
      }
    );
  }
  assert.ok(car.yaw > initialYaw + 0.15, 'Positive steer input must turn left (increase yaw)');
});

test('AI driver completes sectors and steers around track without going off-track', () => {
  const slot = computeGridTransform(TEST_CIRCUIT, 1);
  const aiCar = createCarPhysicsState({
    id: 'ai_1',
    isPlayer: false,
    x: slot.x,
    z: slot.z,
    yaw: slot.heading,
    sampleIndex: slot.sampleIndex,
    trackProgress: 0.99,
    tyreCompound: 'medium',
  });
  const meta = {
    id: 'ai_1',
    skillRating: 0.98,
    aggression: 0.8,
    preferredLane: 0,
    laneOffsetCurrent: 0,
  };

  for (let i = 0; i < 600; i++) {
    const input = computeAiInput(aiCar, meta, [aiCar], TEST_CIRCUIT, 'professional', 1 / 60);
    stepCarPhysics(aiCar, input, TEST_CIRCUIT, 1 / 60, {
      drivingMode: 'realistic',
      gearboxMode: 'automatic',
      totalLaps: 3,
      allowMovement: true,
    });
  }

  assert.ok(aiCar.speedMs > 20, 'AI car should be racing at speed');
  assert.ok(Math.abs(aiCar.lateralOffset) < 12, 'AI car stays within track & runoff bounds');
});

test('Car-to-car collision separates overlapping cars', () => {
  const c1 = createCarPhysicsState({
    id: 'a',
    isPlayer: true,
    x: 0,
    z: 0,
    yaw: Math.PI,
    sampleIndex: 0,
    trackProgress: 0,
    tyreCompound: 'soft',
  });
  const c2 = createCarPhysicsState({
    id: 'b',
    isPlayer: false,
    x: 1.0,
    z: 0,
    yaw: Math.PI,
    sampleIndex: 0,
    trackProgress: 0,
    tyreCompound: 'soft',
  });
  c1.vx = 10;
  c2.vx = -10;

  const events = resolveCarCollisions([c1, c2]);
  assert.equal(events.length, 1);
  const distAfter = Math.hypot(c2.x - c1.x, c2.z - c1.z);
  assert.ok(distAfter > 3.5, 'Cars are separated after collision resolution');
});

test('Standings sorting and lap time formatting produce accurate race order', () => {
  const c1 = createCarPhysicsState({
    id: 'p1',
    isPlayer: true,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.45,
    tyreCompound: 'soft',
  });
  c1.lap = 2;
  const c2 = createCarPhysicsState({
    id: 'p2',
    isPlayer: false,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.85,
    tyreCompound: 'soft',
  });
  c2.lap = 1;

  const metaMap = new Map([
    ['p1', { id: 'p1', code: 'LEC', name: 'Charles Leclerc', teamShortName: 'FER', teamColor: '#C8102E', number: 16 }],
    ['p2', { id: 'p2', code: 'VER', name: 'Max Verstappen', teamShortName: 'RBR', teamColor: '#14224A', number: 1 }],
  ]);

  const standings = buildSortedStandings([c2, c1], metaMap, TEST_CIRCUIT.totalLength);
  assert.equal(standings[0].id, 'p1');
  assert.equal(standings[0].position, 1);
  assert.equal(standings[1].id, 'p2');
  assert.equal(standings[1].position, 2);
  assert.equal(formatLapTimeMs(65432), '1:05.432');
  assert.equal(formatLapTimeMs(null), '--:--.---');
});

test('Custom driver selection resolves cleanly and preserves unique 7-car AI grid', async () => {
  const { DEFAULT_CUSTOM_DRIVER, resolvePlayerSelection, buildAiGridSelection } = await import('../data/roster2026');
  const resolved = resolvePlayerSelection({
    teamId: 'ferrari',
    driverId: 'leclerc',
    useCustomDriver: true,
    customDriver: {
      ...DEFAULT_CUSTOM_DRIVER,
      name: 'Kieran Vance',
      code: 'van',
      number: 77,
    },
  });
  assert.equal(resolved.driver.name, 'Kieran Vance');
  assert.equal(resolved.driver.code, 'VAN');
  assert.equal(resolved.driver.number, 77);
  assert.equal(resolved.team.id, 'ferrari');

  const aiGrid = buildAiGridSelection('ferrari', 'leclerc', true, 7);
  assert.equal(aiGrid.length, 7);
  assert.ok(!aiGrid.some((e) => e.driver.id === 'hamilton'), 'Custom driver replaces 2nd seat on chosen team');
});

test('Track limits enforce warnings, lap invalidation, +5s penalty, and penalty-adjusted standings', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.25);
  const car = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: s.x + s.nx * (s.halfWidth + 2.1), // outside white line + kerb
    z: s.z + s.nz * (s.halfWidth + 2.1),
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  car.vx = s.tx * 18;
  car.vz = s.tz * 18;

  // Hold car outside track limit margin for 0.45s -> triggers Strike 1 Warning & invalidates lap
  let gotWarning = false;
  for (let i = 0; i < 30; i++) {
    car.x = s.x + s.nx * (s.halfWidth + 2.1);
    car.z = s.z + s.nz * (s.halfWidth + 2.1);
    car.vx = s.tx * 18;
    car.vz = s.tz * 18;
    const res = stepCarPhysics(car, { throttle: 0.5, brake: 0, steer: 0, drsRequested: false }, TEST_CIRCUIT, 1 / 60, {
      drivingMode: 'realistic',
      gearboxMode: 'automatic',
      totalLaps: 3,
      allowMovement: true,
    });
    if (res.penaltyEvent?.severity === 'warning') gotWarning = true;
  }
  assert.ok(gotWarning, 'First excursion should issue a track limits warning');
  assert.equal(car.trackLimitWarnings, 1);
  assert.equal(car.currentLapInvalidated, true);
  assert.equal(car.penaltySeconds, 0);

  // Trigger 2 more strikes after cooldown -> 3rd strike grants +5s penalty
  car.trackLimitCooldownSec = 0;
  car.offTrackDurationSec = 0.4;
  stepCarPhysics(car, { throttle: 0.5, brake: 0, steer: 0, drsRequested: false }, TEST_CIRCUIT, 1 / 60, {
    drivingMode: 'realistic',
    gearboxMode: 'automatic',
    totalLaps: 3,
    allowMovement: true,
  });
  assert.equal(car.trackLimitWarnings, 2);

  car.trackLimitCooldownSec = 0;
  car.offTrackDurationSec = 0.4;
  const thirdRes = stepCarPhysics(car, { throttle: 0.5, brake: 0, steer: 0, drsRequested: false }, TEST_CIRCUIT, 1 / 60, {
    drivingMode: 'realistic',
    gearboxMode: 'automatic',
    totalLaps: 3,
    allowMovement: true,
  });
  assert.equal(car.trackLimitWarnings, 3);
  assert.equal(car.penaltySeconds, 5);
  assert.equal(thirdRes.penaltyEvent?.severity, 'penalty');

  // Verify penalty-adjusted race standings
  const clean = createCarPhysicsState({
    id: 'clean',
    isPlayer: false,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0,
    tyreCompound: 'medium',
  });
  clean.finished = true;
  clean.totalTimeMs = 122_000;
  car.finished = true;
  car.totalTimeMs = 120_000; // 2s faster on road, but +5s penalty = 125_000 effective

  const metaMap = new Map([
    ['player', { id: 'player', code: 'PLY', name: 'Player', teamShortName: 'FER', teamColor: '#C8102E', number: 77 }],
    ['clean', { id: 'clean', code: 'VER', name: 'Max Verstappen', teamShortName: 'RBR', teamColor: '#14224A', number: 1 }],
  ]);
  const standings = buildSortedStandings([car, clean], metaMap, TEST_CIRCUIT.totalLength);
  assert.equal(standings[0].id, 'clean');
  assert.equal(standings[1].id, 'player');
  assert.equal(standings[1].penaltySeconds, 5);
});

test('Pit stop guidance steers from main track into pit lane, lifts car on jacks, swaps tyre compound, and exits cleanly', () => {
  const entrySample = sampleTrackAtProgress(TEST_CIRCUIT, 0.928);
  const entryCar = createCarPhysicsState({
    id: 'entry_player',
    isPlayer: true,
    x: entrySample.x + entrySample.nx * 2.0,
    z: entrySample.z + entrySample.nz * 2.0,
    yaw: Math.atan2(entrySample.tx, entrySample.tz),
    sampleIndex: entrySample.index,
    trackProgress: entrySample.t,
    tyreCompound: 'soft',
  });
  entryCar.vx = entrySample.tx * 30;
  entryCar.vz = entrySample.tz * 30;
  entryCar.pitRequested = true;
  entryCar.pitNextCompound = 'hard';

  let enteredLane = false;
  let reachedServicing = false;
  for (let i = 0; i < 900; i++) {
    stepCarPhysics(
      entryCar,
      { throttle: 0.9, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
    if (entryCar.pitPhase === 'in_lane') enteredLane = true;
    if (entryCar.pitPhase === 'servicing') {
      reachedServicing = true;
      break;
    }
  }
  assert.ok(enteredLane, 'Box request at pit entry should smoothly guide car into pit lane');
  assert.ok(reachedServicing, 'Pit lane approach should brake smoothly and stop at Pit Box marks');

  const pitSample = sampleTrackAtProgress(TEST_CIRCUIT, PIT_LANE_CONFIG.boxTargetT);
  const car = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: pitSample.x + pitSample.nx * PIT_LANE_CONFIG.laneCenterOffset,
    z: pitSample.z + pitSample.nz * PIT_LANE_CONFIG.laneCenterOffset,
    yaw: Math.atan2(pitSample.tx, pitSample.tz),
    sampleIndex: pitSample.index,
    trackProgress: pitSample.t,
    tyreCompound: 'soft',
  });
  car.tyreWearPct = 42;
  car.pitRequested = true;
  car.pitNextCompound = 'medium';
  car.vx = pitSample.tx * 2.0;
  car.vz = pitSample.tz * 2.0;

  // Enter pit box -> triggers servicing
  const enterRes = stepCarPhysics(
    car,
    { throttle: 0, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );
  assert.equal(enterRes.pitServicing, true);
  assert.equal(car.pitPhase, 'servicing');
  assert.equal(car.trackLimitWarnings, 0);

  // Advance through 2.3s pit stop duration and check mid-stop hydraulic jack lift
  let maxJackLiftY = 0;
  let completedCompound: string | null = null;
  for (let i = 0; i < 160; i++) {
    const res = stepCarPhysics(
      car,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
    if (car.y > maxJackLiftY) maxJackLiftY = car.y;
    if (res.pitCompletedCompound) {
      completedCompound = res.pitCompletedCompound;
      break;
    }
  }
  assert.ok(maxJackLiftY > 0.14, `Car should lift onto jacks during stop, got max y=${maxJackLiftY}`);
  assert.equal(completedCompound, 'medium');
  assert.equal(car.tyreCompound, 'medium');
  assert.equal(car.tyreWearPct, 0);
  assert.equal(car.pitStopsCompleted, 1);
  assert.equal(car.pitPhase, 'exiting');
  assert.ok(Math.abs(car.y) < 0.01, 'Car drops cleanly back to tarmac after pit exit');
});

test('Reverse gear engages cleanly in automatic and manual modes and accelerates backward', () => {
  const slot = computeGridTransform(TEST_CIRCUIT, 0);
  const autoCar = createCarPhysicsState({
    id: 'auto_rev',
    isPlayer: true,
    x: slot.x,
    z: slot.z,
    yaw: slot.heading,
    sampleIndex: slot.sampleIndex,
    trackProgress: 0.99,
    tyreCompound: 'soft',
  });

  // Hold brake from standstill in Automatic mode -> engages gear -1 and stays latched
  for (let i = 0; i < 90; i++) {
    stepCarPhysics(
      autoCar,
      { throttle: 0, brake: 1, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
  }
  const fwdX = Math.sin(autoCar.yaw);
  const fwdZ = Math.cos(autoCar.yaw);
  const vForwardReverse = autoCar.vx * fwdX + autoCar.vz * fwdZ;
  assert.equal(autoCar.gear, -1, 'Automatic gearbox must stay latched in reverse (-1)');
  assert.ok(vForwardReverse < -6, `Expected backward velocity < -6 m/s, got ${vForwardReverse}`);
  assert.ok(autoCar.speedMs > 6, 'Reported speed magnitude increases while reversing');

  // Press throttle in Automatic mode -> brakes reverse momentum and returns to 1st gear
  for (let i = 0; i < 90; i++) {
    stepCarPhysics(
      autoCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
  }
  const vForwardAgain = autoCar.vx * Math.sin(autoCar.yaw) + autoCar.vz * Math.cos(autoCar.yaw);
  assert.ok(autoCar.gear >= 1, `Expected forward gear after pressing throttle, got ${autoCar.gear}`);
  assert.ok(vForwardAgain > 4, `Expected positive forward velocity after throttle, got ${vForwardAgain}`);

  // Manual mode reverse: gear = -1 + throttle accelerates backward
  const manualCar = createCarPhysicsState({
    id: 'manual_rev',
    isPlayer: true,
    x: slot.x,
    z: slot.z,
    yaw: slot.heading,
    sampleIndex: slot.sampleIndex,
    trackProgress: 0.99,
    tyreCompound: 'medium',
  });
  manualCar.gear = -1;
  for (let i = 0; i < 60; i++) {
    stepCarPhysics(
      manualCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'manual', totalLaps: 3, allowMovement: true }
    );
  }
  const manualVForward = manualCar.vx * Math.sin(manualCar.yaw) + manualCar.vz * Math.cos(manualCar.yaw);
  assert.equal(manualCar.gear, -1);
  assert.ok(manualVForward < -5, `Manual reverse throttle should accelerate backward, got ${manualVForward}`);
});

test('Tyre guardrail containment rebounds car and advanced ERS/slipstream boosts pace', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.3);
  const car = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: s.x - s.nx * (s.runoffHalfWidth - 1.5),
    z: s.z - s.nz * (s.runoffHalfWidth - 1.5),
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  car.vx = -s.nx * 18;
  car.vz = -s.nz * 18;

  const wallRes = stepCarPhysics(
    car,
    { throttle: 0.5, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );
  assert.equal(wallRes.collidedBarrier, true);
  assert.equal(wallRes.collidedTyreWall, true);

  // ERS depletion under overtake boost and slipstream top speed gain
  const sStraight = sampleTrackAtProgress(TEST_CIRCUIT, 0.03);
  const towCar = createCarPhysicsState({
    id: 'tow',
    isPlayer: true,
    x: sStraight.x,
    z: sStraight.z,
    yaw: Math.atan2(sStraight.tx, sStraight.tz),
    sampleIndex: sStraight.index,
    trackProgress: sStraight.t,
    tyreCompound: 'soft',
  });
  for (let i = 0; i < 60; i++) {
    stepCarPhysics(
      towCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false, ersRequested: true, inSlipstream: true },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
  }
  assert.ok(towCar.ersPct < 100, 'ERS battery should deplete when deploying overtake boost');
});

test('Wet weather cuts slick tyre grip while inter/wet compounds preserve wet grip and pace', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.03);
  const slickCar = createCarPhysicsState({
    id: 'slick',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  const wetCar = createCarPhysicsState({
    id: 'wet',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'wet',
  });

  for (let i = 0; i < 120; i++) {
    stepCarPhysics(
      slickCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true, trackWetness: 0.9 }
    );
    stepCarPhysics(
      wetCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true, trackWetness: 0.9 }
    );
  }

  assert.ok(slickCar.tyreGripPct < 60, `Slicks in heavy rain should drop below 60% grip, got ${slickCar.tyreGripPct}`);
  assert.ok(wetCar.tyreGripPct > 85, `Full wet tyres in heavy rain should keep >85% grip, got ${wetCar.tyreGripPct}`);
  assert.ok(
    wetCar.speedMs > slickCar.speedMs + 5,
    `Full wet tyres (${wetCar.speedMs.toFixed(1)}) should accelerate faster than slicks (${slickCar.speedMs.toFixed(1)}) in heavy rain`
  );
});

test('AI bot speed matches player straight-line pace at equal car performance', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.96);
  const player = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: s.x - s.nx * 2,
    z: s.z - s.nz * 2,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'medium',
    performanceMultiplier: 1.0,
  });
  const bot = createCarPhysicsState({
    id: 'bot',
    isPlayer: false,
    x: s.x + s.nx * 2,
    z: s.z + s.nz * 2,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'medium',
    performanceMultiplier: 1.0,
  });
  const meta = {
    id: 'bot',
    skillRating: 0.96,
    aggression: 0.8,
    preferredLane: 2,
    laneOffsetCurrent: 2,
  };

  for (let i = 0; i < 180; i++) {
    stepCarPhysics(
      player,
      { throttle: 1, brake: 0, steer: 0, drsRequested: true, ersRequested: true },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
    const botIn = computeAiInput(bot, meta, [bot], TEST_CIRCUIT, 'professional', 1 / 60, 0);
    stepCarPhysics(bot, botIn, TEST_CIRCUIT, 1 / 60, {
      drivingMode: 'realistic',
      gearboxMode: 'automatic',
      totalLaps: 3,
      allowMovement: true,
    });
  }

  const diff = Math.abs(player.speedMs - bot.speedMs);
  assert.ok(diff < 5.5, `Expected player (${player.speedMs.toFixed(1)}) and bot (${bot.speedMs.toFixed(1)}) speed parity within 5.5 m/s`);
});

test('8-point car hull prevents nosecone and wing from phasing into tyre walls', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.25);
  // Car center is 11.9m from centerline, angled nose-first toward the outer tyre wall (13.70m in corners)
  const yawIntoWall = Math.atan2(s.nx, s.nz);
  const car = createCarPhysicsState({
    id: 'hull_car',
    isPlayer: true,
    x: s.x + s.nx * 11.9,
    z: s.z + s.nz * 11.9,
    yaw: yawIntoWall,
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  car.vx = s.nx * 42;
  car.vz = s.nz * 42;

  const hitRes = stepCarPhysics(
    car,
    { throttle: 1, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );

  assert.equal(hitRes.collidedBarrier, true, 'Hull nose hitting tyre wall should register barrier impact');
  // Verify nose tip (+2.82m along forward) does not penetrate beyond the wall limit
  const fwdX = Math.sin(car.yaw);
  const fwdZ = Math.cos(car.yaw);
  const noseX = car.x + fwdX * 2.82;
  const noseZ = car.z + fwdZ * 2.82;
  const noseClosest = findClosestTrackPoint(TEST_CIRCUIT, noseX, noseZ);
  assert.ok(
    Math.abs(noseClosest.lateralOffset) <= 14.8,
    `Nose tip lateralOffset (${noseClosest.lateralOffset.toFixed(2)}m) must remain outside barrier face without phasing`
  );
});

test('Power unit engineTempC climbs under heavy throttle/ERS and cools off-throttle', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.96);
  const car = createCarPhysicsState({
    id: 'thermal_car',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  const startTemp = car.engineTempC;
  for (let i = 0; i < 600; i++) {
    stepCarPhysics(
      car,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false, ersRequested: true },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
  }
  const peakTemp = car.engineTempC;
  assert.ok(peakTemp > startTemp + 10, `Expected engineTempC (${peakTemp.toFixed(1)}C) to climb above ${startTemp}C under sustained throttle`);

  for (let i = 0; i < 420; i++) {
    stepCarPhysics(
      car,
      { throttle: 0, brake: 0, steer: 0, drsRequested: false, ersRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
  }
  assert.ok(car.engineTempC < peakTemp - 4, `Expected engineTempC (${car.engineTempC.toFixed(1)}C) to cool down when lifting off from ${peakTemp.toFixed(1)}C`);
});

test('High-speed barrier impact inflicts front wing damage, pit repairs it, and 100% triggers DNF', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.3);
  const car = createCarPhysicsState({
    id: 'crash_car',
    isPlayer: true,
    x: s.x - s.nx * (s.runoffHalfWidth - 1.35),
    z: s.z - s.nz * (s.runoffHalfWidth - 1.35),
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  car.vx = -s.nx * 52;
  car.vz = -s.nz * 52;

  const hitRes = stepCarPhysics(
    car,
    { throttle: 0.5, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );
  assert.equal(hitRes.collidedBarrier, true);
  assert.ok(hitRes.crashSeverity > 0.3, `Expected significant crashSeverity, got ${hitRes.crashSeverity}`);
  assert.ok(car.damagePct >= 30, `Expected damagePct >= 30, got ${car.damagePct}`);
  assert.equal(car.frontWingDamaged, true);
  assert.equal(car.retiredCrash, false);

  // Pit stop repairs car back to 0% damage
  const pitSample = sampleTrackAtProgress(TEST_CIRCUIT, PIT_LANE_CONFIG.boxTargetT);
  car.x = pitSample.x + pitSample.nx * PIT_LANE_CONFIG.laneCenterOffset;
  car.z = pitSample.z + pitSample.nz * PIT_LANE_CONFIG.laneCenterOffset;
  car.yaw = Math.atan2(pitSample.tx, pitSample.tz);
  car.vx = pitSample.tx * 2;
  car.vz = pitSample.tz * 2;
  car.pitRequested = true;
  car.pitNextCompound = 'medium';
  for (let i = 0; i < 160; i++) {
    const r = stepCarPhysics(
      car,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
    );
    if (r.pitCompletedCompound) break;
  }
  assert.equal(car.damagePct, 0, 'Pit stop must repair chassis damage back to 0%');
  assert.equal(car.frontWingDamaged, false, 'Pit stop must fit a fresh front wing');

  // Extreme impact pushes damage to 100% -> retiredCrash DNF
  car.damagePct = 85;
  car.x = s.x - s.nx * (s.runoffHalfWidth - 1.35);
  car.z = s.z - s.nz * (s.runoffHalfWidth - 1.35);
  car.vx = -s.nx * 55;
  car.vz = -s.nz * 55;
  stepCarPhysics(
    car,
    { throttle: 0, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );
  assert.equal(car.damagePct, 100);
  assert.equal(car.retiredCrash, true);
});

test('Per-team pitBoxTargetT stops each team only at its own pit stall', () => {
  const stall0T = getPitStallProgress(TEST_CIRCUIT, 0);
  const stall7T = getPitStallProgress(TEST_CIRCUIT, 7);
  assert.notEqual(stall0T, stall7T);

  const s0 = sampleTrackAtProgress(TEST_CIRCUIT, stall0T);
  const carAssigned7 = createCarPhysicsState({
    id: 'team_7',
    isPlayer: false,
    x: s0.x + s0.nx * PIT_LANE_CONFIG.laneCenterOffset,
    z: s0.z + s0.nz * PIT_LANE_CONFIG.laneCenterOffset,
    yaw: Math.atan2(s0.tx, s0.tz),
    sampleIndex: s0.index,
    trackProgress: s0.t,
    pitBoxTargetT: stall7T,
    tyreCompound: 'medium',
  });
  carAssigned7.pitRequested = true;
  carAssigned7.pitPhase = 'in_lane';
  carAssigned7.vx = s0.tx * 12;
  carAssigned7.vz = s0.tz * 12;

  const passRes = stepCarPhysics(
    carAssigned7,
    { throttle: 0.6, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );
  assert.equal(passRes.pitServicing, false, 'Team assigned to stall 7 must not stop at stall 0');

  const s7 = sampleTrackAtProgress(TEST_CIRCUIT, stall7T);
  carAssigned7.x = s7.x + s7.nx * PIT_LANE_CONFIG.laneCenterOffset;
  carAssigned7.z = s7.z + s7.nz * PIT_LANE_CONFIG.laneCenterOffset;
  carAssigned7.yaw = Math.atan2(s7.tx, s7.tz);
  carAssigned7.vx = s7.tx * 2.0;
  carAssigned7.vz = s7.tz * 2.0;
  carAssigned7.closestSampleIndex = s7.index;
  carAssigned7.trackProgress = s7.t;
  const ownRes = stepCarPhysics(
    carAssigned7,
    { throttle: 0, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true }
  );
  assert.equal(ownRes.pitServicing, true, 'Team assigned to stall 7 stops cleanly in its own stall');
});

test('Random weather schedule can stay dry all race or trigger unpredictable showers/storms', () => {
  const dryRoll = createRandomWeatherSchedule(() => 0.15);
  assert.equal(dryRoll.scenario, 'all_dry');
  for (let t = 0; t <= 300; t += 30) {
    assert.equal(evaluateWeatherSchedule(dryRoll, t), 0);
  }

  let seq = 0;
  const stormSeq = [0.72, 0.3, 0.4, 0.6, 0.8, 0.5];
  const stormRoll = createRandomWeatherSchedule(() => stormSeq[seq++ % stormSeq.length]);
  assert.equal(stormRoll.scenario, 'random_storm');
  assert.equal(evaluateWeatherSchedule(stormRoll, 5), 0);
  const peak = Math.max(
    evaluateWeatherSchedule(stormRoll, 45),
    evaluateWeatherSchedule(stormRoll, 60),
    evaluateWeatherSchedule(stormRoll, 75)
  );
  assert.ok(peak >= 0.65, `Expected heavy storm intensity >= 0.65, got ${peak}`);
});

test('All 15 circuits are closed non-intersecting loops across Small/Medium/Large with setups', async () => {
  const { CIRCUIT_LIST } = await import('./track');
  const { DEFAULT_TRACK_SETUPS } = await import('../data/roster2026');
  assert.equal(CIRCUIT_LIST.length, 15);

  const small = CIRCUIT_LIST.filter((c) => c.sizeCategory === 'small');
  const medium = CIRCUIT_LIST.filter((c) => c.sizeCategory === 'medium');
  const large = CIRCUIT_LIST.filter((c) => c.sizeCategory === 'large');
  assert.equal(small.length, 5, 'Expected 5 small circuits');
  assert.equal(medium.length, 5, 'Expected 5 medium circuits');
  assert.equal(large.length, 5, 'Expected 5 large circuits');

  for (const circuit of CIRCUIT_LIST) {
    assert.ok(circuit.totalLength > 1100, `${circuit.id} length ${circuit.totalLength} > 1100m`);
    if (circuit.sizeCategory === 'small') {
      assert.ok(circuit.totalLength < 1650, `${circuit.id} small length ${circuit.totalLength} < 1650m`);
    } else if (circuit.sizeCategory === 'large') {
      assert.ok(circuit.totalLength > 2100, `${circuit.id} large length ${circuit.totalLength} > 2100m`);
    }

    const first = circuit.samples[0];
    const last = circuit.samples[circuit.sampleCount - 1];
    const gap = Math.hypot(first.x - last.x, first.z - last.z);
    assert.ok(gap < 6, `${circuit.id} loop closure gap ${gap.toFixed(2)}m < 6m`);
    assert.equal(sampleTrackAtProgress(circuit, 0.1).sector, 0);
    assert.equal(sampleTrackAtProgress(circuit, 0.5).sector, 1);
    assert.equal(sampleTrackAtProgress(circuit, 0.85).sector, 2);

    const p8 = computeGridTransform(circuit, 7);
    const closest = findClosestTrackPoint(circuit, p8.x, p8.z);
    assert.ok(Math.abs(closest.lateralOffset) < 4.5, `${circuit.id} P8 grid slot within track asphalt`);

    // Ensure non-adjacent sections never cross or pinch closer than 24m
    const n = circuit.sampleCount;
    for (let i = 0; i < n; i += 4) {
      const a = circuit.samples[i];
      for (let j = i + 36; j < n; j += 4) {
        const idxDist = Math.min(j - i, n - (j - i));
        if (idxDist < 36) continue;
        const b = circuit.samples[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(
          d >= 24,
          `${circuit.id} pinch/self-intersection at samples ${i} & ${j}: ${d.toFixed(1)}m < 24m`
        );
      }
    }

    assert.ok(
      Boolean(DEFAULT_TRACK_SETUPS[circuit.id]),
      `DEFAULT_TRACK_SETUPS missing setup for ${circuit.id}`
    );
  }
});

test('Custom car setup wing drag, fuel burn, and damageMultiplier scale physics cleanly', async () => {
  const { TRACK_SETUP_PRESETS } = await import('../data/roster2026');
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.005);

  const lowDragCar = createCarPhysicsState({
    id: 'low_drag',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
    fuelLoadKg: 30,
  });
  lowDragCar.vx = s.tx * 55;
  lowDragCar.vz = s.tz * 55;
  const highDfCar = createCarPhysicsState({
    id: 'high_df',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
    fuelLoadKg: 30,
  });
  highDfCar.vx = s.tx * 55;
  highDfCar.vz = s.tz * 55;

  for (let i = 0; i < 160; i++) {
    stepCarPhysics(
      lowDragCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      {
        drivingMode: 'realistic',
        gearboxMode: 'automatic',
        totalLaps: 3,
        allowMovement: true,
        setup: TRACK_SETUP_PRESETS.low_drag.setup,
        fuelBurnEnabled: true,
      }
    );
    stepCarPhysics(
      highDfCar,
      { throttle: 1, brake: 0, steer: 0, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      {
        drivingMode: 'realistic',
        gearboxMode: 'automatic',
        totalLaps: 3,
        allowMovement: true,
        setup: TRACK_SETUP_PRESETS.high_downforce.setup,
        fuelBurnEnabled: true,
      }
    );
  }

  assert.ok(
    lowDragCar.speedMs > highDfCar.speedMs + 1.5,
    `Low drag (${lowDragCar.speedMs.toFixed(1)}) should out-speed high downforce (${highDfCar.speedMs.toFixed(1)}) on straight`
  );
  assert.ok(lowDragCar.fuelKg < 30, `Expected fuelKg (${lowDragCar.fuelKg}) to burn below 30kg`);

  // Strict 1.8x damageMultiplier inflicts more barrier damage than 0.5x casual
  const wallS = sampleTrackAtProgress(TEST_CIRCUIT, 0.3);
  const casualCar = createCarPhysicsState({
    id: 'casual',
    isPlayer: true,
    x: wallS.x - wallS.nx * (wallS.runoffHalfWidth - 1.35),
    z: wallS.z - wallS.nz * (wallS.runoffHalfWidth - 1.35),
    yaw: Math.atan2(wallS.tx, wallS.tz),
    sampleIndex: wallS.index,
    trackProgress: wallS.t,
    tyreCompound: 'soft',
  });
  casualCar.vx = -wallS.nx * 36;
  casualCar.vz = -wallS.nz * 36;

  const strictCar = createCarPhysicsState({
    id: 'strict',
    isPlayer: true,
    x: wallS.x - wallS.nx * (wallS.runoffHalfWidth - 1.35),
    z: wallS.z - wallS.nz * (wallS.runoffHalfWidth - 1.35),
    yaw: Math.atan2(wallS.tx, wallS.tz),
    sampleIndex: wallS.index,
    trackProgress: wallS.t,
    tyreCompound: 'soft',
  });
  strictCar.vx = -wallS.nx * 36;
  strictCar.vz = -wallS.nz * 36;

  stepCarPhysics(
    casualCar,
    { throttle: 0, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true, damageMultiplier: 0.5 }
  );
  stepCarPhysics(
    strictCar,
    { throttle: 0, brake: 0, steer: 0, drsRequested: false },
    TEST_CIRCUIT,
    1 / 60,
    { drivingMode: 'realistic', gearboxMode: 'automatic', totalLaps: 3, allowMovement: true, damageMultiplier: 1.8 }
  );
  assert.ok(strictCar.damagePct > casualCar.damagePct, 'Strict 1.8x damageMultiplier must inflict higher damage than 0.5x');
});

test('Championship scoring, Back-of-Grid / Reverse grid rules, and Rookies-Only AI selection', async () => {
  const {
    createChampionshipState,
    scoreRaceIntoChampionship,
    computePlayerGridSlot,
  } = await import('./championship');
  const { buildAiGridSelection } = await import('../data/roster2026');

  const rookiesGrid = buildAiGridSelection('ferrari', 'leclerc', false, 7, true);
  assert.equal(rookiesGrid.length, 7);
  assert.ok(rookiesGrid.every((e) => e.driver.isRookie), 'All 7 AI seats must be rookies when rookiesOnly is enabled');

  const champ = createChampionshipState(
    {
      name: 'Rookies Wet Cup',
      calendar: ['silvervale_gp', 'monza_veloce'],
      lapsPerRace: 3,
      gridRule: 'back_of_grid',
      fieldRule: 'rookies_only',
      weatherRule: 'wet_challenge',
    },
    [
      { driverId: 'leclerc', code: 'LEC', name: 'Charles Leclerc', teamShortName: 'FER', teamColor: '#C8102E', isPlayer: true },
      { driverId: 'antonelli', code: 'ANT', name: 'Kimi Antonelli', teamShortName: 'MER', teamColor: '#00D2BE', isPlayer: false },
    ]
  );

  assert.equal(computePlayerGridSlot(champ, 8), 7, 'back_of_grid puts player at slot 7 (P8)');

  const scored1 = scoreRaceIntoChampionship(champ, [
    {
      id: 'player',
      code: 'LEC',
      name: 'Charles Leclerc',
      teamShortName: 'FER',
      teamColor: '#C8102E',
      number: 16,
      isPlayer: true,
      position: 1,
      lap: 3,
      progress: 1,
      totalProgress: 3,
      gapSeconds: 0,
      bestLapMs: 40000,
      lastLapMs: 41000,
      totalTimeMs: 123000,
      penaltySeconds: 0,
      trackLimitWarnings: 0,
      damagePct: 0,
      retiredCrash: false,
      finished: true,
      x: 0,
      z: 0,
    },
    {
      id: 'ai_0_antonelli',
      code: 'ANT',
      name: 'Kimi Antonelli',
      teamShortName: 'MER',
      teamColor: '#00D2BE',
      number: 12,
      isPlayer: false,
      position: 2,
      lap: 3,
      progress: 0.99,
      totalProgress: 2.99,
      gapSeconds: 1.2,
      bestLapMs: 40500,
      lastLapMs: 41200,
      totalTimeMs: 124200,
      penaltySeconds: 0,
      trackLimitWarnings: 0,
      damagePct: 0,
      retiredCrash: false,
      finished: true,
      x: 0,
      z: 0,
    },
  ]);

  assert.equal(scored1.active, true);
  assert.equal(scored1.completedRounds, 1);
  assert.equal(scored1.roundIndex, 1);
  assert.equal(scored1.standings[0].isPlayer, true);
  assert.equal(scored1.standings[0].points, 25);
  assert.equal(scored1.standings[1].points, 18);

  const reverseChamp = {
    ...scored1,
    config: { ...scored1.config, gridRule: 'reverse_standings' as const },
  };
  assert.equal(computePlayerGridSlot(reverseChamp, 8), 1, 'Leader starts behind lowest-points driver in reverse_standings');
});

test('Hardware input helpers handle axis deadzones and key/gamepad formatting', async () => {
  const { applyAxisDeadzone, formatKeyLabel, formatPadBtnLabel } = await import('./input');
  assert.equal(applyAxisDeadzone(0.05, 0.08), 0);
  assert.equal(applyAxisDeadzone(-0.07, 0.08), 0);
  assert.ok(applyAxisDeadzone(1.0, 0.08) > 0.99);
  assert.ok(applyAxisDeadzone(-0.54, 0.08) < -0.45);
  assert.equal(formatKeyLabel('KeyF'), 'F');
  assert.equal(formatKeyLabel('ShiftLeft'), 'Shift');
  assert.equal(formatPadBtnLabel(3), 'Btn Y / Triangle');
});

test('Wet and intermediate tyres on dry tarmac overheat, wear faster, lose grip, and lose pace vs slicks', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.005);
  const softDry = createCarPhysicsState({
    id: 'soft_dry',
    isPlayer: true,
    x: s.x - s.nx * 2,
    z: s.z - s.nz * 2,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  const wetDry = createCarPhysicsState({
    id: 'wet_dry',
    isPlayer: true,
    x: s.x + s.nx * 2,
    z: s.z + s.nz * 2,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'wet',
  });
  const interDry = createCarPhysicsState({
    id: 'inter_dry',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'inter',
  });

  for (let i = 0; i < 240; i++) {
    const opts = { drivingMode: 'realistic' as const, gearboxMode: 'automatic' as const, totalLaps: 3, allowMovement: true, trackWetness: 0 };
    stepCarPhysics(softDry, { throttle: 1, brake: 0, steer: 0, drsRequested: false }, TEST_CIRCUIT, 1 / 60, opts);
    stepCarPhysics(wetDry, { throttle: 1, brake: 0, steer: 0, drsRequested: false }, TEST_CIRCUIT, 1 / 60, opts);
    stepCarPhysics(interDry, { throttle: 1, brake: 0, steer: 0, drsRequested: false }, TEST_CIRCUIT, 1 / 60, opts);
  }

  assert.ok(wetDry.tyreTempC > softDry.tyreTempC + 18, `Wet on dry should overheat (${wetDry.tyreTempC}C vs ${softDry.tyreTempC}C)`);
  assert.ok(wetDry.tyreGripPct < 65, `Wet on dry grip should drop sharply, got ${wetDry.tyreGripPct}%`);
  assert.ok(interDry.tyreGripPct < 82, `Inter on dry grip should drop noticeably, got ${interDry.tyreGripPct}%`);
  assert.ok(wetDry.tyreWearPct > softDry.tyreWearPct * 2, `Wet on dry should shred wear (${wetDry.tyreWearPct} vs ${softDry.tyreWearPct})`);
  assert.ok(softDry.speedMs > wetDry.speedMs + 6, `Soft slicks (${softDry.speedMs.toFixed(1)}) should outrun wets (${wetDry.speedMs.toFixed(1)}) on dry track`);
});

test('finalizeUnfinishedCars completes non-retired AI cars cleanly when player retires', () => {
  const player = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.42,
    tyreCompound: 'soft',
  });
  player.lap = 1;
  player.retiredCrash = true;
  player.damagePct = 100;

  const ai1 = createCarPhysicsState({
    id: 'ai_1',
    isPlayer: false,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.65,
    tyreCompound: 'medium',
  });
  ai1.lap = 2;
  ai1.totalTimeMs = 74000;

  const ai2 = createCarPhysicsState({
    id: 'ai_2',
    isPlayer: false,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.15,
    tyreCompound: 'hard',
  });
  ai2.lap = 2;
  ai2.totalTimeMs = 76000;

  finalizeUnfinishedCars([player, ai1, ai2], TEST_CIRCUIT.totalLength, 3);

  assert.equal(player.finished, false, 'Retired player stays DNF');
  assert.equal(ai1.finished, true, 'Unfinished AI 1 should be classified as finished');
  assert.equal(ai2.finished, true, 'Unfinished AI 2 should be classified as finished');
  assert.equal(ai1.lap, 3);
  assert.equal(ai2.lap, 3);
  assert.ok(ai1.totalTimeMs < ai2.totalTimeMs, 'Leading AI 1 finishes ahead of trailing AI 2');
});

test('computeRaceAwards picks Fastest Lap and Driver of the Day, and celebration timeline transitions cleanly', () => {
  const standings = [
    {
      id: 'p1',
      code: 'VER',
      name: 'Max Verstappen',
      teamShortName: 'RBR',
      teamColor: '#14224A',
      number: 1,
      gridPosition: 4,
      isPlayer: false,
      position: 1,
      lap: 3,
      progress: 1,
      totalProgress: 3,
      gapSeconds: 0,
      bestLapMs: 42100,
      lastLapMs: 42500,
      totalTimeMs: 127000,
      penaltySeconds: 0,
      trackLimitWarnings: 0,
      damagePct: 0,
      retiredCrash: false,
      finished: true,
      x: 0,
      z: 0,
    },
    {
      id: 'p2',
      code: 'LEC',
      name: 'Charles Leclerc',
      teamShortName: 'FER',
      teamColor: '#C8102E',
      number: 16,
      gridPosition: 7,
      isPlayer: true,
      position: 2,
      lap: 3,
      progress: 0.99,
      totalProgress: 2.99,
      gapSeconds: 1.4,
      bestLapMs: 41350,
      lastLapMs: 41350,
      totalTimeMs: 128400,
      penaltySeconds: 0,
      trackLimitWarnings: 0,
      damagePct: 0,
      retiredCrash: false,
      finished: true,
      x: 0,
      z: 0,
    },
  ];

  const awards = computeRaceAwards(standings);
  assert.equal(awards.fastestLapDriver?.code, 'LEC');
  assert.equal(awards.fastestLapDriver?.lapTimeMs, 41350);
  assert.equal(awards.driverOfTheDay?.code, 'LEC');

  assert.equal(computeCelebrationStage(0.4, false), 'cooldown_donuts');
  assert.equal(computeCelebrationStage(6.2, false), 'parc_ferme');
  assert.equal(computeCelebrationStage(14.0, false), 'podium_ceremony');
  assert.equal(computeCelebrationStage(25.2, false), 'victory_overlay');
  assert.equal(computeCelebrationStage(12.0, true), 'victory_overlay');
});

test('Post-finish Victory Donuts allow steering and throttle spin while freezing official race time', () => {
  const s = sampleTrackAtProgress(TEST_CIRCUIT, 0.02);
  const car = createCarPhysicsState({
    id: 'donut_player',
    isPlayer: true,
    x: s.x,
    z: s.z,
    yaw: Math.atan2(s.tx, s.tz),
    sampleIndex: s.index,
    trackProgress: s.t,
    tyreCompound: 'soft',
  });
  car.finished = true;
  car.lap = 3;
  car.totalTimeMs = 123456;
  const initialYaw = car.yaw;

  for (let i = 0; i < 60; i++) {
    stepCarPhysics(
      car,
      { throttle: 1, brake: 0, steer: 1, drsRequested: false },
      TEST_CIRCUIT,
      1 / 60,
      {
        drivingMode: 'realistic',
        gearboxMode: 'automatic',
        totalLaps: 3,
        allowMovement: true,
        allowPostFinishDonuts: true,
      }
    );
  }

  assert.equal(car.totalTimeMs, 123456, 'Official finish time remains frozen during victory donuts');
  assert.equal(car.lap, 3, 'Official lap count stays frozen during victory donuts');
  assert.ok(Math.abs(car.yaw - initialYaw) > 0.6, 'Car rotates freely during smoky victory donuts');
  assert.ok(car.lateralSlip > 0.35, 'Victory donuts generate high rear lateral slip for smoke/skidmarks');
});

test('mergeDrivingInputs combines touch pedals/steering cleanly and applyCameraOrbitDelta clamps yaw & pitch', async () => {
  const { applyCameraOrbitDelta, mergeDrivingInputs } = await import('./input');

  const emptyPad = {
    connected: false,
    name: '',
    steer: 0,
    throttle: 0,
    brake: 0,
    ersHeld: false,
    drsPressed: false,
    mfdPressed: false,
    boxPressed: false,
    cameraPressed: false,
    shiftUpPressed: false,
    shiftDownPressed: false,
  };

  const touchActive = mergeDrivingInputs({
    kbThrottle: 0,
    kbBrake: 0,
    kbSteer: 0,
    kbErsHeld: false,
    pad: emptyPad,
    touch: { throttle: 1, brake: 0, steer: 1, ersHeld: true },
    drsRequested: true,
    shiftUp: false,
    shiftDown: false,
  });

  assert.equal(touchActive.throttle, 1);
  assert.equal(touchActive.brake, 0);
  assert.equal(touchActive.steer, 1);
  assert.equal(touchActive.ersRequested, true);
  assert.equal(touchActive.drsRequested, true);

  const orbit = applyCameraOrbitDelta(0, 0, 120, -40);
  assert.ok(orbit.yawOffset < 0, 'Dragging right orbits camera yaw smoothly');
  assert.ok(orbit.pitchOffset < 0, 'Dragging up tilts pitch within clamp bounds');

  const clamped = applyCameraOrbitDelta(0, 0, -5000, 5000);
  assert.ok(clamped.yawOffset <= Math.PI && clamped.yawOffset >= -Math.PI);
  assert.ok(clamped.pitchOffset <= 0.85 && clamped.pitchOffset >= -0.35);
});

test('computeDragSteer and computeTiltSteer map analog thumb drag and phone tilt accurately', async () => {
  const { computeDragSteer, computeTiltSteer } = await import('./input');

  assert.equal(computeDragSteer(0), 0);
  assert.equal(computeDragSteer(-56, 56), 1);
  assert.equal(computeDragSteer(56, 56), -1);
  assert.equal(computeDragSteer(-200, 56), 1);

  assert.equal(computeTiltSteer(2.0, 0, 0), 0, 'Small hand jitter stays inside tilt deadzone');
  assert.ok(computeTiltSteer(-20, 0, 0) > 0.5, 'Portrait left tilt steers left (+1)');
  assert.ok(computeTiltSteer(20, 0, 0) < -0.5, 'Portrait right tilt steers right (-1)');
  assert.ok(computeTiltSteer(0, -20, 90) > 0.5, 'Landscape 90deg left tilt uses beta axis cleanly');
  assert.ok(computeTiltSteer(0, -20, 270) < -0.5, 'Landscape 270deg inverts beta axis cleanly');
});

test('computeAspectAwareFov and computeAspectDistanceMultiplier preserve desktop framing and widen portrait mobile view', async () => {
  const { computeAspectAwareFov, computeAspectDistanceMultiplier } = await import('./input');

  // Desktop 16:9 and phone landscape keep exact base FOV and 1.0x distance
  assert.equal(computeAspectAwareFov(58, 16 / 9, 68, 98), 58);
  assert.equal(computeAspectAwareFov(45, 844 / 390, 60, 90), 45);
  assert.equal(computeAspectDistanceMultiplier(16 / 9), 1);

  // Portrait phone (390x844 => aspect 0.462) expands vertical FOV cleanly within cap and pulls camera back
  const portraitAspect = 390 / 844;
  const chasePortraitFov = computeAspectAwareFov(58, portraitAspect, 68, 98);
  const titlePortraitFov = computeAspectAwareFov(45, portraitAspect, 60, 90);
  const distScale = computeAspectDistanceMultiplier(portraitAspect, 1.44);

  assert.ok(chasePortraitFov > 85 && chasePortraitFov <= 98, `Expected wide portrait chase FOV, got ${chasePortraitFov}`);
  assert.ok(titlePortraitFov > 80 && titlePortraitFov <= 90, `Expected wide portrait title FOV, got ${titlePortraitFov}`);
  assert.ok(distScale > 1.3 && distScale <= 1.44, `Expected portrait distance pull-back > 1.3x, got ${distScale}`);
});

test('Timed sessions (Practice/Qualifying) rank by fastest valid lap and finalize AI benchmarks', async () => {
  const { finalizeTimedSessionCars } = await import('./raceState');
  const player = createCarPhysicsState({
    id: 'player',
    isPlayer: true,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.2,
    tyreCompound: 'soft',
  });
  player.bestLapTimeMs = 42_100;

  const slowAi = createCarPhysicsState({
    id: 'ai_slow',
    isPlayer: false,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.6,
    tyreCompound: 'medium',
    performanceMultiplier: 0.94,
  });
  slowAi.bestLapTimeMs = 43_400;

  const unrecordedAi = createCarPhysicsState({
    id: 'ai_unrecorded',
    isPlayer: false,
    x: 0,
    z: 0,
    yaw: 0,
    sampleIndex: 0,
    trackProgress: 0.1,
    tyreCompound: 'soft',
    performanceMultiplier: 1.0,
  });
  unrecordedAi.bestLapTimeMs = null;

  finalizeTimedSessionCars([player, slowAi, unrecordedAi], TEST_CIRCUIT.totalLength);
  assert.ok(unrecordedAi.bestLapTimeMs !== null && unrecordedAi.bestLapTimeMs > 0, 'AI without a completed flying lap gets a realistic qualifying benchmark');
  assert.equal(player.finished, true);
  assert.equal(slowAi.finished, true);

  const metaMap = new Map([
    ['player', { id: 'player', code: 'LEC', name: 'Charles Leclerc', teamShortName: 'FER', teamColor: '#C8102E', number: 16 }],
    ['ai_slow', { id: 'ai_slow', code: 'STR', name: 'Lance Stroll', teamShortName: 'AMR', teamColor: '#006F62', number: 18 }],
    ['ai_unrecorded', { id: 'ai_unrecorded', code: 'VER', name: 'Max Verstappen', teamShortName: 'RBR', teamColor: '#14224A', number: 1 }],
  ]);

  unrecordedAi.bestLapTimeMs = 41_800; // Faster flying lap -> P1 Pole
  const qStandings = buildSortedStandings([player, slowAi, unrecordedAi], metaMap, TEST_CIRCUIT.totalLength, {
    sortByBestLap: true,
  });
  assert.equal(qStandings[0].id, 'ai_unrecorded');
  assert.equal(qStandings[0].position, 1);
  assert.equal(qStandings[1].id, 'player');
  assert.equal(qStandings[1].position, 2);
  assert.ok(Math.abs(qStandings[1].gapSeconds - 0.3) < 0.01, 'Gap to pole reflects 0.30s delta');
  assert.equal(qStandings[2].id, 'ai_slow');
  assert.equal(qStandings[2].position, 3);
});

test('ApexRacer00 guide search and Device Shortcut Studio manifest builder work reliably', async () => {
  const { searchApexGuide } = await import('../data/apexGuide');
  const { buildDynamicWebManifest, DEFAULT_SHORTCUT_PREFS, sanitizeShortcutName } = await import(
    '../utils/shortcutCustomizer'
  );

  const apexMatches = searchApexGuide('apexracer00');
  assert.ok(apexMatches.length >= 1, 'Searching apexracer00 returns Play Assistant topics');

  const qualiMatches = searchApexGuide('qualifying');
  assert.ok(
    qualiMatches.some((t) => t.id === 'qualifying-guide'),
    'Searching qualifying surfaces the Qualifying Shootout topic'
  );

  assert.equal(sanitizeShortcutName('   '), 'ApexRacer00');
  assert.equal(sanitizeShortcutName('My F1 Racer 2026 Plus').length, 14);

  const manifest = buildDynamicWebManifest(
    {
      ...DEFAULT_SHORTCUT_PREFS,
      shortName: 'ApexRacer00',
      accentColor: '#0EA5E9',
      displayMode: 'fullscreen',
    },
    'data:image/png;base64,192',
    'data:image/png;base64,512'
  );
  assert.equal(manifest.short_name, 'ApexRacer00');
  assert.equal(manifest.theme_color, '#0EA5E9');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.icons.length, 3);
});

