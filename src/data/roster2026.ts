import type {
  CameraTweaks,
  CarSetupProfile,
  CustomDriverProfile,
  DriverProfile,
  InputBindings,
  RaceSettings,
  RealismMods,
  TeamProfile,
  TrackId,
} from '../game/types';

/**
 * Editable season-based 2026 Formula Grid Roster.
 * Livery colors and chassis designs are original procedural game artwork.
 */
export const ROSTER_2026: TeamProfile[] = [
  {
    id: 'ferrari',
    name: 'Scuderia Rossa',
    shortName: 'FER',
    chassisName: 'SF-26 Concept',
    powerUnit: '067/6 Hybrid',
    primaryColor: '#C8102E',
    secondaryColor: '#141519',
    accentColor: '#FACC15',
    performanceRating: 0.99,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'leclerc',
        name: 'Charles Leclerc',
        code: 'LEC',
        number: 16,
        nationality: 'MON',
        helmetPrimary: '#E11D48',
        helmetAccent: '#FFFFFF',
        skillRating: 0.98,
        aggression: 0.85,
      },
      {
        id: 'hamilton',
        name: 'Lewis Hamilton',
        code: 'HAM',
        number: 44,
        nationality: 'GBR',
        helmetPrimary: '#FACC15',
        helmetAccent: '#9333EA',
        skillRating: 0.98,
        aggression: 0.82,
      },
    ],
  },
  {
    id: 'mclaren',
    name: 'Papaya Works Racing',
    shortName: 'MCL',
    chassisName: 'MCL40 Concept',
    powerUnit: 'M16 E-Tech',
    primaryColor: '#FF7A00',
    secondaryColor: '#181A20',
    accentColor: '#0EA5E9',
    performanceRating: 1.0,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'norris',
        name: 'Lando Norris',
        code: 'NOR',
        number: 4,
        nationality: 'GBR',
        helmetPrimary: '#A3E635',
        helmetAccent: '#111827',
        skillRating: 0.99,
        aggression: 0.84,
      },
      {
        id: 'piastri',
        name: 'Oscar Piastri',
        code: 'PIA',
        number: 81,
        nationality: 'AUS',
        helmetPrimary: '#F97316',
        helmetAccent: '#0F172A',
        skillRating: 0.97,
        aggression: 0.78,
      },
    ],
  },
  {
    id: 'red_bull',
    name: 'Milton Keynes Bulls',
    shortName: 'RBR',
    chassisName: 'RB22 Concept',
    powerUnit: 'DM01 Hybrid',
    primaryColor: '#14224A',
    secondaryColor: '#0C1224',
    accentColor: '#EF4444',
    performanceRating: 0.99,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'verstappen',
        name: 'Max Verstappen',
        code: 'VER',
        number: 1,
        nationality: 'NED',
        helmetPrimary: '#F8FAFC',
        helmetAccent: '#EF4444',
        skillRating: 1.0,
        aggression: 0.94,
      },
      {
        id: 'hadjar',
        name: 'Isack Hadjar',
        code: 'HAD',
        number: 6,
        nationality: 'FRA',
        helmetPrimary: '#1D4ED8',
        helmetAccent: '#FACC15',
        isRookie: true,
        skillRating: 0.91,
        aggression: 0.8,
      },
    ],
  },
  {
    id: 'mercedes',
    name: 'Silver Arrows GP',
    shortName: 'MER',
    chassisName: 'W17 Concept',
    powerUnit: 'M17 E-Performance',
    primaryColor: '#9CA3AF',
    secondaryColor: '#11151B',
    accentColor: '#14B8A6',
    performanceRating: 0.97,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'russell',
        name: 'George Russell',
        code: 'RUS',
        number: 63,
        nationality: 'GBR',
        helmetPrimary: '#14B8A6',
        helmetAccent: '#0F172A',
        skillRating: 0.96,
        aggression: 0.79,
      },
      {
        id: 'antonelli',
        name: 'Kimi Antonelli',
        code: 'ANT',
        number: 12,
        nationality: 'ITA',
        helmetPrimary: '#2563EB',
        helmetAccent: '#38BDF8',
        isRookie: true,
        skillRating: 0.93,
        aggression: 0.83,
      },
    ],
  },
  {
    id: 'aston_martin',
    name: 'British Racing Green',
    shortName: 'AMR',
    chassisName: 'AMR26 Concept',
    powerUnit: 'RA626H',
    primaryColor: '#065F46',
    secondaryColor: '#0A2E25',
    accentColor: '#A3E635',
    performanceRating: 0.94,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'alonso',
        name: 'Fernando Alonso',
        code: 'ALO',
        number: 14,
        nationality: 'ESP',
        helmetPrimary: '#2563EB',
        helmetAccent: '#FACC15',
        skillRating: 0.97,
        aggression: 0.88,
      },
      {
        id: 'stroll',
        name: 'Lance Stroll',
        code: 'STR',
        number: 18,
        nationality: 'CAN',
        helmetPrimary: '#059669',
        helmetAccent: '#F8FAFC',
        skillRating: 0.89,
        aggression: 0.72,
      },
    ],
  },
  {
    id: 'williams',
    name: 'Grove Heritage GP',
    shortName: 'WIL',
    chassisName: 'FW48 Concept',
    powerUnit: 'M17 E-Performance',
    primaryColor: '#1D4ED8',
    secondaryColor: '#0B1638',
    accentColor: '#38BDF8',
    performanceRating: 0.93,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'sainz',
        name: 'Carlos Sainz',
        code: 'SAI',
        number: 55,
        nationality: 'ESP',
        helmetPrimary: '#DC2626',
        helmetAccent: '#FACC15',
        skillRating: 0.95,
        aggression: 0.8,
      },
      {
        id: 'albon',
        name: 'Alexander Albon',
        code: 'ALB',
        number: 23,
        nationality: 'THA',
        helmetPrimary: '#1E3A8A',
        helmetAccent: '#F43F5E',
        skillRating: 0.93,
        aggression: 0.76,
      },
    ],
  },
  {
    id: 'alpine',
    name: 'Enstone Bleu GP',
    shortName: 'ALP',
    chassisName: 'A526 Concept',
    powerUnit: 'M17 E-Performance',
    primaryColor: '#0284C7',
    secondaryColor: '#151822',
    accentColor: '#EC4899',
    performanceRating: 0.91,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'gasly',
        name: 'Pierre Gasly',
        code: 'GAS',
        number: 10,
        nationality: 'FRA',
        helmetPrimary: '#EC4899',
        helmetAccent: '#0F172A',
        skillRating: 0.92,
        aggression: 0.77,
      },
      {
        id: 'colapinto',
        name: 'Franco Colapinto',
        code: 'COL',
        number: 43,
        nationality: 'ARG',
        helmetPrimary: '#38BDF8',
        helmetAccent: '#FACC15',
        isRookie: true,
        skillRating: 0.9,
        aggression: 0.84,
      },
    ],
  },
  {
    id: 'racing_bulls',
    name: 'Faenza Toro Racing',
    shortName: 'VCB',
    chassisName: 'VCARB-03 Concept',
    powerUnit: 'DM01 Hybrid',
    primaryColor: '#F1F5F9',
    secondaryColor: '#1E293B',
    accentColor: '#2563EB',
    performanceRating: 0.92,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'lawson',
        name: 'Liam Lawson',
        code: 'LAW',
        number: 30,
        nationality: 'NZL',
        helmetPrimary: '#EC4899',
        helmetAccent: '#F8FAFC',
        skillRating: 0.91,
        aggression: 0.85,
      },
      {
        id: 'lindblad',
        name: 'Arvid Lindblad',
        code: 'LIN',
        number: 41,
        nationality: 'GBR',
        helmetPrimary: '#3B82F6',
        helmetAccent: '#EF4444',
        isRookie: true,
        skillRating: 0.89,
        aggression: 0.82,
      },
    ],
  },
  {
    id: 'haas',
    name: 'Kannapolis Haas GP',
    shortName: 'HAA',
    chassisName: 'VF-26 Concept',
    powerUnit: '067/6 Hybrid',
    primaryColor: '#E2E8F0',
    secondaryColor: '#17171B',
    accentColor: '#DC2626',
    performanceRating: 0.9,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'bearman',
        name: 'Oliver Bearman',
        code: 'BEA',
        number: 87,
        nationality: 'GBR',
        helmetPrimary: '#DC2626',
        helmetAccent: '#FFFFFF',
        isRookie: true,
        skillRating: 0.91,
        aggression: 0.81,
      },
      {
        id: 'camara',
        name: 'Rafael Camara',
        code: 'CAM',
        number: 50,
        nationality: 'BRA',
        helmetPrimary: '#16A34A',
        helmetAccent: '#FACC15',
        isRookie: true,
        skillRating: 0.88,
        aggression: 0.78,
      },
    ],
  },
  {
    id: 'audi',
    name: 'Ingolstadt Rings GP',
    shortName: 'AUD',
    chassisName: 'R26 Concept',
    powerUnit: 'Audi F1-26',
    primaryColor: '#64748B',
    secondaryColor: '#0F1115',
    accentColor: '#F97316',
    performanceRating: 0.91,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'hulkenberg',
        name: 'Nico Hulkenberg',
        code: 'HUL',
        number: 27,
        nationality: 'GER',
        helmetPrimary: '#F97316',
        helmetAccent: '#111827',
        skillRating: 0.93,
        aggression: 0.75,
      },
      {
        id: 'bortoleto',
        name: 'Gabriel Bortoleto',
        code: 'BOR',
        number: 5,
        nationality: 'BRA',
        helmetPrimary: '#22C55E',
        helmetAccent: '#FACC15',
        isRookie: true,
        skillRating: 0.9,
        aggression: 0.8,
      },
    ],
  },
  {
    id: 'cadillac',
    name: 'Detroit Crest GP',
    shortName: 'CAD',
    chassisName: 'CAD-26 Concept',
    powerUnit: '067/6 Hybrid',
    primaryColor: '#1E293B',
    secondaryColor: '#090D16',
    accentColor: '#F59E0B',
    performanceRating: 0.89,
    isOfficialLicensedArtwork: false,
    drivers: [
      {
        id: 'perez',
        name: 'Sergio Perez',
        code: 'PER',
        number: 11,
        nationality: 'MEX',
        helmetPrimary: '#F59E0B',
        helmetAccent: '#16A34A',
        skillRating: 0.92,
        aggression: 0.77,
      },
      {
        id: 'bottas',
        name: 'Valtteri Bottas',
        code: 'BOT',
        number: 77,
        nationality: 'FIN',
        helmetPrimary: '#38BDF8',
        helmetAccent: '#F8FAFC',
        skillRating: 0.92,
        aggression: 0.74,
      },
    ],
  },
];

