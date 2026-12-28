import type {
  PlatformCommercialConfig,
  TenantOrganisation,
  VendorChangeLog,
  VendorChangeTargetType,
  VendorSupportTicket
} from '../types/domain';
import { APP_VERSION_INFO } from './appVersion';
import { getIstDateIso } from './istDate';
import { computeFairUseGuardSummary } from './vendorRedesignEngine';
import { buildVendorSiteTelemetryRows } from './vendorSiteTelemetry';

export interface VendorEnvironmentMeta {
  mode: 'DEMO' | 'LIVE';
  tone: 'amber' | 'emerald';
  badgeEn: string;
  badgeHinglish: string;
  titleEn: string;
  titleHinglish: string;
  descriptionEn: string;
  descriptionHinglish: string;
}

export function buildVendorEnvironmentMeta(demoMode: boolean): VendorEnvironmentMeta {
  if (demoMode) {
    return {
      mode: 'DEMO',
      tone: 'amber',
      badgeEn: 'DEMO DATA — PRACTICE ONLY',
      badgeHinglish: 'डेमो डेटा — केवल अभ्यास के लिए',
      titleEn: 'Demonstration Mode Active (Sample Shops & Sample Revenue)',
      titleHinglish: 'डेमो मोड चालू है (सैंपल दुकानें और सैंपल आय)',
      descriptionEn:
        'You are viewing practice data. Buttons, plans, and changes tested here stay local and NEVER affect real customer shops in Firebase.',
      descriptionHinglish:
        'आप अभी अभ्यास का सैंपल डेटा देख रहे हैं। यहाँ किए गए बदलाव असली ग्राहकों या Firebase पर कोई असर नहीं डालते।'
    };
  }
  return {
    mode: 'LIVE',
    tone: 'emerald',
    badgeEn: 'LIVE PRODUCTION — REAL CUSTOMERS',
    badgeHinglish: 'लाइव प्रोडक्शन — असली ग्राहक डेटा',
    titleEn: 'Live Cloud Data Connected (Firebase Verified)',
    titleHinglish: 'लाइव क्लाउड डेटा जुड़ा है (Firebase सत्यापित)',
    descriptionEn:
      'Every change here updates real shop accounts in Firebase immediately. Risky actions require confirmation with a reason and support 10-minute Undo.',
    descriptionHinglish:
      'यहाँ किया गया हर बदलाव असली दुकानों पर तुरंत लागू होता है। संवेदनशील बदलावों के लिए कारण के साथ पुष्टि और 10-मिनट Undo सुरक्षित है।'
  };
}

export interface VendorSystemHealthReport {
  overallStatus: 'HEALTHY' | 'ATTENTION' | 'CRITICAL';
  sparkReadsToday: number;
  sparkWritesToday: number;
  sparkReadPercent: number;
  sparkWritePercent: number;
  sparkStatus: 'SAFE' | 'WARNING_70' | 'CRITICAL_90';
  totalTenants: number;
  activeTenants: number;
  suspendedTenants: number;
  totalSyncErrors: number;
  totalUnsyncedBills: number;
  crossSiteTillConflicts: number;
  outdatedTenantsCount: number;
  openCriticalTicketsCount: number;
  pendingApprovalsCount: number;
  maintenanceMode: boolean;
  publicSignupsOpen: boolean;
  scheduledMaintenanceActive: boolean;
  latestVersion: string;
  actionItemsEn: string[];
  actionItemsHinglish: string[];
}

function extractMajorNumber(ver?: string): number {
  if (!ver) return 0;
  const m = ver.replace(/^v/i, '').match(/^(\d+)/);
  return m ? Number.parseInt(m[1], 10) : 0;
}

