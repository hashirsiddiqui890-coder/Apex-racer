import React, { useMemo, useState } from 'react';
import { Check, MapPin, Moon, Sun, Sunrise, Wind, X } from 'lucide-react';
import { CIRCUIT_LIST, computeTrackSvgPath, getCircuitById } from '../game/track';
import type { RaceSettings, TrackId, TrackSizeCategory } from '../game/types';

interface TrackSelectorModalProps {
  settings: RaceSettings;
  onSelectTrack: (trackId: TrackId) => void;
  onClose: () => void;
}

type SizeFilter = 'all' | TrackSizeCategory;

const SIZE_BADGE_CLASS: Record<TrackSizeCategory, string> = {
  small: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
  medium: 'text-sky-300 border-sky-400/35 bg-sky-500/10',
  large: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
};

const SIZE_LABEL: Record<TrackSizeCategory, string> = {
  small: 'Small · Short Sprint',
  medium: 'Medium · Classic GP',
  large: 'Large · High-Speed',
};

export const TrackSelectorModal: React.FC<TrackSelectorModalProps> = ({
  settings,
  onSelectTrack,
  onClose,
}) => {
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all');
  const activeTrackId = settings.trackId ?? 'silvervale_gp';
  const activeCircuit = getCircuitById(activeTrackId);

  const counts = useMemo(
    () => ({
      all: CIRCUIT_LIST.length,
      small: CIRCUIT_LIST.filter((c) => c.sizeCategory === 'small').length,
      medium: CIRCUIT_LIST.filter((c) => c.sizeCategory === 'medium').length,
      large: CIRCUIT_LIST.filter((c) => c.sizeCategory === 'large').length,
    }),
    []
  );

  const visibleCircuits = useMemo(
    () =>
      sizeFilter === 'all'
        ? CIRCUIT_LIST
        : CIRCUIT_LIST.filter((c) => c.sizeCategory === sizeFilter),
    [sizeFilter]
  );

  const blueprints = useMemo(() => {
    const map = new Map<TrackId, { pathD: string; startX: number; startZ: number }>();
    for (const c of CIRCUIT_LIST) {
      map.set(c.id, computeTrackSvgPath(c, 128, 78, 10));
    }
    return map;
  }, []);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 md:p-8 bg-black/75 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-selector-title"
      data-testid="track-selector-modal"
    >
      <div className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10">
          <div>
            <h2
              id="track-selector-title"
              className="font-display font-bold text-lg sm:text-xl text-white tracking-wide uppercase flex items-center gap-2"
            >
              <MapPin className="w-5 h-5 text-[#E10600]" aria-hidden="true" />
              Grand Prix Circuit Selector ({CIRCUIT_LIST.length} Tracks)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose between tight technical short circuits, classic GP layouts, and 340+ km/h endurance tracks
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Track Selector"
            className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Size Category Filter Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 bg-[#0D1018] border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter circuits by length">
            {(
              [
                { id: 'all', label: `All Circuits (${counts.all})` },
                { id: 'small', label: `Small · Technical (${counts.small})` },
                { id: 'medium', label: `Medium · Classic (${counts.medium})` },
                { id: 'large', label: `Large · Endurance (${counts.large})` },
              ] as Array<{ id: SizeFilter; label: string }>
            ).map((tab) => {
              const selected = sizeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`track-filter-${tab.id}`}
                  onClick={() => setSizeFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xs text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-[#E10600] text-white'
                      : 'bg-[#151A26] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="text-xs text-slate-400 hidden sm:block">
            Active: <span className="text-white font-semibold">{activeCircuit.name}</span>
          </div>
        </div>

        {/* Circuit Grid */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleCircuits.map((circuit) => {
              const selected = circuit.id === activeTrackId;
              const bp = blueprints.get(circuit.id);
              const isNight = circuit.biome === 'city_night' || circuit.biome === 'desert_night';
              const isSunset = circuit.biome === 'sunset' || circuit.biome === 'harbor';
              return (
                <button
                  key={circuit.id}
                  type="button"
                  data-testid={`track-card-${circuit.id}`}
                  onClick={() => onSelectTrack(circuit.id)}
                  className={`group flex flex-col justify-between p-3.5 rounded-md border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1A2131] border-[#E10600] shadow-lg shadow-red-950/30'
                      : 'bg-[#151A26] border-white/10 hover:border-white/30 hover:bg-[#191F2E]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-sm sm:text-base text-white truncate">
                            {circuit.shortName}
                          </span>
                          {selected && (
                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#E10600] text-white shrink-0">
                              <Check className="w-2.5 h-2.5" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {circuit.name} · {circuit.country}
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded-xs border text-[10px] font-display font-bold uppercase tracking-wider shrink-0 ${
                          SIZE_BADGE_CLASS[circuit.sizeCategory]
                        }`}
                      >
                        {circuit.sizeCategory}
                      </span>
                    </div>

                    {/* Circuit SVG Blueprint */}
                    <div className="my-2.5 bg-[#0C0F17] border border-white/8 rounded-xs p-2 flex items-center justify-center">
                      {bp && (
                        <svg
                          viewBox="0 0 128 78"
                          className="w-full h-[66px]"
                          role="img"
                          aria-label={`${circuit.name} layout`}
                        >
                          <path
                            d={bp.pathD}
                            fill="none"
                            stroke="#1E293B"
                            strokeWidth="6.5"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                          />
                          <path
                            d={bp.pathD}
                            fill="none"
                            stroke={selected ? '#E10600' : '#94A3B8'}
                            strokeWidth="2.4"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                          />
                          <circle
                            cx={bp.startX}
                            cy={bp.startZ}
                            r="3.2"
                            fill="#FACC15"
                            stroke="#090B10"
                            strokeWidth="1"
                          />
                        </svg>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-300 line-clamp-2 min-h-[2rem]">
                      {circuit.description}
                    </p>
                  </div>

                  {/* Specs Footer */}
                  <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-300">
                    <span className="font-mono-tabular font-semibold text-white">
                      {(circuit.totalLength / 1000).toFixed(2)} km
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Wind className="w-3 h-3 text-sky-400" aria-hidden="true" />
                      {circuit.recommendedDownforce} DF · {circuit.drsZones.length} DRS
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      {isNight ? (
                        <Moon className="w-3 h-3 text-indigo-300" aria-hidden="true" />
                      ) : isSunset ? (
                        <Sunrise className="w-3 h-3 text-amber-300" aria-hidden="true" />
                      ) : (
                        <Sun className="w-3 h-3 text-amber-400" aria-hidden="true" />
                      )}
                      {circuit.timeOfDayLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0D1018]">
          <div className="text-xs text-slate-300">
            <span className="font-display font-bold text-white uppercase">{activeCircuit.name}</span>
            <span className="text-slate-500 mx-2">·</span>
            <span>{SIZE_LABEL[activeCircuit.sizeCategory]}</span>
            <span className="text-slate-500 mx-2">·</span>
            <span className="font-mono-tabular">{(activeCircuit.totalLength / 1000).toFixed(2)} km</span>
          </div>
          <button
            type="button"
            data-testid="track-confirm-btn"
            onClick={onClose}
            className="px-5 py-2.5 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs sm:text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer ml-auto"
          >
            Race {activeCircuit.shortName}
          </button>
        </div>
      </div>
    </div>
  );
};
