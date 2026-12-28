import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  IndianRupee,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  JournalEntry,
  RetailDelivery,
  RetailDeliveryCashHandover,
  RetailDeliveryLineOutcome,
  StockMovement,
  UserProfile
} from '../../types/domain';
import {
  buildDeliveryLinks,
  buildOrderWhatsAppNotification,
  completeDeliveryWithPartialItems,
  computeDeliveryBoyRunningCashBalances,
  DEFAULT_DELIVERY_AREA_RULES,
  DEFAULT_DELIVERY_TIME_SLOTS,
  settleDeliveryBoyCashHandover
} from '../../lib/retailHomeDeliveryEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { SignaturePad } from '../SignaturePad';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  outletId: string;
  incomingDeliveries?: RetailDelivery[];
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onNotify: (msg: string) => void;
}

const DELIVERIES_STORAGE_PREFIX = 'distflow_retail_deliveries_v54_';

interface StoredDeliveryState {
  deliveries: RetailDelivery[];
  handovers: RetailDeliveryCashHandover[];
}

function loadDeliveryState(tenantId: string, outletId: string): StoredDeliveryState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${DELIVERIES_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredDeliveryState>;
        if (Array.isArray(parsed.deliveries)) {
          return {
            deliveries: parsed.deliveries,
            handovers: Array.isArray(parsed.handovers) ? parsed.handovers : []
          };
        }
      }
    }
  } catch {
    // ignore
  }
  const sampleDelivery: RetailDelivery = {
    id: 'rdel-demo-1',
    deliveryNumber: 'DEL-00001',
    outletId,
    orderId: 'rord-demo-1',
    orderNumber: 'ORD-00001',
    billId: 'rbill-demo-1',
    billNumber: 'RF-T1-00001',
    sequenceNo: 1,
    date: getIstDateIso(),
    timeSlot: DEFAULT_DELIVERY_TIME_SLOTS[0].label,
    areaName: DEFAULT_DELIVERY_AREA_RULES[0].areaName,
    customerName: 'Meera Nair',
    customerPhone: '9845077777',
    deliveryAddress: 'Flat 302, Green Park Residency, HSR Layout',
    assignedBoyUid: 'boy-ravi',
    assignedBoyName: 'Ravi Kumar (Delivery)',
    lines: [
      { skuId: 'sku-1', skuName: 'Loose Sugar 1kg', orderedQty: 2, deliveredQty: 2, rejectedQty: 0, unitPriceINR: 50 },
      { skuId: 'sku-2', skuName: 'Atta 5kg Pack', orderedQty: 1, deliveredQty: 1, rejectedQty: 0, unitPriceINR: 240 }
    ],
    originalBillAmountINR: 360,
    deliveryChargeINR: 20,
    adjustedPayableINR: 360,
    collectedAmountINR: 0,
    status: 'OUT_FOR_DELIVERY',
    reconciliationStatus: 'PENDING',
    updatedAt: getIstDateTimeIso(),
    syncStatus: 'LOCAL_ONLY'
  };
  return { deliveries: [sampleDelivery], handovers: [] };
}

const EMPTY_INCOMING: RetailDelivery[] = [];

