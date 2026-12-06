import type { TrackBiome, TrackId, TrackSizeCategory } from './types';

export interface Vec2 {
  x: number;
  z: number;
}

export interface TrackSample {
  index: number;
  t: number; // 0..1 normalized arc-length progress
  distance: number; // meters from start/finish line
  x: number;
  z: number;
  tx: number; // unit tangent x (forward direction)
  tz: number; // unit tangent z (forward direction)
  nx: number; // unit right normal x (pointing outward/right of forward)
  nz: number; // unit right normal z
  curvature: number; // signed curvature (1/radius approx)
  halfWidth: number; // half asphalt width in meters
  runoffHalfWidth: number; // half barrier width in meters
  drsZone: boolean;
  sector: number; // 0, 1, 2
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  shortName: string;
  country: string;
  sizeCategory: TrackSizeCategory;
  biome: TrackBiome;
  timeOfDayLabel: string;
  streetCircuit?: boolean;
  recommendedDownforce: 'Low' | 'Medium' | 'High';
  description: string;
  totalLength: number;
  samples: TrackSample[];
  sampleCount: number;
  drsZones: Array<{ startT: number; endT: number }>;
  brakeMarkers: Array<{ t: number; label: string; side: 1 | -1 }>;
}

interface TrackSpec {
  id: TrackId;
  name: string;
  shortName: string;
  country: string;
  sizeCategory: TrackSizeCategory;
  biome: TrackBiome;
  timeOfDayLabel: string;
  streetCircuit?: boolean;
  recommendedDownforce: 'Low' | 'Medium' | 'High';
  description: string;
  controlPoints: Vec2[];
  drsZones: Array<{ startT: number; endT: number }>;
  brakeMarkers: Array<{ t: number; label: string; side: 1 | -1 }>;
}

// ============================================================================
// SMALL / COMPACT SPRINT CIRCUITS (~1.26 km - 1.48 km)
// ============================================================================

const AUSTRIA_RING_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -135 },
  { x: 24, z: -195 },
  { x: 108, z: -212 },  // Uphill T1-T2 blast
  { x: 205, z: -192 },  // Steep T3 Remus hairpin braking
  { x: 246, z: -136 },  // T3 hairpin apex
  { x: 196, z: -86 },   // T4 exit
  { x: 224, z: -12 },   // Fast left kink
  { x: 258, z: 72 },    // Rindt high-speed corner
  { x: 205, z: 158 },   // Red Bull final sweep
  { x: 112, z: 206 },   // Final apex
  { x: 18, z: 204 },
  { x: 2, z: 175 },
];

const INTERLAGOS_BOWL_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -140 },
  { x: 18, z: -198 },
  { x: 64, z: -216 },   // Senna S left
  { x: 102, z: -178 },  // Senna S right
  { x: 178, z: -206 },  // Curva do Sol
  { x: 266, z: -172 },  // Descida do Lago straight
  { x: 286, z: -84 },   // Ferradura sweep
  { x: 224, z: -32 },   // Laranjinha infield bend
  { x: 176, z: 36 },    // Pinheirinho hairpin
  { x: 224, z: 124 },   // Bico de Pato
  { x: 152, z: 198 },   // Mergulho & Juncao
  { x: 62, z: 218 },    // Subida dos Boxes climb
  { x: 6, z: 198 },
];

const ZANDVOORT_DUNES_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -145 },
  { x: 16, z: -206 },
  { x: 74, z: -224 },   // Tarzan hairpin
  { x: 112, z: -174 },  // Gerlachbocht
  { x: 152, z: -122 },  // Hugenholtz bowl
  { x: 236, z: -156 },  // Hunserug crest
  { x: 298, z: -96 },   // Scheivlak blind sweep
  { x: 290, z: 12 },    // Fast dune esses
  { x: 234, z: 96 },    // Hans Ernst chicane entry
  { x: 244, z: 168 },   // Chicane exit
  { x: 164, z: 214 },   // Kumho corner
  { x: 68, z: 224 },    // Banked Luyendyk bowl
  { x: 4, z: 198 },
];

const HUNGARO_TWIST_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -148 },
  { x: 14, z: -214 },
  { x: 78, z: -228 },   // T1 tight hairpin
  { x: 118, z: -176 },  // T2 downhill sweep
  { x: 198, z: -196 },  // T4 Mansell crest
  { x: 278, z: -158 },  // T5 stadium right
  { x: 302, z: -68 },   // Technical chicane approach
  { x: 242, z: -22 },   // Chicane left
  { x: 288, z: 62 },    // Infield right-left
  { x: 256, z: 156 },   // T12 hairpin entry
  { x: 174, z: 166 },   // T13 horseshoe
  { x: 118, z: 220 },   // T14 final hairpin
  { x: 32, z: 222 },
  { x: 2, z: 196 },
];

const MONTREAL_ISLE_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -152 },
  { x: 16, z: -216 },
  { x: 64, z: -232 },   // T1-T2 Senna chicane
  { x: 96, z: -186 },
  { x: 174, z: -198 },  // T3-T4 fast esses
  { x: 256, z: -162 },  // T6-T7 lake bend
  { x: 318, z: -104 },  // Back straight approach
  { x: 326, z: 8 },     // Pont de la Concorde sweep
  { x: 306, z: 138 },   // L'Epingle hairpin braking
  { x: 252, z: 186 },   // Tight hairpin apex
  { x: 184, z: 156 },   // Casino flat-out exit
  { x: 108, z: 212 },   // Wall of Champions chicane
  { x: 38, z: 224 },
  { x: 3, z: 202 },
];

