import React, { useState } from 'react';
import { MapPin, RotateCcw, Sliders, UserPlus, Users, X } from 'lucide-react';
import {
  DEFAULT_TRACK_SETUPS,
  ROSTER_2026,
  TRACK_SETUP_PRESETS,
} from '../data/roster2026';
import { formatKeyLabel } from '../game/input';
import { CIRCUIT_LIST, getCircuitById } from '../game/track';
import type {
  CarSetupProfile,
  GearboxMode,
  RaceSettings,
  TrackId,
  TrackSizeCategory,
  TyreCompound,
} from '../game/types';

interface GarageModalProps {
  settings: RaceSettings;
  onUpdateSettings: (next: RaceSettings) => void;
  onOpenDriverCreator: () => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  settings,
  onUpdateSettings,
  onOpenDriverCreator,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'team' | 'setup'>('team');
  const [trackFilter, setTrackFilter] = useState<'all' | TrackSizeCategory>('all');
  const selectedTeam =
    ROSTER_2026.find((t) => t.id === settings.teamId) ?? ROSTER_2026[0];
  const activeTrackId: TrackId = settings.trackId ?? 'silvervale_gp';
  const activeCircuit = getCircuitById(activeTrackId);
  const filteredCircuits =
    trackFilter === 'all'
      ? CIRCUIT_LIST
      : CIRCUIT_LIST.filter((c) => c.sizeCategory === trackFilter);
  const currentSetup: CarSetupProfile =
    settings.trackSetups?.[activeTrackId] ?? DEFAULT_TRACK_SETUPS[activeTrackId];

  const selectTeam = (teamId: string) => {
    const team = ROSTER_2026.find((t) => t.id === teamId) ?? ROSTER_2026[0];
    onUpdateSettings({
      ...settings,
      teamId: team.id,
      driverId: team.drivers[0].id,
    });
  };

  const updateTrackSetup = (patch: Partial<CarSetupProfile>) => {
    const nextSetup: CarSetupProfile = {
      ...currentSetup,
      ...patch,
    };
    onUpdateSettings({
      ...settings,
      trackSetups: {
        ...DEFAULT_TRACK_SETUPS,
        ...(settings.trackSetups ?? {}),
        [activeTrackId]: nextSetup,
      },
    });
  };

  const applySetupPreset = (presetKey: keyof typeof TRACK_SETUP_PRESETS) => {
    const preset = TRACK_SETUP_PRESETS[presetKey];
    if (!preset) return;
    updateTrackSetup({ ...preset.setup });
  };

  const resetTrackDefault = () => {
    updateTrackSetup({ ...DEFAULT_TRACK_SETUPS[activeTrackId] });
  };

