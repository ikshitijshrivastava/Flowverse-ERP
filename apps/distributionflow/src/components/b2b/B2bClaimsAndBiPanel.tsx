import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  FileText,
  MessageCircle,
  CheckCircle2,
  HelpCircle,
  Layers,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  Split,
  Truck,
  XCircle
} from 'lucide-react';
import type {
  AppLanguage,
  B2bClaimCategory,
  B2bClaimEvidenceAttachment,
  B2bClaimResolutionType,
  B2bConsolidatedDispatchBatch,
  B2bDataMode,
  B2bDigitalClaim,
  B2bPartyRole,
  B2bSharedOrder,
  UserProfile
} from '../../types/domain';
import {
  b2bText,
  loadLocalB2bConnectionsStore
} from '../../lib/b2bCommerceConnectionsEngine';
import { loadLocalB2bCatalogStore } from '../../lib/b2bCatalogPricingEngine';
import {
  loadLocalB2bOrdersStore,
  saveLocalB2bOrdersStore
} from '../../lib/b2bOrdersFulfilmentEngine';
import {
  computeSharedB2bReconciliation,
  loadLocalB2bFinanceStore,
  saveLocalB2bFinanceStore
} from '../../lib/b2bInvoicingAccountingEngine';
import {
  buildSmartOrderConsolidationSuggestions,
  combineConsolidatedDispatchBatches,
  distributorReviewB2bClaim,
  generateB2bIntelligenceRecommendations,
  loadLocalB2bPhaseFStore,
  raiseB2bDigitalClaim,
  retailerReplyToB2bClaimClarification,
  saveLocalB2bPhaseFStore,
  splitConsolidatedDispatchBatch,
  type B2bLocalPhaseFStore
} from '../../lib/b2bConsolidationClaimsBiEngine';
import { formatINR } from '../../lib/indianFormat';
import { buildB2bClaimWhatsappUrl, downloadB2bCreditNotePdf } from '../../lib/b2bDocumentsAndWhatsappEngine';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { getIstDateTimeIso } from '../../lib/istDate';

interface Props {
  role: B2bPartyRole;
  user: UserProfile;
  lang: AppLanguage;
  demoMode?: boolean;
  ordersOverride?: readonly B2bSharedOrder[];
  onNotify: (msg: string) => void;
}

const CLAIM_CATEGORIES: readonly B2bClaimCategory[] = [
  'DAMAGED',
  'EXPIRED',
  'SHORT_DELIVERY',
  'WRONG_ITEM',
  'MISSING_SCHEME',
  'INVOICE_DISCREPANCY'
];

