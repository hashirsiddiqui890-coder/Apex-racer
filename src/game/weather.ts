export type WeatherScenarioKind =
  | 'all_dry'
  | 'passing_drizzle'
  | 'random_storm'
  | 'drying_track';

export interface WeatherSegment {
  endSec: number;
  targetRain: number;
}

export interface WeatherSchedule {
  scenario: WeatherScenarioKind;
  segments: WeatherSegment[];
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/**
 * Generates an unpredictable dynamic race weather schedule.
 * Sometimes stays dry the entire race; other times shifts at randomized timestamps
 * between clear skies, drizzle, heavy rain/storm, or a drying track.
 */
export function createRandomWeatherSchedule(rng: () => number = Math.random): WeatherSchedule {
  const roll = rng();

  if (roll < 0.35) {
    // 35% chance: weather holds dry all race (sometimes never changes!)
    return {
      scenario: 'all_dry',
      segments: [{ endSec: 600, targetRain: 0 }],
    };
  }

  if (roll < 0.60) {
    // 25% chance: random light shower / drizzle window
    const dryLead = randRange(rng, 16, 52);
    const showerDur = randRange(rng, 18, 36);
    const drizzleRain = randRange(rng, 0.26, 0.44);
    const dryTail = randRange(rng, 35, 65);
    const secondShower = rng() < 0.45 ? randRange(rng, 0.32, 0.56) : 0;
    return {
      scenario: 'passing_drizzle',
      segments: [
        { endSec: dryLead, targetRain: 0 },
        { endSec: dryLead + showerDur, targetRain: drizzleRain },
        { endSec: dryLead + showerDur + dryTail, targetRain: 0 },
        { endSec: 600, targetRain: secondShower },
      ],
    };
  }

  if (roll < 0.85) {
    // 25% chance: dry start followed by sudden rain/storm at a random timestamp
    const dryLead = randRange(rng, 14, 48);
    const buildDur = randRange(rng, 10, 22);
    const stormDur = randRange(rng, 22, 46);
    const stormIntensity = randRange(rng, 0.68, 0.94);
    const clearTime = randRange(rng, 25, 50);
    return {
      scenario: 'random_storm',
      segments: [
        { endSec: dryLead, targetRain: 0 },
        { endSec: dryLead + buildDur, targetRain: randRange(rng, 0.34, 0.48) },
        { endSec: dryLead + buildDur + stormDur, targetRain: stormIntensity },
        { endSec: dryLead + buildDur + stormDur + clearTime, targetRain: 0.24 },
        { endSec: 600, targetRain: 0 },
      ],
    };
  }

  // 15% chance: wet/damp race start that gradually dries out at a random time
  const startRain = randRange(rng, 0.46, 0.82);
  const wetHold = randRange(rng, 20, 48);
  const easeDur = randRange(rng, 14, 26);
  const lateReturn = rng() < 0.3 ? randRange(rng, 0.4, 0.72) : 0;
  return {
    scenario: 'drying_track',
    segments: [
      { endSec: wetHold, targetRain: startRain },
      { endSec: wetHold + easeDur, targetRain: 0.26 },
      { endSec: wetHold + easeDur + 45, targetRain: 0 },
      { endSec: 600, targetRain: lateReturn },
    ],
  };
}

export function evaluateWeatherSchedule(schedule: WeatherSchedule, timeSec: number): number {
  const t = Math.max(0, timeSec);
  for (const seg of schedule.segments) {
    if (t <= seg.endSec) {
      return Math.max(0, Math.min(1, seg.targetRain));
    }
  }
  const last = schedule.segments[schedule.segments.length - 1];
  return last ? Math.max(0, Math.min(1, last.targetRain)) : 0;
}
