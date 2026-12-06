export type DrivingMode = 'arcade' | 'realistic' | 'simulator';
export type DifficultyLevel = 'beginner' | 'amateur' | 'professional' | 'legend';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type TyreCompound = 'soft' | 'medium' | 'hard' | 'inter' | 'wet';
export type WeatherMode = 'dynamic' | 'clear' | 'rain';
export type WeatherCondition = 'dry' | 'drizzle' | 'rain' | 'storm';
export type GearboxMode = 'automatic' | 'manual';
export type CameraMode = 'chase' | 'cockpit' | 'tcam' | 'nose' | 'broadcast';
export type RaceSessionMode =
  | 'quick_race'
  | 'free_practice'
  | 'qualifying'
  | 'time_trial'
  | 'championship';
export type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'finished';
export type TrackSizeCategory = 'small' | 'medium' | 'large';
export type TrackBiome =
  | 'parkland'
  | 'heritage'
  | 'harbor'
  | 'forest'
  | 'alpine'
  | 'coastal'
  | 'sunset'
  | 'desert_night'
  | 'city_night';
export type TrackId =
  | 'austria_ring'
  | 'interlagos_bowl'
  | 'zandvoort_dunes'
  | 'hungaro_twist'
  | 'montreal_isle'
  | 'silvervale_gp'
  | 'monza_veloce'
  | 'marina_street'
  | 'imola_classic'
  | 'catalunya_gp'
  | 'ardennes_spa'
  | 'suzuka_s'
  | 'baku_fortress'
  | 'jeddah_corniche'
  | 'vegas_strip';
export type MfdPage = 'radar' | 'telemetry' | 'setup';
export type ChampionshipGridRule = 'normal' | 'back_of_grid' | 'reverse_standings';
export type ChampionshipFieldRule = 'all_teams' | 'rookies_only';
export type ChampionshipWeatherRule = 'dynamic' | 'wet_challenge' | 'dry_only';
export type WrongTyreAlert = 'none' | 'slicks_wet' | 'wets_dry';
export type CelebrationStage =
  | 'none'
  | 'cooldown_donuts'
  | 'parc_ferme'
  | 'podium_ceremony'
  | 'victory_overlay';
export type PodiumPhotoCamera = 'auto' | 'wide' | 'p1_closeup' | 'drone' | 'parc_ferme';

export type HairStyle = 'short' | 'fade' | 'curly' | 'long' | 'slick';

export interface CarSetupProfile {
  frontWing: number; // 1..50 aero angle
  rearWing: number; // 1..50 aero angle
  suspensionStiffness: number; // 1..10
  rideHeightMm: number; // 12..34
  frontTyrePsi: number; // 21.5..25.5
  rearTyrePsi: number; // 19.5..23.5
  fuelLoadKg: number; // 12..110
}

export interface CameraTweaks {
  fovOffset: number; // -12..+18 degrees
  chaseDistance: number; // 4.8..8.5 meters
  chaseHeight: number; // 1.6..3.4 meters
  lookAhead: number; // 0..1
  shakeScale: number; // 0..1.5
}

export interface RealismMods {
  damageMultiplier: number; // 0.5, 1.0, 1.8
  tyreWearMultiplier: number; // 0.5, 1.0, 2.0
  fuelBurnEnabled: boolean;
  ffbStrength: number; // 0..1.5
}

export interface InputBindings {
  drsKey: string;
  ersKey: string;
  mfdKey: string;
  boxKey: string;
  cameraKey: string;
  shiftUpKey: string;
  shiftDownKey: string;
  // Gamepad button indices (Standard Gamepad mapping)
  padDrsBtn: number;
  padErsBtn: number;
  padMfdBtn: number;
  padBoxBtn: number;
  padCameraBtn: number;
  padShiftUpBtn: number;
  padShiftDownBtn: number;
}

export interface ChampionshipConfig {
  name: string;
  calendar: TrackId[];
  lapsPerRace: number;
  gridRule: ChampionshipGridRule;
  fieldRule: ChampionshipFieldRule;
  weatherRule: ChampionshipWeatherRule;
}

export interface ChampionshipStandingRow {
  driverId: string;
  code: string;
  name: string;
  teamShortName: string;
  teamColor: string;
  isPlayer: boolean;
  points: number;
  wins: number;
  podiums: number;
}

export interface ChampionshipState {
  active: boolean;
  config: ChampionshipConfig;
  roundIndex: number; // 0..calendar.length - 1
  completedRounds: number;
  standings: ChampionshipStandingRow[];
}

export interface CustomDriverProfile {
  name: string;
  code: string;
  number: number;
  nationality: string;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  helmetPrimary: string;
  helmetAccent: string;
  visorColor: string;
  suitPrimary: string;
  suitAccent: string;
  bio: string;
}

export interface DriverProfile {
  id: string;
  name: string;
  code: string;
  number: number;
  nationality: string;
  helmetPrimary: string;
  helmetAccent: string;
  visorColor?: string;
  suitPrimary?: string;
  isRookie?: boolean;
  skillRating: number; // 0.85 - 1.00
  aggression: number; // 0 - 1
}

