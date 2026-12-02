import type { TrackId } from './types';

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
  recommendedDownforce: 'Low' | 'Medium' | 'High';
  description: string;
  controlPoints: Vec2[];
  drsZones: Array<{ startT: number; endT: number }>;
  brakeMarkers: Array<{ t: number; label: string; side: 1 | -1 }>;
}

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

const ARDENNES_SPA_POINTS: Vec2[] = [
  { x: 0, z: 120 },
  { x: 0, z: 0 },
  { x: 0, z: -155 },
  { x: 18, z: -232 },   // La Source hairpin
  { x: 84, z: -242 },   // Descent to Eau Rouge
  { x: 132, z: -195 },  // Eau Rouge compression
  { x: 162, z: -145 },  // Raidillon crest
  { x: 226, z: -138 },  // Kemmel straight entry
  { x: 332, z: -154 },  // Kemmel flat-out
  { x: 406, z: -108 },  // Les Combes right
  { x: 394, z: -24 },   // Malmedy left
  { x: 342, z: 48 },    // Bruxelles hairpin
  { x: 378, z: 148 },   // Pouhon double-apex
  { x: 308, z: 246 },   // Fagnes S-curve
  { x: 208, z: 254 },   // Blanchimont high-speed
  { x: 112, z: 226 },   // Bus Stop braking
  { x: 66, z: 256 },    // Bus Stop exit
  { x: 4, z: 208 },     // Main straight
];

const TRACK_SPECS: Record<TrackId, TrackSpec> = {
  silvervale_gp: {
    id: 'silvervale_gp',
    name: 'Silvervale International Circuit',
    shortName: 'Silvervale GP',
    country: 'United Kingdom',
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
    recommendedDownforce: 'High',
    description: 'Tight hairpins and technical chicanes; maximize front/rear downforce.',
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
  ardennes_spa: {
    id: 'ardennes_spa',
    name: 'Ardennes Forest GP',
    shortName: 'Ardennes Spa',
    country: 'Belgium',
    recommendedDownforce: 'Medium',
    description: 'Committed S-bends, long straights, and unpredictable mountain showers.',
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
  const halfWidth = spec.id === 'marina_street' ? 7.6 : 8.5;
  const runoffHalfWidth = spec.id === 'marina_street' ? 14.5 : 16.5;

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
  silvervale_gp: buildTrackFromSpec(TRACK_SPECS.silvervale_gp),
  monza_veloce: buildTrackFromSpec(TRACK_SPECS.monza_veloce),
  marina_street: buildTrackFromSpec(TRACK_SPECS.marina_street),
  ardennes_spa: buildTrackFromSpec(TRACK_SPECS.ardennes_spa),
};

export const CIRCUIT_LIST: TrackDefinition[] = [
  CIRCUITS.silvervale_gp,
  CIRCUITS.monza_veloce,
  CIRCUITS.marina_street,
  CIRCUITS.ardennes_spa,
];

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
