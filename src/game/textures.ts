import * as THREE from 'three';
import type { TrackBiome } from './types';

/**
 * Equirectangular Grand Prix sky + sun/floodlight + ground bounce texture
 * for PMREM reflection mapping on car clearcoat, metallic rims, and visors.
 */
export function createSkyReflectionTexture(biome: TrackBiome = 'parkland'): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const isNight = biome === 'desert_night' || biome === 'city_night';
  const isSunset = biome === 'sunset';
  const isAlpine = biome === 'alpine';

  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isNight) {
    skyGrad.addColorStop(0.0, '#070B18');
    skyGrad.addColorStop(0.32, '#0F1B36');
    skyGrad.addColorStop(0.48, biome === 'city_night' ? '#312E81' : '#3B2C22');
    skyGrad.addColorStop(0.51, biome === 'city_night' ? '#6366F1' : '#F59E0B');
    skyGrad.addColorStop(0.55, '#1E2433');
    skyGrad.addColorStop(0.75, '#141720');
    skyGrad.addColorStop(1.0, '#080A0F');
  } else if (isSunset) {
    skyGrad.addColorStop(0.0, '#1B2E59');
    skyGrad.addColorStop(0.28, '#5E548E');
    skyGrad.addColorStop(0.45, '#F59E7A');
    skyGrad.addColorStop(0.50, '#FDE68A');
    skyGrad.addColorStop(0.54, '#4B3E35');
    skyGrad.addColorStop(0.70, '#272932');
    skyGrad.addColorStop(1.0, '#11141B');
  } else if (isAlpine) {
    skyGrad.addColorStop(0.0, '#123C73');
    skyGrad.addColorStop(0.28, '#3B82C4');
    skyGrad.addColorStop(0.47, '#BAE6FD');
    skyGrad.addColorStop(0.50, '#F1F5F9');
    skyGrad.addColorStop(0.53, '#3E4D3C');
    skyGrad.addColorStop(0.70, '#262B33');
    skyGrad.addColorStop(1.0, '#11141B');
  } else {
    skyGrad.addColorStop(0.0, '#1D4E89');
    skyGrad.addColorStop(0.28, '#4F88C6');
    skyGrad.addColorStop(0.47, '#A9CCE8');
    skyGrad.addColorStop(0.50, '#E8DFCF');
    skyGrad.addColorStop(0.53, '#3A4A35');
    skyGrad.addColorStop(0.68, '#282C34');
    skyGrad.addColorStop(1.0, '#12151B');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  if (isNight) {
    // Crisp stadium floodlight banks + overhead paddock softboxes + neon horizon strips
    for (let i = 0; i < 10; i++) {
      const lx = (i + 0.5) * (width / 10);
      const ly = height * (0.24 + (i % 2) * 0.09);
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 50);
      lg.addColorStop(0.0, 'rgba(255, 252, 244, 1.0)');
      lg.addColorStop(0.18, biome === 'city_night' ? 'rgba(125, 211, 252, 0.82)' : 'rgba(253, 224, 150, 0.86)');
      lg.addColorStop(0.5, biome === 'city_night' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(245, 158, 11, 0.20)');
      lg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 50, 0, Math.PI * 2);
      ctx.fill();
    }
    // Overhead architectural light strips for sharp glossy clearcoat streaks along nosecones & sidepods
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.fillRect(0, height * 0.14, width, 4);
    ctx.fillStyle = biome === 'city_night' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(251, 191, 36, 0.42)';
    ctx.fillRect(0, height * 0.48, width, 3);
    if (biome === 'city_night') {
      const neonColors = ['#38BDF8', '#EC4899', '#A855F7', '#FACC15'];
      ctx.globalAlpha = 0.26;
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = neonColors[i % neonColors.length];
        ctx.fillRect((i * 23) % width, height * 0.45 + (i % 4) * 3, 5, 6);
      }
      ctx.globalAlpha = 1;
    }
  } else {
    // Soft sunlit cirrus clouds in upper hemisphere
    for (let i = 0; i < 28; i++) {
      const cx = (i * 79) % width;
      const cy = 30 + ((i * 23) % 72);
      const rx = 42 + (i % 5) * 18;
      const ry = 8 + (i % 3) * 4;
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      cg.addColorStop(0, isSunset ? 'rgba(255, 224, 188, 0.42)' : 'rgba(255, 252, 245, 0.38)');
      cg.addColorStop(1, 'rgba(255, 250, 242, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp horizon sky-ground specular rim band for clean F1 bodywork reflection crease
    ctx.fillStyle = isSunset ? 'rgba(253, 230, 138, 0.32)' : 'rgba(241, 245, 249, 0.28)';
    ctx.fillRect(0, height * 0.485, width, 4);

    const sunX = width * (isSunset ? 0.72 : 0.68);
    const sunY = height * (isSunset ? 0.43 : 0.31);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 86);
    sunGlow.addColorStop(0.0, 'rgba(255, 255, 250, 1.0)');
    sunGlow.addColorStop(0.14, isSunset ? 'rgba(255, 198, 125, 0.96)' : 'rgba(255, 246, 215, 0.94)');
    sunGlow.addColorStop(0.38, isSunset ? 'rgba(249, 115, 22, 0.44)' : 'rgba(255, 224, 165, 0.40)');
    sunGlow.addColorStop(1.0, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 86, 0, Math.PI * 2);
    ctx.fill();
  }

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
  ctx.fillStyle = '#23262D';
  ctx.fillRect(0, 0, size, size);

  // Subtle rubbered racing groove & marble wear gradient across track width
  const groove = ctx.createLinearGradient(0, 0, size, 0);
  groove.addColorStop(0.0, 'rgba(34,38,44,0)');
  groove.addColorStop(0.16, 'rgba(16,18,24,0.34)');
  groove.addColorStop(0.36, 'rgba(9,11,15,0.58)');
  groove.addColorStop(0.5, 'rgba(7,9,13,0.68)');
  groove.addColorStop(0.64, 'rgba(9,11,15,0.58)');
  groove.addColorStop(0.84, 'rgba(16,18,24,0.34)');
  groove.addColorStop(1.0, 'rgba(34,38,44,0)');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, size, size);

  // Twin darker tyre-track lanes inside the racing line
  ctx.fillStyle = 'rgba(6,8,12,0.32)';
  ctx.fillRect(Math.floor(size * 0.36), 0, 26, size);
  ctx.fillRect(Math.floor(size * 0.59), 0, 26, size);

  // Subtle longitudinal paving machine seams
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(Math.floor(size * 0.33), 0, 2, size);
  ctx.fillRect(Math.floor(size * 0.67), 0, 2, size);

  // Fine longitudinal tarmac brush lines for crisp high-speed motion texture
  for (let s = 0; s < 32; s++) {
    const sx = 24 + ((s * 37) % (size - 48));
    ctx.fillStyle = s % 2 === 0 ? 'rgba(10,12,16,0.16)' : 'rgba(54,60,72,0.09)';
    ctx.fillRect(sx, 0, 1, size);
  }

  // Fine mineral aggregate micro-grain (subtle natural bitumen variation without bright blotches)
  for (let i = 0; i < 32000; i++) {
    const x = (i * 73 + Math.floor(i / 31) * 17) % size;
    const y = (i * 137 + Math.floor(i / 512) * 29) % size;
    const v = i % 40 === 0 ? 40 + (i % 7) : 23 + ((i * 29) % 13);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 1, 1);
  }

  // Subtle painted FIA shoulder apron outside the white lines + crisp track limit lines
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.fillRect(0, 0, 10, size);
  ctx.fillRect(size - 10, 0, 10, size);
  ctx.fillStyle = 'rgba(241,245,249,0.96)';
  ctx.fillRect(10, 0, 12, size);
  ctx.fillRect(size - 22, 0, 12, size);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  // Grayscale micro-relief bump + roughness variation (smoother shiny rubber in center groove & specular puddles)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  const rGrad = rctx.createLinearGradient(0, 0, 256, 0);
  rGrad.addColorStop(0.0, '#DCDCDC');
  rGrad.addColorStop(0.32, '#9A9A9A');
  rGrad.addColorStop(0.5, '#727272');
  rGrad.addColorStop(0.68, '#9A9A9A');
  rGrad.addColorStop(1.0, '#DCDCDC');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const g = 96 + ((i * 41) % 110);
    rctx.fillStyle = `rgba(${g},${g},${g},0.36)`;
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
  ctx.fillStyle = '#11141B';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#2A3140' : '#181C26';
      ctx.fillRect(x, y, 6, 4);
      ctx.fillStyle = alt ? '#1B202A' : '#252C3A';
      ctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCarbonBumpTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#D8D8D8' : '#707070';
      ctx.fillRect(x, y, 6, 4);
      ctx.fillStyle = alt ? '#888888' : '#C8C8C8';
      ctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTerrainTexture(biome: TrackBiome, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const palette =
    biome === 'desert_night'
      ? { base: '#7E6548', p1: 'rgba(155,123,86,0.28)', p2: 'rgba(98,78,56,0.25)', p3: 'rgba(182,148,106,0.16)', grains: ['#6E573E', '#8F7354', '#9E8262'] }
      : biome === 'city_night'
        ? { base: '#252936', p1: 'rgba(48,54,70,0.28)', p2: 'rgba(26,30,42,0.26)', p3: 'rgba(65,74,94,0.16)', grains: ['#1F2330', '#2E3446', '#384056'] }
        : biome === 'coastal'
          ? { base: '#7B7455', p1: 'rgba(164,149,107,0.28)', p2: 'rgba(95,105,68,0.25)', p3: 'rgba(184,167,121,0.18)', grains: ['#887E5B', '#586A42', '#A6966C'] }
          : biome === 'sunset'
            ? { base: '#465434', p1: 'rgba(96,102,58,0.25)', p2: 'rgba(54,67,42,0.26)', p3: 'rgba(125,112,72,0.16)', grains: ['#4B5939', '#38462A', '#6A6E45'] }
            : biome === 'alpine'
              ? { base: '#345233', p1: 'rgba(66,102,60,0.26)', p2: 'rgba(42,68,46,0.26)', p3: 'rgba(110,120,115,0.18)', grains: ['#385A36', '#2B442A', '#566C52'] }
              : { base: '#2F4A2C', p1: 'rgba(54,86,47,0.24)', p2: 'rgba(34,58,33,0.24)', p3: 'rgba(72,98,55,0.16)', grains: ['#365632', '#253C23', '#405E39'] };

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = (i * 89) % 512;
    const y = (i * 151) % 512;
    const r = 10 + (i % 18);
    ctx.fillStyle = i % 3 === 0 ? palette.p1 : i % 3 === 1 ? palette.p2 : palette.p3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 14000; i++) {
    const x = (i * 67) % 512;
    const y = (i * 113) % 512;
    ctx.fillStyle = palette.grains[i % 3];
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

export function createGrassTexture(maxAnisotropy: number) {
  return createTerrainTexture('parkland', maxAnisotropy);
}

export function createDrsGantryTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0D121D';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#10B981';
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);

  ctx.fillStyle = '#052E16';
  ctx.fillRect(360, 26, 128, 76);
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 4;
  ctx.strokeRect(360, 26, 128, 76);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'italic bold 28px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX FORMULA GP', 28, 66);

  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DRS', 424, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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

