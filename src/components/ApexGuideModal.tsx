import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Flag,
  Play,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { searchApexGuide, type GuideTopic } from '../data/apexGuide';
import { ApexBrandLogo } from './ApexBrandLogo';

interface ApexGuideModalProps {
  initialQuery?: string;
  onStartFreePractice: () => void;
  onStartQualifying: () => void;
  onStartQuickRace: () => void;
  onOpenGarage: () => void;
  onOpenShortcutCustomizer: () => void;
  onClose: () => void;
}

const QUICK_CHIPS = [
  'apexracer00',
  'free practice',
  'qualifying',
  'tyres',
  'controls',
  'shortcut',
];

export const ApexGuideModal: React.FC<ApexGuideModalProps> = ({
  initialQuery = '',
  onStartFreePractice,
  onStartQualifying,
  onStartQuickRace,
  onOpenGarage,
  onOpenShortcutCustomizer,
  onClose,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const topics = useMemo(() => searchApexGuide(query), [query]);

  const handleAction = (action?: GuideTopic['quickAction']) => {
    if (!action) return;
    onClose();
    if (action === 'free_practice') onStartFreePractice();
    else if (action === 'qualifying') onStartQualifying();
    else if (action === 'quick_race') onStartQuickRace();
    else if (action === 'garage') onOpenGarage();
    else if (action === 'shortcut') onOpenShortcutCustomizer();
  };

  const handleCopyBookmarkUrl = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/?q=apexracer00`
        : 'https://apexracer00.app/?q=apexracer00';
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-black/78 overflow-y-auto touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apex-guide-title"
      data-testid="apex-guide-modal"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-[#11151E] border border-white/15 rounded-lg shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10 bg-gradient-to-r from-[#E10600]/20 via-[#11151E] to-[#11151E] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ApexBrandLogo variant="badge" className="w-10 h-10 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-[0.2em] text-amber-400">
                ApexRacer00 · Web Search & Play Assistant
              </div>
              <h2
                id="apex-guide-title"
                className="font-display font-bold text-lg sm:text-xl text-white uppercase tracking-wide truncate"
              >
                ApexRacer00 Game Guide & Race Assistant
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ApexRacer00 Play Assistant"
            className="p-2 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="shrink-0 px-4 py-3 sm:px-6 border-b border-white/10 bg-[#0B0E15] space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="guide-search-input"
              placeholder="Search apexracer00 help: qualifying, practice, tyres, controls, shortcut..."
              aria-label="Search ApexRacer00 play assistant"
              className="w-full pl-9 pr-3 py-2 rounded-md bg-[#141925] border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E10600]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 mr-1">Quick lookup:</span>
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setQuery(chip === query ? '' : chip)}
                className={`px-2.5 py-0.5 rounded-xs text-[11px] font-display font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                  query.toLowerCase() === chip
                    ? 'bg-[#E10600] border-[#E10600] text-white'
                    : 'bg-[#151A26] border-white/12 text-slate-300 hover:border-white/30'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Guidance Cards */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-3.5">
          {topics.length === 0 ? (
            <div className="bg-[#151A26] border border-white/10 rounded-md p-6 text-center">
              <BookOpen className="w-7 h-7 text-slate-400 mx-auto mb-2" aria-hidden="true" />
              <div className="font-display font-bold text-base text-white">
                No exact match for &ldquo;{query}&rdquo;
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Try searching for qualifying, practice, tyres, pit stop, controls, or shortcut.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 px-4 py-1.5 rounded-md bg-[#E10600] text-white text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
              >
                Show All Guides
              </button>
            </div>
          ) : (
            topics.map((topic) => (
              <article
                key={topic.id}
                className="bg-[#151A26] border border-white/12 rounded-md p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-display font-bold uppercase tracking-widest text-amber-400">
                      {topic.category}
                    </div>
                    <h3 className="font-display font-bold text-base text-white mt-0.5">
                      {topic.title}
                    </h3>
                  </div>

                  {topic.quickAction && topic.quickActionLabel && (
                    <button
                      type="button"
                      onClick={() => handleAction(topic.quickAction)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E10600] hover:bg-[#F5120C] text-white text-xs font-display font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    >
                      {topic.quickAction === 'garage' ? (
                        <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : topic.quickAction === 'shortcut' ? (
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {topic.quickActionLabel}
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{topic.summary}</p>

                <ul className="space-y-1.5 text-xs text-slate-200 bg-[#0B0E15] border border-white/10 rounded-md p-3">
                  {topic.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#E10600] font-display font-bold shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-white/10 bg-[#0B0E15] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCopyBookmarkUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            {copiedUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            )}
            {copiedUrl ? 'Copied ApexRacer00 Link!' : 'Copy ApexRacer00 Web Link'}
          </button>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartFreePractice();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#171C28] hover:bg-[#1F2636] border border-white/15 text-xs font-display font-bold uppercase tracking-wider text-emerald-300 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              Free Practice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-[#E10600] hover:bg-[#F5120C] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
