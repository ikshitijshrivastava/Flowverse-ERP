import React, { useEffect, useState } from 'react';
import type { AppLanguage, UserProfile } from '../types/domain';
import type { AppTabId } from '../lib/helpIndex';
import {
  applyAccessibilityAttributes,
  loadAccessibilityPreferences,
  saveAccessibilityPreferences,
  type AccessibilityPreferences
} from '../lib/accessibilitySettingsEngine';
import { hasCompletedCoachTour, resolveRoleHomePersona } from '../lib/zeroTrainingUxEngine';
import { RoleHomeScreen } from './RoleHomeScreen';
import { GuidedFirstRunOverlay } from './GuidedFirstRunOverlay';
import { UndoActionBanner } from './UndoActionBanner';
import { PilotFeedbackWidget } from './PilotFeedbackWidget';
import { DraggableFloatingButton } from './DraggableFloatingButton';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companyName: string;
  isHomeScreen: boolean;
  recordingMode?: boolean;
  hideFloatingFeedback?: boolean;
  onNavigate: (tab: AppTabId, retailSubView?: string) => void;
  onNotify: (msg: string) => void;
}

export const ZeroTrainingChromeHost: React.FC<Props> = ({
  user,
  lang,
  companyName,
  isHomeScreen,
  recordingMode = false,
  hideFloatingFeedback = false,
  onNavigate,
  onNotify
}) => {
  const [a11yPrefs, setA11yPrefs] = useState<AccessibilityPreferences>(() =>
    loadAccessibilityPreferences(user.role, user.uid)
  );
  const [overlayMode, setOverlayMode] = useState<'COACH_TOUR' | 'FIRST_BILL_CHALLENGE' | null>(null);

  useEffect(() => {
    const loaded = loadAccessibilityPreferences(user.role, user.uid);
    setA11yPrefs(loaded);
    applyAccessibilityAttributes(loaded);
  }, [user.role, user.uid]);

  const handleUpdatePrefs = (next: AccessibilityPreferences) => {
    setA11yPrefs(next);
    saveAccessibilityPreferences(next, user.uid);
  };

  // Auto-offer coach tour ONLY on explicit button or first real run (never interrupt recordingMode!)
  const persona = resolveRoleHomePersona(user.role);
  const tourPending = !recordingMode && !hasCompletedCoachTour(user.uid, persona);

  return (
    <>
      {isHomeScreen && !recordingMode && (
        <RoleHomeScreen
          user={user}
          lang={lang}
          companyName={companyName}
          a11yPrefs={a11yPrefs}
          onUpdateA11yPrefs={handleUpdatePrefs}
          onOpenDestination={onNavigate}
          onStartCoachTour={() => setOverlayMode('COACH_TOUR')}
          onStartFirstBillChallenge={() => setOverlayMode('FIRST_BILL_CHALLENGE')}
        />
      )}

      {isHomeScreen && tourPending && !overlayMode && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-slate-900 print:hidden">
          <span>
            {lang === 'hinglish' || lang === 'hi'
              ? 'नए यूज़र हैं? 5-मिनट का आसान गाइड शुरू करें (कभी भी स्किप कर सकते हैं)।'
              : 'New here? Take a quick 5-minute guided tour for your role (skippable anytime).'}
          </span>
          <button
            type="button"
            data-testid="start-first-run-tour-banner-btn"
            onClick={() => setOverlayMode('COACH_TOUR')}
            className="min-h-[44px] rounded-xl bg-blue-600 px-3.5 py-1.5 font-extrabold text-white"
          >
            {lang === 'hinglish' || lang === 'hi' ? 'गाइड शुरू करें' : 'Start 5-Min Guide'}
          </button>
        </div>
      )}

      <GuidedFirstRunOverlay
        uid={user.uid}
        role={user.role}
        lang={lang}
        mode={overlayMode}
        onClose={() => setOverlayMode(null)}
        onChallengeCompleted={() =>
          onNotify(
            lang === 'hinglish' || lang === 'hi'
              ? 'पहला सैंपल बिल पूरा हुआ — अब आप असली बिलिंग के लिए तैयार हैं!'
              : 'First Bill Challenge completed — you are ready for live billing!'
          )
        }
      />

      <UndoActionBanner lang={lang} />
      {!recordingMode && !hideFloatingFeedback && !(typeof window !== 'undefined' && (window.location.pathname.startsWith('/distribution') || window.location.pathname.startsWith('/retail') || Boolean((window as unknown as { FlowVerseBridge?: unknown }).FlowVerseBridge))) && (
        <DraggableFloatingButton
          storageId="floating-feedback"
          defaultCorner="bottom-left"
          defaultBottomOffsetPx={78}
          defaultSideOffsetPx={8}
          testId="floating-feedback-host"
          className="fab-safe-bottom z-20"
        >
          <PilotFeedbackWidget lang={lang} screen="app-workspace" product="DISTRIBUTIONFLOW" role={user.role} compact={true} />
        </DraggableFloatingButton>
      )}
    </>
  );
};
