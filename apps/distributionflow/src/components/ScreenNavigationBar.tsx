import React from 'react';
import { ChevronLeft, ChevronRight, Home, Search } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { AppTabId } from '../lib/helpIndex';
import { ShowMeHowClipButton } from './ShowMeHowClipButton';

interface Props {
  lang: AppLanguage;
  activeTab: AppTabId;
  homeTab: AppTabId;
  screenTitle: string;
  groupTitle?: string;
  isHome: boolean;
  exitPromptVisible: boolean;
  onBack: () => void;
  onGoHome: () => void;
  onOpenGoTo: () => void;
}

export const ScreenNavigationBar: React.FC<Props> = ({
  lang,
  activeTab,
  homeTab,
  screenTitle,
  groupTitle,
  isHome,
  exitPromptVisible,
  onBack,
  onGoHome,
  onOpenGoTo
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const homeLabel = isHi ? 'Home' : 'Home';

  return (
    <>
      {/* Phone Top Screen Bar: Visible "<" Back button + Screen Title (HIDDEN on Home!) */}
      {!isHome && (
        <div
          data-testid="phone-back-header"
          className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm md:hidden print:hidden"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              data-testid="phone-back-btn"
              aria-label={isHi ? 'पिछली स्क्रीन पर जाएँ' : 'Go back to previous screen'}
              onClick={onBack}
              className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {groupTitle && (
                <p className="truncate text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  {groupTitle}
                </p>
              )}
              <h1 data-testid="phone-screen-title" className="truncate text-sm font-extrabold text-slate-900">
                {screenTitle}
              </h1>
            </div>
          </div>

          {activeTab !== 'ownerConsole' && (
            <ShowMeHowClipButton tab={activeTab} lang={lang} compact={true} />
          )}
          <button
            type="button"
            data-compact-touch="true"
            data-testid="phone-goto-btn"
            onClick={onOpenGoTo}
            className="flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{isHi ? 'खोजें' : 'Go to…'}</span>
          </button>
        </div>
      )}

      {/* Tablet / Desktop Breadcrumb Bar + Quick "Go to..." */}
      <nav
        aria-label="Breadcrumb"
        data-testid="tablet-breadcrumb-bar"
        className="mb-3 hidden items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs shadow-sm md:flex print:hidden"
      >
        <div className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-600">
          {!isHome && (
            <button
              type="button"
              data-testid="tablet-back-btn"
              onClick={onBack}
              className="mr-1.5 flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
              {isHi ? 'वापस' : 'Back'}
            </button>
          )}
          <button
            type="button"
            data-testid="breadcrumb-home-btn"
            onClick={onGoHome}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
              activeTab === homeTab ? 'font-extrabold text-indigo-700' : 'hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span>{homeLabel}</span>
          </button>
          {!isHome && groupTitle && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="truncate text-slate-500">{groupTitle}</span>
            </>
          )}
          {!isHome && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span data-testid="breadcrumb-current-title" className="truncate font-extrabold text-slate-900">
                {screenTitle}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ShowMeHowClipButton tab={activeTab} lang={lang} compact={true} />
        <button
          type="button"
          data-testid="breadcrumb-goto-btn"
          onClick={onOpenGoTo}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
        >
          <Search className="h-3.5 w-3.5" />
          <span>{isHi ? 'Go to… (स्क्रीन खोलें)' : 'Go to…'}</span>
        </button>
        </div>
      </nav>

      {/* "Press back again to exit" Toast on Home */}
      {exitPromptVisible && (
        <div
          role="status"
          data-testid="press-back-again-toast"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-xl md:bottom-6 print:hidden"
        >
          {isHi ? 'बाहर जाने के लिए फिर से Back दबाएँ' : 'Press back again to exit'}
        </div>
      )}
    </>
  );
};
