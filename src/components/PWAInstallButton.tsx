import React, { useState } from 'react';
import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ApexBrandLogo } from './ApexBrandLogo';

interface PWAInstallButtonProps {
  variant?: 'title' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'title' }) => {
  const { isInstallable, isInstalled, isIOS, isEmbedded, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={handleClick}
        className={
          variant === 'settings'
            ? 'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-md bg-[#151A26] border border-white/15 hover:border-white/40 text-sm text-slate-100 transition-colors cursor-pointer'
            : 'flex items-center justify-between px-5 py-2.5 bg-[#141821]/95 hover:bg-[#1C2230] border border-white/15 text-slate-100 font-medium text-sm rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap'
        }
      >
        <span className="flex items-center gap-2.5">
          {isIOS ? (
            <Smartphone className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          ) : (
            <Download className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          )}
          <span>Add App Shortcut</span>
        </span>
        <span className="text-xs text-emerald-400 font-semibold">
          {isInstallable ? '1-Click Install' : 'Device Shortcut'}
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md bg-[#11151E] border border-white/15 rounded-lg p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <ApexBrandLogo variant="badge" className="w-12 h-12 shrink-0" />
                <div>
                  <div className="text-[11px] font-display font-bold uppercase tracking-widest text-emerald-400">
                    100% Offline App Shortcut
                  </div>
                  <h3
                    id="pwa-guide-title"
                    className="font-display font-bold text-xl text-white uppercase tracking-wide mt-0.5"
                  >
                    Add Apex GP to Your Device
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close Shortcut Guide"
                className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <p>Save Apex Formula GP directly to your iPhone or iPad Home Screen for full-screen offline play:</p>
                <ol className="space-y-2 text-xs bg-[#0B0E15] border border-white/10 rounded-md p-3.5">
                  <li className="flex items-center gap-2">
                    <Share className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>1. Tap the <strong>Share</strong> icon in your Safari toolbar.</span>
                  </li>
                  <li>2. Scroll down and select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <p className="text-xs leading-relaxed">
                  Install Apex Formula GP as a standalone offline app shortcut on Windows, Mac, Chromebook, or Android:
                </p>
                <ul className="space-y-2 text-xs bg-[#0B0E15] border border-white/10 rounded-md p-3.5">
                  <li>
                    <strong className="text-white">Chrome / Edge (Desktop):</strong> Click the <strong>Install</strong> icon in the address bar or open browser menu <strong>⋮ → Cast, save, and share → Install Apex Formula GP</strong>.
                  </li>
                  <li>
                    <strong className="text-white">Android Chrome:</strong> Tap <strong>⋮ Menu → Add to Home screen → Install</strong>.
                  </li>
                </ul>
                {isEmbedded && (
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-xs uppercase tracking-wider rounded-md transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Standalone Tab to Install
                  </a>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full py-2.5 bg-[#1B2232] hover:bg-[#252E42] border border-white/15 text-white font-display font-bold text-xs uppercase tracking-wider rounded-md cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
