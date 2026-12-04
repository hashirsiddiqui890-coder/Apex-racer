import type { CarPhysicsState } from './physics';
import type { CelebrationStage, HudDriverEntry } from './types';

export interface DriverMetaLookup {
  id: string;
  code: string;
  name: string;
  teamShortName: string;
  teamColor: string;
  helmetColor?: string;
  helmetAccent?: string;
  suitColor?: string;
  number: number;
  gridPosition?: number;
}

export function computeTotalProgress(car: CarPhysicsState): number {
  if (car.retiredCrash) {
    return -1000 + car.lap + car.trackProgress;
  }
  if (car.finished) {
    // Finished cars stay ranked above unfinished cars and sorted by fastest penalty-adjusted total time
    const effectiveMs = car.totalTimeMs + car.penaltySeconds * 1000;
    return 10000 - effectiveMs / 1_000_000;
  }
  // Handle initial starting grid slot slightly behind start line (t > 0.9 on lap 1 before crossing)
  const effectiveT =
    car.lap === 1 && car.maxProgressInLap < 0.15 && car.trackProgress > 0.8
      ? car.trackProgress - 1.0
      : car.trackProgress;
  return car.lap - 1 + effectiveT;
}

/**
 * Ensures all non-retired cars complete classification cleanly when the race concludes
 * (including when the player retires/DNFs or finishes ahead of mid-pack AI).
 */
export function finalizeUnfinishedCars(
  cars: CarPhysicsState[],
  trackLengthMeters: number,
  totalLaps: number
): void {
  if (totalLaps <= 0) return;

  for (const car of cars) {
    if (car.retiredCrash || car.finished) continue;

    const currentProgress = Math.max(0, computeTotalProgress(car));
    const remainingLaps = Math.max(0.02, totalLaps - currentProgress);
    const remainingMeters = remainingLaps * trackLengthMeters;
    const estPaceMs = Math.max(54, Math.min(78, (car.speedMs > 25 ? car.speedMs : 63) * car.performanceMultiplier));
    const remainingMs = (remainingMeters / estPaceMs) * 1000;

    car.totalTimeMs = Math.max(car.totalTimeMs, 1000) + remainingMs;
    if (car.bestLapTimeMs === null) {
      const estLapMs = (trackLengthMeters / estPaceMs) * 1000;
      car.bestLapTimeMs = Math.round(estLapMs);
      car.lastLapTimeMs = car.bestLapTimeMs;
    }
    car.lap = totalLaps;
    car.trackProgress = 0.01;
    car.finished = true;
  }
}

export function estimateCircuitBaseLapMs(trackLengthMeters: number): number {
  const estAvgSpeedMs = 64.5;
  return Math.round((Math.max(800, trackLengthMeters) / estAvgSpeedMs) * 1000);
}

/**
 * Ensures all non-retired AI cars have a realistic timed flying lap when
 * Free Practice or Qualifying concludes before every car finishes a timed lap.
 */
export function finalizeTimedSessionCars(
  cars: CarPhysicsState[],
  trackLengthMeters: number
): void {
  const baseLapMs = estimateCircuitBaseLapMs(trackLengthMeters);
  let aiIndex = 0;
  for (const car of cars) {
    if (car.retiredCrash) continue;
    if (!car.isPlayer && car.bestLapTimeMs === null) {
      const perf = Math.max(0.88, Math.min(1.06, car.performanceMultiplier || 0.98));
      // Faster team/driver rating produces quicker lap time plus slight deterministic variance
      const deterministicJitter = ((aiIndex * 137) % 11) * 115 - 520;
      const estLapMs = Math.round(baseLapMs / (0.94 + (perf - 0.94) * 1.15) + deterministicJitter);
      car.bestLapTimeMs = Math.max(15000, estLapMs);
      car.lastLapTimeMs = car.bestLapTimeMs;
    }
    if (!car.isPlayer) aiIndex++;
    car.finished = true;
  }
}