export interface TeamProfile {
  id: string;
  name: string;
  shortName: string;
  chassisName: string;
  powerUnit: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  performanceRating: number; // 0.88 - 1.00
  isOfficialLicensedArtwork: boolean;
  drivers: [DriverProfile, DriverProfile];
}

export interface RaceSettings {
  teamId: string;
  driverId: string;
  useCustomDriver: boolean;
  customDriver: CustomDriverProfile;
  trackId: TrackId;
  trackSetups: Record<TrackId, CarSetupProfile>;
  cameraTweaks: CameraTweaks;
  realismMods: RealismMods;
  inputBindings: InputBindings;
  showProximityRadar: boolean;
  drivingMode: DrivingMode;
  difficulty: DifficultyLevel;
  graphicsQuality: GraphicsQuality;
  tyreCompound: TyreCompound;
  weatherMode: WeatherMode;
  hasSelectedExperienceMode: boolean;
  gearboxMode: GearboxMode;
  totalLaps: number;
  muted: boolean;
}

export interface PenaltyAlert {
  title: string;
  detail: string;
  severity: 'warning' | 'penalty';
}

export interface RadarCarTarget {
  id: string;
  code: string;
  teamColor: string;
  dxRight: number; // meters right of player car
  dzForward: number; // meters ahead of player car
  distM: number;
}

export interface HudDriverEntry {
  id: string;
  code: string;
  name: string;
  teamShortName: string;
  teamColor: string;
  helmetColor?: string;
  helmetAccent?: string;
  suitColor?: string;
  number: number;
  gridPosition?: number;
  isPlayer: boolean;
  position: number;
  lap: number;
  progress: number; // 0..1 within current lap
  totalProgress: number;
  gapSeconds: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  totalTimeMs: number;
  penaltySeconds: number;
  trackLimitWarnings: number;
  damagePct: number;
  retiredCrash: boolean;
  finished: boolean;
  x: number;
  z: number;
}

export type PitStopPhase = 'none' | 'requested' | 'in_lane' | 'servicing' | 'exiting';

export interface HudSnapshot {
  phase: GamePhase;
  sessionMode: RaceSessionMode;
  trackId: TrackId;
  trackName: string;
  countdownLights: number; // 0..5 red lights, -1 = lights out
  lightsOutFlash: boolean;
  cameraMode: CameraMode;
  mfdPage: MfdPage;
  speedKmh: number;
  gear: number; // -1 = R, 0 = N, 1..8
  rpm: number;
  maxRpm: number;
  throttle: number;
  brake: number;
  steerAngle: number;
  drsAvailable: boolean;
  drsActive: boolean;
  ersPct: number;
  ersActive: boolean;
  inSlipstream: boolean;
  tyreTempC: number;
  tyreWearPct: number;
  tyreGripPct: number;
  tyreCompound: TyreCompound;
  wrongTyreAlert: WrongTyreAlert;
  fuelKg: number;
  fuelCapacityKg: number;
  fuelBurnPerLapKg: number;
  fuelLapsRemaining: number;
  activeSetup: CarSetupProfile;
  radarTargets: RadarCarTarget[];
  gamepadConnected: boolean;
  gamepadName: string;
  ffbTorque: number;
  podiumCutsceneSec: number;
  celebrationStage: CelebrationStage;
  celebrationSec: number;
  cameraFlashOpacity: number;
  slowMoActive: boolean;
  fastestLapDriver: { code: string; name: string; teamColor: string; lapTimeMs: number } | null;
  driverOfTheDay: { code: string; name: string; teamColor: string; reason: string } | null;
  pitPhase: PitStopPhase;
  pitRequested: boolean;
  pitNextCompound: TyreCompound;
  pitServiceProgress: number; // 0..1 during pit stop
  pitStopsCompleted: number;
  weatherCondition: WeatherCondition;
  rainIntensity: number; // 0..1
  trackWetness: number; // 0..1
  damagePct: number; // 0..100
  frontWingDamaged: boolean;
  retiredCrash: boolean;
  engineTempC: number;
  radioMessage: { text: string; urgent: boolean } | null;
  offTrack: boolean;
  wrongWay: boolean;
  currentLap: number;
  totalLaps: number;
  currentLapTimeMs: number;
  bestLapTimeMs: number | null;
  lastLapTimeMs: number | null;
  currentLapInvalidated: boolean;
  trackLimitWarnings: number;
  penaltySeconds: number;
  penaltyNotice: PenaltyAlert | null;
  sectorIndex: number; // 0, 1, 2
  sectorTimesMs: [number | null, number | null, number | null];
  playerPosition: number;
  totalCars: number;
  sessionRemainingSec: number | null;
  standings: HudDriverEntry[];
}

export type ShortcutIconStyle = 'shield' | 'checkered' | 'helmet' | 'tachometer';
export type ShortcutIconShape = 'rounded' | 'circle' | 'squircle';
export type ShortcutDisplayMode = 'standalone' | 'fullscreen' | 'browser';

export interface ShortcutPreferences {
  shortName: string;
  iconStyle: ShortcutIconStyle;
  accentColor: string;
  iconShape: ShortcutIconShape;
  displayMode: ShortcutDisplayMode;
}

