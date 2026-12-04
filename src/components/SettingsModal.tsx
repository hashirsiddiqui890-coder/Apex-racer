import React, { useEffect, useState } from 'react';
import { Camera, Gamepad2, RotateCcw, Sliders, Volume2, VolumeX, X } from 'lucide-react';
import {
  DEFAULT_CAMERA_TWEAKS,
  DEFAULT_INPUT_BINDINGS,
  DEFAULT_REALISM_MODS,
} from '../data/roster2026';
import { formatKeyLabel, formatPadBtnLabel } from '../game/input';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  CameraTweaks,
  DifficultyLevel,
  DrivingMode,
  GraphicsQuality,
  InputBindings,
  RaceSettings,
  RealismMods,
  WeatherMode,
} from '../game/types';

interface SettingsModalProps {
  settings: RaceSettings;
  onUpdateSettings: (next: RaceSettings) => void;
  onDetectGamepadBtn?: () => number | null;
  onClose: () => void;
}

type BindAction =
  | { kind: 'key'; field: 'drsKey' | 'ersKey' | 'mfdKey' | 'boxKey' | 'cameraKey' | 'shiftUpKey' | 'shiftDownKey'; label: string }
  | { kind: 'pad'; field: 'padDrsBtn' | 'padErsBtn' | 'padMfdBtn' | 'padBoxBtn' | 'padCameraBtn' | 'padShiftUpBtn' | 'padShiftDownBtn'; label: string };

