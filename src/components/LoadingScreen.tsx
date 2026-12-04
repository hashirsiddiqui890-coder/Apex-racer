import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Flag, Gauge, Layers, Wind } from 'lucide-react';
import { resolvePlayerSelection } from '../data/roster2026';
import { getCircuitById } from '../game/track';
import type {
  ChampionshipState,
  RaceSessionMode,
  RaceSettings,
  TrackId,
  TyreCompound,
} from '../game/types';
import { ApexBrandLogo } from './ApexBrandLogo';

interface LoadingScreenProps {
  mode: 'boot' | 'race';
  settings: RaceSettings;
  trackId: TrackId;
  sessionMode?: RaceSessionMode;
  championship?: ChampionshipState | null;
  onComplete: () => void;
}

const COMPOUND_STYLES: Record<TyreCompound, { label: string; ring: string; badge: string }> = {
  soft: { label: 'C5 Soft', ring: '#E10600', badge: 'text-red-300 border-red-500/40 bg-red-500/10' },
  medium: { label: 'C3 Medium', ring: '#FACC15', badge: 'text-amber-300 border-amber-400/40 bg-amber-400/10' },
  hard: { label: 'C1 Hard', ring: '#F8FAFC', badge: 'text-slate-200 border-white/30 bg-white/10' },
  inter: { label: 'Intermediate', ring: '#22C55E', badge: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' },
  wet: { label: 'Full Wet', ring: '#38BDF8', badge: 'text-sky-300 border-sky-400/40 bg-sky-400/10' },
};

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  mode,
  settings,
  trackId,
  sessionMode = 'quick_race',
  championship,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const durationMs = useMemo(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return mode === 'boot' ? 350 : 280;
    return mode === 'boot' ? 1600 : 1450;
  }, [mode]);

  useEffect(() => {
    completedRef.current = false;
    setProgress(0);
    let lastNow = performance.now();
    let elapsed = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(60, now - lastNow));
      lastNow = now;
      elapsed += dt;
      const ratio = Math.min(1, elapsed / durationMs);
      // Smooth ease-out cubic progress curve
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, mode, trackId, sessionMode]);

  const handleSkip = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  };

  const circuit = useMemo(() => getCircuitById(trackId), [trackId]);
  const { team, driver } = useMemo(() => resolvePlayerSelection(settings), [settings]);

  const trackBlueprint = useMemo(() => {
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
    const pad = 22;
    const width = maxX - minX + pad * 2;
    const height = maxZ - minZ + pad * 2;
    const scale = 152 / Math.max(width, height);
    const ox = (180 - (maxX - minX) * scale) / 2 - minX * scale;
    const oz = (160 - (maxZ - minZ) * scale) / 2 - minZ * scale;

    const pts = circuit.samples
      .filter((_, idx) => idx % 3 === 0)
      .map((s) => `${(s.x * scale + ox).toFixed(1)},${(s.z * scale + oz).toFixed(1)}`);

    const start = circuit.samples[0];
    return {
      pathD: `M ${pts.join(' L ')} Z`,
      startX: start.x * scale + ox,
      startZ: start.z * scale + oz,
    };
  }, [circuit]);

  const bootStageLabel =
    progress < 35
      ? 'Loading 3D Circuit Geometry'
      : progress < 75
        ? 'Calibrating Aero & Tyre Physics'
        : 'Staging 2026 Starting Grid';

  const raceStageLabel =
    progress < 40
      ? `Loading ${circuit.shortName} Circuit`
      : progress < 80
        ? 'Warming Tyres & Pit Wall Telemetry'
        : sessionMode === 'free_practice' || sessionMode === 'qualifying'
          ? 'Staging Flying Lap Grid'
          : 'Preparing Starting Lights';

  const compoundStyle = COMPOUND_STYLES[settings.tyreCompound];

  const sessionTitle =
    sessionMode === 'free_practice'
      ? 'Free Practice · FP1'
      : sessionMode === 'qualifying'
        ? 'Qualifying · Q1 Shootout'
        : sessionMode === 'time_trial'
          ? 'Time Trial Hotlap'
          : sessionMode === 'championship' && championship?.active
            ? `Championship · Round ${championship.completedRounds + 1}/${championship.config.calendar.length}`
            : 'Grand Prix Quick Race';

  return (
    <div
      data-testid="loading-screen"
      data-loading-mode={mode}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#090B10] text-slate-100 overflow-y-auto overscroll-contain touch-pan-y"
    >
      {/* Broadcast carbon atmosphere + crisp diagonal F1 telemetry lines */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 22% 24%, rgba(225,6,0,0.16) 0%, rgba(9,11,16,0.92) 48%, rgba(7,9,14,1) 100%)',
        }}
      />
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.06] pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <pattern id="f1DiagGrid" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
            <line x1="0" y1="0" x2="0" y2="48" stroke="#F8FAFC" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#f1DiagGrid)" />
      </svg>

      {mode === 'boot' ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6">
          <div className="w-full max-w-lg flex flex-col items-center text-center">
            <ApexBrandLogo variant="loading" className="w-full max-w-[440px] h-auto mb-8" />

            {/* Telemetry Sweep Bar */}
            <div className="w-full max-w-md space-y-2.5">
              <div className="flex items-center justify-between text-xs uppercase tracking-widest text-slate-300 font-display font-semibold">
                <span>{bootStageLabel}</span>
                <span className="font-mono-tabular text-white">{progress}%</span>
              </div>
              <div
                className="w-full h-2 bg-[#141925] rounded-full overflow-hidden border border-white/10"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-label="Loading Apex Formula GP"
              >
                <div
                  className="h-full w-full bg-gradient-to-r from-[#C80500] via-[#E10600] to-[#FACC15] origin-left transition-transform duration-75"
                  style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>100% Offline 3D Simulation</span>
                <span>2026 Constructors & Circuits</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 flex flex-col justify-between max-w-4xl w-full mx-auto px-3.5 py-3 sm:px-6 sm:py-8 md:py-12">
          {/* Top Broadcast Header */}
          <header className="flex items-center justify-between gap-2.5 border-b border-white/10 pb-2.5 sm:pb-4 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <ApexBrandLogo variant="badge" className="w-8 h-8 sm:w-11 sm:h-11 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-[0.18em] text-[#E10600]">
                  {sessionTitle}
                </div>
                <h1 className="font-display font-bold text-base sm:text-2xl md:text-3xl text-white uppercase tracking-wide leading-tight break-words">
                  {circuit.name}
                </h1>
              </div>
            </div>
            <div className="text-right hidden sm:block shrink-0">
              <div className="text-xs uppercase tracking-widest text-slate-400 font-display font-semibold">
                {circuit.country}
              </div>
              <div className="text-sm font-mono-tabular text-white font-semibold">
                {(circuit.totalLength / 1000).toFixed(2)} km
              </div>
            </div>
          </header>

          {/* Center Circuit Briefing Card */}
          <main className="my-2 sm:my-auto py-1 sm:py-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-6 bg-[#10141E]/95 border border-white/15 rounded-lg p-3 sm:p-6 md:p-7">
              {/* Circuit Blueprint */}
              <div className="flex flex-col justify-between bg-[#0B0E15] border border-white/10 rounded-md p-3 sm:p-5">
                <div className="flex items-center justify-between text-[11px] sm:text-xs uppercase tracking-widest text-slate-400 font-display font-semibold mb-1 sm:mb-2">
                  <span>Circuit Blueprint</span>
                  <span className="text-slate-200">{circuit.recommendedDownforce} Aero</span>
                </div>
                <div className="flex items-center justify-center py-0.5 sm:py-2">
                  <svg viewBox="0 0 180 160" className="w-28 h-24 sm:w-52 sm:h-44" role="img" aria-label={`${circuit.name} layout`}>
                    <path
                      d={trackBlueprint.pathD}
                      fill="none"
                      stroke="#1E293B"
                      strokeWidth="9"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    <path
                      d={trackBlueprint.pathD}
                      fill="none"
                      stroke="#E10600"
                      strokeWidth="3.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={trackBlueprint.startX}
                      cy={trackBlueprint.startZ}
                      r="5"
                      fill="#FACC15"
                      stroke="#090B10"
                      strokeWidth="1.5"
                    />
                  </svg>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 sm:pt-3 border-t border-white/10 text-xs">
                  <div>
                    <div className="text-slate-400 text-[11px] sm:text-xs">Length</div>
                    <div className="font-mono-tabular font-semibold text-white">
                      {(circuit.totalLength / 1000).toFixed(2)} km
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px] sm:text-xs">DRS Zones</div>
                    <div className="font-mono-tabular font-semibold text-white">
                      {circuit.drsZones.length} Active
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px] sm:text-xs">Distance</div>
                    <div className="font-mono-tabular font-semibold text-white">
                      {sessionMode === 'free_practice'
                        ? '5:00 Practice'
                        : sessionMode === 'qualifying'
                          ? '3 Flying Laps'
                          : sessionMode === 'time_trial'
                            ? 'Hotlap'
                            : `${settings.totalLaps} Laps`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Entry & Strategy Summary */}
              <div className="flex flex-col justify-between gap-2.5 sm:gap-4">
                <div>
                  <div className="text-[11px] sm:text-xs uppercase tracking-widest text-slate-400 font-display font-semibold mb-1.5 sm:mb-3">
                    Driver & Strategy Briefing
                  </div>
                  <div className="flex items-center gap-3 bg-[#0B0E15] border border-white/10 rounded-md p-2.5 sm:p-4">
                    <span
                      className="w-1.5 sm:w-2 h-10 sm:h-12 rounded-xs shrink-0"
                      style={{ backgroundColor: team.primaryColor }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-xl text-white tracking-wide truncate">
                        #{driver.number} {driver.name}
                      </div>
                      <div className="text-xs sm:text-sm text-slate-300 truncate">{team.name}</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:gap-3 text-xs">
                  <div className="bg-[#0B0E15] border border-white/10 rounded-md p-2.5 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-400 mb-0.5 sm:mb-1 text-[11px] sm:text-xs">
                      <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                      <span>Handling</span>
                    </div>
                    <div className="font-display font-bold text-xs sm:text-sm text-white uppercase">
                      {settings.drivingMode} · {settings.difficulty}
                    </div>
                  </div>

                  <div className="bg-[#0B0E15] border border-white/10 rounded-md p-2.5 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-400 mb-0.5 sm:mb-1 text-[11px] sm:text-xs">
                      <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      <span>Weather</span>
                    </div>
                    <div className="font-display font-bold text-xs sm:text-sm text-white uppercase">
                      {settings.weatherMode}
                    </div>
                  </div>

                  <div className="bg-[#0B0E15] border border-white/10 rounded-md p-2.5 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-400 mb-0.5 sm:mb-1 text-[11px] sm:text-xs">
                      <Gauge className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>Compound</span>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 font-display font-bold text-xs sm:text-sm text-white">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: compoundStyle.ring }}
                        aria-hidden="true"
                      />
                      <span>{compoundStyle.label}</span>
                    </div>
                  </div>

                  <div className="bg-[#0B0E15] border border-white/10 rounded-md p-2.5 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-400 mb-0.5 sm:mb-1 text-[11px] sm:text-xs">
                      <Flag className="w-3.5 h-3.5 text-[#E10600] shrink-0" aria-hidden="true" />
                      <span>Gearbox</span>
                    </div>
                    <div className="font-display font-bold text-xs sm:text-sm text-white uppercase">
                      {settings.gearboxMode}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>

          {/* Bottom Loading Progress & Skip */}
          <footer className="space-y-2 shrink-0 pt-1.5 sm:pt-2">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-slate-300 font-display font-semibold">
                <span>{raceStageLabel}</span>
                <span className="font-mono-tabular text-white">{progress}%</span>
              </div>
              <button
                type="button"
                data-testid="skip-loading-btn"
                onClick={handleSkip}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#161C29] hover:bg-[#1E2638] border border-white/15 text-xs font-display font-semibold uppercase tracking-wider text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <FastForward className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                Skip Briefing
              </button>
            </div>
            <div
              className="w-full h-2 bg-[#141925] rounded-full overflow-hidden border border-white/10"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Preparing race session"
            >
              <div
                className="h-full w-full bg-gradient-to-r from-[#C80500] via-[#E10600] to-[#FACC15] origin-left transition-transform duration-75"
                style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }}
              />
            </div>
          </footer>
        </div>
      )}
    </div>
  );
};
