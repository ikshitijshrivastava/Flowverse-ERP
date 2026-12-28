import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  History,
  IndianRupee,
  Plus,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  UserPlus
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  JournalEntry,
  ProductSKU,
  RetailExpiryDamageReturn,
  RetailPurchaseBill,
  RetailPurchaseDebitNote,
  RetailSupplier,
  RetailSupplierPayment,
  StockMovement,
  UserProfile
} from '../../types/domain';
import {
  buildSupplierPayableSummary,
  buildSupplierPriceHistory,
  createInlineRetailSupplier,
  createRetailExpiryDamageReturn,
  createRetailQuickPurchaseBill,
  evaluateRetailPurchaseLine,
  findLastPurchaseBillForSupplier,
  findLastPurchaseLineForSku,
  recordRetailSupplierPayment,
  RetailPurchaseLineInput,
  updateExpiryReturnCreditNoteStatus
} from '../../lib/retailPurchasesEngine';
import { rText } from '../../lib/retailFlowConfig';
import { getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { formatINR } from '../../lib/indianFormat';
import { emitPurchaseOperationalEvents } from '../../lib/pilotMonitoringEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  products: ProductSKU[];
  outletId: string;
  incomingConfirmedBill?: RetailPurchaseBill | null;
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onNotify: (msg: string) => void;
}

type PurchSubTab = 'QUICK_BILL' | 'PAYABLES' | 'RETURNS' | 'PRICE_HISTORY';

const PURCH_STORAGE_PREFIX = 'distflow_retail_purchases_v55_';

interface StoredPurchasesState {
  suppliers: RetailSupplier[];
  bills: RetailPurchaseBill[];
  debitNotes: RetailPurchaseDebitNote[];
  expiryReturns: RetailExpiryDamageReturn[];
  payments: RetailSupplierPayment[];
}