export const DEFAULT_CUSTOM_DRIVER: CustomDriverProfile = {
  name: 'Alex Mercer',
  code: 'MER',
  number: 99,
  nationality: 'GBR',
  skinTone: '#E0AC8B',
  hairStyle: 'short',
  hairColor: '#1E1B18',
  helmetPrimary: '#E10600',
  helmetAccent: '#FACC15',
  visorColor: '#F59E0B',
  suitPrimary: '#111827',
  suitAccent: '#E10600',
  bio: 'Rookie single-seater champion stepping up to the 2026 Formula grid.',
};

export const DEFAULT_TRACK_SETUPS: Record<TrackId, CarSetupProfile> = {
  austria_ring: {
    frontWing: 18,
    rearWing: 20,
    suspensionStiffness: 7,
    rideHeightMm: 19,
    frontTyrePsi: 23.6,
    rearTyrePsi: 21.6,
    fuelLoadKg: 38,
  },
  interlagos_bowl: {
    frontWing: 30,
    rearWing: 32,
    suspensionStiffness: 6,
    rideHeightMm: 22,
    frontTyrePsi: 23.1,
    rearTyrePsi: 21.1,
    fuelLoadKg: 38,
  },
  zandvoort_dunes: {
    frontWing: 40,
    rearWing: 42,
    suspensionStiffness: 7,
    rideHeightMm: 24,
    frontTyrePsi: 22.8,
    rearTyrePsi: 20.8,
    fuelLoadKg: 36,
  },
  hungaro_twist: {
    frontWing: 44,
    rearWing: 46,
    suspensionStiffness: 7,
    rideHeightMm: 25,
    frontTyrePsi: 22.5,
    rearTyrePsi: 20.5,
    fuelLoadKg: 36,
  },
  montreal_isle: {
    frontWing: 16,
    rearWing: 18,
    suspensionStiffness: 5,
    rideHeightMm: 24,
    frontTyrePsi: 23.4,
    rearTyrePsi: 21.4,
    fuelLoadKg: 40,
  },
  silvervale_gp: {
    frontWing: 28,
    rearWing: 30,
    suspensionStiffness: 6,
    rideHeightMm: 22,
    frontTyrePsi: 23.2,
    rearTyrePsi: 21.2,
    fuelLoadKg: 42,
  },
  monza_veloce: {
    frontWing: 12,
    rearWing: 14,
    suspensionStiffness: 5,
    rideHeightMm: 18,
    frontTyrePsi: 23.8,
    rearTyrePsi: 21.8,
    fuelLoadKg: 46,
  },
  marina_street: {
    frontWing: 46,
    rearWing: 48,
    suspensionStiffness: 8,
    rideHeightMm: 28,
    frontTyrePsi: 22.4,
    rearTyrePsi: 20.4,
    fuelLoadKg: 38,
  },
  imola_classic: {
    frontWing: 29,
    rearWing: 31,
    suspensionStiffness: 5,
    rideHeightMm: 25,
    frontTyrePsi: 23.0,
    rearTyrePsi: 21.0,
    fuelLoadKg: 42,
  },
  catalunya_gp: {
    frontWing: 38,
    rearWing: 40,
    suspensionStiffness: 7,
    rideHeightMm: 21,
    frontTyrePsi: 22.9,
    rearTyrePsi: 20.9,
    fuelLoadKg: 44,
  },
  ardennes_spa: {
    frontWing: 20,
    rearWing: 22,
    suspensionStiffness: 6,
    rideHeightMm: 21,
    frontTyrePsi: 23.5,
    rearTyrePsi: 21.5,
    fuelLoadKg: 48,
  },
  suzuka_s: {
    frontWing: 37,
    rearWing: 39,
    suspensionStiffness: 8,
    rideHeightMm: 20,
    frontTyrePsi: 23.1,
    rearTyrePsi: 21.1,
    fuelLoadKg: 50,
  },
  baku_fortress: {
    frontWing: 15,
    rearWing: 17,
    suspensionStiffness: 6,
    rideHeightMm: 26,
    frontTyrePsi: 23.7,
    rearTyrePsi: 21.7,
    fuelLoadKg: 52,
  },
  jeddah_corniche: {
    frontWing: 16,
    rearWing: 18,
    suspensionStiffness: 7,
    rideHeightMm: 21,
    frontTyrePsi: 23.9,
    rearTyrePsi: 21.9,
    fuelLoadKg: 54,
  },
  vegas_strip: {
    frontWing: 11,
    rearWing: 13,
    suspensionStiffness: 6,
    rideHeightMm: 22,
    frontTyrePsi: 24.0,
    rearTyrePsi: 22.0,
    fuelLoadKg: 56,
  },
};

