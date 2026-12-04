import type {
  ShortcutDisplayMode,
  ShortcutIconShape,
  ShortcutIconStyle,
  ShortcutPreferences,
} from '../game/types';

export const SHORTCUT_STORAGE_KEY = 'apexracer00_shortcut_prefs_v1';

export const DEFAULT_SHORTCUT_PREFS: ShortcutPreferences = {
  shortName: 'ApexRacer00',
  iconStyle: 'shield',
  accentColor: '#E10600',
  iconShape: 'rounded',
  displayMode: 'standalone',
};

export const SHORTCUT_NAME_PRESETS = ['ApexRacer00', 'Apex GP', 'Formula GP', 'F1 Sim'] as const;

export const SHORTCUT_ICON_STYLES: Array<{
  id: ShortcutIconStyle;
  label: string;
  desc: string;
}> = [
  { id: 'shield', label: 'Apex Shield', desc: 'Carbon shield & aero wing' },
  { id: 'checkered', label: 'Checkered Flag', desc: 'Grand Prix finish emblem' },
  { id: 'helmet', label: 'Driver Helmet', desc: 'Visor & racing stripe crest' },
  { id: 'tachometer', label: 'Speed Dial', desc: 'Redline rev gauge needle' },
];

export const SHORTCUT_COLOR_THEMES: Array<{
  id: string;
  label: string;
  accent: string;
}> = [
  { id: 'crimson', label: 'GP Crimson', accent: '#E10600' },
  { id: 'gold', label: 'Pole Gold', accent: '#FACC15' },
  { id: 'cyan', label: 'ERS Cyan', accent: '#0EA5E9' },
  { id: 'emerald', label: 'Track Green', accent: '#10B981' },
  { id: 'violet', label: 'Night Neon', accent: '#8B5CF6' },
  { id: 'silver', label: 'Silver Arrow', accent: '#94A3B8' },
];

export const SHORTCUT_SHAPES: Array<{ id: ShortcutIconShape; label: string }> = [
  { id: 'rounded', label: 'Rounded App' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'circle', label: 'Circle' },
];

export const SHORTCUT_DISPLAY_MODES: Array<{
  id: ShortcutDisplayMode;
  label: string;
  desc: string;
}> = [
  { id: 'standalone', label: 'App Window', desc: 'Dedicated app frame without browser tabs' },
  { id: 'fullscreen', label: 'Fullscreen', desc: 'Edge-to-edge cockpit immersion' },
  { id: 'browser', label: 'Browser Tab', desc: 'Opens directly in your browser' },
];

export function sanitizeShortcutName(name: string): string {
  const cleaned = name.trim().slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'ApexRacer00';
}

export function loadShortcutPrefs(): ShortcutPreferences {
  if (typeof window === 'undefined') return DEFAULT_SHORTCUT_PREFS;
  try {
    const raw = window.localStorage.getItem(SHORTCUT_STORAGE_KEY);
    if (!raw) return DEFAULT_SHORTCUT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ShortcutPreferences>;
    return {
      shortName: sanitizeShortcutName(parsed.shortName ?? DEFAULT_SHORTCUT_PREFS.shortName),
      iconStyle: parsed.iconStyle ?? DEFAULT_SHORTCUT_PREFS.iconStyle,
      accentColor: parsed.accentColor ?? DEFAULT_SHORTCUT_PREFS.accentColor,
      iconShape: parsed.iconShape ?? DEFAULT_SHORTCUT_PREFS.iconShape,
      displayMode: parsed.displayMode ?? DEFAULT_SHORTCUT_PREFS.displayMode,
    };
  } catch {
    return DEFAULT_SHORTCUT_PREFS;
  }
}

