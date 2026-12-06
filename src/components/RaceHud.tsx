import React, { useMemo, useState } from 'react';
import {
  Camera,
  Flag,
  Fuel,
  Gamepad2,
  Pause,
  Radar,
  Radio,
  RotateCcw,
  Sliders,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatKeyLabel, type TouchControlState } from '../game/input';
import { formatLapTimeMs } from '../game/raceState';
import { getCircuitById } from '../game/track';
import type {
  CameraMode,
  HudSnapshot,
  InputBindings,
  MfdPage,
  TyreCompound,
} from '../game/types';
import { TouchDrivingControls } from './TouchDrivingControls';

interface RaceHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showProximityRadar: boolean;
  touchControlsEnabled: boolean;
  inputBindings?: InputBindings;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onTouchInputChange: (partial: Partial<TouchControlState>) => void;
  onToggleDrs: () => void;
  onTogglePit: () => void;
  onSelectPitCompound: (compound: TyreCompound) => void;
  onCycleMfd: () => void;
  onSelectMfdPage: (page: MfdPage) => void;
  onRestart: () => void;
  onPause: () => void;
  onEndSession?: () => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase Cam',
  cockpit: 'Cockpit',
  tcam: 'Onboard T-Cam',
  nose: 'Nose Cam',
  broadcast: 'TV Broadcast',
};

function formatSectorTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '--.-';
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatSessionClock(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '--:--';
  const clamped = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const RaceHud: React.FC<RaceHudProps> = ({
  hud,
  muted,
  showProximityRadar,
  touchControlsEnabled,
  inputBindings,
  onCycleCamera,
  onToggleMute,
  onToggleTouchControls,
  onTouchInputChange,
  onToggleDrs,
  onTogglePit,
  onSelectPitCompound,
  onCycleMfd,
  onSelectMfdPage,
  onRestart,
  onPause,
  onEndSession,
}) => {
  const [mobileTowerOpen, setMobileTowerOpen] = useState(false);
  const isTimedSession = hud.sessionMode === 'free_practice' || hud.sessionMode === 'qualifying';

  // Precompute SVG minimap path & transform bounds from active circuit spline
  const minimap = useMemo(() => {
    const circuit = getCircuitById(hud.trackId);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of circuit.samples) {
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z;
      if (s.z > maxZ) maxZ = s.z;
    }
    const pad = 28;
    const width = maxX - minX + pad * 2;
    const height = maxZ - minZ + pad * 2;
    const scale = 128 / Math.max(width, height);
    const ox = (140 - (maxX - minX) * scale) / 2 - minX * scale;
    const oz = (140 - (maxZ - minZ) * scale) / 2 - minZ * scale;

    const pts = circuit.samples
      .filter((_, idx) => idx % 4 === 0)
      .map((s) => `${(s.x * scale + ox).toFixed(1)},${(s.z * scale + oz).toFixed(1)}`);

    const start = circuit.samples[0];
    return {
      pathD: `M ${pts.join(' L ')} Z`,
      scale,
      ox,
      oz,
      startX: start.x * scale + ox,
      startZ: start.z * scale + oz,
    };
  }, [hud.trackId]);

  const rpmRatio = Math.max(0, Math.min(1, (hud.rpm - 4200) / (hud.maxRpm - 4200)));
  const activeLeds = Math.round(rpmRatio * 12);
  const gearLabel = hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : String(hud.gear);

  // Show top 4 drivers or window around player in compact timing tower
  const visibleTower = useMemo(() => {
    if (hud.standings.length <= 5) return hud.standings;
    const top = hud.standings.slice(0, 4);
    const playerInTop = top.some((d) => d.isPlayer);
    if (playerInTop) return hud.standings.slice(0, 5);
    const player = hud.standings.find((d) => d.isPlayer);
    return player ? [...top, player] : top;
  }, [hud.standings]);

  const keyCam = formatKeyLabel(inputBindings?.cameraKey ?? 'KeyC');
  const keyDrs = formatKeyLabel(inputBindings?.drsKey ?? 'KeyF');
  const keyErs = formatKeyLabel(inputBindings?.ersKey ?? 'ShiftLeft');
  const keyBox = formatKeyLabel(inputBindings?.boxKey ?? 'KeyB');
  const keyMfd = formatKeyLabel(inputBindings?.mfdKey ?? 'Tab');

  const closeDangerTarget = hud.radarTargets.find((t) => t.distM < 12);
  const highSpeedFactor =
    hud.phase === 'racing' && hud.speedKmh > 235
      ? Math.min(1, (hud.speedKmh - 235) / 100)
      : 0;
  const speedStreakColor = hud.ersActive ? '#38BDF8' : hud.drsActive ? '#34D399' : '#E2E8F0';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 [@media(min-height:540px)]:sm:p-4 md:p-5">
      {/* Peripheral Radial Speed-Lines Overlay above 235 km/h (Zero backdrop-blur, motion-reduce safe) */}
      {highSpeedFactor > 0.03 && (
        <svg
          className="fixed inset-0 w-full h-full pointer-events-none motion-reduce:hidden"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ opacity: Number((highSpeedFactor * 0.28).toFixed(3)) }}
        >
          {Array.from({ length: 24 }).map((_, i) => {
            const ang = (i / 24) * Math.PI * 2;
            const innerR = 395 + (i % 3) * 32;
            const outerR = 680;
            const x1 = 500 + Math.cos(ang) * innerR;
            const y1 = 500 + Math.sin(ang) * innerR;
            const x2 = 500 + Math.cos(ang) * outerR;
            const y2 = 500 + Math.sin(ang) * outerR;
            return (
              <line
                key={i}
                x1={x1.toFixed(1)}
                y1={y1.toFixed(1)}
                x2={x2.toFixed(1)}
                y2={y2.toFixed(1)}
                stroke={speedStreakColor}
                strokeWidth={i % 2 === 0 ? '2.2' : '1.3'}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      )}
      {/* Top Section: Leaderboard/Commentary + FIA Splits + Minimap/Buttons, with top-centered warnings */}
      <div className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left Column: Position, Lap, Compact F1 Leaderboard + Commentary Box */}
        <div className="flex flex-col items-start gap-1.5 sm:gap-2 max-w-[168px] sm:max-w-[290px]">
          <div className="w-full bg-[#0B0E15]/88 border border-white/12 rounded-md px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 min-w-[144px] sm:min-w-[210px] shadow-lg">
          <div className="flex items-baseline justify-between gap-2 sm:gap-4 pb-1.5 sm:pb-2 border-b border-white/10">
            <div className="flex items-baseline gap-1 sm:gap-1.5">
              <span
                data-testid="hud-session-badge"
                className="font-display font-bold text-lg sm:text-2xl text-white leading-none font-mono-tabular"
              >
                {hud.sessionMode === 'time_trial'
                  ? 'TT'
                  : hud.sessionMode === 'free_practice'
                    ? 'FP1'
                    : hud.sessionMode === 'qualifying'
                      ? 'Q1'
                      : `P${hud.playerPosition}`}
              </span>
              {hud.sessionMode !== 'time_trial' && (
                <span className="text-[11px] sm:text-xs text-slate-400 font-mono-tabular">
                  {isTimedSession ? `P${hud.playerPosition}/${hud.totalCars}` : `/${hud.totalCars}`}
                </span>
              )}
            </div>
            <div className="text-right">
              {isTimedSession && hud.sessionRemainingSec !== null ? (
                <div
                  data-testid="hud-session-timer"
                  className="text-[11px] uppercase tracking-wider text-amber-400 font-mono-tabular font-bold"
                >
                  {formatSessionClock(hud.sessionRemainingSec)}
                  {hud.sessionMode === 'qualifying' ? ` · L${hud.currentLap}/${hud.totalLaps}` : ` · L${hud.currentLap}`}
                </div>
              ) : (
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  {hud.sessionMode === 'time_trial'
                    ? `Lap ${hud.currentLap}`
                    : `Lap ${hud.currentLap}/${hud.totalLaps}`}
                </div>
              )}
              <div className="font-mono-tabular text-sm font-bold text-white">
                {formatLapTimeMs(hud.currentLapTimeMs)}
              </div>
            </div>
          </div>

          {/* Sector Splits & Best Lap */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1.5 text-[10px] sm:text-[11px] border-b border-white/10">
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((sIdx) => {
                const done = hud.sectorTimesMs[sIdx] !== null;
                const active = hud.sectorIndex === sIdx;
                return (
                  <span
                    key={sIdx}
                    className={`px-1 sm:px-1.5 py-0.5 rounded-xs font-mono-tabular font-semibold ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : active
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    S{sIdx + 1}
                  </span>
                );
              })}
            </div>
            <div className="font-mono-tabular text-slate-300 whitespace-nowrap">
              Best {formatLapTimeMs(hud.bestLapTimeMs)}
            </div>
          </div>

          {/* Compact Live Standings (Collapsible in Mobile Touch mode) */}
          {hud.sessionMode !== 'time_trial' && (
            <>
              {touchControlsEnabled && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setMobileTowerOpen((v) => !v)}
                  className="pointer-events-auto mt-1 w-full flex items-center justify-between px-1.5 py-0.5 rounded-xs bg-white/5 hover:bg-white/10 text-[10px] font-display font-bold uppercase tracking-wider text-slate-300 cursor-pointer"
                >
                  <span>Timing</span>
                  <span>{mobileTowerOpen ? 'Hide' : 'Show'}</span>
                </button>
              )}
              {(!touchControlsEnabled || mobileTowerOpen) && (
                <div className="mt-1.5 space-y-1">
                  {visibleTower.map((entry) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-3 px-1.5 py-0.5 rounded-xs text-xs ${
                        entry.isPlayer ? 'bg-white/12 text-white font-semibold' : 'text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 text-right font-mono-tabular text-slate-400">
                          {entry.position}
                        </span>
                        <span
                          className="w-1 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: entry.teamColor }}
                          aria-hidden="true"
                        />
                        <span className="font-display tracking-wide">{entry.code}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
                        {entry.penaltySeconds > 0 && (
                          <span className="px-1 py-0.5 rounded-xs bg-rose-600/85 text-white font-bold text-[10px]">
                            +{entry.penaltySeconds}s
                          </span>
                        )}
                        <span className="text-slate-400">
                          {isTimedSession
                            ? entry.bestLapMs === null
                              ? 'OUT'
                              : entry.position === 1
                                ? formatLapTimeMs(entry.bestLapMs)
                                : `+${entry.gapSeconds.toFixed(2)}s`
                            : entry.position === 1
                              ? 'Leader'
                              : `+${entry.gapSeconds.toFixed(1)}s`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          </div>

          {/* Commentary / Race Engineer Radio Box (Top-Left Corner) */}
          {hud.radioMessage && (hud.phase === 'racing' || hud.phase === 'countdown') && (
            <div
              data-testid="hud-engineer-radio"
              className={`w-full px-3.5 py-2 rounded-md border shadow-xl flex items-center gap-2.5 ${
                hud.radioMessage.urgent
                  ? 'bg-[#0B1633]/96 border-[#E10600] text-white'
                  : 'bg-[#0B1633]/95 border-[#FACC15]/70 text-slate-50'
              }`}
            >
              <Radio
                className={`w-4 h-4 shrink-0 ${
                  hud.radioMessage.urgent ? 'text-[#E10600]' : 'text-[#FACC15]'
                }`}
                aria-hidden="true"
              />
              <div className="text-left flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-display font-bold uppercase tracking-[0.2em] text-[#FACC15]">
                    Race Engineer · Commentary
                  </span>
                  <span className="flex items-end gap-0.5 h-2.5 shrink-0" aria-hidden="true">
                    <span className="w-0.5 h-1 bg-[#E10600]" />
                    <span className="w-0.5 h-2 bg-[#FACC15]" />
                    <span className="w-0.5 h-2.5 bg-[#FACC15]" />
                    <span className="w-0.5 h-1.5 bg-[#E10600]" />
                  </span>
                </div>
                <div className="text-xs font-semibold leading-snug text-white mt-0.5">
                  {hud.radioMessage.text}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: FIA Lap Timing, Sector Splits (Desktop view) */}
        {!touchControlsEnabled && (
        <div className="hidden lg:flex flex-col items-center gap-2">
          <div className="flex bg-[#0B0E15]/90 border border-white/12 rounded-md px-4 py-2 shadow-lg items-center gap-5">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <span>Current Lap</span>
                {hud.currentLapInvalidated && (
                  <span
                    data-testid="hud-lap-deleted"
                    className="px-1.5 py-0.5 rounded-xs bg-rose-600 text-white font-bold text-[9px] tracking-wider"
                  >
                    LAP DELETED
                  </span>
                )}
              </div>
              <div
                data-testid="hud-lap-time"
                className={`font-mono-tabular font-bold text-lg leading-tight ${
                  hud.currentLapInvalidated ? 'text-rose-400 line-through' : 'text-white'
                }`}
              >
                {formatLapTimeMs(hud.currentLapTimeMs)}
              </div>
            </div>

            <div className="h-7 w-px bg-white/10" aria-hidden="true" />

            <div className="flex items-center gap-4 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Last
                </div>
                <div className="font-mono-tabular font-semibold text-slate-200">
                  {formatLapTimeMs(hud.lastLapTimeMs)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Best
                </div>
                <div className="font-mono-tabular font-semibold text-emerald-400">
                  {formatLapTimeMs(hud.bestLapTimeMs)}
                </div>
              </div>
            </div>

            <div className="h-7 w-px bg-white/10" aria-hidden="true" />

            <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
              {[0, 1, 2].map((sIdx) => {
                const ms = hud.sectorTimesMs[sIdx];
                const active = hud.sectorIndex === sIdx;
                return (
                  <div key={sIdx} className="text-center min-w-[42px]">
                    <div
                      className={`text-[9px] uppercase tracking-wider ${
                        active ? 'text-amber-400 font-bold' : 'text-slate-400'
                      }`}
                    >
                      S{sIdx + 1}
                    </div>
                    <div className={ms !== null ? 'text-emerald-300 font-semibold' : 'text-slate-500'}>
                      {formatSectorTimeMs(ms)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="h-7 w-px bg-white/10" aria-hidden="true" />

            <div className="flex items-center gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Track Limits
                </div>
                <div
                  data-testid="hud-track-limits"
                  className={`font-mono-tabular font-bold text-xs ${
                    hud.trackLimitWarnings >= 3
                      ? 'text-rose-400'
                      : hud.trackLimitWarnings > 0
                        ? 'text-amber-400'
                        : 'text-slate-200'
                  }`}
                >
                  {Math.min(3, hud.trackLimitWarnings)}/3
                </div>
              </div>

              {hud.penaltySeconds > 0 && (
                <div
                  data-testid="hud-penalty-badge"
                  className="px-2 py-1 rounded-xs bg-rose-600 text-white font-display font-bold text-xs tracking-wider font-mono-tabular"
                >
                  +{hud.penaltySeconds}S PEN
                </div>
              )}

              <div
                data-testid="hud-weather-badge"
                className={`px-2 py-1 rounded-xs font-display font-bold text-[11px] uppercase tracking-wider font-mono-tabular border ${
                  hud.weatherCondition === 'storm'
                    ? 'bg-sky-900/90 border-sky-400 text-sky-200'
                    : hud.weatherCondition === 'rain' || hud.weatherCondition === 'drizzle'
                      ? 'bg-sky-950/90 border-sky-500/60 text-sky-300'
                      : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {hud.weatherCondition === 'dry'
                  ? 'DRY'
                  : `${hud.weatherCondition.toUpperCase()} · ${Math.round(hud.trackWetness * 100)}% WET`}
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Top-Right: Utility Icon Buttons & Live Circuit Minimap */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2.5 shrink-0">
          <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label={`Switch Camera (${CAMERA_LABELS[hud.cameraMode]})`}
              title={`Switch Camera (${keyCam})`}
              className="flex items-center gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 bg-[#0B0E15]/88 hover:bg-[#171C28] border border-white/15 rounded-md text-xs text-slate-200 transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline whitespace-nowrap">
                {CAMERA_LABELS[hud.cameraMode]}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-touch-controls"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              aria-label={touchControlsEnabled ? 'Hide Touch Driving Controls' : 'Show Touch Driving Controls'}
              title="Toggle On-Screen Touch Driving Controls"
              className={`p-1.5 sm:p-2 border rounded-md transition-colors cursor-pointer ${
                touchControlsEnabled
                  ? 'bg-[#E10600]/90 border-white/40 text-white'
                  : 'bg-[#0B0E15]/88 hover:bg-[#171C28] border-white/15 text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              title="Mute / Unmute (M)"
              className="p-1.5 sm:p-2 bg-[#0B0E15]/88 hover:bg-[#171C28] border border-white/15 rounded-md text-slate-200 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Restart Race"
              title="Restart (R)"
              className="p-1.5 sm:p-2 bg-[#0B0E15]/88 hover:bg-[#171C28] border border-white/15 rounded-md text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>

            {isTimedSession && hud.phase === 'racing' && onEndSession && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-end-session-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEndSession();
                }}
                aria-label="End Session & View Classification"
                title="End Session & View Classification"
                className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/40 rounded-md text-[11px] sm:text-xs font-display font-bold uppercase tracking-wider text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>End Session</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Race"
              title="Pause (Esc / P)"
              className="p-1.5 sm:p-2 bg-[#0B0E15]/88 hover:bg-[#171C28] border border-white/15 rounded-md text-slate-200 transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Circuit Minimap (Auto-hides on short landscape screens <460px height so horizon stays wide open) */}
          <div className="hidden [@media(min-height:460px)]:block bg-[#0B0E15]/82 border border-white/12 rounded-md p-1.5 sm:p-2">
            <div className="hidden sm:block text-[9px] uppercase tracking-widest text-slate-400 text-center mb-1 font-display">
              {hud.trackName}
            </div>
            <svg
              viewBox="0 0 140 140"
              className="w-[68px] h-[68px] sm:w-[140px] sm:h-[140px]"
              aria-label="Track Minimap"
            >
              <path
                d={minimap.pathD}
                fill="none"
                stroke="#334155"
                strokeWidth="6"
                strokeLinejoin="round"
              />
              <path
                d={minimap.pathD}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx={minimap.startX} cy={minimap.startZ} r="3" fill="#F8FAFC" />
              {hud.standings.map((car) => {
                const cx = car.x * minimap.scale + minimap.ox;
                const cy = car.z * minimap.scale + minimap.oz;
                return (
                  <circle
                    key={car.id}
                    cx={cx}
                    cy={cy}
                    r={car.isPlayer ? 4.5 : 2.8}
                    fill={car.isPlayer ? '#E10600' : car.teamColor}
                    stroke={car.isPlayer ? '#FFFFFF' : 'none'}
                    strokeWidth={car.isPlayer ? 1.5 : 0}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Top Warnings & Stewards Penalties (Non-flow overlay so bottom touch pedals never get pushed down) */}
      <div className="pointer-events-none fixed inset-x-0 top-[140px] sm:top-16 [@media(max-height:539px)]:top-2 flex flex-col items-center gap-1.5 z-20 px-4">
        {hud.penaltyNotice && hud.phase === 'racing' && (
          <div
            data-testid="hud-penalty-notice"
            className={`px-3.5 py-1.5 sm:px-5 sm:py-2 rounded-md border shadow-xl text-center max-w-sm ${
              hud.penaltyNotice.severity === 'penalty'
                ? 'bg-[#B91C1C]/95 border-rose-300/60 text-white'
                : 'bg-[#B45309]/95 border-amber-300/60 text-white'
            }`}
          >
            <div className="font-display font-bold text-xs md:text-sm uppercase tracking-widest">
              {hud.penaltyNotice.title}
            </div>
            <div className="text-[11px] text-white/95 mt-0.5">
              {hud.penaltyNotice.detail}
            </div>
          </div>
        )}

        {hud.wrongWay && hud.phase === 'racing' && (
          <div className="px-4 py-1.5 bg-amber-600/95 border border-amber-300/60 text-white font-display font-bold text-xs md:text-sm tracking-wider uppercase rounded-md shadow-lg">
            Wrong Way — Turn Around
          </div>
        )}

        {hud.phase === 'racing' && hud.pitPhase === 'in_lane' && (
          <div
            data-testid="hud-pit-limiter"
            className="px-4 py-1.5 bg-amber-500/95 text-slate-950 font-display font-bold text-xs md:text-sm tracking-widest uppercase rounded-md shadow-lg"
          >
            Pit Lane · 80 KM/H Limiter · Pull Into Green Pit Box
          </div>
        )}
      </div>
      </div>

      {/* Center Alerts: Starting Lights Gantry OR Lights Out OR Pit Servicing (Non-flow overlay) */}
      <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center px-4 z-15">
        {hud.phase === 'countdown' && (
          <div className="bg-[#0B0E15]/95 border border-white/15 rounded-lg px-5 py-3.5 sm:px-6 sm:py-4 shadow-2xl">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {[1, 2, 3, 4, 5].map((lightNum) => {
                const lit = hud.countdownLights >= lightNum;
                return (
                  <div
                    key={lightNum}
                    className="flex flex-col gap-1.5 bg-[#161B26] p-1.5 sm:p-2 rounded-sm border border-white/10"
                  >
                    <span
                      className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border ${
                        lit
                          ? 'bg-red-500 border-red-300 shadow-[0_0_16px_rgba(239,68,68,0.9)]'
                          : 'bg-[#2A0E10] border-white/10'
                      }`}
                    />
                    <span
                      className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border ${
                        lit
                          ? 'bg-red-500 border-red-300 shadow-[0_0_16px_rgba(239,68,68,0.9)]'
                          : 'bg-[#2A0E10] border-white/10'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="text-center text-[11px] sm:text-xs uppercase tracking-widest text-slate-300 mt-2 font-display">
              {touchControlsEnabled
                ? 'Hold GAS to Rev · Drag Sky/Track to Look Around'
                : 'Hold W / Up to Rev · Wait for Lights Out'}
            </div>
          </div>
        )}

        {hud.lightsOutFlash && hud.phase === 'racing' && (
          <div className="px-5 py-1.5 sm:px-6 sm:py-2 bg-[#E10600] text-white font-display font-bold text-base sm:text-xl tracking-widest uppercase rounded-md shadow-xl">
            Lights Out — Away We Go!
          </div>
        )}

        {hud.phase === 'racing' && hud.pitPhase === 'servicing' && (
          <div
            data-testid="hud-pit-servicing"
            className={`mt-2 bg-[#0B0E15]/95 rounded-md px-5 py-2.5 sm:px-6 sm:py-3 shadow-2xl min-w-[280px] sm:min-w-[310px] text-center border ${
              hud.pitServiceProgress >= 0.84
                ? 'border-emerald-400 shadow-emerald-500/20'
                : 'border-amber-400/70'
            }`}
          >
            <div
              className={`font-display font-bold text-sm sm:text-base uppercase tracking-widest ${
                hud.pitServiceProgress >= 0.84 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {hud.pitServiceProgress < 0.18
                ? 'Car On Jacks · Guns Engaged'
                : hud.pitServiceProgress < 0.5
                  ? 'Removing Worn Tyres'
                  : hud.pitServiceProgress < 0.84
                    ? `Fitting Fresh ${hud.pitNextCompound.toUpperCase()} Tyres`
                    : 'Green Light — Release Clutch!'}
            </div>
            <div className="text-xs text-slate-200 mt-0.5 font-mono-tabular">
              Pit Box Stop · {(hud.pitServiceProgress * 2.3).toFixed(2)}s / 2.30s
            </div>
            <div className="mt-2 h-2 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.pitServiceProgress >= 0.84 ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{ width: `${Math.round(hud.pitServiceProgress * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Section: Dedicated Mobile Game Bar + Controls OR Full Desktop Broadcast Telemetry */}
      {touchControlsEnabled ? (
        <div className="relative flex flex-col gap-1 pb-[env(safe-area-inset-bottom,0px)] mt-auto">
          {/* Compact Mobile Telemetry Strip: stacked above controls in portrait, tucked center-bottom in landscape */}
          <div className="flex flex-col items-center gap-1 sm:pointer-events-none sm:absolute sm:bottom-1 sm:left-1/2 sm:-translate-x-1/2 sm:z-10">
            {(hud.pitRequested || hud.wrongTyreAlert !== 'none') && hud.phase === 'racing' && (
              <div className="pointer-events-auto flex items-center gap-1 bg-[#0B0E15]/90 border border-white/15 rounded-md px-2 py-0.5 shadow-lg">
                {(['soft', 'medium', 'hard', 'inter', 'wet'] as TyreCompound[]).map((comp) => (
                  <button
                    key={comp}
                    type="button"
                    tabIndex={-1}
                    onClick={() => onSelectPitCompound(comp)}
                    className={`px-2 py-0.5 rounded-xs text-[10px] font-display font-bold uppercase cursor-pointer ${
                      hud.pitNextCompound === comp
                        ? 'bg-[#E10600] text-white'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {comp[0].toUpperCase()}
                  </button>
                ))}
              </div>
            )}

            <div
              data-testid="mobile-telemetry-bar"
              className="pointer-events-auto w-full max-w-sm sm:w-auto sm:min-w-[270px] bg-[#0B0E15]/86 border border-white/12 rounded-md px-2.5 py-1 flex items-center justify-between gap-3 text-[11px] shadow-lg"
            >
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded-xs bg-[#151A26] border border-white/10 font-display font-bold text-amber-400 font-mono-tabular">
                  G{gearLabel}
                </span>
                <span data-testid="hud-speed" className="font-display font-bold text-sm text-white font-mono-tabular">
                  {hud.speedKmh} <span className="text-[9px] font-sans text-slate-400">KM/H</span>
                </span>
                <span data-testid="hud-gear" className="sr-only">
                  {gearLabel}
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono-tabular">
                <span
                  data-testid="hud-weather-badge"
                  className={`px-1 py-0.5 rounded-xs font-display font-bold text-[9px] uppercase ${
                    hud.weatherCondition === 'dry'
                      ? 'bg-white/5 text-slate-300'
                      : 'bg-sky-900/90 text-sky-200'
                  }`}
                >
                  {hud.weatherCondition === 'dry' ? 'DRY' : hud.weatherCondition.toUpperCase()}
                </span>
                <span
                  data-testid="hud-track-limits"
                  className={`text-[10px] font-bold ${
                    hud.trackLimitWarnings >= 3
                      ? 'text-rose-400'
                      : hud.trackLimitWarnings > 0
                        ? 'text-amber-400'
                        : 'text-slate-400'
                  }`}
                  title="Track Limits"
                >
                  TL {Math.min(3, hud.trackLimitWarnings)}/3
                </span>
                <span
                  className={`font-display font-bold uppercase text-[10px] ${
                    hud.wrongTyreAlert !== 'none' ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {hud.tyreCompound.slice(0, 3)} {100 - hud.tyreWearPct}%
                </span>
                <span
                  data-testid="hud-damage-pct"
                  className={`text-[10px] font-bold ${
                    hud.damagePct >= 60
                      ? 'text-rose-400'
                      : hud.damagePct >= 15
                        ? 'text-amber-400'
                        : 'text-slate-300'
                  }`}
                >
                  DMG {hud.damagePct}%
                </span>
                {hud.phase === 'racing' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-box-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTogglePit();
                    }}
                    className={`px-2 py-0.5 rounded-xs font-display font-bold text-[10px] uppercase tracking-wider cursor-pointer ${
                      hud.pitRequested || hud.pitPhase !== 'none'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/10 text-white'
                    }`}
                  >
                    {hud.pitRequested ? 'BOX ON' : 'BOX'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {(hud.phase === 'racing' || hud.phase === 'countdown') && (
            <TouchDrivingControls
              onTouchInputChange={onTouchInputChange}
              onToggleDrs={onToggleDrs}
              drsAvailable={hud.drsAvailable}
              drsActive={hud.drsActive}
              ersPct={hud.ersPct}
              ersActive={hud.ersActive}
            />
          )}
        </div>
      ) : (
      <div className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-2 sm:gap-3">
        {/* Bottom-Left: Tyres, Damage & Box Strategy */}
        <div className="flex flex-col gap-1.5 min-w-0 flex-1 max-w-[195px] sm:max-w-none sm:flex-initial">
          {hud.phase === 'racing' && (
            <div className="pointer-events-auto bg-[#0B0E15]/88 border border-white/12 rounded-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-lg sm:min-w-[280px]">
              <div className="flex flex-wrap items-center justify-between gap-1 sm:gap-3 pb-1.5 sm:pb-2 border-b border-white/10">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full border border-white/30 ${
                      hud.tyreCompound === 'soft'
                        ? 'bg-red-500'
                        : hud.tyreCompound === 'medium'
                          ? 'bg-amber-400'
                          : hud.tyreCompound === 'inter'
                            ? 'bg-emerald-500'
                            : hud.tyreCompound === 'wet'
                              ? 'bg-sky-400'
                              : 'bg-slate-100'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-display font-bold text-[11px] sm:text-xs uppercase tracking-wider text-white">
                    {hud.tyreCompound} · {100 - hud.tyreWearPct}%
                  </span>
                </div>
                <span className={`font-mono-tabular text-[10px] sm:text-[11px] ${hud.wrongTyreAlert !== 'none' ? 'text-rose-400 font-bold' : 'text-emerald-400'}`}>
                  {hud.tyreGripPct}% · {hud.tyreTempC}°C
                </span>
              </div>

              {hud.wrongTyreAlert !== 'none' && (
                <div
                  data-testid="hud-wrong-tyre-alert"
                  className="mt-2 px-2 py-1 rounded-xs bg-rose-600/25 border border-rose-500/70 text-rose-300 text-[10px] font-display font-bold uppercase tracking-wider flex items-center justify-between gap-2"
                >
                  <span>
                    {hud.wrongTyreAlert === 'slicks_wet'
                      ? 'Wrong Tyre · Aquaplaning'
                      : 'Wrong Tyre · Overheating'}
                  </span>
                  <span className="text-amber-300">
                    {hud.wrongTyreAlert === 'slicks_wet' ? 'Fit I / W' : 'Fit S / M / H'}
                  </span>
                </div>
              )}

              {/* Chassis & Front Wing Damage Indicator */}
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400 uppercase tracking-wider font-semibold">
                  Chassis Damage
                </span>
                <div className="flex items-center gap-2">
                  {hud.frontWingDamaged && (
                    <span
                      data-testid="hud-wing-dmg"
                      className="px-1.5 py-0.5 rounded-xs bg-rose-600/90 text-white font-bold text-[10px] uppercase"
                    >
                      Wing Dmg
                    </span>
                  )}
                  <span
                    data-testid="hud-damage-pct"
                    className={`font-mono-tabular font-bold ${
                      hud.damagePct >= 60
                        ? 'text-rose-400'
                        : hud.damagePct >= 15
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {hud.damagePct}%
                  </span>
                </div>
              </div>
              <div className="mt-1 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    hud.damagePct >= 60
                      ? 'bg-rose-500'
                      : hud.damagePct >= 15
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, hud.damagePct)}%` }}
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-box-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePit();
                  }}
                  className={`px-2.5 py-1 rounded-xs font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    hud.pitRequested || hud.pitPhase === 'in_lane' || hud.pitPhase === 'servicing'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200'
                  }`}
                >
                  {hud.pitPhase === 'in_lane'
                    ? 'Pitting'
                    : hud.pitRequested
                      ? `BOX ON [${keyBox}]`
                      : `Box [${keyBox}]`}
                </button>

                <div className="flex items-center gap-1" role="group" aria-label="Next Pit Tyre Compound">
                  {(['soft', 'medium', 'hard', 'inter', 'wet'] as const).map((comp) => {
                    const active = hud.pitNextCompound === comp;
                    const label =
                      comp === 'soft'
                        ? 'S'
                        : comp === 'medium'
                          ? 'M'
                          : comp === 'hard'
                            ? 'H'
                            : comp === 'inter'
                              ? 'I'
                              : 'W';
                    const ringColor =
                      comp === 'soft'
                        ? 'border-red-500 text-red-400'
                        : comp === 'medium'
                          ? 'border-amber-400 text-amber-300'
                          : comp === 'inter'
                            ? 'border-emerald-400 text-emerald-300'
                            : comp === 'wet'
                              ? 'border-sky-400 text-sky-300'
                              : 'border-slate-200 text-slate-100';
                    return (
                      <button
                        key={comp}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectPitCompound(comp);
                        }}
                        className={`w-6 h-6 rounded-xs text-[11px] font-display font-bold border transition-colors cursor-pointer ${
                          active
                            ? `${ringColor} bg-white/15`
                            : 'border-white/15 text-slate-400 hover:text-white'
                        }`}
                        title={`Fit ${comp.toUpperCase()} next pit stop`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="hidden sm:block text-xs text-slate-300 hud-stroke font-medium">
            {hud.offTrack ? (
              <span className="text-amber-400 font-semibold uppercase tracking-wider">
                Off Track · Grip Reduced
              </span>
            ) : (
              <span className="text-slate-300/80">
                {keyCam} Cam · {keyDrs} DRS · {keyErs} ERS · {keyBox} Box · {keyMfd} MFD
              </span>
            )}
          </div>
        </div>

        {/* Bottom-Center: PC Telemetry & Proximity Radar MFD */}
        {hud.phase === 'racing' && (
          <div
            data-testid="hud-mfd-panel"
            className="hidden lg:flex flex-col pointer-events-auto bg-[#0B0E15]/90 border border-white/12 rounded-md px-3 py-2.5 shadow-lg w-[268px]"
          >
            <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-white/10">
              <div className="flex items-center gap-1" role="tablist" aria-label="MFD Pages">
                {(
                  [
                    { id: 'radar', label: 'Radar', icon: Radar },
                    { id: 'telemetry', label: 'Fuel', icon: Fuel },
                    { id: 'setup', label: 'Setup', icon: Sliders },
                  ] as Array<{ id: MfdPage; label: string; icon: React.ComponentType<{ className?: string }> }>
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = hud.mfdPage === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectMfdPage(tab.id);
                      }}
                      className={`flex items-center gap-1 px-2 py-1 rounded-xs text-[10px] font-display font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E10600] text-white'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleMfd();
                }}
                className="text-[10px] font-mono-tabular text-slate-400 hover:text-white px-1.5 py-0.5 rounded-xs border border-white/10 cursor-pointer whitespace-nowrap"
                title={`Cycle MFD (${keyMfd})`}
              >
                {keyMfd}
              </button>
            </div>

            {hud.mfdPage === 'radar' && (
              <div className="pt-2 flex items-center gap-3" data-testid="hud-proximity-radar">
                {showProximityRadar ? (
                  <>
                    <svg
                      width="104"
                      height="104"
                      viewBox="-52 -52 104 104"
                      className="shrink-0 bg-[#07090E] rounded-full border border-white/15"
                      aria-label="45m Proximity Radar"
                    >
                      <circle cx="0" cy="0" r="16" fill="none" stroke="#1E293B" strokeWidth="1" />
                      <circle cx="0" cy="0" r="32" fill="none" stroke="#1E293B" strokeWidth="1" />
                      <circle cx="0" cy="0" r="48" fill="none" stroke="#334155" strokeWidth="1" />
                      <line x1="0" y1="-48" x2="0" y2="48" stroke="#1E293B" strokeWidth="1" />
                      <line x1="-48" y1="0" x2="48" y2="0" stroke="#1E293B" strokeWidth="1" />

                      {/* Player Car Chevron Centered */}
                      <polygon points="0,-7 4,6 0,3.5 -4,6" fill="#FFFFFF" />

                      {/* Nearby Cars (max 45m radius -> 46 SVG units) */}
                      {hud.radarTargets.map((t) => {
                        const sx = Math.max(-44, Math.min(44, (t.dxRight / 45) * 46));
                        const sy = Math.max(-44, Math.min(44, (-t.dzForward / 45) * 46));
                        const alertColor =
                          t.distM < 8 ? '#EF4444' : t.distM < 18 ? '#F59E0B' : t.teamColor;
                        return (
                          <g key={t.id} transform={`translate(${sx.toFixed(1)},${sy.toFixed(1)})`}>
                            {t.distM < 12 && (
                              <circle
                                cx="0"
                                cy="0"
                                r="6.5"
                                fill="none"
                                stroke={t.distM < 8 ? '#EF4444' : '#F59E0B'}
                                strokeWidth="1.2"
                              />
                            )}
                            <circle cx="0" cy="0" r="3.4" fill={alertColor} stroke="#0B0E15" strokeWidth="0.8" />
                          </g>
                        );
                      })}
                    </svg>
                    <div className="flex-1 min-w-0 text-[11px] space-y-1">
                      <div className="flex items-center justify-between text-slate-400 uppercase text-[9px] tracking-wider">
                        <span>Proximity 45m</span>
                        {closeDangerTarget && (
                          <span className="text-rose-400 font-bold">CLOSE</span>
                        )}
                      </div>
                      {hud.radarTargets.length === 0 ? (
                        <div className="text-slate-400 text-[11px]">Clear Track Ahead</div>
                      ) : (
                        hud.radarTargets.slice(0, 3).map((t) => (
                          <div key={t.id} className="flex items-center justify-between font-mono-tabular">
                            <span className="font-semibold text-white">{t.code}</span>
                            <span
                              className={
                                t.distM < 8
                                  ? 'text-rose-400 font-bold'
                                  : t.distM < 18
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                              }
                            >
                              {t.distM.toFixed(1)}m
                            </span>
                          </div>
                        ))
                      )}
                      <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[10px]">
                        <span className="text-slate-400">FFB Torque</span>
                        <span className="font-mono-tabular text-sky-300">
                          {Math.round(Math.abs(hud.ffbTorque) * 100)}%
                        </span>
                      </div>
                      {hud.gamepadConnected && (
                        <div className="flex items-center gap-1 text-[9px] text-emerald-400 truncate">
                          <Gamepad2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{hud.gamepadName}</span>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-4 w-full text-center text-xs text-slate-400">
                    Proximity Radar hidden in Settings
                  </div>
                )}
              </div>
            )}

            {hud.mfdPage === 'telemetry' && (
              <div className="pt-2 space-y-1.5 text-xs" data-testid="hud-mfd-telemetry">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Fuel Remaining</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      hud.fuelLapsRemaining < 1.3 ? 'text-amber-400' : 'text-white'
                    }`}
                  >
                    {hud.fuelKg.toFixed(1)} kg ({hud.fuelLapsRemaining.toFixed(1)}L)
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-[width] duration-150"
                    style={{
                      width: `${Math.min(100, Math.round((hud.fuelKg / Math.max(1, hud.fuelCapacityKg)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Burn/Lap</span>
                    <span className="font-mono-tabular text-slate-200">{hud.fuelBurnPerLapKg.toFixed(2)}kg</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Pit Stops</span>
                    <span className="font-mono-tabular text-slate-200">{hud.pitStopsCompleted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tyre Life</span>
                    <span className="font-mono-tabular text-emerald-300">{100 - hud.tyreWearPct}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">FFB Load</span>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round(Math.abs(hud.ffbTorque) * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            )}

            {hud.mfdPage === 'setup' && (
              <div className="pt-2 space-y-1 text-[11px]" data-testid="hud-mfd-setup">
                <div className="text-[10px] uppercase tracking-wider text-amber-400 font-display font-bold truncate">
                  {hud.trackName} Spec
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Front Wing</span>
                    <span className="font-mono-tabular text-white">{hud.activeSetup.frontWing}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Rear Wing</span>
                    <span className="font-mono-tabular text-white">{hud.activeSetup.rearWing}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ride Height</span>
                    <span className="font-mono-tabular text-white">{hud.activeSetup.rideHeightMm}mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Stiffness</span>
                    <span className="font-mono-tabular text-white">{hud.activeSetup.suspensionStiffness}/10</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">F Tyre PSI</span>
                    <span className="font-mono-tabular text-slate-200">{hud.activeSetup.frontTyrePsi.toFixed(1)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">R Tyre PSI</span>
                    <span className="font-mono-tabular text-slate-200">{hud.activeSetup.rearTyrePsi.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom-Right: RPM Bar, Gear, KM/H, DRS, ERS, Slipstream & Temps */}
        <div className="bg-[#0B0E15]/90 border border-white/12 rounded-md px-2.5 py-2 sm:px-4 sm:py-3 min-w-[148px] sm:min-w-[275px] shadow-lg shrink-0">
          {/* 12-LED Shift Light Bar */}
          <div className="grid grid-cols-12 gap-0.5 sm:gap-1 mb-1.5 sm:mb-2.5" aria-hidden="true">
            {Array.from({ length: 12 }).map((_, i) => {
              const on = i < activeLeds;
              const colorClass =
                i < 4
                  ? on
                    ? 'bg-emerald-400'
                    : 'bg-emerald-950/60'
                  : i < 8
                    ? on
                      ? 'bg-red-500'
                      : 'bg-red-950/60'
                    : on
                      ? 'bg-sky-400'
                      : 'bg-sky-950/60';
              return <div key={i} className={`h-2 rounded-xs ${colorClass}`} />;
            })}
          </div>

          <div className="flex items-end justify-between gap-4">
            {/* Gear Badge */}
            <div className="flex flex-col items-center justify-center bg-[#151A26] border border-white/10 rounded-sm w-12 h-14">
              <span className="text-[9px] uppercase tracking-wider text-slate-400">
                Gear
              </span>
              <span
                data-testid="hud-gear"
                className="font-display font-bold text-2xl text-amber-400 leading-none font-mono-tabular"
              >
                {gearLabel}
              </span>
            </div>

            {/* Speedometer */}
            <div className="text-right">
              <div
                className="font-display font-bold text-4xl text-white leading-none font-mono-tabular"
                data-testid="hud-speed"
              >
                {hud.speedKmh}
              </div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400 mt-1">
                KM/H · {hud.rpm.toLocaleString()} RPM
              </div>
            </div>
          </div>

          {/* Throttle / Brake Mini Bars + DRS & Tyre */}
          <div className="mt-2 pt-1.5 sm:pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5 sm:gap-3 text-[10px] sm:text-[11px]">
            <div className="hidden sm:flex items-center gap-1.5 flex-1">
              <div className="h-1.5 flex-1 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.brake * 100)}%` }}
                />
              </div>
              <div className="h-1.5 flex-1 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.throttle * 100)}%` }}
                />
              </div>
            </div>

            <span
              className={`font-display font-bold uppercase tracking-wider ${
                hud.drsActive
                  ? 'text-emerald-400'
                  : hud.drsAvailable
                    ? 'text-amber-400'
                    : 'text-slate-500'
              }`}
            >
              {hud.drsActive ? 'DRS ON' : hud.drsAvailable ? 'DRS RDY' : 'DRS'}
            </span>

            <span
              className={`font-mono-tabular font-semibold ${
                hud.ersActive ? 'text-sky-400' : 'text-slate-300'
              }`}
            >
              ERS {hud.ersPct}%
            </span>

            <span className="hidden sm:inline font-mono-tabular text-slate-300" title="Tyre Temperature">
              {hud.tyreTempC}°C
            </span>

            <span
              data-testid="hud-engine-temp"
              title="Engine Temperature"
              className={`font-mono-tabular ${
                hud.engineTempC >= 115
                  ? 'text-rose-400 font-bold'
                  : hud.engineTempC >= 106
                    ? 'text-amber-400 font-semibold'
                    : 'text-slate-300'
              }`}
            >
              ENG {hud.engineTempC}°C
            </span>
          </div>

          {hud.inSlipstream && (
            <div className="mt-1.5 text-[10px] font-display font-bold uppercase tracking-widest text-sky-400 text-right">
              Aero Slipstream Active
            </div>
          )}
        </div>
      </div>
      </div>
      )}
    </div>
  );
};