export const TRACK_SETUP_PRESETS: Record<
  'balanced' | 'high_downforce' | 'low_drag' | 'wet_setup',
  { label: string; setup: CarSetupProfile }
> = {
  balanced: {
    label: 'Track Balanced',
    setup: { ...DEFAULT_TRACK_SETUPS.silvervale_gp },
  },
  high_downforce: {
    label: 'Max Downforce',
    setup: {
      frontWing: 44,
      rearWing: 46,
      suspensionStiffness: 8,
      rideHeightMm: 24,
      frontTyrePsi: 22.6,
      rearTyrePsi: 20.6,
      fuelLoadKg: 42,
    },
  },
  low_drag: {
    label: 'Low Drag Speed',
    setup: {
      frontWing: 11,
      rearWing: 13,
      suspensionStiffness: 5,
      rideHeightMm: 17,
      frontTyrePsi: 24.0,
      rearTyrePsi: 22.0,
      fuelLoadKg: 40,
    },
  },
  wet_setup: {
    label: 'Wet Weather',
    setup: {
      frontWing: 40,
      rearWing: 42,
      suspensionStiffness: 4,
      rideHeightMm: 30,
      frontTyrePsi: 22.2,
      rearTyrePsi: 20.2,
      fuelLoadKg: 44,
    },
  },
};

