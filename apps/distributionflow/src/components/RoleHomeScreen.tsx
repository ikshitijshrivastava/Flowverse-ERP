import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  ClipboardList,
  Contrast,
  Grid,
  HelpCircle,
  Lock,
  Package,
  PauseCircle,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  Type,
  Volume2,
  Wallet
} from 'lucide-react';
import type { AppLanguage, UserProfile } from '../types/domain';
import type { AppTabId } from '../lib/helpIndex';
import {
  resolveDetailedSixRoleProfile,
  resolveRoleHomePersona,
  SIX_ROLE_HOME_CONFIGS,
  ROLE_HOME_BUTTONS,
  searchMoreTasks,
  type RoleHomeBigButton
} from '../lib/zeroTrainingUxEngine';
import {
  speakVoiceHint,
  type AccessibilityPreferences
} from '../lib/accessibilitySettingsEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companyName: string;
  a11yPrefs: AccessibilityPreferences;
  onUpdateA11yPrefs: (next: AccessibilityPreferences) => void;
  onOpenDestination: (tab: AppTabId, retailSubView?: string) => void;
  onStartCoachTour: () => void;
  onStartFirstBillChallenge: () => void;
}

function renderRoleIcon(icon: RoleHomeBigButton['icon']): React.ReactNode {
  const cls = 'h-7 w-7 shrink-0';
  switch (icon) {
    case 'ShoppingBag': return <ShoppingBag className={cls} />;
    case 'RotateCcw': return <RotateCcw className={cls} />;
    case 'PauseCircle': return <PauseCircle className={cls} />;
    case 'Lock': return <Lock className={cls} />;
    case 'Sun': return <Sun className={cls} />;
    case 'Package': return <Package className={cls} />;
    case 'ClipboardList': return <ClipboardList className={cls} />;
    case 'Wallet': return <Wallet className={cls} />;
    case 'AlertTriangle': return <AlertTriangle className={cls} />;
    case 'BarChart3': return <BarChart3 className={cls} />;
    case 'Settings': return <Settings className={cls} />;
  }
}

