import React from 'react';
import { Camera, FastForward, Radio, Sparkles, Trophy } from 'lucide-react';
import type { TouchControlState } from '../game/input';
import type { HudSnapshot } from '../game/types';
import { TouchDrivingControls } from './TouchDrivingControls';

interface CelebrationOverlayProps {
  hud: HudSnapshot;
  touchControlsEnabled?: boolean;
  onTouchInputChange?: (partial: Partial<TouchControlState>) => void;
  onSkipToResults: () => void;
}

const FIZZY_DROPLETS = [
  { x: 6, y: 12, r: 16, delay: '0s' },
  { x: 11, y: 24, r: 9, delay: '0.2s' },
  { x: 15, y: 82, r: 14, delay: '0.1s' },
  { x: 8, y: 68, r: 22, delay: '0.35s' },
  { x: 22, y: 89, r: 11, delay: '0.15s' },
  { x: 78, y: 14, r: 15, delay: '0.25s' },
  { x: 88, y: 22, r: 20, delay: '0.05s' },
  { x: 92, y: 38, r: 10, delay: '0.4s' },
  { x: 86, y: 74, r: 18, delay: '0.3s' },
  { x: 93, y: 84, r: 12, delay: '0.18s' },
  { x: 73, y: 88, r: 14, delay: '0.28s' },
  { x: 28, y: 10, r: 8, delay: '0.22s' },
  { x: 65, y: 9, r: 10, delay: '0.12s' },
  { x: 4, y: 46, r: 12, delay: '0.33s' },
];

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  hud,
  touchControlsEnabled = false,
  onTouchInputChange,
  onSkipToResults,
}) => {
  const stage = hud.celebrationStage;
  const top3 = hud.standings.slice(0, 3);
  const pSec = Math.max(0, hud.celebrationSec - 11.0);
  const showChampagneDroplets = stage === 'podium_ceremony' && pSec >= 4.5;

  return (
    <div
      data-testid="celebration-overlay"
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
    >
      {/* Checkered Flag Pit-Wall Camera Flash Burst */}
      {hud.cameraFlashOpacity > 0.01 && (
        <div
          className="fixed inset-0 bg-white pointer-events-none"
          style={{ opacity: Math.min(0.92, hud.cameraFlashOpacity) }}
        />
      )}

      {/* Fizzy Screen-Lens Champagne Droplets (Act 3, 15.5s+) */}
      {showChampagneDroplets && (
        <div
          data-testid="champagne-droplets"
          className="fixed inset-0 pointer-events-none"
          aria-hidden="true"
        >
          {FIZZY_DROPLETS.map((d, idx) => (
            <div
              key={idx}
              className="absolute rounded-full border border-amber-100/55 bg-amber-50/18 shadow-lg"
              style={{
                left: `${d.x}%`,
                top: `${d.y}%`,
                width: `${d.r * 2}px`,
                height: `${d.r * 2}px`,
              }}
            >
              <div
                className="absolute top-[18%] left-[22%] w-[32%] h-[32%] rounded-full bg-white/60"
              />
            </div>
          ))}
        </div>
      )}

      {/* Top-Left Corner: Race Engineer Commentary Box */}
      {hud.radioMessage && (
        <div
          data-testid="hud-engineer-radio"
          className={`fixed top-2.5 left-2.5 right-2.5 sm:right-auto sm:top-4 sm:left-4 sm:max-w-xs px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-md border shadow-xl flex items-center gap-2 ${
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
            <div className="text-[9px] font-display font-bold uppercase tracking-[0.2em] text-[#FACC15]">
              Race Engineer · Commentary
            </div>
            <div className="text-xs font-semibold leading-snug text-white mt-0.5">
              {hud.radioMessage.text}
            </div>
          </div>
        </div>
      )}

      {/* Top Broadcast Banner & Warnings */}
      <div
        className={`fixed top-3 inset-x-3 sm:top-4 sm:inset-x-4 flex flex-col items-center gap-2 ${
          hud.radioMessage ? 'pt-14 sm:pt-0' : ''
        }`}
      >
        {hud.slowMoActive && (
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-sm bg-white/95 text-[#090B10] font-display font-bold text-xs uppercase tracking-[0.2em] shadow-xl">
            <Camera className="w-3.5 h-3.5 text-[#E10600]" aria-hidden="true" />
            <span>Photo Finish · 0.8s Slow-Mo</span>
          </div>
        )}

        {stage === 'cooldown_donuts' && (
          <div className="bg-[#0B0E15]/88 border border-amber-400/50 rounded-md px-3.5 sm:px-5 py-2 sm:py-2.5 text-center shadow-2xl max-w-full">
            <div className="flex items-center justify-center gap-2 text-[11px] font-display font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-amber-400">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {hud.playerPosition === 1
                  ? 'Grand Prix Victory · Victory Donuts Zone'
                  : `Finished P${hud.playerPosition} · Cooldown Donuts Zone`}
              </span>
            </div>
            <div className="text-[11px] sm:text-xs text-slate-200 mt-1 font-medium">
              {touchControlsEnabled ? (
                <>Hold <span className="font-mono-tabular font-bold text-white">GAS + Steer</span> for smoky celebratory donuts · Parc Fermé in{' '}</>
              ) : (
                <>Hold <span className="font-mono-tabular font-bold text-white">W + A / D</span> for smoky celebratory donuts · Parc Fermé in{' '}</>
              )}
              <span className="font-mono-tabular font-bold text-amber-300">
                {Math.max(0, 5.8 - hud.celebrationSec).toFixed(1)}s
              </span>
            </div>
          </div>
        )}

        {stage === 'parc_ferme' && (
          <div className="bg-[#0B0E15]/88 border border-white/20 rounded-md px-5 py-2 text-center shadow-2xl">
            <div className="text-[11px] font-display font-bold uppercase tracking-[0.22em] text-amber-400">
              Parc Fermé · 1–2–3 Top Finisher Lineup
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              Cooling Carbon Brakes · Mechanics at Pit-Wall Fence
            </div>
          </div>
        )}

        {stage === 'podium_ceremony' && (
          <div className="bg-[#0B0E15]/88 border border-amber-400/45 rounded-md px-5 py-2 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-[11px] font-display font-bold uppercase tracking-[0.22em] text-amber-400">
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {pSec < 4.5
                  ? 'Podium Presentation · Top 3 Drivers'
                  : 'Trophy Hoist & Champagne Shower'}
              </span>
            </div>
          </div>
        )}

        {hud.penaltyNotice && (
          <div
            data-testid="hud-penalty-notice"
            className={`px-5 py-2 rounded-md border shadow-xl text-center max-w-md ${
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
      </div>

      {/* Bottom Left / Center F1 TV Lower-Thirds */}
      <div className="fixed bottom-16 sm:bottom-5 left-3 right-3 sm:left-5 sm:right-48 flex flex-wrap items-end gap-1.5 sm:gap-2.5">
        {stage === 'parc_ferme' &&
          top3.map((driver, idx) => (
            <div
              key={driver.id}
              className="bg-[#0B0E15]/90 border border-white/20 rounded-sm overflow-hidden shadow-xl flex items-stretch min-w-[112px] sm:min-w-[168px] flex-1 sm:flex-initial max-w-[190px]"
            >
              <div
                className="w-1.5 shrink-0"
                style={{ backgroundColor: driver.teamColor }}
              />
              <div className="px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="font-display font-bold text-xs sm:text-sm text-amber-400 font-mono-tabular">
                    P{idx + 1}
                  </span>
                  <span className="font-display font-bold text-xs sm:text-sm text-white tracking-wide uppercase">
                    {driver.code}
                  </span>
                  <span className="text-[10px] text-slate-400 uppercase">
                    {driver.teamShortName}
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-300 truncate max-w-[140px]">
                  {driver.name}
                </div>
              </div>
            </div>
          ))}

        {stage === 'podium_ceremony' && (
          <>
            {pSec >= 0 && top3[2] && (
              <div className="bg-[#0B0E15]/92 border border-amber-700/50 rounded-sm overflow-hidden shadow-xl flex items-stretch min-w-[125px] sm:min-w-[180px] flex-1 sm:flex-initial max-w-[220px]">
                <div
                  className="w-2 shrink-0"
                  style={{ backgroundColor: top3[2].teamColor }}
                />
                <div className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-w-0">
                  <div className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-widest text-amber-500">
                    3rd · Bronze
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base text-white tracking-wide uppercase truncate">
                    {top3[2].name}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400">
                    {top3[2].teamShortName} · #{top3[2].number}
                  </div>
                </div>
              </div>
            )}
            {pSec >= 1.4 && top3[1] && (
              <div className="bg-[#0B0E15]/92 border border-slate-300/45 rounded-sm overflow-hidden shadow-xl flex items-stretch min-w-[125px] sm:min-w-[185px] flex-1 sm:flex-initial max-w-[220px]">
                <div
                  className="w-2 shrink-0"
                  style={{ backgroundColor: top3[1].teamColor }}
                />
                <div className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-w-0">
                  <div className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-widest text-slate-300">
                    2nd · Silver
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base text-white tracking-wide uppercase truncate">
                    {top3[1].name}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400">
                    {top3[1].teamShortName} · #{top3[1].number}
                  </div>
                </div>
              </div>
            )}
            {pSec >= 2.8 && top3[0] && (
              <div className="bg-[#0B0E15]/95 border border-amber-400/75 rounded-sm overflow-hidden shadow-2xl flex items-stretch min-w-[145px] sm:min-w-[205px] flex-1 sm:flex-initial max-w-[245px]">
                <div
                  className="w-2.5 shrink-0"
                  style={{ backgroundColor: top3[0].teamColor }}
                />
                <div className="px-3 py-1.5 sm:px-4 sm:py-2.5 min-w-0">
                  <div className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-widest text-amber-400">
                    1st · Race Winner
                  </div>
                  <div className="font-display font-bold text-base sm:text-lg text-white tracking-wide uppercase truncate">
                    {top3[0].name}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-300">
                    {top3[0].teamShortName} · #{top3[0].number}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Mobile Touch Donut Controls during Victory Donuts Zone */}
      {touchControlsEnabled && stage === 'cooldown_donuts' && !hud.retiredCrash && onTouchInputChange && (
        <div className="fixed inset-x-3 bottom-14 sm:bottom-20 z-20 pointer-events-none">
          <TouchDrivingControls
            onTouchInputChange={onTouchInputChange}
            showAeroControls={false}
          />
        </div>
      )}

      {/* Persistent Skip Button */}
      <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 pointer-events-auto">
        <button
          type="button"
          data-testid="skip-celebration-btn"
          onClick={onSkipToResults}
          className="flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 bg-[#0B0E15]/92 hover:bg-[#171D2B] border border-white/25 text-white font-display font-bold text-xs uppercase tracking-wider rounded-md shadow-2xl cursor-pointer whitespace-nowrap"
        >
          <span>Skip to Results</span>
          <FastForward className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
