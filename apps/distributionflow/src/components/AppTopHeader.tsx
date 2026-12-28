import React, { useEffect, useRef } from 'react';
import {
  Activity, AlertTriangle, Bell, Cloud, HardDrive, HelpCircle, LogOut,
  Grid, Search, Sliders, Store, Truck, UserCircle2, Wifi, WifiOff
} from 'lucide-react';
import { AppLanguage, SuiteProductId, UserProfile, UserRole } from '../types/domain';
import { isOwnerLevelRole, ROLE_LABELS } from '../lib/rbac';
import { t } from '../lib/i18n';
import { DailyReadsSnapshot } from '../lib/sparkQuotaEngine';
import { UnifiedStatusDot } from './UnifiedStatusDot';

interface TopHeaderProps {
  user: UserProfile;
  lang: AppLanguage;
  activeCompanyTitle: string;
  stateCode: string;
  demoMode: boolean;
  demoVendorMode: boolean;
  vendorOriginSession: boolean;
  isSuperAdmin: boolean;
  isOnline: boolean;
  syncStatus: 'DEMO_LOCAL' | 'CLOUD_SYNCING' | 'CLOUD_LIVE' | 'OFFLINE_QUEUED' | 'SYNC_ERROR';
  dailyReads: DailyReadsSnapshot;
  pendingCount?: number;
  offlineConflictCount?: number;
  hiddenTestOfflineUnlocked?: boolean;
  testOfflineOverride?: boolean;
  onUnlockHiddenOfflineTest?: () => void;
  onToggleTestOffline?: (val: boolean) => void;
  onOpenOfflineOrders?: () => void;
  practiceMode?: boolean;
  onStartPracticeMode?: () => void;
  onWipePracticeMode?: () => void;
  simpleMode?: boolean;
  canToggleSimpleMode?: boolean;
  onToggleSimpleMode?: () => void;
  alertsCount: number;
  profileMenuOpen: boolean;
  setProfileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenMobileMenu: () => void;
  onOpenGlobalSearch: () => void;
  onOpenAlerts: () => void;
  onReturnToVendor: () => void;
  onSwitchDemoRole: (role: UserRole) => void;
  onChangeLang: (lang: AppLanguage) => void;
  onOpenHelp: () => void;
  onRequestLogout: () => void;
  activeProduct?: SuiteProductId;
  enabledProducts?: SuiteProductId[];
  onSwitchProduct?: (productId: SuiteProductId) => void;
  onOpenSuiteHome?: () => void;
}