export function saveShortcutPrefs(prefs: ShortcutPreferences): ShortcutPreferences {
  const normalized: ShortcutPreferences = {
    ...prefs,
    shortName: sanitizeShortcutName(prefs.shortName),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

export function buildDynamicWebManifest(
  prefs: ShortcutPreferences,
  icon192: string,
  icon512: string
) {
  const shortName = sanitizeShortcutName(prefs.shortName);
  return {
    id: '/',
    name: `${shortName} — Apex Formula GP`,
    short_name: shortName.slice(0, 12),
    description:
      'ApexRacer00 3D Formula Racing Simulator with Free Practice, Qualifying, 2026 teams, and offline play.',
    theme_color: prefs.accentColor,
    background_color: '#090B10',
    display: prefs.displayMode,
    orientation: 'landscape-primary',
    start_url: '/?source=shortcut',
    scope: '/',
    icons: [
      {
        src: icon192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: icon512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: icon512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

export function renderShortcutIconDataUrl(
  prefs: ShortcutPreferences,
  size = 512
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const s = size / 512;
  ctx.save();
  ctx.scale(s, s);

  // Full-bleed background for maskable safety
  const bgGrad = ctx.createLinearGradient(0, 0, 512, 512);
  bgGrad.addColorStop(0, '#161C2B');
  bgGrad.addColorStop(0.55, '#0B0F18');
  bgGrad.addColorStop(1, '#06080D');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Outer shape mask ring highlight
  ctx.strokeStyle = prefs.accentColor;
  ctx.lineWidth = 10;
  if (prefs.iconShape === 'circle') {
    ctx.beginPath();
    ctx.arc(256, 256, 232, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const r = prefs.iconShape === 'squircle' ? 132 : 96;
    ctx.beginPath();
    ctx.roundRect(22, 22, 468, 468, r);
    ctx.stroke();
  }

  // Subtle racing accent glow
  const glow = ctx.createRadialGradient(256, 210, 12, 256, 210, 210);
  glow.addColorStop(0, `${prefs.accentColor}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  if (prefs.iconStyle === 'shield') {
    ctx.fillStyle = prefs.accentColor;
    ctx.beginPath();
    ctx.moveTo(92, 224);
    ctx.lineTo(190, 136);
    ctx.lineTo(422, 136);
    ctx.lineTo(378, 184);
    ctx.lineTo(212, 184);
    ctx.lineTo(156, 224);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(106, 326);
    ctx.lineTo(232, 240);
    ctx.lineTo(342, 240);
    ctx.lineTo(276, 326);
    ctx.lineTo(214, 326);
    ctx.lineTo(248, 278);
    ctx.lineTo(166, 326);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.fillRect(106, 352, 200, 12);
    ctx.fillStyle = prefs.accentColor;
    ctx.fillRect(318, 352, 86, 12);
  } else if (prefs.iconStyle === 'checkered') {
    const startX = 128;
    const startY = 122;
    const cell = 42;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#F8FAFC' : '#1E293B';
        ctx.fillRect(startX + col * cell, startY + row * cell, cell, cell);
      }
    }
    ctx.strokeStyle = prefs.accentColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(startX - 4, startY - 4, 6 * cell + 8, 4 * cell + 8);
    ctx.fillStyle = prefs.accentColor;
    ctx.fillRect(124, 314, 264, 18);
  } else if (prefs.iconStyle === 'helmet') {
    ctx.fillStyle = prefs.accentColor;
    ctx.beginPath();
    ctx.moveTo(126, 286);
    ctx.bezierCurveTo(114, 166, 198, 114, 286, 120);
    ctx.bezierCurveTo(372, 126, 404, 192, 396, 274);
    ctx.lineTo(396, 318);
    ctx.bezierCurveTo(396, 342, 368, 356, 328, 356);
    ctx.lineTo(162, 356);
    ctx.bezierCurveTo(132, 356, 122, 326, 126, 286);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.moveTo(148, 232);
    ctx.quadraticCurveTo(272, 204, 386, 222);
    ctx.lineTo(386, 268);
    ctx.quadraticCurveTo(272, 286, 148, 260);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(176, 152);
    ctx.quadraticCurveTo(264, 130, 348, 160);
    ctx.stroke();
  } else {
    // Tachometer
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(256, 262, 132, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();

    ctx.strokeStyle = prefs.accentColor;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(256, 262, 132, Math.PI * 1.55, Math.PI * 2.2);
    ctx.stroke();

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 262);
    ctx.lineTo(348, 178);
    ctx.stroke();

    ctx.fillStyle = prefs.accentColor;
    ctx.beginPath();
    ctx.arc(256, 262, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp bottom label
  const label = sanitizeShortcutName(prefs.shortName).toUpperCase().slice(0, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 italic 42px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 434);

  ctx.restore();
  return canvas.toDataURL('image/png');
}

let activeManifestBlobUrl: string | null = null;

export function applyDynamicShortcutToDocument(prefs: ShortcutPreferences): void {
  if (typeof document === 'undefined') return;
  const icon192 = renderShortcutIconDataUrl(prefs, 192);
  const icon512 = renderShortcutIconDataUrl(prefs, 512);
  if (!icon192 || !icon512) return;

  const shortName = sanitizeShortcutName(prefs.shortName);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', prefs.accentColor);
  }

  const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (appleTitle) {
    appleTitle.setAttribute('content', shortName.slice(0, 12));
  }

  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIcon) {
    appleIcon.setAttribute('href', icon192);
  }

  const favIcon = document.querySelector('link[rel="icon"]');
  if (favIcon) {
    favIcon.setAttribute('href', icon192);
  }

  const manifestData = buildDynamicWebManifest(prefs, icon192, icon512);
  const blob = new Blob([JSON.stringify(manifestData)], {
    type: 'application/manifest+json',
  });
  const nextUrl = URL.createObjectURL(blob);
  let manifestLink = document.querySelector('link[rel="manifest"]');
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.setAttribute('rel', 'manifest');
    document.head.appendChild(manifestLink);
  }
  manifestLink.setAttribute('href', nextUrl);
  if (activeManifestBlobUrl) {
    URL.revokeObjectURL(activeManifestBlobUrl);
  }
  activeManifestBlobUrl = nextUrl;
}
