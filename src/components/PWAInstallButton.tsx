import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  ImageDown,
  Palette,
  Share,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { ShortcutIconStyle, ShortcutPreferences } from '../game/types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  applyDynamicShortcutToDocument,
  loadShortcutPrefs,
  renderShortcutIconDataUrl,
  saveShortcutPrefs,
  SHORTCUT_COLOR_THEMES,
  SHORTCUT_DISPLAY_MODES,
  SHORTCUT_ICON_STYLES,
  SHORTCUT_NAME_PRESETS,
  SHORTCUT_SHAPES,
} from '../utils/shortcutCustomizer';

interface PWAInstallButtonProps {
  variant?: 'title' | 'settings';
  openExternalTrigger?: number;
}

const ShortcutStyleGlyph: React.FC<{ style: ShortcutIconStyle; accent: string }> = ({
  style,
  accent,
}) => {
  if (style === 'checkered') {
    return (
      <svg viewBox="0 0 64 64" className="w-9 h-9" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#0B0F18" stroke={accent} strokeWidth="2.5" />
        <rect x="14" y="16" width="12" height="10" fill="#F8FAFC" />
        <rect x="26" y="16" width="12" height="10" fill="#1E293B" />
        <rect x="38" y="16" width="12" height="10" fill="#F8FAFC" />
        <rect x="14" y="26" width="12" height="10" fill="#1E293B" />
        <rect x="26" y="26" width="12" height="10" fill="#F8FAFC" />
        <rect x="38" y="26" width="12" height="10" fill="#1E293B" />
        <rect x="14" y="42" width="36" height="4" rx="2" fill={accent} />
      </svg>
    );
  }
  if (style === 'helmet') {
    return (
      <svg viewBox="0 0 64 64" className="w-9 h-9" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#0B0F18" stroke={accent} strokeWidth="2.5" />
        <path
          d="M15 38 C14 21 25 14 37 15 C48 16 52 25 50 37 L50 44 C50 47 46 49 40 49 L20 49 C16 49 15 44 15 38 Z"
          fill={accent}
        />
        <path d="M18 28 Q34 24 49 27 L49 34 Q34 37 18 33 Z" fill="#090D16" />
        <path d="M22 19 Q33 16 44 20" stroke="#FACC15" strokeWidth="2.5" fill="none" />
      </svg>
    );
  }
  if (style === 'tachometer') {
    return (
      <svg viewBox="0 0 64 64" className="w-9 h-9" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#0B0F18" stroke={accent} strokeWidth="2.5" />
        <path
          d="M16 44 A19 19 0 1 1 48 44"
          fill="none"
          stroke="#1E293B"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M36 16 A19 19 0 0 1 48 44"
          fill="none"
          stroke={accent}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <line x1="32" y1="36" x2="45" y2="23" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="36" r="3.5" fill={accent} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-9 h-9" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0B0F18" stroke={accent} strokeWidth="2.5" />
      <path d="M12 28 L25 17 L52 17 L46 23 L27 23 L20 28 Z" fill={accent} />
      <path d="M14 41 L29 30 L42 30 L34 41 L27 41 L31 35 L22 41 Z" fill="#F8FAFC" />
      <rect x="14" y="45" width="24" height="3" rx="1.5" fill="#FACC15" />
      <rect x="40" y="45" width="10" height="3" rx="1.5" fill={accent} />
    </svg>
  );
};

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'title',
  openExternalTrigger = 0,
}) => {
  const { isInstallable, isInstalled, isIOS, isEmbedded, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [prefs, setPrefs] = useState<ShortcutPreferences>(() => loadShortcutPrefs());
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (openExternalTrigger > 0) {
      setShowGuideModal(true);
    }
  }, [openExternalTrigger]);

  const updatePrefs = (patch: Partial<ShortcutPreferences>) => {
    setPrefs((prev) => {
      const next = saveShortcutPrefs({ ...prev, ...patch });
      applyDynamicShortcutToDocument(next);
      return next;
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  const previewDataUrl = useMemo(() => {
    if (!showGuideModal) return null;
    return renderShortcutIconDataUrl(prefs, 256);
  }, [prefs, showGuideModal]);

  const handleInstallNow = async () => {
    applyDynamicShortcutToDocument(saveShortcutPrefs(prefs));
    if (isInstallable) {
      await install();
    }
  };

  const handleDownloadPng = () => {
    const pngUrl = renderShortcutIconDataUrl(prefs, 512);
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${prefs.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'apexracer00'}-icon.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const shapeClass =
    prefs.iconShape === 'circle'
      ? 'rounded-full'
      : prefs.iconShape === 'squircle'
        ? 'rounded-[24px]'
        : 'rounded-2xl';

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={() => setShowGuideModal(true)}
        className={
          variant === 'settings'
            ? 'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-md bg-[#151A26] border border-white/15 hover:border-white/40 text-sm text-slate-100 transition-colors cursor-pointer'
            : 'flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 sm:py-2.5 [@media(max-height:540px)]:py-1.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-medium text-xs sm:text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap'
        }
      >
        {isIOS ? (
          <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">
          {variant === 'settings'
            ? isInstalled
              ? 'Shortcut Style & Install'
              : 'Add App Shortcut'
            : isInstalled
              ? 'Shortcut Style'
              : 'App Shortcut'}
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4 overflow-y-auto touch-pan-y"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          data-testid="shortcut-customizer-modal"
        >
          <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
            {/* Header */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-display font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Device Shortcut Studio · 100% Offline Ready
                </div>
                <h3
                  id="pwa-guide-title"
                  className="font-display font-bold text-lg sm:text-xl text-white uppercase tracking-wide mt-0.5"
                >
                  Customize How Your App Shortcut Looks
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close Shortcut Studio"
                className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-5">
              {/* Live Home-Screen Tile Preview + Name */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[#0B0E15] border border-white/10 rounded-lg p-4">
                <div className="sm:col-span-4 flex flex-col items-center justify-center py-2 px-3 rounded-md bg-gradient-to-b from-[#171E2E] to-[#0D111A] border border-white/10">
                  <div className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">
                    Home Screen Preview
                  </div>
                  <div
                    className={`w-20 h-20 overflow-hidden shadow-xl border-2 transition-all ${shapeClass}`}
                    style={{ borderColor: prefs.accentColor }}
                  >
                    {previewDataUrl ? (
                      <img
                        src={previewDataUrl}
                        alt={`${prefs.shortName} shortcut icon preview`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#0B0F18]">
                        <ShortcutStyleGlyph style={prefs.iconStyle} accent={prefs.accentColor} />
                      </div>
                    )}
                  </div>
                  <div
                    data-testid="shortcut-preview-label"
                    className="mt-2 text-xs font-semibold text-white truncate max-w-[110px]"
                  >
                    {prefs.shortName}
                  </div>
                  <div className="text-[10px] text-slate-400 capitalize">{prefs.displayMode}</div>
                </div>

                <div className="sm:col-span-8 space-y-3">
                  <div>
                    <label
                      htmlFor="shortcut-name-input"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
                    >
                      Shortcut Label (Under Icon)
                    </label>
                    <input
                      id="shortcut-name-input"
                      data-testid="shortcut-name-input"
                      type="text"
                      maxLength={14}
                      value={prefs.shortName}
                      onChange={(e) => updatePrefs({ shortName: e.target.value })}
                      className="w-full px-3 py-2 rounded-md bg-[#141925] border border-white/15 text-sm text-white focus:outline-none focus:border-[#E10600]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SHORTCUT_NAME_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updatePrefs({ shortName: preset })}
                        className={`px-2.5 py-1 rounded-xs text-xs font-semibold border cursor-pointer ${
                          prefs.shortName === preset
                            ? 'bg-white/15 border-white text-white'
                            : 'bg-[#141925] border-white/10 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Icon Style Picker */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Icon Artwork Style
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {SHORTCUT_ICON_STYLES.map((st) => {
                    const active = prefs.iconStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        data-testid={`shortcut-style-${st.id}`}
                        onClick={() => updatePrefs({ iconStyle: st.id })}
                        className={`flex flex-col items-center text-center p-2.5 rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B2232] border-white/60 text-white'
                            : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <ShortcutStyleGlyph style={st.id} accent={prefs.accentColor} />
                        <span className="mt-1.5 text-xs font-display font-bold uppercase tracking-wide">
                          {st.label}
                        </span>
                        <span className="text-[10px] text-slate-400 leading-tight mt-0.5">
                          {st.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme Color + Shape */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    <Palette className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    Accent Theme Color
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SHORTCUT_COLOR_THEMES.map((col) => {
                      const active = prefs.accentColor === col.accent;
                      return (
                        <button
                          key={col.id}
                          type="button"
                          data-testid={`shortcut-color-${col.id}`}
                          onClick={() => updatePrefs({ accentColor: col.accent })}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-xs font-medium cursor-pointer ${
                            active
                              ? 'bg-[#1B2232] border-white/60 text-white'
                              : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: col.accent }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{col.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Icon Corner Shape
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {SHORTCUT_SHAPES.map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          data-testid={`shortcut-shape-${sh.id}`}
                          onClick={() => updatePrefs({ iconShape: sh.id })}
                          className={`px-2 py-2 rounded-md border text-xs font-semibold cursor-pointer ${
                            prefs.iconShape === sh.id
                              ? 'bg-[#1B2232] border-white/60 text-white'
                              : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Launch View Mode
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {SHORTCUT_DISPLAY_MODES.map((dm) => (
                        <button
                          key={dm.id}
                          type="button"
                          data-testid={`shortcut-display-${dm.id}`}
                          onClick={() => updatePrefs({ displayMode: dm.id })}
                          title={dm.desc}
                          className={`px-2 py-2 rounded-md border text-xs font-semibold cursor-pointer ${
                            prefs.displayMode === dm.id
                              ? 'bg-[#1B2232] border-white/60 text-white'
                              : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {dm.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Device Install Instructions */}
              {isIOS ? (
                <div className="text-xs bg-[#0B0E15] border border-white/10 rounded-md p-3.5 text-slate-300 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Share className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>iPhone / iPad Safari Shortcut:</span>
                  </div>
                  <p>
                    1. Customize your icon & name above. 2. Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              ) : (
                <div className="text-xs bg-[#0B0E15] border border-white/10 rounded-md p-3.5 text-slate-300 space-y-1.5">
                  <p>
                    <strong className="text-white">Android / Chrome / Edge:</strong> Your customized icon, label, and launch mode are applied live to the app manifest. Use <strong>Install Shortcut</strong> below or browser menu <strong>⋮ → Add to Home screen / Install App</strong>.
                  </p>
                  {isEmbedded && (
                    <a
                      href="/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-xs uppercase tracking-wider rounded-md transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      Open Standalone Tab to Install
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 bg-[#0B0E15] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="shortcut-download-png-btn"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <ImageDown className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  Download Icon PNG
                </button>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-semibold">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Applied
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {isInstallable && !isInstalled && (
                  <button
                    type="button"
                    data-testid="shortcut-install-confirm-btn"
                    onClick={handleInstallNow}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Install Shortcut
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-4 py-2 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider rounded-md cursor-pointer whitespace-nowrap"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