export const AppTopHeader: React.FC<TopHeaderProps> = ({
  user,
  lang,
  activeCompanyTitle,
  stateCode,
  demoMode,
  demoVendorMode,
  vendorOriginSession,
  isSuperAdmin,
  isOnline,
  syncStatus,
  dailyReads,
  pendingCount = 0,
  offlineConflictCount = 0,
  hiddenTestOfflineUnlocked = false,
  testOfflineOverride = false,
  onUnlockHiddenOfflineTest,
  onToggleTestOffline,
  onOpenOfflineOrders,
  practiceMode = false,
  onStartPracticeMode,
  onWipePracticeMode,
  simpleMode = true,
  canToggleSimpleMode = false,
  onToggleSimpleMode,
  alertsCount,
  profileMenuOpen,
  setProfileMenuOpen,
  onOpenMobileMenu: _onOpenMobileMenu,
  onOpenGlobalSearch,
  onOpenAlerts,
  onReturnToVendor,
  onSwitchDemoRole,
  onChangeLang,
  onOpenHelp,
  onRequestLogout,
  activeProduct = 'DISTRIBUTIONFLOW',
  enabledProducts,
  onSwitchProduct,
  onOpenSuiteHome
}) => {
  const secretTapsRef = useRef<number[]>([]);

  const handleStatusBadgeTap = () => {
    const now = Date.now();
    secretTapsRef.current = [...secretTapsRef.current.filter((ts) => now - ts < 3000), now];
    if (secretTapsRef.current.length >= 5) {
      secretTapsRef.current = [];
      onUnlockHiddenOfflineTest?.();
    }
  };

  const showReadsBadge = isOwnerLevelRole(user.role) || isSuperAdmin;
  const readsTone =
    dailyReads.status === 'HIGH'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : dailyReads.status === 'MODERATE'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-emerald-200 bg-emerald-50 text-emerald-700';

  const profileContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen || typeof document === 'undefined') return;
    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      const target = ev.target as Node | null;
      if (profileContainerRef.current && target && !profileContainerRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [profileMenuOpen, setProfileMenuOpen]);

  return (
    <header
      data-testid="app-top-header"
      className="relative z-30 flex min-h-[56px] w-full max-w-full flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-1.5 sm:px-4 print:hidden safe-area-top"
    >
      {/* Left: Company Identity + Compact Mobile Status Indicator */}
      <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-initial">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-bold text-slate-900">{activeCompanyTitle}</p>
            <span
              className={`inline-block h-2 w-2 shrink-0 rounded-full md:hidden ${
                isOnline ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              title={isOnline ? 'Online' : 'Offline'}
            />
          </div>
          <p className="truncate text-[10px] text-slate-500">
            State {stateCode || '29'} • {ROLE_LABELS[user.role]}
            {demoMode ? ' (Demo)' : ''}
            {!isOnline ? ' • Offline' : ''}
          </p>
        </div>
      </div>

      {onSwitchProduct && (enabledProducts?.length ?? 1) > 1 && (
        <div data-testid="header-product-switcher" className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:flex">
          {(['DISTRIBUTIONFLOW', 'RETAILFLOW'] as const).map((pid) => {
            if (enabledProducts && !enabledProducts.includes(pid)) return null;
            const active = activeProduct === pid;
            const PIcon = pid === 'RETAILFLOW' ? Store : Truck;
            return (
              <button
                key={pid}
                type="button"
                data-compact-touch="true"
                data-testid={`header-switch-product-${pid}`}
                onClick={() => onSwitchProduct(pid)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  active ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PIcon className="h-3.5 w-3.5" />
                <span>{pid === 'RETAILFLOW' ? 'RetailFlow' : 'DistFlow'}</span>
              </button>
            );
          })}
          {onOpenSuiteHome && (
            <button
              type="button"
              data-compact-touch="true"
              data-testid="header-open-suite-home-btn"
              onClick={onOpenSuiteHome}
              title="Suite Home"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-white hover:text-indigo-700"
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Tablet / Desktop Prominent Global Search Bar (md:+) */}
      <button
        type="button"
        data-testid="header-search-btn"
        onClick={onOpenGlobalSearch}
        className="hidden max-w-sm flex-1 items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 md:flex"
        title="Global Search & Go-To (Ctrl+K or Alt+G)"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t(lang, 'searchPlaceholder')}</span>
        </span>
        <span data-recording-hide="true" className="hidden rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-500 lg:inline">
          Alt+G
        </span>
      </button>

      {/* Right Action Cluster (Zero Right-Edge Clipping on 360px-390px Phones!) */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Compact Mobile Search Icon Button (< md) */}
        <button
          type="button"
          data-testid="mobile-header-search-btn"
          onClick={onOpenGlobalSearch}
          aria-label="Search bills, khata, stock, or screens"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100 md:hidden"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Live Online / Offline Status Pill (Always compact on phone when Offline/Pending; full on sm:+) */}
        <button
          type="button"
          data-testid="network-status-badge"
          onClick={handleStatusBadgeTap}
          data-compact-touch="true"
          title={isOnline ? 'Connected — orders auto-sync when online' : 'Offline — orders saved safely on this device'}
          className={`${
            !isOnline || pendingCount > 0 ? 'inline-flex' : 'hidden sm:inline-flex'
          } items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
            isOnline
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-amber-300 bg-amber-100 text-amber-900'
          }`}
        >
          {isOnline ? <Wifi className="h-3 w-3 shrink-0" /> : <WifiOff className="h-3 w-3 shrink-0" />}
          <span>{isOnline ? 'Online' : 'Offline'}</span>
          {pendingCount > 0 && (
            <span
              data-testid="pending-items-badge"
              className="ml-0.5 rounded-full bg-amber-600 px-1.5 py-0.5 text-[9px] font-bold text-white"
            >
              {pendingCount} pending
            </span>
          )}
        </button>

        {/* Conflict Indicator Pill ("Needs Attention") */}
        {offlineConflictCount > 0 && (
          <button
            type="button"
            data-testid="header-needs-attention-badge"
            data-compact-touch="true"
            onClick={() => onOpenOfflineOrders?.()}
            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100"
            title="Offline orders need attention due to stock conflict"
          >
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span className="hidden sm:inline">{offlineConflictCount} needs attention</span>
            <span className="sm:hidden">{offlineConflictCount}</span>
          </button>
        )}

        {/* Hidden QA Test Control */}
        {hiddenTestOfflineUnlocked && (
          <button
            type="button"
            data-testid="hidden-test-offline-toggle"
            data-compact-touch="true"
            onClick={() => onToggleTestOffline?.(!testOfflineOverride)}
            className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
              testOfflineOverride
                ? 'border-rose-300 bg-rose-600 text-white'
                : 'border-slate-300 bg-slate-100 text-slate-700'
            }`}
          >
            {testOfflineOverride ? 'QA: Forced Offline' : 'QA: Force Offline'}
          </button>
        )}

        {/* Owner-Only Spark Free-Tier Daily Reads Indicator (lg:+) */}
        {showReadsBadge && (
          <span
            data-testid="spark-daily-reads-badge"
            data-recording-hide="true"
            title={`Estimated Firestore reads today (${dailyReads.date}): ${dailyReads.reads.toLocaleString('en-IN')} of ${dailyReads.limit.toLocaleString('en-IN')} Spark free daily quota (${dailyReads.percentUsed}%)`}
            className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold lg:inline-flex ${readsTone}`}
          >
            <Activity className="h-3 w-3 shrink-0" />
            <span>Reads: {dailyReads.reads.toLocaleString('en-IN')} / 50k</span>
          </span>
        )}

        {vendorOriginSession && !isSuperAdmin && (
          <button
            type="button"
            onClick={onReturnToVendor}
            className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
          >
            ← Vendor
          </button>
        )}

        {/* Phase 60: Single Unified Status Dot (Network, Sync, Printer & Unsynced Bills) */}
        <UnifiedStatusDot
          lang={lang}
          isOnline={isOnline}
          syncStatus={syncStatus}
          unsyncedBillsCount={pendingCount}
          onSyncNow={onOpenOfflineOrders}
        />

        {/* Alerts Bell (In-bounds badge so it never clips off screen!) */}
        <button
          type="button"
          data-testid="header-alerts-btn"
          onClick={onOpenAlerts}
          className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 md:h-9 md:w-9"
          title="Smart Operational Alerts Center"
          aria-label="Operational Alerts"
        >
          <Bell className="h-4 w-4 text-indigo-600" />
          {alertsCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
              {alertsCount}
            </span>
          )}
        </button>

        {/* Compact Profile Popover Trigger */}
        <div ref={profileContainerRef} className="relative">
          <button
            type="button"
            data-testid="header-profile-btn"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 md:h-9"
            aria-label="User Profile & Preferences"
          >
            <UserCircle2 className="h-4 w-4 text-indigo-600" />
            <span className="hidden max-w-[90px] truncate md:inline">{user.displayName}</span>
            <span
              className={`h-2 w-2 rounded-full ${
                syncStatus === 'CLOUD_LIVE'
                  ? 'bg-emerald-500'
                  : syncStatus === 'SYNC_ERROR'
                    ? 'bg-rose-500'
                    : syncStatus === 'CLOUD_SYNCING'
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
              }`}
            />
          </button>

          {profileMenuOpen && (
            <div data-testid="header-profile-dropdown" className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl space-y-3 text-xs z-50">
              <div className="border-b border-slate-100 pb-2.5">
                <p className="font-bold text-slate-900">{user.displayName}</p>
                <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {ROLE_LABELS[user.role]}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
                    {syncStatus === 'DEMO_LOCAL' ? (
                      <><HardDrive className="h-3 w-3" /> Local</>
                    ) : (
                      <><Cloud className="h-3 w-3 text-emerald-600" /> {syncStatus === 'CLOUD_LIVE' ? 'Live Sync' : syncStatus === 'SYNC_ERROR' ? 'Sync Error' : 'Syncing'}</>
                    )}
                  </span>
                </div>
                {showReadsBadge && (
                  <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                    Daily Reads Used: <strong>{dailyReads.reads.toLocaleString('en-IN')} / 50,000</strong> ({dailyReads.percentUsed}%)
                  </div>
                )}
              </div>

              {canToggleSimpleMode && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <Sliders className="h-3.5 w-3.5 text-indigo-600" />
                    <span className="font-semibold text-slate-700">
                      {simpleMode ? 'Simple Mode' : 'Advanced Mode'}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-compact-touch="true"
                    onClick={() => onToggleSimpleMode?.()}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-700"
                  >
                    {simpleMode ? 'Advanced' : 'Simple'}
                  </button>
                </div>
              )}

              {demoMode && !demoVendorMode && (
                <div className="space-y-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Distributor Role Preview (Customer View)
                    </label>
                    <select
                      aria-label="Switch Demo Role"
                      value={user.role}
                      onChange={(e) => onSwitchDemoRole(e.target.value as UserRole)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
                    >
                      {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  </div>
                  {vendorOriginSession && (
                    <button
                      type="button"
                      onClick={() => {
                        onReturnToVendor();
                        setProfileMenuOpen(false);
                      }}
                      className="min-h-[40px] w-full rounded-lg bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      ← Return to Vendor Console
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block font-medium text-slate-600">{t(lang, 'languageLabel')}</span>
                <div data-testid="header-language-switcher" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  {([
                    ['en', 'English'],
                    ['hinglish', 'हिंग्लिश']
                  ] as const).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      data-compact-touch="true"
                      data-testid={`header-lang-${code}`}
                      onClick={() => onChangeLang(code)}
                      className={`min-h-[40px] rounded-lg py-2 text-xs font-bold transition ${lang === code ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-2.5">
                {isOwnerLevelRole(user.role) && !practiceMode && onStartPracticeMode && (
                  <button
                    type="button"
                    onClick={() => { onStartPracticeMode(); setProfileMenuOpen(false); }}
                    className="flex items-center gap-2 rounded-lg bg-indigo-50 px-2.5 py-2 text-left font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    {t(lang, 'startPracticeModeBtn')}
                  </button>
                )}
                {practiceMode && onWipePracticeMode && (
                  <button
                    type="button"
                    onClick={() => { onWipePracticeMode(); setProfileMenuOpen(false); }}
                    className="flex items-center gap-2 rounded-lg bg-rose-50 px-2.5 py-2 text-left font-bold text-rose-700 hover:bg-rose-100"
                  >
                    {t(lang, 'wipePracticeDataBtn')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { onOpenHelp(); setProfileMenuOpen(false); }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-100"
                >
                  <HelpCircle className="h-4 w-4 text-indigo-600" /> Indexed Help Center
                </button>
                <button
                  type="button"
                  data-testid="header-signout-btn"
                  onClick={onRequestLogout}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" /> {t(lang, 'signOut')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
