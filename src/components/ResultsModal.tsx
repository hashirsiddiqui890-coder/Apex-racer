import React, { useState } from 'react';
import {
  Award,
  Camera,
  Download,
  Eye,
  Film,
  Flag,
  Home,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';
import { formatLapTimeMs } from '../game/raceState';
import { getCircuitById } from '../game/track';
import type { ChampionshipState, HudSnapshot, PodiumPhotoCamera } from '../game/types';

interface ResultsModalProps {
  hud: HudSnapshot;
  championship?: ChampionshipState | null;
  onPlayAgain: () => void;
  onExitToTitle: () => void;
  onReplayPodium: () => void;
  onSelectPhotoCamera: (preset: PodiumPhotoCamera) => void;
  onCapturePhoto: () => void;
  onSaveHighlight: () => void;
  onDownloadTelemetry: () => void;
  onNextChampionshipRound?: () => void;
  onStartQualifying?: () => void;
  onStartRaceFromGrid?: (gridSlot: number) => void;
}

const PHOTO_CAMERAS: Array<{ id: PodiumPhotoCamera; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'wide', label: 'Wide' },
  { id: 'p1_closeup', label: 'P1 Close-Up' },
  { id: 'drone', label: 'Drone' },
  { id: 'parc_ferme', label: 'Parc Fermé' },
];

const DriverHelmetSvg: React.FC<{ primary: string; accent: string; rank: number }> = ({
  primary,
  accent,
  rank,
}) => (
  <svg
    viewBox="0 0 64 54"
    className="w-11 h-9 mx-auto drop-shadow"
    aria-hidden="true"
  >
    <path
      d="M12 34 C10 17, 22 7, 36 8 C49 9, 55 19, 54 32 L54 39 C54 43, 49 46, 43 46 L17 46 C13 46, 11 41, 12 34 Z"
      fill={primary}
      stroke="#E2E8F0"
      strokeWidth="1.6"
    />
    <path
      d="M15 26 C24 22, 40 21, 52 24 L52 31 C40 34, 24 33, 15 30 Z"
      fill="#090D16"
      stroke={accent}
      strokeWidth="1.5"
    />
    <path d="M20 13 C28 10, 39 10, 47 14" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
    <circle cx="24" cy="27" r="1.8" fill="#38BDF8" opacity="0.65" />
    <rect
      x="24"
      y="37"
      width="16"
      height="7"
      rx="2"
      fill={rank === 1 ? '#FACC15' : rank === 2 ? '#CBD5E1' : '#D97706'}
    />
  </svg>
);

