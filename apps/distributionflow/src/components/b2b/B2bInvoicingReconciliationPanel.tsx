import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  IndianRupee,
  MessageCircle,
  PackageCheck,
  Scale,
  ShieldCheck
} from 'lucide-react';
import type {
  AppLanguage,
  B2bDataMode,
  B2bLinkedInvoice,
  B2bPartyRole,
  B2bSharedOrder,
  PaymentMode,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  loadLocalB2bOrdersStore,
  saveLocalB2bOrdersStore
} from '../../lib/b2bOrdersFulfilmentEngine';
import {
  computeB2bPartyLedgerSummary,
  computeSharedB2bReconciliation,
  generateLinkedB2bInvoiceAndPostAccounting,
  loadLocalB2bFinanceStore,
  recordB2bPaymentSettlement,
  saveLocalB2bFinanceStore,
  verifyB2bGrnAndPostRetailerInventory,
  type B2bLocalFinanceStore
} from '../../lib/b2bInvoicingAccountingEngine';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateTimeIso } from '../../lib/istDate';
import { buildB2bInvoiceWhatsappUrl, downloadB2bPaymentReceiptPdf, downloadB2bTaxInvoicePdf } from '../../lib/b2bDocumentsAndWhatsappEngine';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { B2bBooksApprovalPanel } from './B2bBooksApprovalPanel';

interface Props {
  role: B2bPartyRole;
  user: UserProfile;
  lang: AppLanguage;
  businessGstin?: string;
  stateCode?: string;
  demoMode?: boolean;
  ordersOverride?: readonly B2bSharedOrder[];
  onOrderUpdated?: (updated: B2bSharedOrder, alreadyCloudSynced?: boolean) => void;
  onNotify: (msg: string) => void;
}