// ============================================================================
// MEDIUM / CLASSIC CIRCUITS (~1.65 km - 1.95 km)
// ============================================================================

const SILVERVALE_POINTS: Vec2[] = [
  { x: 0, z: 120 },    // Start/finish approach
  { x: 0, z: 0 },      // Start/finish straight mid
  { x: 0, z: -155 },   // Turn 1 braking zone
  { x: 10, z: -235 },  // Turn 1 entry
  { x: 75, z: -268 },  // Turn 1 apex
  { x: 138, z: -215 }, // Turn 1 exit
  { x: 150, z: -135 }, // Turn 2 entry
  { x: 222, z: -78 },  // Turn 2 apex
  { x: 300, z: -122 }, // Turn 3 apex
  { x: 358, z: -58 },  // Turn 3 exit
  { x: 368, z: 42 },   // Back straight entry
  { x: 318, z: 132 },  // Back straight mid
  { x: 256, z: 196 },  // Chicane braking
  { x: 190, z: 208 },  // Chicane left
  { x: 146, z: 156 },  // Chicane right
  { x: 96, z: 218 },   // Chicane exit
  { x: 42, z: 244 },   // Parabolic corner
  { x: 2, z: 205 },    // Final corner exit onto straight
];

const MONZA_VELOCE_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -165 },
  { x: 6, z: -258 },
  { x: 46, z: -285 },   // T1 Rettifilo tight right
  { x: 74, z: -242 },   // T2 Rettifilo left
  { x: 126, z: -265 },  // Curva Grande sweep entry
  { x: 240, z: -255 },  // Curva Grande flat-out
  { x: 348, z: -210 },  // Roggia braking
  { x: 388, z: -150 },  // Roggia chicane
  { x: 416, z: -50 },   // Lesmo 1
  { x: 405, z: 75 },    // Lesmo 2 exit
  { x: 392, z: 205 },   // Serraglio long back straight
  { x: 325, z: 278 },   // Ascari braking
  { x: 220, z: 262 },   // Ascari fast exit
  { x: 112, z: 286 },   // Parabolica entry
  { x: 24, z: 262 },    // Parabolica apex
  { x: 2, z: 208 },     // Main straight exit
];

const MARINA_STREET_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -155 },
  { x: 12, z: -222 },   // Sainte Devote
  { x: 76, z: -246 },   // Uphill Beau Rivage
  { x: 126, z: -190 },  // Massenet
  { x: 102, z: -118 },  // Casino Square
  { x: 158, z: -76 },   // Mirabeau entry
  { x: 222, z: -128 },  // Tight Hairpin
  { x: 268, z: -84 },   // Hairpin exit
  { x: 246, z: -8 },    // Portier
  { x: 312, z: 36 },    // Tunnel sweep
  { x: 318, z: 130 },   // Harbour chicane braking
  { x: 256, z: 154 },   // Chicane tight left
  { x: 228, z: 214 },   // Tabac
  { x: 158, z: 206 },   // Swimming Pool left
  { x: 118, z: 244 },   // Swimming Pool right
  { x: 56, z: 238 },    // La Rascasse
  { x: 4, z: 204 },     // Anthony Noghes onto straight
];

const IMOLA_CLASSIC_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -160 },
  { x: 12, z: -245 },
  { x: 64, z: -274 },   // Tamburello chicane entry
  { x: 124, z: -242 },  // Tamburello exit
  { x: 208, z: -262 },  // Villeneuve kink
  { x: 294, z: -226 },  // Tosa hairpin braking
  { x: 332, z: -158 },  // Tosa hairpin apex
  { x: 274, z: -102 },  // Uphill Piratella climb
  { x: 344, z: -24 },   // Acque Minerali valley
  { x: 392, z: 68 },    // Acque Minerali exit
  { x: 348, z: 168 },   // Variante Alta chicane
  { x: 276, z: 194 },
  { x: 206, z: 258 },   // Rivazza 1 downhill braking
  { x: 108, z: 272 },   // Rivazza 2 sweep
  { x: 26, z: 248 },
  { x: 2, z: 210 },
];

const CATALUNYA_GP_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -165 },
  { x: 14, z: -252 },
  { x: 76, z: -278 },   // Elf T1-T2 chicane
  { x: 144, z: -232 },  // Renault long right-hander
  { x: 246, z: -258 },  // Renault sweep
  { x: 356, z: -226 },  // Repsol hairpin
  { x: 396, z: -142 },  // Seat bend
  { x: 336, z: -84 },   // Wurth chicane
  { x: 394, z: 14 },    // Campsa blind crest
  { x: 408, z: 138 },   // Back straight DRS
  { x: 338, z: 232 },   // La Caixa hairpin
  { x: 238, z: 222 },   // Banc Sabadell stadium
  { x: 176, z: 274 },   // New Holland fast final sweep
  { x: 74, z: 276 },
  { x: 14, z: 246 },
  { x: 2, z: 212 },
];

// ============================================================================
// LARGE / HIGH-SPEED & ENDURANCE CIRCUITS (~2.08 km - 2.95 km)
// ============================================================================

