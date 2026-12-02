import type {
  ChampionshipConfig,
  ChampionshipStandingRow,
  ChampionshipState,
  HudDriverEntry,
} from './types';

export const CHAMPIONSHIP_POINTS = [25, 18, 15, 12, 10, 8, 6, 4] as const;

export const DEFAULT_CHAMPIONSHIP_CONFIG: ChampionshipConfig = {
  name: '2026 Apex World Championship',
  calendar: ['silvervale_gp', 'monza_veloce', 'marina_street', 'ardennes_spa'],
  lapsPerRace: 3,
  gridRule: 'normal',
  fieldRule: 'all_teams',
  weatherRule: 'dynamic',
};

export interface ChampionshipGridParticipant {
  driverId: string;
  code: string;
  name: string;
  teamShortName: string;
  teamColor: string;
  isPlayer: boolean;
}

export function createChampionshipState(
  config: ChampionshipConfig,
  participants: ChampionshipGridParticipant[]
): ChampionshipState {
  const calendar = config.calendar.length > 0 ? [...config.calendar] : ['silvervale_gp' as const];
  return {
    active: true,
    config: {
      ...config,
      calendar,
      lapsPerRace: Math.max(1, Math.min(20, Math.round(config.lapsPerRace || 3))),
    },
    roundIndex: 0,
    completedRounds: 0,
    standings: participants.map((p) => ({
      driverId: p.driverId,
      code: p.code,
      name: p.name,
      teamShortName: p.teamShortName,
      teamColor: p.teamColor,
      isPlayer: p.isPlayer,
      points: 0,
      wins: 0,
      podiums: 0,
    })),
  };
}

export function scoreRaceIntoChampionship(
  state: ChampionshipState,
  raceStandings: HudDriverEntry[]
): ChampionshipState {
  const nextStandings: ChampionshipStandingRow[] = state.standings.map((row) => ({ ...row }));

  for (const entry of raceStandings) {
    if (entry.retiredCrash) continue;
    const pts = CHAMPIONSHIP_POINTS[entry.position - 1] ?? 0;
    const target =
      nextStandings.find((r) => (entry.isPlayer ? r.isPlayer : r.code === entry.code && !r.isPlayer)) ??
      nextStandings.find((r) => r.name === entry.name);

    if (target) {
      target.points += pts;
      if (entry.position === 1) target.wins += 1;
      if (entry.position <= 3) target.podiums += 1;
    } else {
      nextStandings.push({
        driverId: entry.id,
        code: entry.code,
        name: entry.name,
        teamShortName: entry.teamShortName,
        teamColor: entry.teamColor,
        isPlayer: entry.isPlayer,
        points: pts,
        wins: entry.position === 1 ? 1 : 0,
        podiums: entry.position <= 3 ? 1 : 0,
      });
    }
  }

  nextStandings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.podiums !== a.podiums) return b.podiums - a.podiums;
    return a.isPlayer ? -1 : 1;
  });

  const completedRounds = Math.min(state.config.calendar.length, state.completedRounds + 1);
  const finishedSeason = completedRounds >= state.config.calendar.length;
  const nextRoundIndex = finishedSeason
    ? Math.max(0, state.config.calendar.length - 1)
    : completedRounds;

  return {
    ...state,
    active: !finishedSeason,
    completedRounds,
    roundIndex: nextRoundIndex,
    standings: nextStandings,
  };
}

export function computePlayerGridSlot(
  state: ChampionshipState | null,
  totalCars: number
): number {
  if (!state) return Math.min(4, Math.max(0, totalCars - 1));
  if (state.config.gridRule === 'back_of_grid') {
    return Math.max(0, totalCars - 1);
  }
  if (state.config.gridRule === 'reverse_standings' && state.completedRounds > 0) {
    // Leader starts at the back, lowest-points driver starts on Pole
    const sortedAsc = [...state.standings].sort((a, b) => a.points - b.points);
    const idx = sortedAsc.findIndex((r) => r.isPlayer);
    if (idx >= 0) return Math.min(totalCars - 1, idx);
  }
  return Math.min(4, Math.max(0, totalCars - 1));
}
