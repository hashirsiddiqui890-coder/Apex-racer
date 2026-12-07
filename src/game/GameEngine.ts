import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  buildAiGridSelection,
  DEFAULT_CAMERA_TWEAKS,
  DEFAULT_INPUT_BINDINGS,
  DEFAULT_REALISM_MODS,
  DEFAULT_TRACK_SETUPS,
  resolvePlayerSelection,
  ROSTER_2026,
} from '../data/roster2026';
import { computeAiInput, type AiAgentMeta } from './ai';
import { RacingAudioEngine } from './audio';
import { createFormulaCarMesh, type FormulaCarRig } from './carModel';
import { computePlayerGridSlot } from './championship';
import {
  applyCameraOrbitDelta,
  computeAspectAwareFov,
  computeAspectDistanceMultiplier,
  HardwareInputController,
  mergeDrivingInputs,
  type TouchControlState,
} from './input';
import {
  createCarPhysicsState,
  resolveCarCollisions,
  stepCarPhysics,
  type CarInput,
  type CarPhysicsState,
} from './physics';
import {
  buildSortedStandings,
  computeCelebrationStage,
  computeRaceAwards,
  finalizeTimedSessionCars,
  finalizeUnfinishedCars,
  type DriverMetaLookup,
} from './raceState';
import { createSkyReflectionTexture } from './textures';
import {
  computeGridTransform,
  getCircuitById,
  getPitStallProgress,
  PIT_LANE_CONFIG,
  sampleTrackAtProgress,
  type TrackDefinition,
} from './track';
import { buildTrackScene, type PitStallTeamConfig, type TrackSceneHandle } from './trackScene';
import {
  createRandomWeatherSchedule,
  evaluateWeatherSchedule,
  type WeatherSchedule,
} from './weather';
import type {
  CameraMode,
  CarSetupProfile,
  CelebrationStage,
  ChampionshipState,
  GamePhase,
  HudSnapshot,
  MfdPage,
  PenaltyAlert,
  PodiumPhotoCamera,
  RaceSessionMode,
  RaceSettings,
  RadarCarTarget,
  TrackBiome,
  TrackId,
  TyreCompound,
  WeatherCondition,
  WeatherMode,
} from './types';

// Zero-GC scratch vectors
const _vPos = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vFwd = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);

const CAMERA_MODES: CameraMode[] = ['chase', 'cockpit', 'tcam', 'nose', 'broadcast'];

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface CarEntity {
  physics: CarPhysicsState;
  rig: FormulaCarRig;
  pitStallIndex: number;
  teamColors: PitStallTeamConfig;
  aiMeta?: AiAgentMeta;
  hasPrevSkid: boolean;
  prevRearLeftX: number;
  prevRearLeftZ: number;
  prevRearRightX: number;
  prevRearRightZ: number;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale0: number;
  colorHex: number;
  streak: boolean;
}