const ARDENNES_SPA_POINTS: Vec2[] = [
  { x: 0, z: 160 },
  { x: 0, z: 0 },
  { x: 0, z: -185 },
  { x: 22, z: -292 },   // La Source hairpin
  { x: 112, z: -318 },  // Descent to Eau Rouge
  { x: 184, z: -245 },  // Eau Rouge compression
  { x: 242, z: -180 },  // Raidillon crest
  { x: 356, z: -175 },  // Kemmel straight entry
  { x: 510, z: -215 },  // Kemmel flat-out
  { x: 618, z: -158 },  // Les Combes right
  { x: 598, z: -36 },   // Malmedy left
  { x: 514, z: 68 },    // Bruxelles hairpin
  { x: 576, z: 205 },   // Pouhon double-apex
  { x: 468, z: 332 },   // Fagnes S-curve
  { x: 306, z: 344 },   // Blanchimont high-speed
  { x: 162, z: 304 },   // Bus Stop braking
  { x: 96, z: 342 },    // Bus Stop exit
  { x: 12, z: 304 },
  { x: 0, z: 245 },     // Main straight approach
];

const SUZUKA_S_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: -10 },
  { x: 0, z: -175 },
  { x: 22, z: -275 },   // Turn 1 fast entry
  { x: 102, z: -308 },  // Turn 2 sweep
  { x: 158, z: -252 },  // S-Curves 1
  { x: 196, z: -190 },  // S-Curves 2
  { x: 258, z: -222 },  // Dunlop curve uphill
  { x: 348, z: -254 },  // Degner 1
  { x: 434, z: -212 },  // Degner 2 exit
  { x: 494, z: -138 },  // Hairpin braking
  { x: 540, z: -48 },   // Hairpin apex
  { x: 472, z: 32 },    // 200R sweep
  { x: 526, z: 146 },   // Spoon curve entry
  { x: 484, z: 266 },   // Spoon curve exit
  { x: 344, z: 304 },   // West straight flat-out
  { x: 194, z: 326 },   // 130R ultra-fast kink
  { x: 94, z: 298 },    // Casio Triangle chicane
  { x: 44, z: 346 },    // Final corner onto pit straight
  { x: 4, z: 315 },
  { x: 0, z: 235 },
];

const BAKU_FORTRESS_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: -20 },
  { x: 0, z: -195 },
  { x: 16, z: -292 },   // T1 90-degree braking
  { x: 106, z: -312 },  // T2 street blast
  { x: 226, z: -306 },  // T3 braking
  { x: 262, z: -232 },  // Old City boulevard
  { x: 196, z: -168 },  // T5-T6 technical chicane
  { x: 274, z: -112 },  // Fortress uphill approach
  { x: 346, z: -182 },  // Castle corner tight turn
  { x: 432, z: -146 },  // Descent sweep
  { x: 498, z: -56 },   // Azneft Circle sweep
  { x: 582, z: 36 },    // Boulevard kink 1
  { x: 598, z: 162 },   // Boulevard kink 2
  { x: 544, z: 282 },   // Caspian flat-out curve
  { x: 404, z: 342 },   // Massive back straight
  { x: 226, z: 356 },   // 340 km/h slipstream zone
  { x: 68, z: 354 },    // Final kink onto start straight
  { x: 4, z: 325 },
  { x: 0, z: 245 },
];

const JEDDAH_CORNICHE_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: -25 },
  { x: 0, z: -205 },
  { x: 18, z: -315 },   // T1-T2 chicane
  { x: 92, z: -348 },
  { x: 148, z: -294 },  // High-speed Stadium esses
  { x: 226, z: -322 },
  { x: 318, z: -278 },  // Sweeping T7-T10
  { x: 396, z: -316 },
  { x: 504, z: -286 },  // Banked T13 North Hairpin
  { x: 592, z: -214 },
  { x: 564, z: -112 },  // Return waterfront high-speed bends
  { x: 642, z: -16 },
  { x: 656, z: 112 },   // Red Sea triple kink
  { x: 572, z: 206 },
  { x: 596, z: 304 },   // T22-T24 mega sweepers
  { x: 468, z: 356 },
  { x: 312, z: 332 },   // Final straight approach
  { x: 168, z: 368 },
  { x: 48, z: 360 },    // T27 tight final hairpin
  { x: 4, z: 325 },
  { x: 0, z: 245 },
];

const VEGAS_STRIP_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: -30 },
  { x: 0, z: -225 },
  { x: 26, z: -348 },   // T1 tight hairpin
  { x: 128, z: -372 },  // Casino loop bend
  { x: 244, z: -332 },  // Sphere sweeping curve
  { x: 344, z: -368 },
  { x: 478, z: -344 },  // Sands chicane
  { x: 568, z: -276 },  // Turn 9 right
  { x: 668, z: -208 },  // Entry onto Neon Strip
  { x: 718, z: -84 },   // Neon Boulevard DRS blast 1
  { x: 722, z: 86 },    // Neon Boulevard DRS blast 2
  { x: 696, z: 248 },   // Neon Boulevard braking zone
  { x: 604, z: 354 },   // T14 sharp chicane
  { x: 472, z: 326 },   // Harmon Avenue exit
  { x: 334, z: 376 },   // High-speed sweep
  { x: 164, z: 378 },   // T17 flat-out left
  { x: 38, z: 368 },    // Final approach onto start straight
  { x: 4, z: 335 },
  { x: 0, z: 255 },
];