export const B2bClaimsAndBiPanel: React.FC<Props> = ({
  role,
  user,
  lang,
  demoMode = false,
  ordersOverride,
  onNotify
}) => {
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [phaseFStore, setPhaseFStore] = useState<B2bLocalPhaseFStore>(() => loadLocalB2bPhaseFStore(dataMode));
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({ status: demoMode ? 'DEMO_SANDBOX' : 'IDLE', messageEn: demoMode ? 'Demo claims isolated from LIVE.' : 'Live claims & consolidation sync active.', messageHinglish: demoMode ? 'डेमो क्लेम असली लाइव डेटा से अलग हैं।' : 'लाइव क्लेम क्लाउड सिंक चालू है।' }));
  useEffect(() => {
    if (dataMode !== 'LIVE') return;
    let active = true;
    let unsub: (() => void) | null = null;
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      const onSyncErr = (err: Error) =>
        setCloudBanner((prev) => ({
          ...prev,
          status: 'SYNC_FAILED',
          isStale: true,
          messageEn: `Claims sync failed: ${err.message}`,
          messageHinglish: `शिकायत व क्रेडिट नोट सिंक विफल: ${err.message}`
        }));
      const uClm = mod.subscribeB2bClaimsForTenant(user.tenantId, role, (rows) => {
        setPhaseFStore((p) => ({ ...p, claims: rows }));
        setCloudBanner({ status: 'CLOUD_SYNCHRONISED', isStale: false, lastConfirmedAtIst: getIstDateTimeIso(), messageEn: `${rows.length} claim(s) synced.`, messageHinglish: `${rows.length} शिकायतें सिंक हुईं।` });
      }, onSyncErr);
      const uCn = mod.subscribeB2bCreditNotesForTenant(user.tenantId, role, (rows) => setPhaseFStore((p) => ({ ...p, creditNotes: rows })), onSyncErr);
      const uBat = role === 'DISTRIBUTOR'
        ? mod.subscribeB2bDispatchBatchesForDistributor(user.tenantId, (rows) => setPhaseFStore((p) => ({ ...p, dispatchBatches: rows })), onSyncErr)
        : () => {};
      unsub = () => { uClm(); uCn(); uBat(); };
    });
    return () => { active = false; unsub?.(); };
  }, [dataMode, user.tenantId, role]);

  // Raise claim form (Retailer)
  const [claimOrderId, setClaimOrderId] = useState('');
  const [claimCategory, setClaimCategory] = useState<B2bClaimCategory>('DAMAGED');
  const [claimQty, setClaimQty] = useState<number>(1);
  const [claimAmt, setClaimAmt] = useState<number>(250);
  const [claimDesc, setClaimDesc] = useState('');
  const [claimEvidenceRef, setClaimEvidenceRef] = useState('');

  // Review claim modal (Distributor)
  const [reviewClaim, setReviewClaim] = useState<B2bDigitalClaim | null>(null);
  const [reviewResType, setReviewResType] = useState<B2bClaimResolutionType>('CREDIT_NOTE');
  const [reviewNote, setReviewNote] = useState('Verified photo evidence & approved settlement');

  // Retailer clarification reply
  const [clarifyClaim, setClarifyClaim] = useState<B2bDigitalClaim | null>(null);
  const [clarifyReply, setClarifyReply] = useState('');

  const connections = useMemo(() => loadLocalB2bConnectionsStore(dataMode).connections, [dataMode]);
  const catalogStore = useMemo(() => loadLocalB2bCatalogStore(dataMode), [dataMode]);
  const finStore = useMemo(() => loadLocalB2bFinanceStore(dataMode), [dataMode, phaseFStore.claims.length]);
  const allOrders = useMemo(
    () => (ordersOverride ? [...ordersOverride] : loadLocalB2bOrdersStore(dataMode).orders),
    [ordersOverride, dataMode]
  );

  const myOrders = useMemo(
    () =>
      allOrders.filter((o) =>
        role === 'DISTRIBUTOR' ? o.distributorTenantId === user.tenantId : o.retailerTenantId === user.tenantId
      ),
    [allOrders, role, user.tenantId]
  );

  const myClaims = useMemo(
    () =>
      phaseFStore.claims.filter((c) =>
        role === 'DISTRIBUTOR' ? c.distributorTenantId === user.tenantId : c.retailerTenantId === user.tenantId
      ),
    [phaseFStore.claims, role, user.tenantId]
  );

  const suggestedBatches = useMemo<B2bConsolidatedDispatchBatch[]>(() => {
    if (role !== 'DISTRIBUTOR') return [];
    const saved = phaseFStore.dispatchBatches.filter((b) => b.distributorTenantId === user.tenantId);
    if (saved.length > 0) return saved;
    return buildSmartOrderConsolidationSuggestions({
      distributorTenantId: user.tenantId,
      orders: myOrders,
      actorName: user.displayName
    });
  }, [role, phaseFStore.dispatchBatches, user.tenantId, myOrders, user.displayName]);

  const reconciliations = useMemo(
    () =>
      computeSharedB2bReconciliation({
        orders: myOrders,
        invoices: finStore.invoices,
        payments: finStore.payments,
        tenantId: user.tenantId
      }),
    [myOrders, finStore.invoices, finStore.payments, user.tenantId]
  );

  const recommendations = useMemo(
    () =>
      generateB2bIntelligenceRecommendations({
        role,
        tenantId: user.tenantId,
        connections,
        catalogItems: catalogStore.catalogItems,
        priceLists: catalogStore.priceLists,
        schemes: catalogStore.schemes,
        orders: myOrders,
        invoices: finStore.invoices,
        reconciliations
      }).filter((r) => !dismissedIds[r.id]),
    [role, user.tenantId, connections, catalogStore, myOrders, finStore.invoices, reconciliations, dismissedIds]
  );

  const persistPhaseF = (next: B2bLocalPhaseFStore) => {
    setPhaseFStore(next);
    saveLocalB2bPhaseFStore(dataMode, next);
  };

  const handleRaiseClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const targetOrd = myOrders.find((o) => o.id === claimOrderId) ?? myOrders[0];
    if (!targetOrd) { setErrorMsg(b2bText(lang, 'Place or select a B2B order before raising a claim.', 'क्लेम दर्ज करने के लिए पहले कोई B2B ऑर्डर चुनें।')); return; }
    const attachments: B2bClaimEvidenceAttachment[] = claimEvidenceRef.trim()
      ? [{ id: `att-${Date.now()}`, label: 'Supporting Photo / Document', kind: 'PHOTO', dataUrlOrRef: claimEvidenceRef.trim(), uploadedAtIst: getIstDateTimeIso() }]
      : [];
    const linkedInv = finStore.invoices.find((i) => i.orderId === targetOrd.id) ?? null;
    const res = raiseB2bDigitalClaim({
      order: targetOrd, invoice: linkedInv, category: claimCategory, affectedQty: claimQty, claimedAmountINR: claimAmt,
      description: claimDesc, attachments, actorTenantId: user.tenantId, actorUid: user.uid, actorName: user.displayName, existingClaims: phaseFStore.claims
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode, actionLabelEn: `Digital Claim ${res.claim.claimNumber}`, actionLabelHinglish: `डिजिटल क्लेम ${res.claim.claimNumber}`,
        onBannerChange: setCloudBanner,
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bClaimInFirestore({ claim: res.claim })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistPhaseF({ ...phaseFStore, claims: [res.claim, ...phaseFStore.claims] });
    setClaimDesc('');
    setClaimEvidenceRef('');
    onNotify(b2bText(lang, `Raised Digital Claim ${res.claim.claimNumber} (${res.claim.category}).`, `डिजिटल क्लेम ${res.claim.claimNumber} दर्ज हो गया।`));
  };

  const handleDistributorDecision = async (decision: 'APPROVE' | 'REJECT' | 'REQUEST_CLARIFICATION') => {
    if (!reviewClaim) return;
    setErrorMsg(null);
    const ord = myOrders.find((o) => o.id === reviewClaim.orderId) ?? allOrders.find((o) => o.id === reviewClaim.orderId);
    if (!ord) {
      setErrorMsg(b2bText(lang, 'Linked order record not found.', 'संबंधित ऑर्डर नहीं मिला।'));
      return;
    }
    const inv = finStore.invoices.find((i) => i.orderId === ord.id) ?? null;
    const res = distributorReviewB2bClaim({
      claim: reviewClaim, order: ord, invoice: inv, decision, resolutionType: reviewResType,
      note: reviewNote, actorTenantId: user.tenantId, actorName: user.displayName
    });
    if (!res.ok) { setErrorMsg(res.error); return; }

    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Claim Decision (${res.updatedClaim.claimNumber})`,
        actionLabelHinglish: `क्लेम निर्णय (${res.updatedClaim.claimNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleDistributorDecision(decision); },
        runCloudWrite: async () =>
          (await import('../../lib/storageB2bCommerceService')).saveB2bClaimInFirestore({
            claim: res.updatedClaim,
            creditNote: res.creditNote,
            updatedInvoice: res.updatedInvoice,
            replacementOrder: res.replacementOrder
          })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
      if (cloudRes.duplicateAlreadyProcessed) {
        onNotify(b2bText(lang, 'Claim settlement was already processed in cloud.', 'इस क्लेम का निपटारा पहले ही क्लाउड में हो चुका है।'));
        setReviewClaim(null);
        return;
      }
    }

    persistPhaseF({
      ...phaseFStore,
      claims: phaseFStore.claims.map((c) => (c.id === reviewClaim.id ? res.updatedClaim : c)),
      creditNotes: res.creditNote ? [res.creditNote, ...phaseFStore.creditNotes] : phaseFStore.creditNotes,
      journals: [
        ...(res.distributorJournal ? [res.distributorJournal] : []),
        ...(res.retailerJournal ? [res.retailerJournal] : []),
        ...phaseFStore.journals
      ],
      stockMovements: [...res.returnStockMovements, ...phaseFStore.stockMovements]
    });
    if (res.updatedInvoice) {
      saveLocalB2bFinanceStore(dataMode, {
        ...finStore,
        invoices: finStore.invoices.map((i) => (i.id === res.updatedInvoice!.id ? res.updatedInvoice! : i))
      });
    }
    if (res.replacementOrder) {
      const ordStore = loadLocalB2bOrdersStore(dataMode);
      saveLocalB2bOrdersStore(dataMode, { orders: [res.replacementOrder, ...ordStore.orders] });
    }
    setReviewClaim(null);
    onNotify(b2bText(lang, `Claim ${res.updatedClaim.claimNumber} updated to ${res.updatedClaim.status}.`, `क्लेम ${res.updatedClaim.claimNumber} की स्थिति ${res.updatedClaim.status} हुई।`));
  };

  const handleRetailerClarify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clarifyClaim) return;
    setErrorMsg(null);
    const res = retailerReplyToB2bClaimClarification({
      claim: clarifyClaim, actorTenantId: user.tenantId, actorName: user.displayName, replyText: clarifyReply
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Claim Reply (${res.updatedClaim.claimNumber})`,
        actionLabelHinglish: `क्लेम उत्तर (${res.updatedClaim.claimNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bClaimInFirestore({ claim: res.updatedClaim })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistPhaseF({
      ...phaseFStore,
      claims: phaseFStore.claims.map((c) => (c.id === clarifyClaim.id ? res.updatedClaim : c))
    });
    setClarifyClaim(null);
    setClarifyReply('');
    onNotify(b2bText(lang, `Submitted clarification for ${res.updatedClaim.claimNumber}.`, `${res.updatedClaim.claimNumber} का स्पष्टीकरण भेजा गया।`));
  };

  const handleSplitBatch = async (batch: B2bConsolidatedDispatchBatch) => {
    if (batch.orders.length < 2) return;
    const res = splitConsolidatedDispatchBatch({
      batch, moveOrderIds: [batch.orders[batch.orders.length - 1].orderId], actorName: user.displayName
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Split Batch (${batch.batchNumber})`,
        actionLabelHinglish: `बैच विभाजन (${batch.batchNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleSplitBatch(batch); },
        runCloudWrite: async () => {
          const svc = await import('../../lib/storageB2bCommerceService');
          const r1 = await svc.saveB2bDispatchBatchInFirestore(res.primaryBatch);
          if (!r1.ok) return r1;
          return svc.saveB2bDispatchBatchInFirestore(res.splitBatch);
        }
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    const others = suggestedBatches.filter((b) => b.id !== batch.id);
    persistPhaseF({ ...phaseFStore, dispatchBatches: [res.primaryBatch, res.splitBatch, ...others] });
    onNotify(b2bText(lang, `Split ${batch.batchNumber} into 2 dispatch runs — individual retailer invoices preserved.`, `${batch.batchNumber} को 2 बैच में बाँटा गया — सभी रिटेलर इनवॉइस अलग सुरक्षित हैं।`));
  };

  const handleCombineFirstTwo = async () => {
    if (suggestedBatches.length < 2) return;
    const res = combineConsolidatedDispatchBatches({
      batchA: suggestedBatches[0], batchB: suggestedBatches[1], actorName: user.displayName
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Combine Batches (${res.combinedBatch.batchNumber})`,
        actionLabelHinglish: `बैच मिलान (${res.combinedBatch.batchNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleCombineFirstTwo(); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bDispatchBatchInFirestore(res.combinedBatch)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistPhaseF({ ...phaseFStore, dispatchBatches: [res.combinedBatch, ...suggestedBatches.slice(2)] });
    onNotify(b2bText(lang, `Combined into ${res.combinedBatch.batchNumber} (${res.combinedBatch.totalOrders} orders).`, `${res.combinedBatch.batchNumber} में ${res.combinedBatch.totalOrders} ऑर्डर जोड़े गए।`));
  };

  return (
    <div data-testid="b2b-claims-bi-panel" className="space-y-4 text-xs">
      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? undefined} />

      {errorMsg && (
        <p role="alert" data-testid="b2b-phasef-error" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* 1. EXPLAINABLE B2B INTELLIGENCE & ALERTS */}
      <div data-testid="b2b-bi-recommendations-card" className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <span>{b2bText(lang, `Smart B2B Alerts & Recommendations (${recommendations.length})`, `स्मार्ट B2B सुझाव व अलर्ट (${recommendations.length})`)}</span>
          </h4>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-900">
            <Sparkles className="h-3 w-3" />
            <span>{b2bText(lang, 'Explainable & Overridable', 'स्पष्ट व बदलने योग्य')}</span>
          </span>
        </div>
        {recommendations.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-center font-semibold text-slate-500">
            {b2bText(lang, 'All clear — no pending reorder, expiry, overdue, or reconciliation alerts right now.', 'सब ठीक है — अभी कोई रिऑर्डर, एक्सपायरी, ओवरड्यू या मिलान अलर्ट नहीं है।')}
          </p>
        ) : (
          <div className="space-y-2">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                data-testid={`b2b-bi-rec-${rec.category}`}
                className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border p-3 ${
                  rec.severity === 'CRITICAL'
                    ? 'border-rose-300 bg-rose-50/70'
                    : rec.severity === 'ACTION'
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-indigo-200 bg-indigo-50/40'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-extrabold text-slate-900">
                    {lang === 'hinglish' || lang === 'hi' ? rec.titleHinglish : rec.titleEn}
                  </p>
                  <p className="text-[11px] text-slate-700">
                    {lang === 'hinglish' || lang === 'hi' ? rec.explanationHinglish : rec.explanationEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedIds((d) => ({ ...d, [rec.id]: true }))}
                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1 font-bold text-slate-700"
                >
                  {b2bText(lang, 'Dismiss', 'हटाएँ')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. DISTRIBUTOR SMART ORDER CONSOLIDATION */}
      {role === 'DISTRIBUTOR' && (
        <div data-testid="b2b-order-consolidation-card" className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Truck className="h-4 w-4 text-emerald-700" />
              <span>{b2bText(lang, `Smart Order Consolidation Batches (${suggestedBatches.length})`, `स्मार्ट ऑर्डर कंसोलिडेशन बैच (${suggestedBatches.length})`)}</span>
            </h4>
            {suggestedBatches.length >= 2 && (
              <button
                type="button"
                data-testid="b2b-combine-batches-btn"
                onClick={() => void handleCombineFirstTwo()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-1.5 font-extrabold text-white"
              >
                <Layers className="h-4 w-4" />
                <span>{b2bText(lang, 'Combine Top 2 Batches', 'पहले 2 बैच मिलाएँ')}</span>
              </button>
            )}
          </div>
          {suggestedBatches.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-center font-semibold text-slate-500">
              {b2bText(lang, 'Accept or allocate retailer orders to generate route-wise dispatch consolidation batches.', 'रूट-वार कंसोलिडेशन बैच के लिए पहले रिटेलर ऑर्डर मंज़ूर या आवंटित करें।')}
            </p>
          ) : (
            <div className="space-y-2.5">
              {suggestedBatches.map((batch) => (
                <div key={batch.id} data-testid={`b2b-batch-${batch.batchNumber}`} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-extrabold text-slate-900">
                        {batch.batchNumber} • {batch.deliveryTerritory} ({batch.warehouseName})
                      </p>
                      <p className="text-[11px] font-bold text-slate-700">
                        {batch.totalOrders} {b2bText(lang, 'orders', 'ऑर्डर')} • {batch.totalRetailers} {b2bText(lang, 'retailers', 'रिटेलर')} • {formatINR(batch.totalBatchValueINR)} • {b2bText(lang, 'Separate Invoices Preserved', 'अलग इनवॉइस सुरक्षित')}
                      </p>
                    </div>
                    {batch.orders.length >= 2 && (
                      <button
                        type="button"
                        data-testid={`b2b-split-batch-${batch.batchNumber}`}
                        onClick={() => void handleSplitBatch(batch)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 font-bold text-indigo-900"
                      >
                        <Split className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Split Batch', 'बैच बाँटें')}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. DIGITAL CLAIMS & DISPUTE MANAGEMENT */}
      <div data-testid="b2b-digital-claims-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <ShieldAlert className="h-4 w-4 text-rose-700" />
          <span>{b2bText(lang, `Digital Claims & Disputes (${myClaims.length})`, `डिजिटल क्लेम व विवाद (${myClaims.length})`)}</span>
        </h4>

        {role === 'RETAILER' && (
          <form onSubmit={(e) => void handleRaiseClaim(e)} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <p className="font-extrabold text-slate-900">
              {b2bText(lang, 'Raise a Claim (Damaged / Expired / Short / Wrong Item / Scheme / Invoice)', 'नया क्लेम दर्ज करें (टूट-फूट / एक्सपायरी / कम माल / गलत आइटम / स्कीम / बिल अंतर)')}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <select value={claimOrderId || myOrders[0]?.id || ''} onChange={(e) => setClaimOrderId(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base">
                {myOrders.length === 0 && <option value="">{b2bText(lang, 'No B2B orders yet', 'अभी कोई B2B ऑर्डर नहीं')}</option>}
                {myOrders.map((o) => <option key={o.id} value={o.id}>{o.retailerPoNumber} — {o.distributorBusinessName}</option>)}
              </select>
              <select data-testid="b2b-claim-category-select" value={claimCategory} onChange={(e) => setClaimCategory(e.target.value as B2bClaimCategory)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base">
                {CLAIM_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input type="number" min={0} data-testid="b2b-claim-qty-input" value={claimQty} onChange={(e) => setClaimQty(Math.max(0, Number(e.target.value) || 0))} placeholder={b2bText(lang, 'Affected Qty', 'प्रभावित मात्रा')} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base" />
              <input type="number" min={1} data-testid="b2b-claim-amt-input" value={claimAmt} onChange={(e) => setClaimAmt(Math.max(1, Number(e.target.value) || 0))} placeholder={b2bText(lang, 'Claim ₹', 'क्लेम राशि ₹')} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold" />
              <div className="relative">
                <Camera className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input type="text" value={claimEvidenceRef} onChange={(e) => setClaimEvidenceRef(e.target.value)} placeholder={b2bText(lang, 'Photo / Doc ref', 'फ़ोटो / दस्तावेज़ संदर्भ')} className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-base" />
              </div>
            </div>
            <input type="text" data-testid="b2b-claim-desc-input" value={claimDesc} onChange={(e) => setClaimDesc(e.target.value)} placeholder={b2bText(lang, 'Explain issue clearly (min 5 chars)...', 'समस्या का विवरण लिखें (कम से कम 5 अक्षर)...')} className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base" />
            <button type="submit" data-testid="b2b-raise-claim-btn" className="min-h-[48px] rounded-xl bg-rose-700 px-5 py-2 font-extrabold text-white">
              {b2bText(lang, 'Submit Digital Claim', 'डिजिटल क्लेम भेजें')}
            </button>
          </form>
        )}

        {myClaims.length > 0 && (
          <div className="space-y-2.5">
            {myClaims.map((clm) => (
              <div key={clm.id} data-testid={`b2b-claim-row-${clm.id}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-extrabold text-slate-900">
                      {clm.claimNumber} • {clm.category} ({clm.transactionRef})
                    </p>
                    <p className="text-[11px] font-semibold text-slate-700">{clm.description}</p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-indigo-950">{clm.status}</span>
                    <p className="mt-0.5 text-sm font-black text-slate-900">{formatINR(clm.claimedAmountINR)}</p>
                  </div>
                </div>
                {role === 'DISTRIBUTOR' && (clm.status === 'SUBMITTED' || clm.status === 'CLARIFICATION_REQUESTED') && (
                  <button
                    type="button"
                    data-testid={`b2b-review-claim-btn-${clm.id}`}
                    onClick={() => setReviewClaim(clm)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{b2bText(lang, 'Review & Resolve Claim', 'क्लेम जाँचें व निपटाएँ')}</span>
                  </button>
                )}
                {role === 'RETAILER' && clm.status === 'CLARIFICATION_REQUESTED' && (
                  <button
                    type="button"
                    data-testid={`b2b-clarify-claim-btn-${clm.id}`}
                    onClick={() => setClarifyClaim(clm)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 font-extrabold text-white"
                  >
                    <HelpCircle className="h-4 w-4" />
                    <span>{b2bText(lang, 'Reply to Clarification Request', 'स्पष्टीकरण का उत्तर दें')}</span>
                  </button>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {clm.linkedCreditNoteId && phaseFStore.creditNotes.find((cn) => cn.id === clm.linkedCreditNoteId) && (
                    <button
                      type="button"
                      data-testid={`b2b-cn-pdf-btn-${clm.id}`}
                      onClick={() => {
                        const cn = phaseFStore.creditNotes.find((x) => x.id === clm.linkedCreditNoteId)!;
                        void downloadB2bCreditNotePdf(cn, clm).then((r) => onNotify(r.ok ? b2bText(lang, `Downloaded ${r.filename}`, `${r.filename} डाउनलोड हुआ`) : (r.error || 'PDF error')));
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1 font-bold text-slate-800"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{b2bText(lang, 'Credit Note PDF', 'क्रेडिट नोट PDF')}</span>
                    </button>
                  )}
                  <a
                    href={buildB2bClaimWhatsappUrl(clm, lang)}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid={`b2b-claim-wa-link-${clm.id}`}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1 font-bold text-emerald-900"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'WhatsApp Claim', 'WhatsApp क्लेम')}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Distributor Claim Resolution Modal */}
      {reviewClaim && (
        <div role="dialog" aria-modal="true" data-testid="b2b-claim-review-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-slate-900">
              {b2bText(lang, `Resolve Claim ${reviewClaim.claimNumber}`, `क्लेम ${reviewClaim.claimNumber} निपटारा`)}
            </h4>
            <select value={reviewResType} onChange={(e) => setReviewResType(e.target.value as B2bClaimResolutionType)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base">
              <option value="CREDIT_NOTE">{b2bText(lang, 'Approve & Issue Credit Note (Auto Journal)', 'मंज़ूर करें व क्रेडिट नोट बनाएँ')}</option>
              <option value="REPLACEMENT_ORDER">{b2bText(lang, 'Approve & Create Replacement Order', 'मंज़ूर करें व रिप्लेसमेंट ऑर्डर बनाएँ')}</option>
              <option value="RETURN_AND_REFUND">{b2bText(lang, 'Approve Return + Credit Note', 'वापसी व क्रेडिट नोट मंज़ूर करें')}</option>
            </select>
            <input type="text" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder={b2bText(lang, 'Review note...', 'निर्णय नोट...')} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReviewClaim(null)} className="min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="button" onClick={() => void handleDistributorDecision('REQUEST_CLARIFICATION')} className="min-h-[44px] rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 font-bold text-amber-950">
                {b2bText(lang, 'Ask Clarification', 'स्पष्टीकरण पूछें')}
              </button>
              <button type="button" onClick={() => void handleDistributorDecision('REJECT')} className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-800">
                <XCircle className="h-4 w-4" />
                <span>{b2bText(lang, 'Reject', 'अस्वीकार')}</span>
              </button>
              <button type="button" data-testid="b2b-claim-approve-btn" onClick={() => void handleDistributorDecision('APPROVE')} className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Approve & Settle', 'मंज़ूर करें')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Retailer Clarification Modal */}
      {clarifyClaim && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={(e) => void handleRetailerClarify(e)} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-slate-900">
              {b2bText(lang, `Clarification for ${clarifyClaim.claimNumber}`, `${clarifyClaim.claimNumber} स्पष्टीकरण`)}
            </h4>
            <p className="rounded-xl bg-amber-50 p-2.5 font-bold text-amber-950">{clarifyClaim.clarificationPrompt}</p>
            <input type="text" value={clarifyReply} onChange={(e) => setClarifyReply(e.target.value)} placeholder={b2bText(lang, 'Enter reply & batch details...', 'उत्तर और बैच विवरण लिखें...')} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setClarifyClaim(null)} className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" className="min-h-[44px] rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Send Reply', 'उत्तर भेजें')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