export function computeVendorSystemHealth(input: {
  organisations: TenantOrganisation[];
  platformConfig: PlatformCommercialConfig;
  tickets?: VendorSupportTicket[];
  todayIso?: string;
}): VendorSystemHealthReport {
  const todayIso = input.todayIso || getIstDateIso();
  const latestVersion = input.platformConfig.latestAppVersion || APP_VERSION_INFO.version;
  const latestMaj = extractMajorNumber(latestVersion);
  const fairUse = computeFairUseGuardSummary(input.organisations, todayIso);
  const telemetryRows = buildVendorSiteTelemetryRows(input.organisations);

  let totalSyncErrors = 0;
  let totalUnsyncedBills = 0;
  let outdatedTenantsCount = 0;
  let activeTenants = 0;
  let suspendedTenants = 0;

  for (const org of input.organisations) {
    if (org.status === 'SUSPENDED') suspendedTenants += 1;
    else activeTenants += 1;
    totalSyncErrors += Math.max(0, org.syncErrorCount ?? 0);
    totalUnsyncedBills += Math.max(0, org.unsyncedBillsCount ?? 0);

    const vers = [
      org.appVersion,
      org.siteActivity?.appVersionBySite?.distributionflow,
      org.siteActivity?.appVersionBySite?.retailflow
    ].filter(Boolean) as string[];
    const bestMaj = vers.length > 0 ? Math.max(...vers.map(extractMajorNumber)) : latestMaj;
    if (latestMaj - bestMaj >= 2) {
      outdatedTenantsCount += 1;
    }
  }

  const crossSiteTillConflicts = telemetryRows.reduce((s, r) => s + r.crossSiteTillConflictsCount, 0);
  const openCriticalTicketsCount = (input.tickets ?? []).filter(
    (t) => t.status !== 'RESOLVED' && (t.priority === 'CRITICAL' || t.priority === 'HIGH')
  ).length;
  const pendingApprovalsCount = (input.platformConfig.pendingSecondAdminApprovals ?? []).filter(
    (a) => a.status === 'PENDING'
  ).length;
  const maintenanceMode = Boolean(input.platformConfig.maintenanceMode);
  const publicSignupsOpen = input.platformConfig.allowPublicSignups !== false;
  const scheduledMaintenanceActive = Boolean(input.platformConfig.scheduledMaintenance?.active);

  const actionItemsEn: string[] = [];
  const actionItemsHinglish: string[] = [];

  if (fairUse.projectStatus === 'CRITICAL_90') {
    actionItemsEn.push(`Firebase Spark free quota is at ${fairUse.projectReadPercent}% reads / ${fairUse.projectWritePercent}% writes — tighten per-shop daily limits.`);
    actionItemsHinglish.push(`Firebase Spark मुफ़्त कोटा ${fairUse.projectReadPercent}% रीड / ${fairUse.projectWritePercent}% राइट पर है — प्रति-दुकान दैनिक सीमा कम करें।`);
  } else if (fairUse.projectStatus === 'WARNING_70') {
    actionItemsEn.push(`Spark free quota crossed 70% (${fairUse.projectReadPercent}% reads) — monitor heavy-usage shops.`);
    actionItemsHinglish.push(`Spark मुफ़्त कोटा 70% से ऊपर है (${fairUse.projectReadPercent}% रीड) — अधिक उपयोग वाली दुकानों पर नज़र रखें।`);
  }

  if (totalSyncErrors > 0 || crossSiteTillConflicts > 0) {
    actionItemsEn.push(`${totalSyncErrors} sync error(s) and ${crossSiteTillConflicts} cross-site till conflict(s) detected — open Customer 360° to assist.`);
    actionItemsHinglish.push(`${totalSyncErrors} sync एरर और ${crossSiteTillConflicts} Till वेबसाइट टकराव मिले — मदद के लिए Customer 360° खोलें।`);
  }

  if (outdatedTenantsCount > 0) {
    actionItemsEn.push(`${outdatedTenantsCount} shop(s) are 2+ versions behind ${latestVersion} — send an update notice.`);
    actionItemsHinglish.push(`${outdatedTenantsCount} दुकानें नए वर्ज़न ${latestVersion} से पीछे हैं — अपडेट सूचना भेजें।`);
  }

  if (pendingApprovalsCount > 0) {
    actionItemsEn.push(`${pendingApprovalsCount} high-risk change(s) waiting for Second Vendor-Admin Approval.`);
    actionItemsHinglish.push(`${pendingApprovalsCount} उच्च-जोखिम बदलाव दूसरे Vendor Admin की मंज़ूरी के लिए लंबित हैं।`);
  }

  if (maintenanceMode) {
    actionItemsEn.push('Maintenance Mode is currently ON — customer writes are paused.');
    actionItemsHinglish.push('मेंटेनेंस मोड अभी चालू है — ग्राहकों का क्लाउड अपडेट रुका हुआ है।');
  }

  if (actionItemsEn.length === 0) {
    actionItemsEn.push('All systems are green — Spark quota, sync queues, and shop app versions look healthy.');
    actionItemsHinglish.push('सभी सिस्टम हरे और स्वस्थ हैं — Spark कोटा, sync और ऐप वर्ज़न सही चल रहे हैं।');
  }

  const overallStatus: VendorSystemHealthReport['overallStatus'] =
    fairUse.projectStatus === 'CRITICAL_90' ||
    maintenanceMode ||
    totalSyncErrors >= 5 ||
    crossSiteTillConflicts > 0
      ? 'CRITICAL'
      : fairUse.projectStatus === 'WARNING_70' ||
          totalSyncErrors > 0 ||
          totalUnsyncedBills >= 10 ||
          outdatedTenantsCount > 0 ||
          openCriticalTicketsCount > 0 ||
          pendingApprovalsCount > 0
        ? 'ATTENTION'
        : 'HEALTHY';

  return {
    overallStatus,
    sparkReadsToday: fairUse.totalReadsToday,
    sparkWritesToday: fairUse.totalWritesToday,
    sparkReadPercent: fairUse.projectReadPercent,
    sparkWritePercent: fairUse.projectWritePercent,
    sparkStatus: fairUse.projectStatus,
    totalTenants: input.organisations.length,
    activeTenants,
    suspendedTenants,
    totalSyncErrors,
    totalUnsyncedBills,
    crossSiteTillConflicts,
    outdatedTenantsCount,
    openCriticalTicketsCount,
    pendingApprovalsCount,
    maintenanceMode,
    publicSignupsOpen,
    scheduledMaintenanceActive,
    latestVersion,
    actionItemsEn,
    actionItemsHinglish
  };
}