const TRACK_SPECS: Record<TrackId, TrackSpec> = {
  austria_ring: {
    id: 'austria_ring',
    name: 'Alpine Bull Ring',
    shortName: 'Austria Ring',
    country: 'Austria',
    sizeCategory: 'small',
    biome: 'alpine',
    timeOfDayLabel: 'Crisp Alpine Day',
    recommendedDownforce: 'Low',
    description: 'Compact mountain sprint circuit with three heavy braking hairpins and rapid climbs.',
    controlPoints: AUSTRIA_RING_POINTS,
    drsZones: [
      { startT: 0.91, endT: 0.999 },
      { startT: 0.0, endT: 0.14 },
      { startT: 0.25, endT: 0.39 },
    ],
    brakeMarkers: [
      { t: 0.125, label: '150', side: -1 },
      { t: 0.145, label: '100', side: -1 },
      { t: 0.38, label: '150', side: 1 },
      { t: 0.405, label: '100', side: 1 },
    ],
  },
  interlagos_bowl: {
    id: 'interlagos_bowl',
    name: 'Sao Paulo Senna Bowl',
    shortName: 'Interlagos Bowl',
    country: 'Brazil',
    sizeCategory: 'small',
    biome: 'parkland',
    timeOfDayLabel: 'Warm Afternoon',
    recommendedDownforce: 'Medium',
    description: 'Punchy short-lap circuit packed with the Senna S, infield hairpins, and uphill overtakes.',
    controlPoints: INTERLAGOS_BOWL_POINTS,
    drsZones: [
      { startT: 0.91, endT: 0.999 },
      { startT: 0.0, endT: 0.13 },
      { startT: 0.32, endT: 0.44 },
    ],
    brakeMarkers: [
      { t: 0.12, label: '150', side: -1 },
      { t: 0.14, label: '100', side: -1 },
      { t: 0.44, label: '100', side: 1 },
    ],
  },
  zandvoort_dunes: {
    id: 'zandvoort_dunes',
    name: 'North Sea Dunes GP',
    shortName: 'Zandvoort Dunes',
    country: 'Netherlands',
    sizeCategory: 'small',
    biome: 'coastal',
    timeOfDayLabel: 'Coastal Breeze',
    recommendedDownforce: 'High',
    description: 'Flowing coastal sprint through sandy dune esses and a flat-out banked final bend.',
    controlPoints: ZANDVOORT_DUNES_POINTS,
    drsZones: [
      { startT: 0.90, endT: 0.999 },
      { startT: 0.0, endT: 0.14 },
      { startT: 0.56, endT: 0.66 },
    ],
    brakeMarkers: [
      { t: 0.125, label: '150', side: -1 },
      { t: 0.145, label: '100', side: -1 },
      { t: 0.66, label: '100', side: 1 },
    ],
  },
  hungaro_twist: {
    id: 'hungaro_twist',
    name: 'Danube Technical Ring',
    shortName: 'Hungaro Twist',
    country: 'Hungary',
    sizeCategory: 'small',
    biome: 'parkland',
    timeOfDayLabel: 'Bright Daylight',
    recommendedDownforce: 'High',
    description: 'Relentless corner-after-corner ribbon where front-end grip and traction decide the lap.',
    controlPoints: HUNGARO_TWIST_POINTS,
    drsZones: [
      { startT: 0.91, endT: 0.999 },
      { startT: 0.0, endT: 0.14 },
    ],
    brakeMarkers: [
      { t: 0.13, label: '150', side: -1 },
      { t: 0.15, label: '100', side: -1 },
      { t: 0.72, label: '100', side: 1 },
    ],
  },
  montreal_isle: {
    id: 'montreal_isle',
    name: 'Ile Notre-Dame Circuit',
    shortName: 'Montreal Isle',
    country: 'Canada',
    sizeCategory: 'small',
    biome: 'harbor',
    timeOfDayLabel: 'Riverside Sun',
    recommendedDownforce: 'Low',
    description: 'Point-and-squirt island circuit linking heavy chicanes, a tight hairpin, and DRS blasts.',
    controlPoints: MONTREAL_ISLE_POINTS,
    drsZones: [
      { startT: 0.91, endT: 0.999 },
      { startT: 0.0, endT: 0.12 },
      { startT: 0.68, endT: 0.80 },
    ],
    brakeMarkers: [
      { t: 0.11, label: '150', side: -1 },
      { t: 0.13, label: '100', side: -1 },
      { t: 0.79, label: '150', side: 1 },
      { t: 0.81, label: '100', side: 1 },
    ],
  },
  silvervale_gp: {
    id: 'silvervale_gp',
    name: 'Silvervale International Circuit',
    shortName: 'Silvervale GP',
    country: 'United Kingdom',
    sizeCategory: 'medium',
    biome: 'parkland',
    timeOfDayLabel: 'British GP Day',
    recommendedDownforce: 'Medium',
    description: 'High-speed sweeping bends paired with a technical late-lap chicane.',
    controlPoints: SILVERVALE_POINTS,
    drsZones: [
      { startT: 0.92, endT: 0.999 },
      { startT: 0.0, endT: 0.14 },
      { startT: 0.50, endT: 0.62 },
    ],
    brakeMarkers: [
      { t: 0.125, label: '150', side: -1 },
      { t: 0.145, label: '100', side: -1 },
      { t: 0.165, label: '50', side: -1 },
      { t: 0.625, label: '150', side: 1 },
      { t: 0.645, label: '100', side: 1 },
      { t: 0.665, label: '50', side: 1 },
    ],
  },
  monza_veloce: {
    id: 'monza_veloce',
    name: 'Autodromo Veloce',
    shortName: 'Monza Veloce',
    country: 'Italy',
    sizeCategory: 'medium',
    biome: 'heritage',
    timeOfDayLabel: 'Italian Sun',
    recommendedDownforce: 'Low',
    description: 'Long flat-out straights and heavy slipstream battles; trim wings for top speed.',
    controlPoints: MONZA_VELOCE_POINTS,
    drsZones: [
      { startT: 0.92, endT: 0.999 },
      { startT: 0.0, endT: 0.13 },
      { startT: 0.54, endT: 0.69 },
    ],
    brakeMarkers: [
      { t: 0.12, label: '150', side: -1 },
      { t: 0.14, label: '100', side: -1 },
      { t: 0.155, label: '50', side: -1 },
      { t: 0.69, label: '150', side: 1 },
      { t: 0.71, label: '100', side: 1 },
    ],
  },
  marina_street: {
    id: 'marina_street',
    name: 'Monte Marina Street Circuit',
    shortName: 'Monte Marina',
    country: 'Monaco',
    sizeCategory: 'medium',
    biome: 'harbor',
    timeOfDayLabel: 'Riviera Harbor',
    streetCircuit: true,
    recommendedDownforce: 'High',
    description: 'Tight harbour hairpins and precision street walls; maximize front and rear downforce.',
    controlPoints: MARINA_STREET_POINTS,
    drsZones: [
      { startT: 0.93, endT: 0.999 },
      { startT: 0.0, endT: 0.11 },
      { startT: 0.56, endT: 0.64 },
    ],
    brakeMarkers: [
      { t: 0.11, label: '150', side: -1 },
      { t: 0.13, label: '100', side: -1 },
      { t: 0.63, label: '100', side: 1 },
      { t: 0.65, label: '50', side: 1 },
    ],
  },
  imola_classic: {
    id: 'imola_classic',
    name: 'Autodromo Santerno',
    shortName: 'Imola Classic',
    country: 'Italy',
    sizeCategory: 'medium',
    biome: 'heritage',
    timeOfDayLabel: 'Classic Daylight',
    recommendedDownforce: 'Medium',
    description: 'Old-school parkland chicanes, heavy kerb riding, and sweeping downhill Rivazza plunges.',
    controlPoints: IMOLA_CLASSIC_POINTS,
    drsZones: [
      { startT: 0.92, endT: 0.999 },
      { startT: 0.0, endT: 0.13 },
    ],
    brakeMarkers: [
      { t: 0.12, label: '150', side: -1 },
      { t: 0.14, label: '100', side: -1 },
      { t: 0.36, label: '100', side: 1 },
      { t: 0.78, label: '100', side: 1 },
    ],
  },
  catalunya_gp: {
    id: 'catalunya_gp',
    name: 'Montmelo Catalunya Circuit',
    shortName: 'Catalunya GP',
    country: 'Spain',
    sizeCategory: 'medium',
    biome: 'sunset',
    timeOfDayLabel: 'Golden Sunset',
    recommendedDownforce: 'High',
    description: 'Golden-hour tyre-testing benchmark blending long loaded arcs and technical stadium sectors.',
    controlPoints: CATALUNYA_GP_POINTS,
    drsZones: [
      { startT: 0.91, endT: 0.999 },
      { startT: 0.0, endT: 0.14 },
      { startT: 0.55, endT: 0.67 },
    ],
    brakeMarkers: [
      { t: 0.13, label: '150', side: -1 },
      { t: 0.15, label: '100', side: -1 },
      { t: 0.67, label: '150', side: 1 },
      { t: 0.69, label: '100', side: 1 },
    ],
  },
  ardennes_spa: {
    id: 'ardennes_spa',
    name: 'Ardennes Forest GP',
    shortName: 'Ardennes Spa',
    country: 'Belgium',
    sizeCategory: 'large',
    biome: 'forest',
    timeOfDayLabel: 'Ardennes Mist',
    recommendedDownforce: 'Medium',
    description: 'Committed forest S-bends, long straights, and unpredictable mountain showers.',
    controlPoints: ARDENNES_SPA_POINTS,
    drsZones: [
      { startT: 0.92, endT: 0.999 },
      { startT: 0.0, endT: 0.12 },
      { startT: 0.34, endT: 0.47 },
    ],
    brakeMarkers: [
      { t: 0.11, label: '150', side: -1 },
      { t: 0.13, label: '100', side: -1 },
      { t: 0.47, label: '150', side: 1 },
      { t: 0.49, label: '100', side: 1 },
      { t: 0.80, label: '100', side: 1 },
    ],
  },
  suzuka_s: {
    id: 'suzuka_s',
    name: 'Suzuka East-West Circuit',
    shortName: 'Suzuka S-Curves',
    country: 'Japan',
    sizeCategory: 'large',
    biome: 'heritage',
    timeOfDayLabel: 'Crisp Daylight',
    recommendedDownforce: 'High',
    description: 'Grand endurance circuit boasting rhythmic Sector 1 S-curves, Spoon, and 130R flat-out.',
    controlPoints: SUZUKA_S_POINTS,
    drsZones: [
      { startT: 0.93, endT: 0.999 },
      { startT: 0.0, endT: 0.11 },
      { startT: 0.66, endT: 0.77 },
    ],
    brakeMarkers: [
      { t: 0.10, label: '150', side: -1 },
      { t: 0.12, label: '100', side: -1 },
      { t: 0.44, label: '100', side: 1 },
      { t: 0.81, label: '150', side: 1 },
      { t: 0.83, label: '100', side: 1 },
    ],
  },
  baku_fortress: {
    id: 'baku_fortress',
    name: 'Caspian Fortress Street GP',
    shortName: 'Baku Fortress',
    country: 'Azerbaijan',
    sizeCategory: 'large',
    biome: 'sunset',
    timeOfDayLabel: 'Caspian Sunset',
    streetCircuit: true,
    recommendedDownforce: 'Low',
    description: 'High-stakes twilight street marathon combining narrow fortress walls and a colossal DRS straight.',
    controlPoints: BAKU_FORTRESS_POINTS,
    drsZones: [
      { startT: 0.91, endT: 0.999 },
      { startT: 0.0, endT: 0.12 },
      { startT: 0.74, endT: 0.88 },
    ],
    brakeMarkers: [
      { t: 0.11, label: '150', side: -1 },
      { t: 0.13, label: '100', side: -1 },
      { t: 0.145, label: '50', side: -1 },
      { t: 0.88, label: '150', side: 1 },
      { t: 0.90, label: '100', side: 1 },
    ],
  },
  jeddah_corniche: {
    id: 'jeddah_corniche',
    name: 'Red Sea Corniche Night GP',
    shortName: 'Jeddah Night',
    country: 'Saudi Arabia',
    sizeCategory: 'large',
    biome: 'desert_night',
    timeOfDayLabel: 'Desert Floodlit',
    streetCircuit: true,
    recommendedDownforce: 'Low',
    description: 'Blisteringly fast floodlit waterfront street track with wall-skimming 300 km/h sweepers.',
    controlPoints: JEDDAH_CORNICHE_POINTS,
    drsZones: [
      { startT: 0.92, endT: 0.999 },
      { startT: 0.0, endT: 0.12 },
      { startT: 0.44, endT: 0.56 },
      { startT: 0.76, endT: 0.86 },
    ],
    brakeMarkers: [
      { t: 0.11, label: '150', side: -1 },
      { t: 0.125, label: '100', side: -1 },
      { t: 0.40, label: '100', side: 1 },
      { t: 0.86, label: '150', side: 1 },
    ],
  },
  vegas_strip: {
    id: 'vegas_strip',
    name: 'Neon Boulevard Night GP',
    shortName: 'Vegas Strip',
    country: 'United States',
    sizeCategory: 'large',
    biome: 'city_night',
    timeOfDayLabel: 'Night Floodlit',
    streetCircuit: true,
    recommendedDownforce: 'Low',
    description: 'Longest endurance circuit under city neon lights, featuring a massive 345 km/h boulevard run.',
    controlPoints: VEGAS_STRIP_POINTS,
    drsZones: [
      { startT: 0.92, endT: 0.999 },
      { startT: 0.0, endT: 0.11 },
      { startT: 0.46, endT: 0.64 },
    ],
    brakeMarkers: [
      { t: 0.105, label: '150', side: -1 },
      { t: 0.12, label: '100', side: -1 },
      { t: 0.64, label: '150', side: 1 },
      { t: 0.66, label: '100', side: 1 },
      { t: 0.68, label: '50', side: 1 },
    ],
  },
};

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function evalClosedSpline(points: Vec2[], u: number): Vec2 {
  const n = points.length;
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i1 = Math.floor(scaled) % n;
  const localT = scaled - Math.floor(scaled);
  const i0 = (i1 - 1 + n) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;
  return {
    x: catmullRom(points[i0].x, points[i1].x, points[i2].x, points[i3].x, localT),
    z: catmullRom(points[i0].z, points[i1].z, points[i2].z, points[i3].z, localT),
  };
}