export const ResultsModal: React.FC<ResultsModalProps> = ({
  hud,
  championship,
  onPlayAgain,
  onExitToTitle,
  onReplayPodium,
  onSelectPhotoCamera,
  onCapturePhoto,
  onSaveHighlight,
  onDownloadTelemetry,
  onNextChampionshipRound,
  onStartQualifying,
  onStartRaceFromGrid,
}) => {
  const [inspectPodium, setInspectPodium] = useState(false);
  const [activePhotoCam, setActivePhotoCam] = useState<PodiumPhotoCamera>('auto');
  const [highlightSaved, setHighlightSaved] = useState(false);
  const [photoCaptured, setPhotoCaptured] = useState(false);

  const isPractice = hud.sessionMode === 'free_practice';
  const isQualifying = hud.sessionMode === 'qualifying';
  const isTimedSession = isPractice || isQualifying;

  const playerEntry = hud.standings.find((s) => s.isPlayer);
  const podiumFinish = !hud.retiredCrash && hud.playerPosition <= 3;
  const top3 = hud.standings.slice(0, 3);
  const nextRoundTrack =
    championship && championship.active
      ? getCircuitById(championship.config.calendar[championship.roundIndex] ?? 'silvervale_gp')
      : null;

  const cutscenePhaseLabel =
    activePhotoCam !== 'auto'
      ? `Photo Mode · ${PHOTO_CAMERAS.find((c) => c.id === activePhotoCam)?.label ?? 'Camera'}`
      : hud.podiumCutsceneSec < 4.5
        ? 'Podium Entrance & Presentation'
        : 'Trophy Hoist, Champagne & Fireworks';

  if (inspectPodium) {
    return (
      <div
        data-testid="photo-mode-bar"
        className="fixed inset-x-0 bottom-0 z-20 p-4 md:p-5 flex flex-col items-center pointer-events-none"
      >
        <div className="pointer-events-auto bg-[#0B0E15]/92 border border-white/20 rounded-lg px-4 py-3 shadow-2xl flex flex-wrap items-center gap-3 max-w-5xl w-full justify-between">
          <div className="flex flex-col gap-1">
            <div className="text-[10px] uppercase tracking-widest text-amber-400 font-display font-bold">
              {cutscenePhaseLabel}
            </div>
            <div className="flex items-center gap-3 text-xs">
              {top3.map((entry, idx) => (
                <div key={entry.id} className="flex items-center gap-1.5">
                  <span className="font-display font-bold text-amber-400">
                    {idx === 0 ? '1ST' : idx === 1 ? '2ND' : '3RD'}
                  </span>
                  <span
                    className="w-1.5 h-3.5 rounded-xs"
                    style={{ backgroundColor: entry.teamColor }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-white">{entry.code}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Photo Mode Camera Angle Selector */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Photo mode camera angle">
            {PHOTO_CAMERAS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                data-testid={`photo-cam-${cam.id}`}
                onClick={() => {
                  setActivePhotoCam(cam.id);
                  onSelectPhotoCamera(cam.id);
                }}
                className={`px-2.5 py-1.5 rounded-sm text-[11px] font-display font-bold uppercase tracking-wider border cursor-pointer whitespace-nowrap ${
                  activePhotoCam === cam.id
                    ? 'bg-amber-400 text-[#090B10] border-amber-300'
                    : 'bg-[#151A25] hover:bg-[#1E2534] text-slate-200 border-white/15'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="photo-capture-btn"
              onClick={() => {
                onCapturePhoto();
                setPhotoCaptured(true);
                window.setTimeout(() => setPhotoCaptured(false), 1800);
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-display font-bold uppercase tracking-wider rounded-md cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              {photoCaptured ? 'Saved PNG' : 'Capture PNG'}
            </button>
            <button
              type="button"
              data-testid="replay-podium-btn"
              onClick={onReplayPodium}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-white/20 text-amber-300 text-xs font-display font-bold uppercase tracking-wider rounded-md cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Replay Ceremony
            </button>
            <button
              type="button"
              data-testid="toggle-podium-view"
              onClick={() => {
                setInspectPodium(false);
                setActivePhotoCam('auto');
                onSelectPhotoCamera('auto');
              }}
              className="px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-white/20 text-white text-xs font-display font-bold uppercase tracking-wider rounded-md cursor-pointer whitespace-nowrap"
            >
              Show Classification
            </button>
            {hud.sessionMode === 'championship' && championship?.active && onNextChampionshipRound ? (
              <button
                type="button"
                onClick={onNextChampionshipRound}
                className="px-3.5 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white text-xs font-display font-bold uppercase tracking-wider rounded-md cursor-pointer whitespace-nowrap"
              >
                Next Round
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className="px-3.5 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white text-xs font-display font-bold uppercase tracking-wider rounded-md cursor-pointer whitespace-nowrap"
              >
                Race Again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Order pedestals visually: 2nd (left) | 1st (center tall) | 3rd (right)
  const pedestalSlots = [
    { entry: top3[1], rank: 2, heightCls: 'pt-3', borderCls: 'border-slate-300/40', label: '2ND', textCls: 'text-slate-200' },
    { entry: top3[0], rank: 1, heightCls: 'pt-0', borderCls: 'border-amber-400/70', label: '1ST', textCls: 'text-amber-400' },
    { entry: top3[2], rank: 3, heightCls: 'pt-4', borderCls: 'border-amber-700/50', label: '3RD', textCls: 'text-amber-500' },
  ];

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center md:justify-end p-4 md:pr-8 bg-black/25 pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="results-title"
    >
      <div className="pointer-events-auto w-full max-w-2xl max-h-[92dvh] flex flex-col bg-[#0E121B]/90 border border-white/20 rounded-lg shadow-2xl overflow-hidden">
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-400 font-display font-bold">
              {podiumFinish ? (
                <Trophy className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Flag className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {isPractice
                  ? 'Free Practice · FP1 Time Sheet'
                  : isQualifying
                    ? 'Qualifying · Official Starting Grid'
                    : hud.retiredCrash
                      ? 'Terminal Crash · Official Top-3 Podium Standings'
                      : 'Chequered Flag · Official Podium Victory Card'}
              </span>
            </div>
            <h2
              id="results-title"
              className="font-display font-bold text-2xl md:text-3xl text-white uppercase tracking-wide mt-0.5"
            >
              {isPractice
                ? hud.retiredCrash
                  ? 'Practice Ended — Crash'
                  : `Practice P${hud.playerPosition} of ${hud.totalCars}`
                : isQualifying
                  ? hud.retiredCrash
                    ? 'Qualifying Crash · Grid Set'
                    : hud.playerPosition === 1
                      ? 'Pole Position!'
                      : `Qualified P${hud.playerPosition} of ${hud.totalCars}`
                  : hud.retiredCrash
                    ? 'DNF — Heavy Crash'
                    : hud.playerPosition === 1
                      ? 'Grand Prix Victory!'
                      : `Finished P${hud.playerPosition} of ${hud.totalCars}`}
            </h2>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">
              {isTimedSession ? 'Session Best' : 'Personal Best'}
            </div>
            <div className="font-mono-tabular font-bold text-lg text-emerald-400">
              {formatLapTimeMs(hud.bestLapTimeMs)}
            </div>
          </div>
        </div>

        {/* 1-2-3 Pedestal Helmet Showcase (Race finishes only) */}
        {!isTimedSession && top3.length > 0 && (
          <div
            data-testid="podium-pedestals"
            className="grid grid-cols-3 gap-1.5 sm:gap-2.5 px-3 sm:px-6 pt-2.5 sm:pt-3 pb-2.5 sm:pb-3 bg-[#090C13]/92 border-b border-white/10 items-end"
          >
            {pedestalSlots.map(({ entry, rank, heightCls, borderCls, label, textCls }) =>
              entry ? (
                <div key={entry.id} className={heightCls}>
                  <div
                    className={`rounded-md border ${borderCls} bg-[#131826]/95 px-1.5 py-2 sm:px-2.5 sm:py-2.5 text-center shadow-lg`}
                  >
                    <DriverHelmetSvg
                      primary={entry.helmetColor ?? entry.teamColor}
                      accent={entry.helmetAccent ?? '#F8FAFC'}
                      rank={rank}
                    />
                    <div className={`font-display font-bold text-[10px] sm:text-xs mt-1 ${textCls}`}>
                      {label} PLACE
                    </div>
                    <div className="font-display font-bold text-xs sm:text-sm text-white uppercase truncate">
                      {entry.name}
                    </div>
                    <div className="flex items-center justify-center gap-1 sm:gap-1.5 mt-0.5 text-[10px] sm:text-[11px] text-slate-400">
                      <span
                        className="w-1.5 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: entry.teamColor }}
                        aria-hidden="true"
                      />
                      <span>{entry.teamShortName}</span>
                      <span className="font-mono-tabular truncate">
                        {rank === 1 ? formatLapTimeMs(entry.totalTimeMs) : `+${entry.gapSeconds.toFixed(2)}s`}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null
            )}
          </div>
        )}

        {/* Fastest Lap & Driver of the Day Award Badges */}
        {(hud.fastestLapDriver || (!isTimedSession && hud.driverOfTheDay)) && (
          <div
            className={`grid grid-cols-1 ${
              !isTimedSession && hud.driverOfTheDay ? 'sm:grid-cols-2' : ''
            } gap-2 sm:gap-2.5 px-3 sm:px-6 py-2 sm:py-2.5 bg-[#0D111A] border-b border-white/10`}
          >
            {hud.fastestLapDriver && (
              <div
                data-testid="badge-fastest-lap"
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-sm bg-fuchsia-950/55 border border-fuchsia-400/45"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Zap className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-display font-bold uppercase tracking-widest text-fuchsia-300">
                      Fastest Lap
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {hud.fastestLapDriver.code} · {hud.fastestLapDriver.name}
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-fuchsia-200 shrink-0">
                  {formatLapTimeMs(hud.fastestLapDriver.lapTimeMs)}
                </span>
              </div>
            )}

            {!isTimedSession && hud.driverOfTheDay && (
              <div
                data-testid="badge-driver-of-the-day"
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-sm bg-amber-950/45 border border-amber-400/45"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-display font-bold uppercase tracking-widest text-amber-300">
                      Driver of the Day
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {hud.driverOfTheDay.code} · {hud.driverOfTheDay.name}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-amber-200 shrink-0">
                  {hud.driverOfTheDay.reason}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 px-3 sm:px-6 py-2 sm:py-2.5 bg-[#0B0E15] border-b border-white/10 text-center">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {isQualifying ? 'Starting Grid' : isPractice ? 'Session Rank' : 'Final Position'}
            </div>
            <div className="font-display font-bold text-lg text-white font-mono-tabular">
              {hud.retiredCrash && !isTimedSession ? 'DNF' : `P${hud.playerPosition}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {isTimedSession ? 'P1 / Pole Time' : 'Total Time'}
            </div>
            <div className="font-mono-tabular font-bold text-sm text-white mt-0.5">
              {isTimedSession
                ? formatLapTimeMs(top3[0]?.bestLapMs ?? null)
                : hud.retiredCrash
                  ? 'RETIRED'
                  : formatLapTimeMs(playerEntry?.totalTimeMs ?? null)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Penalties
            </div>
            <div
              className={`font-display font-bold text-lg font-mono-tabular ${
                hud.penaltySeconds > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {hud.penaltySeconds > 0 ? `+${hud.penaltySeconds}s` : 'Clean'}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Fuel Left
            </div>
            <div className="font-display font-bold text-lg font-mono-tabular text-sky-300">
              {hud.fuelKg.toFixed(1)}kg
            </div>
          </div>
        </div>

        {/* Championship Round Progress Strip */}
        {hud.sessionMode === 'championship' && championship && (
          <div className="px-3 sm:px-6 py-2.5 bg-[#151B28] border-b border-white/10 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold uppercase tracking-wider text-amber-400">
                {championship.config.name} · Round {championship.completedRounds}/{championship.config.calendar.length}
              </span>
              {!championship.active && (
                <span className="text-emerald-400 font-bold uppercase text-[11px]">
                  Season Final Classification
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              {championship.standings.slice(0, 4).map((row, idx) => (
                <div
                  key={row.driverId}
                  className={`flex items-center justify-between px-2 py-1 rounded-xs border ${
                    row.isPlayer
                      ? 'bg-white/10 border-white/30 text-white font-semibold'
                      : 'bg-black/25 border-white/10 text-slate-300'
                  }`}
                >
                  <span className="truncate">
                    {idx + 1}. {row.code}
                  </span>
                  <span className="font-mono-tabular text-amber-400 font-bold ml-1">
                    {row.points}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Classification Table */}
        <div className="flex-1 overflow-y-auto overflow-x-auto overscroll-contain touch-pan-y px-3 sm:px-6 py-2.5 sm:py-3">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <th className="pb-1.5 font-medium">Pos</th>
                <th className="pb-1.5 font-medium">Driver</th>
                <th className="pb-1.5 font-medium">Team</th>
                <th className="pb-1.5 font-medium text-right">Best Lap</th>
                <th className="pb-1.5 font-medium text-right">Pen</th>
                <th className="pb-1.5 font-medium text-right">Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {hud.standings.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.isPlayer ? 'bg-white/10 text-white font-semibold' : 'text-slate-300'
                  }
                >
                  <td className="py-2 font-mono-tabular font-bold">
                    {row.retiredCrash ? 'DNF' : row.position}
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-1.5 h-4 rounded-xs shrink-0"
                        style={{ backgroundColor: row.teamColor }}
                        aria-hidden="true"
                      />
                      <span>{row.name}</span>
                    </div>
                  </td>
                  <td className="py-2 text-xs text-slate-400">
                    {row.teamShortName}
                  </td>
                  <td className="py-2 text-right font-mono-tabular text-xs">
                    {formatLapTimeMs(row.bestLapMs)}
                  </td>
                  <td className="py-2 text-right font-mono-tabular text-xs">
                    {row.penaltySeconds > 0 ? (
                      <span className="text-rose-400 font-semibold">
                        +{row.penaltySeconds}s
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-2 text-right font-mono-tabular text-xs text-slate-300">
                    {isTimedSession
                      ? row.bestLapMs === null
                        ? 'NO TIME'
                        : row.position === 1
                          ? formatLapTimeMs(row.bestLapMs)
                          : `+${row.gapSeconds.toFixed(2)}s`
                      : row.retiredCrash
                        ? 'CRASH'
                        : row.position === 1
                          ? formatLapTimeMs(row.totalTimeMs)
                          : `+${row.gapSeconds.toFixed(2)}s`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="shrink-0 px-3 sm:px-5 py-2.5 sm:py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!isTimedSession && (
              <>
                <button
                  type="button"
                  data-testid="toggle-podium-view"
                  onClick={() => {
                    setActivePhotoCam('auto');
                    onSelectPhotoCamera('auto');
                    setInspectPodium(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-amber-300 text-xs font-display font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Photo Mode
                </button>
                <button
                  type="button"
                  data-testid="save-highlight-btn"
                  onClick={() => {
                    onSaveHighlight();
                    setHighlightSaved(true);
                    window.setTimeout(() => setHighlightSaved(false), 1800);
                  }}
                  title="Save Race Podium Highlight JSON"
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-amber-400/35 text-amber-200 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  {highlightSaved ? 'Saved!' : 'Save Highlight'}
                </button>
              </>
            )}
            <button
              type="button"
              data-testid="export-telemetry-btn"
              onClick={onDownloadTelemetry}
              title="Download Local Race Telemetry JSON"
              className="flex items-center gap-1.5 px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-sky-300 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Telemetry
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onExitToTitle}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-slate-200 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              Menu
            </button>

            {isPractice && onStartQualifying ? (
              <>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-slate-200 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry FP1
                </button>
                <button
                  type="button"
                  data-testid="results-start-quali-btn"
                  onClick={onStartQualifying}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  Start Qualifying (Q1)
                </button>
              </>
            ) : isQualifying && onStartRaceFromGrid ? (
              <>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-slate-200 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry Q1
                </button>
                <button
                  type="button"
                  data-testid="results-start-race-grid-btn"
                  onClick={() => onStartRaceFromGrid(Math.max(0, hud.playerPosition - 1))}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  Start Grand Prix from P{hud.playerPosition}
                </button>
              </>
            ) : hud.sessionMode === 'championship' && championship?.active && onNextChampionshipRound && nextRoundTrack ? (
              <button
                type="button"
                data-testid="results-next-round-btn"
                onClick={onNextChampionshipRound}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                Next: {nextRoundTrack.shortName}
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Race Again
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