export const DEFAULT_CAMERA_TWEAKS: CameraTweaks = {
  fovOffset: 0,
  chaseDistance: 6.3,
  chaseHeight: 2.25,
  lookAhead: 0.45,
  shakeScale: 1.0,
};

export const DEFAULT_REALISM_MODS: RealismMods = {
  damageMultiplier: 1.0,
  tyreWearMultiplier: 1.0,
  fuelBurnEnabled: true,
  ffbStrength: 1.0,
};

export const DEFAULT_INPUT_BINDINGS: InputBindings = {
  drsKey: 'KeyF',
  ersKey: 'ShiftLeft',
  mfdKey: 'Tab',
  boxKey: 'KeyB',
  cameraKey: 'KeyC',
  shiftUpKey: 'KeyE',
  shiftDownKey: 'KeyQ',
  padDrsBtn: 3, // Y / Triangle
  padErsBtn: 1, // B / Circle
  padMfdBtn: 2, // X / Square
  padBoxBtn: 0, // A / Cross
  padCameraBtn: 8, // View / Back
  padShiftUpBtn: 5, // RB / R1
  padShiftDownBtn: 4, // LB / L1
};

export function getTeamAndDriver(teamId: string, driverId: string) {
  const team = ROSTER_2026.find((t) => t.id === teamId) ?? ROSTER_2026[0];
  const driver = team.drivers.find((d) => d.id === driverId) ?? team.drivers[0];
  return { team, driver };
}