function buildTrackFromSpec(spec: TrackSpec): TrackDefinition {
  const rawCount = 1440;
  const rawPts: Vec2[] = [];
  const cumLen: number[] = [0];

  for (let i = 0; i < rawCount; i++) {
    rawPts.push(evalClosedSpline(spec.controlPoints, i / rawCount));
  }

  let totalLength = 0;
  for (let i = 1; i <= rawCount; i++) {
    const prev = rawPts[i - 1];
    const curr = rawPts[i % rawCount];
    const d = Math.hypot(curr.x - prev.x, curr.z - prev.z);
    totalLength += d;
    cumLen.push(totalLength);
  }

  const sampleCount = 720;
  const samples: TrackSample[] = [];
  const halfWidth = spec.streetCircuit ? 7.6 : 8.5;
  const runoffHalfWidth = spec.streetCircuit ? 14.5 : 16.5;

  let rawCursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const targetDist = t * totalLength;
    while (rawCursor < rawCount - 1 && cumLen[rawCursor + 1] < targetDist) {
      rawCursor++;
    }
    const d0 = cumLen[rawCursor];
    const d1 = cumLen[rawCursor + 1];
    const alpha = d1 > d0 ? (targetDist - d0) / (d1 - d0) : 0;
    const p0 = rawPts[rawCursor];
    const p1 = rawPts[(rawCursor + 1) % rawCount];
    const x = p0.x + (p1.x - p0.x) * alpha;
    const z = p0.z + (p1.z - p0.z) * alpha;

    const inDrs = spec.drsZones.some((zZone) => t >= zZone.startT && t <= zZone.endT);
    const sector = t < 1 / 3 ? 0 : t < 2 / 3 ? 1 : 2;

    samples.push({
      index: i,
      t,
      distance: targetDist,
      x,
      z,
      tx: 0,
      tz: -1,
      nx: 1,
      nz: 0,
      curvature: 0,
      halfWidth,
      runoffHalfWidth,
      drsZone: inDrs,
      sector,
    });
  }

  // Compute tangents, right-normals, and signed curvature
  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const curr = samples[i];
    const next = samples[(i + 2) % sampleCount];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    curr.tx = dx / len;
    curr.tz = dz / len;
    curr.nx = -curr.tz;
    curr.nz = curr.tx;
  }

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 4 + sampleCount) % sampleCount];
    const curr = samples[i];
    const next = samples[(i + 4) % sampleCount];
    const stepDist = (8 / sampleCount) * totalLength;
    const cross = prev.tx * next.tz - prev.tz * next.tx;
    const dot = Math.max(-1, Math.min(1, prev.tx * next.tx + prev.tz * next.tz));
    const angle = Math.atan2(cross, dot);
    curr.curvature = angle / Math.max(1, stepDist);
  }

  return {
    id: spec.id,
    name: spec.name,
    shortName: spec.shortName,
    country: spec.country,
    sizeCategory: spec.sizeCategory,
    biome: spec.biome,
    timeOfDayLabel: spec.timeOfDayLabel,
    streetCircuit: spec.streetCircuit,
    recommendedDownforce: spec.recommendedDownforce,
    description: spec.description,
    totalLength,
    samples,
    sampleCount,
    drsZones: spec.drsZones,
    brakeMarkers: spec.brakeMarkers,
  };
}