  const avgWing = (currentSetup.frontWing + currentSetup.rearWing) * 0.5;
  const downforcePct = Math.round(((avgWing - 1) / 49) * 100);
  const topSpeedBiasPct = 100 - downforcePct;
  const shiftDownLabel = formatKeyLabel(settings.inputBindings?.shiftDownKey ?? 'KeyQ');
  const shiftUpLabel = formatKeyLabel(settings.inputBindings?.shiftUpKey ?? 'KeyE');

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 md:p-8 bg-black/70 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="garage-title"
    >
      <div className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10">
          <div>
            <h2
              id="garage-title"
              className="font-display font-bold text-xl text-white tracking-wide uppercase"
            >
              2026 Teams & Track Setup
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              11 constructors · 15 Grand Prix circuits · Per-track wing, suspension, PSI & fuel tuning
            </p>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <div className="flex items-center bg-[#0B0E15] p-1 rounded-md border border-white/10" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'team'}
                onClick={() => setActiveTab('team')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'team'
                    ? 'bg-[#E10600] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Team & Driver
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'setup'}
                data-testid="garage-tab-setup"
                onClick={() => setActiveTab('setup')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'setup'
                    ? 'bg-[#E10600] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                Track & Car Setup
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Teams and Garage"
              className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {activeTab === 'team' ? (
          <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6">
            {/* Team Roster List */}
            <div className="md:col-span-7 space-y-2">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                Select Constructor
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ROSTER_2026.map((team) => {
                  const active = team.id === selectedTeam.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => selectTeam(team.id)}
                      className={`flex items-center justify-between px-3.5 py-3 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1B2232] border-white/50 text-white'
                          : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-7 rounded-xs shrink-0"
                          style={{ backgroundColor: team.primaryColor }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm truncate">
                            {team.name}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {team.chassisName} · {team.powerUnit}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-slate-400 ml-2 shrink-0">
                        {Math.round(team.performanceRating * 100)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Driver & Tyre / Gearbox Setup */}
            <div className="md:col-span-5 flex flex-col gap-5">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Select Driver ({selectedTeam.shortName})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDriverCreator();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Customize Player
                  </button>
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, useCustomDriver: true })}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-md border text-left transition-colors cursor-pointer ${
                      settings.useCustomDriver
                        ? 'bg-[#1B2232] border-white/50 text-white'
                        : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-display font-bold text-lg text-[#E10600] w-8 font-mono-tabular shrink-0">
                        #{settings.customDriver.number}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">
                          {settings.customDriver.name} (Custom)
                        </div>
                        <div className="text-xs text-slate-400">
                          {settings.customDriver.nationality} · {settings.customDriver.code}
                        </div>
                      </div>
                    </div>
                    <span
                      className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                      style={{ backgroundColor: settings.customDriver.helmetPrimary }}
                      aria-hidden="true"
                    />
                  </button>

                  {selectedTeam.drivers.map((drv) => {
                    const active = !settings.useCustomDriver && drv.id === settings.driverId;
                    return (
                      <button
                        key={drv.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            useCustomDriver: false,
                            driverId: drv.id,
                          })
                        }
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-display font-bold text-lg text-amber-400 w-8 font-mono-tabular">
                            #{drv.number}
                          </span>
                          <div>
                            <div className="font-semibold text-sm">{drv.name}</div>
                            <div className="text-xs text-slate-400">
                              {drv.nationality} · Rating {Math.round(drv.skillRating * 100)}
                            </div>
                          </div>
                        </div>
                        <span
                          className="w-4 h-4 rounded-full border border-white/30"
                          style={{ backgroundColor: drv.helmetPrimary }}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Starting Tyre Compound
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'soft', label: 'Soft', note: 'Peak Grip', color: '#EF4444' },
                      { id: 'medium', label: 'Medium', note: 'Balanced', color: '#FACC15' },
                      { id: 'hard', label: 'Hard', note: 'Endurance', color: '#F1F5F9' },
                      { id: 'inter', label: 'Inter', note: 'Damp / Drizzle', color: '#22C55E' },
                      { id: 'wet', label: 'Full Wet', note: 'Heavy Rain', color: '#38BDF8' },
                    ] as Array<{ id: TyreCompound; label: string; note: string; color: string }>
                  ).map((c) => {
                    const active = settings.tyreCompound === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, tyreCompound: c.id })
                        }
                        className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span
                            className="w-2.5 h-2.5 rounded-full inline-block"
                            style={{ backgroundColor: c.color }}
                            aria-hidden="true"
                          />
                          {c.label}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{c.note}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Transmission
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'automatic', label: 'Automatic' },
                      { id: 'manual', label: `Manual (${shiftDownLabel} / ${shiftUpLabel})` },
                    ] as Array<{ id: GearboxMode; label: string }>
                  ).map((g) => {
                    const active = settings.gearboxMode === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, gearboxMode: g.id })
                        }
                        className={`px-3 py-2.5 rounded-md border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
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
        ) : (
          <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-5 sm:space-y-6">
            {/* Circuit Selector */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Select Grand Prix Circuit (15 Tracks · Saved Per Track)
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All (15)' },
                      { id: 'small', label: 'Small (5)' },
                      { id: 'medium', label: 'Medium (5)' },
                      { id: 'large', label: 'Large (5)' },
                    ] as Array<{ id: 'all' | TrackSizeCategory; label: string }>
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTrackFilter(f.id)}
                      className={`px-2.5 py-1 rounded-xs text-[11px] font-display font-bold uppercase tracking-wider cursor-pointer ${
                        trackFilter === f.id
                          ? 'bg-[#E10600] text-white'
                          : 'bg-[#151A26] text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto overscroll-contain touch-pan-y pr-1">
                {filteredCircuits.map((circuit) => {
                  const active = circuit.id === activeTrackId;
                  return (
                    <button
                      key={circuit.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, trackId: circuit.id })}
                      className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1B2232] border-white/60 text-white'
                          : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm flex items-center gap-1.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#E10600] shrink-0" aria-hidden="true" />
                          <span className="truncate">{circuit.shortName}</span>
                        </span>
                        <span className="text-[10px] font-display font-bold uppercase text-amber-300 shrink-0">
                          {circuit.sizeCategory}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {(circuit.totalLength / 1000).toFixed(2)} km · {circuit.recommendedDownforce} DF · {circuit.country}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {activeCircuit.description}
              </p>
            </div>

            {/* Setup Presets & Aero Balance Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-4 bg-[#151A26] border border-white/10 rounded-md p-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Quick Setup Presets
                  </h4>
                  <button
                    type="button"
                    onClick={resetTrackDefault}
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset {activeCircuit.shortName}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.entries(TRACK_SETUP_PRESETS) as Array<[keyof typeof TRACK_SETUP_PRESETS, (typeof TRACK_SETUP_PRESETS)['balanced']]>).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applySetupPreset(key)}
                      className="px-3 py-2 rounded-xs bg-[#1C2333] hover:bg-[#242D42] border border-white/10 text-xs font-medium text-slate-200 text-left cursor-pointer whitespace-nowrap"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Live Telemetry Performance Preview */}
                <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
                  <div>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>Straight-Line Speed Bias</span>
                      <span className="font-mono-tabular font-semibold">{topSpeedBiasPct}%</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-150"
                        style={{ width: `${topSpeedBiasPct}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>Cornering Downforce</span>
                      <span className="font-mono-tabular font-semibold">{downforcePct}%</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-[width] duration-150"
                        style={{ width: `${downforcePct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-slate-400 pt-1">
                    <span>Aero Balance (F vs R)</span>
                    <span className="font-mono-tabular text-slate-200">
                      {currentSetup.frontWing - currentSetup.rearWing > 3
                        ? 'Oversteer / Sharp Turn-In'
                        : currentSetup.rearWing - currentSetup.frontWing > 4
                          ? 'Stable Rear / Understeer'
                          : 'Neutral Balance'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Per-Track Tuning Sliders */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#151A26] border border-white/10 rounded-md p-4">
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Front Wing Aero</span>
                    <span className="font-mono-tabular text-amber-400 font-bold">{currentSetup.frontWing}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    step={1}
                    value={currentSetup.frontWing}
                    onChange={(e) => updateTrackSetup({ frontWing: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Rear Wing Aero</span>
                    <span className="font-mono-tabular text-amber-400 font-bold">{currentSetup.rearWing}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    step={1}
                    value={currentSetup.rearWing}
                    onChange={(e) => updateTrackSetup({ rearWing: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Suspension Stiffness</span>
                    <span className="font-mono-tabular text-white font-bold">{currentSetup.suspensionStiffness} / 10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={currentSetup.suspensionStiffness}
                    onChange={(e) => updateTrackSetup({ suspensionStiffness: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Ride Height</span>
                    <span className="font-mono-tabular text-white font-bold">{currentSetup.rideHeightMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={34}
                    step={1}
                    value={currentSetup.rideHeightMm}
                    onChange={(e) => updateTrackSetup({ rideHeightMm: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Front Tyre Pressure</span>
                    <span className="font-mono-tabular text-sky-300 font-bold">{currentSetup.frontTyrePsi.toFixed(1)} PSI</span>
                  </div>
                  <input
                    type="range"
                    min={21.5}
                    max={25.5}
                    step={0.1}
                    value={currentSetup.frontTyrePsi}
                    onChange={(e) => updateTrackSetup({ frontTyrePsi: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Rear Tyre Pressure</span>
                    <span className="font-mono-tabular text-sky-300 font-bold">{currentSetup.rearTyrePsi.toFixed(1)} PSI</span>
                  </div>
                  <input
                    type="range"
                    min={19.5}
                    max={23.5}
                    step={0.1}
                    value={currentSetup.rearTyrePsi}
                    onChange={(e) => updateTrackSetup({ rearTyrePsi: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Starting Fuel Load</span>
                    <span className="font-mono-tabular text-emerald-400 font-bold">{currentSetup.fuelLoadKg} kg</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={110}
                    step={1}
                    value={currentSetup.fuelLoadKg}
                    onChange={(e) => updateTrackSetup({ fuelLoadKg: Number(e.target.value) })}
                    className="w-full accent-[#E10600]"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs text-slate-400">
            Active Circuit: <span className="text-white font-semibold">{activeCircuit.name}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-5 py-2 sm:px-6 sm:py-2.5 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            Confirm Setup
          </button>
        </div>
      </div>
    </div>
  );
};