export function resolvePlayerSelection(settings: Pick<RaceSettings, 'teamId' | 'driverId' | 'useCustomDriver' | 'customDriver'>): {
  team: TeamProfile;
  driver: DriverProfile;
} {
  const team = ROSTER_2026.find((t) => t.id === settings.teamId) ?? ROSTER_2026[0];
  if (settings.useCustomDriver) {
    const c = settings.customDriver;
    return {
      team,
      driver: {
        id: 'custom_player',
        name: c.name.trim() || 'Rookie Driver',
        code: (c.code.trim().toUpperCase() || 'PLY').slice(0, 3),
        number: Math.max(1, Math.min(99, Math.round(c.number) || 99)),
        nationality: c.nationality || 'INT',
        helmetPrimary: c.helmetPrimary,
        helmetAccent: c.helmetAccent,
        visorColor: c.visorColor,
        suitPrimary: c.suitPrimary,
        isRookie: true,
        skillRating: 0.96,
        aggression: 0.85,
      },
    };
  }
  const driver = team.drivers.find((d) => d.id === settings.driverId) ?? team.drivers[0];
  return { team, driver };
}

export function buildAiGridSelection(
  playerTeamId: string,
  playerDriverId: string,
  useCustomDriver: boolean,
  count = 7,
  rookiesOnly = false
) {
  const pool: { team: TeamProfile; driver: TeamProfile['drivers'][number] }[] = [];
  for (const team of ROSTER_2026) {
    for (const driver of team.drivers) {
      if (!useCustomDriver && team.id === playerTeamId && driver.id === playerDriverId) continue;
      // If custom driver took a seat on playerTeamId, replace the 2nd driver of that team
      if (useCustomDriver && team.id === playerTeamId && driver.id === team.drivers[1].id) continue;
      if (rookiesOnly && !driver.isRookie) continue;
      pool.push({ team, driver });
    }
  }
  // Fallback if fewer rookies remain
  if (rookiesOnly && pool.length < count) {
    for (const team of ROSTER_2026) {
      for (const driver of team.drivers) {
        if (pool.some((p) => p.driver.id === driver.id)) continue;
        if (!useCustomDriver && team.id === playerTeamId && driver.id === playerDriverId) continue;
        if (useCustomDriver && team.id === playerTeamId && driver.id === team.drivers[1].id) continue;
        pool.push({ team, driver });
      }
    }
  }
  const preferredOrder = [
    'verstappen',
    'norris',
    'leclerc',
    'hamilton',
    'russell',
    'piastri',
    'alonso',
    'sainz',
    'antonelli',
    'hadjar',
    'bearman',
    'colapinto',
    'bortoleto',
    'lindblad',
    'camara',
    'gasly',
    'hulkenberg',
    'perez',
    'lawson',
  ];
  pool.sort((a, b) => {
    if (rookiesOnly) {
      const ra = a.driver.isRookie ? 0 : 1;
      const rb = b.driver.isRookie ? 0 : 1;
      if (ra !== rb) return ra - rb;
    }
    const ia = preferredOrder.indexOf(a.driver.id);
    const ib = preferredOrder.indexOf(b.driver.id);
    const va = ia === -1 ? 99 : ia;
    const vb = ib === -1 ? 99 : ib;
    return va - vb;
  });
  return pool.slice(0, count);
}