export const CIRCUITS: Record<TrackId, TrackDefinition> = {
  austria_ring: buildTrackFromSpec(TRACK_SPECS.austria_ring),
  interlagos_bowl: buildTrackFromSpec(TRACK_SPECS.interlagos_bowl),
  zandvoort_dunes: buildTrackFromSpec(TRACK_SPECS.zandvoort_dunes),
  hungaro_twist: buildTrackFromSpec(TRACK_SPECS.hungaro_twist),
  montreal_isle: buildTrackFromSpec(TRACK_SPECS.montreal_isle),
  silvervale_gp: buildTrackFromSpec(TRACK_SPECS.silvervale_gp),
  monza_veloce: buildTrackFromSpec(TRACK_SPECS.monza_veloce),
  marina_street: buildTrackFromSpec(TRACK_SPECS.marina_street),
  imola_classic: buildTrackFromSpec(TRACK_SPECS.imola_classic),
  catalunya_gp: buildTrackFromSpec(TRACK_SPECS.catalunya_gp),
  ardennes_spa: buildTrackFromSpec(TRACK_SPECS.ardennes_spa),
  suzuka_s: buildTrackFromSpec(TRACK_SPECS.suzuka_s),
  baku_fortress: buildTrackFromSpec(TRACK_SPECS.baku_fortress),
  jeddah_corniche: buildTrackFromSpec(TRACK_SPECS.jeddah_corniche),
  vegas_strip: buildTrackFromSpec(TRACK_SPECS.vegas_strip),
};

