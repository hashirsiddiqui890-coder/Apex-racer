import React from 'react';
import {
  BookOpen,
  Compass,
  Flag,
  Gauge,
  MapPin,
  Settings,
  Timer,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { resolvePlayerSelection } from '../data/roster2026';
import { getCircuitById } from '../game/track';
import type { ChampionshipState, RaceSessionMode, RaceSettings } from '../game/types';
import { ApexBrandLogo } from './ApexBrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  settings: RaceSettings;
  activeChampionship: ChampionshipState | null;
  shortcutTrigger?: number;
  onStartRace: (mode: RaceSessionMode) => void;
  onOpenChampionship: () => void;
  onOpenTrackSelector: () => void;
  onOpenGarage: () => void;
  onOpenDriverCreator: () => void;
  onOpenSettings: () => void;
  onOpenModeSelector: () => void;
  onOpenGuide: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  settings,
  activeChampionship,
  shortcutTrigger = 0,
  onStartRace,
  onOpenChampionship,
  onOpenTrackSelector,
  onOpenGarage,
  onOpenDriverCreator,
  onOpenSettings,
  onOpenModeSelector,
  onOpenGuide,
}) => {
  const { team, driver } = resolvePlayerSelection(settings);
  const circuit = getCircuitById(settings.trackId ?? 'silvervale_gp');

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Calm left-third directional scrim on desktop; gentle top-down scrim on portrait mobile so lower 3D car showcase stays bright */}
      <div
        className="hidden md:block absolute inset-y-0 left-0 w-[58%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9,11,16,0.94) 0%, rgba(9,11,16,0.78) 52%, rgba(9,11,16,0.0) 100%)',
        }}
      />
      <div
        className="md:hidden absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(9,11,16,0.88) 0%, rgba(9,11,16,0.68) 46%, rgba(9,11,16,0.08) 76%, rgba(9,11,16,0.45) 100%)',
        }}
      />

      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-start [@media(min-height:680px)]:md:justify-center px-3.5 py-2.5 sm:px-8 [@media(max-height:540px)]:py-2 md:px-14 lg:px-20 max-w-2xl pointer-events-none">
        <div className="pointer-events-auto touch-pan-y overflow-y-auto overscroll-contain max-h-full w-full max-w-[390px] sm:max-w-[420px] pr-1">
          {/* Aesthetic Motorsport Crest & Title Lockup */}
          <div className="mb-2 sm:mb-5 [@media(max-height:540px)]:mb-1.5">
            <ApexBrandLogo
              variant="title"
              className="w-full max-w-[280px] sm:max-w-[440px] [@media(max-height:540px)]:max-w-[220px] h-auto"
            />
          </div>

          {/* Active Driver & Team Summary */}
          <div className="mb-3 sm:mb-6 [@media(max-height:540px)]:mb-2 flex items-center gap-2.5 text-xs sm:text-sm text-slate-300">
            <span
              className="inline-block w-1.5 h-5 rounded-xs shrink-0"
              style={{ backgroundColor: team.primaryColor }}
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-display font-bold text-white tracking-wide">
                #{driver.number} {driver.name}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-300">{team.name}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenModeSelector}
                className="text-amber-400 hover:text-amber-300 underline underline-offset-2 capitalize cursor-pointer"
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
          <div className="flex flex-col gap-1.5 sm:gap-2.5 [@media(max-height:540px)]:gap-1.5 max-w-[412px]">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartRace('quick_race')}
              className="group flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5 sm:py-3.5 [@media(max-height:540px)]:py-2 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-base sm:text-lg [@media(max-height:540px)]:text-sm tracking-wider uppercase rounded-md transition-transform duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="flex items-center gap-2 sm:gap-3 min-w-0 truncate">
                <Flag className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                <span className="truncate">Quick Race</span>
              </span>
              <span className="text-[11px] sm:text-xs font-sans font-semibold text-white/90 tracking-normal normal-case shrink-0 whitespace-nowrap">
                {circuit.shortName} · {settings.totalLaps} Laps
              </span>
            </button>

            <button
              type="button"
              data-testid="title-track-btn"
              onClick={onOpenTrackSelector}
              className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2 sm:py-2.5 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/20 hover:border-white/40 text-slate-100 font-display font-semibold text-xs sm:text-sm tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                <MapPin className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
                <span className="truncate">Tracks (15)</span>
              </span>
              <span className="text-[11px] font-sans font-medium text-slate-300 normal-case shrink-0 whitespace-nowrap">
                {circuit.shortName} · {(circuit.totalLength / 1000).toFixed(2)} km ·{' '}
                <span className="uppercase text-amber-300">{circuit.sizeCategory}</span>
              </span>
            </button>

            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="title-practice-btn"
                onClick={() => onStartRace('free_practice')}
                className="flex items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-emerald-400/25 hover:border-emerald-400/55 text-slate-100 font-display font-semibold text-xs sm:text-[13px] tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">Free Practice</span>
                </span>
                <span className="text-[10px] font-mono-tabular text-emerald-300 shrink-0">FP1</span>
              </button>

              <button
                type="button"
                data-testid="title-qualifying-btn"
                onClick={() => onStartRace('qualifying')}
                className="flex items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-amber-400/25 hover:border-amber-400/55 text-slate-100 font-display font-semibold text-xs sm:text-[13px] tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">Qualifying</span>
                </span>
                <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">Q1</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="title-championship-btn"
              onClick={onOpenChampionship}
              className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2 sm:py-3 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-display font-semibold text-sm sm:text-base [@media(max-height:540px)]:text-xs tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="flex items-center gap-2 sm:gap-3 min-w-0 truncate">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span className="truncate">Custom Championship</span>
              </span>
              <span className="text-[11px] sm:text-xs font-sans font-medium text-amber-400 normal-case shrink-0 whitespace-nowrap">
                {activeChampionship?.active
                  ? `Round ${activeChampionship.completedRounds + 1}/${activeChampionship.config.calendar.length}`
                  : 'Rules & Calendar'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onStartRace('time_trial')}
              className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2 sm:py-3 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-display font-semibold text-sm [@media(max-height:540px)]:text-xs tracking-wide uppercase rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="flex items-center gap-2.5 sm:gap-3 min-w-0 truncate">
                <Timer className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="truncate">Time Trial</span>
              </span>
              <span className="text-[11px] sm:text-xs font-sans font-medium text-slate-400 normal-case shrink-0 whitespace-nowrap">
                {circuit.shortName} Hotlap
              </span>
            </button>

            <button
              type="button"
              data-open-driver="true"
              onClick={onOpenDriverCreator}
              className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2 sm:py-3 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-medium text-sm [@media(max-height:540px)]:text-xs rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <UserPlus className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
                <span className="truncate">{settings.useCustomDriver ? 'Edit Custom Driver' : 'Create My Driver'}</span>
              </span>
              <span className="text-[11px] sm:text-xs text-slate-400 font-mono-tabular shrink-0 whitespace-nowrap">
                {settings.useCustomDriver ? `${settings.customDriver.code} #${settings.customDriver.number}` : 'Rookie Studio'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                data-testid="title-garage-btn"
                onClick={onOpenGarage}
                className="flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-3 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-200 font-medium text-xs sm:text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-300 shrink-0" aria-hidden="true" />
                Garage & Setup
              </button>

              <button
                type="button"
                data-testid="title-settings-btn"
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-3 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-200 font-medium text-xs sm:text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-300 shrink-0" aria-hidden="true" />
                Settings & Mods
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <PWAInstallButton variant="title" openExternalTrigger={shortcutTrigger} />
              <button
                type="button"
                data-testid="title-guide-btn"
                onClick={onOpenGuide}
                className="flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 sm:py-2.5 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-sky-400/25 hover:border-sky-400/55 text-slate-100 font-medium text-xs sm:text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="truncate">ApexRacer00 Guide</span>
              </button>
            </div>
          </div>

          {/* Circuit Info Strip */}
          <div className="mt-3 sm:mt-6 [@media(max-height:540px)]:mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-slate-400">
            <Gauge className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{circuit.name} ({circuit.country})</span>
            <span aria-hidden="true">·</span>
            <span>{(circuit.totalLength / 1000).toFixed(2)} km</span>
            <span aria-hidden="true">·</span>
            <span>{circuit.recommendedDownforce} Downforce</span>
          </div>
        </div>
      </main>

      {/* Flat borderless control hints in bottom safe margin */}
      <footer className="relative z-10 shrink-0 px-4 sm:px-8 md:px-14 lg:px-20 pb-2 sm:pb-5 text-[11px] sm:text-xs text-slate-400 hidden [@media(min-height:480px)]:flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1">
        <span>Drag 3D View to Rotate</span>
        <span aria-hidden="true">·</span>
        <span>Touch Controls / WASD</span>
        <span className="hidden sm:inline" aria-hidden="true">·</span>
        <span className="hidden sm:inline">Enter Start</span>
        <span className="hidden sm:inline" aria-hidden="true">·</span>
        <span className="hidden sm:inline">C Camera</span>
        <span className="hidden sm:inline" aria-hidden="true">·</span>
        <span className="hidden sm:inline">F DRS</span>
        <span className="hidden sm:inline" aria-hidden="true">·</span>
        <span className="hidden sm:inline">Esc Pause</span>
      </footer>
    </div>
  );
};