const BINDING_ROWS: Array<{
  label: string;
  keyField: 'drsKey' | 'ersKey' | 'mfdKey' | 'boxKey' | 'cameraKey' | 'shiftUpKey' | 'shiftDownKey';
  padField: 'padDrsBtn' | 'padErsBtn' | 'padMfdBtn' | 'padBoxBtn' | 'padCameraBtn' | 'padShiftUpBtn' | 'padShiftDownBtn';
}> = [
  { label: 'DRS Flap', keyField: 'drsKey', padField: 'padDrsBtn' },
  { label: 'ERS Overtake Boost', keyField: 'ersKey', padField: 'padErsBtn' },
  { label: 'MFD Radar / Telemetry', keyField: 'mfdKey', padField: 'padMfdBtn' },
  { label: 'Box / Pit Request', keyField: 'boxKey', padField: 'padBoxBtn' },
  { label: 'Cycle Camera', keyField: 'cameraKey', padField: 'padCameraBtn' },
  { label: 'Manual Shift Up', keyField: 'shiftUpKey', padField: 'padShiftUpBtn' },
  { label: 'Manual Shift Down', keyField: 'shiftDownKey', padField: 'padShiftDownBtn' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onDetectGamepadBtn,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'mods' | 'controls'>('general');
  const [listeningBind, setListeningBind] = useState<BindAction | null>(null);
  const [connectedPadName, setConnectedPadName] = useState<string | null>(null);

  const cameraTweaks: CameraTweaks = settings.cameraTweaks ?? DEFAULT_CAMERA_TWEAKS;
  const realismMods: RealismMods = settings.realismMods ?? DEFAULT_REALISM_MODS;
  const bindings: InputBindings = settings.inputBindings ?? DEFAULT_INPUT_BINDINGS;

  const updateCamera = (patch: Partial<CameraTweaks>) => {
    onUpdateSettings({
      ...settings,
      cameraTweaks: { ...cameraTweaks, ...patch },
    });
  };

  const updateMods = (patch: Partial<RealismMods>) => {
    onUpdateSettings({
      ...settings,
      realismMods: { ...realismMods, ...patch },
    });
  };

  const updateBindings = (patch: Partial<InputBindings>) => {
    onUpdateSettings({
      ...settings,
      inputBindings: { ...bindings, ...patch },
    });
  };

  // Listen for keyboard rebind
  useEffect(() => {
    if (!listeningBind || listeningBind.kind !== 'key') return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        updateBindings({ [listeningBind.field]: e.code } as Partial<InputBindings>);
      }
      setListeningBind(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  // Poll connected gamepad / wheel & optional button rebind
  useEffect(() => {
    if (activeTab !== 'controls') return;
    const id = window.setInterval(() => {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const pad = Array.from(navigator.getGamepads()).find((g): g is Gamepad => Boolean(g && g.connected));
        setConnectedPadName(pad ? pad.id.replace(/\s*\(.*?\)\s*/g, '').slice(0, 36) || 'Gamepad / Wheel' : null);
      }
      if (listeningBind && listeningBind.kind === 'pad') {
        let pressedIdx: number | null = onDetectGamepadBtn ? onDetectGamepadBtn() : null;
        if (pressedIdx === null && typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
          const pad = Array.from(navigator.getGamepads()).find((g): g is Gamepad => Boolean(g && g.connected));
          if (pad) {
            const idx = pad.buttons.findIndex((b) => b?.pressed);
            if (idx >= 0) pressedIdx = idx;
          }
        }
        if (pressedIdx !== null) {
          updateBindings({ [listeningBind.field]: pressedIdx } as Partial<InputBindings>);
          setListeningBind(null);
        }
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [activeTab, listeningBind, onDetectGamepadBtn]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 md:p-8 bg-black/70 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10">
          <h2
            id="settings-title"
            className="font-display font-bold text-xl text-white tracking-wide uppercase"
          >
            Simulator Settings, Mods & Hardware
          </h2>

          <div className="flex items-center gap-2 ml-auto">
            <div className="flex items-center bg-[#0B0E15] p-1 rounded-md border border-white/10" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'general'}
                onClick={() => setActiveTab('general')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-display font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                  activeTab === 'general' ? 'bg-[#E10600] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                General
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mods'}
                data-testid="settings-tab-mods"
                onClick={() => setActiveTab('mods')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-display font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                  activeTab === 'mods' ? 'bg-[#E10600] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Mods & Camera FOV
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'controls'}
                data-testid="settings-tab-controls"
                onClick={() => setActiveTab('controls')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-display font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                  activeTab === 'controls' ? 'bg-[#E10600] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                Controls & Wheel/FFB
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-5 sm:space-y-6">
          {activeTab === 'general' && (
            <>
              {/* Driving Physics Mode */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Driving Physics Mode
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'arcade',
                        label: 'Arcade',
                        desc: 'High grip & full traction assists',
                      },
                      {
                        id: 'realistic',
                        label: 'Realistic',
                        desc: 'Authentic F1 aero & balanced slip',
                      },
                      {
                        id: 'simulator',
                        label: 'Simulator',
                        desc: 'Raw torque, wheelspin & trail braking',
                      },
                    ] as Array<{ id: DrivingMode; label: string; desc: string }>
                  ).map((m) => {
                    const active = settings.drivingMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, drivingMode: m.id })
                        }
                        className={`p-3.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display font-bold text-sm">{m.label}</div>
                        <div className="text-xs text-slate-400 mt-1">{m.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AI Difficulty */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  AI Opponent Difficulty
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    ['beginner', 'amateur', 'professional', 'legend'] as DifficultyLevel[]
                  ).map((diff) => {
                    const active = settings.difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, difficulty: diff })
                        }
                        className={`px-3 py-2.5 rounded-md border text-sm font-medium capitalize transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {diff}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Race Distance & Graphics Quality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                    Quick Race Laps
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 3, 5, 10].map((laps) => {
                      const active = settings.totalLaps === laps;
                      return (
                        <button
                          key={laps}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({ ...settings, totalLaps: laps })
                          }
                          className={`px-2 py-2.5 rounded-md border text-sm font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#1B2232] border-white/50 text-white'
                              : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {laps} {laps === 1 ? 'Lap' : 'Laps'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                    Graphics Quality
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map(
                      (q) => {
                        const active = settings.graphicsQuality === q;
                        return (
                          <button
                            key={q}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({ ...settings, graphicsQuality: q })
                            }
                            className={`px-2 py-2.5 rounded-md border text-xs font-semibold uppercase transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1B2232] border-white/50 text-white'
                                : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {q}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>

              {/* Track Weather & Audio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                    Track Weather
                  </h3>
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
                          className={`px-3 py-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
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
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                    Audio
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ ...settings, muted: !settings.muted })
                    }
                    className="w-full flex items-center gap-3 px-4 py-2.5 rounded-md bg-[#151A26] border border-white/15 hover:border-white/35 text-sm text-slate-200 cursor-pointer"
                  >
                    {settings.muted ? (
                      <VolumeX className="w-4 h-4 text-rose-400" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    )}
                    <span>{settings.muted ? 'Engine & Engineer Audio Muted' : 'Offline Audio & Engineer Radio On'}</span>
                  </button>
                </div>
              </div>

              {/* Device Shortcut / Offline Install */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Device Shortcut & Offline App
                </h3>
                <PWAInstallButton variant="settings" />
              </div>
            </>
          )}

          {activeTab === 'mods' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Realism Mods & Telemetry Overlays
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tune damage severity, tyre wear rate, fuel burn simulation, and HUD proximity radar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      cameraTweaks: { ...DEFAULT_CAMERA_TWEAKS },
                      realismMods: { ...DEFAULT_REALISM_MODS },
                      showProximityRadar: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Camera & Mods
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">
                    Damage Realism Mod
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 0.5, label: '0.5x Casual' },
                      { value: 1.0, label: '1.0x Standard' },
                      { value: 1.8, label: '1.8x Strict' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateMods({ damageMultiplier: opt.value })}
                        className={`px-2.5 py-2 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          Math.abs(realismMods.damageMultiplier - opt.value) < 0.05
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">
                    Tyre Wear Multiplier
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 0.5, label: '0.5x Low' },
                      { value: 1.0, label: '1.0x Real' },
                      { value: 2.0, label: '2.0x Endurance' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateMods({ tyreWearMultiplier: opt.value })}
                        className={`px-2.5 py-2 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          Math.abs(realismMods.tyreWearMultiplier - opt.value) < 0.05
                            ? 'bg-[#1B2232] border-white/50 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateMods({ fuelBurnEnabled: !realismMods.fuelBurnEnabled })}
                  className="flex items-center justify-between px-4 py-3 rounded-md bg-[#151A26] border border-white/15 hover:border-white/35 text-xs text-slate-200 cursor-pointer"
                >
                  <span className="font-semibold">Fuel Load & Burn Physics</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      realismMods.fuelBurnEnabled ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {realismMods.fuelBurnEnabled ? 'ENABLED' : 'UNLIMITED'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      showProximityRadar: !(settings.showProximityRadar ?? true),
                    })
                  }
                  className="flex items-center justify-between px-4 py-3 rounded-md bg-[#151A26] border border-white/15 hover:border-white/35 text-xs text-slate-200 cursor-pointer"
                >
                  <span className="font-semibold">45m Proximity Radar & Telemetry MFD</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      settings.showProximityRadar ?? true ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {settings.showProximityRadar ?? true ? 'VISIBLE' : 'HIDDEN'}
                  </span>
                </button>
              </div>

              {/* Camera Tweaks & FOV */}
              <div className="pt-4 border-t border-white/10">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Camera Angles, FOV & Cockpit Immersion
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#151A26] border border-white/10 rounded-md p-4">
                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Camera FOV Offset</span>
                      <span className="font-mono-tabular text-amber-400 font-bold">
                        {cameraTweaks.fovOffset >= 0 ? `+${cameraTweaks.fovOffset}` : cameraTweaks.fovOffset}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-12}
                      max={18}
                      step={1}
                      value={cameraTweaks.fovOffset}
                      onChange={(e) => updateCamera({ fovOffset: Number(e.target.value) })}
                      className="w-full accent-[#E10600]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Chase Camera Distance</span>
                      <span className="font-mono-tabular text-white font-bold">
                        {cameraTweaks.chaseDistance.toFixed(1)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4.8}
                      max={8.5}
                      step={0.1}
                      value={cameraTweaks.chaseDistance}
                      onChange={(e) => updateCamera({ chaseDistance: Number(e.target.value) })}
                      className="w-full accent-[#E10600]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Chase Camera Height</span>
                      <span className="font-mono-tabular text-white font-bold">
                        {cameraTweaks.chaseHeight.toFixed(2)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.6}
                      max={3.4}
                      step={0.05}
                      value={cameraTweaks.chaseHeight}
                      onChange={(e) => updateCamera({ chaseHeight: Number(e.target.value) })}
                      className="w-full accent-[#E10600]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Look-Ahead / Apex Bias</span>
                      <span className="font-mono-tabular text-white font-bold">
                        {Math.round(cameraTweaks.lookAhead * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={cameraTweaks.lookAhead}
                      onChange={(e) => updateCamera({ lookAhead: Number(e.target.value) })}
                      className="w-full accent-[#E10600]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Camera Shake & Kerb Trauma</span>
                      <span className="font-mono-tabular text-white font-bold">
                        {Math.round(cameraTweaks.shakeScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={cameraTweaks.shakeScale}
                      onChange={(e) => updateCamera({ shakeScale: Number(e.target.value) })}
                      className="w-full accent-[#E10600]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Force Feedback / Rumble Gain</span>
                      <span className="font-mono-tabular text-sky-300 font-bold">
                        {Math.round(realismMods.ffbStrength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={realismMods.ffbStrength}
                      onChange={(e) => updateMods({ ffbStrength: Number(e.target.value) })}
                      className="w-full accent-[#E10600]"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'controls' && (
            <div className="space-y-5">
              {/* Live Gamepad / Racing Wheel Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-md bg-[#151A26] border border-white/12">
                <div className="flex items-center gap-3">
                  <Gamepad2
                    className={`w-5 h-5 ${connectedPadName ? 'text-emerald-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {connectedPadName
                        ? `Connected: ${connectedPadName}`
                        : 'No Controller or FFB Wheel Detected — Keyboard Active'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Plug in USB/Bluetooth controller or racing wheel & pedals and press any button to wake
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateBindings({ ...DEFAULT_INPUT_BINDINGS })}
                  className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Default Bindings
                </button>
              </div>

              {/* Remapping Table */}
              <div className="bg-[#151A26] border border-white/10 rounded-md overflow-hidden">
                <div className="grid grid-cols-12 px-4 py-2.5 bg-[#0D1018] border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  <div className="col-span-5">Car Function</div>
                  <div className="col-span-3 text-center">Keyboard Key</div>
                  <div className="col-span-4 text-center">Controller / Wheel Button</div>
                </div>

                <div className="divide-y divide-white/5">
                  {BINDING_ROWS.map((row) => {
                    const isListeningKey =
                      listeningBind?.kind === 'key' && listeningBind.field === row.keyField;
                    const isListeningPad =
                      listeningBind?.kind === 'pad' && listeningBind.field === row.padField;
                    return (
                      <div
                        key={row.keyField}
                        className="grid grid-cols-12 items-center px-4 py-2.5 text-xs"
                      >
                        <div className="col-span-5 font-medium text-slate-200">{row.label}</div>
                        <div className="col-span-3 flex justify-center">
                          <button
                            type="button"
                            onClick={() =>
                              setListeningBind(
                                isListeningKey
                                  ? null
                                  : { kind: 'key', field: row.keyField, label: row.label }
                              )
                            }
                            className={`px-3 py-1.5 rounded-xs font-mono-tabular font-semibold border cursor-pointer whitespace-nowrap ${
                              isListeningKey
                                ? 'bg-[#E10600] border-white text-white'
                                : 'bg-[#1C2333] hover:bg-[#252E42] border-white/15 text-white'
                            }`}
                          >
                            {isListeningKey ? 'Press Key...' : formatKeyLabel(bindings[row.keyField])}
                          </button>
                        </div>
                        <div className="col-span-4 flex justify-center">
                          <button
                            type="button"
                            onClick={() =>
                              setListeningBind(
                                isListeningPad
                                  ? null
                                  : { kind: 'pad', field: row.padField, label: row.label }
                              )
                            }
                            className={`px-3 py-1.5 rounded-xs font-mono-tabular font-semibold border cursor-pointer whitespace-nowrap ${
                              isListeningPad
                                ? 'bg-[#E10600] border-white text-white'
                                : 'bg-[#1C2333] hover:bg-[#252E42] border-white/15 text-sky-300'
                            }`}
                          >
                            {isListeningPad
                              ? 'Press Pad Btn...'
                              : formatPadBtnLabel(bindings[row.padField])}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="text-xs text-slate-400">
                Throttle / Brake / Steering always support W-A-S-D, Arrow Keys, Left Stick + Analog Triggers (LT/RT), and Wheel/Pedal Axes automatically.
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 sm:px-6 sm:py-2.5 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
