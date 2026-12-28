import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  History,
  RefreshCw,
  Search,
  Server,
  Smartphone
} from 'lucide-react';
import type {
  AppLanguage,
  PlatformCommercialConfig,
  TenantOrganisation,
  VendorChangeLog,
  VendorSupportTicket
} from '../types/domain';
import { vText } from '../lib/vendorRedesignEngine';
import {
  buildVendorAuditHistoryCsv,
  computeVendorSystemHealth,
  filterVendorAuditHistory,
  type AuditHistoryCategoryFilter
} from '../lib/vendorSystemHealthEngine';
import { VirtualList } from './VirtualList';

interface Props {
  lang: AppLanguage;
  demoMode: boolean;
  organisations: TenantOrganisation[];
  platformConfig: PlatformCommercialConfig;
  tickets: VendorSupportTicket[];
  changeLogs: VendorChangeLog[];
  onNotify: (msg: string) => void;
}

export const VendorSystemHealthAndAuditPanel: React.FC<Props> = ({
  lang,
  demoMode,
  organisations,
  platformConfig,
  tickets,
  changeLogs,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [auditQuery, setAuditQuery] = useState('');
  const [auditCategory, setAuditCategory] = useState<AuditHistoryCategoryFilter>('ALL');

  const health = useMemo(
    () => computeVendorSystemHealth({ organisations, platformConfig, tickets }),
    [organisations, platformConfig, tickets]
  );

  const filteredLogs = useMemo(
    () => filterVendorAuditHistory(changeLogs, { query: auditQuery, category: auditCategory }),
    [changeLogs, auditQuery, auditCategory]
  );

  const handleExportAuditCsv = () => {
    const csv = buildVendorAuditHistoryCsv(filteredLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendor-audit-history-${demoMode ? 'demo' : 'live'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(vText(lang, 'Exported Vendor Audit History CSV.', 'Vendor ऑडिट इतिहास CSV डाउनलोड हो गया।'));
  };

  const statusTone =
    health.overallStatus === 'CRITICAL'
      ? 'border-rose-300 bg-rose-50 text-rose-950'
      : health.overallStatus === 'ATTENTION'
        ? 'border-amber-300 bg-amber-50 text-amber-950'
        : 'border-emerald-300 bg-emerald-50 text-emerald-950';

  const statusBadge =
    health.overallStatus === 'CRITICAL'
      ? vText(lang, 'ACTION REQUIRED', 'तुरंत कार्रवाई ज़रूरी')
      : health.overallStatus === 'ATTENTION'
        ? vText(lang, 'NEEDS ATTENTION', 'ध्यान दें')
        : vText(lang, 'ALL SYSTEMS HEALTHY', 'सभी सिस्टम स्वस्थ');

  return (
    <div data-testid="vendor-system-health-and-audit" className="space-y-4 text-xs">
      {/* System Health Overview */}
      <div data-testid="vendor-system-health-card" className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-indigo-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(lang, 'System Health Overview', 'सिस्टम हेल्थ सारांश')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {vText(
                  lang,
                  'Live check of free Firebase Spark quota, sync reliability, app versions & platform switches.',
                  'मुफ़्त Firebase Spark कोटा, sync स्थिति, ऐप वर्ज़न और प्लेटफॉर्म स्विच की सीधी जाँच।'
                )}
              </p>
            </div>
          </div>
          <span
            data-testid="system-health-overall-badge"
            className={`rounded-full border px-3 py-1 font-black ${statusTone}`}
          >
            {statusBadge}
          </span>
        </div>

        {/* 4 Tablet-Friendly Health Metric Cards */}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p className="flex items-center gap-1 font-bold text-slate-600">
              <Database className="h-3.5 w-3.5 text-indigo-700" />
              <span>{vText(lang, 'Spark Free Quota', 'Spark मुफ़्त कोटा')}</span>
            </p>
            <p className="text-base font-black text-slate-900">
              {health.sparkReadPercent}% / {health.sparkWritePercent}%
            </p>
            <p className="text-[10px] font-semibold text-slate-500">
              {vText(lang, 'Reads / Writes today', 'आज के रीड्स / राइट्स')}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p className="flex items-center gap-1 font-bold text-slate-600">
              <RefreshCw className="h-3.5 w-3.5 text-amber-700" />
              <span>{vText(lang, 'Sync & Till Health', 'Sync व Till स्थिति')}</span>
            </p>
            <p className="text-base font-black text-slate-900">
              {health.totalSyncErrors} / {health.totalUnsyncedBills}
            </p>
            <p className="text-[10px] font-semibold text-slate-500">
              {vText(
                lang,
                `Errors / Unsynced • ${health.crossSiteTillConflicts} conflict(s)`,
                `एरर / बाकी बिल • ${health.crossSiteTillConflicts} टकराव`
              )}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p className="flex items-center gap-1 font-bold text-slate-600">
              <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
              <span>{vText(lang, 'App Versions', 'ऐप वर्ज़न')}</span>
            </p>
            <p className="text-base font-black text-slate-900">
              {health.outdatedTenantsCount} / {health.totalTenants}
            </p>
            <p className="text-[10px] font-semibold text-slate-500">
              {vText(lang, 'Shops behind latest build', 'पुराने वर्ज़न पर चल रहीं दुकानें')}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p className="flex items-center gap-1 font-bold text-slate-600">
              <Server className="h-3.5 w-3.5 text-slate-700" />
              <span>{vText(lang, 'Platform Mode', 'प्लेटफॉर्म स्थिति')}</span>
            </p>
            <p className="text-base font-black text-slate-900">
              {health.maintenanceMode
                ? vText(lang, 'Maintenance', 'मेंटेनेंस')
                : vText(lang, 'Online', 'ऑनलाइन')}
            </p>
            <p className="text-[10px] font-semibold text-slate-500">
              {health.publicSignupsOpen
                ? vText(lang, 'Signups Open', 'नए साइनअप चालू')
                : vText(lang, 'Signups Paused', 'नए साइनअप बंद')}
            </p>
          </div>
        </div>

        {/* Actionable Recommendations */}
        <div className="space-y-1.5">
          {(isHi ? health.actionItemsHinglish : health.actionItemsEn).map((item, idx) => (
            <p
              key={idx}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold ${statusTone}`}
            >
              {health.overallStatus === 'HEALTHY' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{item}</span>
            </p>
          ))}
        </div>
      </div>

      {/* Searchable, Filterable Audit History Timeline */}
      <div data-testid="vendor-audit-history-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-indigo-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(
                  lang,
                  `Sensitive Action Audit History (${filteredLogs.length})`,
                  `संवेदनशील बदलावों का ऑडिट इतिहास (${filteredLogs.length})`
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                {vText(
                  lang,
                  'Append-only trail of suspensions, plan updates, key revocations & platform changes.',
                  'निलंबन, प्लान बदलाव, की रद्द करने और प्लेटफॉर्म सेटिंग्स का स्थायी रिकॉर्ड।'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="vendor-audit-export-csv-btn"
            onClick={handleExportAuditCsv}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-bold text-slate-800 hover:bg-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>{vText(lang, 'Export Audit CSV', 'ऑडिट CSV डाउनलोड')}</span>
          </button>
        </div>

        {/* Search + Category Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              data-testid="vendor-audit-search-input"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder={vText(lang, 'Search by shop, admin, field, or reason...', 'दुकान, एडमिन या कारण से खोजें...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-base focus:border-indigo-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {([
              ['ALL', vText(lang, 'All', 'सभी')],
              ['CUSTOMERS', vText(lang, 'Customers', 'ग्राहक')],
              ['PLANS_KEYS', vText(lang, 'Plans & Keys', 'प्लान व की')],
              ['PLATFORM', vText(lang, 'Platform', 'प्लेटफॉर्म')],
              ['APPROVALS', vText(lang, 'Approvals', 'मंज़ूरी')]
            ] as const).map(([catId, catLbl]) => (
              <button
                key={catId}
                type="button"
                data-testid={`vendor-audit-cat-${catId}`}
                onClick={() => setAuditCategory(catId)}
                className={`min-h-[40px] rounded-xl border px-3 py-1 text-xs font-bold ${
                  auditCategory === catId
                    ? 'border-indigo-700 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {catLbl}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center font-semibold text-slate-500">
            {vText(
              lang,
              'No sensitive actions recorded yet in this view. Every confirmed change will appear here automatically.',
              'अभी कोई संवेदनशील बदलाव दर्ज नहीं है। हर पुष्टि किया गया बदलाव यहाँ अपने-आप दिखेगा।'
            )}
          </p>
        ) : (
          <VirtualList
            testId="vendor-audit-history-virtual-list"
            items={filteredLogs}
            itemHeightPx={82}
            containerHeightPx={Math.min(320, Math.max(92, filteredLogs.length * 82))}
            getKey={(l) => l.id}
            renderItem={(l) => (
              <div className="flex h-[76px] flex-col justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-extrabold text-slate-900">
                    {l.targetName} • {l.field}
                  </p>
                  <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-900">
                    {l.targetType}
                  </span>
                </div>
                <p className="truncate text-[11px] font-semibold text-slate-700">
                  {l.oldValue} → {l.newValue} • {l.reason}
                </p>
                <p className="truncate text-[10px] text-slate-500">
                  {l.actorName} ({l.actorRole}) • {l.timestamp.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
            )}
          />
        )}
      </div>
    </div>
  );
};
