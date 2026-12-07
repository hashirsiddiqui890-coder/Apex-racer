import * as THREE from 'three';
import {
  createCarbonBumpTexture,
  createCarbonTexture,
  createCarNumberTexture,
  LiveSteeringWheelTelemetry,
} from './textures';
import type { TyreCompound } from './types';

export interface FormulaCarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group; // pitches and rolls on suspension
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheelMeshes: THREE.Group[];
  steeringWheel: THREE.Group;
  drsFlap: THREE.Group;
  rearLightMat: THREE.MeshStandardMaterial;
  primaryPaintMat: THREE.MeshPhysicalMaterial;
  secondaryMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshPhysicalMaterial;
  helmetStripeMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshPhysicalMaterial;
  suitMat: THREE.MeshStandardMaterial;
  brakeDiscMats: THREE.MeshStandardMaterial[];
  tyreStripeMats: THREE.MeshStandardMaterial[];
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  updateAppearance: (params: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    helmetColor: string;
    helmetAccent?: string;
    visorColor?: string;
    suitPrimary?: string;
    number?: number;
    tyreCompound: TyreCompound;
  }) => void;
  setTelemetryVisuals: (params: {
    brake: number;
    drsActive: boolean;
    gear: number;
    speedKmh: number;
    rpm: number;
    throttle?: number;
    ersActive?: boolean;
    ersPct?: number;
    tyreTempC?: number;
    forcedBrakeGlow?: number;
  }) => void;
  setTyreCompound: (compound: TyreCompound) => void;
  setWheelChangeOffset: (outMeters: number, dropY?: number) => void;
  setCockpitView: (active: boolean) => void;
  setDamageVisuals: (damagePct: number, frontWingDamaged: boolean) => void;
  dispose: () => void;
}

const TYRE_COMPOUND_HEX: Record<TyreCompound, number> = {
  soft: 0xef4444,
  medium: 0xfacc15,
  hard: 0xf1f5f9,
  inter: 0x22c55e,
  wet: 0x38bdf8,
};

let sharedCarbonTex: THREE.CanvasTexture | null = null;
let sharedCarbonBumpTex: THREE.CanvasTexture | null = null;
let sharedContactShadowTex: THREE.CanvasTexture | null = null;
let sharedTyreGeoFront: THREE.BufferGeometry | null = null;
let sharedTyreGeoRear: THREE.BufferGeometry | null = null;
let sharedFloorGeo: THREE.BufferGeometry | null = null;
let sharedTubGeo: THREE.BufferGeometry | null = null;
let sharedFinGeo: THREE.BufferGeometry | null = null;
let sharedPodGeoL: THREE.BufferGeometry | null = null;
let sharedPodGeoR: THREE.BufferGeometry | null = null;
let sharedSwPlateGeo: THREE.BufferGeometry | null = null;
let sharedRimLipGeo: THREE.BufferGeometry | null = null;

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 14, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  sharedContactShadowTex = new THREE.CanvasTexture(canvas);
  return sharedContactShadowTex;
}

interface LoftStation {
  z: number; // Ordered monotonically increasing (back -> front)
  xOffset?: number;
  halfWidth: number;
  topY: number;
  bottomY: number;
  shoulderBias?: number; // > 0 flattens top/bottom slightly for sculpted aero shoulders
}

/**
 * Builds a smooth closed organic lofted BufferGeometry from cross-section stations.
 * Stations MUST be ordered from tail (-Z) to nose (+Z) so outward normals face away cleanly.
 */
