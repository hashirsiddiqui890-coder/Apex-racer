import * as THREE from 'three';

/**
 * Equirectangular daytime Grand Prix sky + sun + distant ground bounce texture
 * for PMREM reflection mapping on car clearcoat, metallic rims, and visors.
 */
export function createSkyReflectionTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Sky-to-ground gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0.0, '#1D4E89'); // Deep high-altitude cobalt
  skyGrad.addColorStop(0.28, '#4F88C6'); // Mid sky blue
  skyGrad.addColorStop(0.47, '#A9CCE8'); // Bright atmospheric horizon haze
  skyGrad.addColorStop(0.50, '#E8DFCF'); // Sun-warmed horizon band
  skyGrad.addColorStop(0.53, '#3A4A35'); // Distant vegetated ridge bounce
  skyGrad.addColorStop(0.68, '#282C34'); // Dark tarmac ground bounce
  skyGrad.addColorStop(1.0, '#12151B'); // Deep underbody shadow
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit cirrus clouds in upper hemisphere
  for (let i = 0; i < 24; i++) {
    const cx = ((i * 79) % width);
    const cy = 36 + ((i * 23) % 66);
    const rx = 38 + (i % 5) * 18;
    const ry = 7 + (i % 3) * 4;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 250, 242, 0.34)');
    cg.addColorStop(1, 'rgba(255, 250, 242, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Intense late-afternoon Grand Prix sun corona (creates crisp specular highlights on F1 bodywork)
  const sunX = width * 0.68;
  const sunY = height * 0.33;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 72);
  sunGlow.addColorStop(0.0, 'rgba(255, 255, 248, 1.0)');
  sunGlow.addColorStop(0.12, 'rgba(255, 244, 210, 0.92)');
  sunGlow.addColorStop(0.35, 'rgba(255, 224, 165, 0.36)');
  sunGlow.addColorStop(1.0, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Rich dark weathered FIA tarmac
  ctx.fillStyle = '#24272E';
  ctx.fillRect(0, 0, size, size);

  // Subtle rubbered racing groove & marble wear gradient across track width
  const groove = ctx.createLinearGradient(0, 0, size, 0);
  groove.addColorStop(0.0, 'rgba(34,38,44,0)');
  groove.addColorStop(0.18, 'rgba(18,20,25,0.28)');
  groove.addColorStop(0.38, 'rgba(11,13,17,0.48)');
  groove.addColorStop(0.5, 'rgba(9,11,14,0.56)');
  groove.addColorStop(0.62, 'rgba(11,13,17,0.48)');
  groove.addColorStop(0.82, 'rgba(18,20,25,0.28)');
  groove.addColorStop(1.0, 'rgba(34,38,44,0)');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, size, size);

  // Subtle longitudinal paving machine seams
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(Math.floor(size * 0.33), 0, 2, size);
  ctx.fillRect(Math.floor(size * 0.67), 0, 2, size);

  // Fine mineral aggregate micro-grain (1px subtle variation)
  for (let i = 0; i < 24000; i++) {
    const x = (i * 73 + Math.floor(i / 31) * 17) % size;
    const y = (i * 137 + Math.floor(i / 512) * 29) % size;
    const v = 28 + ((i * 29) % 16);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 1, 1);
  }

  // Crisp FIA white track limit lines with weathered outer shoulder
  ctx.fillStyle = 'rgba(232,236,242,0.92)';
  ctx.fillRect(10, 0, 11, size);
  ctx.fillRect(size - 21, 0, 11, size);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  // Grayscale micro-relief bump + roughness variation (smoother shiny rubber in center groove)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  const rGrad = rctx.createLinearGradient(0, 0, 256, 0);
  rGrad.addColorStop(0.0, '#D4D4D4');
  rGrad.addColorStop(0.35, '#A4A4A4');
  rGrad.addColorStop(0.5, '#8A8A8A');
  rGrad.addColorStop(0.65, '#A4A4A4');
  rGrad.addColorStop(1.0, '#D4D4D4');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const g = 110 + ((i * 41) % 90);
    rctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
    rctx.fillRect(x, y, 1, 1);
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap: roughnessMap, roughnessMap };
}

