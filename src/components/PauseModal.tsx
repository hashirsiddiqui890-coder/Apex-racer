import React from 'react';
import { BookOpen, Camera, Flag, Home, Play, RotateCcw } from 'lucide-react';
import { formatLapTimeMs } from '../game/raceState';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onCycleCamera: () => void;
  onExitToTitle: () => void;
  onEndSession?: () => void;
  onOpenGuide?: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onCycleCamera,
  onExitToTitle,
  onEndSession,
  onOpenGuide,
}) => {
  const isTimedSession = hud.sessionMode === 'free_practice' || hud.sessionMode === 'qualifying';
  const sessionLabel =
    hud.sessionMode === 'free_practice'
      ? 'Free Practice (FP1)'
      : hud.sessionMode === 'qualifying'
        ? 'Qualifying (Q1)'
        : hud.sessionMode === 'time_trial'
          ? 'Time Trial'
          : 'Race';

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-4 bg-black/65 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain touch-pan-y bg-[#11151E] border border-white/15 rounded-lg p-4 sm:p-6 shadow-2xl my-auto">
        <div className="text-[11px] font-display font-bold uppercase tracking-widest text-amber-400 text-center">
          {sessionLabel}
        </div>
        <h2
          id="pause-title"
          className="font-display font-bold text-2xl text-white uppercase tracking-wider text-center mt-0.5"
        >
          Session Paused
        </h2>

        <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-white/10 text-center">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Position
            </div>
            <div className="font-display font-bold text-lg text-white font-mono-tabular">
              P{hud.playerPosition}/{hud.totalCars}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Lap
            </div>
            <div className="font-display font-bold text-lg text-white font-mono-tabular">
              {hud.sessionMode === 'time_trial' || hud.sessionMode === 'free_practice'
                ? hud.currentLap
                : `${hud.currentLap}/${hud.totalLaps}`}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Best Lap
            </div>
            <div className="font-mono-tabular font-bold text-sm text-emerald-400 mt-1">
              {formatLapTimeMs(hud.bestLapTimeMs)}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 w-full py-3 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            Resume Session
          </button>

          {isTimedSession && onEndSession && (
            <button
              type="button"
              data-testid="pause-end-session-btn"
              onClick={onEndSession}
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4" aria-hidden="true" />
              Finish & View Classification
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-slate-100 font-medium text-sm rounded-md transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Restart Session
          </button>

          <button
            type="button"
            onClick={onCycleCamera}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-slate-100 font-medium text-sm rounded-md transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            Switch Camera ({hud.cameraMode})
          </button>

          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#171C28] hover:bg-[#1F2636] border border-sky-400/25 text-sky-300 font-medium text-sm rounded-md transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              ApexRacer00 Play Guide
            </button>
          )}

          <button
            type="button"
            onClick={onExitToTitle}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-transparent hover:bg-white/5 border border-white/10 text-slate-300 font-medium text-sm rounded-md transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