export const RetailHomeDeliveryPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  outletId,
  incomingDeliveries = EMPTY_INCOMING,
  onPostSharedStockMovements,
  onPostSharedJournal,
  onNotify
}) => {
  const [state, setState] = useState<StoredDeliveryState>(() => loadDeliveryState(user.tenantId, outletId));
  const [activeDeliveryId, setActiveDeliveryId] = useState<string | null>(null);
  const [draftLines, setDraftLines] = useState<RetailDeliveryLineOutcome[]>([]);
  const [collectMode, setCollectMode] = useState<'CASH' | 'UPI' | 'KHATA'>('CASH');
  const [collectAmt, setCollectAmt] = useState<number>(0);
  const [podSig, setPodSig] = useState<string | undefined>(undefined);
  const [delError, setDelError] = useState<string | null>(null);
  const [handoverNote, setHandoverNote] = useState<string>('');

  // Merge any freshly dispatched deliveries seamlessly
  const mergedDeliveries = useMemo(() => {
    const map = new Map<string, RetailDelivery>();
    for (const d of state.deliveries) map.set(d.id, d);
    for (const inc of incomingDeliveries) {
      if (!map.has(inc.id)) map.set(inc.id, inc);
    }
    return Array.from(map.values()).sort((a, b) => a.sequenceNo - b.sequenceNo);
  }, [state.deliveries, incomingDeliveries]);

  const persist = (next: StoredDeliveryState) => {
    setState(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${DELIVERIES_STORAGE_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const boySummaries = useMemo(
    () => computeDeliveryBoyRunningCashBalances(mergedDeliveries),
    [mergedDeliveries]
  );

  const openDeliveryForm = (del: RetailDelivery) => {
    setActiveDeliveryId(del.id);
    setDraftLines(del.lines.map((l) => ({ ...l })));
    setCollectMode('CASH');
    setCollectAmt(del.adjustedPayableINR);
    setPodSig(undefined);
    setDelError(null);
  };

  const activeDelivery = mergedDeliveries.find((d) => d.id === activeDeliveryId) ?? null;

  const handleConfirmDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDelivery) return;
    setDelError(null);
    const res = completeDeliveryWithPartialItems({
      delivery: activeDelivery,
      lineOutcomes: draftLines,
      collectedAmountINR: collectAmt,
      paymentMode: collectMode,
      podSignatureDataUrl: podSig
    });
    if (!res.ok) {
      setDelError(res.error);
      return;
    }
    const nextDeliveries = mergedDeliveries.map((d) => (d.id === res.updatedDelivery.id ? res.updatedDelivery : d));
    persist({ ...state, deliveries: nextDeliveries });
    if (res.rejectedReturnMovements.length > 0) {
      onPostSharedStockMovements?.(res.rejectedReturnMovements);
    }
    setActiveDeliveryId(null);
    onNotify(
      rText(
        lang,
        `Delivery ${res.updatedDelivery.deliveryNumber} marked ${res.updatedDelivery.status} (${formatINR(res.updatedDelivery.collectedAmountINR)} ${res.updatedDelivery.paymentMode}).`,
        `डिलीवरी ${res.updatedDelivery.deliveryNumber} पूरी हुई (${formatINR(res.updatedDelivery.collectedAmountINR)})।`
      )
    );
  };

  const handleCashHandover = (boyUid: string, boyName: string, expectedCash: number) => {
    setDelError(null);
    const res = settleDeliveryBoyCashHandover({
      deliveryBoyUid: boyUid,
      deliveryBoyName: boyName,
      deliveries: mergedDeliveries,
      handedOverCashINR: expectedCash,
      receivedByManager: user.displayName,
      note: handoverNote
    });
    if (!res.ok) {
      setDelError(res.error);
      return;
    }
    persist({
      deliveries: res.updatedDeliveries,
      handovers: [res.handover, ...state.handovers]
    });
    onPostSharedJournal?.(res.journalEntry);
    setHandoverNote('');
    onNotify(
      rText(
        lang,
        `Cleared ${formatINR(res.handover.handedOverCashINR)} cash handover from ${boyName}. Posted to shared ledger.`,
        `${boyName} से ${formatINR(res.handover.handedOverCashINR)} कैश हैंडओवर प्राप्त हुआ।`
      )
    );
  };

  return (
    <div data-testid="retail-home-delivery-panel" className="space-y-4">
      {/* Running Cash Balance per Delivery Boy + Handover Clearance */}
      <div data-testid="delivery-boy-cash-balances" className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-indigo-600" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Delivery Boy Running Cash Balance & Handover', 'डिलीवरी बॉय कैश बैलेंस और हैंडओवर')}
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {rText(lang, 'Every delivery matched to Bill + Payment', 'हर डिलीवरी बिल व पेमेंट से लिंक है')}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {boySummaries.map((bs) => (
            <div key={bs.deliveryBoyUid} data-testid={`boy-cash-card-${bs.deliveryBoyUid}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <p className="font-extrabold text-slate-900">{bs.deliveryBoyName}</p>
                <p className="text-[11px] text-slate-600">
                  {tUi(lang, 'ui_pending_cash_8753')} <strong className="text-rose-700">{formatINR(bs.pendingCashBalanceINR)}</strong>
                  {bs.upiCollectedUnconfirmedINR > 0 ? ` • UPI (Unconfirmed): ${formatINR(bs.upiCollectedUnconfirmedINR)}` : ''}
                </p>
              </div>
              <button
                type="button"
                data-testid={`clear-handover-btn-${bs.deliveryBoyUid}`}
                disabled={bs.pendingCashBalanceINR <= 0}
                onClick={() => handleCashHandover(bs.deliveryBoyUid, bs.deliveryBoyName, bs.pendingCashBalanceINR)}
                className="min-h-[44px] rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-40"
              >
                {rText(lang, 'Clear at Handover', 'हैंडओवर पर क्लियर करें')}
              </button>
            </div>
          ))}
        </div>
      </div>

      {delError && (
        <p role="alert" data-testid="delivery-error-banner" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{delError}</span>
        </p>
      )}

      {/* Delivery Boy Phone View: Ordered Stop List */}
      <div data-testid="delivery-boy-phone-list" className="space-y-3">
        {mergedDeliveries.map((del) => {
          const links = buildDeliveryLinks({ customerPhone: del.customerPhone, deliveryAddress: del.deliveryAddress });
          const waOut = buildOrderWhatsAppNotification({
            kind: 'OUT_FOR_DELIVERY',
            shopName: companySettings.legalName,
            customerName: del.customerName,
            customerPhone: del.customerPhone,
            orderNumber: del.orderNumber,
            amountINR: del.adjustedPayableINR,
            deliveryBoyName: del.assignedBoyName,
            lang
          });
          const waBillPay = buildOrderWhatsAppNotification({
            kind: 'BILL_WITH_PAY_LINK',
            shopName: companySettings.legalName,
            customerName: del.customerName,
            customerPhone: del.customerPhone,
            orderNumber: del.orderNumber,
            billNumber: del.billNumber,
            amountINR: del.adjustedPayableINR,
            upiId: companySettings.upiId || 'shop@upi',
            lang
          });

          return (
            <div key={del.id} data-testid={`delivery-stop-card-${del.deliveryNumber}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-indigo-900">
                      #{del.sequenceNo} • {del.deliveryNumber}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold">
                      Bill {del.billNumber}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      del.reconciliationStatus === 'CASH_HANDED_OVER' || del.reconciliationStatus === 'MATCHED_BILL_AND_PAYMENT'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}>
                      {del.status} • {del.reconciliationStatus}
                    </span>
                  </div>
                  <p className="mt-1 font-extrabold text-slate-900">{del.customerName} ({del.customerPhone})</p>
                  <p className="text-[11px] text-slate-600">{del.deliveryAddress} • {del.timeSlot}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-slate-900">{formatINR(del.adjustedPayableINR)}</p>
                  <p className="text-[10px] text-slate-500">
                    {del.collectedAmountINR > 0 ? `Collected ${formatINR(del.collectedAmountINR)} (${del.paymentMode})` : 'Pending Collection'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {links.callUrl && (
                  <a data-testid={`delivery-call-${del.deliveryNumber}`} href={links.callUrl} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 font-bold text-white">
                    <Phone className="h-4 w-4" /> {tUi(lang, 'ui_call_c375')}
                  </a>
                )}
                {links.mapUrl && (
                  <a data-testid={`delivery-map-${del.deliveryNumber}`} href={links.mapUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800">
                    <MapPin className="h-4 w-4 text-indigo-600" /> {tUi(lang, 'ui_map_46f3')}
                  </a>
                )}
                <a href={waOut.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 font-bold text-emerald-900">
                  <MessageCircle className="h-4 w-4" /> {tUi(lang, 'ui_out_for_delivery_600d')}
                </a>
                <a data-testid={`delivery-wa-pay-${del.deliveryNumber}`} href={waBillPay.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white">
                  <MessageCircle className="h-4 w-4" /> {tUi(lang, 'ui_bill_pay_link_02f0')}
                </a>
                {(del.status === 'ASSIGNED' || del.status === 'OUT_FOR_DELIVERY') && (
                  <button
                    type="button"
                    data-testid={`open-complete-delivery-${del.deliveryNumber}`}
                    onClick={() => openDeliveryForm(del)}
                    className="flex min-h-[44px] items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 font-extrabold text-white"
                  >
                    <Bike className="h-4 w-4" />
                    <span>{rText(lang, 'Deliver / Partial / Collect', 'डिलीवरी व पेमेंट दर्ज करें')}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Complete / Partial Delivery + Collect Cash/UPI + Signature POD Modal */}
      {activeDelivery && (
        <div role="dialog" aria-modal="true" data-testid="complete-delivery-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3">
          <form onSubmit={handleConfirmDelivery} className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {activeDelivery.deliveryNumber} — {activeDelivery.customerName}
              </h3>
              <button type="button" onClick={() => setActiveDeliveryId(null)} className="min-h-[40px] rounded-xl bg-slate-100 px-3 font-bold">
                {tUi(lang, 'ui_close_d3d2')}
              </button>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-slate-700">{rText(lang, 'Items (Reduce Qty for Partial / Rejected Items)', 'आइटम मात्रा (वापस किए आइटम घटाएँ)')}</p>
              {draftLines.map((ln, idx) => (
                <div key={ln.skuId} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{ln.skuName} (Ordered: {ln.orderedQty})</span>
                    <input
                      type="number"
                      min={0}
                      max={ln.orderedQty}
                      value={ln.deliveredQty}
                      onChange={(e) => {
                        const dq = Math.max(0, Math.min(ln.orderedQty, Number(e.target.value) || 0));
                        const next = draftLines.map((x, i) =>
                          i === idx ? { ...x, deliveredQty: dq, rejectedQty: x.orderedQty - dq } : x
                        );
                        setDraftLines(next);
                        const nextPayable = next.reduce((s, x) => s + x.deliveredQty * x.unitPriceINR, 0) + activeDelivery.deliveryChargeINR;
                        setCollectAmt(nextPayable);
                      }}
                      className="min-h-[38px] w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono font-bold"
                    />
                  </div>
                  {ln.deliveredQty < ln.orderedQty && (
                    <input
                      type="text"
                      value={ln.rejectionReason ?? ''}
                      onChange={(e) =>
                        setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, rejectionReason: e.target.value } : x)))
                      }
                      placeholder={rText(lang, 'Reason for rejected item...', 'रिजेक्ट करने का कारण...')}
                      className="min-h-[38px] w-full rounded-lg border border-amber-300 bg-white px-2.5 text-xs"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_payment_mode_ad37')}</label>
                <select value={collectMode} onChange={(e) => setCollectMode(e.target.value as 'CASH' | 'UPI' | 'KHATA')} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
                  <option value="CASH">{tUi(lang, 'ui_cash_added_to_boy_running_cash_49ca')}</option>
                  <option value="UPI">{tUi(lang, 'ui_upi_unconfirmed_until_bank_match_31c5')}</option>
                  <option value="KHATA">{tUi(lang, 'ui_post_to_customer_credit_4683')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_amount_collected_5505')}</label>
                <input type="number" min={0} value={collectAmt} onChange={(e) => setCollectAmt(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base font-bold" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="font-bold text-slate-700 flex items-center gap-1">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>{rText(lang, 'Customer Digital Signature (POD)', 'ग्राहक के डिजिटल साइन (POD)')}</span>
              </p>
              <SignaturePad onChange={setPodSig} />
            </div>

            <button type="submit" data-testid="confirm-delivery-submit-btn" className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white">
              <CheckCircle2 className="h-4 w-4" />
              <span>{rText(lang, 'Mark Delivered & Match Bill', 'डिलीवर मार्क करें')}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
