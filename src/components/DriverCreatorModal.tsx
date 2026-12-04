import React, { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { DEFAULT_CUSTOM_DRIVER, ROSTER_2026 } from '../data/roster2026';
import type { CustomDriverProfile, HairStyle, RaceSettings } from '../game/types';

interface DriverCreatorModalProps {
  settings: RaceSettings;
  onUpdateSettings: (next: RaceSettings) => void;
  onClose: () => void;
}

const NATIONALITIES = [
  'GBR', 'MON', 'NED', 'ESP', 'AUS', 'FRA', 'ITA', 'GER',
  'BRA', 'USA', 'JPN', 'IND', 'CAN', 'MEX', 'FIN', 'NZL',
];

const SKIN_TONES = ['#F7D5BE', '#E0AC8B', '#C98A63', '#A66A43', '#7A4929', '#4F2E1A'];
const HAIR_COLORS = ['#18181B', '#3E2723', '#78350F', '#D97706', '#E5E7EB', '#DC2626'];
const HELMET_COLORS = ['#E10600', '#FF7A00', '#FACC15', '#10B981', '#0EA5E9', '#1D4ED8', '#A855F7', '#F8FAFC', '#111827'];
const VISOR_TINTS = [
  { label: 'Gold Iridium', hex: '#F59E0B' },
  { label: 'Ice Blue', hex: '#38BDF8' },
  { label: 'Crimson', hex: '#EF4444' },
  { label: 'Emerald', hex: '#10B981' },
  { label: 'Stealth Black', hex: '#0F172A' },
];
const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'fade', label: 'Fade' },
  { id: 'curly', label: 'Curly' },
  { id: 'long', label: 'Long' },
  { id: 'slick', label: 'Slick Back' },
];

