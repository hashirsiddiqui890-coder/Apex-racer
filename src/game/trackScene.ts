import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  createAsphaltTextures,
  createBarrierBannerTexture,
  createBrakeBoardTexture,
  createCheckeredFinishTexture,
  createChevronSignTexture,
  createDrsGantryTexture,
  createGravelTexture,
  createKerbTexture,
  createPitFacadeTexture,
  createPodiumBannerTexture,
  createSkyscraperTexture,
  createStartBridgeTexture,
  createTerrainTexture,
} from './textures';
import {
  computeGridTransform,
  getPitStallProgress,
  isPitCorridorProgress,
  PIT_LANE_CONFIG,
  PIT_STALL_METERS_FROM_START,
  sampleTrackAtProgress,
  type TrackDefinition,
} from './track';

import type { PodiumPhotoCamera, TyreCompound } from './types';

export interface PitStallTeamConfig {
  stallIndex: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface TrackSceneHandle {
  group: THREE.Group;
  startLightMaterials: THREE.MeshStandardMaterial[];
  sky: Sky;
  updateCrowd: (timeSec: number) => void;
  configurePitStalls: (stalls: PitStallTeamConfig[]) => void;
  updatePitBoxVisuals: (
    servicing: boolean,
    progress: number,
    nextCompound: TyreCompound,
    activeTeam?: PitStallTeamConfig
  ) => void;
  updateWeatherVisuals: (
    rainIntensity: number,
    trackWetness: number,
    timeSec: number,
    camPos: THREE.Vector3
  ) => void;
  updateCelebrationFireworks: (active: boolean, celebrationSec: number) => void;
  getParcFermeSlotTransforms: () => Array<{ x: number; z: number; yaw: number }>;
  updatePodiumVisuals: (
    active: boolean,
    celebrationSec: number,
    podiumTop3: Array<{ teamColor: string; helmetColor: string; suitColor: string }>
  ) => void;
  getPodiumCameraTarget: (
    celebrationSec?: number,
    photoCam?: PodiumPhotoCamera
  ) => { pos: THREE.Vector3; look: THREE.Vector3 };
  dispose: () => void;
}

function buildRibbonGeometry(
  track: TrackDefinition,
  innerOffsetFn: (i: number) => number,
  outerOffsetFn: (i: number) => number,
  yHeight: number,
  uvLengthScale: number,
  heightThickness = 0,
  startIdx = 0,
  endIdx = track.sampleCount
): THREE.BufferGeometry {
  const n = track.sampleCount;
  const count = endIdx - startIdx;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let k = 0; k <= count; k++) {
    const idx = (startIdx + k) % n;
    const s = track.samples[idx];
    const inOff = innerOffsetFn(idx);
    const outOff = outerOffsetFn(idx);
    const vCoord = ((startIdx + k) / n) * (track.totalLength / uvLengthScale);

    const x0 = s.x + s.nx * inOff;
    const z0 = s.z + s.nz * inOff;
    const x1 = s.x + s.nx * outOff;
    const z1 = s.z + s.nz * outOff;

    positions.push(x0, yHeight, z0);
    positions.push(x1, yHeight + heightThickness, z1);

    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, vCoord, 1, vCoord);
  }

  for (let k = 0; k < count; k++) {
    const a = k * 2;
    const b = k * 2 + 1;
    const c = (k + 1) * 2;
    const d = (k + 1) * 2 + 1;
    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWallRibbonGeometry(
  track: TrackDefinition,
  offsetMeters: number,
  wallHeight: number,
  startIdx = 0,
  endIdx = track.sampleCount
): THREE.BufferGeometry {
  const n = track.sampleCount;
  const count = endIdx - startIdx;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const uDir = offsetMeters > 0 ? -1 : 1;

  for (let k = 0; k <= count; k++) {
    const idx = (startIdx + k) % n;
    const s = track.samples[idx];
    const x = s.x + s.nx * offsetMeters;
    const z = s.z + s.nz * offsetMeters;
    const uCoord = uDir * ((startIdx + k) / n) * (track.totalLength / 10);

    positions.push(x, -0.05, z);
    positions.push(x, wallHeight, z);
    uvs.push(uCoord, 0, uCoord, 1);
  }

  for (let k = 0; k < count; k++) {
    const a = k * 2;
    const b = k * 2 + 1;
    const c = (k + 1) * 2;
    const d = (k + 1) * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildPitCorridorRibbon(
  track: TrackDefinition,
  innerOffset: number,
  outerOffset: number,
  yHeight: number
): THREE.BufferGeometry {
  const n = track.sampleCount;
  const startIdx = Math.floor(PIT_LANE_CONFIG.entryStartT * n);
  const endIdx = n + Math.ceil(PIT_LANE_CONFIG.exitEndT * n);
  const count = endIdx - startIdx;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let k = 0; k <= count; k++) {
    const s = track.samples[(startIdx + k) % n];
    const vCoord = k * 0.25;
    positions.push(s.x + s.nx * innerOffset, yHeight, s.z + s.nz * innerOffset);
    positions.push(s.x + s.nx * outerOffset, yHeight, s.z + s.nz * outerOffset);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, vCoord, 1, vCoord);
  }

  for (let k = 0; k < count; k++) {
    const a = k * 2;
    const b = k * 2 + 1;
    const c = (k + 1) * 2;
    const d = (k + 1) * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function computeTerrainHeight(
  track: TrackDefinition,
  wx: number,
  wz: number,
  midX: number,
  midZ: number,
  trackMaxX: number
): { height: number; distToTrack: number } {
  let minDistSq = Infinity;
  for (let k = 0; k < track.sampleCount; k += 4) {
    const s = track.samples[k];
    const dx = wx - s.x;
    const dz = wz - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  const dist = Math.sqrt(minDistSq);
  const isCoastal = track.biome === 'coastal' || track.biome === 'harbor';
  if (isCoastal && wx > trackMaxX + 54 && dist > 52) {
    const seaBlend = smoothstep(52, 95, Math.min(wx - trackMaxX, dist));
    return { height: -0.07 - seaBlend * 3.4, distToTrack: dist };
  }

  // Keep circuit corridor & encircling stadium bowl completely flat
  const blend = smoothstep(50, 178, dist);
  if (blend <= 0.001) {
    return { height: -0.07, distToTrack: dist };
  }

  const hillScale =
    track.biome === 'alpine'
      ? 1.55
      : track.biome === 'forest'
        ? 1.15
        : track.biome === 'city_night' || track.biome === 'desert_night'
          ? 0.35
          : track.biome === 'sunset'
            ? 0.65
            : 1.0;

  // Rolling organic hills using multi-frequency harmonic ridge waves
  const n1 = Math.sin(wx * 0.0075) * Math.cos(wz * 0.0068);
  const n2 = Math.sin(wx * 0.014 + 1.2) * Math.sin(wz * 0.013 - 0.7) * 0.55;
  const n3 = Math.cos((wx + wz) * 0.0042) * 0.8;
  const rawElevation = Math.max(0, (18 + n1 * 18 + n2 * 11 + n3 * 14) * hillScale);
  const distRamp = smoothstep(420, 1150, Math.hypot(wx - midX, wz - midZ)) * 22 * hillScale;

  return {
    height: -0.07 + blend * (rawElevation + distRamp),
    distToTrack: dist,
  };
}

interface SpectatorSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  jerseyColor: number;
  skinColor: number;
}

interface FlagSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  color: number;
}

export function buildTrackScene(
  track: TrackDefinition,
  options: { isSoftwareGl: boolean; maxAnisotropy: number }
): TrackSceneHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trackDisposable = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Compute bounding box so even 3km circuits sit centered inside lush horizon terrain
  let trackMinX = Infinity;
  let trackMaxX = -Infinity;
  let trackMinZ = Infinity;
  let trackMaxZ = -Infinity;
  for (let i = 0; i < track.sampleCount; i++) {
    const s = track.samples[i];
    if (s.x < trackMinX) trackMinX = s.x;
    if (s.x > trackMaxX) trackMaxX = s.x;
    if (s.z < trackMinZ) trackMinZ = s.z;
    if (s.z > trackMaxZ) trackMaxZ = s.z;
  }
  const midX = (trackMinX + trackMaxX) * 0.5;
  const midZ = (trackMinZ + trackMaxZ) * 0.5;
  const terrainSpan = Math.max(2400, trackMaxX - trackMinX + 1400, trackMaxZ - trackMinZ + 1400);

  // 1. Biome-Matched Atmospheric Sky Dome
  const isNightBiome = track.biome === 'desert_night' || track.biome === 'city_night';
  const isSunsetBiome = track.biome === 'sunset' || track.biome === 'harbor';
  const sky = new Sky();
  sky.position.set(midX, 0, midZ);
  sky.scale.setScalar(3800);
  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = isNightBiome ? 1.1 : isSunsetBiome ? 3.4 : 1.8;
  skyUniforms['rayleigh'].value = isNightBiome ? 0.22 : isSunsetBiome ? 2.55 : 1.65;
  skyUniforms['mieCoefficient'].value = isNightBiome ? 0.0012 : isSunsetBiome ? 0.0032 : 0.0018;
  skyUniforms['mieDirectionalG'].value = isSunsetBiome ? 0.78 : 0.72;
  if ('showSunDisc' in skyUniforms) {
    skyUniforms['showSunDisc'].value = 0;
  }
  if ('cloudCoverage' in skyUniforms) {
    skyUniforms['cloudCoverage'].value = isNightBiome ? 0.0 : isSunsetBiome ? 0.24 : 0.28;
    skyUniforms['cloudDensity'].value = isNightBiome ? 0.0 : 0.24;
  }

  const baseSkyExposure = isNightBiome ? 0.42 : isSunsetBiome ? 0.56 : 0.44;
  const skyScaleUniform = { value: baseSkyExposure };
  sky.material.customProgramCacheKey = () => 'apex-sky-calibrated-v1';
  sky.material.onBeforeCompile = (shader) => {
    shader.uniforms.uSkyExposureScale = skyScaleUniform;
    shader.fragmentShader =
      'uniform float uSkyExposureScale;\n' +
      shader.fragmentShader.replace(
        'gl_FragColor = vec4( texColor, 1.0 );',
        'gl_FragColor = vec4( min(texColor * uSkyExposureScale, vec3(1.5)), 1.0 );'
      );
  };

  const sunPos = new THREE.Vector3();
  const elevDeg =
    track.biome === 'city_night'
      ? -5.5
      : track.biome === 'desert_night'
        ? -4.5
        : track.biome === 'sunset'
          ? 10.5
          : track.biome === 'harbor'
            ? 20
            : track.biome === 'alpine'
              ? 38
              : 34;
  const azimDeg = track.biome === 'sunset' ? 68 : track.biome === 'harbor' ? 58 : 48;
  const phi = THREE.MathUtils.degToRad(90 - elevDeg);
  const theta = THREE.MathUtils.degToRad(azimDeg);
  sunPos.setFromSphericalCoords(1, phi, theta);
  skyUniforms['sunPosition'].value.copy(sunPos);
  group.add(sky);

  // 2. Biome Terrain & Undulating Hills
  const terrainTex = trackDisposable(createTerrainTexture(track.biome, options.maxAnisotropy));
  const terrainSegs = options.isSoftwareGl ? 88 : 136;
  const groundGeo = trackDisposable(
    new THREE.PlaneGeometry(terrainSpan, terrainSpan, terrainSegs, terrainSegs)
  );
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(midX, 0, midZ);

  const posAttr = groundGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const terrainPalette: Record<
    TrackDefinition['biome'],
    { infield: number; hill: number; ridge: number }
  > = {
    parkland: { infield: 0x9cb38d, hill: 0x7c8f6e, ridge: 0x647364 },
    heritage: { infield: 0x8ea780, hill: 0x728668, ridge: 0x5c6d5c },
    forest: { infield: 0x7e9b70, hill: 0x5a7352, ridge: 0x455943 },
    alpine: { infield: 0x87a879, hill: 0x677c64, ridge: 0x96a1ae },
    coastal: { infield: 0xc2b994, hill: 0x9a9c77, ridge: 0x7a8068 },
    harbor: { infield: 0x7f888f, hill: 0x646e78, ridge: 0x4b5563 },
    sunset: { infield: 0xc6a982, hill: 0x9c7b59, ridge: 0x6e594c },
    desert_night: { infield: 0x685a48, hill: 0x4e4234, ridge: 0x3b332b },
    city_night: { infield: 0x323949, hill: 0x242a38, ridge: 0x1b202d },
  };
  const pal = terrainPalette[track.biome];
  const cInfield = new THREE.Color(pal.infield);
  const cHill = new THREE.Color(pal.hill);
  const cRidge = new THREE.Color(pal.ridge);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    const { height } = computeTerrainHeight(track, wx, wz, midX, midZ, trackMaxX);
    posAttr.setY(i, height);

    const tHill = smoothstep(1.5, 22, height);
    const tRidge = smoothstep(22, 55, height);
    tmpCol.copy(cInfield).lerp(cHill, tHill).lerp(cRidge, tRidge);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: terrainTex,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.0,
    })
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = !options.isSoftwareGl;
  group.add(ground);

  // Coastal / Harbor Water Horizon Bay Plane (kept strictly outside circuit bounds)
  if (track.biome === 'coastal' || track.biome === 'harbor') {
    const waterGeo = trackDisposable(new THREE.PlaneGeometry(terrainSpan * 0.65, terrainSpan));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: track.biome === 'harbor' ? 0x0e4d6c : 0x136f8a,
        roughness: 0.18,
        metalness: 0.55,
      })
    );
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(trackMaxX + 54 + terrainSpan * 0.325, -1.25, midZ);
    group.add(waterMesh);
  }

  // 3. Textured Gravel & Paved Runoff Strip (y = -0.025)
  const gravelTex = trackDisposable(createGravelTexture(options.maxAnisotropy));
  const runoffGeo = trackDisposable(
    buildRibbonGeometry(
      track,
      (i) => -track.samples[i].runoffHalfWidth,
      (i) => track.samples[i].runoffHalfWidth,
      -0.025,
      10
    )
  );
  const runoffMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0x9b988e,
      map: gravelTex,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
  runoffMesh.receiveShadow = !options.isSoftwareGl;
  group.add(runoffMesh);

  // 4. Main FIA Asphalt Ribbon with RoughnessMap & BumpMap (y = 0.0)
  const asphalt = createAsphaltTextures(options.maxAnisotropy);
  trackDisposable(asphalt.map);
  trackDisposable(asphalt.roughnessMap);
  const trackGeo = trackDisposable(
    buildRibbonGeometry(
      track,
      (i) => -track.samples[i].halfWidth,
      (i) => track.samples[i].halfWidth,
      0.0,
      18
    )
  );
  const trackMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphalt.map,
      bumpMap: asphalt.bumpMap,
      bumpScale: 0.028,
      roughnessMap: asphalt.roughnessMap,
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.receiveShadow = !options.isSoftwareGl;
  group.add(trackMesh);

  // 5. Sculpted 3D Beveled Apex Red/White Kerbs (y = 0.012 inner -> 0.044 outer lip)
  const kerbTex = trackDisposable(createKerbTexture(options.maxAnisotropy));
  const kerbMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kerbTex,
      roughness: 0.62,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const pitExitIdx = Math.ceil(PIT_LANE_CONFIG.exitEndT * track.sampleCount);
  const pitEntryIdx = Math.floor(PIT_LANE_CONFIG.entryStartT * track.sampleCount);

  const kerbGeoLeft = trackDisposable(
    buildRibbonGeometry(
      track,
      (i) => -track.samples[i].halfWidth - 1.08,
      (i) => -track.samples[i].halfWidth + 0.15,
      0.042,
      4.2,
      -0.03
    )
  );
  // Continuous right kerb outside Pit Lane entry/exit
  const kerbRightSegments: Array<[number, number]> = [[pitExitIdx, pitEntryIdx]];
  const kerbL = new THREE.Mesh(kerbGeoLeft, kerbMat);
  kerbL.receiveShadow = !options.isSoftwareGl;
  group.add(kerbL);
  for (const [kStart, kEnd] of kerbRightSegments) {
    if (kEnd <= kStart) continue;
    const segGeo = trackDisposable(
      buildRibbonGeometry(
        track,
        (i) => track.samples[i].halfWidth - 0.15,
        (i) => track.samples[i].halfWidth + 1.08,
        0.012,
        4.2,
        0.03,
        kStart,
        kEnd
      )
    );
    const segMesh = new THREE.Mesh(segGeo, kerbMat);
    segMesh.receiveShadow = !options.isSoftwareGl;
    group.add(segMesh);
  }

  // 6. Checkered Start/Finish Line & Grid Boxes
  const startSample = sampleTrackAtProgress(track, 0);
  const finishTex = trackDisposable(createCheckeredFinishTexture(options.maxAnisotropy));
  const finishMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: finishTex,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const finishGeo = trackDisposable(new THREE.PlaneGeometry(startSample.halfWidth * 2 - 0.6, 2.8));
  const finishLine = new THREE.Mesh(finishGeo, finishMat);
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.rotation.z = -Math.atan2(startSample.tx, startSample.tz);
  finishLine.position.set(startSample.x, 0.015, startSample.z);
  group.add(finishLine);

  const gridBoxMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const gridFrontBarGeo = trackDisposable(new THREE.PlaneGeometry(2.2, 0.18));
  const gridSideBarGeo = trackDisposable(new THREE.PlaneGeometry(0.16, 1.4));

  for (let slot = 0; slot < 8; slot++) {
    const tf = computeGridTransform(track, slot);
    const boxGroup = new THREE.Group();
    boxGroup.position.set(tf.x, 0.014, tf.z);
    boxGroup.rotation.y = tf.heading;

    const frontBar = new THREE.Mesh(gridFrontBarGeo, gridBoxMat);
    frontBar.rotation.x = -Math.PI / 2;
    frontBar.position.set(0, 0, 2.7);
    boxGroup.add(frontBar);

    for (const side of [-1, 1] as const) {
      const sideBar = new THREE.Mesh(gridSideBarGeo, gridBoxMat);
      sideBar.rotation.x = -Math.PI / 2;
      sideBar.position.set(side * 1.05, 0, 2.05);
      boxGroup.add(sideBar);
    }
    group.add(boxGroup);
  }

  // 6b. Pre-laid Grid Launch Burnout & Corner Braking-Zone Tire Marks on the Asphalt
  const bakedSkidGeo = trackDisposable(new THREE.PlaneGeometry(0.32, 1.0));
  bakedSkidGeo.rotateX(-Math.PI / 2);
  const bakedSkidMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0x0b0d12,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const brakingZones = [
    { startT: 0.08, endT: 0.145, laneOffset: -2.4 },
    { startT: 0.28, endT: 0.35, laneOffset: 2.2 },
    { startT: 0.56, endT: 0.635, laneOffset: -1.9 },
    { startT: 0.80, endT: 0.875, laneOffset: 2.3 },
  ];
  const maxBakedMarks = 8 * 2 + brakingZones.length * 24 * 2;
  const bakedSkidInst = new THREE.InstancedMesh(bakedSkidGeo, bakedSkidMat, maxBakedMarks);
  const skidDummy = new THREE.Object3D();
  let skidCount = 0;

  // Grid slot launch rubber strips just behind rear tyres
  for (let slot = 0; slot < 8; slot++) {
    const tf = computeGridTransform(track, slot);
    const fwdX = Math.sin(tf.heading);
    const fwdZ = Math.cos(tf.heading);
    const rightX = -Math.cos(tf.heading);
    const rightZ = Math.sin(tf.heading);
    for (const side of [-1, 1] as const) {
      skidDummy.position.set(
        tf.x + rightX * side * 0.86 + fwdX * 0.4,
        0.013,
        tf.z + rightZ * side * 0.86 + fwdZ * 0.4
      );
      skidDummy.rotation.set(0, tf.heading, 0);
      skidDummy.scale.set(1.0, 1.0, 6.2);
      skidDummy.updateMatrix();
      bakedSkidInst.setMatrixAt(skidCount++, skidDummy.matrix);
    }
  }

  // Heavy braking & apex corner rubber marks
  for (const bz of brakingZones) {
    const steps = 22;
    for (let k = 0; k < steps; k++) {
      const t0 = bz.startT + ((bz.endT - bz.startT) * k) / steps;
      const t1 = bz.startT + ((bz.endT - bz.startT) * (k + 1.08)) / steps;
      const s0 = sampleTrackAtProgress(track, t0);
      const s1 = sampleTrackAtProgress(track, t1);
      const dx = s1.x - s0.x;
      const dz = s1.z - s0.z;
      const segLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const midX = (s0.x + s1.x) * 0.5 + s0.nx * bz.laneOffset;
      const midZ = (s0.z + s1.z) * 0.5 + s0.nz * bz.laneOffset;

      for (const side of [-1, 1] as const) {
        if (skidCount >= maxBakedMarks) break;
        skidDummy.position.set(
          midX - Math.cos(yaw) * side * 0.86,
          0.013,
          midZ + Math.sin(yaw) * side * 0.86
        );
        skidDummy.rotation.set(0, yaw, 0);
        skidDummy.scale.set(1.0, 1.0, segLen * 1.08);
        skidDummy.updateMatrix();
        bakedSkidInst.setMatrixAt(skidCount++, skidDummy.matrix);
      }
    }
  }
  bakedSkidInst.count = skidCount;
  bakedSkidInst.instanceMatrix.needsUpdate = true;
  group.add(bakedSkidInst);

  // 7. Sponsor-Branded Armco Safety Barriers + Stacked FIA Tyre Guardrails + Catch-Fence Stanchions
  const bannerTex = trackDisposable(createBarrierBannerTexture(options.maxAnisotropy));
  const barrierMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bannerTex,
      metalness: 0.32,
      roughness: 0.48,
      side: THREE.DoubleSide,
    })
  );
  const leftWallGeo = trackDisposable(buildWallRibbonGeometry(track, -16.5, 1.18));
  group.add(new THREE.Mesh(leftWallGeo, barrierMat));
  for (const [wStart, wEnd] of kerbRightSegments) {
    if (wEnd <= wStart) continue;
    const rwGeo = trackDisposable(buildWallRibbonGeometry(track, 16.5, 1.18, wStart, wEnd));
    group.add(new THREE.Mesh(rwGeo, barrierMat));
  }

  // Stacked Trackside Tyre Guardrails (Continuous touching stacks: Red/White on corners, Dark Rubber + safety markers on straights)
  const tyreGuardGeo = trackDisposable(new THREE.TorusGeometry(0.42, 0.18, 7, 12));
  tyreGuardGeo.rotateX(Math.PI / 2);
  const tyreGuardMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.08,
    })
  );
  const maxTyreInstances = track.sampleCount * 2 * 2 * 4 + 1200;
  const tyreGuardInst = new THREE.InstancedMesh(tyreGuardGeo, tyreGuardMat, maxTyreInstances);
  const dummy = new THREE.Object3D();
  const tyreColorTmp = new THREE.Color();
  let tyreIdx = 0;

  for (let i = 0; i < track.sampleCount; i++) {
    const s = track.samples[i];
    const nextS = track.samples[(i + 1) % track.sampleCount];
    const isCorner = Math.abs(s.curvature) > 0.0045;
    const outerCornerSide = s.curvature > 0 ? -1 : 1;

    // 2 sub-steps per sample (~1.14m spacing) so 1.2m-wide tyres touch side-by-side continuously
    for (const sub of [0, 0.5] as const) {
      const sx = s.x + (nextS.x - s.x) * sub;
      const sz = s.z + (nextS.z - s.z) * sub;
      const snx = s.nx + (nextS.nx - s.nx) * sub;
      const snz = s.nz + (nextS.nz - s.nz) * sub;

      for (const side of [-1, 1] as const) {
        // Leave right-side Pit Lane opening unobstructed
        if (side === 1 && isPitCorridorProgress(s.t)) continue;

        const blockIdx = Math.floor((i + sub) / 2);
        const stackRows = isCorner && side === outerCornerSide ? [15.35, 14.3] : [15.35];

        for (const wallDist of stackRows) {
          for (let tier = 0; tier < 3; tier++) {
            if (tyreIdx >= maxTyreInstances) break;
            const x = sx + snx * side * wallDist;
            const z = sz + snz * side * wallDist;
            const y = 0.18 + tier * 0.33;
            dummy.position.set(x, y, z);
            dummy.rotation.set(0, (i * 0.4 + sub * 1.2 + tier * 0.6) % (Math.PI * 2), 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            tyreGuardInst.setMatrixAt(tyreIdx, dummy.matrix);

            if (isCorner) {
              const isRed = (blockIdx + tier) % 2 === 0;
              tyreColorTmp.setHex(isRed ? 0xdc2626 : 0xf1f5f9);
            } else {
              const isMarker = blockIdx % 10 === 0;
              tyreColorTmp.setHex(isMarker ? (tier === 1 ? 0xf8fafc : 0xdc2626) : 0x1e222b);
            }
            tyreGuardInst.setColorAt(tyreIdx, tyreColorTmp);
            tyreIdx++;
          }
        }
      }
    }
  }
  tyreGuardInst.count = tyreIdx;
  tyreGuardInst.instanceMatrix.needsUpdate = true;
  if (tyreGuardInst.instanceColor) tyreGuardInst.instanceColor.needsUpdate = true;
  tyreGuardInst.computeBoundingSphere();
  group.add(tyreGuardInst);

  // Catch-fence stanchion posts around perimeter
  const fencePostGeo = trackDisposable(new THREE.CylinderGeometry(0.055, 0.065, 3.3, 6));
  const fencePostMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.35 })
  );
  const postStep = 6;
  const postCount = Math.floor(track.sampleCount / postStep) * 2;
  const fencePostInst = new THREE.InstancedMesh(fencePostGeo, fencePostMat, postCount);
  let pIdx = 0;
  for (let i = 0; i < track.sampleCount && pIdx + 1 < postCount; i += postStep) {
    const s = track.samples[i];
    for (const side of [-1, 1] as const) {
      if (side === 1 && isPitCorridorProgress(s.t)) continue;
      dummy.position.set(s.x + s.nx * side * 16.65, 1.65, s.z + s.nz * side * 16.65);
      dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fencePostInst.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  fencePostInst.count = pIdx;
  fencePostInst.instanceMatrix.needsUpdate = true;
  fencePostInst.computeBoundingSphere();
  group.add(fencePostInst);

  // 7b. Driveable Pit Lane Asphalt, Pit Speed Limit Stripe & Glowing Pit Box Stall
  const pitLaneGeo = trackDisposable(buildPitCorridorRibbon(track, 9.6, 19.2, 0.008));
  const pitLaneMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphalt.map,
      roughness: 0.84,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const pitLaneMesh = new THREE.Mesh(pitLaneGeo, pitLaneMat);
  pitLaneMesh.receiveShadow = !options.isSoftwareGl;
  group.add(pitLaneMesh);

  const pitStripeGeo = trackDisposable(buildPitCorridorRibbon(track, 10.75, 11.05, 0.014));
  const pitStripeMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  group.add(new THREE.Mesh(pitStripeGeo, pitStripeMat));

  // Pit Entry Nose Bollard & 80 KM/H Pit Speed Limit Sign at t = wallStartT
  const pitEntryWallSample = sampleTrackAtProgress(track, PIT_LANE_CONFIG.wallStartT);
  const pitSignTex = trackDisposable(createBrakeBoardTexture('80'));
  const pitSignMat = trackDisposable(new THREE.MeshStandardMaterial({ map: pitSignTex, roughness: 0.38 }));
  const pitEntryBoard = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 0.14), pitSignMat);
  pitEntryBoard.position.set(
    pitEntryWallSample.x + pitEntryWallSample.nx * 10.2,
    1.85,
    pitEntryWallSample.z + pitEntryWallSample.nz * 10.2
  );
  pitEntryBoard.rotation.y = Math.atan2(pitEntryWallSample.tx, pitEntryWallSample.tz);
  group.add(pitEntryBoard);

  // Pit Box Target Zone & Articulated 16-Person Pit Crew (moves & recolors dynamically per servicing team)
  let currentPitStallIdx = 5;
  const pitBoxGroup = new THREE.Group();
  const movePitBoxToStall = (stallIdx: number) => {
    const clamped = Math.max(0, Math.min(PIT_STALL_METERS_FROM_START.length - 1, Math.floor(stallIdx)));
    const s = sampleTrackAtProgress(track, getPitStallProgress(track, clamped));
    pitBoxGroup.position.set(
      s.x + s.nx * PIT_LANE_CONFIG.laneCenterOffset,
      0,
      s.z + s.nz * PIT_LANE_CONFIG.laneCenterOffset
    );
    pitBoxGroup.rotation.y = Math.atan2(s.tx, s.tz);
  };
  movePitBoxToStall(currentPitStallIdx);
  group.add(pitBoxGroup);

  const pitPadMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const pitPad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7.6), pitPadMat);
  pitPad.rotation.x = -Math.PI / 2;
  pitPad.position.y = 0.018;
  pitBoxGroup.add(pitPad);

  const pitBorderMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const pitFrontStop = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.35), pitBorderMat);
  pitFrontStop.rotation.x = -Math.PI / 2;
  pitFrontStop.position.set(0, 0.02, 3.8);
  pitBoxGroup.add(pitFrontStop);

  for (const sSide of [-1, 1] as const) {
    const sideRail = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 7.6), pitBorderMat);
    sideRail.rotation.x = -Math.PI / 2;
    sideRail.position.set(sSide * 1.7, 0.02, 0);
    pitBoxGroup.add(sideRail);
  }

  // Pit Overhead Truss Boom + Overhead Air-Hose Reels + Twin Red/Green FIA Traffic Lights + Articulated 16-Person Pit Crew
  const boomMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.28 })
  );
  const boomAccentMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xe10600, metalness: 0.35, roughness: 0.38 })
  );
  // Twin vertical truss posts anchored on the Pit Garage side (-3.75m)
  for (const bz of [-1.4, 1.4]) {
    const boomPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.15, 10), boomMat);
    boomPost.position.set(-3.75, 2.075, bz);
    pitBoxGroup.add(boomPost);
    const boomArm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.16), boomMat);
    boomArm.position.set(-0.95, 4.08, bz);
    pitBoxGroup.add(boomArm);
  }
  const boomSpine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 3.2), boomMat);
  boomSpine.position.set(0, 4.02, 0);
  pitBoxGroup.add(boomSpine);

  // Hanging coiled black pneumatic air hoses from overhead booms toward the 4 wheel corners
  const hoseMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.15 })
  );
  for (const [hx, hz] of [
    [-1.45, 1.45],
    [1.45, 1.45],
    [-1.45, -1.45],
    [1.45, -1.45],
  ] as const) {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx * 0.45, 4.02, hz),
      new THREE.Vector3(hx * 0.92, 2.75, hz * 0.96),
      new THREE.Vector3(hx * 1.12, 1.45, hz),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 14, 0.024, 6, false), hoseMat);
    pitBoxGroup.add(hose);
  }

  // FIA Overhead Pit Traffic Light Pod (Red Hold / Green Release LED Clusters)
  const lightBoxBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 0.22), boomMat);
  lightBoxBody.position.set(0, 3.56, 1.48);
  pitBoxGroup.add(lightBoxBody);
  const lightBoxTrim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.24), boomAccentMat);
  lightBoxTrim.position.set(0, 3.86, 1.48);
  pitBoxGroup.add(lightBoxTrim);

  const boxSignMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );
  const redPodMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
      roughness: 0.25,
    })
  );
  const greenPodMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0x052e16,
      emissive: 0x10b981,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    })
  );
  const ledClusterGeo = trackDisposable(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16));
  ledClusterGeo.rotateX(Math.PI / 2);
  for (const lx of [-0.42, -0.14]) {
    const rLed = new THREE.Mesh(ledClusterGeo, redPodMat);
    rLed.position.set(lx, 3.56, 1.36);
    pitBoxGroup.add(rLed);
  }
  for (const lx of [0.14, 0.42]) {
    const gLed = new THREE.Mesh(ledClusterGeo, greenPodMat);
    gLed.position.set(lx, 3.56, 1.36);
    pitBoxGroup.add(gLed);
  }
  const boxSignBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.05), boxSignMat);
  boxSignBar.position.set(0, 3.36, 1.36);
  pitBoxGroup.add(boxSignBar);

  const crewSuitMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.72, metalness: 0.05 })
  );
  const crewSuitSecondaryMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x141821, roughness: 0.78, metalness: 0.08 })
  );
  const crewStripeMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
  );
  const crewGloveMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
  );
  const crewHelmetMat = trackDisposable(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 0.9,
    })
  );
  const crewVisorMat = trackDisposable(
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
    })
  );
  const crewHeadsetMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })
  );
  const gunBodyMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.28 })
  );
  const jackSteelMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xe10600, metalness: 0.65, roughness: 0.3 })
  );
  const spareTyreMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x17191f, roughness: 0.82 })
  );
  const spareRimMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x1f2430, metalness: 0.65, roughness: 0.28 })
  );
  const spareStripeMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
  );
  const wornStripeMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 })
  );

  type CrewRole = 'gunner' | 'tyre_on' | 'tyre_off' | 'jack' | 'stabilizer';
  interface ArticulatedMechanic {
    root: THREE.Group;
    hips: THREE.Group;
    torso: THREE.Group;
    thighL: THREE.Group;
    thighR: THREE.Group;
    shinL: THREE.Group;
    shinR: THREE.Group;
    armL: THREE.Group;
    armR: THREE.Group;
    forearmL: THREE.Group;
    forearmR: THREE.Group;
    gunGroup?: THREE.Group;
    gunLedMat?: THREE.MeshStandardMaterial;
    tyreProp?: THREE.Group;
    setPose: (crouch: number, lean: number, reach: number) => void;
  }

  const buildArticulatedMechanic = (role: CrewRole): ArticulatedMechanic => {
    const m = new THREE.Group();
    const hips = new THREE.Group();
    hips.position.set(0, 0.86, 0);
    m.add(hips);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), crewSuitSecondaryMat);
    hips.add(pelvis);

    // Articulated Thighs, Kneepads, Shins & Racing Boots
    const buildLeg = (xSign: -1 | 1) => {
      const thigh = new THREE.Group();
      thigh.position.set(xSign * 0.11, -0.02, 0);
      const thighMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), crewSuitMat);
      thighMesh.position.set(0, -0.2, 0);
      thigh.add(thighMesh);

      const shin = new THREE.Group();
      shin.position.set(0, -0.4, 0);
      const kneepad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), crewSuitSecondaryMat);
      kneepad.position.set(0, -0.02, 0.045);
      const shinMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 4, 8), crewSuitSecondaryMat);
      shinMesh.position.set(0, -0.2, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), crewGloveMat);
      boot.position.set(0, -0.4, 0.05);
      shin.add(kneepad, shinMesh, boot);
      thigh.add(shin);
      hips.add(thigh);
      return { thigh, shin };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Sculpted Fireproof Torso + Utility Belt + Shoulder Stripes + Nomex Collar
    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0);
    hips.add(torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.155, 0.48, 10), crewSuitMat);
    chest.scale.set(1.08, 1, 0.68);
    chest.position.set(0, 0.25, 0);
    torso.add(chest);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.065, 0.23), crewSuitSecondaryMat);
    belt.position.set(0, 0.04, 0);
    torso.add(belt);

    const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.22), crewStripeMat);
    chestStripe.position.set(0, 0.36, 0.01);
    torso.add(chestStripe);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 12), crewSuitSecondaryMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.49, 0.01);
    torso.add(collar);

    // Full-Face Pit Crew Helmet + Wraparound Visor + Radio Ear-Defenders + Boom Mic
    const head = new THREE.Group();
    head.position.set(0, 0.64, 0.02);
    torso.add(head);

    const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), crewHelmetMat);
    helmDome.scale.set(0.95, 1.05, 1.12);
    head.add(helmDome);

    const chinBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.14), crewHelmetMat);
    chinBar.position.set(0, -0.08, 0.075);
    head.add(chinBar);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.146, 0.146, 0.078, 14, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      crewVisorMat
    );
    visor.position.set(0, 0.01, 0.022);
    head.add(visor);

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.24), jackSteelMat);
    crest.position.set(0, 0.14, 0);
    head.add(crest);

    for (const earSide of [-1, 1] as const) {
      const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 10), crewHeadsetMat);
      earCup.rotation.z = Math.PI / 2;
      earCup.position.set(earSide * 0.145, -0.01, -0.01);
      head.add(earCup);
    }

    // Articulated Arms + Forearms + Gloved Hands
    const buildArm = (xSign: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xSign * 0.22, 0.44, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 4, 8), crewSuitMat);
      upper.position.set(0, -0.14, 0);
      shoulder.add(upper);

      const forearm = new THREE.Group();
      forearm.position.set(0, -0.26, 0);
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.2, 4, 8), crewSuitSecondaryMat);
      lower.position.set(0, -0.12, 0);
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.085), crewGloveMat);
      glove.position.set(0, -0.24, 0.01);
      forearm.add(lower, glove);
      shoulder.add(forearm);
      torso.add(shoulder);
      return { shoulder, forearm };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Role-specific equipment
    let gunGroup: THREE.Group | undefined;
    let gunLedMat: THREE.MeshStandardMaterial | undefined;
    let tyreProp: THREE.Group | undefined;

    if (role === 'gunner') {
      gunGroup = new THREE.Group();
      gunGroup.position.set(0, 0.22, 0.34);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 10), gunBodyMat);
      body.rotation.x = Math.PI / 2;
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.16, 10), crewHeadsetMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(0, 0, 0.18);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.055), crewGloveMat);
      handle.position.set(0, -0.1, -0.03);
      handle.rotation.x = 0.25;
      gunLedMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
      });
      const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 14), gunLedMat);
      ledRing.position.set(0, 0, 0.06);
      gunGroup.add(body, socket, handle, ledRing);
      torso.add(gunGroup);
    } else if (role === 'tyre_on' || role === 'tyre_off') {
      tyreProp = new THREE.Group();
      tyreProp.position.set(0, 0.24, 0.36);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.29, 18), spareTyreMat);
      tyre.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.30, 14), spareRimMat);
      rim.rotation.z = Math.PI / 2;
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.022, 6, 18),
        role === 'tyre_on' ? spareStripeMat : wornStripeMat
      );
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = 0.15;
      tyreProp.add(tyre, rim, stripe);
      if (role === 'tyre_off') {
        tyreProp.visible = false; // Appears as mechanic pulls the old tyre off the car!
      }
      torso.add(tyreProp);
    }

    const setPose = (crouch: number, lean: number, reach: number) => {
      hips.position.y = 0.86 - crouch * 0.24;
      leftLeg.thigh.rotation.x = -crouch * 0.72;
      rightLeg.thigh.rotation.x = -crouch * 0.72;
      leftLeg.shin.rotation.x = crouch * 1.42;
      rightLeg.shin.rotation.x = crouch * 1.42;
      torso.rotation.x = lean * 0.38;

      const armRaise = 0.45 + reach * 0.95;
      leftArm.shoulder.rotation.x = -armRaise;
      rightArm.shoulder.rotation.x = -armRaise;
      leftArm.shoulder.rotation.z = 0.12 - reach * 0.08;
      rightArm.shoulder.rotation.z = -0.12 + reach * 0.08;
      leftArm.forearm.rotation.x = -0.65 + reach * 0.35;
      rightArm.forearm.rotation.x = -0.65 + reach * 0.35;
    };

    setPose(0.1, 0.1, 0.2);

    return {
      root: m,
      hips,
      torso,
      thighL: leftLeg.thigh,
      thighR: rightLeg.thigh,
      shinL: leftLeg.shin,
      shinR: rightLeg.shin,
      armL: leftArm.shoulder,
      armR: rightArm.shoulder,
      forearmL: leftArm.forearm,
      forearmR: rightArm.forearm,
      gunGroup,
      gunLedMat,
      tyreProp,
      setPose,
    };
  };

  // Front & Rear Hydraulic Trolley Jacks + Articulated Jack Crew
  const frontJackCrew = buildArticulatedMechanic('jack');
  frontJackCrew.root.position.set(0, 0, 3.65);
  frontJackCrew.root.rotation.y = Math.PI;
  pitBoxGroup.add(frontJackCrew.root);

  const frontJackPivot = new THREE.Group();
  frontJackPivot.position.set(0, 0.16, 3.12);
  const frontJackBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 1.3), jackSteelMat);
  frontJackBar.position.set(0, 0.02, -0.58);
  const frontJackCradle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.24), crewHeadsetMat);
  frontJackCradle.position.set(0, 0.06, -1.16);
  const frontJackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.15, 8), jackSteelMat);
  frontJackHandle.position.set(0, 0.56, 0.06);
  const jackCrossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), crewHeadsetMat);
  jackCrossbar.rotation.z = Math.PI / 2;
  jackCrossbar.position.set(0, 1.12, 0.06);
  frontJackPivot.add(frontJackBar, frontJackCradle, frontJackHandle, jackCrossbar);
  for (const wSide of [-0.14, 0.14]) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), spareTyreMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(wSide, -0.07, -0.05);
    frontJackPivot.add(roller);
  }
  pitBoxGroup.add(frontJackPivot);

  const rearJackCrew = buildArticulatedMechanic('jack');
  rearJackCrew.root.position.set(0, 0, -3.65);
  pitBoxGroup.add(rearJackCrew.root);

  const rearJackPivot = new THREE.Group();
  rearJackPivot.position.set(0, 0.16, -3.05);
  const rearJackBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 1.2), jackSteelMat);
  rearJackBar.position.set(0, 0.02, 0.55);
  const rearJackCradle = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.22), crewHeadsetMat);
  rearJackCradle.position.set(0, 0.06, 1.1);
  const rearJackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.15, 8), jackSteelMat);
  rearJackHandle.position.set(0, 0.56, -0.06);
  const rearCrossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), crewHeadsetMat);
  rearCrossbar.rotation.z = Math.PI / 2;
  rearCrossbar.position.set(0, 1.12, -0.06);
  rearJackPivot.add(rearJackBar, rearJackCradle, rearJackHandle, rearCrossbar);
  for (const wSide of [-0.14, 0.14]) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), spareTyreMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(wSide, -0.07, 0.05);
    rearJackPivot.add(roller);
  }
  pitBoxGroup.add(rearJackPivot);

  // 2 Side-Pod Stabilizer Mechanics bracing the car cockpit/sidepods
  const stabilizers: Array<{ mech: ArticulatedMechanic; side: -1 | 1 }> = [];
  for (const side of [-1, 1] as const) {
    const stab = buildArticulatedMechanic('stabilizer');
    stab.root.position.set(side * 1.48, 0, 0.05);
    stab.root.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    pitBoxGroup.add(stab.root);
    stabilizers.push({ mech: stab, side });
  }

  // 4 Wheel Corners x 3 Mechanics Each (Wheel Gunner + Tyre-Off + Tyre-On = 12 Wheel Crew)
  const wheelCrewSlots: Array<{
    gunner: ArticulatedMechanic;
    tyreOff: ArticulatedMechanic;
    tyreOn: ArticulatedMechanic;
    side: -1 | 1;
    z: number;
  }> = [];
  for (const [side, zPos] of [
    [-1, 1.56],
    [1, 1.56],
    [-1, -1.62],
    [1, -1.62],
  ] as const) {
    const gunner = buildArticulatedMechanic('gunner');
    gunner.root.position.set(side * 1.88, 0, zPos);
    gunner.root.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    pitBoxGroup.add(gunner.root);

    const tyreOff = buildArticulatedMechanic('tyre_off');
    tyreOff.root.position.set(side * 2.18, 0, zPos + 0.62);
    tyreOff.root.rotation.y = side > 0 ? -Math.PI / 2 - 0.35 : Math.PI / 2 + 0.35;
    pitBoxGroup.add(tyreOff.root);

    const tyreOn = buildArticulatedMechanic('tyre_on');
    tyreOn.root.position.set(side * 2.38, 0, zPos - 0.62);
    tyreOn.root.rotation.y = side > 0 ? -Math.PI / 2 + 0.35 : Math.PI / 2 - 0.35;
    pitBoxGroup.add(tyreOn.root);

    wheelCrewSlots.push({ gunner, tyreOff, tyreOn, side, z: zPos });
  }

  let lastCrewPrimary = '';
  let lastCrewSecondary = '';
  let lastCrewAccent = '';
  let lastActiveStallIdx = -1;
  let syncStandbyCrewVisibility: (activeStallIdx: number) => void = () => {};

  const applyActiveCrewColors = (cfg?: PitStallTeamConfig) => {
    if (!cfg) return;
    if (
      cfg.primaryColor === lastCrewPrimary &&
      cfg.secondaryColor === lastCrewSecondary &&
      cfg.accentColor === lastCrewAccent
    ) {
      return;
    }
    lastCrewPrimary = cfg.primaryColor;
    lastCrewSecondary = cfg.secondaryColor;
    lastCrewAccent = cfg.accentColor;

    crewSuitMat.color.set(cfg.primaryColor);
    crewSuitSecondaryMat.color.set(cfg.secondaryColor);
    crewStripeMat.color.set(cfg.accentColor);
    crewHelmetMat.color.set(cfg.accentColor);
    jackSteelMat.color.set(cfg.accentColor);
    boomAccentMat.color.set(cfg.primaryColor);
  };

  const updatePitBoxVisuals: TrackSceneHandle['updatePitBoxVisuals'] = (
    servicing,
    progress,
    nextCompound,
    activeTeam
  ) => {
    if (activeTeam) {
      applyActiveCrewColors(activeTeam);
      if (activeTeam.stallIndex !== currentPitStallIdx) {
        currentPitStallIdx = activeTeam.stallIndex;
        movePitBoxToStall(currentPitStallIdx);
      }
    }
    if (currentPitStallIdx !== lastActiveStallIdx) {
      lastActiveStallIdx = currentPitStallIdx;
      syncStandbyCrewVisibility(currentPitStallIdx);
    }
    const compColor =
      nextCompound === 'soft'
        ? 0xef4444
        : nextCompound === 'medium'
          ? 0xfacc15
          : nextCompound === 'inter'
            ? 0x22c55e
            : nextCompound === 'wet'
              ? 0x38bdf8
              : 0xf1f5f9;
    spareStripeMat.color.setHex(compColor);

    if (!servicing) {
      boxSignMat.color.setHex(0x10b981);
      boxSignMat.emissive.setHex(0x10b981);
      redPodMat.emissiveIntensity = 0.08;
      greenPodMat.emissiveIntensity = 1.8;

      frontJackCrew.root.position.set(0, 0, 3.65);
      frontJackCrew.setPose(0.08, 0.08, 0.35);
      rearJackCrew.root.position.set(0, 0, -3.65);
      rearJackCrew.setPose(0.08, 0.08, 0.35);
      frontJackPivot.rotation.x = 0;
      rearJackPivot.rotation.x = 0;

      for (const st of stabilizers) {
        st.mech.root.position.set(st.side * 1.48, 0, 0.05);
        st.mech.setPose(0.05, 0.05, 0.25);
      }

      for (const slot of wheelCrewSlots) {
        slot.gunner.root.position.set(slot.side * 1.88, 0, slot.z);
        slot.gunner.setPose(0.22, 0.18, 0.55);
        if (slot.gunner.gunLedMat) slot.gunner.gunLedMat.emissive.setHex(0xf59e0b);
        slot.tyreOff.root.position.set(slot.side * 2.18, 0, slot.z + 0.62);
        slot.tyreOff.setPose(0.12, 0.1, 0.35);
        if (slot.tyreOff.tyreProp) slot.tyreOff.tyreProp.visible = false;
        slot.tyreOn.root.position.set(slot.side * 2.38, 0, slot.z - 0.62);
        slot.tyreOn.setPose(0.12, 0.1, 0.55);
        if (slot.tyreOn.tyreProp) slot.tyreOn.tyreProp.visible = true;
      }
      return;
    }

    // Traffic light RED while jacks up, GREEN when released >= 0.90
    if (progress >= 0.9) {
      boxSignMat.color.setHex(0x10b981);
      boxSignMat.emissive.setHex(0x10b981);
      redPodMat.emissiveIntensity = 0.08;
      greenPodMat.emissiveIntensity = 2.4;
    } else {
      boxSignMat.color.setHex(0xef4444);
      boxSignMat.emissive.setHex(0xef4444);
      redPodMat.emissiveIntensity = 2.4;
      greenPodMat.emissiveIntensity = 0.08;
    }

    // Engagement envelope: step in fast (0..0.16), work (0.16..0.84), clear (0.84..1)
    const engage =
      progress < 0.16
        ? progress / 0.16
        : progress > 0.84
          ? Math.max(0, 1 - (progress - 0.84) / 0.16)
          : 1;

    // Front & Rear Hydraulic Trolley Jacks swing in & lever down to lift the chassis
    frontJackCrew.root.position.z = 3.65 - engage * 0.48;
    frontJackCrew.setPose(engage * 0.65, engage * 0.42, 0.4 + engage * 0.55);
    rearJackCrew.root.position.z = -3.65 + engage * 0.48;
    rearJackCrew.setPose(engage * 0.65, engage * 0.42, 0.4 + engage * 0.55);
    frontJackPivot.rotation.x = engage * 0.36;
    rearJackPivot.rotation.x = -engage * 0.36;

    // Side stabilizers lean in and hold the sidepods steady
    for (const st of stabilizers) {
      st.mech.root.position.set(st.side * (1.48 - engage * 0.36), 0, 0.05);
      st.mech.setPose(engage * 0.25, engage * 0.45, 0.3 + engage * 0.65);
    }

    // Choreographed Wheel Gunner + Tyre-Off + Tyre-On sequence
    const gunEngage =
      progress < 0.36
        ? Math.min(1, progress / 0.16)
        : progress < 0.6
          ? 0.25 // Step slightly clear while wheels slide off & on
          : Math.max(0, 1 - Math.max(0, progress - 0.84) / 0.16);
    const torqueReady = progress >= 0.78;
    const pullOffPhase = Math.max(0, Math.min(1, (progress - 0.22) / 0.26));
    const slideOnPhase = Math.max(0, Math.min(1, (progress - 0.48) / 0.26));

    for (const slot of wheelCrewSlots) {
      // Wheel Gunner squats deeply beside axle, thrusts gun onto centre-lock nut
      const gunJitter =
        (progress >= 0.16 && progress <= 0.34) || (progress >= 0.66 && progress <= 0.82)
          ? Math.sin(progress * 180) * 0.015
          : 0;
      slot.gunner.root.position.set(
        slot.side * (1.88 - gunEngage * 0.48 + gunJitter),
        0,
        slot.z
      );
      slot.gunner.setPose(0.55 + gunEngage * 0.42, 0.4 + gunEngage * 0.35, 0.5 + gunEngage * 0.5);
      if (slot.gunner.gunLedMat) {
        slot.gunner.gunLedMat.color.setHex(torqueReady ? 0x22c55e : 0xf59e0b);
        slot.gunner.gunLedMat.emissive.setHex(torqueReady ? 0x22c55e : 0xf59e0b);
      }

      // Tyre-Off Mechanic steps in, grabs worn tyre (0.28..0.58) and pulls it back out
      const offReach =
        progress >= 0.2 && progress <= 0.58
          ? Math.sin(((progress - 0.2) / 0.38) * Math.PI)
          : 0;
      slot.tyreOff.root.position.set(
        slot.side * (2.18 - offReach * 0.62 + pullOffPhase * 0.35),
        0,
        slot.z + 0.62 - offReach * 0.32
      );
      slot.tyreOff.setPose(0.45 + offReach * 0.45, 0.3 + offReach * 0.45, 0.4 + offReach * 0.55);
      if (slot.tyreOff.tyreProp) {
        slot.tyreOff.tyreProp.visible = progress >= 0.36 && progress <= 0.85;
      }

      // Tyre-On Mechanic carries fresh compound tyre in and slots it onto the hub (0.48..0.74)
      const onStep =
        progress >= 0.4 && progress <= 0.85
          ? Math.sin(((progress - 0.4) / 0.45) * Math.PI)
          : 0;
      slot.tyreOn.root.position.set(
        slot.side * (2.38 - onStep * 0.82),
        0,
        slot.z - 0.62 * (1 - Math.min(1, slideOnPhase * 1.15) * 0.85)
      );
      slot.tyreOn.setPose(0.35 + onStep * 0.5, 0.25 + onStep * 0.4, 0.65 + onStep * 0.3);
      if (slot.tyreOn.tyreProp) {
        // Disappears right when fresh wheel snaps onto car axle at ~0.62
        slot.tyreOn.tyreProp.visible = progress < 0.62;
      }
    }
  };

  // 8. Start/Finish Gantry Bridge & 5 Emissive Red Starting Lights
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startSample.x, 0, startSample.z);
  gantryGroup.rotation.y = Math.atan2(startSample.tx, startSample.tz);
  group.add(gantryGroup);

  const gantrySteelMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32 })
  );
  const gantryRedMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xe10600, metalness: 0.25, roughness: 0.38 })
  );

  for (const side of [-1, 1] as const) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.8, 1.25), gantrySteelMat);
    tower.position.set(side * 9.85, 3.9, 0);
    tower.castShadow = !options.isSoftwareGl;
    gantryGroup.add(tower);
  }

  const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(20.8, 1.45, 1.35), gantrySteelMat);
  bridgeBeam.position.set(0, 7.3, 0);
  bridgeBeam.castShadow = !options.isSoftwareGl;
  gantryGroup.add(bridgeBeam);

  const bridgeBannerTex = trackDisposable(createStartBridgeTexture(options.maxAnisotropy));
  const bridgeBannerMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bridgeBannerTex,
      emissive: 0xffffff,
      emissiveMap: bridgeBannerTex,
      emissiveIntensity: isNightBiome ? 0.55 : 0.28,
      roughness: 0.34,
    })
  );
  const bridgeBanner = new THREE.Mesh(new THREE.BoxGeometry(19.2, 1.55, 1.42), bridgeBannerMat);
  bridgeBanner.position.set(0, 7.55, 0);
  gantryGroup.add(bridgeBanner);

  const gantrySoffitLedMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: isNightBiome ? 1.8 : 0.75,
      roughness: 0.2,
    })
  );
  const gantrySoffitStrip = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.08, 0.35), gantrySoffitLedMat);
  gantrySoffitStrip.position.set(0, 6.54, 0);
  gantryGroup.add(gantrySoffitStrip);

  const startLightMaterials: THREE.MeshStandardMaterial[] = [];
  const podHousingGeo = trackDisposable(new THREE.BoxGeometry(0.68, 1.1, 0.45));
  const lightBulbGeo = trackDisposable(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16));
  lightBulbGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 5; i++) {
    const xOffset = (i - 2) * 1.15;
    const housing = new THREE.Mesh(podHousingGeo, gantrySteelMat);
    housing.position.set(xOffset, 5.9, -0.45);
    gantryGroup.add(housing);

    const lightMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x2a0808,
        emissive: 0xff1100,
        emissiveIntensity: 0.05,
        roughness: 0.2,
      })
    );
    startLightMaterials.push(lightMat);

    for (const dy of [-0.25, 0.22]) {
      const bulb = new THREE.Mesh(lightBulbGeo, lightMat);
      bulb.position.set(xOffset, 5.9 + dy, -0.68);
      gantryGroup.add(bulb);
    }
  }

  // 9. Pit Garages, Paddock Control Tower & 3 Stadium Grandstand Complexes with Animated Audience
  const concreteMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.08 })
  );
  const pitFacadeTex = trackDisposable(createPitFacadeTexture(options.maxAnisotropy));
  const pitBuildingMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pitFacadeTex,
      roughness: 0.56,
      metalness: 0.28,
    })
  );
  const darkStepMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.82, metalness: 0.12 })
  );
  const glassFacadeMat = trackDisposable(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.72,
      roughness: 0.12,
      clearcoat: 0.9,
      envMapIntensity: 1.5,
    })
  );
  const floodLightGlowMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfff7ed,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  const paddockGroup = new THREE.Group();
  paddockGroup.position.set(startSample.x, 0, startSample.z);
  paddockGroup.rotation.y = Math.atan2(startSample.tx, startSample.tz);
  group.add(paddockGroup);

  // Pit Building Complex (right side of main straight, X = -25, centered over all 8 team pit stalls)
  const pitBuilding = new THREE.Mesh(new THREE.BoxGeometry(10, 8.8, 118), pitBuildingMat);
  pitBuilding.position.set(-25, 4.4, -2.3);
  pitBuilding.castShadow = !options.isSoftwareGl;
  pitBuilding.receiveShadow = !options.isSoftwareGl;
  paddockGroup.add(pitBuilding);

  const pitGlass = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 112), glassFacadeMat);
  pitGlass.position.set(-19.85, 6.0, -2.3);
  paddockGroup.add(pitGlass);

  // Architectural aluminum mullions & glowing canopy overhang strip along Paddock Hospitality Deck
  const mullionGeo = trackDisposable(new THREE.BoxGeometry(0.54, 3.6, 0.18));
  const mullionMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 })
  );
  for (let mz = -56; mz <= 52; mz += 12) {
    const mullion = new THREE.Mesh(mullionGeo, mullionMat);
    mullion.position.set(-19.8, 6.0, mz);
    paddockGroup.add(mullion);
  }

  const pitCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 118), gantrySteelMat);
  pitCanopy.position.set(-18.6, 4.45, -2.3);
  paddockGroup.add(pitCanopy);

  const pitCanopyLedMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: isNightBiome ? 1.55 : 0.75,
      roughness: 0.2,
    })
  );
  const pitCanopyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 116), pitCanopyLedMat);
  pitCanopyStrip.position.set(-17.1, 4.35, -2.3);
  paddockGroup.add(pitCanopyStrip);

  const pitRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.65, 120), gantryRedMat);
  pitRoofTrim.position.set(-24.2, 9.0, -2.3);
  paddockGroup.add(pitRoofTrim);

  // 8 Illuminated F1 Team Pit Garage Bays & Painted Pit Stalls Aligned 1:1 with PIT_STALL_METERS_FROM_START
  const garageDoorMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 0.9, metalness: 0.15 })
  );
  const garageGlowMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde68a,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const bayHeaderMats: THREE.MeshStandardMaterial[] = [];
  const stallPadMats: THREE.MeshBasicMaterial[] = [];
  const defaultTeamStalls: PitStallTeamConfig[] = [
    { stallIndex: 0, primaryColor: '#C8102E', secondaryColor: '#141519', accentColor: '#FACC15' },
    { stallIndex: 1, primaryColor: '#FF7A00', secondaryColor: '#181A20', accentColor: '#0EA5E9' },
    { stallIndex: 2, primaryColor: '#00A19C', secondaryColor: '#111827', accentColor: '#E2E8F0' },
    { stallIndex: 3, primaryColor: '#00594F', secondaryColor: '#0A1F1C', accentColor: '#A3E635' },
    { stallIndex: 4, primaryColor: '#1D4ED8', secondaryColor: '#0F172A', accentColor: '#FACC15' },
    { stallIndex: 5, primaryColor: '#14224A', secondaryColor: '#0C1224', accentColor: '#EF4444' },
    { stallIndex: 6, primaryColor: '#0284C7', secondaryColor: '#0F172A', accentColor: '#EC4899' },
    { stallIndex: 7, primaryColor: '#E11D48', secondaryColor: '#18181B', accentColor: '#F8FAFC' },
  ];

  const stallPadGeo = trackDisposable(new THREE.PlaneGeometry(3.2, 7.2));
  const stallStripeGeo = trackDisposable(new THREE.PlaneGeometry(3.4, 0.28));

  for (let b = 0; b < 8; b++) {
    const bz = PIT_STALL_METERS_FROM_START[b];
    const defCfg = defaultTeamStalls[b];

    const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 8.8), garageDoorMat);
    bayDoor.position.set(-19.95, 1.8, bz);
    paddockGroup.add(bayDoor);

    const bayLight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 8.4), garageGlowMat);
    bayLight.position.set(-19.9, 3.65, bz);
    paddockGroup.add(bayLight);

    const headerMat = trackDisposable(
      new THREE.MeshStandardMaterial({ color: defCfg.primaryColor, roughness: 0.4 })
    );
    bayHeaderMats.push(headerMat);
    const bayHeader = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 10.2), headerMat);
    bayHeader.position.set(-19.9, 4.15, bz);
    paddockGroup.add(bayHeader);

    // Distinct team-colored pit box floor pad & stop line in pit lane for every stall
    const padMat = trackDisposable(
      new THREE.MeshBasicMaterial({
        color: defCfg.primaryColor,
        transparent: true,
        opacity: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    stallPadMats.push(padMat);
    const padMesh = new THREE.Mesh(stallPadGeo, padMat);
    padMesh.rotation.x = -Math.PI / 2;
    padMesh.position.set(-PIT_LANE_CONFIG.laneCenterOffset, 0.015, bz);
    paddockGroup.add(padMesh);

    const stopBar = new THREE.Mesh(stallStripeGeo, padMat);
    stopBar.rotation.x = -Math.PI / 2;
    stopBar.position.set(-PIT_LANE_CONFIG.laneCenterOffset, 0.017, bz + 3.6);
    paddockGroup.add(stopBar);
  }

  // Standby Multi-Team Pit Crews outside each of the 8 Garage Bays (InstancedMesh: 6 draw calls total)
  const CREW_PER_BAY = 5;
  const totalStandby = 8 * CREW_PER_BAY;
  const standbyTorsoGeo = trackDisposable(new THREE.CylinderGeometry(0.18, 0.145, 0.56, 8));
  const standbyLegGeo = trackDisposable(new THREE.BoxGeometry(0.28, 0.72, 0.18));
  const standbyStripeGeo = trackDisposable(new THREE.BoxGeometry(0.35, 0.07, 0.21));
  const standbyHelmGeo = trackDisposable(new THREE.SphereGeometry(0.14, 10, 8));
  const standbyVisorGeo = trackDisposable(new THREE.BoxGeometry(0.2, 0.075, 0.1));

  const standbyTorsoMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }));
  const standbyLegMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
  const standbyStripeMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }));
  const standbyHelmMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2 }));

  const standbyTorsoInst = new THREE.InstancedMesh(standbyTorsoGeo, standbyTorsoMat, totalStandby);
  const standbyLegInst = new THREE.InstancedMesh(standbyLegGeo, standbyLegMat, totalStandby);
  const standbyStripeInst = new THREE.InstancedMesh(standbyStripeGeo, standbyStripeMat, totalStandby);
  const standbyHelmInst = new THREE.InstancedMesh(standbyHelmGeo, standbyHelmMat, totalStandby);
  const standbyVisorInst = new THREE.InstancedMesh(standbyVisorGeo, crewVisorMat, totalStandby);

  paddockGroup.add(
    standbyTorsoInst,
    standbyLegInst,
    standbyStripeInst,
    standbyHelmInst,
    standbyVisorInst
  );

  const standbyBayConfigs: PitStallTeamConfig[] = defaultTeamStalls.map((s) => ({ ...s }));
  const standbySlotOffsets = [
    { lx: -17.9, lz: -2.4, yaw: Math.PI / 2 - 0.15 },
    { lx: -18.3, lz: -1.1, yaw: Math.PI / 2 },
    { lx: -17.8, lz: 0.1, yaw: Math.PI / 2 },
    { lx: -18.3, lz: 1.3, yaw: Math.PI / 2 + 0.1 },
    { lx: -17.9, lz: 2.5, yaw: Math.PI / 2 + 0.2 },
  ] as const;

  const rebuildStandbyCrews = (activeStallIdx: number) => {
    const cPrim = new THREE.Color();
    const cSec = new THREE.Color();
    const cAcc = new THREE.Color();

    for (let b = 0; b < 8; b++) {
      const cfg = standbyBayConfigs[b] ?? defaultTeamStalls[b];
      const bz = PIT_STALL_METERS_FROM_START[b];
      const isHidden = b === activeStallIdx;
      const sc = isHidden ? 0 : 1;

      cPrim.set(cfg.primaryColor);
      cSec.set(cfg.secondaryColor);
      cAcc.set(cfg.accentColor);

      for (let m = 0; m < CREW_PER_BAY; m++) {
        const idx = b * CREW_PER_BAY + m;
        const off = standbySlotOffsets[m];
        const mx = off.lx;
        const mz = bz + off.lz;

        dummy.rotation.set(0, off.yaw, 0);
        dummy.scale.setScalar(sc);

        dummy.position.set(mx, 0.36, mz);
        dummy.updateMatrix();
        standbyLegInst.setMatrixAt(idx, dummy.matrix);
        standbyLegInst.setColorAt(idx, cSec);

        dummy.position.set(mx, 1.0, mz);
        dummy.updateMatrix();
        standbyTorsoInst.setMatrixAt(idx, dummy.matrix);
        standbyTorsoInst.setColorAt(idx, cPrim);

        dummy.position.set(mx, 1.12, mz);
        dummy.updateMatrix();
        standbyStripeInst.setMatrixAt(idx, dummy.matrix);
        standbyStripeInst.setColorAt(idx, cAcc);

        dummy.position.set(mx, 1.42, mz);
        dummy.updateMatrix();
        standbyHelmInst.setMatrixAt(idx, dummy.matrix);
        standbyHelmInst.setColorAt(idx, cAcc);

        dummy.position.set(mx + Math.sin(off.yaw) * 0.1, 1.43, mz + Math.cos(off.yaw) * 0.1);
        dummy.updateMatrix();
        standbyVisorInst.setMatrixAt(idx, dummy.matrix);
      }
    }

    standbyLegInst.instanceMatrix.needsUpdate = true;
    standbyTorsoInst.instanceMatrix.needsUpdate = true;
    standbyStripeInst.instanceMatrix.needsUpdate = true;
    standbyHelmInst.instanceMatrix.needsUpdate = true;
    standbyVisorInst.instanceMatrix.needsUpdate = true;
    if (standbyLegInst.instanceColor) standbyLegInst.instanceColor.needsUpdate = true;
    if (standbyTorsoInst.instanceColor) standbyTorsoInst.instanceColor.needsUpdate = true;
    if (standbyStripeInst.instanceColor) standbyStripeInst.instanceColor.needsUpdate = true;
    if (standbyHelmInst.instanceColor) standbyHelmInst.instanceColor.needsUpdate = true;
  };

  syncStandbyCrewVisibility = (activeStallIdx: number) => {
    rebuildStandbyCrews(activeStallIdx);
  };

  const configurePitStalls: TrackSceneHandle['configurePitStalls'] = (stalls) => {
    for (const st of stalls) {
      const idx = Math.max(0, Math.min(7, Math.floor(st.stallIndex)));
      standbyBayConfigs[idx] = { ...st, stallIndex: idx };
      if (bayHeaderMats[idx]) bayHeaderMats[idx].color.set(st.primaryColor);
      if (stallPadMats[idx]) stallPadMats[idx].color.set(st.primaryColor);
    }
    rebuildStandbyCrews(currentPitStallIdx);
    const activeCfg = standbyBayConfigs[currentPitStallIdx];
    if (activeCfg) applyActiveCrewColors(activeCfg);
  };

  configurePitStalls(defaultTeamStalls);

  // Race Control Observation Tower at start/finish
  const towerCore = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 18, 12), concreteMat);
  towerCore.position.set(-22, 9.0, 52);
  paddockGroup.add(towerCore);
  const towerPod = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.2, 3.6, 16), glassFacadeMat);
  towerPod.position.set(-22, 18.2, 52);
  paddockGroup.add(towerPod);

  // Pit Wall dividing main straight (+8.5m) and pit lane (+11.5..+18.5m) + Command Timing Monitors
  const pitWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 176), concreteMat);
  pitWall.position.set(-10.2, 0.575, 4);
  paddockGroup.add(pitWall);
  const pitWallCap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 176), gantryRedMat);
  pitWallCap.position.set(-10.2, 1.2, 4);
  paddockGroup.add(pitWallCap);
  const monitorGlowMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1 })
  );
  for (let m = 0; m < 4; m++) {
    const mz = -34 + m * 24;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 4.4), gantrySteelMat);
    desk.position.set(-10.6, 1.5, mz);
    paddockGroup.add(desk);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 3.8), monitorGlowMat);
    screen.position.set(-11.12, 1.85, mz);
    paddockGroup.add(screen);
  }

  // Shared Stadium Structural Placement & Instanced 360-Degree Arena
  const spectators: SpectatorSlot[] = [];
  const flags: FlagSlot[] = [];
  const pylons: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  const standBoxes: Array<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    sx: number;
    sy: number;
    sz: number;
    rotZ: number;
    matKind: 'concrete' | 'dark' | 'steel' | 'red';
  }> = [];

  const jerseyPalette = [
    0xe10600, // Scuderia Red
    0xff7a00, // Papaya Orange
    0x1d4ed8, // Royal Blue
    0x14b8a6, // Petronas Teal
    0xfacc15, // Racing Gold
    0xf8fafc, // Crisp White
    0x10b981, // British Racing Green
    0xec4899, // Alpine Pink
  ];
  const skinPalette = [0xf2c9ac, 0xe0ac8b, 0xc6865c, 0x8d5524, 0xf6d5be];

  const minDistToTrack = (wx: number, wz: number): number => {
    let bestSq = Infinity;
    for (let k = 0; k < track.sampleCount; k += 2) {
      const ts = track.samples[k];
      const dSq = (wx - ts.x) * (wx - ts.x) + (wz - ts.z) * (wz - ts.z);
      if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
  };

  const addStadiumGrandstand = (params: {
    cx: number;
    cz: number;
    yaw: number;
    length: number;
    rows: number;
    hasRoof: boolean;
    standSeed: number;
  }) => {
    const depth = params.rows * 1.65 + 2.5;
    const baseHeight = params.rows * 1.15 + 1.8;
    const cosY = Math.cos(params.yaw);
    const sinY = Math.sin(params.yaw);

    // Verify front edge & ends maintain safe clearance from asphalt & pit corridor
    for (const zCheck of [-params.length * 0.45, 0, params.length * 0.45]) {
      const fx = params.cx + (-depth * 0.5) * cosY + zCheck * sinY;
      const fz = params.cz - (-depth * 0.5) * sinY + zCheck * cosY;
      if (minDistToTrack(fx, fz) < 19.5) return;
    }

    const pushBox = (
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      matKind: 'concrete' | 'dark' | 'steel' | 'red',
      rotZ = 0
    ) => {
      standBoxes.push({
        x: params.cx + lx * cosY + lz * sinY,
        y: ly,
        z: params.cz - lx * sinY + lz * cosY,
        yaw: params.yaw,
        sx,
        sy,
        sz,
        rotZ,
        matKind,
      });
    };

    // Back wall & front concrete apron wall
    pushBox(depth * 0.5 - 1.1, baseHeight * 0.5, 0, 2.2, baseHeight, params.length, 'concrete');
    pushBox(-depth * 0.5 + 0.6, 0.95, 0, 1.2, 1.9, params.length, 'concrete');

    // Seating Concrete Tiers + Packed Spectators
    const seatStep = 1.6;
    const halfSpan = params.length * 0.5 - 1.8;
    for (let r = 0; r < params.rows; r++) {
      const rx = -depth * 0.5 + 1.8 + r * 1.55;
      const ry = 1.7 + r * 1.12;
      pushBox(rx, ry, 0, 1.58, 0.72, params.length - 1.2, r % 2 === 0 ? 'dark' : 'concrete');

      for (let zLoc = -halfSpan; zLoc <= halfSpan; zLoc += seatStep) {
        const hash = Math.abs(Math.sin((zLoc + r * 13 + params.standSeed * 31) * 12.9898) * 43758.5453);
        const frac = hash - Math.floor(hash);
        if (frac < 0.08) continue; // 92% packed stadium capacity!

        const wx = params.cx + rx * cosY + zLoc * sinY;
        const wz = params.cz - rx * sinY + zLoc * cosY;
        spectators.push({
          x: wx,
          y: ry + 0.62,
          z: wz,
          yaw: params.yaw,
          phase: zLoc * 0.14 + r * 0.45 + params.standSeed,
          jerseyColor: jerseyPalette[Math.floor(frac * 100) % jerseyPalette.length],
          skinColor: skinPalette[Math.floor(frac * 37) % skinPalette.length],
        });
      }
    }

    // Team / Checkered Waving Flags along front & top railing
    const topX = -depth * 0.5 + 1.8 + (params.rows - 1) * 1.55;
    const topY = 1.7 + (params.rows - 1) * 1.12 + 1.3;
    const flagCount = Math.floor(params.length / 8);
    for (let f = 0; f < flagCount; f++) {
      const zLoc = -params.length * 0.44 + (f / Math.max(1, flagCount - 1)) * (params.length * 0.88);
      const useFront = f % 2 === 0;
      const fx = useFront ? -depth * 0.5 + 0.8 : topX;
      const fy = useFront ? 2.4 : topY;
      flags.push({
        x: params.cx + fx * cosY + zLoc * sinY,
        y: fy,
        z: params.cz - fx * sinY + zLoc * cosY,
        yaw: params.yaw,
        phase: f * 0.9 + params.standSeed,
        color: jerseyPalette[(f + params.standSeed) % jerseyPalette.length],
      });
    }

    // Cantilevered Stadium Roof + LED Fascia
    if (params.hasRoof) {
      pushBox(0, baseHeight + 3.1, 0, depth + 4.5, 0.55, params.length + 3, 'steel', 0.15);
      pushBox(-depth * 0.5 - 1.9, baseHeight + 1.85, 0, 0.4, 0.5, params.length + 2.5, 'red');
      for (const zEnd of [-params.length * 0.46, 0, params.length * 0.46]) {
        pushBox(depth * 0.5 - 0.8, baseHeight + 1.6, zEnd, 0.9, 4.2, 0.9, 'steel');
      }
    }

    // Stadium Floodlight Pylons (batched via InstancedMesh below)
    if (params.standSeed % 2 === 1) {
      for (const zEnd of [-params.length * 0.4, params.length * 0.4]) {
        const px = depth * 0.5 + 1.4;
        pylons.push({
          x: params.cx + px * cosY + zEnd * sinY,
          y: 0,
          z: params.cz - px * sinY + zEnd * cosY,
          yaw: params.yaw,
        });
      }
    }
  };

  // Main Pit-Straight Grandstand (facing track across start/finish)
  const mainYaw = Math.atan2(startSample.tx, startSample.tz);
  const cosMain = Math.cos(mainYaw);
  const sinMain = Math.sin(mainYaw);
  addStadiumGrandstand({
    cx: startSample.x + 28 * cosMain + -18 * sinMain,
    cz: startSample.z - 28 * sinMain + -18 * cosMain,
    yaw: mainYaw,
    length: 118,
    rows: 7,
    hasRoof: true,
    standSeed: 1,
  });

  // Outer Encircling Stadium Ring around the entire Silvervale GP circuit!
  const outerRingSpecs: Array<{ t: number; dist: number; length: number; rows: number; roof: boolean }> = [
    { t: 0.105, dist: 31, length: 72, rows: 6, roof: true },
    { t: 0.175, dist: 32, length: 68, rows: 6, roof: true },
    { t: 0.25, dist: 31, length: 68, rows: 5, roof: false },
    { t: 0.33, dist: 32, length: 66, rows: 5, roof: false },
    { t: 0.415, dist: 31, length: 70, rows: 6, roof: true },
    { t: 0.495, dist: 31, length: 72, rows: 6, roof: true },
    { t: 0.57, dist: 31, length: 74, rows: 6, roof: false },
    { t: 0.645, dist: 32, length: 72, rows: 6, roof: true },
    { t: 0.73, dist: 32, length: 68, rows: 5, roof: false },
    { t: 0.815, dist: 32, length: 70, rows: 6, roof: true },
    { t: 0.895, dist: 31, length: 76, rows: 7, roof: true },
  ];
  outerRingSpecs.forEach((spec, idx) => {
    const s = sampleTrackAtProgress(track, spec.t);
    const yaw = Math.atan2(s.tx, s.tz);
    addStadiumGrandstand({
      cx: s.x - s.nx * spec.dist,
      cz: s.z - s.nz * spec.dist,
      yaw,
      length: spec.length,
      rows: spec.rows,
      hasRoof: spec.roof,
      standSeed: 10 + idx,
    });
  });

  // Infield Stadium Stands (facing outward toward the track via yaw + Math.PI!)
  const infieldSpecs: Array<{ t: number; dist: number; length: number; rows: number; roof: boolean }> = [
    { t: 0.135, dist: 30, length: 64, rows: 5, roof: true },
    { t: 0.535, dist: 31, length: 68, rows: 5, roof: false },
    { t: 0.86, dist: 30, length: 64, rows: 5, roof: false },
  ];
  infieldSpecs.forEach((spec, idx) => {
    const s = sampleTrackAtProgress(track, spec.t);
    const yaw = Math.atan2(s.tx, s.tz) + Math.PI;
    addStadiumGrandstand({
      cx: s.x + s.nx * spec.dist,
      cz: s.z + s.nz * spec.dist,
      yaw,
      length: spec.length,
      rows: spec.rows,
      hasRoof: spec.roof,
      standSeed: 40 + idx,
    });
  });

  // Batch all stadium structural boxes into 4 InstancedMeshes (4 draw calls total for entire arena!)
  const unitBoxGeo = trackDisposable(new THREE.BoxGeometry(1, 1, 1));
  const boxMatMap = {
    concrete: concreteMat,
    dark: darkStepMat,
    steel: gantrySteelMat,
    red: gantryRedMat,
  } as const;
  for (const matKind of ['concrete', 'dark', 'steel', 'red'] as const) {
    const items = standBoxes.filter((b) => b.matKind === matKind);
    if (items.length === 0) continue;
    const inst = new THREE.InstancedMesh(unitBoxGeo, boxMatMap[matKind], items.length);
    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.yaw, b.rotZ);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // Batch Stadium Floodlight Pylons & Luminaire Heads
  if (pylons.length > 0) {
    const pylonPoleGeo = trackDisposable(new THREE.CylinderGeometry(0.35, 0.55, 22, 8));
    const pylonPoleInst = new THREE.InstancedMesh(pylonPoleGeo, gantrySteelMat, pylons.length);
    const pylonHeadGeo = trackDisposable(new THREE.BoxGeometry(0.8, 2.2, 4.6));
    const pylonHeadInst = new THREE.InstancedMesh(pylonHeadGeo, gantrySteelMat, pylons.length);
    const pylonFaceGeo = trackDisposable(new THREE.BoxGeometry(0.14, 1.8, 4.2));
    const pylonFaceInst = new THREE.InstancedMesh(pylonFaceGeo, floodLightGlowMat, pylons.length);
    const hasLightBeams = isNightBiome || isSunsetBiome;
    const beamConeGeo = hasLightBeams
      ? trackDisposable(new THREE.ConeGeometry(8.5, 26, 10, 1, true))
      : null;
    const beamConeMat = hasLightBeams
      ? trackDisposable(
          new THREE.MeshBasicMaterial({
            color: isNightBiome ? 0xe0f2fe : 0xfde68a,
            transparent: true,
            opacity: isNightBiome ? 0.055 : 0.032,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        )
      : null;
    const pylonBeamInst =
      beamConeGeo && beamConeMat
        ? new THREE.InstancedMesh(beamConeGeo, beamConeMat, pylons.length)
        : null;

    for (let i = 0; i < pylons.length; i++) {
      const p = pylons[i];
      const cosY = Math.cos(p.yaw);
      const sinY = Math.sin(p.yaw);

      dummy.position.set(p.x, 11, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylonPoleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x - 0.8 * cosY, 22.0, p.z + 0.8 * sinY);
      dummy.rotation.set(0, p.yaw, 0.25);
      dummy.updateMatrix();
      pylonHeadInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x - 1.18 * cosY, 21.85, p.z + 1.18 * sinY);
      dummy.rotation.set(0, p.yaw, 0.25);
      dummy.updateMatrix();
      pylonFaceInst.setMatrixAt(i, dummy.matrix);

      if (pylonBeamInst) {
        dummy.position.set(p.x - 6.8 * cosY, 9.8, p.z + 6.8 * sinY);
        dummy.rotation.set(0, p.yaw, -0.35);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pylonBeamInst.setMatrixAt(i, dummy.matrix);
      }
    }
    pylonPoleInst.instanceMatrix.needsUpdate = true;
    pylonHeadInst.instanceMatrix.needsUpdate = true;
    pylonFaceInst.instanceMatrix.needsUpdate = true;
    pylonPoleInst.computeBoundingSphere();
    pylonHeadInst.computeBoundingSphere();
    pylonFaceInst.computeBoundingSphere();
    group.add(pylonPoleInst, pylonHeadInst, pylonFaceInst);
    if (pylonBeamInst) {
      pylonBeamInst.instanceMatrix.needsUpdate = true;
      pylonBeamInst.computeBoundingSphere();
      group.add(pylonBeamInst);
    }
  }

  // InstancedMesh 3D Stadium Audience (GPU-Animated Cheer & Flags: 0 CPU Loop Overhead!)
  const crowdTimeUniform = { value: 0 };
  const injectCrowdWave = (mat: THREE.MeshStandardMaterial, amplitude: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrowdTime = crowdTimeUniform;
      shader.vertexShader = `uniform float uCrowdTime;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float wavePhase = instanceMatrix[3].x * 0.11 + instanceMatrix[3].z * 0.09;
          float cheer = max(0.0, sin(uCrowdTime * 3.3 - wavePhase)) * ${amplitude.toFixed(3)};
          transformed.y += cheer;
        #endif`
      );
    };
    mat.customProgramCacheKey = () => `crowd_wave_${amplitude}`;
  };

  const specCount = spectators.length;
  const torsoGeo = trackDisposable(new THREE.BoxGeometry(0.46, 0.58, 0.28));
  const headGeo = trackDisposable(new THREE.SphereGeometry(0.16, 7, 6));
  const torsoMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
  const headMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  injectCrowdWave(torsoMat, 0.24);
  injectCrowdWave(headMat, 0.24);

  const torsoInst = new THREE.InstancedMesh(torsoGeo, torsoMat, Math.max(1, specCount));
  const headInst = new THREE.InstancedMesh(headGeo, headMat, Math.max(1, specCount));
  const cTmp = new THREE.Color();

  for (let i = 0; i < specCount; i++) {
    const sp = spectators[i];
    dummy.position.set(sp.x, sp.y, sp.z);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    torsoInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(sp.jerseyColor);
    torsoInst.setColorAt(i, cTmp);

    dummy.position.set(sp.x, sp.y + 0.44, sp.z);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.updateMatrix();
    headInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(sp.skinColor);
    headInst.setColorAt(i, cTmp);
  }
  torsoInst.instanceMatrix.needsUpdate = true;
  headInst.instanceMatrix.needsUpdate = true;
  if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
  if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
  torsoInst.computeBoundingSphere();
  headInst.computeBoundingSphere();
  torsoInst.frustumCulled = false;
  headInst.frustumCulled = false;

  const flagGeo = trackDisposable(new THREE.PlaneGeometry(1.15, 0.75));
  const flagMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide })
  );
  flagMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCrowdTime = crowdTimeUniform;
    shader.vertexShader = `uniform float uCrowdTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float flagPhase = instanceMatrix[3].x * 0.14 + instanceMatrix[3].z * 0.12;
        transformed.z += sin(uCrowdTime * 5.2 + flagPhase + position.x * 2.5) * 0.22;
        transformed.y += cos(uCrowdTime * 4.1 + flagPhase) * 0.08;
      #endif`
    );
  };
  flagMat.customProgramCacheKey = () => 'crowd_flag_wave';

  const flagInst = new THREE.InstancedMesh(flagGeo, flagMat, Math.max(1, flags.length));
  for (let i = 0; i < flags.length; i++) {
    const fl = flags[i];
    dummy.position.set(fl.x, fl.y + 0.6, fl.z);
    dummy.rotation.set(0, fl.yaw + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    flagInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(fl.color);
    flagInst.setColorAt(i, cTmp);
  }
  flagInst.instanceMatrix.needsUpdate = true;
  if (flagInst.instanceColor) flagInst.instanceColor.needsUpdate = true;
  flagInst.computeBoundingSphere();
  flagInst.frustumCulled = false;

  group.add(torsoInst, headInst, flagInst);

  const updateCrowd = (timeSec: number) => {
    crowdTimeUniform.value = timeSec;
  };
  updateCrowd(0);

  // 10. Braking Distance Marker Boards (150, 100, 50)
  const postMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 })
  );
  for (const marker of track.brakeMarkers) {
    const s = sampleTrackAtProgress(track, marker.t);
    const tex = trackDisposable(createBrakeBoardTexture(marker.label));
    const boardMat = trackDisposable(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }));
    const boardGroup = new THREE.Group();
    boardGroup.position.set(
      s.x + s.nx * marker.side * (s.halfWidth + 2.8),
      0,
      s.z + s.nz * marker.side * (s.halfWidth + 2.8)
    );
    boardGroup.rotation.y = Math.atan2(s.tx, s.tz);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, 0.1), postMat);
    post.position.y = 0.9;
    boardGroup.add(post);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.12), boardMat);
    sign.position.y = 1.6;
    boardGroup.add(sign);
    group.add(boardGroup);
  }

  // 10b. Overhead DRS Zone Gantries & Corner FIA Marshal LED Light Panels
  const drsBannerTex = trackDisposable(createDrsGantryTexture(options.maxAnisotropy));
  const drsBannerMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: drsBannerTex,
      emissive: 0xffffff,
      emissiveMap: drsBannerTex,
      emissiveIntensity: isNightBiome ? 0.52 : 0.25,
      roughness: 0.35,
    })
  );
  for (const dz of track.drsZones) {
    if (dz.startT <= 0.14 || dz.startT >= 0.88) continue;
    const s = sampleTrackAtProgress(track, dz.startT);
    const drsArch = new THREE.Group();
    drsArch.position.set(s.x, 0, s.z);
    drsArch.rotation.y = Math.atan2(s.tx, s.tz);

    const span = s.halfWidth * 2 + 5.6;
    const colGeo = trackDisposable(new THREE.BoxGeometry(0.48, 6.2, 0.48));
    for (const side of [-1, 1] as const) {
      const pillar = new THREE.Mesh(colGeo, gantrySteelMat);
      pillar.position.set(side * (span * 0.5), 3.1, 0);
      drsArch.add(pillar);
    }
    const truss = new THREE.Mesh(
      trackDisposable(new THREE.BoxGeometry(span + 0.8, 0.55, 0.72)),
      gantrySteelMat
    );
    truss.position.set(0, 6.35, 0);
    drsArch.add(truss);

    const board = new THREE.Mesh(
      trackDisposable(new THREE.BoxGeometry(span - 1.6, 1.35, 0.24)),
      drsBannerMat
    );
    board.position.set(0, 5.55, 0);
    drsArch.add(board);
    group.add(drsArch);
  }

  // Trackside FIA Marshal LED Flag Panels along major corners
  const marshalPanelMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0x052e16,
      emissive: 0x22c55e,
      emissiveIntensity: isNightBiome ? 1.85 : 1.15,
      roughness: 0.2,
    })
  );
  const marshalHousingGeo = trackDisposable(new THREE.BoxGeometry(0.95, 0.95, 0.18));
  const marshalFaceGeo = trackDisposable(new THREE.PlaneGeometry(0.76, 0.76));
  const marshalPoleGeo = trackDisposable(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6));
  const marshalSamples: Array<{ x: number; z: number; yaw: number }> = [];
  for (let i = 10; i < track.sampleCount - 10; i += 14) {
    const s = track.samples[i];
    if (Math.abs(s.curvature) < 0.004 || isPitCorridorProgress(s.t)) continue;
    const outerSide = s.curvature > 0 ? -1 : 1;
    marshalSamples.push({
      x: s.x + s.nx * outerSide * (s.halfWidth + 4.4),
      z: s.z + s.nz * outerSide * (s.halfWidth + 4.4),
      yaw: Math.atan2(s.tx, s.tz),
    });
  }
  if (marshalSamples.length > 0) {
    const mPoleInst = new THREE.InstancedMesh(marshalPoleGeo, postMat, marshalSamples.length);
    const mBoxInst = new THREE.InstancedMesh(marshalHousingGeo, gantrySteelMat, marshalSamples.length);
    const mLedInst = new THREE.InstancedMesh(marshalFaceGeo, marshalPanelMat, marshalSamples.length);
    for (let i = 0; i < marshalSamples.length; i++) {
      const m = marshalSamples[i];
      dummy.position.set(m.x, 1.1, m.z);
      dummy.rotation.set(0, m.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mPoleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(m.x, 2.25, m.z);
      dummy.updateMatrix();
      mBoxInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(m.x - Math.sin(m.yaw) * 0.1, 2.25, m.z - Math.cos(m.yaw) * 0.1);
      dummy.rotation.set(0, m.yaw + Math.PI, 0);
      dummy.updateMatrix();
      mLedInst.setMatrixAt(i, dummy.matrix);
    }
    mPoleInst.instanceMatrix.needsUpdate = true;
    mBoxInst.instanceMatrix.needsUpdate = true;
    mLedInst.instanceMatrix.needsUpdate = true;
    group.add(mPoleInst, mBoxInst, mLedInst);
  }

  // Sharp Corner Directional Chevron Boards (high-contrast yellow/black safety guides on outer corner barriers)
  const chevronTexL = trackDisposable(createChevronSignTexture(false));
  const chevronTexR = trackDisposable(createChevronSignTexture(true));
  const chevronMatL = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: chevronTexL,
      emissive: 0xffffff,
      emissiveMap: chevronTexL,
      emissiveIntensity: isNightBiome ? 0.55 : 0.15,
      roughness: 0.35,
    })
  );
  const chevronMatR = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: chevronTexR,
      emissive: 0xffffff,
      emissiveMap: chevronTexR,
      emissiveIntensity: isNightBiome ? 0.55 : 0.15,
      roughness: 0.35,
    })
  );
  const chevronBoardGeo = trackDisposable(new THREE.BoxGeometry(1.4, 1.4, 0.12));
  const leftChevrons: Array<{ x: number; z: number; yaw: number }> = [];
  const rightChevrons: Array<{ x: number; z: number; yaw: number }> = [];
  for (let i = 12; i < track.sampleCount - 12; i += 6) {
    const s = track.samples[i];
    if (Math.abs(s.curvature) < 0.0105 || isPitCorridorProgress(s.t)) continue;
    const outerSide = s.curvature > 0 ? -1 : 1;
    const targetArr = s.curvature > 0 ? rightChevrons : leftChevrons;
    targetArr.push({
      x: s.x + s.nx * outerSide * (s.halfWidth + 5.8),
      z: s.z + s.nz * outerSide * (s.halfWidth + 5.8),
      yaw: Math.atan2(s.tx, s.tz),
    });
  }
  const addChevronGroup = (items: Array<{ x: number; z: number; yaw: number }>, mat: THREE.MeshStandardMaterial) => {
    if (items.length === 0) return;
    const cInst = new THREE.InstancedMesh(chevronBoardGeo, mat, items.length);
    const pInst = new THREE.InstancedMesh(marshalPoleGeo, postMat, items.length);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, 1.1, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(it.x, 1.95, it.z);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
    }
    pInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    group.add(pInst, cInst);
  };
  addChevronGroup(leftChevrons, chevronMatL);
  addChevronGroup(rightChevrons, chevronMatR);

  // 11. Biome-Matched Environmental Scenery (Pine Conifers, Coastal Palms, Broadleaf Trees & Skyline Towers)
  const isPineBiome = track.biome === 'alpine' || track.biome === 'forest';
  const isPalmBiome = track.biome === 'coastal' || track.biome === 'harbor' || track.biome === 'desert_night';
  const hasSkyline =
    track.biome === 'city_night' ||
    track.biome === 'desert_night' ||
    track.biome === 'harbor' ||
    track.biome === 'sunset';

  const maxTrees = isPalmBiome ? 96 : 150;
  const trunkGeo = trackDisposable(
    isPalmBiome
      ? new THREE.CylinderGeometry(0.18, 0.34, 6.2, 7)
      : new THREE.CylinderGeometry(0.24, 0.44, 3.6, 7)
  );
  const trunkMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: isPalmBiome ? 0x6b5344 : 0x4b3626, roughness: 0.92 })
  );
  const canopyGeo = trackDisposable(
    isPineBiome
      ? new THREE.ConeGeometry(2.3, 4.6, 8)
      : isPalmBiome
        ? new THREE.BoxGeometry(2.6, 0.22, 0.72)
        : new THREE.IcosahedronGeometry(2.35, 1)
  );
  const canopyMat = trackDisposable(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }));

  const clustersPerTree = isPalmBiome ? 5 : 3;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, maxTrees * clustersPerTree);

  let placed = 0;
  let canopyIdx = 0;
  const sampleStep = Math.max(2, Math.floor(track.sampleCount / 110));
  for (let idx = 0; idx < maxTrees * 4 && placed < maxTrees; idx++) {
    const sample = track.samples[(idx * sampleStep) % track.sampleCount];
    const side = idx % 2 === 0 ? 1 : -1;
    const distFromCenter = 38 + ((idx * 23) % 86);
    const tx = sample.x + sample.nx * side * distFromCenter;
    const tz = sample.z + sample.nz * side * distFromCenter;

    const { height: groundY, distToTrack } = computeTerrainHeight(
      track,
      tx,
      tz,
      midX,
      midZ,
      trackMaxX
    );
    if (distToTrack < 44 || groundY < -0.5) continue;

    const scale = 0.85 + ((placed * 37) % 48) / 100;
    const rotY = (placed * 1.37) % (Math.PI * 2);

    dummy.position.set(tx, groundY + (isPalmBiome ? 3.1 : 1.8) * scale, tz);
    dummy.rotation.set(isPalmBiome ? ((placed % 3) - 1) * 0.06 : 0, rotY, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);

    if (isPalmBiome) {
      for (let f = 0; f < 5; f++) {
        const ang = rotY + (f * Math.PI * 2) / 5;
        dummy.position.set(
          tx + Math.cos(ang) * 0.8 * scale,
          groundY + 6.0 * scale,
          tz + Math.sin(ang) * 0.8 * scale
        );
        dummy.rotation.set(0.28, -ang, -0.32);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(canopyIdx, dummy.matrix);
        cTmp.setRGB(0.16, 0.36 + (f % 3) * 0.05, 0.14);
        canopyInst.setColorAt(canopyIdx, cTmp);
        canopyIdx++;
      }
    } else if (isPineBiome) {
      const tiers = [
        { dy: 3.8, sx: 1.08, sy: 0.92 },
        { dy: 5.5, sx: 0.82, sy: 0.85 },
        { dy: 7.0, sx: 0.56, sy: 0.72 },
      ];
      for (let c = 0; c < tiers.length; c++) {
        const t = tiers[c];
        dummy.position.set(tx, groundY + t.dy * scale, tz);
        dummy.rotation.set(0, rotY + c * 0.7, 0);
        dummy.scale.set(scale * t.sx, scale * t.sy, scale * t.sx);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(canopyIdx, dummy.matrix);
        cTmp.setRGB(0.08 + c * 0.02, 0.24 + ((placed + c) % 5) * 0.03, 0.12);
        canopyInst.setColorAt(canopyIdx, cTmp);
        canopyIdx++;
      }
    } else {
      const offsets = [
        { dx: 0, dy: 4.5, dz: 0, sx: 1.05, sy: 0.95 },
        { dx: 1.1, dy: 3.7, dz: 0.7, sx: 0.78, sy: 0.75 },
        { dx: -1.0, dy: 3.9, dz: -0.6, sx: 0.82, sy: 0.76 },
      ];
      for (let c = 0; c < offsets.length; c++) {
        const o = offsets[c];
        dummy.position.set(tx + o.dx * scale, groundY + o.dy * scale, tz + o.dz * scale);
        dummy.rotation.set(c * 0.4, rotY + c * 1.1, 0);
        dummy.scale.set(scale * o.sx, scale * o.sy, scale * o.sx);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(canopyIdx, dummy.matrix);
        const gTone = 0.24 + ((placed * 11 + c * 7) % 15) / 100;
        cTmp.setRGB(
          track.biome === 'sunset' ? 0.22 : 0.11 + c * 0.02,
          gTone,
          0.12
        );
        canopyInst.setColorAt(canopyIdx, cTmp);
        canopyIdx++;
      }
    }
    placed++;
  }
  trunkInst.count = placed;
  canopyInst.count = canopyIdx;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  group.add(trunkInst, canopyInst);

  // Illuminated Horizon Skyline Towers on Night / Harbor / Street Grand Prix Circuits
  if (hasSkyline) {
    const maxTowers = 46;
    const skyscraperTex = trackDisposable(createSkyscraperTexture(isNightBiome, options.maxAnisotropy));
    const towerBodyGeo = trackDisposable(new THREE.BoxGeometry(1, 1, 1));
    const towerBodyMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: skyscraperTex,
        emissive: 0xffffff,
        emissiveMap: skyscraperTex,
        emissiveIntensity: isNightBiome ? 0.92 : 0.16,
        metalness: 0.62,
        roughness: 0.24,
      })
    );
    const towerGlowGeo = trackDisposable(new THREE.BoxGeometry(1.02, 1, 1.02));
    const towerGlowMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: isNightBiome ? 0x38bdf8 : 0xfbbf24,
        emissiveIntensity: isNightBiome ? 1.55 : 0.72,
        roughness: 0.2,
      })
    );
    const towerInst = new THREE.InstancedMesh(towerBodyGeo, towerBodyMat, maxTowers);
    const towerCrownInst = new THREE.InstancedMesh(towerGlowGeo, towerGlowMat, maxTowers);
    let tCount = 0;
    const accentColors = [0x38bdf8, 0xfbbf24, 0xf43f5e, 0x22d3ee, 0xa855f7];

    for (let idx = 0; idx < maxTowers * 4 && tCount < maxTowers; idx++) {
      const s = track.samples[(idx * Math.max(3, Math.floor(track.sampleCount / 55))) % track.sampleCount];
      const side = idx % 3 === 0 ? 1 : -1;
      const dist = 62 + ((idx * 29) % 110);
      const bx = s.x + s.nx * side * dist;
      const bz = s.z + s.nz * side * dist;
      const { height: gY, distToTrack } = computeTerrainHeight(track, bx, bz, midX, midZ, trackMaxX);
      if (distToTrack < 56 || gY < -0.5) continue;

      const w = 14 + ((tCount * 7) % 16);
      const d = 14 + ((tCount * 11) % 14);
      const h = 28 + ((tCount * 19) % 58);

      dummy.position.set(bx, gY + h * 0.5, bz);
      dummy.rotation.set(0, ((tCount * 0.65) % Math.PI), 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      towerInst.setMatrixAt(tCount, dummy.matrix);

      dummy.position.set(bx, gY + h - 1.2, bz);
      dummy.scale.set(w, 1.6, d);
      dummy.updateMatrix();
      towerCrownInst.setMatrixAt(tCount, dummy.matrix);
      cTmp.setHex(accentColors[tCount % accentColors.length]);
      towerCrownInst.setColorAt(tCount, cTmp);
      tCount++;
    }
    towerInst.count = tCount;
    towerCrownInst.count = tCount;
    towerInst.instanceMatrix.needsUpdate = true;
    towerCrownInst.instanceMatrix.needsUpdate = true;
    if (towerCrownInst.instanceColor) towerCrownInst.instanceColor.needsUpdate = true;
    towerInst.computeBoundingSphere();
    towerCrownInst.computeBoundingSphere();
    group.add(towerInst, towerCrownInst);
  }

  // 12. Dynamic 3D Rain Streaks & Wet Asphalt Reflections
  const rainCount = options.isSoftwareGl ? 220 : 420;
  const rainGeo = trackDisposable(new THREE.BoxGeometry(0.022, 1.25, 0.022));
  const rainMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainInst.frustumCulled = false;
  rainInst.visible = false;
  group.add(rainInst);

  const rainOffsets = Array.from({ length: rainCount }, (_, i) => ({
    dx: (((i * 73) % 100) / 100 - 0.5) * 56,
    y0: ((i * 37) % 100) / 100 * 18,
    dz: (((i * 97) % 100) / 100 - 0.5) * 56,
    speed: 20 + (i % 7) * 1.6,
  }));

  const updateWeatherVisuals: TrackSceneHandle['updateWeatherVisuals'] = (
    rainIntensity,
    trackWetness,
    timeSec,
    camPos
  ) => {
    trackMat.roughness = 0.86 - trackWetness * 0.68;
    trackMat.metalness = 0.06 + trackWetness * 0.42;
    trackMat.envMapIntensity = 0.92 + trackWetness * 1.1;
    pitLaneMat.roughness = 0.84 - trackWetness * 0.64;
    pitLaneMat.metalness = 0.06 + trackWetness * 0.36;
    pitLaneMat.envMapIntensity = 0.92 + trackWetness * 0.95;

    skyUniforms['turbidity'].value = isNightBiome
      ? 1.1 + trackWetness * 1.4
      : isSunsetBiome
        ? 3.4 + trackWetness * 3.0
        : 1.8 + trackWetness * 3.4;
    skyUniforms['mieCoefficient'].value = isNightBiome
      ? 0.0012 + rainIntensity * 0.0025
      : 0.0018 + rainIntensity * 0.005;
    skyScaleUniform.value = isNightBiome
      ? Math.max(0.24, baseSkyExposure - trackWetness * 0.14)
      : Math.max(0.18, baseSkyExposure - trackWetness * 0.16 - rainIntensity * 0.10);

    if (rainIntensity <= 0.02) {
      rainInst.visible = false;
      return;
    }

    rainInst.visible = true;
    const activeDrops = Math.max(20, Math.round(rainCount * rainIntensity));
    rainInst.count = activeDrops;
    rainMat.opacity = 0.25 + rainIntensity * 0.35;

    for (let i = 0; i < activeDrops; i++) {
      const r = rainOffsets[i];
      const y = 18 - ((r.y0 + timeSec * r.speed) % 18);
      dummy.position.set(camPos.x + r.dx, y, camPos.z + r.dz);
      dummy.rotation.set(0.08, 0, -0.14);
      dummy.scale.set(1, 0.8 + rainIntensity * 0.6, 1);
      dummy.updateMatrix();
      rainInst.setMatrixAt(i, dummy.matrix);
    }
    rainInst.instanceMatrix.needsUpdate = true;
  };

  // 13. 4-Act End-of-Race Celebration: Parc Ferme 1-2-3 Boards, Celebrating Crew, Fireworks, Spotlights & Podium
  const parcFermeGroup = new THREE.Group();
  parcFermeGroup.visible = false;
  paddockGroup.add(parcFermeGroup);

  const parcBoardDefs = [
    { rank: '1', x: -5.4, z: 24.0, color: 0xfacc15 },
    { rank: '2', x: -5.4, z: 28.6, color: 0xcbd5e1 },
    { rank: '3', x: -5.4, z: 19.4, color: 0xd97706 },
  ] as const;

  const parcBoardFrameMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.6 })
  );
  for (const bd of parcBoardDefs) {
    const tex = trackDisposable(createBrakeBoardTexture(bd.rank));
    const faceMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.25,
        roughness: 0.3,
      })
    );
    const trimMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: bd.color,
        emissive: bd.color,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      })
    );
    const boardHolder = new THREE.Group();
    boardHolder.position.set(bd.x, 0, bd.z);
    boardHolder.rotation.y = Math.PI / 2;

    const base = new THREE.Mesh(trackDisposable(new THREE.BoxGeometry(1.15, 0.14, 0.46)), trimMat);
    base.position.y = 0.07;
    const panel = new THREE.Mesh(trackDisposable(new THREE.BoxGeometry(0.95, 0.95, 0.14)), parcBoardFrameMat);
    panel.position.y = 0.62;
    const face = new THREE.Mesh(trackDisposable(new THREE.PlaneGeometry(0.86, 0.86)), faceMat);
    face.position.set(0, 0.62, 0.075);
    const faceBack = new THREE.Mesh(trackDisposable(new THREE.PlaneGeometry(0.86, 0.86)), faceMat);
    faceBack.position.set(0, 0.62, -0.075);
    faceBack.rotation.y = Math.PI;
    boardHolder.add(base, panel, face, faceBack);
    parcFermeGroup.add(boardHolder);
  }

  // Celebrating Pit-Wall Mechanics Rushing to the Fence near Parc Ferme
  const fenceCrewList: Array<{ root: THREE.Group; armL: THREE.Group; armR: THREE.Group; baseZ: number }> = [];
  for (let m = 0; m < 6; m++) {
    const mech = new THREE.Group();
    const mz = 18.2 + m * 2.25;
    mech.position.set(-10.85, 0, mz);
    mech.rotation.y = Math.PI / 2;
    const mSuit = m % 2 === 0 ? crewSuitMat : crewSuitSecondaryMat;
    const legs = new THREE.Mesh(trackDisposable(new THREE.BoxGeometry(0.28, 0.72, 0.18)), crewSuitSecondaryMat);
    legs.position.y = 0.36;
    const torso = new THREE.Mesh(trackDisposable(new THREE.CylinderGeometry(0.18, 0.14, 0.48, 8)), mSuit);
    torso.position.y = 0.98;
    const head = new THREE.Mesh(trackDisposable(new THREE.SphereGeometry(0.14, 10, 8)), crewHelmetMat);
    head.position.y = 1.38;
    const armL = new THREE.Group();
    armL.position.set(-0.22, 1.18, 0);
    const limbL = new THREE.Mesh(trackDisposable(new THREE.CapsuleGeometry(0.042, 0.38, 3, 6)), mSuit);
    limbL.position.y = 0.18;
    armL.add(limbL);
    const armR = new THREE.Group();
    armR.position.set(0.22, 1.18, 0);
    const limbR = new THREE.Mesh(trackDisposable(new THREE.CapsuleGeometry(0.042, 0.38, 3, 6)), mSuit);
    limbR.position.y = 0.18;
    armR.add(limbR);
    mech.add(legs, torso, head, armL, armR);
    parcFermeGroup.add(mech);
    fenceCrewList.push({ root: mech, armL, armR, baseZ: mz });
  }

  const getParcFermeSlotTransforms: TrackSceneHandle['getParcFermeSlotTransforms'] = () => {
    paddockGroup.updateMatrixWorld(true);
    const padYaw = Math.atan2(startSample.tx, startSample.tz);
    const slots = [
      { lx: -1.65, lz: 24.0, localYaw: -Math.PI / 2 + 0.04 },
      { lx: -0.75, lz: 28.6, localYaw: -Math.PI / 2 - 0.12 },
      { lx: -0.75, lz: 19.4, localYaw: -Math.PI / 2 + 0.12 },
    ];
    return slots.map((slot) => {
      const worldPt = new THREE.Vector3(slot.lx, 0, slot.lz);
      paddockGroup.localToWorld(worldPt);
      return {
        x: worldPt.x,
        z: worldPt.z,
        yaw: padYaw + slot.localYaw,
      };
    });
  };

  // Stadium Fireworks InstancedMesh above the Main Grandstand
  const fireworkBurstCount = 108;
  const fireworkGeo = trackDisposable(new THREE.SphereGeometry(0.28, 6, 5));
  const fireworkMat = trackDisposable(
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 })
  );
  const fireworksInst = new THREE.InstancedMesh(fireworkGeo, fireworkMat, fireworkBurstCount);
  const fireworkColors = [0xfacc15, 0xef4444, 0x38bdf8, 0xa855f7, 0x22c55e, 0xf97316];
  for (let i = 0; i < fireworkBurstCount; i++) {
    cTmp.setHex(fireworkColors[i % fireworkColors.length]);
    fireworksInst.setColorAt(i, cTmp);
  }
  if (fireworksInst.instanceColor) fireworksInst.instanceColor.needsUpdate = true;
  fireworksInst.frustumCulled = false;
  fireworksInst.visible = false;
  paddockGroup.add(fireworksInst);

  const updateCelebrationFireworks: TrackSceneHandle['updateCelebrationFireworks'] = (
    active,
    celebrationSec
  ) => {
    const showFireworks = active && (celebrationSec < 6.4 || celebrationSec >= 13.8);
    fireworksInst.visible = showFireworks;
    if (!showFireworks) return;

    const shells = [
      { x: 24, y: 26, z: -8, offset: 0.0 },
      { x: 28, y: 31, z: 18, offset: 0.65 },
      { x: 22, y: 28, z: 42, offset: 1.3 },
      { x: -16, y: 29, z: 32, offset: 1.95 },
    ];

    for (let i = 0; i < fireworkBurstCount; i++) {
      const sh = shells[i % shells.length];
      const localAge = (celebrationSec + sh.offset) % 2.4;
      const spreadIdx = Math.floor(i / shells.length);
      const theta = (spreadIdx * 2.39996) % (Math.PI * 2);
      const phi = ((spreadIdx * 0.618) % 1) * Math.PI;
      const dirX = Math.sin(phi) * Math.cos(theta);
      const dirY = Math.cos(phi);
      const dirZ = Math.sin(phi) * Math.sin(theta);

      if (localAge < 0.45) {
        // Rising mortar trail
        const rise = localAge / 0.45;
        dummy.position.set(sh.x, 4 + rise * (sh.y - 4), sh.z);
        dummy.scale.setScalar(i % 4 === 0 ? 0.55 : 0.01);
      } else {
        const bAge = localAge - 0.45;
        const speed = 7.5 + (spreadIdx % 4) * 2.4;
        const px = sh.x + dirX * speed * bAge;
        const py = sh.y + dirY * speed * bAge - 3.6 * bAge * bAge;
        const pz = sh.z + dirZ * speed * bAge;
        const scale = Math.max(0.05, 1.35 - bAge * 0.68);
        dummy.position.set(px, Math.max(2, py), pz);
        dummy.scale.setScalar(scale);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      fireworksInst.setMatrixAt(i, dummy.matrix);
    }
    fireworksInst.instanceMatrix.needsUpdate = true;
  };

  const podiumGroup = new THREE.Group();
  paddockGroup.add(podiumGroup);
  podiumGroup.position.set(-16.9, 4.4, 24);
  podiumGroup.rotation.y = Math.PI / 2; // Local +Z faces directly across pit lane toward Start/Finish straight
  podiumGroup.visible = false;

  const podiumFloor = new THREE.Mesh(
    trackDisposable(new THREE.BoxGeometry(7.8, 0.36, 4.4)),
    darkStepMat
  );
  podiumFloor.position.set(0, -0.18, 0.2);
  podiumGroup.add(podiumFloor);

  const podiumBannerTex = trackDisposable(createPodiumBannerTexture());
  const podiumBannerMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: podiumBannerTex,
      emissive: 0xffffff,
      emissiveMap: podiumBannerTex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );
  const podiumWall = new THREE.Mesh(
    trackDisposable(new THREE.BoxGeometry(7.2, 2.8, 0.25)),
    gantrySteelMat
  );
  podiumWall.position.set(0, 1.4, -1.6);
  podiumGroup.add(podiumWall);

  const podiumHeader = new THREE.Mesh(
    trackDisposable(new THREE.BoxGeometry(6.8, 1.15, 0.28)),
    podiumBannerMat
  );
  podiumHeader.position.set(0, 3.12, -1.48);
  podiumGroup.add(podiumHeader);

  const podiumFrontLip = new THREE.Mesh(
    trackDisposable(new THREE.BoxGeometry(7.8, 0.1, 0.14)),
    gantryRedMat
  );
  podiumFrontLip.position.set(0, 0.05, 2.32);
  podiumGroup.add(podiumFrontLip);

  for (const sideX of [-3.75, 3.75]) {
    const sideRail = new THREE.Mesh(
      trackDisposable(new THREE.BoxGeometry(0.12, 0.85, 3.6)),
      gantryRedMat
    );
    sideRail.position.set(sideX, 0.42, 0.35);
    podiumGroup.add(sideRail);
  }

  // Sweeping Podium Hero Spotlights
  const spotlightMat = trackDisposable(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const spotlightGeo = trackDisposable(new THREE.ConeGeometry(1.55, 6.4, 16, 1, true));
  const spotlightLeft = new THREE.Mesh(spotlightGeo, spotlightMat);
  spotlightLeft.position.set(-2.9, 4.3, 0.3);
  const spotlightRight = new THREE.Mesh(spotlightGeo, spotlightMat);
  spotlightRight.position.set(2.9, 4.3, 0.3);
  podiumGroup.add(spotlightLeft, spotlightRight);

  const stepConfigs = [
    { rank: 1, x: 0, h: 0.95, color: 0xfacc15 },
    { rank: 2, x: 1.85, h: 0.62, color: 0xcbd5e1 },
    { rank: 3, x: -1.85, h: 0.42, color: 0xd97706 },
  ] as const;

  const podiumDriverRigs: Array<{
    root: THREE.Group;
    suitMat: THREE.MeshStandardMaterial;
    stripeMat: THREE.MeshStandardMaterial;
    helmMat: THREE.MeshPhysicalMaterial;
    armL: THREE.Group;
    armR: THREE.Group;
    trophy?: THREE.Group;
    baseY: number;
    baseX: number;
  }> = [];

  const trophyGoldMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.14 })
  );
  const trophySilverMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 })
  );
  const trophyBronzeMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.86, roughness: 0.22 })
  );

  const buildTrophyMesh = (mat: THREE.MeshStandardMaterial, scale = 1): THREE.Group => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      trackDisposable(new THREE.CylinderGeometry(0.075 * scale, 0.095 * scale, 0.08 * scale, 12)),
      darkStepMat
    );
    const stem = new THREE.Mesh(
      trackDisposable(new THREE.CylinderGeometry(0.042 * scale, 0.068 * scale, 0.18 * scale, 12)),
      mat
    );
    stem.position.y = 0.12 * scale;
    const cup = new THREE.Mesh(
      trackDisposable(new THREE.CylinderGeometry(0.165 * scale, 0.068 * scale, 0.25 * scale, 14)),
      mat
    );
    cup.position.y = 0.31 * scale;
    const rim = new THREE.Mesh(
      trackDisposable(new THREE.TorusGeometry(0.16 * scale, 0.018 * scale, 6, 14)),
      mat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.43 * scale;
    g.add(base, stem, cup, rim);
    return g;
  };

  for (const cfg of stepConfigs) {
    const stepMat = trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.25 })
    );
    const trimMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    const stepBox = new THREE.Mesh(
      trackDisposable(new THREE.BoxGeometry(1.55, cfg.h, 1.4)),
      stepMat
    );
    stepBox.position.set(cfg.x, cfg.h * 0.5, 0.15);
    podiumGroup.add(stepBox);

    const stepTrim = new THREE.Mesh(
      trackDisposable(new THREE.BoxGeometry(1.58, 0.12, 1.44)),
      trimMat
    );
    stepTrim.position.set(cfg.x, cfg.h - 0.04, 0.15);
    podiumGroup.add(stepTrim);

    // Driver Figure Standing on Step
    const drvRoot = new THREE.Group();
    drvRoot.position.set(cfg.x, cfg.h, 0.15);
    podiumGroup.add(drvRoot);

    const suitMat = trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xe10600, roughness: 0.68 })
    );
    const stripeMat = trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    const helmMat = trackDisposable(
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.16, clearcoat: 0.9 })
    );

    const legs = new THREE.Mesh(trackDisposable(new THREE.BoxGeometry(0.32, 0.78, 0.2)), suitMat);
    legs.position.y = 0.39;
    drvRoot.add(legs);

    const torso = new THREE.Mesh(
      trackDisposable(new THREE.CylinderGeometry(0.19, 0.15, 0.52, 10)),
      suitMat
    );
    torso.scale.set(1.1, 1, 0.68);
    torso.position.y = 1.03;
    drvRoot.add(torso);

    const chestBand = new THREE.Mesh(
      trackDisposable(new THREE.BoxGeometry(0.38, 0.11, 0.24)),
      stripeMat
    );
    chestBand.position.y = 1.12;
    drvRoot.add(chestBand);

    const helmet = new THREE.Mesh(trackDisposable(new THREE.SphereGeometry(0.15, 14, 12)), helmMat);
    helmet.position.set(0, 1.44, 0.02);
    drvRoot.add(helmet);

    const visor = new THREE.Mesh(
      trackDisposable(
        new THREE.CylinderGeometry(0.152, 0.152, 0.08, 12, 1, false, -Math.PI * 0.35, Math.PI * 0.7)
      ),
      crewVisorMat
    );
    visor.position.set(0, 1.45, 0.03);
    drvRoot.add(visor);

    const makePodArm = (xSign: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(xSign * 0.23, 1.24, 0);
      const limb = new THREE.Mesh(
        trackDisposable(new THREE.CapsuleGeometry(0.048, 0.44, 4, 8)),
        suitMat
      );
      limb.position.y = 0.22;
      arm.add(limb);
      drvRoot.add(arm);
      return arm;
    };
    const armL = makePodArm(-1);
    const armR = makePodArm(1);

    const trophyMat =
      cfg.rank === 1 ? trophyGoldMat : cfg.rank === 2 ? trophySilverMat : trophyBronzeMat;
    const trophy = buildTrophyMesh(trophyMat, cfg.rank === 1 ? 1.05 : 0.8);
    trophy.position.set(0, 0.46, 0.06);
    armR.add(trophy);

    podiumDriverRigs.push({
      root: drvRoot,
      suitMat,
      stripeMat,
      helmMat,
      armL,
      armR,
      trophy,
      baseY: cfg.h,
      baseX: cfg.x,
    });
  }

  // Celebratory Confetti Flakes + Volumetric Champagne Spray Jets
  const confettiCount = 190;
  const confettiGeo = trackDisposable(new THREE.PlaneGeometry(0.12, 0.075));
  const confettiMat = trackDisposable(
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  const confettiInst = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  const confettiColors = [0xfacc15, 0xe10600, 0xf8fafc, 0x38bdf8, 0x22c55e];
  for (let i = 0; i < confettiCount; i++) {
    cTmp.setHex(confettiColors[i % confettiColors.length]);
    confettiInst.setColorAt(i, cTmp);
  }
  if (confettiInst.instanceColor) confettiInst.instanceColor.needsUpdate = true;
  podiumGroup.add(confettiInst);

  const sprayCount = 126;
  const sprayGeo = trackDisposable(new THREE.SphereGeometry(0.055, 6, 5));
  const sprayMat = trackDisposable(
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
  );
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayCount);
  for (let i = 0; i < sprayCount; i++) {
    cTmp.setHex(i % 3 === 0 ? 0xfef08a : 0xf8fafc);
    sprayInst.setColorAt(i, cTmp);
  }
  if (sprayInst.instanceColor) sprayInst.instanceColor.needsUpdate = true;
  podiumGroup.add(sprayInst);

  const updatePodiumVisuals: TrackSceneHandle['updatePodiumVisuals'] = (
    active,
    celebrationSec,
    podiumTop3
  ) => {
    parcFermeGroup.visible = active && celebrationSec >= 5.0;
    const podiumActive = active && celebrationSec >= 10.6;
    podiumGroup.visible = podiumActive;
    updateCelebrationFireworks(active, celebrationSec);

    if (parcFermeGroup.visible) {
      for (let m = 0; m < fenceCrewList.length; m++) {
        const fc = fenceCrewList[m];
        const jump = Math.abs(Math.sin(celebrationSec * 5.2 + m * 0.9)) * 0.24;
        fc.root.position.set(-10.85, jump, fc.baseZ);
        fc.armL.rotation.x = 2.6 + Math.sin(celebrationSec * 9 + m) * 0.45;
        fc.armR.rotation.x = 2.6 + Math.cos(celebrationSec * 9 + m) * 0.45;
      }
    }

    if (!podiumActive) return;

    // Podium Ceremony Choreography starts at t = 11.0s:
    // 0..1.4s P3 steps on, 1.4..2.8s P2 steps on, 2.8..4.5s P1 steps on w/ spotlights & confetti, 4.5s+ Trophy hoist & champagne shower!
    const pSec = Math.max(0, celebrationSec - 11.0);
    const stepOnTimes = [2.8, 1.4, 0.0]; // Index 0 = P1, Index 1 = P2, Index 2 = P3
    const p1SpotlightActive = pSec >= 2.8;
    const champagneActive = pSec >= 4.5;

    spotlightLeft.visible = p1SpotlightActive;
    spotlightRight.visible = p1SpotlightActive;
    if (p1SpotlightActive) {
      spotlightLeft.rotation.z = -0.38 + Math.sin(pSec * 1.4) * 0.24;
      spotlightRight.rotation.z = 0.38 - Math.cos(pSec * 1.35) * 0.24;
      spotlightMat.opacity = 0.14 + Math.sin(pSec * 3.8) * 0.04;
    }

    for (let i = 0; i < podiumDriverRigs.length; i++) {
      const rig = podiumDriverRigs[i];
      const info = podiumTop3[i];
      if (info) {
        rig.suitMat.color.set(info.suitColor);
        rig.stripeMat.color.set(info.teamColor);
        rig.helmMat.color.set(info.helmetColor);
      }

      const tStart = stepOnTimes[i];
      const stepProgress = Math.max(0, Math.min(1, (pSec - tStart) / 1.1));
      rig.root.visible = pSec >= tStart;

      if (rig.trophy) {
        rig.trophy.visible = stepProgress >= 0.85;
      }

      const phase = pSec * 4.4 + i * 1.4;
      if (stepProgress < 1) {
        // Walk from back corridor onto block
        const ease = stepProgress * stepProgress * (3 - 2 * stepProgress);
        rig.root.position.set(rig.baseX, rig.baseY * ease, -0.85 + ease * 1.0);
        rig.root.rotation.y = (1 - ease) * (i === 1 ? -0.5 : 0.5);
        rig.armL.rotation.x = -0.2 + Math.sin(phase) * 0.35;
        rig.armR.rotation.x = -0.2 - Math.sin(phase) * 0.35;
      } else {
        rig.root.position.x = rig.baseX;
        rig.root.position.z = 0.15;
        rig.root.rotation.y = champagneActive ? Math.sin(pSec * 1.6 + i) * 0.28 : 0;
        const bounce = champagneActive
          ? i === 0
            ? Math.abs(Math.sin(pSec * 4.2)) * 0.16
            : Math.abs(Math.sin(phase)) * 0.09
          : 0.02;
        rig.root.position.y = rig.baseY + bounce;

        // Immediately raise trophies & shake champagne bottles toward each other / lens!
        const hoist = champagneActive ? 0.35 : 0.28;
        rig.armL.rotation.z = 0.35 + Math.sin(phase) * 0.24;
        rig.armL.rotation.x = -0.25 - hoist + Math.cos(phase) * 0.2;
        rig.armR.rotation.z = -(0.22 + Math.cos(phase * 1.1) * 0.16);
        rig.armR.rotation.x = -0.32 - Math.sin(pSec * 4.5 + i) * 0.16;
      }
    }

    // Confetti Cascade (fires on P1 entrance >= 2.8s and continues)
    confettiInst.visible = pSec >= 2.6;
    if (confettiInst.visible) {
      for (let i = 0; i < confettiCount; i++) {
        const fall = (pSec * (1.25 + (i % 5) * 0.24) + i * 0.37) % 4.6;
        const cx = (((i * 43) % 100) / 100 - 0.5) * 7.8 + Math.sin(pSec * 2.5 + i) * 0.38;
        const cy = 4.5 - fall;
        const cz = (((i * 29) % 100) / 100 - 0.5) * 4.0 + Math.cos(pSec * 2 + i) * 0.28;
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(pSec * 3 + i, pSec * 2.2 + i * 0.7, pSec * 1.8);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        confettiInst.setMatrixAt(i, dummy.matrix);
      }
      confettiInst.instanceMatrix.needsUpdate = true;
    }

    // Volumetric Champagne Foam Sprays aimed across the podium & out toward the camera lens
    sprayInst.visible = champagneActive;
    if (champagneActive) {
      const sTime = pSec - 4.5;
      const origins = [
        { x: 0, y: 2.1, z: 0.42 },
        { x: 1.85, y: 1.78, z: 0.42 },
        { x: -1.85, y: 1.58, z: 0.42 },
      ];
      for (let i = 0; i < sprayCount; i++) {
        const orig = origins[i % 3];
        const age = ((sTime * 1.65 + (i % 18) * 0.075) % 1.3);
        const crossDir = i % 3 === 0 ? Math.sin(sTime * 2.2 + i) * 1.2 : orig.x > 0 ? -1.4 : 1.4;
        const spreadAngle = ((i * 71) % 360) * (Math.PI / 180);
        const px = orig.x + (crossDir + Math.cos(spreadAngle) * 0.85) * age * 0.95;
        const pz = orig.z + (1.35 + Math.abs(Math.sin(spreadAngle)) * 2.4) * age * 1.9;
        const py = orig.y + 3.6 * age - 4.4 * age * age;
        const sc = Math.max(0.18, 1.35 - age * 0.65);
        dummy.position.set(px, Math.max(0.08, py), pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        sprayInst.setMatrixAt(i, dummy.matrix);
      }
      sprayInst.instanceMatrix.needsUpdate = true;
    }
  };

  const getPodiumCameraTarget: TrackSceneHandle['getPodiumCameraTarget'] = (
    celebrationSec = 0,
    photoCam: PodiumPhotoCamera = 'auto'
  ) => {
    paddockGroup.updateMatrixWorld(true);
    podiumGroup.updateMatrixWorld(true);

    // Resolve explicit Photo Mode camera or Timeline Choreography
    const useParcFerme =
      photoCam === 'parc_ferme' || (photoCam === 'auto' && celebrationSec < 11.0);
    if (useParcFerme) {
      // Act 2 (5.8..11.0s): Low-angle cinematic tracking shot sweeping across the 1-2-3 Parc Ferme lineup
      const tNorm =
        photoCam === 'parc_ferme'
          ? 0.55
          : Math.max(0, Math.min(1, (celebrationSec - 5.8) / 5.2));
      const ease = tNorm * tNorm * (3 - 2 * tNorm);
      const pos = new THREE.Vector3(3.8 - ease * 1.4, 1.25 + Math.sin(ease * Math.PI) * 0.3, 15.2 + ease * 14.5);
      const look = new THREE.Vector3(-2.8, 0.72, 23.2 + ease * 2.2);
      paddockGroup.localToWorld(pos);
      paddockGroup.localToWorld(look);
      return { pos, look };
    }

    const pSec = Math.max(0, celebrationSec - 11.0);
    let pos: THREE.Vector3;
    let look: THREE.Vector3;

    if (photoCam === 'p1_closeup' || (photoCam === 'auto' && pSec >= 3.0 && pSec < 6.8)) {
      // Close-up Hero Shot on P1 raising trophy under sweeping spotlights
      const sub = photoCam === 'p1_closeup' ? 0.5 : (pSec - 3.0) / 3.8;
      pos = new THREE.Vector3(1.15 - sub * 1.1, 2.35, 5.15);
      look = new THREE.Vector3(0.0, 2.05, 0.15);
    } else if (photoCam === 'drone' || (photoCam === 'auto' && pSec >= 6.8 && pSec < 10.6)) {
      // Drone Fly-Through behind & above the podium stage sweeping out toward stadium & fireworks
      const sub = photoCam === 'drone' ? 0.55 : (pSec - 6.8) / 3.8;
      const angle = (sub - 0.5) * 1.35;
      pos = new THREE.Vector3(Math.sin(angle) * 5.2, 4.1 + Math.cos(angle) * 0.55, -3.4 + sub * 1.8);
      look = new THREE.Vector3(0.0, 1.8, 4.5);
    } else if (photoCam === 'auto' && pSec < 3.0) {
      // Wide Staggered P3 -> P2 -> P1 Entrance Cut
      const a = Math.min(1, pSec / 3.0);
      const ease = a * a * (3 - 2 * a);
      pos = new THREE.Vector3(-3.8 + ease * 3.4, 3.2 - ease * 0.45, 9.8 - ease * 1.8);
      look = new THREE.Vector3(0.0, 1.65, 0.1);
    } else {
      // Wide Stadium Celebration Shot with Fireworks, Confetti & Champagne Shower
      const orbit = photoCam === 'wide' ? 0.45 : Math.max(0, pSec - 10.6) * 0.24;
      pos = new THREE.Vector3(
        Math.sin(orbit) * 3.6,
        2.95 + Math.sin(celebrationSec * 0.4) * 0.22,
        10.2 - Math.cos(orbit) * 0.9
      );
      look = new THREE.Vector3(0.0, 1.85, -0.2);
    }

    podiumGroup.localToWorld(pos);
    podiumGroup.localToWorld(look);
    return { pos, look };
  };

  return {
    group,
    startLightMaterials,
    sky,
    updateCrowd,
    configurePitStalls,
    updatePitBoxVisuals,
    updateWeatherVisuals,
    updateCelebrationFireworks,
    getParcFermeSlotTransforms,
    updatePodiumVisuals,
    getPodiumCameraTarget,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
