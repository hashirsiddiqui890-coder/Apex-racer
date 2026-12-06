import { useCallback, useEffect, useRef, useState } from 'react';
import { ApexGuideModal } from './components/ApexGuideModal';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import { ChampionshipModal } from './components/ChampionshipModal';
import { DriverCreatorModal } from './components/DriverCreatorModal';
import { GarageModal } from './components/GarageModal';
import { LoadingScreen } from './components/LoadingScreen';
import { PauseModal } from './components/PauseModal';
import { RaceHud } from './components/RaceHud';
import { ResultsModal } from './components/ResultsModal';
import { SettingsModal } from './components/SettingsModal';
import { StartupModeModal } from './components/StartupModeModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TrackSelectorModal } from './components/TrackSelectorModal';
import { applyDynamicShortcutToDocument, loadShortcutPrefs } from './utils/shortcutCustomizer';
import {
  buildAiGridSelection,
  DEFAULT_CAMERA_TWEAKS,
  DEFAULT_CUSTOM_DRIVER,
  DEFAULT_INPUT_BINDINGS,
  DEFAULT_REALISM_MODS,
  DEFAULT_TRACK_SETUPS,
  resolvePlayerSelection,
} from './data/roster2026';
import {
  createChampionshipState,
  scoreRaceIntoChampionship,
  type ChampionshipGridParticipant,
} from './game/championship';
import { GameEngine } from './game/GameEngine';
import type {
  ChampionshipConfig,
  ChampionshipState,
  HudSnapshot,
  RaceSessionMode,
  RaceSettings,
  TrackId,
} from './game/types';

type LoadingOverlayState =
  | null
  | { mode: 'boot' }
  | {
      mode: 'race';
      sessionMode: RaceSessionMode;
      trackId: TrackId;
      championship: ChampionshipState | null;
      playerGridSlot?: number;
    };

const SETTINGS_STORAGE_KEY = 'apex_formula_gp_settings_v2';
const CHAMPIONSHIP_STORAGE_KEY = 'apex_formula_gp_championship_v1';

const DEFAULT_SETTINGS: RaceSettings = {
  teamId: 'ferrari',
  driverId: 'leclerc',
  useCustomDriver: false,
  customDriver: { ...DEFAULT_CUSTOM_DRIVER },
  trackId: 'silvervale_gp',
  trackSetups: { ...DEFAULT_TRACK_SETUPS },
  cameraTweaks: { ...DEFAULT_CAMERA_TWEAKS },
  realismMods: { ...DEFAULT_REALISM_MODS },
  inputBindings: { ...DEFAULT_INPUT_BINDINGS },
  showProximityRadar: true,
  drivingMode: 'realistic',
  difficulty: 'professional',
  graphicsQuality: 'high',
  tyreCompound: 'soft',
  weatherMode: 'dynamic',
  hasSelectedExperienceMode: false,
  gearboxMode: 'automatic',
  totalLaps: 3,
  muted: false,
};

