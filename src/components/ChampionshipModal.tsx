import React, { useState } from 'react';
import { Calendar, Flag, Plus, RotateCcw, Trash2, Trophy, X } from 'lucide-react';
import { DEFAULT_CHAMPIONSHIP_CONFIG } from '../game/championship';
import { CIRCUIT_LIST, getCircuitById } from '../game/track';
import type {
  ChampionshipConfig,
  ChampionshipFieldRule,
  ChampionshipGridRule,
  ChampionshipState,
  ChampionshipWeatherRule,
  TrackId,
} from '../game/types';

interface ChampionshipModalProps {
  championship: ChampionshipState | null;
  onStartNewChampionship: (config: ChampionshipConfig) => void;
  onRaceNextRound: () => void;
  onResetChampionship: () => void;
  onClose: () => void;
}

export const ChampionshipModal: React.FC<ChampionshipModalProps> = ({
  championship,
  onStartNewChampionship,
  onRaceNextRound,
  onResetChampionship,
  onClose,
}) => {
  const [config, setConfig] = useState<ChampionshipConfig>(() =>
    championship?.config ? { ...championship.config, calendar: [...championship.config.calendar] } : { ...DEFAULT_CHAMPIONSHIP_CONFIG }
  );
  const [builderMode, setBuilderMode] = useState<boolean>(() => !championship || (!championship.active && championship.completedRounds === 0));

  const appendCircuit = (id: TrackId) => {
    if (config.calendar.length >= 15) return;
    setConfig((prev) => ({ ...prev, calendar: [...prev.calendar, id] }));
  };

  const removeRound = (index: number) => {
    if (config.calendar.length <= 1) return;
    setConfig((prev) => ({
      ...prev,
      calendar: prev.calendar.filter((_, i) => i !== index),
    }));
  };

  const applySeasonPreset = (preset: 'world_tour' | 'grand_tour_15' | 'wet_rookies' | 'back_sprint') => {
    if (preset === 'grand_tour_15') {
      setConfig({
        name: '2026 15-Round Grand Tour',
        calendar: CIRCUIT_LIST.map((c) => c.id),
        lapsPerRace: 3,
        gridRule: 'normal',
        fieldRule: 'all_teams',
        weatherRule: 'dynamic',
      });
    } else if (preset === 'world_tour') {
      setConfig({
        name: '2026 World Championship',
        calendar: ['silvervale_gp', 'monza_veloce', 'marina_street', 'ardennes_spa'],
        lapsPerRace: 3,
        gridRule: 'normal',
        fieldRule: 'all_teams',
        weatherRule: 'dynamic',
      });
    } else if (preset === 'wet_rookies') {
      setConfig({
        name: 'Wet-Weather Rookies Cup',
        calendar: ['ardennes_spa', 'silvervale_gp', 'marina_street', 'suzuka_s'],
        lapsPerRace: 3,
        gridRule: 'reverse_standings',
        fieldRule: 'rookies_only',
        weatherRule: 'wet_challenge',
      });
    } else {
      setConfig({
        name: 'Last-to-First Challenge',
        calendar: ['monza_veloce', 'vegas_strip', 'ardennes_spa', 'austria_ring'],
        lapsPerRace: 3,
        gridRule: 'back_of_grid',
        fieldRule: 'all_teams',
        weatherRule: 'dynamic',
      });
    }
  };

  const showActiveHub = Boolean(championship && !builderMode);
  const nextTrack = championship
    ? getCircuitById(championship.config.calendar[championship.roundIndex] ?? 'silvervale_gp')
    : null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 md:p-8 bg-black/70 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="championship-title"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10">
          <div>
            <h2
              id="championship-title"
              className="font-display font-bold text-xl text-white tracking-wide uppercase flex items-center gap-2"
            >
              <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
              Custom Championships & Rules
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Build custom calendars, start from P8 Back of Grid, or launch themed Wet & Rookies seasons
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Championship Manager"
            className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-5 sm:space-y-6">
          {showActiveHub && championship ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-md bg-[#151A26] border border-white/12">
                <div>
                  <div className="text-xs uppercase tracking-widest text-amber-400 font-display font-bold">
                    {championship.active
                      ? `Round ${championship.completedRounds + 1} of ${championship.config.calendar.length}`
                      : 'Season Completed'}
                  </div>
                  <div className="font-display font-bold text-lg text-white mt-0.5">
                    {championship.config.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {championship.config.lapsPerRace} Laps/Race · Grid: {championship.config.gridRule.replace('_', ' ')} · Field: {championship.config.fieldRule.replace('_', ' ')} · Weather: {championship.config.weatherRule.replace('_', ' ')}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBuilderMode(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1C2333] hover:bg-[#252E42] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    New Season
                  </button>
                  {championship.active && nextTrack && (
                    <button
                      type="button"
                      data-testid="championship-race-next-btn"
                      onClick={onRaceNextRound}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    >
                      <Flag className="w-4 h-4" aria-hidden="true" />
                      Race {nextTrack.shortName}
                    </button>
                  )}
                </div>
              </div>

              {/* Standings Table */}
              <div className="bg-[#151A26] border border-white/10 rounded-md overflow-hidden">
                <div className="px-4 py-2.5 bg-[#0D1018] border-b border-white/10 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Championship Standings
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetChampionship();
                      setBuilderMode(true);
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    Clear Standings
                  </button>
                </div>
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                      <th className="py-2 px-4 font-medium">Pos</th>
                      <th className="py-2 px-2 font-medium">Driver</th>
                      <th className="py-2 px-2 font-medium">Team</th>
                      <th className="py-2 px-2 font-medium text-right">Wins</th>
                      <th className="py-2 px-2 font-medium text-right">Podiums</th>
                      <th className="py-2 px-4 font-medium text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {championship.standings.map((row, idx) => (
                      <tr
                        key={row.driverId}
                        className={row.isPlayer ? 'bg-white/10 text-white font-semibold' : 'text-slate-300'}
                      >
                        <td className="py-2.5 px-4 font-mono-tabular font-bold">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-1.5 h-3.5 rounded-xs shrink-0"
                              style={{ backgroundColor: row.teamColor }}
                              aria-hidden="true"
                            />
                            <span>{row.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-400">{row.teamShortName}</td>
                        <td className="py-2.5 px-2 text-right font-mono-tabular">{row.wins}</td>
                        <td className="py-2.5 px-2 text-right font-mono-tabular">{row.podiums}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-amber-400">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              {/* Quick Season Templates */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Themed Season Presets
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applySeasonPreset('grand_tour_15')}
                    className="px-3 py-1.5 rounded-xs bg-[#151A26] hover:bg-[#1E2536] border border-emerald-400/35 text-xs text-emerald-300 cursor-pointer whitespace-nowrap"
                  >
                    15-Round World Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => applySeasonPreset('world_tour')}
                    className="px-3 py-1.5 rounded-xs bg-[#151A26] hover:bg-[#1E2536] border border-white/15 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    4-Round Sprint Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => applySeasonPreset('wet_rookies')}
                    className="px-3 py-1.5 rounded-xs bg-[#151A26] hover:bg-[#1E2536] border border-white/15 text-xs text-sky-300 cursor-pointer whitespace-nowrap"
                  >
                    Wet Rookies Challenge
                  </button>
                  <button
                    type="button"
                    onClick={() => applySeasonPreset('back_sprint')}
                    className="px-3 py-1.5 rounded-xs bg-[#151A26] hover:bg-[#1E2536] border border-white/15 text-xs text-amber-300 cursor-pointer whitespace-nowrap"
                  >
                    Back-of-Grid Challenge
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Championship Name
                  </span>
                  <input
                    type="text"
                    value={config.name}
                    maxLength={44}
                    onChange={(e) => setConfig((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#151A26] border border-white/15 text-sm text-white focus:outline-none focus:border-white/50"
                  />
                </label>

                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Laps Per Round
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 3, 5, 10].map((laps) => (
                      <button
                        key={laps}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, lapsPerRace: laps }))}
                        className={`py-2.5 rounded-md border text-xs font-mono-tabular font-semibold cursor-pointer ${
                          config.lapsPerRace === laps
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {laps} {laps === 1 ? 'Lap' : 'Laps'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Self-Imposed Rules */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Starting Grid Rule
                  </span>
                  <div className="space-y-1.5">
                    {(
                      [
                        { id: 'normal', label: 'Standard Grid (P5)' },
                        { id: 'back_of_grid', label: 'Back of Grid (P8)' },
                        { id: 'reverse_standings', label: 'Reverse Standings' },
                      ] as Array<{ id: ChampionshipGridRule; label: string }>
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, gridRule: g.id }))}
                        className={`w-full px-3 py-2 rounded-md border text-xs text-left font-medium cursor-pointer ${
                          config.gridRule === g.id
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Grid Driver Field
                  </span>
                  <div className="space-y-1.5">
                    {(
                      [
                        { id: 'all_teams', label: 'All 2026 Constructors' },
                        { id: 'rookies_only', label: 'Rookies-Only Grid' },
                      ] as Array<{ id: ChampionshipFieldRule; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, fieldRule: f.id }))}
                        className={`w-full px-3 py-2 rounded-md border text-xs text-left font-medium cursor-pointer ${
                          config.fieldRule === f.id
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Season Weather Rule
                  </span>
                  <div className="space-y-1.5">
                    {(
                      [
                        { id: 'dynamic', label: 'Dynamic Weather' },
                        { id: 'wet_challenge', label: 'Wet-Weather Challenge' },
                        { id: 'dry_only', label: 'Dry Only' },
                      ] as Array<{ id: ChampionshipWeatherRule; label: string }>
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, weatherRule: w.id }))}
                        className={`w-full px-3 py-2 rounded-md border text-xs text-left font-medium cursor-pointer ${
                          config.weatherRule === w.id
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Calendar Builder */}
              <div className="bg-[#151A26] border border-white/10 rounded-md p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    Custom Race Calendar ({config.calendar.length} Rounds)
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto overscroll-contain">
                    {CIRCUIT_LIST.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => appendCircuit(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-[#1C2333] hover:bg-[#242D42] border border-white/15 text-[11px] text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                        <span>{c.shortName}</span>
                        <span className="text-[9px] uppercase text-slate-400">
                          ({c.sizeCategory[0]})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {config.calendar.map((trackId, idx) => {
                    const circuit = getCircuitById(trackId);
                    return (
                      <div
                        key={`${trackId}-${idx}`}
                        className="flex items-center justify-between px-3 py-2 rounded-xs bg-[#0E121B] border border-white/10 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono-tabular text-amber-400 font-bold mr-1.5">
                            R{idx + 1}
                          </span>
                          <span className="text-white font-medium truncate">
                            {circuit.shortName}
                          </span>
                        </div>
                        {config.calendar.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRound(idx)}
                            aria-label={`Remove Round ${idx + 1} ${circuit.shortName}`}
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          {championship && builderMode && (
            <button
              type="button"
              onClick={() => setBuilderMode(false)}
              className="px-3.5 py-2 rounded-md bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              Back to Standings
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 sm:py-2.5 rounded-md bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-sm font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            {!showActiveHub && (
              <button
                type="button"
                data-testid="championship-start-btn"
                onClick={() => onStartNewChampionship(config)}
                className="px-4 py-2 sm:px-5 sm:py-2.5 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                Launch Championship
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