// ===== SAFE CONFIRMATION HELPERS (QUICK REASONS FOR TABLET TOUCH USAGE) =====

export interface QuickReasonChip {
  id: string;
  en: string;
  hinglish: string;
}

export const SENSITIVE_ACTION_QUICK_REASONS: readonly QuickReasonChip[] = [
  { id: 'payment_overdue', en: 'Subscription payment overdue after reminder', hinglish: 'रिमाइंडर के बाद भी पेमेंट बकाया' },
  { id: 'customer_request', en: 'Requested directly by shop owner on phone/WhatsApp', hinglish: 'दुकान मालिक ने फ़ोन/WhatsApp पर अनुरोध किया' },
  { id: 'key_mistake', en: 'Key issued in error — replacing with correct plan', hinglish: 'गलत की जारी हुई — सही प्लान से बदल रहे हैं' },
  { id: 'scheduled_update', en: 'Scheduled commercial or platform maintenance update', hinglish: 'निर्धारित कमर्शियल या प्लेटफॉर्म अपडेट' },
  { id: 'pilot_sync', en: 'Pilot shop onboarding & entitlements verification', hinglish: 'पायलट दुकान सेटअप और अधिकार मिलान' }
];

export function validateSafeConfirmationInput(input: {
  reason: string;
  requireDoubleCheck: boolean;
  doubleChecked: boolean;
}): { ok: true; cleanReason: string } | { ok: false; errorEn: string; errorHinglish: string } {
  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return {
      ok: false,
      errorEn: 'Please tap a quick reason or type at least 5 characters for the Audit History.',
      errorHinglish: 'कृपया ऑडिट इतिहास के लिए कोई कारण चुनें या कम से कम 5 अक्षर लिखें।'
    };
  }
  if (input.requireDoubleCheck && !input.doubleChecked) {
    return {
      ok: false,
      errorEn: 'Please tick the safety confirmation checkbox before continuing.',
      errorHinglish: 'आगे बढ़ने से पहले कृपया सुरक्षा पुष्टि बॉक्स पर टिक करें।'
    };
  }
  return { ok: true, cleanReason };
}

// ===== AUDIT HISTORY FILTERING & CSV EXPORT =====

export type AuditHistoryCategoryFilter = 'ALL' | 'CUSTOMERS' | 'PLANS_KEYS' | 'PLATFORM' | 'APPROVALS';

const CATEGORY_TARGETS: Record<Exclude<AuditHistoryCategoryFilter, 'ALL'>, readonly VendorChangeTargetType[]> = {
  CUSTOMERS: ['TENANT_MODULE', 'TENANT_QUOTA', 'TENANT_STATUS', 'TRIAL_GRANT', 'UPSELL_TRIAL', 'CUSTOMER_TYPE', 'FAIR_USE'],
  PLANS_KEYS: ['PLAN', 'ADDON', 'BILLING_INVOICE', 'BULK_APPLY'],
  PLATFORM: ['RELEASE_CHANNEL', 'ROLLOUT_LIST', 'ANNOUNCEMENT', 'MAINTENANCE', 'SUPPORT_PREVIEW', 'MODULE_REQUEST'],
  APPROVALS: ['SECOND_ADMIN_APPROVAL']
};

export function filterVendorAuditHistory(
  logs: readonly VendorChangeLog[],
  filters: { query?: string; category?: AuditHistoryCategoryFilter }
): VendorChangeLog[] {
  const cat = filters.category || 'ALL';
  const q = (filters.query || '').trim().toLowerCase();
  return logs.filter((log) => {
    if (cat !== 'ALL' && !CATEGORY_TARGETS[cat].includes(log.targetType)) {
      return false;
    }
    if (!q) return true;
    return `${log.targetName} ${log.targetType} ${log.field} ${log.oldValue} ${log.newValue} ${log.reason} ${log.actorName}`
      .toLowerCase()
      .includes(q);
  });
}

function csvEscape(v: string): string {
  const safe = (v || '').replace(/"/g, '""');
  return `"${safe}"`;
}

export function buildVendorAuditHistoryCsv(logs: readonly VendorChangeLog[]): string {
  const header = ['Timestamp (IST)', 'Actor', 'Role', 'Category', 'Target', 'Field', 'Old Value', 'New Value', 'Reason'].join(',');
  const rows = logs.map((l) =>
    [
      l.timestamp,
      l.actorName,
      l.actorRole,
      l.targetType,
      l.targetName,
      l.field,
      l.oldValue,
      l.newValue,
      l.reason
    ]
      .map(csvEscape)
      .join(',')
  );
  return [header, ...rows].join('\n');
}