function buildLoftedHull(stations: LoftStation[], radialSegs = 18): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rings = stations.length;
  const zMin = stations[0].z;
  const zSpan = Math.max(0.001, stations[rings - 1].z - zMin);

  for (let i = 0; i < rings; i++) {
    const st = stations[i];
    const xOff = st.xOffset ?? 0;
    const centerY = (st.topY + st.bottomY) * 0.5;
    const halfH = Math.max(0.005, (st.topY - st.bottomY) * 0.5);
    const halfW = Math.max(0.005, st.halfWidth);
    const sq = st.shoulderBias ?? 0.18;
    const v = (st.z - zMin) / zSpan;

    for (let k = 0; k <= radialSegs; k++) {
      const u = k / radialSegs;
      const theta = u * Math.PI * 2;
      const sx = Math.sin(theta);
      const cy = Math.cos(theta);
      // Superellipse shaping for crisp motorsport aero shoulders + flat underbody floor interface
      const xShape = Math.sign(sx) * Math.pow(Math.abs(sx), 1 - sq * 0.35);
      const yPow = cy < 0 ? 1 - sq * 0.55 : 1 - sq * 0.25;
      const yShape = Math.sign(cy) * Math.pow(Math.abs(cy), yPow);

      positions.push(xOff + xShape * halfW, centerY + yShape * halfH, st.z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < rings - 1; i++) {
    for (let k = 0; k < radialSegs; k++) {
      const a = i * stride + k;
      const b = i * stride + k + 1;
      const c = (i + 1) * stride + k;
      const d = (i + 1) * stride + k + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved 18-inch Formula tyre profile rotated via LatheGeometry for rounded realistic shoulders.
 */
function getLatheTyreGeometry(isRear: boolean): THREE.BufferGeometry {
  if (isRear && sharedTyreGeoRear) return sharedTyreGeoRear;
  if (!isRear && sharedTyreGeoFront) return sharedTyreGeoFront;

  const radius = 0.345;
  const hw = (isRear ? 0.39 : 0.31) * 0.5;
  const rimR = 0.215;

  // Profile in XY (X = radius from axle, Y = axial offset along Y) -> rotated to X axle
  const pts = [
    new THREE.Vector2(rimR, -hw * 0.94),
    new THREE.Vector2(radius * 0.87, -hw),
    new THREE.Vector2(radius * 0.985, -hw * 0.86),
    new THREE.Vector2(radius, -hw * 0.62),
    new THREE.Vector2(radius, hw * 0.62),
    new THREE.Vector2(radius * 0.985, hw * 0.86),
    new THREE.Vector2(radius * 0.87, hw),
    new THREE.Vector2(rimR, hw * 0.94),
  ];

  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2); // align axle along X
  geo.computeVertexNormals();

  if (isRear) {
    sharedTyreGeoRear = geo;
  } else {
    sharedTyreGeoFront = geo;
  }
  return geo;
}

export function createFormulaCarMesh(params: {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  helmetColor: string;
  helmetAccent?: string;
  visorColor?: string;
  suitPrimary?: string;
  number?: number;
  tyreCompound: TyreCompound;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  castShadow?: boolean;
  isPlayerCar?: boolean;
}): FormulaCarRig {
  const isPlayerCar = params.isPlayerCar ?? true;
  if (!sharedCarbonTex) {
    sharedCarbonTex = createCarbonTexture(params.maxAnisotropy);
  }
  if (!sharedCarbonBumpTex) {
    sharedCarbonBumpTex = createCarbonBumpTexture(params.maxAnisotropy);
  }
  const wheelTelemetry = isPlayerCar ? new LiveSteeringWheelTelemetry() : null;
  let numberTex = createCarNumberTexture(params.number ?? 1, params.accentColor);

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const primaryPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(params.primaryColor),
    metalness: 0.38,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.55,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.secondaryColor),
    metalness: 0.24,
    roughness: 0.42,
    envMapIntensity: 1.15,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.accentColor),
    metalness: 0.24,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sharedCarbonTex,
    bumpMap: sharedCarbonBumpTex,
    bumpScale: 0.014,
    metalness: 0.26,
    roughness: 0.44,
    envMapIntensity: 1.15,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    metalness: 0.88,
    roughness: 0.20,
    envMapIntensity: 1.35,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x17191f,
    metalness: 0.04,
    roughness: 0.78,
  });

  const wheelCoverMat = new THREE.MeshPhysicalMaterial({
    color: 0x161a24,
    metalness: 0.65,
    roughness: 0.24,
    clearcoat: 0.65,
    envMapIntensity: 1.28,
  });

  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(params.helmetColor),
    metalness: 0.34,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.42,
  });

  const helmetStripeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.helmetAccent ?? params.accentColor),
    metalness: 0.25,
    roughness: 0.25,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(params.visorColor ?? '#0ea5e9'),
    metalness: 0.88,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });

  const suitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.suitPrimary ?? params.secondaryColor),
    roughness: 0.72,
    metalness: 0.05,
  });

  const rearLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });

  const numberDecalMat = new THREE.MeshStandardMaterial({
    map: numberTex,
    transparent: true,
    roughness: 0.35,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const enableShadows = !params.isSoftwareGl && (params.castShadow ?? true);
  const tagShadow = (mesh: THREE.Object3D, primarySilhouette = true) => {
    mesh.castShadow = enableShadows && (isPlayerCar || primarySilhouette);
    mesh.receiveShadow = enableShadows && isPlayerCar;
  };

  // Contact shadow disc grounded at y = 0.014
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.65),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.014, 0.06);
  root.add(contactShadow);

  // 1. Carbon Ground-Effect Venturi Floor & Rear Diffuser
  if (!sharedFloorGeo) {
    const floorShape = new THREE.Shape();
    floorShape.moveTo(-0.34, 1.38);
    floorShape.lineTo(0.34, 1.38);
    floorShape.quadraticCurveTo(0.84, 1.15, 0.89, 0.62);
    floorShape.lineTo(0.89, -1.68);
    floorShape.quadraticCurveTo(0.72, -2.18, 0.52, -2.36);
    floorShape.lineTo(-0.52, -2.36);
    floorShape.quadraticCurveTo(-0.72, -2.18, -0.89, -1.68);
    floorShape.lineTo(-0.89, 0.62);
    floorShape.quadraticCurveTo(-0.84, 1.15, -0.34, 1.38);
    floorShape.closePath();

    sharedFloorGeo = new THREE.ExtrudeGeometry(floorShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    sharedFloorGeo.rotateX(Math.PI / 2);
  }
  const floorMesh = new THREE.Mesh(sharedFloorGeo, carbonMat);
  floorMesh.position.set(0, 0.105, 0);
  tagShadow(floorMesh, true);
  chassisGroup.add(floorMesh);

  // Floor Edge Aero Blades + Titanium Skid Block + Diffuser Venturi Strakes
  const skidPlank = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 2.55), titaniumMat);
  skidPlank.position.set(0, 0.062, -0.55);
  chassisGroup.add(skidPlank);

  for (const side of [-1, 1] as const) {
    const edgeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 1.95), accentMat);
    edgeBlade.position.set(side * 0.89, 0.11, -0.45);
    chassisGroup.add(edgeBlade);

    const diffuserStrake = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.42), carbonMat);
    diffuserStrake.position.set(side * 0.24, 0.14, -2.16);
    diffuserStrake.rotation.x = -0.18;
    chassisGroup.add(diffuserStrake);
  }

  // 2. Sculpted Lofted Monocoque Tub, Drooping S-Duct Nosecone, Roll-Hoop & Coke-Bottle Tail
  if (!sharedTubGeo) {
    sharedTubGeo = buildLoftedHull(
      [
        { z: -2.12, halfWidth: 0.08, topY: 0.34, bottomY: 0.16, shoulderBias: 0.05 }, // rear tail exit
        { z: -1.78, halfWidth: 0.15, topY: 0.50, bottomY: 0.15, shoulderBias: 0.12 }, // coke-bottle pinch
        { z: -1.25, halfWidth: 0.22, topY: 0.78, bottomY: 0.14, shoulderBias: 0.22 }, // rear engine cover
        { z: -0.58, halfWidth: 0.24, topY: 0.96, bottomY: 0.14, shoulderBias: 0.25 }, // roll hoop peak
        { z: -0.22, halfWidth: 0.26, topY: 0.93, bottomY: 0.14, shoulderBias: 0.22 }, // airbox lip
        { z: 0.05, halfWidth: 0.27, topY: 0.49, bottomY: 0.14, shoulderBias: 0.30 },  // open cockpit dip
        { z: 0.56, halfWidth: 0.26, topY: 0.54, bottomY: 0.15, shoulderBias: 0.32 },  // front cockpit bulkhead
        { z: 1.15, halfWidth: 0.21, topY: 0.49, bottomY: 0.17, shoulderBias: 0.28 },  // front suspension bulkhead
        { z: 1.78, halfWidth: 0.145, topY: 0.39, bottomY: 0.18, shoulderBias: 0.22 }, // tapering nosecone
        { z: 2.38, halfWidth: 0.095, topY: 0.27, bottomY: 0.16, shoulderBias: 0.18 }, // nose tip transition
        { z: 2.66, halfWidth: 0.045, topY: 0.20, bottomY: 0.145, shoulderBias: 0.1 }, // aero nose tip
      ],
      20
    );
  }
  const tubMesh = new THREE.Mesh(sharedTubGeo, primaryPaintMat);
  tagShadow(tubMesh, true);
  chassisGroup.add(tubMesh);

  // Dark Roll-Hoop Airbox Intake Scoop above driver head
  const airboxIntake = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.16, 12),
    secondaryMat
  );
  airboxIntake.rotation.x = Math.PI / 2;
  airboxIntake.scale.set(1.0, 1.25, 1.0);
  airboxIntake.position.set(0, 0.85, -0.26);
  chassisGroup.add(airboxIntake);

  // Overhead Broadcast T-Cam Pod (authentic F1 top airbox camera winglet)
  const tCamStem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.11), carbonMat);
  tCamStem.position.set(0, 1.00, -0.38);
  chassisGroup.add(tCamStem);
  const tCamBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.07), accentMat);
  tCamBar.position.set(0, 1.06, -0.38);
  chassisGroup.add(tCamBar);

  // Nosecone Racing Number Decal + Center Stripe
  const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 1.55), accentMat);
  noseStripe.position.set(0, 0.396, 1.62);
  noseStripe.rotation.x = 0.19;
  chassisGroup.add(noseStripe);

  const noseNumPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), numberDecalMat);
  noseNumPlane.position.set(0, 0.428, 1.68);
  noseNumPlane.rotation.x = -Math.PI / 2 + 0.18;
  chassisGroup.add(noseNumPlane);

  // Dorsal Shark Fin + Dual-Sided Driver Number Decal
  if (!sharedFinGeo) {
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.42, 0.94);
    finShape.lineTo(-1.58, 0.85);
    finShape.lineTo(-1.82, 0.44);
    finShape.lineTo(-0.42, 0.62);
    finShape.closePath();
    sharedFinGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.026, bevelEnabled: false });
    sharedFinGeo.translate(0, 0, -0.013);
    sharedFinGeo.rotateY(-Math.PI / 2);
  }
  const finMesh = new THREE.Mesh(sharedFinGeo, secondaryMat);
  tagShadow(finMesh, false);
  chassisGroup.add(finMesh);

  for (const side of [-1, 1] as const) {
    const finNum = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), numberDecalMat);
    finNum.position.set(side * 0.017, 0.72, -1.06);
    finNum.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    chassisGroup.add(finNum);
  }

  // 3. Sculpted Lofted Sidepods with Undercut & Recessed Radiator Intakes
  for (const side of [-1, 1] as const) {
    const buildPod = () =>
      buildLoftedHull(
        [
          { z: -1.72, xOffset: side * 0.22, halfWidth: 0.05, topY: 0.30, bottomY: 0.13, shoulderBias: 0.1 },
          { z: -1.28, xOffset: side * 0.34, halfWidth: 0.18, topY: 0.42, bottomY: 0.15, shoulderBias: 0.2 },
          { z: -0.62, xOffset: side * 0.46, halfWidth: 0.27, topY: 0.52, bottomY: 0.16, shoulderBias: 0.3 },
          { z: 0.08, xOffset: side * 0.51, halfWidth: 0.30, topY: 0.56, bottomY: 0.18, shoulderBias: 0.34 },
          { z: 0.62, xOffset: side * 0.49, halfWidth: 0.28, topY: 0.56, bottomY: 0.22, shoulderBias: 0.34 },
          { z: 0.80, xOffset: side * 0.46, halfWidth: 0.23, topY: 0.53, bottomY: 0.31, shoulderBias: 0.28 },
        ],
        16
      );
    let podGeo: THREE.BufferGeometry;
    if (side === -1) {
      if (!sharedPodGeoL) sharedPodGeoL = buildPod();
      podGeo = sharedPodGeoL;
    } else {
      if (!sharedPodGeoR) sharedPodGeoR = buildPod();
      podGeo = sharedPodGeoR;
    }
    const podMesh = new THREE.Mesh(podGeo, primaryPaintMat);
    tagShadow(podMesh, true);
    chassisGroup.add(podMesh);

    // Recessed Dark Carbon Sidepod Radiator Mouth
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.08), secondaryMat);
    intake.position.set(side * 0.46, 0.42, 0.78);
    chassisGroup.add(intake);

    // Swept Sidepod Accent Spear hugging curved sidepod flank
    const podSpear = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 1.14), accentMat);
    podSpear.position.set(side * 0.72, 0.37, -0.14);
    podSpear.rotation.y = side * -0.18;
    chassisGroup.add(podSpear);

    // Sidepod Front Vortex Bargeboard Blade
    const bargeVane = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.28), carbonMat);
    bargeVane.position.set(side * 0.64, 0.24, 0.88);
    bargeVane.rotation.y = side * -0.22;
    chassisGroup.add(bargeVane);

    // Aero Wing Mirror on Outrigger Stalk + Reflective Mirror Glass
    const mirrorStalk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.042), carbonMat);
    mirrorStalk.position.set(side * 0.37, 0.615, 0.55);
    chassisGroup.add(mirrorStalk);
    const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.062, 0.088), primaryPaintMat);
    mirrorPod.position.set(side * 0.46, 0.635, 0.55);
    mirrorPod.rotation.y = side * -0.18;
    chassisGroup.add(mirrorPod);
    const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.96,
      roughness: 0.04,
      clearcoat: 1.0,
    });
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.046), mirrorGlassMat);
    mirrorGlass.position.set(side * 0.46, 0.635, 0.504);
    mirrorGlass.rotation.y = Math.PI + side * -0.18;
    chassisGroup.add(mirrorGlass);
  }

  // 4. Swept Multi-Element Curved Front Wing & Endplates
  const frontWingGroup = new THREE.Group();
  frontWingGroup.position.set(0, 0.13, 2.34);
  chassisGroup.add(frontWingGroup);

  const fwMain = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.032, 0.40), carbonMat);
  tagShadow(fwMain, true);
  frontWingGroup.add(fwMain);

  const breakableWingParts: THREE.Object3D[] = [];
  for (const side of [-1, 1] as const) {
    const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.024, 0.22), primaryPaintMat);
    fwFlap.position.set(side * 0.49, 0.048, -0.07);
    fwFlap.rotation.set(0.22, side * -0.09, side * 0.03);
    tagShadow(fwFlap, false);
    frontWingGroup.add(fwFlap);

    const fwUpper = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.12), accentMat);
    fwUpper.position.set(side * 0.49, 0.076, -0.15);
    fwUpper.rotation.set(0.28, side * -0.09, side * 0.03);
    frontWingGroup.add(fwUpper);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.25, 0.56), primaryPaintMat);
    endplate.position.set(side * 0.99, 0.095, -0.03);
    endplate.rotation.z = side * -0.08;
    tagShadow(endplate, false);
    frontWingGroup.add(endplate);

    const diveplane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.28), accentMat);
    diveplane.position.set(side * 1.02, 0.11, -0.02);
    frontWingGroup.add(diveplane);

    if (side === 1) {
      breakableWingParts.push(fwUpper, endplate, diveplane);
    }
  }

  // 5. Swan-Neck Rear Wing + Animated DRS Flap + FIA Rain Light
  const rearWingGroup = new THREE.Group();
  rearWingGroup.position.set(0, 0.80, -2.08);
  chassisGroup.add(rearWingGroup);

  const rwMain = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.042, 0.34), carbonMat);
  rwMain.rotation.x = 0.15;
  tagShadow(rwMain, true);
  rearWingGroup.add(rwMain);

  const drsFlap = new THREE.Group();
  drsFlap.position.set(0, 0.14, -0.10);
  rearWingGroup.add(drsFlap);

  const drsBlade = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.036, 0.24), primaryPaintMat);
  drsBlade.position.set(0, 0, 0.08);
  drsBlade.rotation.x = 0.36;
  tagShadow(drsBlade, false);
  drsFlap.add(drsBlade);

  const drsAccent = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.022, 0.08), accentMat);
  drsAccent.position.set(0, 0.05, 0.02);
  drsFlap.add(drsAccent);

  for (const side of [-1, 1] as const) {
    const rwEnd = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.50), carbonMat);
    rwEnd.position.set(side * 0.59, -0.05, 0);
    tagShadow(rwEnd, false);
    rearWingGroup.add(rwEnd);

    const endAccent = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.08, 0.42), accentMat);
    endAccent.position.set(side * 0.59, 0.12, 0);
    rearWingGroup.add(endAccent);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.46, 0.14), titaniumMat);
    pillar.position.set(side * 0.12, -0.24, 0.05);
    rearWingGroup.add(pillar);
  }

  // Rear Wing Center DRS Actuator Pod + Titanium Exhaust Tailpipe + Crash Attenuator + FIA LED Rain Light
  const drsPod = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.24), carbonMat);
  drsPod.position.set(0, 0.10, -0.02);
  rearWingGroup.add(drsPod);

  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.28, 12), titaniumMat);
  exhaustPipe.rotation.x = Math.PI / 2;
  exhaustPipe.position.set(0, 0.37, -2.14);
  chassisGroup.add(exhaustPipe);

  const exhaustGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xf97316,
    emissiveIntensity: 0.12,
    roughness: 0.3,
    metalness: 0.4,
  });
  const exhaustCore = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 12), exhaustGlowMat);
  exhaustCore.rotation.x = Math.PI / 2;
  exhaustCore.position.set(0, 0.37, -2.27);
  chassisGroup.add(exhaustCore);

  const diffuserCore = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 0.42), carbonMat);
  diffuserCore.position.set(0, 0.21, -2.14);
  chassisGroup.add(diffuserCore);

  const rearLight = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.04), rearLightMat);
  rearLight.position.set(0, 0.23, -2.36);
  chassisGroup.add(rearLight);

  // 6. Titanium/Carbon Halo Hoop + Central Aerodynamic Fairing + FIA Status LED
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.275, 0.57, -0.12),
    new THREE.Vector3(-0.255, 0.725, 0.18),
    new THREE.Vector3(0, 0.755, 0.58),
    new THREE.Vector3(0.255, 0.725, 0.18),
    new THREE.Vector3(0.275, 0.57, -0.12),
  ]);
  const haloMesh = new THREE.Mesh(new THREE.TubeGeometry(haloCurve, 28, 0.028, 12, false), carbonMat);
  tagShadow(haloMesh);
  chassisGroup.add(haloMesh);

  const haloStem = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.028, 0.26, 10), carbonMat);
  haloStem.position.set(0, 0.635, 0.61);
  haloStem.rotation.x = -0.54;
  chassisGroup.add(haloStem);

  const haloStatusLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.012, 0.018),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  haloStatusLed.position.set(0, 0.742, 0.556);
  chassisGroup.add(haloStatusLed);

  // 7. Detailed Cockpit Interior Well, Alcantara Headrest & Side Bolsters, 6-Point Harness & Driver
  const alcantaraMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.92,
    metalness: 0.04,
  });
  const harnessMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.65,
    metalness: 0.08,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1e222b,
    roughness: 0.78,
    metalness: 0.06,
  });

  // Recessed dark carbon cockpit inner bay + padded cockpit rim
  const cockpitWell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.62), alcantaraMat);
  cockpitWell.position.set(0, 0.44, 0.25);
  chassisGroup.add(cockpitWell);

  for (const side of [-1, 1] as const) {
    // Sculpted side cockpit bolster & padded shoulder wing
    const sideBolster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.56), alcantaraMat);
    sideBolster.position.set(side * 0.225, 0.525, 0.18);
    sideBolster.rotation.z = side * 0.16;
    chassisGroup.add(sideBolster);

    // Padded helmet ear-cheek headrest cushion
    const headPad = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.24), alcantaraMat);
    headPad.position.set(side * 0.185, 0.59, -0.02);
    chassisGroup.add(headPad);

    // 6-point racing harness shoulder straps + torso belt
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.28), harnessMat);
    strap.position.set(side * 0.095, 0.495, 0.12);
    strap.rotation.x = 0.42;
    chassisGroup.add(strap);
  }

  const headPadRear = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.075), alcantaraMat);
  headPadRear.position.set(0, 0.60, -0.105);
  chassisGroup.add(headPadRear);

  const harnessBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 12), titaniumMat);
  harnessBuckle.rotation.x = Math.PI / 2 - 0.3;
  harnessBuckle.position.set(0, 0.455, 0.21);
  chassisGroup.add(harnessBuckle);

  const driverShoulders = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.22), suitMat);
  driverShoulders.position.set(0, 0.44, 0.06);
  chassisGroup.add(driverShoulders);

  const hansCollar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.026, 8, 16, Math.PI * 1.2), carbonMat);
  hansCollar.rotation.x = Math.PI / 2;
  hansCollar.rotation.z = -Math.PI * 0.1;
  hansCollar.position.set(0, 0.505, 0.05);
  chassisGroup.add(hansCollar);

  const helmetMesh = new THREE.Mesh(new THREE.SphereGeometry(0.146, 22, 16), helmetMat);
  helmetMesh.scale.set(0.94, 1.0, 1.13);
  helmetMesh.position.set(0, 0.60, 0.08);
  tagShadow(helmetMesh);
  chassisGroup.add(helmetMesh);

  const helmetStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.144, 0.016, 8, 22),
    helmetStripeMat
  );
  helmetStripe.rotation.y = Math.PI / 2;
  helmetStripe.scale.set(1.12, 1.0, 0.94);
  helmetStripe.position.set(0, 0.605, 0.08);
  chassisGroup.add(helmetStripe);

  const visorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.149, 0.149, 0.072, 18, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
    visorMat
  );
  visorMesh.position.set(0, 0.605, 0.106);
  chassisGroup.add(visorMesh);

  // Carbon Steering Column Shaft
  const steerColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.32, 10), carbonMat);
  steerColumn.rotation.x = Math.PI / 2 - 0.28;
  steerColumn.position.set(0, 0.54, 0.53);
  chassisGroup.add(steerColumn);

  // Authentic Sculpted Butterfly F1 Carbon Steering Wheel + OLED Telemetry + Rotary Dials + Gloved Hands
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.585, 0.39);
  steeringWheel.rotation.x = -0.28;
  chassisGroup.add(steeringWheel);

  if (!sharedSwPlateGeo) {
    const swShape = new THREE.Shape();
    swShape.moveTo(-0.135, 0.068);
    swShape.lineTo(-0.072, 0.082);
    swShape.lineTo(0.072, 0.082);
    swShape.lineTo(0.135, 0.068);
    swShape.quadraticCurveTo(0.148, 0.01, 0.136, -0.064);
    swShape.lineTo(0.088, -0.074);
    swShape.lineTo(0.058, -0.056);
    swShape.lineTo(-0.058, -0.056);
    swShape.lineTo(-0.088, -0.074);
    swShape.lineTo(-0.136, -0.064);
    swShape.quadraticCurveTo(-0.148, 0.01, -0.135, 0.068);
    swShape.closePath();

    sharedSwPlateGeo = new THREE.ExtrudeGeometry(swShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    sharedSwPlateGeo.translate(0, 0, -0.01);
  }
  const wheelPlate = new THREE.Mesh(sharedSwPlateGeo, carbonMat);
  steeringWheel.add(wheelPlate);

  // Recessed OLED Telemetry Screen + Top Anti-Glare Eyebrow (only live-rendered for player car)
  const wheelScreenMat = wheelTelemetry
    ? new THREE.MeshBasicMaterial({ map: wheelTelemetry.texture })
    : new THREE.MeshBasicMaterial({ color: 0x050811 });
  const wheelScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.142, 0.071), wheelScreenMat);
  wheelScreen.position.set(0, 0.036, -0.015);
  wheelScreen.rotation.y = Math.PI;
  steeringWheel.add(wheelScreen);

  const screenHood = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.008, 0.022), carbonMat);
  screenHood.position.set(0, 0.074, -0.02);
  steeringWheel.add(screenHood);

  // Colored Anodized Rotary Encoder Dials (Strat, Diff, Brake Balance, ERS Mix)
  const dialColors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e, 0xf97316, 0xe2e8f0];
  const dialPositions: Array<[number, number]> = [
    [-0.044, -0.018],
    [0, -0.018],
    [0.044, -0.018],
    [-0.086, 0.012],
    [0.086, 0.012],
    [0, -0.042],
  ];
  dialPositions.forEach(([dx, dy], idx) => {
    const dialMat = new THREE.MeshStandardMaterial({
      color: dialColors[idx % dialColors.length],
      metalness: 0.45,
      roughness: 0.25,
    });
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10), dialMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(dx, dy, -0.017);
    steeringWheel.add(dial);
  });

  // Backlit Tactile Steering Wheel Buttons + Ergonomic Suede Grips + Shift Paddles + Gloved Driver Hands
  for (const side of [-1, 1] as const) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.082, 4, 8), alcantaraMat);
    grip.position.set(side * 0.126, -0.002, -0.004);
    grip.rotation.z = side * 0.08;
    steeringWheel.add(grip);

    // Carbon gear-shift paddle behind grip
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.028, 0.006), carbonMat);
    paddle.position.set(side * 0.088, 0.012, 0.024);
    paddle.rotation.y = side * -0.18;
    steeringWheel.add(paddle);

    // Illuminated push button
    const btnMat = new THREE.MeshBasicMaterial({ color: side > 0 ? 0x22c55e : 0xf59e0b });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.01, 8), btnMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(side * 0.092, 0.046, -0.015);
    steeringWheel.add(btn);

    // Driver Gloved Hand gripping the steering handle + Suit Forearm
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.126, -0.004, -0.018);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.072, 0.044), gloveMat);
    handGroup.add(palm);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.026, 3, 6), gloveMat);
    thumb.position.set(side * -0.022, 0.022, -0.012);
    thumb.rotation.z = side * 0.6;
    handGroup.add(thumb);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.035, 8), accentMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.005, -0.035, -0.03);
    handGroup.add(cuff);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 8), suitMat);
    forearm.rotation.x = Math.PI / 2 + 0.25;
    forearm.rotation.z = side * -0.2;
    forearm.position.set(side * 0.022, -0.075, -0.14);
    handGroup.add(forearm);
    steeringWheel.add(handGroup);
  }

  // 8. 18-Inch Curved-Shoulder Wheels, Wheel Covers, Glowing Carbon Brakes & Wishbone Suspension
  const wheelMeshes: THREE.Group[] = [];
  const tyreStripeMats: THREE.MeshStandardMaterial[] = [];
  const brakeDiscMats: THREE.MeshStandardMaterial[] = [];

  const createWheelAssembly = (isRear: boolean) => {
    const wheelGroup = new THREE.Group();
    const width = isRear ? 0.39 : 0.31;

    const tyre = new THREE.Mesh(getLatheTyreGeometry(isRear), rubberMat);
    tagShadow(tyre, true);
    wheelGroup.add(tyre);

    const stripeMat = new THREE.MeshStandardMaterial({
      color: TYRE_COMPOUND_HEX[params.tyreCompound],
      roughness: 0.42,
      metalness: 0.12,
    });
    tyreStripeMats.push(stripeMat);

    const stripeGeo = new THREE.RingGeometry(0.222, 0.258, 28);
    const stripeOuter = new THREE.Mesh(stripeGeo, stripeMat);
    stripeOuter.rotation.y = Math.PI / 2;
    stripeOuter.position.x = width * 0.48 + 0.004;
    wheelGroup.add(stripeOuter);

    const stripeInner = new THREE.Mesh(stripeGeo, stripeMat);
    stripeInner.rotation.y = -Math.PI / 2;
    stripeInner.position.x = -width * 0.48 - 0.004;
    wheelGroup.add(stripeInner);

    // Aero wheel cover drum + machined metallic rim lip ring
    const rimGeo = new THREE.CylinderGeometry(0.214, 0.214, width * 0.96, 20);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, wheelCoverMat);
    wheelGroup.add(rim);

    if (!sharedRimLipGeo) {
      sharedRimLipGeo = new THREE.TorusGeometry(0.214, 0.009, 6, 24);
      sharedRimLipGeo.rotateY(Math.PI / 2);
    }
    const rimLipOuter = new THREE.Mesh(sharedRimLipGeo, titaniumMat);
    rimLipOuter.position.x = width * 0.48 + 0.004;
    wheelGroup.add(rimLipOuter);

    // 5-Spoke Titanium Aero Fin Detail + Center-Lock Nut
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.025, 0.37), titaniumMat);
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelGroup.add(spoke);
    }
    const centerNut = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, width + 0.025, 12), accentMat);
    centerNut.rotation.z = Math.PI / 2;
    wheelGroup.add(centerNut);

    // Carbon-ceramic brake rotor (glows red-orange under heavy braking!) + anodized brake caliper
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      emissive: 0xff3b00,
      emissiveIntensity: 0.0,
      metalness: 0.65,
      roughness: 0.42,
    });
    brakeDiscMats.push(discMat);
    const discGeo = new THREE.CylinderGeometry(0.175, 0.175, width * 0.42, 16);
    discGeo.rotateZ(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    wheelGroup.add(disc);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.095, 0.068), accentMat);
    caliper.position.set(0, 0.125, -0.105);
    caliper.rotation.x = 0.55;
    wheelGroup.add(caliper);

    return wheelGroup;
  };

  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(0.88, 0.345, 1.56);
  const flWheel = createWheelAssembly(false);
  frontLeftSteer.add(flWheel);
  wheelMeshes.push(flWheel);
  root.add(frontLeftSteer);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(-0.88, 0.345, 1.56);
  const frWheel = createWheelAssembly(false);
  frWheel.rotation.y = Math.PI;
  frontRightSteer.add(frWheel);
  wheelMeshes.push(frWheel);
  root.add(frontRightSteer);

  const rlWheel = createWheelAssembly(true);
  rlWheel.position.set(0.90, 0.345, -1.62);
  wheelMeshes.push(rlWheel);
  root.add(rlWheel);

  const rrWheel = createWheelAssembly(true);
  rrWheel.position.set(-0.90, 0.345, -1.62);
  rrWheel.rotation.y = Math.PI;
  wheelMeshes.push(rrWheel);
  root.add(rrWheel);

  // Carbon Suspension Wishbones + Pushrods + Brake Duct Scoops
  for (const side of [-1, 1] as const) {
    for (const zPos of [1.56, -1.62]) {
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.024, 0.055), carbonMat);
      upperArm.position.set(side * 0.52, 0.37, zPos + (zPos > 0 ? -0.04 : 0.04));
      upperArm.rotation.y = side * (zPos > 0 ? 0.18 : -0.18);
      chassisGroup.add(upperArm);

      const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.022, 0.05), carbonMat);
      lowerArm.position.set(side * 0.52, 0.24, zPos);
      chassisGroup.add(lowerArm);

      const pushrod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.018, 0.025), carbonMat);
      pushrod.position.set(side * 0.50, 0.31, zPos + 0.05);
      pushrod.rotation.z = side * -0.22;
      chassisGroup.add(pushrod);
    }
  }

  const hitFlashMaterials = [primaryPaintMat, secondaryMat, accentMat];

  const updateAppearance: FormulaCarRig['updateAppearance'] = (next) => {
    primaryPaintMat.color.set(next.primaryColor);
    secondaryMat.color.set(next.secondaryColor);
    accentMat.color.set(next.accentColor);
    helmetMat.color.set(next.helmetColor);
    helmetStripeMat.color.set(next.helmetAccent ?? next.accentColor);
    visorMat.color.set(next.visorColor ?? '#0ea5e9');
    suitMat.color.set(next.suitPrimary ?? next.secondaryColor);

    if (next.number !== undefined) {
      const nextNumTex = createCarNumberTexture(next.number, next.accentColor);
      numberDecalMat.map = nextNumTex;
      numberDecalMat.needsUpdate = true;
      numberTex.dispose();
      numberTex = nextNumTex;
    }

    const hex = TYRE_COMPOUND_HEX[next.tyreCompound];
    for (const mat of tyreStripeMats) {
      mat.color.setHex(hex);
    }
  };

  let brakeHeat = 0;
  let exhaustHeat = 0;
  const setTelemetryVisuals: FormulaCarRig['setTelemetryVisuals'] = (t) => {
    // Smooth thermal glow on carbon brake rotors during heavy braking or cooling in Parc Ferme
    const targetHeat =
      t.forcedBrakeGlow !== undefined
        ? Math.max(0, Math.min(1.3, t.forcedBrakeGlow))
        : t.brake > 0.15 && t.speedKmh > 35
          ? t.brake
          : 0;
    brakeHeat += (targetHeat - brakeHeat) * 0.18;
    const emissiveInt = brakeHeat * 2.4;
    for (const bMat of brakeDiscMats) {
      bMat.emissiveIntensity = emissiveInt;
    }

    const rpmNorm = Math.max(0, (t.rpm - 7200) / 6000);
    const targetExhaust = (t.throttle ?? 0) * rpmNorm + (t.ersActive ? 0.65 : 0);
    exhaustHeat += (targetExhaust - exhaustHeat) * 0.25;
    if (t.ersActive) {
      exhaustGlowMat.emissive.setHex(0x38bdf8);
      exhaustGlowMat.emissiveIntensity = 1.6 + exhaustHeat * 1.4;
    } else {
      exhaustGlowMat.emissive.setHex(0xf97316);
      exhaustGlowMat.emissiveIntensity = 0.08 + exhaustHeat * 1.55;
    }

    if (wheelTelemetry) {
      wheelTelemetry.update(
        t.gear,
        t.speedKmh,
        t.rpm,
        t.drsActive,
        t.ersPct ?? 100,
        t.tyreTempC ?? 82
      );
    }
  };

  const setTyreCompound: FormulaCarRig['setTyreCompound'] = (compound) => {
    const hex = TYRE_COMPOUND_HEX[compound];
    for (const mat of tyreStripeMats) {
      mat.color.setHex(hex);
    }
  };

  const setWheelChangeOffset: FormulaCarRig['setWheelChangeOffset'] = (outMeters, dropY = 0) => {
    frontLeftSteer.position.set(0.88 + outMeters, 0.345 + dropY, 1.56);
    frontRightSteer.position.set(-0.88 - outMeters, 0.345 + dropY, 1.56);
    rlWheel.position.set(0.90 + outMeters, 0.345 + dropY, -1.62);
    rrWheel.position.set(-0.90 - outMeters, 0.345 + dropY, -1.62);
  };

  const setCockpitView: FormulaCarRig['setCockpitView'] = (active) => {
    helmetMesh.visible = !active;
    helmetStripe.visible = !active;
    visorMesh.visible = !active;
    hansCollar.visible = !active;
  };

  const setDamageVisuals: FormulaCarRig['setDamageVisuals'] = (damagePct, frontWingDamaged) => {
    if (damagePct < 15 && !frontWingDamaged) {
      frontWingGroup.position.set(0, 0.13, 2.34);
      frontWingGroup.rotation.set(0, 0, 0);
      frontWingGroup.visible = true;
      for (const part of breakableWingParts) {
        part.visible = true;
      }
      return;
    }

    const sev = Math.min(1, damagePct / 100);
    if (damagePct >= 88) {
      frontWingGroup.visible = false;
    } else {
      frontWingGroup.visible = true;
      frontWingGroup.position.set(0, 0.13 - sev * 0.045, 2.34 - sev * 0.06);
      frontWingGroup.rotation.set(sev * 0.18, sev * -0.09, sev * 0.14);
      const keepRightEndplate = damagePct < 50;
      for (const part of breakableWingParts) {
        part.visible = keepRightEndplate;
      }
    }
  };

  const dispose = () => {
    wheelTelemetry?.dispose();
    numberTex.dispose();
  };

  return {
    root,
    chassisGroup,
    frontLeftSteer,
    frontRightSteer,
    wheelMeshes,
    steeringWheel,
    drsFlap,
    rearLightMat,
    primaryPaintMat,
    secondaryMat,
    accentMat,
    helmetMat,
    helmetStripeMat,
    visorMat,
    suitMat,
    brakeDiscMats,
    tyreStripeMats,
    hitFlashMaterials,
    updateAppearance,
    setTelemetryVisuals,
    setTyreCompound,
    setWheelChangeOffset,
    setCockpitView,
    setDamageVisuals,
    dispose,
  };
}