const MAX_PARTICLES = 120;
const MAX_SKIDMARKS = 960;
const _pDummy = new THREE.Object3D();
const _pCol = new THREE.Color();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private baseSunIntensity = 2.25;
  private activeTrackId: TrackId;
  private activeTrack: TrackDefinition;
  private trackScene: TrackSceneHandle;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private skyReflectionTex: THREE.CanvasTexture;
  private audio = new RacingAudioEngine();
  private hardwareInput = new HardwareInputController();
  private telemetryChannel: BroadcastChannel | null = null;
  private lastHudSnapshot: HudSnapshot | null = null;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private settings: RaceSettings;
  private phase: GamePhase = 'title';
  private sessionMode: RaceSessionMode = 'quick_race';
  private cameraMode: CameraMode = 'chase';
  private mfdPage: MfdPage = 'radar';
  private activeChampionship: ChampionshipState | null = null;
  private activeRaceLaps = 3;
  private activeRaceWeatherOverride: WeatherMode | null = null;
  private sessionRemainingSec: number | null = null;
  private lastQualifiedGridSlot: number | null = null;

  private showcaseRig: FormulaCarRig;
  private showcaseAngle = -2.55;
  private cars: CarEntity[] = [];
  private carPhysicsList: CarPhysicsState[] = [];
  private metaMap = new Map<string, DriverMetaLookup>();

  private particleInst: THREE.InstancedMesh;
  private particleGeo: THREE.BufferGeometry;
  private particleMat: THREE.MeshBasicMaterial;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  private skidInst: THREE.InstancedMesh;
  private skidGeo: THREE.BufferGeometry;
  private skidMat: THREE.MeshBasicMaterial;
  private skidCursor = 0;
  private skidFilled = 0;

  private elapsedSec = 0;
  private podiumCutsceneSec = 0;
  private celebrationSec = 0;
  private slowMoTimer = 0;
  private cameraFlashOpacity = 0;
  private skipToVictoryOverlay = false;
  private photoCamMode: PodiumPhotoCamera = 'auto';
  private prevCelebrationStage: CelebrationStage = 'none';
  private fireworkAudioTimer = 0;
  private champagneAudioFired = false;
  private parcFermeStaged = false;
  private parcFermeSlots: Array<{ x: number; z: number; yaw: number }> = [];
  private countdownStartMs = 0;
  private countdownTimer = 0;
  private countdownLights = 0; // 0..5, -1 when lights out
  private lightsOutFlashTimer = 0;
  private penaltyNotice: PenaltyAlert | null = null;
  private penaltyNoticeTimer = 0;
  private radioMessage: { text: string; urgent: boolean } | null = null;
  private radioMessageTimer = 0;
  private prevDrsActive = false;
  private prevDrsAvailable = false;
  private prevLap = 1;
  private prevFrontWingDamaged = false;
  private prevFuelLowWarned = false;
  private pitGunTimer = 0;
  private cameraTrauma = 0;
  private latestImpactIntensity = 0;
  private lastBroadcastAnchorProgress = -1;
  private broadcastCamPos = new THREE.Vector3();

  private gamepadConnected = false;
  private gamepadName = '';

  private rainIntensity = 0;
  private trackWetness = 0;
  private weatherCondition: WeatherCondition = 'dry';
  private lastWeatherStage: WeatherCondition = 'dry';
  private weatherRaceTimerSec = 0;
  private weatherSchedule: WeatherSchedule = createRandomWeatherSchedule();
  private playerCallsign = 'Max';
  private drySkyColor = new THREE.Color(0xc3d8ec);
  private wetSkyColor = new THREE.Color(0x64748b);
  private stormSkyColor = new THREE.Color(0x3f4c5e);
  private tmpSkyColor = new THREE.Color();
  private baseFogDensity = 0.00036;
  private rainFogDensityBoost = 0.00076;

  private keysHeld = new Set<string>();
  private shiftUpPending = false;
  private shiftDownPending = false;
  private drsRequested = false;
  private touchControl: TouchControlState = { throttle: 0, brake: 0, steer: 0, ersHeld: false };

  private dragPointerId: number | null = null;
  private dragTouchId: number | null = null;
  private dragLastX = 0;
  private dragLastY = 0;
  private lastCanvasTapMs = 0;
  private cameraOrbitYaw = 0;
  private cameraOrbitPitch = 0;
  private cameraOrbitIdleSec = 0;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private onContextLostCallback?: () => void;

  private frameId = 0;
  private lastFrameTime = 0;
  private hudThrottleAccum = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  private camCurrentPos = new THREE.Vector3(0, 4, -10);
  private camCurrentLook = new THREE.Vector3(0, 1, 0);
  private camInitialized = false;

  constructor(params: {
    container: HTMLElement;
    initialSettings: RaceSettings;
    onHudUpdate: (hud: HudSnapshot) => void;
    onContextLost?: () => void;
  }) {
    this.container = params.container;
    this.settings = { ...params.initialSettings };
    this.onHudUpdate = params.onHudUpdate;
    this.onContextLostCallback = params.onContextLost;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyQualitySettings(this.settings.graphicsQuality);

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height);
    this.container.appendChild(this.renderer.domElement);
    this.maxAnisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7ba7d2);
    this.scene.fog = new THREE.FogExp2(0x7ba7d2, 0.00022);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.15, 4800);

    this.activeTrackId = this.settings.trackId ?? 'silvervale_gp';
    this.activeTrack = getCircuitById(this.activeTrackId);
    this.activeRaceLaps = this.settings.totalLaps;

    // Photorealistic outdoor GP sky + sun reflection environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.skyReflectionTex = createSkyReflectionTexture(this.activeTrack.biome);
    this.envRenderTarget = pmrem.fromEquirectangular(this.skyReflectionTex);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4837, 0.92);
    this.scene.add(this.hemiLight);

    const initialShadowSize =
      !this.isSoftwareGl && this.settings.graphicsQuality === 'ultra' ? 2048 : 1024;
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.25);
    this.sunLight.position.set(110, 140, 80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(initialShadowSize, initialShadowSize);
    this.sunLight.shadow.radius = 1.6;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    this.rimLight.position.set(-90, 60, -100);
    this.scene.add(this.rimLight);

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.telemetryChannel = new BroadcastChannel('apex_formula_telemetry');
      } catch {
        this.telemetryChannel = null;
      }
    }

    // Build Circuit + Stadium Grandstands + Rolling Terrain
    this.trackScene = buildTrackScene(this.activeTrack, {
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: this.maxAnisotropy,
    });
    this.scene.add(this.trackScene.group);
    this.applyTrackBiomeLighting(this.activeTrack.biome, false);
    this.rebuildPostProcessing(width, height);

    // Zero-GC Pooled Particle System (tyre smoke, off-track dust, directional titanium sparks)
    this.particleGeo = new THREE.IcosahedronGeometry(0.18, 0);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.particleInst = new THREE.InstancedMesh(this.particleGeo, this.particleMat, MAX_PARTICLES);
    this.particleInst.frustumCulled = false;
    this.particleInst.count = 0;
    this.scene.add(this.particleInst);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.4,
        scale0: 1,
        colorHex: 0xd1d5db,
        streak: false,
      });
    }

    // Dynamic Ring-Buffered Road Tire Skidmarks
    this.skidGeo = new THREE.PlaneGeometry(0.31, 1.0);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.skidInst = new THREE.InstancedMesh(this.skidGeo, this.skidMat, MAX_SKIDMARKS);
    this.skidInst.frustumCulled = false;
    this.skidInst.count = 0;
    this.scene.add(this.skidInst);

    // Build Showcase Hero Car for Main Menu
    const { team, driver } = resolvePlayerSelection(this.settings);
    this.showcaseRig = createFormulaCarMesh({
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      accentColor: team.accentColor,
      helmetColor: driver.helmetPrimary,
      helmetAccent: driver.helmetAccent,
      visorColor: driver.visorColor,
      suitPrimary: driver.suitPrimary,
      number: driver.number,
      tyreCompound: this.settings.tyreCompound,
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: this.maxAnisotropy,
    });
    const gridSpot = computeGridTransform(this.activeTrack, 0);
    this.showcaseRig.root.position.set(gridSpot.x + 2.7, 0, gridSpot.z);
    this.showcaseRig.root.rotation.y = gridSpot.heading;
    this.scene.add(this.showcaseRig.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.addEventListener('touchstart', this.handleCanvasTouchStart, { passive: false });
    this.renderer.domElement.addEventListener('touchmove', this.handleCanvasTouchMove, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.handleCanvasTouchEnd, { passive: true });
    this.renderer.domElement.addEventListener('touchcancel', this.handleCanvasTouchEnd, { passive: true });
    window.addEventListener('pointermove', this.handleCanvasPointerMove);
    window.addEventListener('pointerup', this.handleCanvasPointerUp);
    window.addEventListener('pointercancel', this.handleCanvasPointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerdown', this.handleUserGesture, { once: true });
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.audio.setMuted(this.settings.muted);
    this.syncTitlePitStalls(team);
    this.updateWeatherState(0, true);
    this.updateTitleShowcase(0);
    this.syncBodyState('title');
    this.emitHudSnapshot();

    this.lastFrameTime = performance.now();
    this.scheduleNextTick();
  }

  private applyQualitySettings(quality: RaceSettings['graphicsQuality']) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    let targetShadowSize = 1024;
    switch (quality) {
      case 'low':
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        break;
      case 'medium':
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = true;
        targetShadowSize = 1024;
        break;
      case 'high':
        this.renderer.setPixelRatio(Math.min(dpr, 1.15));
        this.renderer.shadowMap.enabled = true;
        targetShadowSize = 1024;
        break;
      case 'ultra':
        this.renderer.setPixelRatio(Math.min(dpr, 1.35));
        this.renderer.shadowMap.enabled = true;
        targetShadowSize = 2048;
        break;
    }
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight && this.sunLight.shadow.mapSize.width !== targetShadowSize) {
      this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public updateSettings(next: RaceSettings) {
    const qualityChanged = next.graphicsQuality !== this.settings.graphicsQuality;
    const weatherChanged = next.weatherMode !== this.settings.weatherMode;
    const trackChanged = next.trackId !== this.activeTrackId;
    this.settings = { ...next };
    this.audio.setMuted(next.muted);

    if (trackChanged && this.phase === 'title') {
      this.setActiveTrack(next.trackId);
    }

    if (weatherChanged) {
      this.updateWeatherState(0, this.phase === 'title');
    }

    if (qualityChanged) {
      this.applyQualitySettings(next.graphicsQuality);
      const width = Math.max(1, this.container.clientWidth);
      const height = Math.max(1, this.container.clientHeight);
      this.rebuildPostProcessing(width, height);
      this.handleResize();
    }

    const { team, driver } = resolvePlayerSelection(next);
    this.showcaseRig.updateAppearance({
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      accentColor: team.accentColor,
      helmetColor: driver.helmetPrimary,
      helmetAccent: driver.helmetAccent,
      visorColor: driver.visorColor,
      suitPrimary: driver.suitPrimary,
      number: driver.number,
      tyreCompound: next.tyreCompound,
    });
    if (this.phase === 'title') {
      this.syncTitlePitStalls(team);
    }
  }

  private applyTrackBiomeLighting(biome: TrackBiome, rebuildEnv: boolean) {
    if (biome === 'city_night') {
      this.drySkyColor.setHex(0x0a1224);
      this.wetSkyColor.setHex(0x070d1b);
      this.stormSkyColor.setHex(0x050811);
      this.baseFogDensity = 0.00022;
      this.rainFogDensityBoost = 0.00034;
      this.hemiLight.color.setHex(0x93c5fd);
      this.hemiLight.groundColor.setHex(0x1f2937);
      this.hemiLight.intensity = 0.96;
      this.sunLight.color.setHex(0xfff4d6);
      this.baseSunIntensity = 1.75;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.85;
      this.renderer.toneMappingExposure = 1.08;
    } else if (biome === 'desert_night') {
      this.drySkyColor.setHex(0x111626);
      this.wetSkyColor.setHex(0x0c101d);
      this.stormSkyColor.setHex(0x070a12);
      this.baseFogDensity = 0.00024;
      this.rainFogDensityBoost = 0.00034;
      this.hemiLight.color.setHex(0xfef3c7);
      this.hemiLight.groundColor.setHex(0x3b2f24);
      this.hemiLight.intensity = 0.98;
      this.sunLight.color.setHex(0xffe7b8);
      this.baseSunIntensity = 1.82;
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 0.8;
      this.renderer.toneMappingExposure = 1.08;
    } else if (biome === 'sunset' || biome === 'harbor') {
      this.drySkyColor.setHex(biome === 'harbor' ? 0x87a8c9 : 0xc88a64);
      this.wetSkyColor.setHex(0x586272);
      this.stormSkyColor.setHex(0x373f4d);
      this.baseFogDensity = 0.00024;
      this.rainFogDensityBoost = 0.00050;
      this.hemiLight.color.setHex(0xfde68a);
      this.hemiLight.groundColor.setHex(0x4a4035);
      this.hemiLight.intensity = 0.86;
      this.sunLight.color.setHex(0xffd49e);
      this.baseSunIntensity = 2.02;
      this.rimLight.color.setHex(0x7dd3fc);
      this.rimLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 0.98;
    } else if (biome === 'alpine') {
      this.drySkyColor.setHex(0x7db0dd);
      this.wetSkyColor.setHex(0x566a7f);
      this.stormSkyColor.setHex(0x354354);
      this.baseFogDensity = 0.00018;
      this.rainFogDensityBoost = 0.00048;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x3e4f40);
      this.hemiLight.intensity = 0.84;
      this.sunLight.color.setHex(0xfff7e6);
      this.baseSunIntensity = 1.98;
      this.rimLight.color.setHex(0xbae6fd);
      this.rimLight.intensity = 0.58;
      this.renderer.toneMappingExposure = 0.95;
    } else {
      this.drySkyColor.setHex(0x7ba7d2);
      this.wetSkyColor.setHex(0x546578);
      this.stormSkyColor.setHex(0x364150);
      this.baseFogDensity = 0.00022;
      this.rainFogDensityBoost = 0.00052;
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x344030);
      this.hemiLight.intensity = 0.82;
      this.sunLight.color.setHex(0xfff1d6);
      this.baseSunIntensity = 1.94;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 0.96;
    }

    if (this.bloomPass) {
      this.bloomPass.strength =
        biome === 'city_night' || biome === 'desert_night'
          ? 0.28
          : biome === 'sunset' || biome === 'harbor'
            ? 0.22
            : 0.18;
    }

    if (rebuildEnv && !this.disposed) {
      const nextTex = createSkyReflectionTexture(biome);
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const nextTarget = pmrem.fromEquirectangular(nextTex);
      pmrem.dispose();
      this.scene.environment = nextTarget.texture;
      this.envRenderTarget.dispose();
      this.skyReflectionTex.dispose();
      this.envRenderTarget = nextTarget;
      this.skyReflectionTex = nextTex;
    }

    this.updateWeatherState(0, true);
  }

  private rebuildPostProcessing(width: number, height: number) {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
    const usePost = !this.isSoftwareGl && this.settings.graphicsQuality === 'ultra';
    if (!usePost) return;

    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
      0.2,
      0.28,
      0.94
    );
    composer.addPass(bloomPass);
    bloomPass.setSize(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)));
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.bloomPass = bloomPass;
  }

  private renderScene() {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private setActiveTrack(trackId: TrackId) {
    if (this.activeTrackId === trackId) return;
    this.activeTrackId = trackId;
    this.activeTrack = getCircuitById(trackId);
    this.scene.remove(this.trackScene.group);
    this.trackScene.dispose();
    this.trackScene = buildTrackScene(this.activeTrack, {
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: this.maxAnisotropy,
    });
    this.scene.add(this.trackScene.group);
    this.applyTrackBiomeLighting(this.activeTrack.biome, true);
    const gridSpot = computeGridTransform(this.activeTrack, 0);
    this.showcaseRig.root.position.set(gridSpot.x + 2.7, 0, gridSpot.z);
    this.showcaseRig.root.rotation.y = gridSpot.heading;
    const { team } = resolvePlayerSelection(this.settings);
    this.syncTitlePitStalls(team);
  }

  private getActiveSetup(): CarSetupProfile {
    return (
      this.settings.trackSetups?.[this.activeTrackId] ??
      DEFAULT_TRACK_SETUPS[this.activeTrackId] ??
      DEFAULT_TRACK_SETUPS.silvervale_gp
    );
  }

  private syncTitlePitStalls(playerTeam: {
    id: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
  }) {
    const otherTeams = ROSTER_2026.filter((t) => t.id !== playerTeam.id);
    const otherStalls = [0, 1, 2, 3, 4, 6, 7];
    const stalls: PitStallTeamConfig[] = [
      {
        stallIndex: 5,
        primaryColor: playerTeam.primaryColor,
        secondaryColor: playerTeam.secondaryColor,
        accentColor: playerTeam.accentColor,
      },
    ];
    otherStalls.forEach((stallIdx, i) => {
      const t = otherTeams[i % otherTeams.length];
      stalls.push({
        stallIndex: stallIdx,
        primaryColor: t.primaryColor,
        secondaryColor: t.secondaryColor,
        accentColor: t.accentColor,
      });
    });
    this.trackScene.configurePitStalls(stalls);
    this.trackScene.updatePitBoxVisuals(false, 0, this.settings.tyreCompound, stalls[0]);
  }

  private isTimedSession(): boolean {
    return this.sessionMode === 'free_practice' || this.sessionMode === 'qualifying';
  }

  public getLastQualifiedGridSlot(): number | null {
    return this.lastQualifiedGridSlot;
  }

  public startRace(
    mode: RaceSessionMode,
    options?: { championship?: ChampionshipState | null; playerGridSlot?: number }
  ) {
    this.sessionMode = mode;
    this.activeChampionship = mode === 'championship' ? (options?.championship ?? null) : null;

    const champTrack = this.activeChampionship
      ? this.activeChampionship.config.calendar[this.activeChampionship.roundIndex]
      : undefined;
    const targetTrackId = champTrack ?? this.settings.trackId ?? 'silvervale_gp';
    this.setActiveTrack(targetTrackId);

    this.activeRaceLaps =
      mode === 'time_trial' || mode === 'free_practice'
        ? 0
        : mode === 'qualifying'
          ? 3
          : this.activeChampionship
            ? this.activeChampionship.config.lapsPerRace
            : this.settings.totalLaps;

    this.sessionRemainingSec =
      mode === 'free_practice' ? 300 : mode === 'qualifying' ? 180 : null;

    this.activeRaceWeatherOverride = this.activeChampionship
      ? this.activeChampionship.config.weatherRule === 'wet_challenge'
        ? 'rain'
        : this.activeChampionship.config.weatherRule === 'dry_only'
          ? 'clear'
          : 'dynamic'
      : null;

    this.clearRaceCars();
    this.showcaseRig.root.visible = false;
    this.keysHeld.clear();
    this.drsRequested = false;

    const { team: playerTeam, driver: playerDriver } = resolvePlayerSelection(this.settings);
    this.playerCallsign = playerDriver.name.split(' ')[0] || playerDriver.code;

    const totalCars = mode === 'time_trial' ? 1 : 8;
    const playerSlot =
      mode === 'time_trial' || mode === 'free_practice' || mode === 'qualifying'
        ? 0
        : mode === 'quick_race' && typeof options?.playerGridSlot === 'number'
          ? Math.max(0, Math.min(totalCars - 1, Math.round(options.playerGridSlot)))
          : this.activeChampionship
            ? computePlayerGridSlot(this.activeChampionship, totalCars)
            : 4;
    const rookiesOnly = this.activeChampionship?.config.fieldRule === 'rookies_only';
    const aiSelections =
      mode === 'time_trial'
        ? []
        : buildAiGridSelection(
            playerTeam.id,
            playerDriver.id,
            this.settings.useCustomDriver,
            totalCars - 1,
            rookiesOnly
          );

    const effectiveWeather = this.activeRaceWeatherOverride ?? this.settings.weatherMode;
    const activeSetup = this.getActiveSetup();

    const aiStallPool = [0, 1, 2, 3, 4, 6, 7];
    const configuredStalls: PitStallTeamConfig[] = [];

    let aiCursor = 0;
    for (let slot = 0; slot < totalCars; slot++) {
      const isPlayer = slot === playerSlot;
      const entry = isPlayer
        ? { team: playerTeam, driver: playerDriver }
        : aiSelections[aiCursor];
      const pitStallIndex = isPlayer ? 5 : aiStallPool[aiCursor % aiStallPool.length];
      if (!isPlayer) aiCursor++;

      const teamColors: PitStallTeamConfig = {
        stallIndex: pitStallIndex,
        primaryColor: entry.team.primaryColor,
        secondaryColor: entry.team.secondaryColor,
        accentColor: entry.team.accentColor,
      };
      configuredStalls.push(teamColors);

      const isRollingTimed = mode === 'free_practice' || mode === 'qualifying';
      const tf = computeGridTransform(this.activeTrack, slot);
      const rollingT = (0.01 - slot * 0.1 + 1) % 1;
      const rollingSample = isRollingTimed
        ? sampleTrackAtProgress(this.activeTrack, rollingT)
        : this.activeTrack.samples[tf.sampleIndex];
      const rollingLat = slot % 2 === 0 ? -1.8 : 1.8;
      const spawnX = isRollingTimed ? rollingSample.x + rollingSample.nx * rollingLat : tf.x;
      const spawnZ = isRollingTimed ? rollingSample.z + rollingSample.nz * rollingLat : tf.z;
      const spawnYaw = isRollingTimed
        ? Math.atan2(rollingSample.tx, rollingSample.tz)
        : tf.heading;
      const id = isPlayer ? 'player' : `ai_${slot}_${entry.driver.id}`;

      const physics = createCarPhysicsState({
        id,
        isPlayer,
        x: spawnX,
        z: spawnZ,
        yaw: spawnYaw,
        sampleIndex: rollingSample.index,
        trackProgress: rollingSample.t,
        pitBoxTargetT: getPitStallProgress(this.activeTrack, pitStallIndex),
        fuelLoadKg: isPlayer
          ? mode === 'qualifying'
            ? Math.min(22, activeSetup.fuelLoadKg)
            : activeSetup.fuelLoadKg
          : mode === 'qualifying'
            ? 16
            : 42,
        tyreCompound: isPlayer
          ? effectiveWeather === 'rain' &&
            this.settings.tyreCompound !== 'inter' &&
            this.settings.tyreCompound !== 'wet'
            ? 'wet'
            : this.settings.tyreCompound
          : effectiveWeather === 'rain'
            ? 'wet'
            : mode === 'qualifying'
              ? 'soft'
              : 'medium',
        performanceMultiplier: 0.99 + (entry.team.performanceRating - 0.9) * 0.25,
      });
      if (isRollingTimed) {
        const rollingSpeed = mode === 'qualifying' ? 46 : 40;
        physics.vx = Math.sin(spawnYaw) * rollingSpeed;
        physics.vz = Math.cos(spawnYaw) * rollingSpeed;
        physics.speedMs = rollingSpeed;
        physics.gear = 4;
        physics.rpm = 10200;
      }

      const rig = createFormulaCarMesh({
        primaryColor: entry.team.primaryColor,
        secondaryColor: entry.team.secondaryColor,
        accentColor: entry.team.accentColor,
        helmetColor: entry.driver.helmetPrimary,
        helmetAccent: entry.driver.helmetAccent,
        visorColor: entry.driver.visorColor,
        suitPrimary: entry.driver.suitPrimary,
        number: entry.driver.number,
        tyreCompound: physics.tyreCompound,
        isSoftwareGl: this.isSoftwareGl,
        maxAnisotropy: this.maxAnisotropy,
        isPlayerCar: isPlayer,
      });
      rig.root.position.set(physics.x, 0, physics.z);
      rig.root.rotation.y = physics.yaw;
      this.scene.add(rig.root);

      this.metaMap.set(id, {
        id,
        code: entry.driver.code,
        name: entry.driver.name,
        teamShortName: entry.team.shortName,
        teamColor: entry.team.primaryColor,
        helmetColor: entry.driver.helmetPrimary,
        helmetAccent: entry.driver.helmetAccent,
        suitColor: entry.driver.suitPrimary ?? entry.team.primaryColor,
        number: entry.driver.number,
        gridPosition: slot + 1,
      });

      const entity: CarEntity = {
        physics,
        rig,
        pitStallIndex,
        teamColors,
        hasPrevSkid: false,
        prevRearLeftX: 0,
        prevRearLeftZ: 0,
        prevRearRightX: 0,
        prevRearRightZ: 0,
      };
      if (!isPlayer) {
        entity.aiMeta = {
          id,
          skillRating: entry.driver.skillRating,
          aggression: entry.driver.aggression,
          preferredLane: slot % 2 === 0 ? -1.8 : 1.8,
          laneOffsetCurrent: slot % 2 === 0 ? -2.7 : 2.7,
        };
      }
      this.cars.push(entity);
      this.carPhysicsList.push(physics);
    }

    if (configuredStalls.length < 8) {
      const otherTeams = ROSTER_2026.filter((t) => t.id !== playerTeam.id);
      aiStallPool.forEach((stallIdx, i) => {
        const t = otherTeams[i % otherTeams.length];
        configuredStalls.push({
          stallIndex: stallIdx,
          primaryColor: t.primaryColor,
          secondaryColor: t.secondaryColor,
          accentColor: t.accentColor,
        });
      });
    }
    this.trackScene.configurePitStalls(configuredStalls);
    const playerEnt = this.getPlayerEntity();
    if (playerEnt) {
      this.trackScene.updatePitBoxVisuals(
        false,
        0,
        playerEnt.physics.pitNextCompound,
        playerEnt.teamColors
      );
    }

    this.camInitialized = false;
    this.podiumCutsceneSec = 0;
    this.celebrationSec = 0;
    this.slowMoTimer = 0;
    this.cameraFlashOpacity = 0;
    this.skipToVictoryOverlay = false;
    this.photoCamMode = 'auto';
    this.prevCelebrationStage = 'none';
    this.fireworkAudioTimer = 0;
    this.champagneAudioFired = false;
    this.parcFermeStaged = false;
    this.parcFermeSlots = [];
    this.lastBroadcastAnchorProgress = -1;
    this.cameraTrauma = 0;
    this.latestImpactIntensity = 0;
    this.penaltyNotice = null;
    this.penaltyNoticeTimer = 0;
    this.radioMessage = null;
    this.radioMessageTimer = 0;
    this.prevDrsActive = false;
    this.prevDrsAvailable = false;
    this.prevLap = 1;
    this.prevFrontWingDamaged = false;
    this.prevFuelLowWarned = false;
    this.audio.stopSpeech();
    this.audio.resetEngineerCooldowns();
    this.weatherRaceTimerSec = 0;
    this.lastWeatherStage = 'dry';
    this.weatherSchedule = createRandomWeatherSchedule();
    this.trackScene.updatePodiumVisuals(false, 0, []);
    this.updateWeatherState(0, true);

    if (mode === 'time_trial' || mode === 'free_practice' || mode === 'qualifying') {
      this.phase = 'racing';
      this.countdownLights = -1;
      this.lightsOutFlashTimer = 0;
      this.setStartGantryLights(0);
      if (mode === 'free_practice') {
        this.triggerEngineerRadio(
          'fp1_green',
          `Green flag for Free Practice, ${this.playerCallsign}. Warm the tyres and dial in your setup.`,
          `Green flag for Free Practice, ${this.playerCallsign}. Test your balance and tyre life.`,
          { cooldownSec: 8 }
        );
      } else if (mode === 'qualifying') {
        this.triggerEngineerRadio(
          'quali_green',
          `Qualifying is green, ${this.playerCallsign}! Push for Pole — keep all wheels inside the white lines.`,
          `Green flag for Qualifying, ${this.playerCallsign}. Give it everything for Pole Position.`,
          { urgent: true, cooldownSec: 8 }
        );
      }
    } else {
      this.phase = 'countdown';
      this.countdownStartMs = performance.now();
      this.countdownTimer = 0;
      this.countdownLights = 0;
      this.lightsOutFlashTimer = 0;
      this.setStartGantryLights(0);
    }

    this.syncBodyState('playing');
    this.emitHudSnapshot();
  }

  public endTimedSessionEarly() {
    if (!this.isTimedSession()) return;
    if (this.phase === 'racing' || this.phase === 'paused') {
      this.beginFinishCelebration(false);
    }
  }

  public pauseRace() {
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.phase = 'paused';
      this.keysHeld.clear();
      this.audio.stopSpeech();
      this.audio.updateEngine({
        active: false,
        rpm: 4200,
        throttle: 0,
        lateralSlip: 0,
        onKerb: false,
        speedMs: 0,
      });
      this.syncBodyState('paused');
      this.emitHudSnapshot();
    }
  }

  public resumeRace() {
    if (this.phase === 'paused') {
      this.audio.unlock();
      if (this.countdownLights >= 0) {
        this.countdownStartMs = performance.now() - this.countdownTimer * 1000;
        this.phase = 'countdown';
      } else {
        this.phase = 'racing';
      }
      this.syncBodyState('playing');
      this.emitHudSnapshot();
    }
  }

  public restartRace() {
    this.startRace(this.sessionMode, { championship: this.activeChampionship });
  }

  public replayPodiumCutscene() {
    finalizeUnfinishedCars(
      this.cars.map((c) => c.physics),
      this.activeTrack.totalLength,
      this.activeRaceLaps
    );
    this.parcFermeStaged = true;
    this.stageTop3InParcFerme(true);
    this.celebrationSec = 11.0;
    this.podiumCutsceneSec = 0;
    this.skipToVictoryOverlay = false;
    this.photoCamMode = 'auto';
    this.champagneAudioFired = false;
    this.camInitialized = false;
    this.emitHudSnapshot();
  }

  public skipCelebrationToOverlay() {
    if (this.phase !== 'finished') return;
    finalizeUnfinishedCars(
      this.cars.map((c) => c.physics),
      this.activeTrack.totalLength,
      this.activeRaceLaps
    );
    this.parcFermeStaged = true;
    this.stageTop3InParcFerme(true);
    this.skipToVictoryOverlay = true;
    this.celebrationSec = Math.max(this.celebrationSec, 15.8);
    this.podiumCutsceneSec = Math.max(0, this.celebrationSec - 11.0);
    this.slowMoTimer = 0;
    this.cameraFlashOpacity = 0;
    this.camInitialized = false;
    this.emitHudSnapshot();
  }

  public setPodiumPhotoCamera(preset: PodiumPhotoCamera) {
    this.photoCamMode = preset;
    this.cameraOrbitYaw = 0;
    this.cameraOrbitPitch = 0;
    this.camInitialized = false;
  }

  public setTouchControls(partial: Partial<TouchControlState>) {
    if (partial.throttle !== undefined) {
      this.touchControl.throttle = Math.max(0, Math.min(1, partial.throttle));
    }
    if (partial.brake !== undefined) {
      this.touchControl.brake = Math.max(0, Math.min(1, partial.brake));
    }
    if (partial.steer !== undefined) {
      this.touchControl.steer = Math.max(-1, Math.min(1, partial.steer));
    }
    if (partial.ersHeld !== undefined) {
      this.touchControl.ersHeld = partial.ersHeld;
    }
  }

  public toggleDrs() {
    if (this.phase !== 'racing' && this.phase !== 'countdown') return;
    this.drsRequested = !this.drsRequested;
    this.emitHudSnapshot();
  }

  public resetCameraOrbit() {
    this.cameraOrbitYaw = 0;
    this.cameraOrbitPitch = 0;
  }

  public captureCleanScreenshotDataUrl(): string | null {
    try {
      this.renderScene();
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public previewPodiumCutscene() {
    this.startRace('quick_race');
    this.cars.forEach((ent, idx) => {
      const c = ent.physics;
      const lapTime = 41250 + idx * 340;
      c.lap = this.activeRaceLaps;
      c.bestLapTimeMs = lapTime;
      c.lastLapTimeMs = lapTime;
      c.totalTimeMs = 124500 + idx * 1420;
      c.finished = true;
    });
    this.countdownLights = -1;
    this.phase = 'finished';
    this.parcFermeStaged = true;
    this.stageTop3InParcFerme(true);
    this.celebrationSec = 16.5;
    this.podiumCutsceneSec = 5.5;
    this.skipToVictoryOverlay = true;
    this.photoCamMode = 'auto';
    this.camInitialized = false;
    this.syncBodyState('gameover');
    this.emitHudSnapshot();
  }

  public cycleMfdPage(): MfdPage {
    const pages: MfdPage[] = ['radar', 'telemetry', 'setup'];
    this.mfdPage = pages[(pages.indexOf(this.mfdPage) + 1) % pages.length];
    this.emitHudSnapshot();
    return this.mfdPage;
  }

  public setMfdPage(page: MfdPage) {
    this.mfdPage = page;
    this.emitHudSnapshot();
  }

  public getLastTelemetrySnapshot(): HudSnapshot | null {
    return this.lastHudSnapshot;
  }

  public detectGamepadButton(): number | null {
    return this.hardwareInput.detectNewlyPressedButton();
  }

  public returnToTitle() {
    this.clearRaceCars();
    this.phase = 'title';
    this.activeChampionship = null;
    this.activeRaceWeatherOverride = null;
    this.sessionRemainingSec = null;
    this.countdownLights = 0;
    this.lightsOutFlashTimer = 0;
    this.podiumCutsceneSec = 0;
    this.celebrationSec = 0;
    this.slowMoTimer = 0;
    this.cameraFlashOpacity = 0;
    this.skipToVictoryOverlay = false;
    this.photoCamMode = 'auto';
    this.prevCelebrationStage = 'none';
    this.parcFermeStaged = false;
    this.parcFermeSlots = [];
    this.radioMessage = null;
    this.radioMessageTimer = 0;
    this.audio.stopSpeech();
    this.setStartGantryLights(0);
    this.trackScene.updatePodiumVisuals(false, 0, []);
    this.updateWeatherState(0, true);
    this.showcaseRig.root.visible = true;
    this.camInitialized = false;
    this.keysHeld.clear();
    this.audio.updateEngine({
      active: false,
      rpm: 4200,
      throttle: 0,
      lateralSlip: 0,
      onKerb: false,
      speedMs: 0,
    });
    this.syncBodyState('title');
    this.emitHudSnapshot();
  }

  public cycleCamera(): CameraMode {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.cameraOrbitYaw = 0;
    this.cameraOrbitPitch = 0;
    this.camInitialized = false;
    this.emitHudSnapshot();
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.cameraOrbitYaw = 0;
    this.cameraOrbitPitch = 0;
    this.camInitialized = false;
    this.emitHudSnapshot();
  }

  public toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.audio.setMuted(this.settings.muted);
    return this.settings.muted;
  }

  public setWeatherMode(mode: WeatherMode) {
    this.settings.weatherMode = mode;
    this.updateWeatherState(0, this.phase === 'title');
    this.emitHudSnapshot();
  }

  public togglePitRequest(): boolean {
    const player = this.getPlayerEntity()?.physics;
    if (!player || this.phase !== 'racing' || player.finished) return false;
    if (player.pitPhase === 'servicing') return true;
    player.pitRequested = !player.pitRequested;
    if (player.pitPhase === 'none' && player.pitRequested) {
      player.pitPhase = 'requested';
      this.triggerEngineerRadio(
        'box_confirm',
        `Copy, ${this.playerCallsign}. Box this lap — crew is ready.`,
        `Copy that, ${this.playerCallsign}. Box this lap, stay inside the white line.`,
        { cooldownSec: 4 }
      );
    } else if (player.pitPhase === 'requested' && !player.pitRequested) {
      player.pitPhase = 'none';
    }
    this.emitHudSnapshot();
    return player.pitRequested;
  }

  public setNextPitCompound(compound: TyreCompound) {
    const player = this.getPlayerEntity()?.physics;
    if (!player) return;
    player.pitNextCompound = compound;
    this.emitHudSnapshot();
  }

  private triggerEngineerRadio(
    category: string,
    hudText: string,
    spokenText: string,
    options?: { urgent?: boolean; cooldownSec?: number }
  ) {
    const fired = this.audio.speakEngineer(category, spokenText, options);
    if (fired) {
      this.radioMessage = { text: hudText, urgent: Boolean(options?.urgent) };
      this.radioMessageTimer = options?.urgent ? 4.2 : 3.4;
    }
  }

  private clearRaceCars() {
    for (const c of this.cars) {
      this.scene.remove(c.rig.root);
      c.rig.dispose();
    }
    this.cars = [];
    this.carPhysicsList = [];
    this.metaMap.clear();
    this.particleInst.count = 0;
    for (const p of this.particles) p.active = false;
    this.skidCursor = 0;
    this.skidFilled = 0;
    this.skidInst.count = 0;
    this.penaltyNotice = null;
    this.penaltyNoticeTimer = 0;
  }

  private setStartGantryLights(litCount: number) {
    this.trackScene.startLightMaterials.forEach((mat, idx) => {
      if (idx < litCount) {
        mat.color.setHex(0xff2200);
        mat.emissiveIntensity = 3.2;
      } else {
        mat.color.setHex(0x2a0808);
        mat.emissiveIntensity = 0.05;
      }
    });
  }

  private syncBodyState(state: 'title' | 'playing' | 'paused' | 'gameover') {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = state;
    }
  }

  private getPlayerEntity(): CarEntity | undefined {
    return this.cars.find((c) => c.physics.isPlayer) ?? this.cars[0];
  }

  private buildPlayerInput(): CarInput {
    const b = this.settings.inputBindings ?? DEFAULT_INPUT_BINDINGS;
    const pad = this.hardwareInput.poll(b);
    this.gamepadConnected = pad.connected;
    this.gamepadName = pad.name;

    if (pad.connected) {
      if (pad.drsPressed) this.drsRequested = !this.drsRequested;
      if (pad.mfdPressed) this.cycleMfdPage();
      if (pad.boxPressed) this.togglePitRequest();
      if (pad.cameraPressed) this.cycleCamera();
      if (pad.shiftUpPressed) this.shiftUpPending = true;
      if (pad.shiftDownPressed) this.shiftDownPending = true;
    }

    const kbThrottle = this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0;
    const kbLeft = this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0;
    const kbSteer = kbLeft - kbRight;

    const shiftUp = this.shiftUpPending;
    const shiftDown = this.shiftDownPending;
    this.shiftUpPending = false;
    this.shiftDownPending = false;
    const kbErsHeld =
      this.keysHeld.has(b.ersKey) ||
      this.keysHeld.has('ShiftLeft') ||
      this.keysHeld.has('ShiftRight') ||
      this.keysHeld.has('KeyV');

    return mergeDrivingInputs({
      kbThrottle,
      kbBrake,
      kbSteer,
      kbErsHeld,
      pad,
      touch: this.touchControl,
      drsRequested: this.drsRequested,
      shiftUp,
      shiftDown,
    });
  }

  private applyDragDelta(dx: number, dy: number) {
    this.cameraOrbitIdleSec = 0;
    if (this.phase === 'title') {
      this.showcaseAngle -= dx * 0.0095;
      this.cameraOrbitPitch = THREE.MathUtils.clamp(this.cameraOrbitPitch + dy * 0.006, -0.35, 0.85);
    } else {
      const next = applyCameraOrbitDelta(this.cameraOrbitYaw, this.cameraOrbitPitch, dx, dy, 0.0075, 0.005);
      this.cameraOrbitYaw = next.yawOffset;
      this.cameraOrbitPitch = next.pitchOffset;
    }
  }

  private handleCanvasPointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    const now = performance.now();
    if (now - this.lastCanvasTapMs < 280 && this.phase !== 'title') {
      this.resetCameraOrbit();
    }
    this.lastCanvasTapMs = now;
    if (this.dragPointerId !== null) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.dragPointerId = e.pointerId;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.cameraOrbitIdleSec = 0;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failure on synthetic events
    }
  };

  private handleCanvasPointerMove = (e: PointerEvent) => {
    if (this.dragPointerId !== e.pointerId) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.applyDragDelta(dx, dy);
  };

  private handleCanvasPointerUp = (e: PointerEvent) => {
    if (this.dragPointerId !== e.pointerId) return;
    this.dragPointerId = null;
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release failure
    }
  };

  private handleCanvasTouchStart = (e: TouchEvent) => {
    this.audio.unlock();
    if (e.cancelable) e.preventDefault();
    if (this.dragPointerId !== null || this.dragTouchId !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    this.dragTouchId = touch.identifier;
    this.dragLastX = touch.clientX;
    this.dragLastY = touch.clientY;
    this.cameraOrbitIdleSec = 0;
  };

  private handleCanvasTouchMove = (e: TouchEvent) => {
    if (e.cancelable) e.preventDefault();
    if (this.dragPointerId !== null || this.dragTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.dragTouchId) {
        const dx = t.clientX - this.dragLastX;
        const dy = t.clientY - this.dragLastY;
        this.dragLastX = t.clientX;
        this.dragLastY = t.clientY;
        this.applyDragDelta(dx, dy);
        break;
      }
    }
  };

  private handleCanvasTouchEnd = (e: TouchEvent) => {
    if (this.dragTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.dragTouchId) {
        this.dragTouchId = null;
        break;
      }
    }
  };

  private handleUserGesture = () => {
    this.audio.unlock();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.audio.unlock();
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'racing' || this.phase === 'countdown') {
        e.preventDefault();
        this.pauseRace();
        return;
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeRace();
        return;
      }
    }

    const b = this.settings.inputBindings ?? DEFAULT_INPUT_BINDINGS;

    if (this.phase === 'racing' || this.phase === 'countdown') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (e.code === b.cameraKey || e.code === 'KeyC') {
          this.cycleCamera();
        } else if (e.code === 'KeyM') {
          this.toggleMute();
        } else if (e.code === 'KeyR') {
          this.restartRace();
        } else if (e.code === b.drsKey || e.code === 'Space') {
          this.drsRequested = !this.drsRequested;
        } else if (e.code === b.mfdKey) {
          this.cycleMfdPage();
        } else if (e.code === b.boxKey) {
          this.togglePitRequest();
        } else if (e.code === 'Digit1') {
          this.setNextPitCompound('soft');
        } else if (e.code === 'Digit2') {
          this.setNextPitCompound('medium');
        } else if (e.code === 'Digit3') {
          this.setNextPitCompound('hard');
        } else if (e.code === 'Digit4') {
          this.setNextPitCompound('inter');
        } else if (e.code === 'Digit5') {
          this.setNextPitCompound('wet');
        } else if (e.code === b.shiftUpKey) {
          this.shiftUpPending = true;
        } else if (e.code === b.shiftDownKey) {
          this.shiftDownPending = true;
        }
      }
    }

    this.keysHeld.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handleWindowBlur = () => {
    this.keysHeld.clear();
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.onContextLostCallback?.();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    this.renderScene();
  };

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 16);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 16);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const simDt = Math.min(rawDt, 0.08);
    this.elapsedSec += simDt;

    if (this.phase === 'title') {
      this.updateTitleShowcase(simDt);
      this.trackScene.updateCrowd(this.elapsedSec);
    } else if (this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'finished') {
      this.updateRaceSimulation(simDt, now);
      this.trackScene.updateCrowd(this.elapsedSec);
    }

    this.renderScene();
    this.scheduleNextTick();
  }

  private updateTitleShowcase(dt: number) {
    if (this.dragPointerId === null && this.dragTouchId === null) {
      this.showcaseAngle += dt * 0.28;
      this.cameraOrbitPitch *= Math.exp(-0.8 * dt);
    }
    const carPos = this.showcaseRig.root.position;

    // Subtle idle spin on hero car wheels so showroom feels alive
    for (const w of this.showcaseRig.wheelMeshes) {
      w.rotation.x += dt * 0.35;
    }

    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.95;
    const distScale = computeAspectDistanceMultiplier(aspect, 1.44);
    const radius = 6.2 * distScale;
    const camX = carPos.x + Math.sin(this.showcaseAngle) * radius;
    const camZ = carPos.z + Math.cos(this.showcaseAngle) * radius;
    const camY = THREE.MathUtils.clamp(
      (isPortrait ? 2.45 : 1.78) + Math.sin(this.showcaseAngle * 0.6) * 0.22 + this.cameraOrbitPitch * 1.8,
      0.7,
      4.8
    );

    const nextFov = computeAspectAwareFov(45, aspect, 60, 90);
    if (Math.abs(nextFov - this.camera.fov) > 0.05) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(camX, camY, camZ);

    // On wide desktop screens shift target right for side-by-side menu balance; on portrait center horizontally and raise look target so car sits in clear lower half
    const rightOffset = isPortrait ? 0 : 1.45;
    const lookY = isPortrait ? 2.65 : 0.56;
    const rightDirX = Math.cos(this.showcaseAngle);
    const rightDirZ = -Math.sin(this.showcaseAngle);
    this.camera.lookAt(carPos.x - rightDirX * rightOffset, carPos.y + lookY, carPos.z - rightDirZ * rightOffset);

    this.sunLight.position.set(carPos.x + 55, 85, carPos.z + 45);
    this.sunLight.target.position.copy(carPos);
  }

  private stageTop3InParcFerme(snapImmediate: boolean, dt = 0.016) {
    if (this.parcFermeSlots.length < 3) {
      this.parcFermeSlots = this.trackScene.getParcFermeSlotTransforms();
    }
    const sorted = buildSortedStandings(
      this.carPhysicsList,
      this.metaMap,
      this.activeTrack.totalLength
    );
    const alpha = snapImmediate ? 1 : 1 - Math.exp(-3.4 * dt);

    sorted.forEach((entry, rankIdx) => {
      const carEnt = this.cars.find((c) => c.physics.id === entry.id);
      if (!carEnt) return;
      const p = carEnt.physics;
      p.vx = 0;
      p.vz = 0;
      p.speedMs = 0;
      p.angularVelocity = 0;
      p.throttle = 0;
      p.brake = 0;
      p.pitch = 0;
      p.roll = 0;

      if (rankIdx < 3 && this.parcFermeSlots[rankIdx]) {
        const slot = this.parcFermeSlots[rankIdx];
        p.x += (slot.x - p.x) * alpha;
        p.z += (slot.z - p.z) * alpha;
        let dYaw = slot.yaw - p.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        p.yaw += dYaw * alpha;
        p.y = 0;
      } else {
        // Park non-podium cars neatly off the straight behind pit entry so Parc Ferme hero shots remain uncluttered
        const parkSample = sampleTrackAtProgress(this.activeTrack, 0.88 - rankIdx * 0.012);
        p.x = parkSample.x + parkSample.nx * 5.2;
        p.z = parkSample.z + parkSample.nz * 5.2;
        p.yaw = Math.atan2(parkSample.tx, parkSample.tz);
      }
    });
  }

  private beginFinishCelebration(retiredCrash: boolean, crashDetail?: string) {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    this.skipToVictoryOverlay = false;
    this.photoCamMode = 'auto';
    this.champagneAudioFired = false;
    this.fireworkAudioTimer = 0;

    if (this.isTimedSession()) {
      finalizeTimedSessionCars(
        this.carPhysicsList,
        this.activeTrack.totalLength
      );
      this.skipToVictoryOverlay = true;
      this.celebrationSec = 26;
      this.podiumCutsceneSec = 0;
      this.slowMoTimer = 0;
      this.cameraFlashOpacity = 0;
      this.parcFermeStaged = false;
      const timedStandings = buildSortedStandings(
        this.carPhysicsList,
        this.metaMap,
        this.activeTrack.totalLength,
        { sortByBestLap: true }
      );
      const playerPos = timedStandings.find((s) => s.isPlayer)?.position ?? 1;
      if (this.sessionMode === 'qualifying' && !retiredCrash) {
        this.lastQualifiedGridSlot = Math.max(0, playerPos - 1);
      }
      const msg =
        this.sessionMode === 'qualifying'
          ? playerPos === 1
            ? `POLE POSITION! P1 on the grid, ${this.playerCallsign}!`
            : `Qualifying complete — we start P${playerPos} on the grid, ${this.playerCallsign}.`
          : `Checkered flag on Practice! Fastest rank P${playerPos}, ${this.playerCallsign}.`;
      this.triggerEngineerRadio('session_end', msg, msg, { urgent: true, cooldownSec: 8 });
      this.syncBodyState('gameover');
      this.emitHudSnapshot();
      return;
    }

    if (retiredCrash) {
      finalizeUnfinishedCars(
        this.carPhysicsList,
        this.activeTrack.totalLength,
        this.activeRaceLaps
      );
      this.parcFermeStaged = true;
      this.stageTop3InParcFerme(true);
      this.celebrationSec = 5.8;
      this.podiumCutsceneSec = 0;
      this.slowMoTimer = 0;
      this.cameraFlashOpacity = 0.65;
      this.camInitialized = false;
      this.penaltyNotice = {
        title: 'TERMINAL CRASH · DNF',
        detail: crashDetail ?? 'Chassis damage 100% — top 3 advance to Parc Ferme',
        severity: 'penalty',
      };
      this.penaltyNoticeTimer = 5.0;
      this.triggerEngineerRadio(
        'crash_dnf',
        `Big hit, ${this.playerCallsign}! Are you okay? Car is retired.`,
        `Big impact, ${this.playerCallsign}. Tell me you are okay. We have to retire the car.`,
        { urgent: true, cooldownSec: 10 }
      );
    } else {
      this.celebrationSec = 0;
      this.podiumCutsceneSec = 0;
      this.parcFermeStaged = false;
      this.slowMoTimer = 0.82;
      this.cameraFlashOpacity = 1.0;
      this.audio.playCameraShutter();
      this.audio.playCrowdCheer(4.2);
      this.audio.playFinishFanfare();
      this.audio.playFireworkBurst();

      const finishStandings = buildSortedStandings(
        this.carPhysicsList,
        this.metaMap,
        this.activeTrack.totalLength
      );
      const playerPos = finishStandings.find((s) => s.isPlayer)?.position ?? 1;
      const winText =
        playerPos === 1
          ? `YES! P1, what a drive! You brought it home, ${this.playerCallsign}!`
          : playerPos <= 3
            ? `YES! P${playerPos} podium finish! Brilliant drive, ${this.playerCallsign}!`
            : `Checkered flag, P${playerPos}! Good job out there, ${this.playerCallsign}.`;
      this.triggerEngineerRadio('finish', winText, winText, { urgent: true, cooldownSec: 10 });
    }

    this.syncBodyState('gameover');
    this.emitHudSnapshot();
  }

  private updateRaceSimulation(rawSimDt: number, nowMs: number) {
    let dt = rawSimDt;
    if (this.phase === 'finished' && this.slowMoTimer > 0) {
      const progress = 1 - this.slowMoTimer / 0.82;
      const timeScale = THREE.MathUtils.lerp(0.32, 1.0, progress * progress);
      dt = rawSimDt * timeScale;
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawSimDt);
    }
    if (this.cameraFlashOpacity > 0) {
      this.cameraFlashOpacity = Math.max(0, this.cameraFlashOpacity - rawSimDt * 2.8);
    }

    if (this.phase === 'countdown') {
      this.countdownTimer = Math.max(0, (nowMs - this.countdownStartMs) / 1000);
      const expectedLights = Math.min(5, Math.floor(this.countdownTimer / 0.48));
      if (expectedLights > this.countdownLights) {
        this.countdownLights = expectedLights;
        this.setStartGantryLights(this.countdownLights);
        this.audio.playCountdownLight(false);
      }
      if (this.countdownTimer >= 5 * 0.48 + 0.4) {
        this.countdownLights = -1;
        this.lightsOutFlashTimer = 1.25;
        this.setStartGantryLights(0);
        this.phase = 'racing';
        this.audio.playCountdownLight(true);
        this.triggerEngineerRadio(
          'lights_out',
          `Lights out! Mode push, ${this.playerCallsign}!`,
          `Lights out and away we go. Mode push, ${this.playerCallsign}.`,
          { urgent: true, cooldownSec: 10 }
        );
        this.emitHudSnapshot();
      }
    }

    if (this.lightsOutFlashTimer > 0) {
      this.lightsOutFlashTimer = Math.max(0, this.lightsOutFlashTimer - dt);
    }
    if (this.penaltyNoticeTimer > 0) {
      this.penaltyNoticeTimer = Math.max(0, this.penaltyNoticeTimer - dt);
      if (this.penaltyNoticeTimer === 0) {
        this.penaltyNotice = null;
      }
    }
    if (this.radioMessageTimer > 0) {
      this.radioMessageTimer = Math.max(0, this.radioMessageTimer - dt);
      if (this.radioMessageTimer === 0) {
        this.radioMessage = null;
      }
    }

    if (this.phase === 'racing') {
      if (this.sessionRemainingSec !== null) {
        this.sessionRemainingSec = Math.max(0, this.sessionRemainingSec - dt);
        if (this.sessionRemainingSec <= 0) {
          this.beginFinishCelebration(false);
          return;
        }
      }
      this.updateWeatherState(dt, false);
    } else {
      this.trackScene.updateWeatherVisuals(
        this.rainIntensity,
        this.trackWetness,
        this.elapsedSec,
        this.camera.position
      );
    }

    const playerEntity = this.getPlayerEntity();
    let celebrationStage: CelebrationStage = 'none';
    if (this.phase === 'finished') {
      this.celebrationSec += rawSimDt;
      celebrationStage = computeCelebrationStage(this.celebrationSec, this.skipToVictoryOverlay);
      this.podiumCutsceneSec = Math.max(0, this.celebrationSec - 11.0);

      if (celebrationStage !== this.prevCelebrationStage) {
        this.prevCelebrationStage = celebrationStage;
        if (celebrationStage === 'parc_ferme') {
          if (!this.parcFermeStaged) {
            finalizeUnfinishedCars(
              this.carPhysicsList,
              this.activeTrack.totalLength,
              this.activeRaceLaps
            );
            this.parcFermeStaged = true;
          }
          this.camInitialized = false;
        } else if (celebrationStage === 'podium_ceremony') {
          this.stageTop3InParcFerme(true);
          this.camInitialized = false;
          this.audio.playCrowdCheer(4.6);
        } else if (celebrationStage === 'victory_overlay') {
          this.stageTop3InParcFerme(true);
        }
        this.emitHudSnapshot();
      }

      if (
        (celebrationStage === 'cooldown_donuts' ||
          celebrationStage === 'podium_ceremony' ||
          celebrationStage === 'victory_overlay') &&
        (this.celebrationSec < 6.0 || this.celebrationSec >= 14.0)
      ) {
        this.fireworkAudioTimer -= rawSimDt;
        if (this.fireworkAudioTimer <= 0) {
          this.fireworkAudioTimer = 1.35;
          this.audio.playFireworkBurst();
        }
      }

      if (!this.champagneAudioFired && this.celebrationSec >= 15.5) {
        this.champagneAudioFired = true;
        this.audio.playChampagnePop();
      }
    }

    const allowDonuts =
      this.phase === 'finished' &&
      celebrationStage === 'cooldown_donuts' &&
      !playerEntity?.physics.retiredCrash;
    const allowMovement =
      this.phase === 'racing' || (this.phase === 'finished' && celebrationStage === 'cooldown_donuts');
    const allPhysics = this.carPhysicsList;

    const activeSetup = this.getActiveSetup();
    const mods = this.settings.realismMods ?? DEFAULT_REALISM_MODS;
    this.latestImpactIntensity = 0;

    // Cap physics sub-steps at 4 so slow frames never cause a CPU lag spiral
    const subSteps = Math.min(4, Math.max(1, Math.ceil(dt / 0.024)));
    const subDt = dt / subSteps;

    if (allowMovement) {
      for (let step = 0; step < subSteps; step++) {
        for (const entity of this.cars) {
          const prevGear = entity.physics.gear;
          let input: CarInput;
          if (entity.physics.isPlayer && (!entity.physics.finished || allowDonuts)) {
            input = this.buildPlayerInput();
          } else {
            const meta: AiAgentMeta = entity.aiMeta ?? {
              id: entity.physics.id,
              skillRating: 0.95,
              aggression: 0.8,
              preferredLane: 0,
              laneOffsetCurrent: 0,
            };
            input = computeAiInput(
              entity.physics,
              meta,
              allPhysics,
              this.activeTrack,
              this.settings.difficulty,
              subDt,
              this.trackWetness
            );
          }

          // Check aerodynamic slipstream tow from cars 3.5m..38m ahead
          input.inSlipstream = this.isCarInSlipstream(entity.physics, allPhysics);

          const stepRes = stepCarPhysics(entity.physics, input, this.activeTrack, subDt, {
            drivingMode: this.settings.drivingMode,
            gearboxMode: this.settings.gearboxMode,
            totalLaps: this.activeRaceLaps,
            allowMovement,
            allowPostFinishDonuts: allowDonuts && entity.physics.isPlayer,
            trackWetness: this.trackWetness,
            setup: entity.physics.isPlayer ? activeSetup : undefined,
            damageMultiplier: mods.damageMultiplier,
            tyreWearMultiplier: mods.tyreWearMultiplier,
            fuelBurnEnabled: mods.fuelBurnEnabled,
            ffbStrength: mods.ffbStrength,
          });

        if (stepRes.pitCompletedCompound) {
          entity.rig.setTyreCompound(stepRes.pitCompletedCompound);
        }

        if (stepRes.crashSeverity > 0) {
          const p = entity.physics;
          const burstCount = Math.min(14, Math.max(4, Math.round(stepRes.crashSeverity * 14)));
          for (let k = 0; k < burstCount; k++) {
            const isSpark = k % 2 === 0;
            this.spawnParticle(
              p.x,
              0.38,
              p.z,
              (Math.random() - 0.5) * 11,
              2.4 + Math.random() * 4.2,
              (Math.random() - 0.5) * 11,
              isSpark ? 0.36 + Math.random() * 0.22 : 0.5 + Math.random() * 0.3,
              isSpark ? 0.52 : 1.15,
              isSpark ? 0xfef08a : 0x1e293b,
              isSpark
            );
          }
        }

        if (entity.physics.isPlayer) {
          if (stepRes.pitServicing) {
            this.pitGunTimer -= subDt;
            if (this.pitGunTimer <= 0) {
              this.pitGunTimer = 0.52;
              this.audio.playPitWheelGun();
            }
          } else {
            this.pitGunTimer = 0;
          }
          if (stepRes.pitCompletedCompound) {
            this.audio.playPitRelease();
            this.emitHudSnapshot();
          }
          if (stepRes.collidedBarrier) {
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55 + stepRes.crashSeverity * 0.45);
            this.latestImpactIntensity = Math.max(this.latestImpactIntensity, Math.max(0.45, stepRes.crashSeverity));
            this.audio.playCollision(Math.max(0.55, stepRes.crashSeverity));
            if (stepRes.collidedTyreWall) {
              const p = entity.physics;
              for (let k = 0; k < 5; k++) {
                this.spawnParticle(
                  p.x,
                  0.45,
                  p.z,
                  (Math.random() - 0.5) * 6,
                  2.5 + Math.random() * 2.5,
                  (Math.random() - 0.5) * 6,
                  0.55,
                  1.3,
                  k % 2 === 0 ? 0x1e222b : 0xdc2626
                );
              }
            }
          }
          if (stepRes.penaltyEvent) {
            this.penaltyNotice = stepRes.penaltyEvent;
            this.penaltyNoticeTimer = 3.2;
            if (stepRes.penaltyEvent.severity === 'penalty') {
              this.triggerEngineerRadio(
                'track_limits',
                `Stewards gave us 5 seconds for track limits, ${this.playerCallsign}. Head down.`,
                `That is a five second penalty for track limits, ${this.playerCallsign}. Keep it inside the white lines.`,
                { urgent: true, cooldownSec: 8 }
              );
            } else if (stepRes.penaltyEvent.title.includes('TRACK LIMITS')) {
              this.triggerEngineerRadio(
                'track_limits_warn',
                'Watch track limits at the exit — black and white warning.',
                'Watch the track limits on exit, mate. Black and white warning.',
                { cooldownSec: 10 }
              );
            }
            this.emitHudSnapshot();
          }
          if (entity.physics.gear !== prevGear && this.phase === 'racing') {
            this.audio.playGearShift();
            if (entity.physics.gear > prevGear && entity.physics.throttle > 0.75) {
              const p = entity.physics;
              const fX = Math.sin(p.yaw);
              const fZ = Math.cos(p.yaw);
              this.spawnParticle(
                p.x - fX * 2.28,
                0.37,
                p.z - fZ * 2.28,
                -fX * 10 + (Math.random() - 0.5) * 1.4,
                0.35 + Math.random() * 0.5,
                -fZ * 10 + (Math.random() - 0.5) * 1.4,
                0.18,
                0.42,
                p.ersActive ? 0x38bdf8 : 0xfb923c,
                true
              );
            }
          }
          if (entity.physics.retiredCrash && this.phase === 'racing') {
            this.beginFinishCelebration(true, 'Chassis damage 100% — top 3 advance to Parc Ferme');
          } else if (entity.physics.finished && this.phase === 'racing') {
            this.beginFinishCelebration(false);
          }
        }
      }

      if (allowMovement) {
        const colEvents = resolveCarCollisions(allPhysics, mods.damageMultiplier);
        for (const ev of colEvents) {
          if (ev.crashA || ev.crashB) {
            const carA = allPhysics.find((c) => c.id === ev.a);
            if (carA) {
              for (let k = 0; k < 6; k++) {
                this.spawnParticle(
                  carA.x,
                  0.4,
                  carA.z,
                  (Math.random() - 0.5) * 8,
                  2 + Math.random() * 3.5,
                  (Math.random() - 0.5) * 8,
                  0.4,
                  0.8,
                  k % 2 === 0 ? 0xfbbf24 : 0x334155
                );
              }
            }
          }
          if (ev.a === 'player' || ev.b === 'player') {
            this.cameraTrauma = Math.min(1, this.cameraTrauma + ev.impact * 0.72);
            this.latestImpactIntensity = Math.max(this.latestImpactIntensity, ev.impact);
            this.audio.playCollision(Math.max(0.45, ev.impact));
            const pCar = this.getPlayerEntity()?.physics;
            if (pCar?.retiredCrash && this.phase === 'racing') {
              this.beginFinishCelebration(true, 'Heavy multi-car impact — top 3 advance to Parc Ferme');
            }
          }
          if (ev.penaltyCarId === 'player') {
            this.penaltyNotice = {
              title: '+5s Causing a Collision',
              detail: 'Stewards penalized heavy avoidable contact',
              severity: 'penalty',
            };
            this.penaltyNoticeTimer = 3.4;
            this.emitHudSnapshot();
          }
        }
      }
    }
    } else if (this.phase === 'finished' && this.celebrationSec >= 5.8) {
      this.stageTop3InParcFerme(false, rawSimDt);
    }

    // Sync 3D Car Rigs with Physics State & Per-Team Dynamic Pit Crew Servicing
    let servicingEntity: CarEntity | null = null;
    for (const entity of this.cars) {
      if (entity.physics.pitPhase === 'servicing') {
        if (entity.physics.isPlayer || !servicingEntity) servicingEntity = entity;
      }
    }
    if (servicingEntity) {
      const pitProg = Math.min(
        1,
        servicingEntity.physics.pitServiceTimerSec / PIT_LANE_CONFIG.serviceDurationSec
      );
      this.trackScene.updatePitBoxVisuals(
        true,
        pitProg,
        servicingEntity.physics.pitNextCompound,
        servicingEntity.teamColors
      );
    } else if (playerEntity) {
      this.trackScene.updatePitBoxVisuals(
        false,
        0,
        playerEntity.physics.pitNextCompound,
        playerEntity.teamColors
      );
    }

    for (const entity of this.cars) {
      const p = entity.physics;
      const rig = entity.rig;
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.yaw;
      rig.setDamageVisuals(p.damagePct, p.frontWingDamaged);

      if (p.pitPhase === 'servicing') {
        const pitProg = Math.min(1, p.pitServiceTimerSec / PIT_LANE_CONFIG.serviceDurationSec);
        const wheelOut =
          pitProg >= 0.24 && pitProg <= 0.78
            ? Math.sin(((pitProg - 0.24) / 0.54) * Math.PI) * 0.52
            : 0;
        const dropY = wheelOut > 0.08 ? -p.y * 0.7 : 0;
        rig.setWheelChangeOffset(wheelOut, dropY);
        if (pitProg >= 0.5) {
          rig.setTyreCompound(p.pitNextCompound);
        }
      } else {
        rig.setWheelChangeOffset(0, 0);
      }

      // Suspension pitch & roll + subtle kerb vibration
      const kerbJitter = p.onKerb && p.speedMs > 8 ? Math.sin(performance.now() * 0.08) * 0.012 : 0;
      rig.chassisGroup.position.y = kerbJitter;
      rig.chassisGroup.rotation.x = p.pitch;
      rig.chassisGroup.rotation.z = p.roll;

      // Steering & Wheel Rotation
      rig.frontLeftSteer.rotation.y = p.steerAngle;
      rig.frontRightSteer.rotation.y = p.steerAngle;
      rig.steeringWheel.rotation.z = -p.steerAngle * 1.8;
      for (const w of rig.wheelMeshes) {
        w.rotation.x = p.wheelSpinAngle;
      }

      // DRS Rear Wing Flap animation
      const targetDrsTilt = p.drsActive ? -0.45 : 0;
      rig.drsFlap.rotation.x += (targetDrsTilt - rig.drsFlap.rotation.x) * (1 - Math.exp(-14 * dt));

      // Brake / ERS rear light pulse & carbon brake glow (with Parc Ferme cooling glow!) + steering OLED
      rig.setCockpitView(p.isPlayer && this.cameraMode === 'cockpit' && this.phase !== 'finished');
      rig.rearLightMat.emissiveIntensity = p.brake > 0.1 || this.trackWetness > 0.35 ? 3.2 : 1.0;
      const inParcFermeCool = this.phase === 'finished' && this.celebrationSec >= 5.5 && this.celebrationSec < 12.5;
      const forcedGlow = inParcFermeCool
        ? Math.max(0, 1.08 - (this.celebrationSec - 5.5) * 0.16)
        : undefined;
      rig.setTelemetryVisuals({
        brake: p.brake,
        drsActive: p.drsActive,
        gear: p.gear,
        speedKmh: p.speedMs * 3.6,
        rpm: p.rpm,
        throttle: p.throttle,
        ersActive: p.ersActive,
        ersPct: p.ersPct,
        tyreTempC: p.tyreTempC,
        forcedBrakeGlow: forcedGlow,
      });

      // Spawn pooled tyre smoke / gravel dust / wet spray / titanium floor sparks + live road tire skidmarks
      const fwdX = Math.sin(p.yaw);
      const fwdZ = Math.cos(p.yaw);
      const rightX = -Math.cos(p.yaw);
      const rightZ = Math.sin(p.yaw);

      if (inParcFermeCool && Math.random() < 0.24) {
        // Shimmering exhaust heat haze wisps & hot brake wisps in Parc Ferme
        this.spawnParticle(
          p.x - fwdX * 2.25 + (Math.random() - 0.5) * 0.35,
          0.32,
          p.z - fwdZ * 2.25 + (Math.random() - 0.5) * 0.35,
          -fwdX * 0.8 + (Math.random() - 0.5) * 0.4,
          0.9 + Math.random() * 0.7,
          -fwdZ * 0.8 + (Math.random() - 0.5) * 0.4,
          0.55,
          0.75,
          0xe2e8f0
        );
      }

      if (allowMovement && p.speedMs > 5) {
        const rlX = p.x - fwdX * 1.62 + rightX * 0.88;
        const rlZ = p.z - fwdZ * 1.62 + rightZ * 0.88;
        const rrX = p.x - fwdX * 1.62 - rightX * 0.88;
        const rrZ = p.z - fwdZ * 1.62 - rightZ * 0.88;

        const isSkidding =
          (p.brake > 0.45 && p.speedMs > 9) ||
          (p.lateralSlip > 0.28 && p.speedMs > 7) ||
          (p.gear === 1 && p.throttle > 0.82 && p.speedMs < 24);

        if (isSkidding) {
          const skidCol = p.offTrack ? 0x4f4331 : 0x0a0c11;
          if (entity.hasPrevSkid) {
            this.emitSkidSegment(entity.prevRearLeftX, entity.prevRearLeftZ, rlX, rlZ, skidCol);
            this.emitSkidSegment(entity.prevRearRightX, entity.prevRearRightZ, rrX, rrZ, skidCol);
          }
          entity.prevRearLeftX = rlX;
          entity.prevRearLeftZ = rlZ;
          entity.prevRearRightX = rrX;
          entity.prevRearRightZ = rrZ;
          entity.hasPrevSkid = true;
        } else {
          entity.hasPrevSkid = false;
        }

        if (p.speedMs > 12) {
          if (this.trackWetness > 0.16 && Math.random() < this.trackWetness * 0.8) {
            const sideSign = Math.random() < 0.5 ? -1 : 1;
            this.spawnParticle(
              p.x - fwdX * 1.9 + rightX * sideSign * 0.85,
              0.24,
              p.z - fwdZ * 1.9 + rightZ * sideSign * 0.85,
              -fwdX * 3.8 + (Math.random() - 0.5) * 1.4,
              1.4 + Math.random() * 1.6,
              -fwdZ * 3.8 + (Math.random() - 0.5) * 1.4,
              0.42,
              1.75,
              0xdbeafe
            );
          } else if (p.offTrack && Math.random() < 0.55) {
            this.spawnParticle(
              p.x - fwdX * 1.5 + (Math.random() - 0.5) * 1.1,
              0.18,
              p.z - fwdZ * 1.5 + (Math.random() - 0.5) * 1.1,
              (Math.random() - 0.5) * 2.2,
              1.6 + Math.random() * 1.2,
              (Math.random() - 0.5) * 2.2,
              0.55,
              1.7,
              0x9c8c74
            );
          } else if (p.lateralSlip > 0.45 && Math.random() < 0.45) {
            this.spawnParticle(
              p.x - fwdX * 1.6 + (Math.random() - 0.5) * 1.3,
              0.16,
              p.z - fwdZ * 1.6 + (Math.random() - 0.5) * 1.3,
              (Math.random() - 0.5) * 1.6,
              1.2 + Math.random() * 0.9,
              (Math.random() - 0.5) * 1.6,
              0.48,
              1.5,
              0xe2e8f0
            );
          } else if ((p.onKerb && p.speedMs > 48) || p.speedMs > 76) {
            if (Math.random() < (p.onKerb ? 0.68 : 0.24)) {
              this.spawnParticle(
                p.x - fwdX * 1.95 + (Math.random() - 0.5) * 0.25,
                0.09,
                p.z - fwdZ * 1.95 + (Math.random() - 0.5) * 0.25,
                -fwdX * (10 + Math.random() * 5) + (Math.random() - 0.5) * 3.4,
                1.6 + Math.random() * 2.4,
                -fwdZ * (10 + Math.random() * 5) + (Math.random() - 0.5) * 3.4,
                0.24,
                0.42,
                Math.random() < 0.6 ? 0xfef08a : 0xf97316,
                true
              );
            }
          }
        }
      } else {
        entity.hasPrevSkid = false;
      }
    }

    this.updateParticles(dt);

    // 4-Act End-of-Race Celebration Stage (Fireworks, Parc Ferme 1-2-3 Lineup & Podium Champagne Shower)
    if (this.phase === 'finished') {
      const podiumStandings = buildSortedStandings(
        this.carPhysicsList,
        this.metaMap,
        this.activeTrack.totalLength
      ).slice(0, 3);
      const top3Rigs = podiumStandings.map((s) => ({
        teamColor: s.teamColor,
        helmetColor: s.helmetColor ?? '#FACC15',
        suitColor: s.suitColor ?? s.teamColor,
      }));
      this.trackScene.updatePodiumVisuals(true, this.celebrationSec, top3Rigs);
    } else {
      this.trackScene.updatePodiumVisuals(false, 0, []);
    }

    // Update Engine Audio, FFB Dual-Rumble & Camera
    if (playerEntity) {
      const p = playerEntity.physics;
      this.audio.updateEngine({
        active: this.phase === 'countdown' || this.phase === 'racing',
        rpm: p.rpm,
        throttle: p.throttle,
        lateralSlip: p.lateralSlip,
        onKerb: p.onKerb,
        speedMs: p.speedMs,
      });

      this.hardwareInput.applyDualRumbleFfb({
        active: this.phase === 'racing' && this.gamepadConnected,
        ffbStrength: mods.ffbStrength,
        ffbTorque: p.ffbTorque,
        impactIntensity: this.latestImpactIntensity,
        onKerb: p.onKerb,
        speedMs: p.speedMs,
      });

      if (this.phase === 'racing') {
        if (p.drsActive && !this.prevDrsActive) {
          this.triggerEngineerRadio('drs_on', 'DRS enabled — go get them.', 'DRS enabled.', {
            cooldownSec: 7,
          });
        } else if (p.drsAvailable && !this.prevDrsAvailable && !p.drsActive) {
          this.triggerEngineerRadio(
            'drs_ready',
            'You have DRS in this zone.',
            'You have DRS.',
            { cooldownSec: 10 }
          );
        }

        if (p.engineTempC >= 115) {
          this.triggerEngineerRadio(
            'engine_temp',
            'Power unit temp high — lift and coast before braking.',
            'Power unit temperature is high. Lift and coast into the braking zones, mate.',
            { urgent: true, cooldownSec: 14 }
          );
        }

        if (mods.fuelBurnEnabled && !this.prevFuelLowWarned && p.fuelKg <= 4.5 && p.fuelKg > 0) {
          this.prevFuelLowWarned = true;
          this.triggerEngineerRadio(
            'fuel_low',
            `Fuel critical, ${this.playerCallsign} — switch to lift and coast.`,
            `Fuel is getting tight, ${this.playerCallsign}. Lift and coast into Turn 1.`,
            { urgent: true, cooldownSec: 25 }
          );
        }

        if ((p.frontWingDamaged && !this.prevFrontWingDamaged) || (p.damagePct >= 45 && p.pitPhase === 'none')) {
          this.triggerEngineerRadio(
            'pit_damage',
            'Front wing damage — box, box! We have a nose ready.',
            `Front wing damage, ${this.playerCallsign}. Box, box. We have a spare nose ready.`,
            { urgent: true, cooldownSec: 18 }
          );
        } else if (p.pitPhase === 'none' && p.tyreWearPct >= 72) {
          this.triggerEngineerRadio(
            'pit_tyres',
            'Tyres are dropping off — box, box this lap!',
            `Rear tyres are going off, ${this.playerCallsign}. Box, box this lap.`,
            { urgent: true, cooldownSec: 22 }
          );
        } else if (
          p.pitPhase === 'none' &&
          this.trackWetness >= 0.30 &&
          (p.tyreCompound === 'soft' || p.tyreCompound === 'medium' || p.tyreCompound === 'hard')
        ) {
          this.triggerEngineerRadio(
            'pit_wet',
            'Crossover point — slicks aquaplaning! Box now for wet tyres!',
            `Track has crossed over, ${this.playerCallsign}. Box now for wet tyres.`,
            { urgent: true, cooldownSec: 22 }
          );
        } else if (
          p.pitPhase === 'none' &&
          this.trackWetness < 0.14 &&
          p.speedMs > 16 &&
          (p.tyreCompound === 'inter' || p.tyreCompound === 'wet')
        ) {
          this.triggerEngineerRadio(
            'pit_dry_wrong_tyre',
            'Track is dry — wet tyres are overheating! Box for slicks!',
            `Track is dry, ${this.playerCallsign}. Those wet tyres are overheating, box for slicks.`,
            { urgent: true, cooldownSec: 22 }
          );
        }

        if (
          p.lap !== this.prevLap &&
          this.sessionMode !== 'time_trial' &&
          p.lap === this.activeRaceLaps &&
          this.activeRaceLaps > 1
        ) {
          this.triggerEngineerRadio(
            'final_lap',
            `Last lap, ${this.playerCallsign}! Mode push, everything we have!`,
            `Final lap, ${this.playerCallsign}. Mode push, bring it home.`,
            { urgent: true, cooldownSec: 30 }
          );
        }

        this.prevDrsActive = p.drsActive;
        this.prevDrsAvailable = p.drsAvailable;
        this.prevLap = p.lap;
        this.prevFrontWingDamaged = p.frontWingDamaged;
      }

      this.updateActiveCamera(playerEntity, dt);

      // Follow player with directional shadow camera
      this.sunLight.position.set(p.x + 85, 115, p.z + 65);
      this.sunLight.target.position.set(p.x, 0, p.z);
    }

    this.hudThrottleAccum += dt;
    if (this.hudThrottleAccum >= 0.085) {
      this.hudThrottleAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateWeatherState(dt: number, snapImmediate: boolean) {
    this.weatherRaceTimerSec += dt;
    const effectiveWeather = this.activeRaceWeatherOverride ?? this.settings.weatherMode;
    let targetRain = 0;
    if (effectiveWeather === 'clear') {
      targetRain = 0;
    } else if (effectiveWeather === 'rain') {
      targetRain = 0.82;
    } else {
      targetRain = evaluateWeatherSchedule(this.weatherSchedule, this.weatherRaceTimerSec);
    }

    if (snapImmediate) {
      this.rainIntensity = targetRain;
      this.trackWetness = targetRain > 0.1 ? Math.min(1, targetRain + 0.08) : 0;
    } else {
      this.rainIntensity += (targetRain - this.rainIntensity) * (1 - Math.exp(-0.22 * dt));
      if (this.rainIntensity > 0.08) {
        this.trackWetness = Math.min(1, this.trackWetness + this.rainIntensity * 0.065 * dt);
      } else {
        this.trackWetness = Math.max(0, this.trackWetness - 0.028 * dt);
      }
    }

    this.weatherCondition =
      this.rainIntensity >= 0.7
        ? 'storm'
        : this.rainIntensity >= 0.3
          ? 'rain'
          : this.rainIntensity >= 0.08
            ? 'drizzle'
            : 'dry';

    if (this.phase === 'racing' && this.weatherCondition !== this.lastWeatherStage) {
      const prevStage = this.lastWeatherStage;
      if (this.weatherCondition === 'drizzle' || this.weatherCondition === 'rain') {
        this.penaltyNotice = {
          title: 'PIT WALL · RAIN APPROACHING',
          detail: 'Track getting slick — press [B] to Box for INTER [4] or WET [5] tyres',
          severity: 'warning',
        };
        this.penaltyNoticeTimer = 3.8;
        this.triggerEngineerRadio(
          'weather_rain',
          `Rain hitting Sector 1, ${this.playerCallsign} — get ready for Intermediates.`,
          `Rain is picking up on the radar, ${this.playerCallsign}. Box for intermediates when ready.`,
          { urgent: true, cooldownSec: 25 }
        );
      } else if (this.weatherCondition === 'storm') {
        this.penaltyNotice = {
          title: 'HEAVY STORM · STANDING WATER',
          detail: 'Extreme aquaplaning risk on slicks — Box for FULL WET [5] tyres!',
          severity: 'warning',
        };
        this.penaltyNoticeTimer = 3.8;
        this.triggerEngineerRadio(
          'weather_storm',
          'Heavy storm! Standing water — box now for Full Wets!',
          `Heavy rain now, standing water everywhere. Box immediately for full wet tyres, ${this.playerCallsign}.`,
          { urgent: true, cooldownSec: 25 }
        );
      } else if (this.weatherCondition === 'dry' && prevStage !== 'dry') {
        this.triggerEngineerRadio(
          'weather_dry',
          'Rain clearing — track is drying out for slicks soon.',
          `Rain is stopping, ${this.playerCallsign}. Track is starting to dry out.`,
          { cooldownSec: 25 }
        );
      }
      this.lastWeatherStage = this.weatherCondition;
    }

    // Atmosphere & visibility shift with rain/fog
    this.tmpSkyColor.copy(this.drySkyColor).lerp(this.wetSkyColor, Math.min(1, this.trackWetness * 1.1));
    if (this.rainIntensity > 0.6) {
      this.tmpSkyColor.lerp(this.stormSkyColor, (this.rainIntensity - 0.6) * 1.8);
    }
    this.scene.background = this.tmpSkyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.tmpSkyColor);
      this.scene.fog.density = this.baseFogDensity + this.rainIntensity * this.rainFogDensityBoost;
    }
    this.sunLight.intensity = this.baseSunIntensity - this.trackWetness * (this.baseSunIntensity * 0.38);
    this.trackScene.updateWeatherVisuals(
      this.rainIntensity,
      this.trackWetness,
      this.elapsedSec,
      this.camera.position
    );
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    scale0: number,
    colorHex: number,
    streak = false
  ) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.scale0 = scale0;
    p.colorHex = colorHex;
    p.streak = streak;
  }

  private updateParticles(dt: number) {
    let activeCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= (p.streak ? 6.5 : 2.4) * dt;
      if (p.streak && p.y < 0.05) {
        p.y = 0.05;
        p.vy = Math.abs(p.vy) * 0.42;
      }

      const t = p.age / p.life;
      const sc = p.streak
        ? p.scale0 * (1 - t * 0.72)
        : p.scale0 * (1 + t * 0.9) * (1 - t * 0.55);
      _pDummy.position.set(p.x, Math.max(0.05, p.y), p.z);
      if (p.streak) {
        const horiz = Math.hypot(p.vx, p.vz) || 0.001;
        _pDummy.rotation.set(-Math.atan2(p.vy, horiz), Math.atan2(p.vx, p.vz), 0);
        const sSafe = Math.max(0.04, sc);
        _pDummy.scale.set(sSafe * 0.38, sSafe * 0.38, sSafe * 3.1);
      } else {
        _pDummy.rotation.set(0, 0, 0);
        _pDummy.scale.setScalar(Math.max(0.05, sc));
      }
      _pDummy.updateMatrix();
      this.particleInst.setMatrixAt(activeCount, _pDummy.matrix);
      _pCol.setHex(p.colorHex);
      this.particleInst.setColorAt(activeCount, _pCol);
      activeCount++;
    }
    this.particleInst.count = activeCount;
    if (activeCount > 0) {
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }
  }

  private emitSkidSegment(x0: number, z0: number, x1: number, z1: number, colorHex: number) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15 || len > 8) return;

    const idx = this.skidCursor;
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDMARKS;
    if (this.skidFilled < MAX_SKIDMARKS) this.skidFilled++;

    _pDummy.position.set((x0 + x1) * 0.5, 0.017, (z0 + z1) * 0.5);
    _pDummy.rotation.set(0, Math.atan2(dx, dz), 0);
    _pDummy.scale.set(1.0, 1.0, len * 1.08);
    _pDummy.updateMatrix();
    this.skidInst.setMatrixAt(idx, _pDummy.matrix);
    _pCol.setHex(colorHex);
    this.skidInst.setColorAt(idx, _pCol);
    this.skidInst.count = this.skidFilled;
    this.skidInst.instanceMatrix.needsUpdate = true;
    if (this.skidInst.instanceColor) this.skidInst.instanceColor.needsUpdate = true;
  }

  private updateActiveCamera(player: CarEntity, dt: number) {
    const p = player.physics;
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    const speedRatio = Math.min(1, p.speedMs / 88);
    const camTweaks = this.settings.cameraTweaks ?? DEFAULT_CAMERA_TWEAKS;

    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    const shake = this.cameraTrauma * this.cameraTrauma * 0.25 * camTweaks.shakeScale;
    const shakeX = shake * (Math.random() - 0.5);
    const shakeY = shake * (Math.random() - 0.5);

    if (this.dragPointerId === null && this.dragTouchId === null && this.phase !== 'finished') {
      this.cameraOrbitIdleSec += dt;
      if (this.cameraOrbitIdleSec > 2.2) {
        const recenter = Math.exp(-3.4 * dt);
        this.cameraOrbitYaw *= recenter;
        this.cameraOrbitPitch *= recenter;
      }
    }

    const orbitYaw = this.cameraOrbitYaw;
    const orbitPitch = this.cameraOrbitPitch;
    const viewYaw = p.yaw + orbitYaw;
    const viewFwdX = Math.sin(viewYaw);
    const viewFwdZ = Math.cos(viewYaw);
    const aspect = this.camera.aspect || 1;
    const distScale = computeAspectDistanceMultiplier(aspect, 1.38);

    if (this.phase === 'finished' && (this.celebrationSec >= 5.8 || p.retiredCrash)) {
      const podiumCam = this.trackScene.getPodiumCameraTarget(this.celebrationSec, this.photoCamMode);
      const dx = (podiumCam.pos.x - podiumCam.look.x) * distScale;
      const dz = (podiumCam.pos.z - podiumCam.look.z) * distScale;
      const cosO = Math.cos(orbitYaw);
      const sinO = Math.sin(orbitYaw);
      const rotPosX = podiumCam.look.x + dx * cosO - dz * sinO;
      const rotPosZ = podiumCam.look.z + dx * sinO + dz * cosO;
      const rotPosY = THREE.MathUtils.clamp(podiumCam.pos.y + orbitPitch * 4.5, 1.1, 16);
      _vPos.set(rotPosX, rotPosY, rotPosZ);

      if (!this.camInitialized) {
        this.camCurrentPos.copy(_vPos);
        this.camCurrentLook.copy(podiumCam.look);
        this.camInitialized = true;
      } else {
        const alpha = 1 - Math.exp(-4.5 * dt);
        this.camCurrentPos.lerp(_vPos, alpha);
        this.camCurrentLook.lerp(podiumCam.look, alpha);
      }
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
      const nextPodiumFov = computeAspectAwareFov(
        THREE.MathUtils.clamp(48 + camTweaks.fovOffset * 0.4, 36, 78),
        aspect,
        62,
        92
      );
      if (Math.abs(nextPodiumFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextPodiumFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.cameraMode === 'chase') {
      if (p.pitPhase === 'servicing') {
        const rightX = -Math.cos(p.yaw);
        const rightZ = Math.sin(p.yaw);
        _vPos.set(
          p.x - rightX * 4.5 * distScale + fwdX * 4.2 * distScale,
          2.25 + (distScale - 1) * 0.6,
          p.z - rightZ * 4.5 * distScale + fwdZ * 4.2 * distScale
        );
        _vLook.set(p.x, 0.78, p.z);
      } else {
        const distBack = (camTweaks.chaseDistance + speedRatio * 0.9) * distScale;
        const height = THREE.MathUtils.clamp(
          camTweaks.chaseHeight * (1 + (distScale - 1) * 0.45) + speedRatio * 0.15 + orbitPitch * 2.4,
          0.8,
          5.6
        );
        const lookDist = 8 + camTweaks.lookAhead * 8;
        _vPos.set(p.x - viewFwdX * distBack, height, p.z - viewFwdZ * distBack);
        _vLook.set(p.x + viewFwdX * lookDist, 0.95, p.z + viewFwdZ * lookDist);
      }

      if (!this.camInitialized) {
        this.camCurrentPos.copy(_vPos);
        this.camCurrentLook.copy(_vLook);
        this.camInitialized = true;
      } else {
        const alphaPos = 1 - Math.exp(-10 * dt);
        const alphaLook = 1 - Math.exp(-14 * dt);
        this.camCurrentPos.lerp(_vPos, alphaPos);
        this.camCurrentLook.lerp(_vLook, alphaLook);
      }

      this.camera.position.set(
        this.camCurrentPos.x + shakeX,
        this.camCurrentPos.y + shakeY,
        this.camCurrentPos.z
      );
      this.camera.lookAt(this.camCurrentLook);
      const baseChaseFov =
        p.pitPhase === 'servicing'
          ? 46
          : THREE.MathUtils.clamp(58 + speedRatio * 15 + camTweaks.fovOffset, 42, 92);
      const nextFov = computeAspectAwareFov(baseChaseFov, aspect, p.pitPhase === 'servicing' ? 60 : 68, 98);
      if (Math.abs(nextFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraMode === 'cockpit') {
      const eyeY = 0.715 + p.y;
      _vPos.set(p.x + fwdX * 0.08, eyeY, p.z + fwdZ * 0.08);
      _vLook.set(p.x + viewFwdX * 20, eyeY - 0.16 - orbitPitch * 3.5, p.z + viewFwdZ * 20);
      this.camera.position.set(_vPos.x + shakeX * 0.35, _vPos.y + shakeY * 0.35, _vPos.z);
      this.camera.lookAt(_vLook);
      const nextFov = computeAspectAwareFov(
        THREE.MathUtils.clamp(66 + speedRatio * 7 + camTweaks.fovOffset, 48, 94),
        aspect,
        70,
        100
      );
      if (Math.abs(nextFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraMode === 'tcam') {
      _vPos.set(p.x - fwdX * 0.42, 1.32, p.z - fwdZ * 0.42);
      _vLook.set(p.x + viewFwdX * 22, 0.55 - orbitPitch * 3.5, p.z + viewFwdZ * 22);
      this.camera.position.set(_vPos.x + shakeX * 0.5, _vPos.y + shakeY * 0.5, _vPos.z);
      this.camera.lookAt(_vLook);
      const nextFov = computeAspectAwareFov(
        THREE.MathUtils.clamp(64 + speedRatio * 10 + camTweaks.fovOffset, 46, 94),
        aspect,
        70,
        100
      );
      if (Math.abs(nextFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraMode === 'nose') {
      _vPos.set(p.x + fwdX * 2.25, 0.44, p.z + fwdZ * 2.25);
      _vLook.set(p.x + viewFwdX * 28, 0.38 - orbitPitch * 3.0, p.z + viewFwdZ * 28);
      this.camera.position.set(_vPos.x + shakeX * 0.4, _vPos.y + shakeY * 0.4, _vPos.z);
      this.camera.lookAt(_vLook);
      const nextFov = computeAspectAwareFov(
        THREE.MathUtils.clamp(68 + speedRatio * 12 + camTweaks.fovOffset, 48, 96),
        aspect,
        70,
        100
      );
      if (Math.abs(nextFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraMode === 'broadcast') {
      const zoneBucket = Math.floor(p.trackProgress * 8) / 8;
      if (zoneBucket !== this.lastBroadcastAnchorProgress) {
        this.lastBroadcastAnchorProgress = zoneBucket;
        const anchorProgress = (zoneBucket + 0.065) % 1;
        const s = sampleTrackAtProgress(this.activeTrack, anchorProgress);
        this.broadcastCamPos.set(s.x + s.nx * 14.5, 6.2, s.z + s.nz * 14.5);
      }
      this.camera.position.set(
        this.broadcastCamPos.x + Math.sin(orbitYaw) * 3.5,
        THREE.MathUtils.clamp(this.broadcastCamPos.y + orbitPitch * 4.0, 2.2, 13.5),
        this.broadcastCamPos.z + (1 - Math.cos(orbitYaw)) * 3.5
      );
      _vLook.set(p.x + Math.sin(orbitYaw) * 2.5, 0.65 - orbitPitch * 1.4, p.z);
      this.camera.lookAt(_vLook);
      const dist = this.camera.position.distanceTo(_vLook);
      const nextFov = computeAspectAwareFov(
        THREE.MathUtils.clamp(56 - dist * 0.16, 26, 52),
        aspect,
        56,
        86
      );
      if (Math.abs(nextFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    }
    void _vFwd;
    void _vUp;
  }

  private computeRadarTargets(player: CarPhysicsState): RadarCarTarget[] {
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);
    const rightX = -Math.cos(player.yaw);
    const rightZ = Math.sin(player.yaw);
    const targets: RadarCarTarget[] = [];

    for (const ent of this.cars) {
      const other = ent.physics;
      if (other.id === player.id) continue;
      const dx = other.x - player.x;
      const dz = other.z - player.z;
      const distM = Math.hypot(dx, dz);
      if (distM > 45) continue;
      const meta = this.metaMap.get(other.id);
      targets.push({
        id: other.id,
        code: meta?.code ?? 'AI',
        teamColor: meta?.teamColor ?? '#94A3B8',
        dxRight: dx * rightX + dz * rightZ,
        dzForward: dx * fwdX + dz * fwdZ,
        distM,
      });
    }
    targets.sort((a, b) => a.distM - b.distM);
    return targets;
  }

  private isCarInSlipstream(car: CarPhysicsState, allCars: CarPhysicsState[]): boolean {
    if (car.speedMs < 28) return false;
    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const rightX = -Math.cos(car.yaw);
    const rightZ = Math.sin(car.yaw);
    for (const other of allCars) {
      if (other.id === car.id) continue;
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const ahead = dx * fwdX + dz * fwdZ;
      if (ahead > 3.5 && ahead < 38) {
        const side = Math.abs(dx * rightX + dz * rightZ);
        if (side < 2.2) return true;
      }
    }
    return false;
  }

  private emitHudSnapshot() {
    const player = this.getPlayerEntity()?.physics;
    const standings =
      this.carPhysicsList.length > 0
        ? buildSortedStandings(
            this.carPhysicsList,
            this.metaMap,
            this.activeTrack.totalLength,
            { sortByBestLap: this.isTimedSession() }
          )
        : [];
    const playerStanding = standings.find((s) => s.isPlayer);
    const activeSetup = this.getActiveSetup();
    const fuelKg = player ? player.fuelKg : activeSetup.fuelLoadKg;
    const fuelBurnPerLapKg = player ? player.fuelBurnPerLapKg : 1.65;
    const fuelLapsRemaining = fuelBurnPerLapKg > 0.1 ? fuelKg / fuelBurnPerLapKg : 99;

    const activeCompound = player ? player.tyreCompound : this.settings.tyreCompound;
    const isSlickActive =
      activeCompound === 'soft' || activeCompound === 'medium' || activeCompound === 'hard';
    const wrongTyreAlert =
      this.trackWetness >= 0.3 && isSlickActive
        ? 'slicks_wet'
        : this.trackWetness < 0.14 && !isSlickActive
          ? 'wets_dry'
          : 'none';

    const snapshot: HudSnapshot = {
      phase: this.phase,
      sessionMode: this.sessionMode,
      trackId: this.activeTrackId,
      trackName: this.activeTrack.name,
      countdownLights: this.countdownLights,
      lightsOutFlash: this.lightsOutFlashTimer > 0,
      cameraMode: this.cameraMode,
      mfdPage: this.mfdPage,
      speedKmh: player ? Math.round(player.speedMs * 3.6) : 0,
      gear: player ? player.gear : 1,
      rpm: player ? Math.round(player.rpm) : 4200,
      maxRpm: 13200,
      throttle: player ? player.throttle : 0,
      brake: player ? player.brake : 0,
      steerAngle: player ? player.steerAngle : 0,
      drsAvailable: player ? player.drsAvailable : false,
      drsActive: player ? player.drsActive : false,
      ersPct: player ? Math.round(player.ersPct) : 100,
      ersActive: player ? player.ersActive : false,
      inSlipstream: player ? player.inSlipstream : false,
      tyreTempC: player ? Math.round(player.tyreTempC) : 86,
      tyreWearPct: player ? Math.round(player.tyreWearPct) : 0,
      tyreGripPct: player ? player.tyreGripPct : 100,
      tyreCompound: activeCompound,
      wrongTyreAlert,
      fuelKg: Math.round(fuelKg * 10) / 10,
      fuelCapacityKg: player ? player.fuelCapacityKg : Math.max(50, activeSetup.fuelLoadKg),
      fuelBurnPerLapKg: Math.round(fuelBurnPerLapKg * 100) / 100,
      fuelLapsRemaining: Math.round(fuelLapsRemaining * 10) / 10,
      activeSetup,
      radarTargets: player && this.phase === 'racing' ? this.computeRadarTargets(player) : [],
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
      ffbTorque: player ? Math.round(player.ffbTorque * 100) / 100 : 0,
      podiumCutsceneSec: this.podiumCutsceneSec,
      celebrationStage:
        this.phase === 'finished'
          ? computeCelebrationStage(this.celebrationSec, this.skipToVictoryOverlay)
          : 'none',
      celebrationSec: this.celebrationSec,
      cameraFlashOpacity: this.cameraFlashOpacity,
      slowMoActive: this.phase === 'finished' && this.slowMoTimer > 0,
      fastestLapDriver: this.phase === 'finished' ? computeRaceAwards(standings).fastestLapDriver : null,
      driverOfTheDay: this.phase === 'finished' ? computeRaceAwards(standings).driverOfTheDay : null,
      pitPhase: player ? player.pitPhase : 'none',
      pitRequested: player ? player.pitRequested : false,
      pitNextCompound: player ? player.pitNextCompound : this.settings.tyreCompound,
      pitServiceProgress: player
        ? Math.min(1, player.pitServiceTimerSec / PIT_LANE_CONFIG.serviceDurationSec)
        : 0,
      pitStopsCompleted: player ? player.pitStopsCompleted : 0,
      weatherCondition: this.weatherCondition,
      rainIntensity: this.rainIntensity,
      trackWetness: this.trackWetness,
      damagePct: player ? Math.round(player.damagePct) : 0,
      frontWingDamaged: player ? player.frontWingDamaged : false,
      retiredCrash: player ? player.retiredCrash : false,
      engineTempC: player ? Math.round(player.engineTempC) : 88,
      radioMessage: this.radioMessage,
      offTrack: player ? player.offTrack : false,
      wrongWay: player ? player.wrongWay : false,
      currentLap: player ? player.lap : 1,
      totalLaps: this.activeRaceLaps,
      currentLapTimeMs: player ? player.currentLapTimeMs : 0,
      bestLapTimeMs: player ? player.bestLapTimeMs : null,
      lastLapTimeMs: player ? player.lastLapTimeMs : null,
      currentLapInvalidated: player ? player.currentLapInvalidated : false,
      trackLimitWarnings: player ? player.trackLimitWarnings : 0,
      penaltySeconds: player ? player.penaltySeconds : 0,
      penaltyNotice: this.penaltyNotice,
      sectorIndex: player ? player.sectorReached : 0,
      sectorTimesMs: player ? [...player.sectorTimesMs] : [null, null, null],
      playerPosition: playerStanding ? playerStanding.position : 1,
      totalCars: this.cars.length,
      sessionRemainingSec:
        this.sessionRemainingSec !== null ? Math.ceil(this.sessionRemainingSec) : null,
      standings,
    };

    this.lastHudSnapshot = snapshot;
    this.onHudUpdate(snapshot);

    if (this.telemetryChannel && this.phase === 'racing') {
      try {
        this.telemetryChannel.postMessage({
          timestampMs: Date.now(),
          trackId: snapshot.trackId,
          lap: snapshot.currentLap,
          speedKmh: snapshot.speedKmh,
          gear: snapshot.gear,
          rpm: snapshot.rpm,
          throttle: snapshot.throttle,
          brake: snapshot.brake,
          tyreWearPct: snapshot.tyreWearPct,
          tyreTempC: snapshot.tyreTempC,
          fuelKg: snapshot.fuelKg,
          fuelBurnPerLapKg: snapshot.fuelBurnPerLapKg,
          ffbTorque: snapshot.ffbTorque,
          radarTargets: snapshot.radarTargets,
        });
      } catch {
        // Ignore closed channel
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.telemetryChannel?.close();
    this.resizeObserver.disconnect();
    window.removeEventListener('pointermove', this.handleCanvasPointerMove);
    window.removeEventListener('pointerup', this.handleCanvasPointerUp);
    window.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerdown', this.handleUserGesture);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.removeEventListener('touchstart', this.handleCanvasTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.handleCanvasTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.handleCanvasTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.handleCanvasTouchEnd);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.clearRaceCars();
    this.showcaseRig.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.envRenderTarget.dispose();
    this.skyReflectionTex.dispose();
    this.audio.dispose();
    this.trackScene.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
