import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bDataMode,
  B2bMarketplaceDocCategory,
  B2bMarketplaceDocFileKind,
  B2bMarketplaceDocument,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  createB2bMarketplaceDocument,
  describeMarketplaceDocCategory,
  formatIstTimestampBadge,
  isMarketplaceDocExpired,
  listVisibleMarketplaceDocsForRetailer,
  loadLocalB2bMarketplaceDocsStore,
  prepareMarketplaceFileUpload,
  saveLocalB2bMarketplaceDocsStore,
  triggerFastMarketplaceDownload,
  type B2bLocalMarketplaceDocsStore
} from '../../lib/b2bMarketplaceDocsEngine';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { getIstDateTimeIso } from '../../lib/istDate';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { loadDistributorRetailerGroups, openB2bDocumentInNewTab } from '../../lib/b2bWorkflowEnhancementsEngine';

interface Props {
  role: 'DISTRIBUTOR' | 'RETAILER';
  user: UserProfile;
  businessName?: string;
  connections: readonly B2bBusinessConnection[];
  lang: AppLanguage;
  demoMode?: boolean;
  docsOverride?: readonly B2bMarketplaceDocument[];
  onNotify?: (msg: string) => void;
}

const DOCS_PAGE_SIZE = 12;

export const B2bMarketplaceDocsPanel: React.FC<Props> = ({
  role,
  user,
  businessName,
  connections,
  lang,
  demoMode = false,
  docsOverride,
  onNotify
}) => {
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [store, setStore] = useState<B2bLocalMarketplaceDocsStore>(() =>
    docsOverride ? { documents: [...docsOverride] } : loadLocalB2bMarketplaceDocsStore(dataMode)
  );
  const [category, setCategory] = useState<B2bMarketplaceDocCategory>('CATALOGUE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expiresAtIso, setExpiresAtIso] = useState('');
  const [scope, setScope] = useState<'ALL_RETAILERS' | 'RETAILER_SPECIFIC' | 'RETAILER_GROUP'>('ALL_RETAILERS');
  const [targetRetailerId, setTargetRetailerId] = useState('');
  const [targetGroupId, setTargetGroupId] = useState('');
  const distributorGroups = useMemo(() => (role === 'DISTRIBUTOR' ? loadDistributorRetailerGroups(dataMode, user.tenantId) : []), [role, dataMode, user.tenantId]);
  const [stagedFile, setStagedFile] = useState<{
    fileName: string;
    fileKind: B2bMarketplaceDocFileKind;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
    contentHash: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<B2bMarketplaceDocCategory | 'ALL'>('ALL');
  const [filterDist, setFilterDist] = useState<string>('ALL');
  const [visibleLimit, setVisibleLimit] = useState<number>(DOCS_PAGE_SIZE);
  const [previewDoc, setPreviewDoc] = useState<B2bMarketplaceDocument | null>(null);
  const [reconnectTick, setReconnectTick] = useState(0);
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({
    status: demoMode ? 'DEMO_SANDBOX' : typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE' : 'CONNECTING',
    messageEn: demoMode ? 'Practice files isolated from LIVE cloud.' : 'Connecting to shared Pic / PDF / Excel library...',
    messageHinglish: demoMode ? 'अभ्यास फ़ाइलें असली लाइव डेटा से अलग हैं।' : 'फ़ोटो / PDF / Excel लाइब्रेरी से जुड़ रहा है...'
  }));

  const activeConnectedRetailers = useMemo(
    () => connections.filter((c) => c.distributorTenantId === user.tenantId && c.status === 'ACTIVE'),
    [connections, user.tenantId]
  );

  const activeConnectedDistributorIds = useMemo(
    () =>
      role === 'DISTRIBUTOR'
        ? [user.tenantId]
        : connections
            .filter((c) => c.retailerTenantId === user.tenantId && c.status === 'ACTIVE')
            .map((c) => c.distributorTenantId),
    [role, user.tenantId, connections]
  );
  const distIdsKey = activeConnectedDistributorIds.join('|');

  useEffect(() => {
    if (typeof window === 'undefined' || dataMode !== 'LIVE') return;
    const onOff = () =>
      setCloudBanner((prev) => ({
        ...prev,
        status: 'OFFLINE',
        isStale: true,
        messageEn: 'Internet disconnected — new uploads paused and displayed files may be outdated.',
        messageHinglish: 'इंटरनेट बंद है — नया अपलोड रुका है और दिख रही फ़ाइलें पुरानी हो सकती हैं।'
      }));
    const onOn = () => setReconnectTick((t) => t + 1);
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);
    return () => {
      window.removeEventListener('offline', onOff);
      window.removeEventListener('online', onOn);
    };
  }, [dataMode]);

  useEffect(() => {
    if (docsOverride) {
      setStore({ documents: [...docsOverride] });
      return;
    }
    if (dataMode !== 'LIVE' || activeConnectedDistributorIds.length === 0) return;
    let active = true;
    let unsub: (() => void) | null = null;
    setCloudBanner((prev) => ({
      ...prev,
      status: typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE' : 'CONNECTING',
      messageEn: 'Syncing live marketplace catalogues, price lists & schemes...',
      messageHinglish: 'लाइव सामान, रेट और ऑफ़र फ़ाइलें सिंक हो रही हैं...'
    }));
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      unsub = mod.subscribeB2bMarketplaceDocsForDistributors(
        activeConnectedDistributorIds,
        user.tenantId,
        (rows) => {
          setStore({ documents: rows });
          saveLocalB2bMarketplaceDocsStore(dataMode, { documents: rows });
          setCloudBanner({
            status: 'CLOUD_SYNCHRONISED',
            isStale: false,
            lastConfirmedAtIst: getIstDateTimeIso(),
            messageEn: `${rows.length} live marketplace file(s) synced.`,
            messageHinglish: `${rows.length} लाइव फ़ाइलें सिंक हुईं।`
          });
        },
        role,
        (err) => {
          setCloudBanner((prev) => ({
            ...prev,
            status: 'SYNC_FAILED',
            isStale: true,
            messageEn: `Live file sync failed: ${err.message}`,
            messageHinglish: `लाइव फ़ाइल सिंक विफल: ${err.message}`
          }));
          setRetryCloudAction(() => () => setReconnectTick((t) => t + 1));
        }
      );
    });
    return () => { active = false; unsub?.(); };
  }, [dataMode, distIdsKey, user.tenantId, docsOverride, role, reconnectTick]);

  const persistStore = (next: B2bLocalMarketplaceDocsStore) => {
    setStore(next);
    saveLocalB2bMarketplaceDocsStore(dataMode, next);
  };

  const visibleDocs = useMemo(() => {
    if (role === 'DISTRIBUTOR') {
      return store.documents
        .filter((d) => d.active && d.distributorTenantId === user.tenantId)
        .filter((d) => filterCat === 'ALL' || d.category === filterCat)
        .sort((a, b) => (b.publishedAtIst || '').localeCompare(a.publishedAtIst || ''));
    }
    return listVisibleMarketplaceDocsForRetailer({
      retailerTenantId: user.tenantId,
      connections,
      documents: store.documents,
      categoryFilter: filterCat,
      distributorFilter: filterDist
    });
  }, [role, store.documents, user.tenantId, connections, filterCat, filterDist]);

  const paginatedDocs = useMemo(() => visibleDocs.slice(0, visibleLimit), [visibleDocs, visibleLimit]);

  const handleFilePick = async (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const prep = await prepareMarketplaceFileUpload(file);
      if (!prep.ok) {
        setErrorMsg(prep.error);
        setStagedFile(null);
        return;
      }
      setStagedFile({
        fileName: file.name,
        fileKind: prep.fileKind,
        mimeType: prep.mimeType,
        sizeBytes: prep.sizeBytes,
        dataUrl: prep.dataUrl,
        contentHash: prep.contentHash
      });
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60));
      }
    } finally {
      setUploading(false);
    }
  };

  const commitPublishDoc = async () => {
    setErrorMsg(null);
    if (!stagedFile) {
      setErrorMsg(b2bText(lang, 'Select a Photo, PDF, or Excel file first.', 'पहले फ़ोटो, PDF या Excel फ़ाइल चुनें।'));
      return;
    }
    const targetConn = activeConnectedRetailers.find((c) => c.retailerTenantId === targetRetailerId);
    const targetGroup = distributorGroups.find((g) => g.id === targetGroupId);
    const res = createB2bMarketplaceDocument({
      distributorTenantId: user.tenantId,
      distributorBusinessName: businessName || user.displayName || 'Distributor',
      category,
      title,
      description,
      fileName: stagedFile.fileName,
      fileKind: stagedFile.fileKind,
      mimeType: stagedFile.mimeType,
      sizeBytes: stagedFile.sizeBytes,
      dataUrl: stagedFile.dataUrl,
      contentHash: stagedFile.contentHash,
      expiresAtIso: expiresAtIso || undefined,
      scope,
      targetRetailerTenantId: scope === 'RETAILER_SPECIFIC' ? targetRetailerId : undefined,
      targetRetailerName: targetConn?.retailerBusinessName,
      publishedBy: user.displayName,
      dataMode,
      existingDocs: store.documents
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Publish ${res.document.title}`,
        actionLabelHinglish: `${res.document.title} प्रकाशन`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void commitPublishDoc(); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bMarketplaceDocInFirestore(res.document)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ documents: [res.document, ...store.documents.filter((d) => d.id !== res.document.id)] });
    setTitle('');
    setDescription('');
    setExpiresAtIso('');
    setStagedFile(null);
    onNotify?.(
      b2bText(
        lang,
        `Published ${res.document.fileKind} "${res.document.title}" (${formatIstTimestampBadge(res.document.publishedAtIst)}).`,
        `${res.document.fileKind} "${res.document.title}" प्रकाशित हो गया (${formatIstTimestampBadge(res.document.publishedAtIst)})।`
      )
    );
  };

  const handlePublishDoc = (e: React.FormEvent) => {
    e.preventDefault();
    void commitPublishDoc();
  };

  const handleDeleteDoc = async (docItem: B2bMarketplaceDocument) => {
    setErrorMsg(null);
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Delete ${docItem.title}`,
        actionLabelHinglish: `${docItem.title} हटाएँ`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleDeleteDoc(docItem); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).deleteB2bMarketplaceDocInFirestore(docItem)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ documents: store.documents.filter((d) => d.id !== docItem.id) });
    if (previewDoc?.id === docItem.id) setPreviewDoc(null);
    onNotify?.(b2bText(lang, `Deleted "${docItem.title}" from B2B Marketplace.`, `"${docItem.title}" B2B मार्केटप्लेस से हटा दिया गया।`));
  };

  const FileBadgeIcon: React.FC<{ kind: B2bMarketplaceDocFileKind }> = ({ kind }) =>
    kind === 'IMAGE' ? (
      <ImageIcon className="h-4 w-4 text-emerald-700 shrink-0" />
    ) : kind === 'EXCEL' ? (
      <FileSpreadsheet className="h-4 w-4 text-teal-700 shrink-0" />
    ) : (
      <FileText className="h-4 w-4 text-rose-700 shrink-0" />
    );

  return (
    <div data-testid="b2b-marketplace-docs-panel" className="min-w-0 max-w-full rounded-2xl border-2 border-cyan-200 bg-white p-4 shadow-sm space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-extrabold text-slate-900">
            {role === 'DISTRIBUTOR'
              ? b2bText(lang, 'Upload Catalogue, Price List & Offers (Photos / PDF / Excel)', 'सामान की लिस्ट, रेट लिस्ट और ऑफ़र अपलोड करें (फ़ोटो / PDF / Excel)')
              : b2bText(lang, 'Distributor Catalogues, Rate Sheets & Offers (Photos / PDF / Excel)', 'डिस्ट्रीब्यूटर की सामान लिस्ट, रेट और ऑफ़र (फ़ोटो / PDF / Excel)')}
          </h4>
          <p className="text-[11px] text-slate-500">
            {role === 'DISTRIBUTOR'
              ? b2bText(lang, 'Free Spark limits: Photos auto-compressed ≤ 240 KB • PDF/Excel ≤ 340 KB • Duplicate uploads blocked automatically.', 'मुफ़्त सीमा: फ़ोटो अपने-आप ≤ 240 KB • PDF/Excel ≤ 340 KB • डुप्लीकेट फ़ाइल अपने-आप रुकती है।')
              : b2bText(lang, 'Live rate sheets & offers from your connected distributors with exact IST date & time stamp.', 'आपके जुड़े डिस्ट्रीब्यूटर की ताज़ा रेट शीट और ऑफ़र — सही IST तारीख़ व समय के साथ।')}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'CATALOGUE', 'PRICE_LIST', 'SCHEME'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              data-testid={`b2b-mktdoc-filter-${cat}`}
              onClick={() => { setFilterCat(cat); setVisibleLimit(DOCS_PAGE_SIZE); }}
              className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${
                filterCat === cat ? 'border-cyan-700 bg-cyan-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {cat === 'ALL' ? b2bText(lang, 'All', 'सभी') : describeMarketplaceDocCategory(cat, lang)}
            </button>
          ))}
        </div>
      </div>

      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? (() => setReconnectTick((t) => t + 1))} />

      {errorMsg && (
        <p role="alert" data-testid="b2b-mktdoc-error" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 font-bold text-rose-900 break-words whitespace-normal">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </p>
      )}

      {role === 'DISTRIBUTOR' && (
        <form onSubmit={handlePublishDoc} className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-3 space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              data-testid="b2b-mktdoc-cat-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as B2bMarketplaceDocCategory)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
            >
              <option value="CATALOGUE">{describeMarketplaceDocCategory('CATALOGUE', lang)}</option>
              <option value="PRICE_LIST">{describeMarketplaceDocCategory('PRICE_LIST', lang)}</option>
              <option value="SCHEME">{describeMarketplaceDocCategory('SCHEME', lang)}</option>
            </select>
            <input
              type="text"
              data-testid="b2b-mktdoc-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={b2bText(lang, 'Title (e.g. Jan 2027 FMCG Rate Sheet)', 'शीर्षक (जैसे जनवरी रेट शीट)')}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 sm:col-span-2"
              required
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <select
              data-testid="b2b-mktdoc-scope-select"
              value={scope}
              onChange={(e) => setScope(e.target.value as 'ALL_RETAILERS' | 'RETAILER_SPECIFIC' | 'RETAILER_GROUP')}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
            >
              <option value="ALL_RETAILERS">{b2bText(lang, 'All Connected Retailers', 'सभी जुड़े रिटेलर')}</option>
              <option value="RETAILER_GROUP">{b2bText(lang, 'Retailer Group / Category', 'रिटेलर ग्रुप / श्रेणी')}</option>
              <option value="RETAILER_SPECIFIC">{b2bText(lang, 'Specific Retailer Only', 'केवल चुने रिटेलर को')}</option>
            </select>
            {scope === 'RETAILER_SPECIFIC' ? (
              <select
                value={targetRetailerId}
                onChange={(e) => setTargetRetailerId(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
              >
                <option value="">{b2bText(lang, 'Choose Retailer...', 'रिटेलर चुनें...')}</option>
                {activeConnectedRetailers.map((c) => (
                  <option key={c.id} value={c.retailerTenantId}>{c.retailerBusinessName}</option>
                ))}
              </select>
            ) : scope === 'RETAILER_GROUP' ? (
              <select
                data-testid="b2b-mktdoc-group-select"
                value={targetGroupId}
                onChange={(e) => setTargetGroupId(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
              >
                <option value="">{b2bText(lang, 'Choose Retailer Group...', 'रिटेलर ग्रुप चुनें...')}</option>
                {distributorGroups.map((g) => (
                  <option key={g.id} value={g.id}>{`${g.name} (${g.retailerTenantIds.length})`}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={b2bText(lang, 'Short note (optional)', 'नोट (वैकल्पिक)')}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3"
              />
            )}
            <input
              type="date"
              data-testid="b2b-mktdoc-expiry-input"
              value={expiresAtIso}
              onChange={(e) => setExpiresAtIso(e.target.value)}
              title={b2bText(lang, 'Optional Expiry Date (auto-hides from retailers after this date)', 'वैकल्पिक अंतिम तिथि')}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3"
            />
            <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-cyan-500 bg-white px-3 font-extrabold text-cyan-900 hover:bg-cyan-50">
              <Upload className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {uploading
                  ? b2bText(lang, 'Compressing...', 'तैयार हो रहा है...')
                  : stagedFile
                    ? `${stagedFile.fileName} (${Math.round(stagedFile.sizeBytes / 1024)} KB)`
                    : b2bText(lang, 'Pick Photo / PDF / Excel', 'फ़ोटो / PDF / Excel चुनें')}
              </span>
              <input
                type="file"
                accept="image/*,.pdf,.xlsx,.xls,.csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                data-testid="b2b-mktdoc-file-input"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  e.target.value = '';
                  void handleFilePick(f);
                }}
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="b2b-mktdoc-publish-btn"
              disabled={!stagedFile || uploading}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-700 px-5 py-2 font-extrabold text-white disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>{b2bText(lang, 'Publish to Connected Retailers', 'जुड़े रिटेलर को प्रकाशित करें')}</span>
            </button>
          </div>
        </form>
      )}

      {role === 'RETAILER' && connections.filter((c) => c.retailerTenantId === user.tenantId && c.status === 'ACTIVE').length >= 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-600">{b2bText(lang, 'Distributor:', 'डिस्ट्रीब्यूटर:')}</span>
          <select
            data-testid="b2b-mktdoc-dist-filter"
            value={filterDist}
            onChange={(e) => { setFilterDist(e.target.value); setVisibleLimit(DOCS_PAGE_SIZE); }}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
          >
            <option value="ALL">{b2bText(lang, 'All Connected Distributors', 'सभी जुड़े डिस्ट्रीब्यूटर')}</option>
            {connections
              .filter((c) => c.retailerTenantId === user.tenantId && c.status === 'ACTIVE')
              .map((c) => (
                <option key={c.id} value={c.distributorTenantId}>{c.distributorBusinessName}</option>
              ))}
          </select>
        </div>
      )}

      {visibleDocs.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-600">
          {role === 'DISTRIBUTOR'
            ? b2bText(lang, 'No Photo, PDF or Excel catalogues/rate sheets uploaded yet.', 'अभी कोई फ़ोटो, PDF या Excel फ़ाइल अपलोड नहीं हुई है।')
            : b2bText(lang, 'No active Photo, PDF or Excel catalogues or offers published by your connected distributors yet.', 'आपके जुड़े डिस्ट्रीब्यूटर ने अभी कोई सक्रिय फ़ोटो, PDF या Excel फ़ाइल प्रकाशित नहीं की है।')}
        </p>
      ) : (
        <>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {paginatedDocs.map((docItem, docIdx) => {
              const expired = isMarketplaceDocExpired(docItem);
              return (
                <div key={docItem.id} data-testid={`b2b-mktdoc-card-${docItem.id}`} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {docItem.fileKind === 'IMAGE' && docItem.dataUrl ? (
                      <img src={docItem.dataUrl} alt={docItem.title} loading="lazy" className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white">
                        <FileBadgeIcon kind={docItem.fileKind} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1 break-words">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-black text-cyan-950">
                          {describeMarketplaceDocCategory(docItem.category, lang)}
                        </span>
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-black text-slate-800">
                          {docItem.fileKind}
                        </span>
                        {docIdx === 0 && (
                          <span data-testid="b2b-mktdoc-latest-badge" className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">
                            {b2bText(lang, 'LATEST', 'नया')}
                          </span>
                        )}
                        {docItem.scope === 'RETAILER_SPECIFIC' && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-950">
                            {docItem.targetRetailerName || 'VIP'}
                          </span>
                        )}
                        {docItem.scope === 'RETAILER_GROUP' && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-950">
                            {docItem.retailerGroupName || 'Group'}
                          </span>
                        )}
                        {expired && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-900">
                            {b2bText(lang, 'EXPIRED (Hidden from Retailers)', 'समय समाप्त (रिटेलर से छिपा)')}
                          </span>
                        )}
                      </div>
                      <p className="font-extrabold text-slate-900">{docItem.title}</p>
                      <p className="text-[11px] font-semibold text-slate-600">
                        {docItem.distributorBusinessName} • {docItem.fileName} ({Math.max(1, Math.round(docItem.sizeBytes / 1024))} KB)
                      </p>
                      <p data-testid={`b2b-mktdoc-ts-${docItem.id}`} className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-800">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>
                          {formatIstTimestampBadge(docItem.publishedAtIst)}
                          {docItem.expiresAtIso ? ` • ${b2bText(lang, 'Valid till', 'वैधता')} ${docItem.expiresAtIso}` : ''}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-200 pt-2">
                    {docItem.fileKind === 'IMAGE' && docItem.dataUrl && (
                      <button
                        type="button"
                        data-testid={`b2b-mktdoc-view-${docItem.id}`}
                        onClick={() => setPreviewDoc(docItem)}
                        className="min-h-[38px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 font-bold text-indigo-900"
                      >
                        {b2bText(lang, 'Preview', 'देखें')}
                      </button>
                    )}
                    {docItem.dataUrl && (
                      <button
                        type="button"
                        data-testid={`b2b-mktdoc-newtab-${docItem.id}`}
                        onClick={() => {
                          const r = openB2bDocumentInNewTab({
                            title: docItem.title,
                            fileName: docItem.fileName,
                            mimeType: docItem.mimeType,
                            dataUrl: docItem.dataUrl
                          });
                          if (!r.ok && r.error) onNotify?.(r.error);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-cyan-300 bg-cyan-50 px-3 font-extrabold text-cyan-950"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Open in New Tab', 'नए टैब में खोलें')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`b2b-mktdoc-download-${docItem.id}`}
                      onClick={() => triggerFastMarketplaceDownload(docItem)}
                      disabled={!docItem.dataUrl}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 font-bold text-slate-800 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{b2bText(lang, 'Download', 'डाउनलोड')}</span>
                    </button>
                    {role === 'DISTRIBUTOR' && (
                      <button
                        type="button"
                        data-testid={`b2b-mktdoc-delete-${docItem.id}`}
                        onClick={() => void handleDeleteDoc(docItem)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 font-bold text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Delete', 'हटाएँ')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {visibleDocs.length > visibleLimit && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                data-testid="b2b-mktdoc-load-more"
                onClick={() => setVisibleLimit((n) => n + DOCS_PAGE_SIZE)}
                className="min-h-[42px] rounded-xl border border-cyan-300 bg-cyan-50 px-4 py-1.5 font-extrabold text-cyan-950"
              >
                {b2bText(lang, `Load More Files (${visibleDocs.length - visibleLimit} remaining)`, `और फ़ाइलें देखें (${visibleDocs.length - visibleLimit} बाकी)`)}
              </button>
            </div>
          )}
        </>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-extrabold text-slate-900">{previewDoc.title}</p>
                <p className="text-[11px] text-slate-500">{previewDoc.distributorBusinessName} • {formatIstTimestampBadge(previewDoc.publishedAtIst)}</p>
              </div>
              <button type="button" onClick={() => setPreviewDoc(null)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <img src={previewDoc.dataUrl} alt={previewDoc.title} className="max-h-[70vh] w-auto mx-auto rounded-xl border border-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
};