export const CIRCUIT_LIST: TrackDefinition[] = [
  CIRCUITS.silvervale_gp,
  CIRCUITS.monza_veloce,
  CIRCUITS.marina_street,
  CIRCUITS.ardennes_spa,
  CIRCUITS.austria_ring,
  CIRCUITS.interlagos_bowl,
  CIRCUITS.zandvoort_dunes,
  CIRCUITS.hungaro_twist,
  CIRCUITS.montreal_isle,
  CIRCUITS.imola_classic,
  CIRCUITS.catalunya_gp,
  CIRCUITS.suzuka_s,
  CIRCUITS.baku_fortress,
  CIRCUITS.jeddah_corniche,
  CIRCUITS.vegas_strip,
];

export function computeTrackSvgPath(
  track: TrackDefinition,
  viewWidth = 180,
  viewHeight = 160,
  pad = 22
): { pathD: string; startX: number; startZ: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min((viewWidth - pad * 2) / spanX, (viewHeight - pad * 2) / spanZ);
  const ox = (viewWidth - spanX * scale) / 2 - minX * scale;
  const oz = (viewHeight - spanZ * scale) / 2 - minZ * scale;

  const pts = track.samples
    .filter((_, idx) => idx % 3 === 0)
    .map((s) => `${(s.x * scale + ox).toFixed(1)},${(s.z * scale + oz).toFixed(1)}`);

  const start = track.samples[0];
  return {
    pathD: `M ${pts.join(' L ')} Z`,
    startX: start.x * scale + ox,
    startZ: start.z * scale + oz,
  };
}

export function getCircuitById(id: TrackId): TrackDefinition {
  return CIRCUITS[id] ?? CIRCUITS.silvervale_gp;
}

