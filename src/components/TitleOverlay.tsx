import React from 'react';
import { Flag, Gauge, Settings, Timer, Trophy, UserPlus, Users } from 'lucide-react';
import { resolvePlayerSelection } from '../data/roster2026';
import { getCircuitById } from '../game/track';
import type { ChampionshipState, RaceSessionMode, RaceSettings } from '../game/types';
import { ApexBrandLogo } from './ApexBrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  settings: RaceSettings;
  activeChampionship: ChampionshipState | null;
  onStartRace: (mode: RaceSessionMode) => void;
  onOpenChampionship: () => void;
  onOpenGarage: () => void;
  onOpenDriverCreator: () => void;
  onOpenSettings: () => void;
  onOpenModeSelector: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  settings,
  activeChampionship,
  onStartRace,
  onOpenChampionship,
  onOpenGarage,
  onOpenDriverCreator,
  onOpenSettings,
  onOpenModeSelector,
}) => {
  const { team, driver } = resolvePlayerSelection(settings);
  const circuit = getCircuitById(settings.trackId ?? 'silvervale_gp');

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Calm left-third directional scrim so 3D rotating F1 car remains the visual anchor on the right */}
      <div
        className="absolute inset-y-0 left-0 w-full md:w-[58%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9,11,16,0.94) 0%, rgba(9,11,16,0.78) 52%, rgba(9,11,16,0.0) 100%)',
        }}
      />

      <main className="relative z-10 flex-1 flex flex-col justify-center px-8 md:px-14 lg:px-20 max-w-2xl">
        {/* Aesthetic Motorsport Crest & Title Lockup */}
        <div className="mb-6">
          <ApexBrandLogo variant="title" className="w-full max-w-[460px] h-auto" />
        </div>

        {/* Active Driver & Team Summary */}
        <div className="mb-7 flex items-center gap-3 text-sm text-slate-300">
          <span
            className="inline-block w-1.5 h-5 rounded-xs shrink-0"
            style={{ backgroundColor: team.primaryColor }}
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display font-bold text-white tracking-wide">
              #{driver.number} {driver.name}
            </span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-slate-300">{team.name}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenModeSelector}
              className="pointer-events-auto text-amber-400 hover:text-amber-300 underline underline-offset-2 capitalize cursor-pointer"
            >
              {settings.drivingMode} Mode
            </button>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-slate-400 capitalize">
              {settings.difficulty} · {settings.weatherMode} Weather
            </span>
          </div>
        </div>

        {/* Primary Menu Actions */}
        <div className="pointer-events-auto flex flex-col gap-2.5 max-w-sm">
          <button
            type="button"
            data-start="true"
            onClick={() => onStartRace('quick_race')}
            className="group flex items-center justify-between px-6 py-4 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-lg tracking-wider uppercase rounded-md transition-transform duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-3">
              <Flag className="w-5 h-5" aria-hidden="true" />
              Quick Race
            </span>
            <span className="text-xs font-sans font-semibold text-white/90 tracking-normal normal-case">
              {circuit.shortName} · {settings.totalLaps} Laps
            </span>
          </button>

          <button
            type="button"
            data-testid="title-championship-btn"
            onClick={onOpenChampionship}
            className="flex items-center justify-between px-5 py-3.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-display font-semibold text-base tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-3">
              <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
              Custom Championship
            </span>
            <span className="text-xs font-sans font-medium text-amber-400 normal-case">
              {activeChampionship?.active
                ? `Round ${activeChampionship.completedRounds + 1}/${activeChampionship.config.calendar.length}`
                : 'Rules & Calendar'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStartRace('time_trial')}
            className="flex items-center justify-between px-5 py-3 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-display font-semibold text-sm tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-3">
              <Timer className="w-4 h-4 text-sky-400" aria-hidden="true" />
              Time Trial
            </span>
            <span className="text-xs font-sans font-medium text-slate-400 normal-case">
              {circuit.shortName} Hotlap
            </span>
          </button>

          <button
            type="button"
            data-open-driver="true"
            onClick={onOpenDriverCreator}
            className="flex items-center justify-between px-5 py-3 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-medium text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-2.5">
              <UserPlus className="w-4 h-4 text-[#E10600]" aria-hidden="true" />
              {settings.useCustomDriver ? 'Edit Custom Driver' : 'Create My Driver'}
            </span>
            <span className="text-xs text-slate-400 font-mono-tabular">
              {settings.useCustomDriver ? `${settings.customDriver.code} #${settings.customDriver.number}` : 'Rookie Studio'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="title-garage-btn"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-200 font-medium text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-slate-300" aria-hidden="true" />
              Garage & Setup
            </button>

            <button
              type="button"
              data-testid="title-settings-btn"
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-200 font-medium text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-slate-300" aria-hidden="true" />
              Settings & Mods
            </button>
          </div>

          <PWAInstallButton variant="title" />
        </div>

        {/* Circuit Info Strip */}
        <div className="mt-7 flex items-center gap-2.5 text-xs text-slate-400">
          <Gauge className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>{circuit.name} ({circuit.country})</span>
          <span aria-hidden="true">·</span>
          <span>{(circuit.totalLength / 1000).toFixed(2)} km</span>
          <span aria-hidden="true">·</span>
          <span>{circuit.recommendedDownforce} Downforce</span>
        </div>
      </main>

      {/* Flat borderless control hints in bottom safe margin */}
      <footer className="relative z-10 px-8 md:px-14 lg:px-20 pb-6 text-xs text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>Enter / Space Start</span>
        <span aria-hidden="true">·</span>
        <span>W / S Throttle & Brake</span>
        <span aria-hidden="true">·</span>
        <span>A / D Steer</span>
        <span aria-hidden="true">·</span>
        <span>Tab MFD Radar</span>
        <span aria-hidden="true">·</span>
        <span>C Camera</span>
        <span aria-hidden="true">·</span>
        <span>F DRS</span>
        <span aria-hidden="true">·</span>
        <span>Esc Pause</span>
      </footer>
    </div>
  );
};