export function createKerbTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#D91C1C';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 128, 128, 128);
  // Dark rubber tyre scuffing on kerb apex
  ctx.fillStyle = 'rgba(15,17,22,0.22)';
  ctx.fillRect(100, 0, 28, 256);
  // Subtle serrated kerb relief
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(0, y, 128, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCheckeredFinishTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#111318';
      ctx.fillRect(c * cw, r * ch, cw, ch);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCarbonTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14171E';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#232833' : '#101218';
      ctx.fillRect(x, y, 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2F4A2C';
  ctx.fillRect(0, 0, 512, 512);

  // Natural broad turf blotches so large terrain never shows harsh tiling
  for (let i = 0; i < 420; i++) {
    const x = (i * 89) % 512;
    const y = (i * 151) % 512;
    const r = 10 + (i % 18);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(54, 86, 47, 0.24)'
        : i % 3 === 1
          ? 'rgba(34, 58, 33, 0.24)'
          : 'rgba(72, 98, 55, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 14000; i++) {
    const x = (i * 67) % 512;
    const y = (i * 113) % 512;
    const tone = i % 3 === 0 ? '#365632' : i % 3 === 1 ? '#253C23' : '#405E39';
    ctx.fillStyle = tone;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(70, 70);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGravelTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5B5952';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const x = (i * 71) % 256;
    const y = (i * 139) % 256;
    const v = 70 + ((i * 31) % 45);
    ctx.fillStyle = `rgb(${v + 4},${v + 2},${v - 2})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBarrierBannerTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Dark motorsport Armco panel
  ctx.fillStyle = '#12161F';
  ctx.fillRect(0, 0, 512, 128);

  // Red FIA top safety trim + white bottom trim
  ctx.fillStyle = '#E10600';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 114, 512, 14);

  // Clean vertical separator
  ctx.fillStyle = '#E10600';
  ctx.fillRect(324, 34, 4, 60);

  // Clean sponsor typography (no overlap)
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'italic bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX FORMULA GP', 162, 66);

  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('HYBRID · 2026', 420, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBrakeBoardTexture(label: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCarNumberTexture(num: number, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Subtle dark badge backing for crisp readability on light or dark liveries
  ctx.fillStyle = 'rgba(10, 13, 20, 0.72)';
  ctx.beginPath();
  ctx.roundRect(12, 16, 104, 96, 14);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPodiumBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#E10600';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 112, 512, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX FORMULA GP · PODIUM', 256, 66, 468);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Live cockpit steering wheel LCD screen with shift LEDs, gear, speed, and DRS indicator.
 * Caches drawn values so CanvasTexture uploads only happen when numbers change.
 */
export class LiveSteeringWheelTelemetry {
  public readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastGear = -99;
  private lastSpeed = -1;
  private lastLedBucket = -1;
  private lastDrs = false;
  private lastErsBucket = -1;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.update(1, 0, 4200, false, 100, 82);
  }

  public update(
    gear: number,
    speedKmh: number,
    rpm: number,
    drsActive: boolean,
    ersPct = 100,
    tyreTempC = 82
  ) {
    const roundedSpeed = Math.round(speedKmh);
    const ledBucket = Math.min(15, Math.max(0, Math.round(((rpm - 4500) / 8700) * 15)));
    const ersBucket = Math.round(ersPct / 2);
    if (
      gear === this.lastGear &&
      Math.abs(roundedSpeed - this.lastSpeed) < 2 &&
      ledBucket === this.lastLedBucket &&
      drsActive === this.lastDrs &&
      ersBucket === this.lastErsBucket
    ) {
      return;
    }

    this.lastGear = gear;
    this.lastSpeed = roundedSpeed;
    this.lastLedBucket = ledBucket;
    this.lastDrs = drsActive;
    this.lastErsBucket = ersBucket;

    const ctx = this.ctx;
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, 512, 256);

    // Outer recessed carbon screen bezel
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 248);

    // 15 Shift Light LEDs across top brow
    for (let i = 0; i < 15; i++) {
      const lit = i < ledBucket;
      ctx.fillStyle = !lit
        ? '#1A2233'
        : i < 5
          ? '#22C55E'
          : i < 10
            ? '#EF4444'
            : '#38BDF8';
      ctx.beginPath();
      ctx.arc(36 + i * 31.4, 24, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side status LEDs (left/right vertical pods)
    ctx.fillStyle = drsActive ? '#22C55E' : '#1E293B';
    ctx.fillRect(14, 52, 10, 42);
    ctx.fillRect(488, 52, 10, 42);
    ctx.fillStyle = ledBucket >= 13 ? '#38BDF8' : '#1E293B';
    ctx.fillRect(14, 104, 10, 42);
    ctx.fillRect(488, 104, 10, 42);

    // Top-left & Top-right telemetry labels
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SPEED KPH', 38, 74);

    ctx.textAlign = 'right';
    ctx.fillText('TYRE TEMP', 474, 74);

    // Speed value
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(roundedSpeed), 38, 130);

    // Tyre temp value
    ctx.fillStyle = tyreTempC > 106 ? '#F87171' : tyreTempC < 68 ? '#60A5FA' : '#34D399';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(tyreTempC)}°`, 474, 126);

    // Center Gear Box + Giant Gear Number
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(190, 50, 132, 122);
    ctx.strokeStyle = ledBucket >= 13 ? '#38BDF8' : '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(190, 50, 132, 122);

    const gearText = gear === -1 ? 'R' : gear === 0 ? 'N' : String(gear);
    ctx.fillStyle = gear === -1 ? '#F59E0B' : '#FFFFFF';
    ctx.font = 'bold 104px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gearText, 256, 114);

    // DRS & RPM badges
    ctx.fillStyle = drsActive ? '#22C55E' : '#1E293B';
    ctx.fillRect(38, 152, 116, 36);
    ctx.fillStyle = drsActive ? '#052E16' : '#94A3B8';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(drsActive ? 'DRS OPEN' : 'DRS OFF', 96, 171);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(358, 152, 116, 36);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${Math.round(rpm)}`, 416, 171);

    // Bottom ERS Battery Bar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(38, 206, 436, 26);
    const ersFillW = Math.max(0, Math.min(1, ersPct / 100)) * 432;
    ctx.fillStyle = ersPct > 25 ? '#10B981' : '#EF4444';
    ctx.fillRect(40, 208, ersFillW, 22);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`ERS ${Math.round(ersPct)}%`, 50, 220);

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}