export function createStartBridgeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0B101B';
  ctx.fillRect(0, 0, 1024, 192);

  // Diagonal motorsport speed slashes
  ctx.fillStyle = '#E10600';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(148, 0);
  ctx.lineTo(104, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(156, 0);
  ctx.lineTo(182, 0);
  ctx.lineTo(138, 192);
  ctx.lineTo(112, 192);
  ctx.closePath();
  ctx.fill();

  // Right checkered accent strip
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#1E293B';
      ctx.fillRect(896 + c * 32, r * 32, 32, 32);
    }
  }

  ctx.fillStyle = '#E10600';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 178, 1024, 14);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX FORMULA GP', 520, 82);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('2026 FIA WORLD CHAMPIONSHIP', 520, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPitFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E2533';
  ctx.fillRect(0, 0, 512, 256);

  // Ribbed architectural aluminum cladding panels
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? '#273042' : '#1B212E';
    ctx.fillRect(x, 0, 30, 256);
    ctx.fillStyle = '#0F141D';
    ctx.fillRect(x + 30, 0, 2, 256);
  }

  // Horizontal structural beam + red paddock stripe
  ctx.fillStyle = '#0B0E15';
  ctx.fillRect(0, 120, 512, 18);
  ctx.fillStyle = '#E10600';
  ctx.fillRect(0, 138, 512, 6);

  // Subtle glowing hospitality suite windows along upper tier
  for (let x = 16; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.fillRect(x, 26, 44, 72);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.16)';
    ctx.fillRect(x + 6, 36, 32, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyscraperTexture(isNight: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#0B101C' : '#2D3A4B';
  ctx.fillRect(0, 0, 256, 512);

  // Vertical glass curtain-wall mullions
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = isNight ? '#151E30' : '#3E4F65';
    ctx.fillRect(x, 0, 2, 512);
  }

  // Lit floor window grids (deterministic warm, cool-cyan, and unlit offices)
  const litPalette = isNight
    ? ['#FDE68A', '#7DD3FC', '#E0F2FE', '#FDBA74']
    : ['#93C5FD', '#BAE6FD', '#CBD5E1', '#64748B'];

  for (let row = 1; row < 31; row++) {
    const y = row * 16;
    ctx.fillStyle = isNight ? '#090D16' : '#1E293B';
    ctx.fillRect(0, y, 256, 3);
    for (let col = 0; col < 16; col++) {
      const h = (row * 37 + col * 17) % 13;
      if (isNight && h > 5) continue;
      ctx.fillStyle = litPalette[(row + col * 3) % litPalette.length];
      ctx.globalAlpha = isNight ? (h === 0 ? 0.92 : 0.62) : 0.48;
      ctx.fillRect(col * 16 + 3, y + 4, 11, 9);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createChevronSignTexture(pointRight: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 18;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  if (pointRight) {
    ctx.moveTo(34, 24);
    ctx.lineTo(88, 64);
    ctx.lineTo(34, 104);
  } else {
    ctx.moveTo(94, 24);
    ctx.lineTo(40, 64);
    ctx.lineTo(94, 104);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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