function loadSavedSettings(): RaceSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RaceSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      customDriver: {
        ...DEFAULT_CUSTOM_DRIVER,
        ...(parsed.customDriver ?? {}),
      },
      trackSetups: (Object.keys(DEFAULT_TRACK_SETUPS) as TrackId[]).reduce(
        (acc, id) => {
          acc[id] = {
            ...DEFAULT_TRACK_SETUPS[id],
            ...(parsed.trackSetups?.[id] ?? {}),
          };
          return acc;
        },
        {} as Record<TrackId, (typeof DEFAULT_TRACK_SETUPS)[TrackId]>
      ),
      cameraTweaks: {
        ...DEFAULT_CAMERA_TWEAKS,
        ...(parsed.cameraTweaks ?? {}),
      },
      realismMods: {
        ...DEFAULT_REALISM_MODS,
        ...(parsed.realismMods ?? {}),
      },
      inputBindings: {
        ...DEFAULT_INPUT_BINDINGS,
        ...(parsed.inputBindings ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedChampionship(): ChampionshipState | null {
  try {
    const raw = window.localStorage.getItem(CHAMPIONSHIP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ChampionshipState;
    if (!parsed || !parsed.config || !Array.isArray(parsed.config.calendar)) return null;
    return parsed;
  } catch {
    return null;
  }
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  sessionMode: 'quick_race',
  trackId: 'silvervale_gp',
  trackName: 'Silvervale GP',
  countdownLights: 0,
  lightsOutFlash: false,
  cameraMode: 'chase',
  mfdPage: 'radar',
  speedKmh: 0,
  gear: 1,
  rpm: 4200,
  maxRpm: 13200,
  throttle: 0,
  brake: 0,
  steerAngle: 0,
  drsAvailable: false,
  drsActive: false,
  ersPct: 100,
  ersActive: false,
  inSlipstream: false,
  tyreTempC: 86,
  tyreWearPct: 0,
  tyreGripPct: 100,
  tyreCompound: 'soft',
  wrongTyreAlert: 'none',
  fuelKg: 42,
  fuelCapacityKg: 50,
  fuelBurnPerLapKg: 1.65,
  fuelLapsRemaining: 25.4,
  activeSetup: { ...DEFAULT_TRACK_SETUPS.silvervale_gp },
  radarTargets: [],
  gamepadConnected: false,
  gamepadName: '',
  ffbTorque: 0,
  podiumCutsceneSec: 0,
  celebrationStage: 'none',
  celebrationSec: 0,
  cameraFlashOpacity: 0,
  slowMoActive: false,
  fastestLapDriver: null,
  driverOfTheDay: null,
  pitPhase: 'none',
  pitRequested: false,
  pitNextCompound: 'soft',
  pitServiceProgress: 0,
  pitStopsCompleted: 0,
  weatherCondition: 'dry',
  rainIntensity: 0,
  trackWetness: 0,
  damagePct: 0,
  frontWingDamaged: false,
  retiredCrash: false,
  engineTempC: 88,
  radioMessage: null,
  offTrack: false,
  wrongWay: false,
  currentLap: 1,
  totalLaps: 3,
  currentLapTimeMs: 0,
  bestLapTimeMs: null,
  lastLapTimeMs: null,
  currentLapInvalidated: false,
  trackLimitWarnings: 0,
  penaltySeconds: 0,
  penaltyNotice: null,
  sectorIndex: 0,
  sectorTimesMs: [null, null, null],
  playerPosition: 1,
  totalCars: 8,
  sessionRemainingSec: null,
  standings: [],
};

function detectGuideUrlTrigger(): { open: boolean; query: string } {
  if (typeof window === 'undefined') return { open: false, query: '' };
  const params = new URLSearchParams(window.location.search);
  const q = params.get('q') ?? '';
  const path = window.location.pathname.toLowerCase();
  const isApexLookup =
    q.toLowerCase().includes('apexracer') ||
    params.get('guide') === '1' ||
    path.includes('apexracer00');
  return {
    open: isApexLookup,
    query: q || (isApexLookup ? 'apexracer00' : ''),
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const scoredRoundRef = useRef<boolean>(false);
  const initialGuideTrigger = detectGuideUrlTrigger();

  const [settings, setSettings] = useState<RaceSettings>(() => loadSavedSettings());
  const [championship, setChampionship] = useState<ChampionshipState | null>(() => loadSavedChampionship());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<'none' | 'tracks' | 'garage' | 'driver' | 'settings' | 'championship'>('none');
  const [guideOpen, setGuideOpen] = useState<boolean>(initialGuideTrigger.open);
  const [guideInitialQuery] = useState<string>(initialGuideTrigger.query);
  const [shortcutTrigger, setShortcutTrigger] = useState<number>(0);
  const [showModePrompt, setShowModePrompt] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('podium') === '1' || initialGuideTrigger.open) {
      return false;
    }
    return !loadSavedSettings().hasSelectedExperienceMode;
  });
  const [loadingOverlay, setLoadingOverlay] = useState<LoadingOverlayState>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('podium') === '1' || initialGuideTrigger.open) {
      return null;
    }
    return { mode: 'boot' };
  });
  const [contextLost, setContextLost] = useState(false);
  const touchOverrideRef = useRef<boolean>(false);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isCoarse =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return (
      isCoarse ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth < 768 ||
      window.innerHeight < 540
    );
  });

  useEffect(() => {
    const syncTouchViewport = () => {
      if (touchOverrideRef.current) return;
      const isCoarse =
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      setTouchControlsEnabled(
        isCoarse ||
          navigator.maxTouchPoints > 0 ||
          window.innerWidth < 768 ||
          window.innerHeight < 540
      );
    };
    window.addEventListener('resize', syncTouchViewport);
    return () => window.removeEventListener('resize', syncTouchViewport);
  }, []);

  const persistChampionship = useCallback((next: ChampionshipState | null) => {
    setChampionship(next);
    try {
      if (next) {
        window.localStorage.setItem(CHAMPIONSHIP_STORAGE_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(CHAMPIONSHIP_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const pendingRaceRef = useRef<Extract<LoadingOverlayState, { mode: 'race' }> | null>(null);

  useEffect(() => {
    applyDynamicShortcutToDocument(loadShortcutPrefs());
  }, []);

  const handleStartRace = useCallback(
    (
      mode: RaceSessionMode,
      options?: ChampionshipState | null | { championship?: ChampionshipState | null; playerGridSlot?: number }
    ) => {
      setActiveModal('none');
      setGuideOpen(false);
      scoredRoundRef.current = false;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const resolvedChampionship =
        options && 'config' in options
          ? options
          : options && 'championship' in options
            ? (options.championship ?? null)
            : null;
      const playerGridSlot =
        options && !('config' in options) ? options.playerGridSlot : undefined;

      const roundIdx = resolvedChampionship?.completedRounds ?? 0;
      const targetTrackId =
        mode === 'championship' && resolvedChampionship?.active
          ? resolvedChampionship.config.calendar[roundIdx] ?? settings.trackId ?? 'silvervale_gp'
          : settings.trackId ?? 'silvervale_gp';

      const nextOverlay: Extract<LoadingOverlayState, { mode: 'race' }> = {
        mode: 'race',
        sessionMode: mode,
        trackId: targetTrackId,
        championship: resolvedChampionship,
        playerGridSlot,
      };
      pendingRaceRef.current = nextOverlay;
      setLoadingOverlay(nextOverlay);
    },
    [settings.trackId]
  );

  const handleLoadingComplete = useCallback(() => {
    const pending = pendingRaceRef.current;
    pendingRaceRef.current = null;
    setLoadingOverlay(null);
    if (pending) {
      engineRef.current?.startRace(pending.sessionMode, {
        championship: pending.championship,
        playerGridSlot: pending.playerGridSlot,
      });
    }
  }, []);

  const handleStartNewChampionship = useCallback(
    (config: ChampionshipConfig) => {
      const { team: playerTeam, driver: playerDriver } = resolvePlayerSelection(settings);
      const aiGrid = buildAiGridSelection(
        playerTeam.id,
        playerDriver.id,
        settings.useCustomDriver,
        7,
        config.fieldRule === 'rookies_only'
      );
      const participants: ChampionshipGridParticipant[] = [
        {
          driverId: playerDriver.id,
          code: playerDriver.code,
          name: playerDriver.name,
          teamShortName: playerTeam.shortName,
          teamColor: playerTeam.primaryColor,
          isPlayer: true,
        },
        ...aiGrid.map((e) => ({
          driverId: e.driver.id,
          code: e.driver.code,
          name: e.driver.name,
          teamShortName: e.team.shortName,
          teamColor: e.team.primaryColor,
          isPlayer: false,
        })),
      ];
      const nextState = createChampionshipState(config, participants);
      persistChampionship(nextState);
      handleStartRace('championship', nextState);
    },
    [settings, persistChampionship, handleStartRace]
  );

  const handleRaceNextChampionshipRound = useCallback(() => {
    if (!championship || !championship.active) return;
    handleStartRace('championship', championship);
  }, [championship, handleStartRace]);

  const handleDownloadTelemetry = useCallback(() => {
    const snap = engineRef.current?.getLastTelemetrySnapshot() ?? hud;
    const payload = {
      exportedAt: new Date().toISOString(),
      trackId: snap.trackId,
      trackName: snap.trackName,
      sessionMode: snap.sessionMode,
      setup: snap.activeSetup,
      telemetrySummary: {
        bestLapTimeMs: snap.bestLapTimeMs,
        lastLapTimeMs: snap.lastLapTimeMs,
        fuelRemainingKg: snap.fuelKg,
        fuelBurnPerLapKg: snap.fuelBurnPerLapKg,
        tyreCompound: snap.tyreCompound,
        tyreWearPct: snap.tyreWearPct,
        damagePct: snap.damagePct,
        penaltySeconds: snap.penaltySeconds,
        pitStopsCompleted: snap.pitStopsCompleted,
      },
      classification: snap.standings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-telemetry-${snap.trackId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [hud]);

  const handleSaveHighlight = useCallback(() => {
    const snap = engineRef.current?.getLastTelemetrySnapshot() ?? hud;
    const highlight = {
      savedAt: new Date().toISOString(),
      trackId: snap.trackId,
      trackName: snap.trackName,
      playerPosition: snap.retiredCrash ? 'DNF' : snap.playerPosition,
      podiumTop3: snap.standings.slice(0, 3),
      fastestLapDriver: snap.fastestLapDriver,
      driverOfTheDay: snap.driverOfTheDay,
      bestLapTimeMs: snap.bestLapTimeMs,
    };
    const blob = new Blob([JSON.stringify(highlight, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-highlight-${snap.trackId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [hud]);

  const handleCapturePhoto = useCallback(() => {
    const dataUrl = engineRef.current?.captureCleanScreenshotDataUrl();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `apex-podium-photo-${hud.trackId}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [hud.trackId]);

  // Mount Three.js engine once inside isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = loadSavedSettings();
    const engine = new GameEngine({
      container,
      initialSettings: initial,
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onContextLost: () => {
        setContextLost(true);
      },
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('podium') === '1') {
      engine.previewPodiumCutscene();
    } else if (params.get('autostart') === '1') {
      engine.startRace('quick_race');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Score finished championship race exactly once per finish transition
  useEffect(() => {
    if (hud.phase !== 'finished') {
      scoredRoundRef.current = false;
      return;
    }
    if (
      hud.sessionMode === 'championship' &&
      championship &&
      championship.active &&
      !scoredRoundRef.current &&
      hud.standings.length > 0
    ) {
      scoredRoundRef.current = true;
      const updated = scoreRaceIntoChampionship(championship, hud.standings);
      persistChampionship(updated);
    }
  }, [hud.phase, hud.sessionMode, hud.standings, championship, persistChampionship]);

  // Sync settings changes into live engine & localStorage without remounting canvas
  const handleUpdateSettings = useCallback((next: RaceSettings) => {
    setSettings(next);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    engineRef.current?.updateSettings(next);
  }, []);

  // Title screen Enter/Space start handshake (only when no modal or loading overlay is open)
  useEffect(() => {
    if (
      hud.phase !== 'title' ||
      activeModal !== 'none' ||
      showModePrompt ||
      guideOpen ||
      loadingOverlay !== null
    ) {
      return;
    }
    const onTitleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleStartRace('quick_race');
      }
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, [hud.phase, activeModal, showModePrompt, guideOpen, loadingOverlay, handleStartRace]);

  return (
    <div className="relative w-full h-full bg-[#090B10] overflow-hidden">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        data-testid="race-canvas-container"
        className="absolute inset-0 w-full h-full touch-none"
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B10] p-6 text-center">
          <div className="max-w-md bg-[#11151E] border border-white/15 rounded-lg p-6">
            <h2 className="font-display font-bold text-xl text-white uppercase">
              Graphics Context Interrupted
            </h2>
            <p className="text-sm text-slate-300 mt-2">
              Your browser reset the WebGL renderer. Reload to resume racing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-5 py-2.5 bg-[#E10600] text-white font-display font-bold text-sm uppercase rounded-md cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleOverlay
          settings={settings}
          activeChampionship={championship}
          shortcutTrigger={shortcutTrigger}
          onStartRace={(mode) => handleStartRace(mode)}
          onOpenChampionship={() => setActiveModal('championship')}
          onOpenTrackSelector={() => setActiveModal('tracks')}
          onOpenGarage={() => setActiveModal('garage')}
          onOpenDriverCreator={() => setActiveModal('driver')}
          onOpenSettings={() => setActiveModal('settings')}
          onOpenModeSelector={() => setShowModePrompt(true)}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {!loadingOverlay && hud.phase === 'title' && showModePrompt && (
        <StartupModeModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onConfirm={() => {
            handleUpdateSettings({ ...settings, hasSelectedExperienceMode: true });
            setShowModePrompt(false);
          }}
        />
      )}

      {loadingOverlay && (
        <LoadingScreen
          mode={loadingOverlay.mode}
          settings={settings}
          trackId={
            loadingOverlay.mode === 'race'
              ? loadingOverlay.trackId
              : settings.trackId ?? 'silvervale_gp'
          }
          sessionMode={loadingOverlay.mode === 'race' ? loadingOverlay.sessionMode : 'quick_race'}
          championship={loadingOverlay.mode === 'race' ? loadingOverlay.championship : null}
          onComplete={handleLoadingComplete}
        />
      )}

      {hud.phase === 'title' && activeModal === 'tracks' && (
        <TrackSelectorModal
          settings={settings}
          onSelectTrack={(trackId) => handleUpdateSettings({ ...settings, trackId })}
          onClose={() => setActiveModal('none')}
        />
      )}

      {hud.phase === 'title' && activeModal === 'championship' && (
        <ChampionshipModal
          championship={championship}
          onStartNewChampionship={handleStartNewChampionship}
          onRaceNextRound={handleRaceNextChampionshipRound}
          onResetChampionship={() => persistChampionship(null)}
          onClose={() => setActiveModal('none')}
        />
      )}

      {hud.phase === 'title' && activeModal === 'garage' && (
        <GarageModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onOpenDriverCreator={() => setActiveModal('driver')}
          onClose={() => setActiveModal('none')}
        />
      )}

      {hud.phase === 'title' && activeModal === 'driver' && (
        <DriverCreatorModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setActiveModal('none')}
        />
      )}

      {hud.phase === 'title' && activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onDetectGamepadBtn={() => engineRef.current?.detectGamepadButton() ?? null}
          onClose={() => setActiveModal('none')}
        />
      )}

      {(hud.phase === 'countdown' || hud.phase === 'racing') && (
        <RaceHud
          hud={hud}
          muted={settings.muted}
          showProximityRadar={settings.showProximityRadar ?? true}
          touchControlsEnabled={touchControlsEnabled}
          inputBindings={settings.inputBindings}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={() => {
            const nextMuted = engineRef.current?.toggleMute() ?? !settings.muted;
            handleUpdateSettings({ ...settings, muted: nextMuted });
          }}
          onToggleTouchControls={() => {
            touchOverrideRef.current = true;
            setTouchControlsEnabled((v) => !v);
          }}
          onTouchInputChange={(partial) => engineRef.current?.setTouchControls(partial)}
          onToggleDrs={() => engineRef.current?.toggleDrs()}
          onTogglePit={() => engineRef.current?.togglePitRequest()}
          onSelectPitCompound={(compound) => engineRef.current?.setNextPitCompound(compound)}
          onCycleMfd={() => engineRef.current?.cycleMfdPage()}
          onSelectMfdPage={(page) => engineRef.current?.setMfdPage(page)}
          onRestart={() => engineRef.current?.restartRace()}
          onPause={() => engineRef.current?.pauseRace()}
          onEndSession={() => engineRef.current?.endTimedSessionEarly()}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.resumeRace()}
          onRestart={() => engineRef.current?.restartRace()}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onExitToTitle={() => engineRef.current?.returnToTitle()}
          onEndSession={() => engineRef.current?.endTimedSessionEarly()}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {hud.phase === 'finished' && hud.celebrationStage !== 'victory_overlay' && (
        <CelebrationOverlay
          hud={hud}
          touchControlsEnabled={touchControlsEnabled}
          onTouchInputChange={(partial) => engineRef.current?.setTouchControls(partial)}
          onSkipToResults={() => engineRef.current?.skipCelebrationToOverlay()}
        />
      )}

      {hud.phase === 'finished' && hud.celebrationStage === 'victory_overlay' && (
        <ResultsModal
          hud={hud}
          championship={championship}
          onPlayAgain={() => engineRef.current?.restartRace()}
          onExitToTitle={() => engineRef.current?.returnToTitle()}
          onReplayPodium={() => engineRef.current?.replayPodiumCutscene()}
          onSelectPhotoCamera={(preset) => engineRef.current?.setPodiumPhotoCamera(preset)}
          onCapturePhoto={handleCapturePhoto}
          onSaveHighlight={handleSaveHighlight}
          onDownloadTelemetry={handleDownloadTelemetry}
          onNextChampionshipRound={handleRaceNextChampionshipRound}
          onStartQualifying={() => handleStartRace('qualifying')}
          onStartRaceFromGrid={(gridSlot) =>
            handleStartRace('quick_race', { playerGridSlot: gridSlot })
          }
        />
      )}

      {guideOpen && (
        <ApexGuideModal
          initialQuery={guideInitialQuery}
          onStartFreePractice={() => handleStartRace('free_practice')}
          onStartQualifying={() => handleStartRace('qualifying')}
          onStartQuickRace={() => handleStartRace('quick_race')}
          onOpenGarage={() => setActiveModal('garage')}
          onOpenShortcutCustomizer={() => setShortcutTrigger((n) => n + 1)}
          onClose={() => setGuideOpen(false)}
        />
      )}
    </div>
  );
}