export const TEST_CIRCUIT: TrackDefinition = CIRCUITS.silvervale_gp;

export function sampleTrackAtProgress(track: TrackDefinition, progress: number): TrackSample {
  const wrapped = ((progress % 1) + 1) % 1;
  const idx = Math.floor(wrapped * track.sampleCount) % track.sampleCount;
  return track.samples[idx];
}

export function sampleTrackInterpolated(
  track: TrackDefinition,
  progress: number
): { x: number; z: number; tx: number; tz: number; nx: number; nz: number; curvature: number } {
  const wrapped = ((progress % 1) + 1) % 1;
  const f = wrapped * track.sampleCount;
  const i0 = Math.floor(f) % track.sampleCount;
  const i1 = (i0 + 1) % track.sampleCount;
  const a = f - Math.floor(f);
  const s0 = track.samples[i0];
  const s1 = track.samples[i1];
  const tx = s0.tx + (s1.tx - s0.tx) * a;
  const tz = s0.tz + (s1.tz - s0.tz) * a;
  const len = Math.hypot(tx, tz) || 1;
  const utx = tx / len;
  const utz = tz / len;
  return {
    x: s0.x + (s1.x - s0.x) * a,
    z: s0.z + (s1.z - s0.z) * a,
    tx: utx,
    tz: utz,
    nx: -utz,
    nz: utx,
    curvature: s0.curvature + (s1.curvature - s0.curvature) * a,
  };
}

export function findClosestTrackPoint(
  track: TrackDefinition,
  x: number,
  z: number,
  hintIndex?: number
): { sample: TrackSample; lateralOffset: number; distSq: number } {
  const n = track.sampleCount;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined && hintIndex >= 0) {
    const windowRadius = 45;
    for (let offset = -windowRadius; offset <= windowRadius; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const s = track.samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    if (bestDistSq > 40 * 40) {
      for (let idx = 0; idx < n; idx++) {
        const s = track.samples[idx];
        const dx = x - s.x;
        const dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
    }
  } else {
    for (let idx = 0; idx < n; idx++) {
      const s = track.samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  const sample = track.samples[bestIdx];
  const dx = x - sample.x;
  const dz = z - sample.z;
  const lateralOffset = dx * sample.nx + dz * sample.nz;
  return { sample, lateralOffset, distSq: bestDistSq };
}

export function computeGridTransform(
  track: TrackDefinition,
  gridSlotIndex: number
): { x: number; z: number; heading: number; sampleIndex: number } {
  const row = Math.floor(gridSlotIndex / 2);
  const col = gridSlotIndex % 2;
  const distBehind = 10 + row * 11;
  const t = ((1 - distBehind / track.totalLength) % 1 + 1) % 1;
  const sample = sampleTrackAtProgress(track, t);
  const lateral = col === 0 ? -2.7 : 2.7;
  const x = sample.x + sample.nx * lateral;
  const z = sample.z + sample.nz * lateral;
  const heading = Math.atan2(sample.tx, sample.tz);
  return { x, z, heading, sampleIndex: sample.index };
}

export const PIT_LANE_CONFIG = {
  entryStartT: 0.925,
  wallStartT: 0.958,
  boxMinT: 0.994,
  boxMaxT: 0.026,
  boxTargetT: 0.01,
  wallEndT: 0.055,
  exitEndT: 0.09,
  laneCenterOffset: 14.5,
  laneMinOffset: 10.9,
  laneMaxOffset: 18.6,
  speedLimitMs: 22.22,
  serviceDurationSec: 2.3,
} as const;

export const PIT_STALL_METERS_FROM_START = [-45, -32.8, -20.6, -8.4, 3.8, 16.0, 28.2, 40.4] as const;

export function getPitStallProgress(track: TrackDefinition, stallIndex: number): number {
  const idx = Math.max(0, Math.min(PIT_STALL_METERS_FROM_START.length - 1, Math.floor(stallIndex)));
  const meters = PIT_STALL_METERS_FROM_START[idx];
  return ((meters / track.totalLength) % 1 + 1) % 1;
}

export function isPitCorridorProgress(t: number): boolean {
  return t >= PIT_LANE_CONFIG.entryStartT || t <= PIT_LANE_CONFIG.exitEndT;
}

export function isPitWallProgress(t: number): boolean {
  return t >= PIT_LANE_CONFIG.wallStartT || t <= PIT_LANE_CONFIG.wallEndT;
}

export function isInPitLaneBounds(t: number, lateralOffset: number): boolean {
  if (!isPitCorridorProgress(t)) return false;
  const minLat = isPitWallProgress(t) ? PIT_LANE_CONFIG.laneMinOffset - 0.6 : 7.8;
  return lateralOffset >= minLat && lateralOffset <= PIT_LANE_CONFIG.laneMaxOffset + 0.6;
}

export function isInPitBoxZone(
  t: number,
  lateralOffset: number,
  boxTargetT: number = PIT_LANE_CONFIG.boxTargetT
): boolean {
  let deltaT = Math.abs(t - boxTargetT);
  if (deltaT > 0.5) deltaT = 1 - deltaT;
  return (
    deltaT <= 0.011 &&
    lateralOffset >= PIT_LANE_CONFIG.laneMinOffset - 0.4 &&
    lateralOffset <= PIT_LANE_CONFIG.laneMaxOffset + 0.4
  );
}