export function buildSortedStandings(
  cars: CarPhysicsState[],
  metaMap: Map<string, DriverMetaLookup>,
  trackLengthMeters: number,
  options?: { sortByBestLap?: boolean }
): HudDriverEntry[] {
  const sortByBestLap = Boolean(options?.sortByBestLap);
  const ranked = cars.map((car) => {
    const meta = metaMap.get(car.id)!;
    return {
      car,
      meta,
      totalProgress: computeTotalProgress(car),
    };
  });

  if (sortByBestLap) {
    ranked.sort((a, b) => {
      if (a.car.retiredCrash !== b.car.retiredCrash) {
        return a.car.retiredCrash ? 1 : -1;
      }
      const bestA = a.car.bestLapTimeMs;
      const bestB = b.car.bestLapTimeMs;
      if (bestA !== null && bestB !== null) {
        return bestA - bestB;
      }
      if (bestA !== null) return -1;
      if (bestB !== null) return 1;
      return b.totalProgress - a.totalProgress;
    });

    const poleLapMs = ranked[0]?.car.bestLapTimeMs ?? null;
    return ranked.map((item, idx) => {
      const lapMs = item.car.bestLapTimeMs;
      const gapSeconds =
        idx > 0 && poleLapMs !== null && lapMs !== null
          ? Math.max(0, (lapMs - poleLapMs) / 1000)
          : 0;
      return {
        id: item.car.id,
        code: item.meta.code,
        name: item.meta.name,
        teamShortName: item.meta.teamShortName,
        teamColor: item.meta.teamColor,
        helmetColor: item.meta.helmetColor,
        helmetAccent: item.meta.helmetAccent,
        suitColor: item.meta.suitColor,
        number: item.meta.number,
        gridPosition: item.meta.gridPosition,
        isPlayer: item.car.isPlayer,
        position: idx + 1,
        lap: item.car.lap,
        progress: item.car.trackProgress,
        totalProgress: item.totalProgress,
        gapSeconds,
        bestLapMs: item.car.bestLapTimeMs,
        lastLapMs: item.car.lastLapTimeMs,
        totalTimeMs: item.car.bestLapTimeMs ?? item.car.totalTimeMs,
        penaltySeconds: item.car.penaltySeconds,
        trackLimitWarnings: item.car.trackLimitWarnings,
        damagePct: Math.round(item.car.damagePct),
        retiredCrash: item.car.retiredCrash,
        finished: item.car.finished,
        x: item.car.x,
        z: item.car.z,
      };
    });
  }

  ranked.sort((a, b) => {
    if (a.car.retiredCrash !== b.car.retiredCrash) {
      return a.car.retiredCrash ? 1 : -1;
    }
    if (a.car.finished && b.car.finished && !a.car.retiredCrash && !b.car.retiredCrash) {
      const ta = a.car.totalTimeMs + a.car.penaltySeconds * 1000;
      const tb = b.car.totalTimeMs + b.car.penaltySeconds * 1000;
      return ta - tb;
    }
    return b.totalProgress - a.totalProgress;
  });

  const leader = ranked[0];
  const leaderAvgSpeed = Math.max(45, leader?.car.speedMs || 60);

  return ranked.map((item, idx) => {
    const effectiveMs = item.car.totalTimeMs + item.car.penaltySeconds * 1000;
    let gapSeconds = 0;
    if (idx > 0 && leader) {
      const leaderEffectiveMs = leader.car.totalTimeMs + leader.car.penaltySeconds * 1000;
      if (item.car.finished && leader.car.finished && !item.car.retiredCrash) {
        gapSeconds = Math.max(0, (effectiveMs - leaderEffectiveMs) / 1000);
      } else {
        const progressDelta = Math.max(0, leader.totalProgress - item.totalProgress);
        const distDelta = progressDelta * trackLengthMeters;
        gapSeconds =
          distDelta / leaderAvgSpeed + Math.max(0, item.car.penaltySeconds - leader.car.penaltySeconds);
      }
    }

    return {
      id: item.car.id,
      code: item.meta.code,
      name: item.meta.name,
      teamShortName: item.meta.teamShortName,
      teamColor: item.meta.teamColor,
      helmetColor: item.meta.helmetColor,
      helmetAccent: item.meta.helmetAccent,
      suitColor: item.meta.suitColor,
      number: item.meta.number,
      gridPosition: item.meta.gridPosition,
      isPlayer: item.car.isPlayer,
      position: idx + 1,
      lap: item.car.lap,
      progress: item.car.trackProgress,
      totalProgress: item.totalProgress,
      gapSeconds,
      bestLapMs: item.car.bestLapTimeMs,
      lastLapMs: item.car.lastLapTimeMs,
      totalTimeMs: effectiveMs,
      penaltySeconds: item.car.penaltySeconds,
      trackLimitWarnings: item.car.trackLimitWarnings,
      damagePct: Math.round(item.car.damagePct),
      retiredCrash: item.car.retiredCrash,
      finished: item.car.finished,
      x: item.car.x,
      z: item.car.z,
    };
  });
}

