import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { AppLanguage, PlatformCommercialConfig } from '../types/domain';
import { APP_VERSION_INFO, isVersionNewer } from '../lib/appVersion';
import { hasAnyUnsavedDraft } from '../lib/draftPersistenceEngine';
import { applyPendingSwUpdateNow } from '../lib/swUpdateManager';
import { clearStaleCachesAndReload } from '../lib/chunkErrorRecovery';

interface Props {
  tenantId: string;
  lang: AppLanguage;
  platformConfig?: PlatformCommercialConfig | null;
  isSuperAdmin?: boolean;
  forceUpdateAvailable?: boolean;
  hasUnsavedDraftOverride?: boolean;
  onRefreshNow?: () => void;
}

export function shouldShowVendorControlledUpdateBanner(input: {
  platformConfig?: PlatformCommercialConfig | null;
  isSuperAdmin?: boolean;
  forceUpdateAvailable?: boolean;
  swUpdateDetected?: boolean;
  currentVersion?: string;
}): boolean {
  if (input.forceUpdateAvailable) return true;
  const remoteNewer = isVersionNewer(
    input.platformConfig?.latestAppVersion,
    input.currentVersion ?? APP_VERSION_INFO.version
  );
  const hasNewBuild = Boolean(input.swUpdateDetected) || remoteNewer;
  if (!hasNewBuild) return false;
  if (input.isSuperAdmin) return true;
  // Customers ONLY see the Update Available bar when Vendor Console has explicitly enabled it!
  return input.platformConfig?.customerUpdatePromptEnabled === true;
}

export const AppUpdateNoticeBar: React.FC<Props> = ({
  tenantId,
  lang,
  platformConfig,
  isSuperAdmin = false,
  forceUpdateAvailable = false,
  hasUnsavedDraftOverride,
  onRefreshNow
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [swUpdateDetected, setSwUpdateDetected] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onControllerChange = () => setSwUpdateDetected(true);
    const onSwWaiting = () => setSwUpdateDetected(true);
    navigator.serviceWorker.addEventListener?.('controllerchange', onControllerChange);
    window.addEventListener('distflow-sw-update-waiting', onSwWaiting);
    return () => {
      navigator.serviceWorker.removeEventListener?.('controllerchange', onControllerChange);
      window.removeEventListener('distflow-sw-update-waiting', onSwWaiting);
    };
  }, []);

  const updateAvailable = shouldShowVendorControlledUpdateBanner({
    platformConfig,
    isSuperAdmin,
    forceUpdateAvailable,
    swUpdateDetected
  });
  if (!updateAvailable || dismissed) return null;

  // Only show the refresh bar AFTER any unsaved billing/purchase draft is safely cleared/saved!
  const unsavedDraftActive =
    typeof hasUnsavedDraftOverride === 'boolean'
      ? hasUnsavedDraftOverride
      : hasAnyUnsavedDraft(tenantId);

  if (unsavedDraftActive) return null;

  const targetVer = platformConfig?.latestAppVersion || 'new version';
  const customMsg = isHi
    ? platformConfig?.customerUpdateNoticeHinglish?.trim()
    : platformConfig?.customerUpdateNoticeEn?.trim();

  const handleRefresh = () => {
    if (onRefreshNow) {
      onRefreshNow();
      return;
    }
    void applyPendingSwUpdateNow().catch(() => {
      clearStaleCachesAndReload();
    });
  };

  return (
    <div
      role="status"
      data-testid="app-update-notice-bar"
      className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-300 bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-md print:hidden"
    >
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <RefreshCw className="h-4 w-4 shrink-0" />
        <span className="min-w-0">
          {customMsg ||
            (isHi
              ? `नया अपडेट उपलब्ध है (${targetVer}) — ताज़ा करने के लिए यहाँ टैप करें`
              : `Update available (${targetVer}) – tap to refresh`)}
        </span>
      </span>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          data-compact-touch="true"
          data-testid="app-update-refresh-btn"
          onClick={handleRefresh}
          className="min-h-[38px] rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold text-indigo-700 shadow-sm hover:bg-indigo-50"
        >
          {isHi ? 'अभी अपडेट करें' : 'Update Now'}
        </button>
        <button
          type="button"
          data-compact-touch="true"
          data-testid="app-update-dismiss-btn"
          aria-label="Dismiss update notice"
          onClick={() => setDismissed(true)}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-700/80 text-white hover:bg-indigo-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