function loadPurchasesState(tenantId: string): StoredPurchasesState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${PURCH_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredPurchasesState>;
        if (Array.isArray(parsed.suppliers) && parsed.suppliers.length > 0) {
          return {
            suppliers: parsed.suppliers,
            bills: Array.isArray(parsed.bills) ? parsed.bills : [],
            debitNotes: Array.isArray(parsed.debitNotes) ? parsed.debitNotes : [],
            expiryReturns: Array.isArray(parsed.expiryReturns) ? parsed.expiryReturns : [],
            payments: Array.isArray(parsed.payments) ? parsed.payments : []
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    suppliers: [
      {
        id: 'rsup-demo-1',
        name: 'Sri Balaji FMCG Agencies',
        phone: '9845055555',
        gstin: '29AABCU9603R1ZJ',
        stateCode: '29',
        creditDays: 15,
        leadTimeDays: 2,
        active: true,
        createdAt: getIstDateTimeIso()
      }
    ],
    bills: [],
    debitNotes: [],
    expiryReturns: [],
    payments: []
  };
}

export const RetailPurchasesPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  products,
  outletId,
  incomingConfirmedBill,
  onPostSharedStockMovements,
  onPostSharedJournal,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<PurchSubTab>('QUICK_BILL');
  const [state, setState] = useState<StoredPurchasesState>(() => loadPurchasesState(user.tenantId));

  // Inline Supplier Creator state
  const [showAddSup, setShowAddSup] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupGstin, setNewSupGstin] = useState('');
  const [newSupCreditDays, setNewSupCreditDays] = useState(15);

  // Quick Purchase Bill (No PO) form state
  const [supplierId, setSupplierId] = useState<string>(state.suppliers[0]?.id ?? '');
  const [invNo, setInvNo] = useState('');
  const [invDate, setInvDate] = useState(getIstDateIso());
  const [draftLines, setDraftLines] = useState<RetailPurchaseLineInput[]>(() =>
    products[0]
      ? [{ sku: products[0], billedQty: 10, freeQty: 1, shortQty: 0, damagedQty: 0, unitRate: products[0].purchasePrice || 40, tradeDiscountPercent: 2, mrp: products[0].mrp }]
      : []
  );
  const [addSkuId, setAddSkuId] = useState<string>(products[0]?.id ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Payables Payment state
  const [paySupId, setPaySupId] = useState<string>(state.suppliers[0]?.id ?? '');
  const [payAmt, setPayAmt] = useState<number>(1000);
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'CHEQUE'>('UPI');
  const [payRef, setPayRef] = useState('');

  // Expiry/Damage Return state
  const [retKind, setRetKind] = useState<'EXPIRY' | 'DAMAGE'>('EXPIRY');
  const [retSkuId, setRetSkuId] = useState<string>(products[0]?.id ?? '');
  const [retQty, setRetQty] = useState<number>(2);
  const [retBatch, setRetBatch] = useState('');

  const persist = (next: StoredPurchasesState) => {
    setState(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${PURCH_STORAGE_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const allBills = useMemo(() => {
    if (!incomingConfirmedBill) return state.bills;
    return state.bills.some((b) => b.id === incomingConfirmedBill.id)
      ? state.bills
      : [incomingConfirmedBill, ...state.bills];
  }, [state.bills, incomingConfirmedBill]);

  const activeSupplier = state.suppliers.find((s) => s.id === supplierId) ?? state.suppliers[0];
  const supplyType: 'INTRA_STATE' | 'INTER_STATE' =
    activeSupplier?.stateCode && activeSupplier.stateCode !== companySettings.stateCode
      ? 'INTER_STATE'
      : 'INTRA_STATE';

  const evaluatedPreview = useMemo(
    () =>
      draftLines.map((ln) => {
        const prev = findLastPurchaseLineForSku(allBills, ln.sku.id, supplierId);
        return evaluateRetailPurchaseLine({
          line: ln,
          supplyType,
          previousPurchaseRate: prev?.unitRate,
          previousMrp: prev?.mrp
        });
      }),
    [draftLines, allBills, supplierId, supplyType]
  );

  const payableSummary = useMemo(
    () => buildSupplierPayableSummary(state.suppliers, allBills),
    [state.suppliers, allBills]
  );

  const priceHistory = useMemo(() => buildSupplierPriceHistory(allBills), [allBills]);

  const handleCreateSupplierInline = () => {
    setErrorMsg(null);
    const res = createInlineRetailSupplier({
      name: newSupName,
      phone: newSupPhone,
      gstin: newSupGstin,
      creditDays: newSupCreditDays
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    persist({ ...state, suppliers: [res.supplier, ...state.suppliers] });
    setSupplierId(res.supplier.id);
    setPaySupId(res.supplier.id);
    setShowAddSup(false);
    setNewSupName('');
    setNewSupPhone('');
    setNewSupGstin('');
    onNotify(rText(lang, `Added supplier "${res.supplier.name}" inline.`, `सप्लायर "${res.supplier.name}" जुड़ गया।`));
  };

  const handleSameAsLastPurchase = () => {
    const last = findLastPurchaseBillForSupplier(allBills, supplierId);
    if (!last) {
      onNotify(rText(lang, 'No previous purchase bill from this supplier yet.', 'इस सप्लायर का कोई पिछला बिल नहीं मिला।'));
      return;
    }
    const skuMap = new Map(products.map((p) => [p.id, p]));
    const prefilled: RetailPurchaseLineInput[] = [];
    for (const ln of last.lines) {
      const sku = skuMap.get(ln.skuId);
      if (!sku) continue;
      prefilled.push({
        sku,
        billedQty: ln.billedQty,
        freeQty: ln.freeQty,
        shortQty: 0,
        damagedQty: 0,
        unitRate: ln.unitRate,
        tradeDiscountPercent: ln.tradeDiscountPercent,
        gstRate: ln.gstRate,
        mrp: ln.mrp,
        batchNumber: ln.batchNumber,
        expiryDate: ln.expiryDate
      });
    }
    setDraftLines(prefilled);
    onNotify(rText(lang, `Loaded ${prefilled.length} line(s) from ${last.supplierInvoiceNo}.`, `${last.supplierInvoiceNo} से आइटम भर दिए गए।`));
  };

  const handleSavePurchaseBill = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!activeSupplier) return;
    const res = createRetailQuickPurchaseBill({
      supplierInvoiceNo: invNo || `SUP-${Date.now().toString().slice(-5)}`,
      supplier: activeSupplier,
      outletId,
      shopStateCode: companySettings.stateCode || '29',
      invoiceDate: invDate,
      lines: draftLines,
      historicalBills: allBills,
      createdBy: user.displayName,
      debitNoteSeq: state.debitNotes.length + 1
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    persist({
      ...state,
      bills: [res.bill, ...allBills],
      debitNotes: res.debitNote ? [res.debitNote, ...state.debitNotes] : state.debitNotes
    });
    onPostSharedStockMovements?.(res.stockMovements);
    onPostSharedJournal?.(res.journalEntry);
    void emitPurchaseOperationalEvents({
      tenantId: user.tenantId,
      shopId: outletId,
      shopLabel: companySettings.legalName || outletId,
      purchaseBill: res.bill,
      stockMovements: res.stockMovements
    });
    setInvNo('');
    onNotify(
      rText(
        lang,
        `Saved Purchase ${res.bill.supplierInvoiceNo} (${formatINR(res.bill.netPayableINR)})${res.debitNote ? ` + Debit Note ${res.debitNote.debitNoteNumber}` : ''}.`,
        `खरीद बिल ${res.bill.supplierInvoiceNo} सेव हुआ (${formatINR(res.bill.netPayableINR)})।`
      )
    );
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const sup = state.suppliers.find((s) => s.id === paySupId) ?? state.suppliers[0];
    if (!sup) return;
    const res = recordRetailSupplierPayment({
      paymentSeq: state.payments.length + 1,
      supplier: sup,
      bills: allBills,
      amountINR: payAmt,
      mode: payMode,
      referenceNo: payMode === 'CHEQUE' ? undefined : payRef,
      chequeNumber: payMode === 'CHEQUE' ? payRef : undefined,
      recordedBy: user.displayName
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    persist({
      ...state,
      bills: res.updatedBills,
      payments: [res.payment, ...state.payments]
    });
    onPostSharedJournal?.(res.journalEntry);
    setPayRef('');
    onNotify(rText(lang, `Paid ${formatINR(res.payment.amountINR)} to ${sup.name} (${res.payment.matchedBillIds.length} bill(s) matched).`, `${sup.name} को ${formatINR(res.payment.amountINR)} भुगतान दर्ज हुआ।`));
  };

  const handleLogExpiryReturn = (e: React.FormEvent) => {
    e.preventDefault();
    const sku = products.find((p) => p.id === retSkuId);
    if (!activeSupplier || !sku || retQty <= 0) return;
    const res = createRetailExpiryDamageReturn({
      returnSeq: state.expiryReturns.length + 1,
      supplier: activeSupplier,
      outletId,
      kind: retKind,
      items: [{ sku, qty: retQty, batchNumber: retBatch || undefined }],
      createdBy: user.displayName
    });
    persist({ ...state, expiryReturns: [res.returnDoc, ...state.expiryReturns] });
    onPostSharedStockMovements?.(res.stockMovements);
    setRetBatch('');
    onNotify(rText(lang, `Logged ${retKind} Return ${res.returnDoc.returnNumber} (CN Pending).`, `${res.returnDoc.returnNumber} वापसी दर्ज हुई।`));
  };

  return (
    <div data-testid="retail-purchases-panel" className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {([
          ['QUICK_BILL', rText(lang, 'Quick Purchase Bill (No PO)', 'तेज़ खरीद बिल (बिना PO)'), ShoppingCart],
          ['PAYABLES', `${rText(lang, 'Supplier Payables', 'सप्लायर भुगतान')} (${allBills.filter((b) => b.balanceDueINR > 0).length})`, IndianRupee],
          ['RETURNS', `${rText(lang, 'Expiry & Damage Returns', 'एक्सपायरी / डैमेज वापसी')} (${state.expiryReturns.length})`, RotateCcw],
          ['PRICE_HISTORY', rText(lang, 'Supplier Price History', 'रेट इतिहास'), History]
        ] as const).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            data-testid={`purch-subtab-${id}`}
            onClick={() => { setSubTab(id); setErrorMsg(null); }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
              subTab === id ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <p role="alert" data-testid="retail-purch-error" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* TAB 1: QUICK PURCHASE BILL */}
      {subTab === 'QUICK_BILL' && (
        <form onSubmit={handleSavePurchaseBill} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Quick Purchase Bill (No PO Required)', 'तेज़ खरीद बिल एंट्री (बिना PO)')}
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="purch-inline-supplier-toggle"
                onClick={() => setShowAddSup((v) => !v)}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-bold text-indigo-900"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{rText(lang, '+ New Supplier Inline', '+ नया सप्लायर जोड़ें')}</span>
              </button>
              <button
                type="button"
                data-testid="purch-same-as-last-btn"
                onClick={handleSameAsLastPurchase}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-900"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{rText(lang, 'Same as Last Purchase', 'पिछले बिल जैसा भरें')}</span>
              </button>
            </div>
          </div>

          {showAddSup && (
            <div data-testid="inline-supplier-form" className="grid gap-2 rounded-xl border-2 border-indigo-200 bg-indigo-50/50 p-3 sm:grid-cols-5">
              <input type="text" data-testid="inline-sup-name" value={newSupName} onChange={(e) => setNewSupName(e.target.value)} placeholder="Supplier Name" className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm" />
              <input type="tel" value={newSupPhone} onChange={(e) => setNewSupPhone(e.target.value)} placeholder="Phone" className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm" />
              <input type="text" value={newSupGstin} onChange={(e) => setNewSupGstin(e.target.value.toUpperCase())} placeholder="GSTIN (Optional)" className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs uppercase" />
              <input type="number" min={0} value={newSupCreditDays} onChange={(e) => setNewSupCreditDays(Number(e.target.value) || 0)} placeholder="Credit Days" className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm" />
              <button type="button" data-testid="inline-sup-save-btn" onClick={handleCreateSupplierInline} className="min-h-[40px] rounded-lg bg-indigo-600 px-3 font-bold text-white">
                {tUi(lang, 'ui_save_supplier_2398')}
              </button>
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-3">
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
              {state.suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.creditDays}d credit)</option>
              ))}
            </select>
            <input type="text" data-testid="purch-inv-no-input" value={invNo} onChange={(e) => setInvNo(e.target.value)} placeholder={rText(lang, 'Supplier Bill No.', 'सप्लायर बिल नंबर')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
            <input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
          </div>

          {/* Add SKU line control */}
          <div className="flex flex-wrap gap-2">
            <select value={addSkuId} onChange={(e) => setAddSkuId(e.target.value)} className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} (MRP {formatINR(p.mrp)})</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const sku = products.find((p) => p.id === addSkuId);
                if (!sku) return;
                setDraftLines((prev) => [
                  ...prev,
                  { sku, billedQty: 10, freeQty: 0, shortQty: 0, damagedQty: 0, unitRate: sku.purchasePrice || 40, tradeDiscountPercent: 0, mrp: sku.mrp }
                ]);
              }}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 font-bold text-white"
            >
              <Plus className="h-4 w-4" /> {tUi(lang, 'ui_add_item_1381')}
            </button>
          </div>

          {/* Editable Lines + Rate Change / MRP / Suggested Price Advisor + Short/Damaged Check */}
          <div className="space-y-2.5">
            {draftLines.map((ln, idx) => {
              const ev = evaluatedPreview[idx];
              return (
                <div key={`${ln.sku.id}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-extrabold text-slate-900">{ln.sku.name}</p>
                    <span className="font-extrabold text-emerald-800">{ev ? formatINR(ev.lineTotal) : ''}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    <label className="text-[10px] font-bold text-slate-600">
                      {tUi(lang, 'ui_billed_qty_6f6e')}
                      <input type="number" min={0} value={ln.billedQty} onChange={(e) => setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, billedQty: Number(e.target.value) || 0 } : x)))} className="mt-0.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                    </label>
                    <label className="text-[10px] font-bold text-slate-600">
                      {tUi(lang, 'ui_free_scheme_qty_45b6')}
                      <input type="number" min={0} value={ln.freeQty ?? 0} onChange={(e) => setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, freeQty: Number(e.target.value) || 0 } : x)))} className="mt-0.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                    </label>
                    <label className="text-[10px] font-bold text-slate-600">
                      {tUi(lang, 'ui_rate_9943')}
                      <input type="number" min={0} step="0.01" value={ln.unitRate} onChange={(e) => setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, unitRate: Number(e.target.value) || 0 } : x)))} className="mt-0.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                    </label>
                    <label className="text-[10px] font-bold text-slate-600">
                      {tUi(lang, 'ui_trade_disc_abb6')}
                      <input type="number" min={0} max={100} value={ln.tradeDiscountPercent ?? 0} onChange={(e) => setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, tradeDiscountPercent: Number(e.target.value) || 0 } : x)))} className="mt-0.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                    </label>
                    <label className="text-[10px] font-bold text-slate-600">
                      {tUi(lang, 'ui_short_dmg_qty_5791')}
                      <input type="number" min={0} value={ln.shortQty ?? 0} onChange={(e) => setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, shortQty: Number(e.target.value) || 0 } : x)))} className="mt-0.5 min-h-[38px] w-full rounded-lg border border-amber-300 bg-white px-2 text-xs font-bold" />
                    </label>
                    <label className="text-[10px] font-bold text-slate-600">
                      {tUi(lang, 'ui_new_mrp_3e2f')}
                      <input type="number" min={0} step="0.01" value={ln.mrp ?? ln.sku.mrp} onChange={(e) => setDraftLines((p) => p.map((x, i) => (i === idx ? { ...x, mrp: Number(e.target.value) || 0 } : x)))} className="mt-0.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                    </label>
                  </div>
                  {ev && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-indigo-900">
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold">
                        <TrendingUp className="h-3 w-3" />
                        Margin @ current price: {ev.marginOnCurrentPricePercent}% • Suggested Sell: {formatINR(ev.suggestedNewSellingPrice ?? ev.mrp)}
                      </span>
                      {ev.mrpChanged && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                          MRP changed: {formatINR(ev.previousMrp ?? 0)} → {formatINR(ev.mrp)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button type="submit" data-testid="purch-save-bill-btn" className="flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>{rText(lang, 'Save Purchase Bill & Post Stock/Accounts', 'खरीद बिल सेव करें और स्टॉक जोड़ें')}</span>
          </button>
        </form>
      )}

      {/* TAB 2: SUPPLIER PAYABLES */}
      {subTab === 'PAYABLES' && (
        <div data-testid="retail-supplier-payables" className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-6">
            {payableSummary.map((s) => (
              <div key={s.supplierId} className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm space-y-1">
                <div className="flex justify-between">
                  <p className="font-extrabold text-slate-900">{s.supplierName}</p>
                  <span className="font-extrabold text-rose-700">{formatINR(s.totalBalanceDueINR)}</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {s.unpaidBillsCount} unpaid bill(s) • Credit: {s.creditDays}d • Overdue: {formatINR(s.overdueAmountINR)}
                </p>
              </div>
            ))}
          </div>

          <form onSubmit={handleRecordPayment} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-6">
            <h4 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Pay Supplier (Cash / UPI / Cheque Matched to Bills)', 'सप्लायर भुगतान (Cash / UPI / Cheque)')}
            </h4>
            <select value={paySupId} onChange={(e) => setPaySupId(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
              {state.suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={1} value={payAmt} onChange={(e) => setPayAmt(Number(e.target.value) || 0)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base font-bold" />
              <select value={payMode} onChange={(e) => setPayMode(e.target.value as 'CASH' | 'UPI' | 'CHEQUE')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>
            <input type="text" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder={payMode === 'CHEQUE' ? 'Cheque Number' : 'UPI / Ref No.'} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base" />
            <button type="submit" data-testid="purch-record-payment-btn" className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white">
              {rText(lang, 'Record Supplier Payment', 'भुगतान दर्ज करें')}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: EXPIRY & DAMAGE RETURNS + CREDIT NOTE TRACKER */}
      {subTab === 'RETURNS' && (
        <div data-testid="retail-expiry-returns" className="space-y-3">
          <form onSubmit={handleLogExpiryReturn} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
            <h4 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Log Expiry / Damage Return & Track Supplier Credit Note', 'एक्सपायरी / डैमेज वापसी और Credit Note ट्रैक')}
            </h4>
            <div className="grid gap-2 sm:grid-cols-4">
              <select value={retKind} onChange={(e) => setRetKind(e.target.value as 'EXPIRY' | 'DAMAGE')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
                <option value="EXPIRY">{tUi(lang, 'ui_expiry_return_ce9e')}</option>
                <option value="DAMAGE">{tUi(lang, 'ui_damage_return_9e81')}</option>
              </select>
              <select value={retSkuId} onChange={(e) => setRetSkuId(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="number" min={1} value={retQty} onChange={(e) => setRetQty(Number(e.target.value) || 1)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base font-bold" />
              <input type="text" value={retBatch} onChange={(e) => setRetBatch(e.target.value)} placeholder="Batch No." className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
            </div>
            <button type="submit" data-testid="purch-log-return-btn" className="min-h-[48px] rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-extrabold text-white">
              {rText(lang, 'Log Supplier Return', 'वापसी दर्ज करें')}
            </button>
          </form>

          {state.expiryReturns.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
              <div>
                <p className="font-mono font-extrabold text-slate-900">{r.returnNumber} • {r.kind} ({r.supplierName})</p>
                <p className="text-[11px] text-slate-500">Value: {formatINR(r.totalReturnValueINR)} • Status: <strong>{r.creditNoteStatus}</strong></p>
              </div>
              {r.creditNoteStatus === 'PENDING_CN' && (
                <button
                  type="button"
                  onClick={() =>
                    persist({
                      ...state,
                      expiryReturns: state.expiryReturns.map((x) =>
                        x.id === r.id ? updateExpiryReturnCreditNoteStatus(x, 'CN_RECEIVED', `CN-${r.returnNumber}`, r.totalReturnValueINR) : x
                      )
                    })
                  }
                  className="min-h-[40px] rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white"
                >
                  {tUi(lang, 'ui_mark_cn_received_2690')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: SUPPLIER PRICE HISTORY */}
      {subTab === 'PRICE_HISTORY' && (
        <div data-testid="retail-supplier-price-history" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs">
          <h4 className="mb-3 text-sm font-extrabold text-slate-900">
            {rText(lang, 'Supplier Price History', 'सप्लायर रेट इतिहास')}
          </h4>
          {priceHistory.length === 0 ? (
            <p className="text-slate-500">{rText(lang, 'Save purchase bills to compare supplier rates over time.', 'रेट तुलना देखने के लिए खरीद बिल सेव करें।')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2">{tUi(lang, 'ui_date_4474')}</th>
                    <th className="p-2">{tUi(lang, 'ui_item_7d74')}</th>
                    <th className="p-2">{tUi(lang, 'ui_supplier_ec13')}</th>
                    <th className="p-2 text-right">{tUi(lang, 'ui_rate_dcb6')}</th>
                    <th className="p-2 text-right">{tUi(lang, 'ui_eff_cost_4bb5')}</th>
                    <th className="p-2 text-right">MRP</th>
                  </tr>
                </thead>
                <tbody>
                  {priceHistory.map((h, i) => (
                    <tr key={`${h.invoiceNo}-${h.skuId}-${i}`} className="border-t border-slate-100">
                      <td className="p-2 font-mono">{h.date}</td>
                      <td className="p-2 font-bold">{h.skuName}</td>
                      <td className="p-2">{h.supplierName}</td>
                      <td className="p-2 text-right">{formatINR(h.unitRate)}</td>
                      <td className="p-2 text-right font-bold text-indigo-800">{formatINR(h.effectiveUnitCost)}</td>
                      <td className="p-2 text-right">{formatINR(h.mrp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