export function computeRaceAwards(standings: HudDriverEntry[]): {
  fastestLapDriver: { code: string; name: string; teamColor: string; lapTimeMs: number } | null;
  driverOfTheDay: { code: string; name: string; teamColor: string; reason: string } | null;
} {
  let fastestEntry: HudDriverEntry | null = null;
  for (const row of standings) {
    if (row.retiredCrash || row.bestLapMs === null || !Number.isFinite(row.bestLapMs)) continue;
    if (!fastestEntry || row.bestLapMs < (fastestEntry.bestLapMs ?? Infinity)) {
      fastestEntry = row;
    }
  }

  const fastestLapDriver =
    fastestEntry && fastestEntry.bestLapMs !== null
      ? {
          code: fastestEntry.code,
          name: fastestEntry.name,
          teamColor: fastestEntry.teamColor,
          lapTimeMs: fastestEntry.bestLapMs,
        }
      : null;

  let bestDotd: HudDriverEntry | null = null;
  let bestScore = -Infinity;
  let bestReason = 'Race Victory';

  for (const row of standings) {
    if (row.retiredCrash) continue;
    const gridPos = row.gridPosition ?? row.position;
    const gained = gridPos - row.position;
    const cleanBonus = row.penaltySeconds === 0 ? 1.5 : -row.penaltySeconds * 0.4;
    const podiumBonus = row.position === 1 ? 3.2 : row.position <= 3 ? 1.8 : 0;
    const fastestBonus = fastestEntry?.id === row.id ? 1.4 : 0;
    const score = gained * 2.2 + cleanBonus + podiumBonus + fastestBonus;

    if (score > bestScore) {
      bestScore = score;
      bestDotd = row;
      if (gained >= 2) {
        bestReason = `Charged +${gained} places from P${gridPos}`;
      } else if (row.position === 1) {
        bestReason = 'Commanding P1 Grand Prix Victory';
      } else if (row.penaltySeconds === 0) {
        bestReason = `Clean P${row.position} Drive`;
      } else {
        bestReason = `P${row.position} Classification`;
      }
    }
  }

  const driverOfTheDay = bestDotd
    ? {
        code: bestDotd.code,
        name: bestDotd.name,
        teamColor: bestDotd.teamColor,
        reason: bestReason,
      }
    : null;

  return { fastestLapDriver, driverOfTheDay };
}

export function computeCelebrationStage(
  celebrationSec: number,
  skippedToOverlay: boolean
): CelebrationStage {
  if (skippedToOverlay || celebrationSec >= 25.0) {
    return 'victory_overlay';
  }
  if (celebrationSec < 5.8) {
    return 'cooldown_donuts';
  }
  if (celebrationSec < 11.0) {
    return 'parc_ferme';
  }
  return 'podium_ceremony';
}

export function formatLapTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '--:--.---';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const millis = Math.floor(ms % 1000);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