export const RoleHomeScreen: React.FC<Props> = ({
  user,
  lang,
  companyName,
  a11yPrefs,
  onUpdateA11yPrefs,
  onOpenDestination,
  onStartCoachTour,
  onStartFirstBillChallenge
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const persona = resolveRoleHomePersona(user.role);
  const sixRoleProfile = resolveDetailedSixRoleProfile(user.role);
  const sixRoleConfig = SIX_ROLE_HOME_CONFIGS[sixRoleProfile];
  const buttons = sixRoleConfig.actions.length > 0 ? sixRoleConfig.actions : ROLE_HOME_BUTTONS[persona]; // Strictly <= 4 big buttons!
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreQuery, setMoreQuery] = useState('');

  const moreTasks = useMemo(() => searchMoreTasks(moreQuery), [moreQuery]);

  return (
    <section
      data-testid="role-home-screen"
      data-role-persona={persona}
      data-six-role={sixRoleProfile}
      className="mb-4 rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-4 print:hidden"
    >
      {/* Top Greeting + Quick Easy Mode / Accessibility Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-indigo-700">
            {persona === 'CASHIER'
              ? isHi ? 'Cashier होम • Easy Mode' : 'Cashier Home'
              : persona === 'MANAGER'
                ? isHi ? 'Manager होम' : 'Manager Home'
                : isHi ? 'Owner होम' : 'Owner Home'}
          </p>
          <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
            {isHi ? `${companyName} — क्या करना है?` : `${companyName} — Pick a task`}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="toggle-easy-mode-btn"
            onClick={() => onUpdateA11yPrefs({ ...a11yPrefs, easyMode: !a11yPrefs.easyMode })}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
              a11yPrefs.easyMode ? 'border-emerald-600 bg-emerald-700 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>{a11yPrefs.easyMode ? (isHi ? 'Easy Mode: चालू' : 'Easy Mode: ON') : 'Easy Mode'}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-large-text-btn"
            aria-pressed={a11yPrefs.largeText}
            onClick={() => { const nextLarge = !a11yPrefs.largeText; onUpdateA11yPrefs({ ...a11yPrefs, largeText: nextLarge, textSize: nextLarge ? 'large' : 'normal' }); }}
            className={`flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
              a11yPrefs.largeText ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <Type className="h-4 w-4" />
            <span>{isHi ? 'बड़ा टेक्स्ट' : 'Large Text'}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-high-contrast-btn"
            aria-pressed={a11yPrefs.highContrast}
            onClick={() => onUpdateA11yPrefs({ ...a11yPrefs, highContrast: !a11yPrefs.highContrast })}
            className={`flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
              a11yPrefs.highContrast ? 'border-slate-950 bg-slate-950 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <Contrast className="h-4 w-4" />
            <span>{isHi ? 'हाई कंट्रास्ट' : 'High Contrast'}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-voice-hints-btn"
            aria-pressed={a11yPrefs.voiceHintsEnabled}
            onClick={() => {
              const nextVal = !a11yPrefs.voiceHintsEnabled;
              onUpdateA11yPrefs({ ...a11yPrefs, voiceHintsEnabled: nextVal });
              if (nextVal) {
                speakVoiceHint(isHi ? 'आवाज़ मार्गदर्शन चालू हो गया है।' : 'Voice hints are now turned on.', lang, true);
              }
            }}
            className={`flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
              a11yPrefs.voiceHintsEnabled ? 'border-amber-600 bg-amber-600 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>{isHi ? 'आवाज़' : 'Voice'}</span>
          </button>
        </div>
      </div>

      {/* Exactly 4 Big Role Home Buttons (Icons + Plain Text, >= 88px touch target!) */}
      <div data-testid="role-home-primary-grid" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {buttons.map((btn) => (
          <div key={btn.id} className="relative">
            <button
              type="button"
              data-testid={`role-home-btn-${btn.id}`}
              onClick={() => {
                if (a11yPrefs.voiceHintsEnabled) {
                  speakVoiceHint(isHi ? btn.voiceHintHinglish : btn.voiceHintEn, lang, true);
                }
                onOpenDestination(btn.targetTab, btn.retailSubView);
              }}
              className={`flex min-h-[92px] w-full flex-col items-start justify-between rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.98] ${btn.accentClass}`}
            >
              {renderRoleIcon(btn.icon)}
              <div className="mt-2">
                <p className="text-sm font-extrabold leading-tight">
                  {isHi ? btn.labelHinglish : btn.labelEn}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold opacity-85 leading-snug">
                  {isHi ? btn.subtitleHinglish : btn.subtitleEn}
                </p>
              </div>
            </button>
            <button
              type="button"
              data-compact-touch="true"
              aria-label={`Hear hint for ${btn.labelEn}`}
              onClick={() => speakVoiceHint(isHi ? btn.voiceHintHinglish : btn.voiceHintEn, lang, true)}
              className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg bg-white/80 text-slate-700 hover:bg-white"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Bottom Row: ONE "More" With Search + 5-Min Guided Tour + First Bill Challenge */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
        <button
          type="button"
          data-testid="role-home-more-btn"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-indigo-300 bg-indigo-50 px-4 py-2 text-xs font-extrabold text-indigo-950 hover:bg-indigo-100"
        >
          <Grid className="h-4 w-4 text-indigo-700" />
          <span>{isHi ? 'More (बाकी सब खोजें)' : 'More (Search all tasks)'}</span>
        </button>

        <button
          type="button"
          data-testid="role-home-first-bill-challenge-btn"
          onClick={onStartFirstBillChallenge}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-950 hover:bg-emerald-100"
        >
          <Award className="h-4 w-4 text-emerald-700" />
          <span>{isHi ? 'पहला Bill चैलेंज' : 'First bill challenge'}</span>
        </button>

        <button
          type="button"
          data-testid="role-home-replay-guide-btn"
          onClick={onStartCoachTour}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
        >
          <HelpCircle className="h-4 w-4 text-indigo-700" />
          <span>{isHi ? '5-मिनट गाइड देखें' : '5-min guide'}</span>
        </button>
      </div>

      {/* Searchable "More" Drawer (Everything else reachable in 2 taps!) */}
      {moreOpen && (
        <div
          data-testid="role-home-more-drawer"
          className="rounded-2xl border-2 border-indigo-200 bg-slate-50 p-3.5 space-y-3"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              data-testid="role-home-more-search-input"
              value={moreQuery}
              onChange={(e) => setMoreQuery(e.target.value)}
              placeholder={isHi ? 'कोई भी काम खोजें (purchase, backup, GST, delivery)...' : 'Search any task (purchase, backup, GST, delivery)...'}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3 text-base font-medium"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {moreTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                data-testid={`more-task-${task.id}`}
                onClick={() => {
                  setMoreOpen(false);
                  setMoreQuery('');
                  onOpenDestination(task.targetTab, task.retailSubView);
                }}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-left text-xs font-bold text-slate-900 hover:border-indigo-500 hover:bg-indigo-50"
              >
                <span>{isHi ? task.labelHinglish : task.labelEn}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
