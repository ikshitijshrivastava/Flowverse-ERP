import React, { useEffect, useRef, useState } from 'react';
import { Search, X, ArrowRight, BookOpen, Compass, Lock } from 'lucide-react';
import { AppLanguage, SaasFeatureFlag } from '../types/domain';
import { VoiceSearchButton } from './VoiceSearchButton';
import {
  AppTabId,
  GlobalSearchResult,
  runGlobalSearch,
  SearchableData
} from '../lib/helpIndex';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  data: SearchableData;
  lang?: AppLanguage;
  allowedTabs?: Set<AppTabId>;
  lockedTabsMap?: Partial<Record<AppTabId, SaasFeatureFlag>>;
  onNavigate: (tab: AppTabId, helpArticleId?: string) => void;
}

export const GlobalSearchModal: React.FC<Props> = ({
  isOpen, onClose, data, lang = 'en', allowedTabs, lockedTabsMap = {}, onNavigate
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const rawResults = runGlobalSearch(query, data, 30);
  const results = allowedTabs ? rawResults.filter((r) => allowedTabs.has(r.targetTab) || Boolean(lockedTabsMap[r.targetTab])).slice(0, 18) : rawResults.slice(0, 18);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  const handleSelect = (item: GlobalSearchResult) => {
    onNavigate(item.targetTab, item.helpArticleId);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-12 md:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-5 w-5 text-indigo-600" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            data-testid="global-goto-input" placeholder={lang === 'hinglish' || lang === 'hi' ? 'Go to… कोई भी स्क्रीन, Customer, Item या Help खोजें...' : 'Go to… open any screen, Retailer, SKU, Invoice or Help...'}
            className="flex-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <VoiceSearchButton
            lang={lang}
            compact
            testId="global-search-voice-btn"
            ariaLabel="Voice search across ERP"
            onResult={setQuery}
          />
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close Search"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No matching screens, records, or help articles found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    ref={(el) => { itemRefs.current[idx] = el; }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(item)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                      isSelected ? 'bg-indigo-50 ring-1 ring-indigo-300' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {item.kind === 'HELP' ? (
                        <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      ) : (
                        <Compass className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500">{item.subtitle}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {item.badge}
                      </span>
                      {lockedTabsMap[item.targetTab] ? (
                      <span data-testid={`goto-lock-${item.targetTab}`} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <Lock className="h-3 w-3" /> Locked
                      </span>
                    ) : (
                      <ArrowRight className={`h-3.5 w-3.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                    )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>Use <strong>↑ / ↓</strong> to navigate • <strong>Enter</strong> to open • <strong>Ctrl+K / Alt+G</strong> anywhere</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
