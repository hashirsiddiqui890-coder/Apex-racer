import React from 'react';
import { CloudRain, Cpu, Flame, Gauge, ShieldCheck } from 'lucide-react';
import type { DrivingMode, GearboxMode, RaceSettings, WeatherMode } from '../game/types';

interface StartupModeModalProps {
  settings: RaceSettings;
  onUpdateSettings: (next: RaceSettings) => void;
  onConfirm: () => void;
}

const EXPERIENCE_MODES: Array<{
  id: DrivingMode;
  title: string;
  badge: string;
  desc: string;
  icon: 'sim' | 'real' | 'arc';
}> = [
  {
    id: 'simulator',
    title: 'Simulator',
    badge: 'Pro Telemetry',
    desc: 'Raw V6 hybrid torque, trail-braking oversteer, tyre temp sensitivity & full wet-weather hydroplaning.',
    icon: 'sim',
  },
  {
    id: 'realistic',
    title: 'Realistic',
    badge: 'Balanced F1',
    desc: 'Authentic ground-effect downforce, progressive cornering slip & full pit-stop strategy.',
    icon: 'real',
  },
  {
    id: 'arcade',
    title: 'Arcade',
    badge: 'Assist On',
    desc: 'High-grip traction control, stability assist & forgiving braking for immediate wheel-to-wheel racing.',
    icon: 'arc',
  },
];

export const StartupModeModal: React.FC<StartupModeModalProps> = ({
  settings,
  onUpdateSettings,
  onConfirm,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 md:p-8 bg-black/82 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="startup-mode-title"
      data-testid="startup-mode-modal"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-[#0F131C] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
        <div className="shrink-0 px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 bg-gradient-to-r from-[#E10600]/20 via-[#11151E] to-[#11151E]">
          <div className="text-[11px] font-display font-bold uppercase tracking-[0.22em] text-[#E10600]">
            Apex Formula GP · 2026 Season Setup
          </div>
          <h2
            id="startup-mode-title"
            className="font-display font-bold text-xl sm:text-2xl md:text-3xl text-white uppercase tracking-wide mt-0.5 sm:mt-1"
          >
            Choose Your Driving Experience
          </h2>
          <p className="text-xs md:text-sm text-slate-300 mt-1">
            Select how realistic you want the Formula 1 physics, dynamic rain grip, and driving assists before hitting the track.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-4 sm:space-y-6">
          {/* 3 Experience Mode Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {EXPERIENCE_MODES.map((m) => {
              const active = settings.drivingMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`startup-mode-${m.id}`}
                  onClick={() => onUpdateSettings({ ...settings, drivingMode: m.id })}
                  className={`p-4 rounded-md border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    active
                      ? 'bg-[#1B2232] border-[#E10600] ring-1 ring-[#E10600] text-white'
                      : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      {m.icon === 'sim' ? (
                        <Cpu className="w-5 h-5 text-[#E10600]" aria-hidden="true" />
                      ) : m.icon === 'real' ? (
                        <Gauge className="w-5 h-5 text-amber-400" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                      )}
                      <span className="text-[10px] font-display font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-white/10 text-slate-200">
                        {m.badge}
                      </span>
                    </div>
                    <div className="font-display font-bold text-lg uppercase tracking-wide">
                      {m.title}
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{m.desc}</p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-white/10 text-[11px] font-semibold text-amber-400">
                    {active ? 'Selected' : 'Click to select'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Weather & Gearbox Preferences */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                <CloudRain className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                Track Weather
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'dynamic', label: 'Dynamic' },
                    { id: 'clear', label: 'Clear' },
                    { id: 'rain', label: 'Wet Rain' },
                  ] as Array<{ id: WeatherMode; label: string }>
                ).map((w) => {
                  const active = settings.weatherMode === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, weatherMode: w.id })}
                      className={`px-2.5 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1B2232] border-white/50 text-white'
                          : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                Gearbox
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'automatic', label: 'Auto Shift' },
                    { id: 'manual', label: 'Manual (Q/E)' },
                  ] as Array<{ id: GearboxMode; label: string }>
                ).map((g) => {
                  const active = settings.gearboxMode === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, gearboxMode: g.id })}
                      className={`px-2.5 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1B2232] border-white/50 text-white'
                          : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 bg-[#0B0E15] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Switch modes anytime in Settings or Main Menu.
          </span>
          <button
            type="button"
            data-testid="startup-mode-confirm"
            onClick={onConfirm}
            className="ml-auto px-6 py-2.5 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            Enter Circuit
          </button>
        </div>
      </div>
    </div>
  );
};