export const DriverCreatorModal: React.FC<DriverCreatorModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [draft, setDraft] = useState<CustomDriverProfile>(() => ({
    ...DEFAULT_CUSTOM_DRIVER,
    ...settings.customDriver,
  }));
  const [selectedTeamId, setSelectedTeamId] = useState<string>(settings.teamId);

  const selectedTeam = ROSTER_2026.find((t) => t.id === selectedTeamId) ?? ROSTER_2026[0];
  const displayNumber = Math.max(1, Math.min(99, Math.round(Number(draft.number)) || 99));
  const displayCode = (draft.code.trim().toUpperCase() || 'PLY').slice(0, 3);

  const handleSaveAndActivate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: CustomDriverProfile = {
      ...draft,
      name: draft.name.trim() || 'Rookie Driver',
      code: displayCode,
      number: displayNumber,
    };
    onUpdateSettings({
      ...settings,
      teamId: selectedTeam.id,
      useCustomDriver: true,
      customDriver: cleaned,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-black/75 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-creator-title"
    >
      <form
        onSubmit={handleSaveAndActivate}
        className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10">
          <div>
            <h2
              id="driver-creator-title"
              className="font-display font-bold text-xl text-white tracking-wide uppercase"
            >
              Custom Driver Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize your driver identity, helmet, visor, racing suit, and 2026 seat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Driver Studio"
            className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* Left Column: Live SVG Portrait + Helmet Preview + Identity */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="bg-[#0B0E15] border border-white/10 rounded-lg p-5 flex items-center gap-5">
              {/* Live SVG Portrait */}
              <svg
                viewBox="0 0 140 160"
                className="w-32 h-36 rounded-md bg-[#131926] border border-white/10 shrink-0"
                role="img"
                aria-label="Driver portrait preview"
              >
                <defs>
                  <linearGradient id="suitBg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={selectedTeam.primaryColor} stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#090D16" stopOpacity="0.9" />
                  </linearGradient>
                </defs>
                <rect width="140" height="160" fill="url(#suitBg)" />

                {/* Racing Suit Torso & Collar */}
                <path d="M18,160 C20,122 36,112 70,112 C104,112 120,122 122,160 Z" fill={draft.suitPrimary} />
                <path d="M40,115 L70,136 L100,115 L92,112 L70,126 L48,112 Z" fill={draft.suitAccent} />
                <rect x="26" y="128" width="12" height="32" rx="4" fill={draft.suitAccent} />
                <rect x="102" y="128" width="12" height="32" rx="4" fill={draft.suitAccent} />

                {/* Neck */}
                <rect x="57" y="92" width="26" height="24" rx="8" fill={draft.skinTone} />

                {/* Back Hair for long style */}
                {draft.hairStyle === 'long' && (
                  <path d="M36,56 C34,82 36,106 46,114 L94,114 C104,106 106,82 104,56 Z" fill={draft.hairColor} />
                )}

                {/* Head */}
                <ellipse cx="70" cy="66" rx="26" ry="32" fill={draft.skinTone} />
                <circle cx="44" cy="68" r="5" fill={draft.skinTone} />
                <circle cx="96" cy="68" r="5" fill={draft.skinTone} />

                {/* Eyes & Brows */}
                <ellipse cx="59" cy="65" rx="3.2" ry="2.2" fill="#111827" />
                <ellipse cx="81" cy="65" rx="3.2" ry="2.2" fill="#111827" />
                <path d="M53,58 Q59,55 65,58" stroke={draft.hairColor} strokeWidth="2.4" fill="none" strokeLinecap="round" />
                <path d="M75,58 Q81,55 87,58" stroke={draft.hairColor} strokeWidth="2.4" fill="none" strokeLinecap="round" />
                <path d="M62,82 Q70,86 78,82" stroke="#8C4A32" strokeWidth="2" fill="none" strokeLinecap="round" />

                {/* Hair Styles */}
                {draft.hairStyle === 'short' && (
                  <path d="M44,58 C44,34 56,28 70,28 C84,28 96,34 96,58 C92,46 82,42 70,42 C58,42 48,46 44,58 Z" fill={draft.hairColor} />
                )}
                {draft.hairStyle === 'fade' && (
                  <path d="M46,52 C46,32 56,24 70,24 C84,24 94,32 94,52 C88,42 78,40 70,40 C62,40 52,42 46,52 Z" fill={draft.hairColor} />
                )}
                {draft.hairStyle === 'curly' && (
                  <g fill={draft.hairColor}>
                    <circle cx="50" cy="40" r="10" />
                    <circle cx="63" cy="33" r="11" />
                    <circle cx="77" cy="33" r="11" />
                    <circle cx="90" cy="40" r="10" />
                    <circle cx="44" cy="51" r="7" />
                    <circle cx="96" cy="51" r="7" />
                  </g>
                )}
                {draft.hairStyle === 'long' && (
                  <path d="M42,60 C42,32 55,26 70,26 C85,26 98,32 98,60 C92,45 80,41 70,41 C60,41 48,45 42,60 Z" fill={draft.hairColor} />
                )}
                {draft.hairStyle === 'slick' && (
                  <path d="M44,56 C44,30 58,24 72,24 C86,24 96,34 96,56 C90,42 80,38 70,38 C58,38 48,44 44,56 Z" fill={draft.hairColor} />
                )}

                {/* Racing Number Corner Stamp */}
                <text x="12" y="24" fill="#FFFFFF" fontFamily="Chakra Petch, sans-serif" fontWeight="700" fontStyle="italic" fontSize="18">
                  #{displayNumber}
                </text>
              </svg>

              {/* Helmet Preview + Live Readout */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-3">
                  <svg viewBox="0 0 80 64" className="w-16 h-13 shrink-0" aria-hidden="true">
                    <path d="M12,42 C10,20 24,8 46,8 C64,8 72,22 72,38 L72,48 C72,53 64,56 50,56 L22,56 C14,56 12,50 12,42 Z" fill={draft.helmetPrimary} />
                    <path d="M22,12 L58,12 L64,20 L18,20 Z" fill={draft.helmetAccent} />
                    <path d="M36,24 L72,24 L72,39 L40,39 C35,39 33,34 33,31 C33,27 34,24 36,24 Z" fill={draft.visorColor} />
                    <rect x="40" y="45" width="24" height="4" rx="2" fill={draft.helmetAccent} />
                  </svg>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-lg text-white truncate">
                      {draft.name.trim() || 'Rookie Driver'}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-tabular">
                      {displayCode} · #{displayNumber} · {draft.nationality}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-300 flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                    style={{ backgroundColor: selectedTeam.primaryColor }}
                  />
                  <span className="truncate">{selectedTeam.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDraft({ ...DEFAULT_CUSTOM_DRIVER })}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Default Rookie
                </button>
              </div>
            </div>

            {/* Identity Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Driver Name
                </span>
                <input
                  type="text"
                  maxLength={28}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Enter driver name"
                  className="mt-1.5 w-full px-3.5 py-2.5 bg-[#151A26] border border-white/15 rounded-md text-sm text-white focus:outline-none focus:border-white/50"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  3-Letter Code
                </span>
                <input
                  type="text"
                  maxLength={3}
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                  className="mt-1.5 w-full px-3.5 py-2.5 bg-[#151A26] border border-white/15 rounded-md text-sm text-white font-mono-tabular uppercase focus:outline-none focus:border-white/50"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Car Number (1–99)
                </span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={draft.number}
                  onChange={(e) => setDraft({ ...draft, number: Number(e.target.value) })}
                  className="mt-1.5 w-full px-3.5 py-2.5 bg-[#151A26] border border-white/15 rounded-md text-sm text-white font-mono-tabular focus:outline-none focus:border-white/50"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Nationality
                </span>
                <select
                  value={draft.nationality}
                  onChange={(e) => setDraft({ ...draft, nationality: e.target.value })}
                  className="mt-1.5 w-full px-3 py-2.5 bg-[#151A26] border border-white/15 rounded-md text-sm text-white focus:outline-none focus:border-white/50"
                >
                  {NATIONALITIES.map((nat) => (
                    <option key={nat} value={nat}>
                      {nat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  2026 Team Seat
                </span>
                <select
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2.5 bg-[#151A26] border border-white/15 rounded-md text-sm text-white focus:outline-none focus:border-white/50"
                >
                  {ROSTER_2026.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Driver Biography
                </span>
                <textarea
                  rows={2}
                  maxLength={140}
                  value={draft.bio}
                  onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                  className="mt-1.5 w-full px-3.5 py-2 bg-[#151A26] border border-white/15 rounded-md text-xs text-slate-200 resize-none focus:outline-none focus:border-white/50"
                />
              </label>
            </div>
          </div>

          {/* Right Column: Appearance, Helmet, Visor & Suit Customization */}
          <div className="lg:col-span-7 space-y-5">
            {/* Skin Tone */}
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                Skin Tone
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {SKIN_TONES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Skin tone ${hex}`}
                    onClick={() => setDraft({ ...draft, skinTone: hex })}
                    className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                      draft.skinTone === hex ? 'border-white scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Hairstyle & Hair Color */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Hairstyle
                </h3>
                <div className="flex flex-wrap gap-2">
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, hairStyle: hs.id })}
                      className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                        draft.hairStyle === hs.id
                          ? 'bg-[#1B2232] border-white/50 text-white'
                          : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Hair Color
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Hair color ${hex}`}
                      onClick={() => setDraft({ ...draft, hairColor: hex })}
                      className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                        draft.hairColor === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Helmet Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Helmet Shell Color
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {HELMET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Helmet primary ${hex}`}
                      onClick={() => setDraft({ ...draft, helmetPrimary: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        draft.helmetPrimary === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom helmet shell color"
                    value={draft.helmetPrimary}
                    onChange={(e) => setDraft({ ...draft, helmetPrimary: e.target.value })}
                    className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Helmet Stripe Accent
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {HELMET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Helmet accent ${hex}`}
                      onClick={() => setDraft({ ...draft, helmetAccent: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        draft.helmetAccent === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom helmet stripe color"
                    value={draft.helmetAccent}
                    onChange={(e) => setDraft({ ...draft, helmetAccent: e.target.value })}
                    className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Visor Tint */}
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                Iridium Visor Tint
              </h3>
              <div className="flex flex-wrap gap-2">
                {VISOR_TINTS.map((v) => (
                  <button
                    key={v.hex}
                    type="button"
                    onClick={() => setDraft({ ...draft, visorColor: v.hex })}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer ${
                      draft.visorColor === v.hex
                        ? 'bg-[#1B2232] border-white/50 text-white'
                        : 'bg-[#151A26] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ backgroundColor: v.hex }}
                    />
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Racing Suit Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Racing Suit Base
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {HELMET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Suit primary ${hex}`}
                      onClick={() => setDraft({ ...draft, suitPrimary: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        draft.suitPrimary === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Racing Suit Piping
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {HELMET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Suit accent ${hex}`}
                      onClick={() => setDraft({ ...draft, suitAccent: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        draft.suitAccent === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs text-slate-400">
            Saved locally to your browser profile and applied to the 3D car immediately.
          </span>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 sm:py-2.5 bg-[#1B2232] hover:bg-[#252E42] border border-white/15 text-slate-200 font-medium text-sm rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-save-driver="true"
              className="flex items-center gap-2 px-5 py-2 sm:px-6 sm:py-2.5 bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-sm uppercase tracking-wider rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              Save & Activate Driver
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