export const B2bInvoicingReconciliationPanel: React.FC<Props> = ({
  role,
  user,
  lang,
  businessGstin,
  stateCode = '29',
  demoMode = false,
  ordersOverride,
  onOrderUpdated,
  onNotify
}) => {
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [finStore, setFinStore] = useState<B2bLocalFinanceStore>(() => loadLocalB2bFinanceStore(dataMode));
  const [localOrders, setLocalOrders] = useState<B2bSharedOrder[]>(() =>
    ordersOverride ? [...ordersOverride] : loadLocalB2bOrdersStore(dataMode).orders
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Payment modal state
  const [payTarget, setPayTarget] = useState<{ inv: B2bLinkedInvoice; ord: B2bSharedOrder } | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payTdsPct, setPayTdsPct] = useState<number>(0);
  const [payRefNo, setPayRefNo] = useState('');
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({ status: demoMode ? 'DEMO_SANDBOX' : 'IDLE', messageEn: demoMode ? 'Demo invoices isolated from LIVE.' : 'Live dual-party ledger sync active.', messageHinglish: demoMode ? 'डेमो इनवॉइस असली लाइव डेटा से अलग हैं।' : 'लाइव बही-खाता क्लाउड सिंक चालू है।' }));
  useEffect(() => {
    if (dataMode !== 'LIVE') return;
    let active = true;
    const unsubs: Array<() => void> = [];
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      const onSyncErr = (err: Error) =>
        setCloudBanner((prev) => ({
          ...prev,
          status: 'SYNC_FAILED',
          isStale: true,
          messageEn: `Billing sync failed: ${err.message}`,
          messageHinglish: `बिलिंग सिंक विफल: ${err.message}`
        }));
      const markOk = (en: string, hi: string) =>
        setCloudBanner({ status: 'CLOUD_SYNCHRONISED', isStale: false, lastConfirmedAtIst: getIstDateTimeIso(), messageEn: en, messageHinglish: hi });
      unsubs.push(
        mod.subscribeB2bInvoicesForTenant(user.tenantId, role, (rows) => {
          setFinStore((p) => ({ ...p, invoices: rows }));
          markOk(`${rows.length} B2B invoice(s) synced.`, `${rows.length} B2B बिल सिंक हुए।`);
        }, onSyncErr),
        mod.subscribeB2bPaymentsForTenant(user.tenantId, role, (rows) => {
          setFinStore((p) => ({ ...p, payments: rows }));
          markOk(`${rows.length} B2B payment(s) synced.`, `${rows.length} B2B भुगतान सिंक हुए।`);
        }, onSyncErr)
      );
      if (!ordersOverride) unsubs.push(mod.subscribeB2bOrdersForTenant(user.tenantId, role, setLocalOrders, onSyncErr));
    });
    return () => { active = false; unsubs.forEach((u) => u()); };
  }, [dataMode, user.tenantId, role, ordersOverride]);

  const allOrders = ordersOverride ?? localOrders;
  const myOrders = useMemo(
    () =>
      allOrders.filter((o) =>
        role === 'DISTRIBUTOR' ? o.distributorTenantId === user.tenantId : o.retailerTenantId === user.tenantId
      ),
    [allOrders, role, user.tenantId]
  );

  const myInvoices = useMemo(
    () =>
      finStore.invoices.filter((i) =>
        role === 'DISTRIBUTOR' ? i.distributorTenantId === user.tenantId : i.retailerTenantId === user.tenantId
      ),
    [finStore.invoices, role, user.tenantId]
  );

  const ledgerSummary = useMemo(
    () =>
      computeB2bPartyLedgerSummary({
        tenantId: user.tenantId,
        role,
        invoices: finStore.invoices,
        payments: finStore.payments
      }),
    [user.tenantId, role, finStore.invoices, finStore.payments]
  );

  const reconRows = useMemo(
    () =>
      computeSharedB2bReconciliation({
        orders: myOrders,
        invoices: finStore.invoices,
        payments: finStore.payments,
        tenantId: user.tenantId
      }),
    [myOrders, finStore.invoices, finStore.payments, user.tenantId]
  );

  const readyToInvoiceOrders = useMemo(
    () =>
      myOrders.filter(
        (o) =>
          o.status === 'DELIVERED' &&
          !finStore.invoices.some((i) => i.orderId === o.id)
      ),
    [myOrders, finStore.invoices]
  );

  const persistFin = (next: B2bLocalFinanceStore) => {
    setFinStore(next);
    saveLocalB2bFinanceStore(dataMode, next);
  };

  const persistOrderUpdate = (updated: B2bSharedOrder) => {
    const nextList = [updated, ...localOrders.filter((o) => o.id !== updated.id)];
    setLocalOrders(nextList);
    saveLocalB2bOrdersStore(dataMode, { orders: nextList });
    onOrderUpdated?.(updated, true);
  };

  const handleGenerateInvoice = async (ord: B2bSharedOrder) => {
    setErrorMsg(null);
    const res = generateLinkedB2bInvoiceAndPostAccounting({
      order: ord, distributorGstin: role === 'DISTRIBUTOR' ? businessGstin : undefined, distributorStateCode: stateCode,
      retailerGstin: role === 'RETAILER' ? businessGstin : undefined, retailerStateCode: stateCode,
      existingInvoices: finStore.invoices, actorName: user.displayName
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE' && !res.duplicateSkipped) {
      const recon = computeSharedB2bReconciliation({ orders: [res.updatedOrder], invoices: [res.invoice], payments: finStore.payments, tenantId: user.tenantId })[0];
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode, actionLabelEn: `Linked GST Invoice ${res.invoice.salesInvoiceNumber}`, actionLabelHinglish: `लिंक GST इनवॉइस ${res.invoice.salesInvoiceNumber}`,
        onBannerChange: setCloudBanner,
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bLinkedInvoiceInFirestore({ invoice: res.invoice, updatedOrder: res.updatedOrder, reconciliation: recon })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    } else if (!res.duplicateSkipped) {
      setCloudBanner({ status: 'DEMO_SANDBOX', messageEn: `Invoice ${res.invoice.salesInvoiceNumber} saved in Demo Sandbox.`, messageHinglish: `इनवॉइस ${res.invoice.salesInvoiceNumber} डेमो सैंडबॉक्स में सेव हुआ।` });
    }
    persistFin({
      ...finStore,
      invoices: res.duplicateSkipped ? finStore.invoices : [res.invoice, ...finStore.invoices],
      journals: res.duplicateSkipped ? finStore.journals : [res.distributorJournal, res.retailerJournal, ...finStore.journals],
      stockMovements: res.duplicateSkipped ? finStore.stockMovements : [...res.distributorStockMovements, ...res.retailerStockMovements, ...finStore.stockMovements]
    });
    persistOrderUpdate(res.updatedOrder);
    onNotify(
      b2bText(
        lang,
        `Generated linked Invoice ${res.invoice.salesInvoiceNumber} & posted balanced Sales + Purchase journals.`,
        `लिंक इनवॉइस ${res.invoice.salesInvoiceNumber} बन गया और दोनों बही-खातों में संतुलित जर्नल दर्ज हुआ।`
      )
    );
  };

  const handleVerifyGrn = async (inv: B2bLinkedInvoice) => {
    setErrorMsg(null);
    const ord = myOrders.find((o) => o.id === inv.orderId);
    if (!ord) return;
    const res = verifyB2bGrnAndPostRetailerInventory({
      order: ord,
      invoice: inv,
      retailerOutletId: user.branchIds[0] || 'shop-main-01',
      actorName: user.displayName
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE' && !res.alreadyPosted) {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Verify GRN (${inv.purchaseInvoiceNumber})`,
        actionLabelHinglish: `मिले हुए माल की पुष्टि (${inv.purchaseInvoiceNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleVerifyGrn(inv); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bGrnVerificationInFirestore(res.updatedInvoice)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistFin({
      ...finStore,
      invoices: finStore.invoices.map((i) => (i.id === inv.id ? res.updatedInvoice : i)),
      stockMovements: [...res.retailerStockMovements, ...finStore.stockMovements]
    });
    onNotify(b2bText(lang, `Verified GRN & updated shop stock for ${inv.purchaseInvoiceNumber}.`, `${inv.purchaseInvoiceNumber} का GRN सत्यापित हुआ और दुकान का स्टॉक अपडेट हो गया।`));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setErrorMsg(null);
    const res = recordB2bPaymentSettlement({
      invoice: payTarget.inv,
      order: payTarget.ord,
      amountPaidINR: payAmount,
      paymentMode: payMode,
      tdsRatePercent: payTdsPct,
      referenceNo: payRefNo,
      actorTenantId: user.tenantId,
      actorName: user.displayName,
      existingPayments: finStore.payments
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE' && !res.duplicateSkipped) {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Payment ${formatINR(res.payment.amountPaidINR)} (${res.payment.paymentMode})`,
        actionLabelHinglish: `भुगतान ${formatINR(res.payment.amountPaidINR)} (${res.payment.paymentMode})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () =>
          (await import('../../lib/storageB2bCommerceService')).saveB2bPaymentSettlementInFirestore({
            payment: res.payment,
            updatedInvoice: res.updatedInvoice,
            updatedOrder: res.updatedOrder
          })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
      if (cloudRes.duplicateAlreadyProcessed) {
        onNotify(b2bText(lang, 'Payment was already processed in cloud (duplicate safely skipped).', 'यह भुगतान पहले ही क्लाउड में दर्ज है (डुप्लिकेट रोका गया)।'));
        setPayTarget(null);
        return;
      }
    }
    persistFin({
      ...finStore,
      invoices: finStore.invoices.map((i) => (i.id === res.updatedInvoice.id ? res.updatedInvoice : i)),
      payments: res.duplicateSkipped ? finStore.payments : [res.payment, ...finStore.payments],
      journals: res.duplicateSkipped
        ? finStore.journals
        : [res.distributorReceiptJournal, res.retailerPaymentJournal, ...finStore.journals]
    });
    persistOrderUpdate(res.updatedOrder);
    setPayTarget(null);
    setPayRefNo('');
    onNotify(
      b2bText(
        lang,
        `Recorded ${payMode} payment ${formatINR(res.payment.amountPaidINR)} — Remaining due ${formatINR(res.updatedInvoice.balanceDueINR)}.`,
        `${payMode} भुगतान ${formatINR(res.payment.amountPaidINR)} दर्ज हुआ — शेष बकाया ${formatINR(res.updatedInvoice.balanceDueINR)}।`
      )
    );
  };

  return (
    <div data-testid="b2b-invoicing-recon-panel" className="space-y-4 text-xs">
      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? undefined} />

      {/* Dual-Party Ledger Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">
            {role === 'DISTRIBUTOR' ? b2bText(lang, 'Total B2B Billed', 'कुल B2B बिक्री बिल') : b2bText(lang, 'Total B2B Purchases', 'कुल B2B खरीद बिल')}
          </p>
          <p data-testid="b2b-ledger-invoiced" className="mt-1 text-base font-black text-slate-900">
            {formatINR(ledgerSummary.totalInvoicedINR)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">
            {role === 'DISTRIBUTOR' ? b2bText(lang, 'Collections Received', 'प्राप्त भुगतान') : b2bText(lang, 'Payments Sent', 'किया गया भुगतान')}
          </p>
          <p data-testid="b2b-ledger-paid" className="mt-1 text-base font-black text-emerald-800">
            {formatINR(ledgerSummary.totalPaidINR)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">
            {role === 'DISTRIBUTOR' ? b2bText(lang, 'Retailer Receivable', 'रिटेलर से लेना बाकी') : b2bText(lang, 'Supplier Payable', 'सप्लायर को देना बाकी')}
          </p>
          <p data-testid="b2b-ledger-outstanding" className="mt-1 text-base font-black text-indigo-900">
            {formatINR(ledgerSummary.totalOutstandingINR)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">{b2bText(lang, 'Overdue Balance', 'ओवरड्यू बकाया')}</p>
          <p className={`mt-1 text-base font-black ${ledgerSummary.overdueCount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {formatINR(ledgerSummary.overdueAmountINR)} ({ledgerSummary.overdueCount})
          </p>
        </div>
      </div>

      {errorMsg && (
        <p role="alert" data-testid="b2b-fin-error" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* Delivered Orders Ready for Linked GST Invoicing */}
      {readyToInvoiceOrders.length > 0 && (
        <div data-testid="b2b-ready-to-invoice-card" className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4 shadow-sm space-y-2.5">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-950">
            <FileText className="h-4 w-4 text-emerald-700" />
            <span>
              {b2bText(
                lang,
                `Delivered Orders Ready for Linked GST Invoicing & Accounting (${readyToInvoiceOrders.length})`,
                `डिलीवर ऑर्डर — लिंक GST इनवॉइस व अकाउंटिंग के लिए तैयार (${readyToInvoiceOrders.length})`
              )}
            </span>
          </p>
          {readyToInvoiceOrders.map((ord) => (
            <div key={ord.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white p-3">
              <div>
                <p className="font-mono font-extrabold text-slate-900">{ord.transactionRef} • {ord.retailerBusinessName}</p>
                <p className="text-[11px] text-slate-600">{formatINR(ord.grandTotalINR)} • {ord.deliveryPod?.podRef || ord.status}</p>
              </div>
              <button
                type="button"
                data-testid={`b2b-generate-inv-btn-${ord.id}`}
                onClick={() => void handleGenerateInvoice(ord)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800"
              >
                <FileText className="h-4 w-4" />
                <span>{b2bText(lang, 'Generate Linked GST Invoice', 'लिंक GST इनवॉइस बनाएँ')}</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Linked Invoices & Payment Settlement Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <IndianRupee className="h-4 w-4 text-indigo-700" />
          <span>{b2bText(lang, `Linked GST Invoices & Settlements (${myInvoices.length})`, `लिंक GST इनवॉइस और भुगतान (${myInvoices.length})`)}</span>
        </h4>
        {myInvoices.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center font-semibold text-slate-500">
            {b2bText(lang, 'No linked B2B GST invoices yet. Confirm delivery on an order to generate linked invoices & balanced journals.', 'अभी कोई लिंक B2B GST इनवॉइस नहीं है। ऑर्डर की डिलीवरी पुष्टि के बाद इनवॉइस बनाएँ।')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {myInvoices.map((inv) => {
              const linkedOrd = myOrders.find((o) => o.id === inv.orderId);
              return (
                <div key={inv.id} data-testid={`b2b-inv-card-${inv.id}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-extrabold text-slate-900">
                        {role === 'DISTRIBUTOR' ? inv.salesInvoiceNumber : inv.purchaseInvoiceNumber}{' '}
                        <span className="text-[10px] font-semibold text-slate-500">({inv.transactionRef})</span>
                      </p>
                      <p className="text-[11px] font-bold text-indigo-900">
                        {role === 'DISTRIBUTOR' ? inv.retailerBusinessName : inv.distributorBusinessName} • {inv.isInterState ? 'IGST' : 'CGST+SGST'} ({formatINR(inv.totalGstINR)})
                      </p>
                      <p className="text-[10px] text-slate-600">
                        {b2bText(lang, 'Vouchers:', 'वाउचर:')} {inv.distributorJournalVoucher} / {inv.retailerJournalVoucher}
                        {inv.eWayBillRequired ? ' • E-Way Bill' : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-indigo-950">{inv.paymentStatus}</span>
                      <p className="mt-0.5 text-sm font-black text-slate-900">
                        {formatINR(inv.grandTotalINR)} ({b2bText(lang, 'Due:', 'बकाया:')} {formatINR(inv.balanceDueINR)})
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {inv.balanceDueINR > 0.01 && linkedOrd && (
                      <button
                        type="button"
                        data-testid={`b2b-record-pay-btn-${inv.id}`}
                        onClick={() => {
                          setPayTarget({ inv, ord: linkedOrd });
                          setPayAmount(inv.balanceDueINR);
                          setPayTdsPct(0);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white"
                      >
                        <IndianRupee className="h-4 w-4" />
                        <span>{b2bText(lang, 'Record Payment', 'भुगतान दर्ज करें')}</span>
                      </button>
                    )}
                    {role === 'RETAILER' && !inv.grnVerified && (
                      <button
                        type="button"
                        data-testid={`b2b-verify-grn-btn-${inv.id}`}
                        onClick={() => void handleVerifyGrn(inv)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
                      >
                        <PackageCheck className="h-4 w-4" />
                        <span>{b2bText(lang, 'Verify GRN & Post Stock', 'GRN सत्यापित करें व स्टॉक जोड़ें')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`b2b-inv-pdf-btn-${inv.id}`}
                      onClick={() => void downloadB2bTaxInvoicePdf(inv, linkedOrd).then((r) => onNotify(r.ok ? b2bText(lang, `Downloaded ${r.filename}`, `${r.filename} डाउनलोड हुआ`) : (r.error || 'PDF error')))}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-800"
                    >
                      <FileText className="h-4 w-4" />
                      <span>{b2bText(lang, 'Invoice PDF', 'बिल PDF')}</span>
                    </button>
                    {finStore.payments.find((p) => p.invoiceId === inv.id) && (
                      <button
                        type="button"
                        data-testid={`b2b-receipt-pdf-btn-${inv.id}`}
                        onClick={() => {
                          const latestPay = finStore.payments.find((p) => p.invoiceId === inv.id)!;
                          void downloadB2bPaymentReceiptPdf(latestPay, inv).then((r) => onNotify(r.ok ? b2bText(lang, `Downloaded ${r.filename}`, `${r.filename} डाउनलोड हुआ`) : (r.error || 'PDF error')));
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-bold text-indigo-900"
                      >
                        <IndianRupee className="h-4 w-4" />
                        <span>{b2bText(lang, 'Receipt PDF', 'रसीद PDF')}</span>
                      </button>
                    )}
                    <a
                      href={buildB2bInvoiceWhatsappUrl(inv, lang)}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`b2b-inv-wa-link-${inv.id}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-900"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{b2bText(lang, 'WhatsApp Bill', 'WhatsApp बिल')}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Shared Transaction Reconciliation View */}
      <div data-testid="b2b-shared-reconciliation-card" className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Scale className="h-4 w-4 text-indigo-700" />
          <span>{b2bText(lang, `Shared Transaction Reconciliation (${reconRows.length})`, `साझा लेन-देन मिलान (${reconRows.length})`)}</span>
        </h4>
        {reconRows.length === 0 ? (
          <p className="text-slate-500">{b2bText(lang, 'No shared B2B transactions to reconcile yet.', 'मिलान के लिए अभी कोई B2B लेन-देन नहीं है।')}</p>
        ) : (
          <div className="space-y-2">
            {reconRows.map((row) => (
              <div
                key={row.transactionRef}
                data-testid={`b2b-recon-row-${row.transactionRef}`}
                className={`rounded-xl border p-3 space-y-1.5 ${
                  row.reconciled ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-300 bg-amber-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono font-extrabold text-slate-900">
                    {row.transactionRef} • {row.retailerPoNumber} / {row.distributorSoNumber}
                  </p>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black ${row.reconciled ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white'}`}>
                    {row.reconciled ? <CheckCircle2 className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                    <span>{row.reconciled ? b2bText(lang, 'RECONCILED', 'मिलान सटीक') : b2bText(lang, 'ATTENTION', 'जाँच ज़रूरी')}</span>
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-700">
                  {row.orderStatus} • {b2bText(lang, 'Invoiced:', 'इनवॉइस:')} {formatINR(row.invoicedTotalINR)} • {b2bText(lang, 'Paid:', 'भुगतान:')} {formatINR(row.totalPaidINR)} • {b2bText(lang, 'Due:', 'बकाया:')} {formatINR(row.outstandingBalanceINR)}
                </p>
                {row.mismatches.map((mm) => (
                  <p key={mm.code} className="text-[11px] font-bold text-amber-950">
                    • {lang === 'hinglish' || lang === 'hi' ? mm.messageHinglish : mm.messageEn}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      <B2bBooksApprovalPanel role={role} user={user} dataMode={dataMode} invoices={myInvoices} payments={finStore.payments} lang={lang} onNotify={onNotify} />

      {payTarget && (
        <div role="dialog" aria-modal="true" data-testid="b2b-payment-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={(e) => void handleRecordPayment(e)} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-slate-900">
              {b2bText(lang, `Record Payment — ${payTarget.inv.transactionRef}`, `भुगतान दर्ज करें — ${payTarget.inv.transactionRef}`)}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Amount (₹)', 'राशि (₹)')}</span>
                <input type="number" min={1} step="0.01" data-testid="b2b-pay-amount-input" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base font-bold" />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Mode', 'माध्यम')}</span>
                <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base">
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">NEFT / IMPS</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'TDS % (if any)', 'TDS % (यदि लागू)')}</span>
                <input type="number" min={0} max={10} step="0.1" value={payTdsPct} onChange={(e) => setPayTdsPct(Math.max(0, Number(e.target.value) || 0))} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'UTR / Ref No.', 'UTR / संदर्भ नं.')}</span>
                <input type="text" data-testid="b2b-pay-ref-input" value={payRefNo} onChange={(e) => setPayRefNo(e.target.value)} placeholder="UTR / Cheque #" className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayTarget(null)} className="min-h-[48px] rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" data-testid="b2b-pay-submit-btn" className="min-h-[48px] rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Save Payment & Sync Ledgers', 'भुगतान सेव व लेज़र सिंक करें')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
