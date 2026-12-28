import React from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  PauseCircle,
  Plus,
  ShoppingBag,
  Trash2
} from 'lucide-react';
import type {
  AppLanguage,
  PaymentMode,
  RetailCreditNote,
  RetailPriceTier,
  RetailShopConfig
} from '../../types/domain';
import type { calculateRetailBillTotals, RetailCartInputLine } from '../../lib/retailFlowEngine';
import { getRetailDocumentLabel, rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';

export type CounterPayChoice = 'CASH' | 'UPI' | 'SPLIT' | 'CREDIT' | 'BANK_TRANSFER';

interface Props {
  effectiveLang: AppLanguage;
  config: RetailShopConfig;
  cart: RetailCartInputLine[];
  setCart: React.Dispatch<React.SetStateAction<RetailCartInputLine[]>>;
  showHeldListSection: boolean;
  heldBillsCount?: number;
  onShowHeldBills?: () => void;
  handleHoldBill: () => void;
  showCustomerFields: boolean;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerPhone: string;
  setCustomerPhone: (v: string) => void;
  showDiscountTierFields: boolean;
  priceTier: RetailPriceTier;
  setPriceTier: (t: RetailPriceTier) => void;
  manualDiscountPct: number;
  setManualDiscountPct: (n: number) => void;
  liveCalc: ReturnType<typeof calculateRetailBillTotals> | null;
  activeExchangeCredit: RetailCreditNote | null;
  posError: string | null;
  paymentMode: PaymentMode;
  setPaymentMode: (m: PaymentMode) => void;
  counterPayChoice?: CounterPayChoice;
  setCounterPayChoice?: (c: CounterPayChoice) => void;
  splitCashINR?: number;
  setSplitCashINR?: (n: number) => void;
  receiptOpen?: boolean;
  handleCompleteBill: () => Promise<void>;
}

export const RetailPosCartPane: React.FC<Props> = ({
  effectiveLang,
  config,
  cart,
  setCart,
  showHeldListSection,
  heldBillsCount = 0,
  onShowHeldBills,
  handleHoldBill,
  showCustomerFields,
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  showDiscountTierFields,
  priceTier,
  setPriceTier,
  manualDiscountPct,
  setManualDiscountPct,
  liveCalc,
  activeExchangeCredit,
  posError,
  paymentMode,
  setPaymentMode,
  counterPayChoice,
  setCounterPayChoice,
  splitCashINR = 0,
  setSplitCashINR,
  receiptOpen = false,
  handleCompleteBill
}) => {
  const activeChoice: CounterPayChoice =
    counterPayChoice ?? (paymentMode === 'UPI' ? 'UPI' : paymentMode === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'CASH');
  const grandTotal = liveCalc?.ok ? liveCalc.grandTotal : 0;
  const safeSplitCash = Math.min(grandTotal, Math.max(0, Number.isFinite(splitCashINR) ? splitCashINR : 0));
  const splitUpiINR = Math.max(0, Math.round((grandTotal - safeSplitCash) * 100) / 100);
  const activeStepNum = receiptOpen ? 5 : cart.length === 0 ? 2 : 4;

  const selectPay = (choice: CounterPayChoice) => {
    setCounterPayChoice?.(choice);
    if (choice === 'CASH' || choice === 'UPI' || choice === 'BANK_TRANSFER') {
      setPaymentMode(choice);
    } else if (choice === 'SPLIT') {
      setPaymentMode('UPI');
      if (setSplitCashINR && grandTotal > 0 && (splitCashINR <= 0 || splitCashINR >= grandTotal)) {
        setSplitCashINR(Math.round(grandTotal * 50) / 100);
      }
    } else if (choice === 'CREDIT') {
      setPaymentMode('CASH');
    }
  };

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-3 lg:col-span-5">
      {/* 5-Step Zero-Training Billing Strip: Open Counter -> Scan/Select -> Qty -> Payment -> Receipt */}
      <div
        data-testid="retail-5step-billing-guide"
        className="grid grid-cols-3 sm:grid-cols-5 gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-1.5 text-[10px] font-extrabold text-center"
      >
        {([
          [1, rText(effectiveLang, '1. Open', '1. काउंटर')],
          [2, rText(effectiveLang, '2. Item', '2. आइटम')],
          [3, rText(effectiveLang, '3. Qty', '3. मात्रा')],
          [4, rText(effectiveLang, '4. Pay', '4. पेमेंट')],
          [5, rText(effectiveLang, '5. Slip', '5. रसीद')]
        ] as const).map(([stepNo, lbl]) => (
          <span
            key={stepNo}
            className={`rounded-lg px-1 py-1 ${
              stepNo <= activeStepNum ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600'
            }`}
          >
            {lbl}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-emerald-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {getRetailDocumentLabel(config.documentType, effectiveLang)} ({cart.length})
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {heldBillsCount > 0 && onShowHeldBills && (
            <button
              type="button"
              data-testid="retail-cart-held-badge-btn"
              onClick={onShowHeldBills}
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-950"
            >
              <span>{rText(effectiveLang, `Held (${heldBillsCount})`, `Hold (${heldBillsCount})`)}</span>
            </button>
          )}
          {showHeldListSection && config.enabledScreens.includes('hold_resume') && cart.length > 0 && (
            <button
              type="button"
              data-testid="retail-hold-bill-btn"
              onClick={handleHoldBill}
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
            >
              <PauseCircle className="h-4 w-4" />
              <span>{rText(effectiveLang, 'Hold', 'Hold करें')}</span>
            </button>
          )}
        </div>
      </div>

      {showCustomerFields && (
        <div data-testid="retail-customer-fields-box" className="grid grid-cols-2 gap-2">
          <input
            type="text"
            data-testid="retail-customer-name-input"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={rText(effectiveLang, 'Customer (Walk-In)', 'ग्राहक नाम (Walk-In)')}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
          />
          <input
            type="tel"
            data-testid="retail-customer-phone-input"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder={rText(effectiveLang, 'WhatsApp phone', 'WhatsApp नंबर')}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
          />
        </div>
      )}

      {showDiscountTierFields && (
        <div data-testid="retail-discount-tier-box" className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['RETAIL_STANDARD', rText(effectiveLang, 'Standard', 'नियमित')],
              ['VIP_REGULAR', 'VIP (-3%)'],
              ['WHOLESALE_BULK', rText(effectiveLang, 'Bulk', 'थोक')]
            ] as const).map(([tier, lbl]) => (
              <button
                key={tier}
                type="button"
                data-testid={`retail-tier-${tier}`}
                onClick={() => setPriceTier(tier)}
                className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                  priceTier === tier ? 'border-indigo-600 bg-indigo-100 text-indigo-950' : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-700">{rText(effectiveLang, 'Quick Bill Discount %:', 'त्वरित छूट %:')}</span>
            <div className="flex gap-1">
              {[0, 2, 5].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  data-testid={`retail-quick-disc-${pct}`}
                  onClick={() => {
                    setManualDiscountPct(pct);
                  }}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border px-2.5 py-1 font-bold ${
                    manualDiscountPct === pct ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {cart.length === 0 ? (
        <p data-testid="retail-cart-empty" className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
          {rText(effectiveLang, 'Scan barcode or tap Quick Keys to add items.', 'आइटम जोड़ने के लिए स्कैन करें या Quick Key दबाएँ।')}
        </p>
      ) : (
        <div data-testid="retail-cart-lines" className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
          {cart.map((item, idx) => (
            <div key={`${item.sku.id}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900 truncate">{item.sku.name}</p>
                  <p className="text-[10px] text-slate-500">
                    MRP {formatINR(item.sku.mrp)} {item.sku.isLooseItem ? `• ${item.qty} ${item.sku.looseUnit ?? 'KG'}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove item"
                  onClick={() => setCart((p) => p.filter((_, i) => i !== idx))}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCart((p) =>
                        p
                          .map((c, i) => (i === idx ? { ...c, qty: Math.max(0, Math.round((c.qty - (c.sku.isLooseItem ? 0.25 : 1)) * 1000) / 1000) } : c))
                          .filter((c) => c.qty > 0)
                      )
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[38px] text-center font-mono font-extrabold">{item.qty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCart((p) =>
                        p.map((c, i) => (i === idx ? { ...c, qty: Math.round((c.qty + (c.sku.isLooseItem ? 0.25 : 1)) * 1000) / 1000 } : c))
                      )
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="font-extrabold text-slate-900">
                  {liveCalc?.ok && liveCalc.lines[idx] ? formatINR(liveCalc.lines[idx].lineTotal) : ''}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeExchangeCredit && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
          {rText(effectiveLang, 'Exchange Credit Applied:', 'एक्सचेंज क्रेडिट लागू:')} {activeExchangeCredit.creditNoteNumber} (−{formatINR(activeExchangeCredit.totalCreditINR)})
        </div>
      )}

      {posError && (
        <p role="alert" data-testid="retail-pos-error" className="flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{posError}</span>
        </p>
      )}

      {liveCalc?.ok && (
        <div className="rounded-xl bg-slate-900 p-3 text-white space-y-1 text-xs">
          {liveCalc.totalDiscountINR > 0 && (
            <div className="flex justify-between text-emerald-300">
              <span>{rText(effectiveLang, 'Slab / Offer Discount', 'स्लैब / ऑफर छूट')}</span>
              <span>−{formatINR(liveCalc.totalDiscountINR)}</span>
            </div>
          )}
          {config.gstStatus === 'REGULAR' && (
            <div className="flex justify-between text-slate-300">
              <span>{tUi(effectiveLang, 'ui_gst_included_in_mrp_8d5c')}</span>
              <span>{formatINR(liveCalc.totalCgst + liveCalc.totalSgst + liveCalc.totalIgst)}</span>
            </div>
          )}
          {liveCalc.roundOff !== 0 && (
            <div className="flex justify-between text-slate-300">
              <span>{tUi(effectiveLang, 'ui_round_off_2be4')}</span>
              <span>{liveCalc.roundOff > 0 ? '+' : ''}{liveCalc.roundOff.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-700 pt-1.5 text-base font-extrabold">
            <span>{rText(effectiveLang, 'Grand Total', 'कुल राशि')}</span>
            <span data-testid="retail-pos-grand-total">{formatINR(liveCalc.grandTotal)}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        {([
          ['CASH', rText(effectiveLang, 'Cash', 'कैश')],
          ['UPI', 'UPI'],
          ['SPLIT', rText(effectiveLang, 'Split', 'स्प्लिट')],
          ['CREDIT', rText(effectiveLang, 'Credit', 'उधार')],
          ['BANK_TRANSFER', rText(effectiveLang, 'Card', 'कार्ड')]
        ] as const).map(([choice, lbl]) => (
          <button
            key={choice}
            type="button"
            data-testid={`retail-paymode-${choice}`}
            onClick={() => selectPay(choice)}
            className={`min-h-[44px] rounded-xl border-2 px-1.5 text-xs font-extrabold ${
              activeChoice === choice
                ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {activeChoice === 'SPLIT' && (
        <div data-testid="retail-split-payment-box" className="grid grid-cols-2 gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5 text-xs">
          <label className="space-y-1">
            <span className="font-bold text-slate-700">{rText(effectiveLang, 'Cash Part (₹)', 'कैश राशि (₹)')}</span>
            <input
              type="number"
              min={0}
              max={grandTotal}
              data-testid="retail-split-cash-input"
              value={safeSplitCash}
              onChange={(e) => setSplitCashINR?.(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-bold"
            />
          </label>
          <div className="flex flex-col justify-center rounded-xl border border-emerald-200 bg-white px-3 py-2">
            <span className="text-[10px] font-bold text-slate-500">{rText(effectiveLang, 'Balance on UPI', 'बाकी UPI पर')}</span>
            <span data-testid="retail-split-upi-amount" className="text-base font-black text-emerald-800">
              {formatINR(splitUpiINR)}
            </span>
          </div>
        </div>
      )}

      {activeChoice === 'CREDIT' && (
        <div data-testid="retail-credit-account-box" className="space-y-1.5 rounded-xl border border-amber-300 bg-amber-50/70 p-2.5 text-xs">
          <p className="font-extrabold text-amber-950">
            {rText(effectiveLang, 'Credit / Customer Account (Enter Customer Name)', 'उधार / ग्राहक खाता (ग्राहक का नाम लिखें)')}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              data-testid="retail-credit-customer-name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={rText(effectiveLang, 'Customer Name *', 'ग्राहक नाम *')}
              className="min-h-[44px] rounded-xl border border-amber-300 bg-white px-3 text-base"
            />
            <input
              type="tel"
              data-testid="retail-credit-customer-phone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={rText(effectiveLang, 'Mobile No.', 'मोबाइल नंबर')}
              className="min-h-[44px] rounded-xl border border-amber-300 bg-white px-3 text-base"
            />
          </div>
        </div>
      )}

      <button
        type="button"
        data-testid="retail-complete-bill-btn"
        disabled={cart.length === 0}
        onClick={() => void handleCompleteBill()}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
      >
        <CheckCircle2 className="h-5 w-5" />
        <span>{rText(effectiveLang, 'Complete Bill & Print Receipt', 'Bill बनाएँ और रसीद देखें')}</span>
      </button>
    </div>
  );
};
