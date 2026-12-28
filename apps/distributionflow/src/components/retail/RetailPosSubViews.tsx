import React from 'react';
import { Printer, RotateCcw, ShieldCheck } from 'lucide-react';
import type { AppLanguage, RetailBill } from '../../types/domain';
import type { RetailLocalState } from '../../lib/retailOfflineStore';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';

interface Props {
  subView: 'POS' | 'BILLS' | 'MISSED' | 'TILLS';
  effectiveLang: AppLanguage;
  localState: RetailLocalState;
  hashCheck: { valid: boolean; checkedCount: number; brokenBillNumber?: string };
  setReceiptBill: (b: RetailBill) => void;
  setReturnTargetBill: (b: RetailBill) => void;
  missedItemName: string;
  setMissedItemName: (v: string) => void;
  missedQty: number;
  setMissedQty: (n: number) => void;
  missedNote: string;
  setMissedNote: (v: string) => void;
  handleLogMissedSale: (e: React.FormEvent) => void;
}

export const RetailPosSubViews: React.FC<Props> = ({
  subView,
  effectiveLang,
  localState,
  hashCheck,
  setReceiptBill,
  setReturnTargetBill,
  missedItemName,
  setMissedItemName,
  missedQty,
  setMissedQty,
  missedNote,
  setMissedNote,
  handleLogMissedSale
}) => (
  <>
      {/* VIEW 2: BILLS, HASH-CHAIN TAMPER CHECK & RETURNS/EXCHANGES/VOIDS */}
      {subView === 'BILLS' && (
        <div data-testid="retail-bills-history" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
            <span className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <ShieldCheck className={`h-4 w-4 ${hashCheck.valid ? 'text-emerald-600' : 'text-rose-600'}`} />
              {hashCheck.valid
                ? rText(effectiveLang, `Bill Hash Chain Verified (${hashCheck.checkedCount} bills — zero tampering)`, `बिल हैश चेन सुरक्षित (${hashCheck.checkedCount} bills)`)
                : `Tamper Alert on ${hashCheck.brokenBillNumber}!`}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              {rText(effectiveLang, 'Bills are immutable — never deleted', 'बिल्स कभी डिलीट नहीं होते')}
            </span>
          </div>

          {localState.bills.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              {rText(effectiveLang, 'No retail bills created yet.', 'अभी कोई रिटेल bill नहीं बना है।')}
            </p>
          ) : (
            localState.bills.map((b) => (
              <div key={b.id} data-testid={`retail-bill-row-${b.billNumber}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-extrabold text-slate-900">{b.billNumber}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">{b.documentType}</span>
                    <span className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${b.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                      {b.status}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{b.billHash}</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {b.customerName} • {b.lines.length} item(s) • <strong>{formatINR(b.grandTotal)}</strong> ({b.paymentMode})
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid={`retail-reprint-${b.billNumber}`}
                    onClick={() => setReceiptBill(b)}
                    className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 font-bold text-slate-800"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{rText(effectiveLang, 'Receipt', 'रसीद')}</span>
                  </button>
                  {b.status === 'ACTIVE' && (
                    <button
                      type="button"
                      data-testid={`retail-return-btn-${b.billNumber}`}
                      onClick={() => setReturnTargetBill(b)}
                      className="flex min-h-[44px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 font-bold text-amber-900"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>{rText(effectiveLang, 'Return / Void', 'वापसी / Void')}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 3: "ASKED BUT NOT AVAILABLE" MISSED-SALE LOG */}
      {subView === 'MISSED' && (
        <div data-testid="retail-missed-sales-view" className="space-y-3">
          <form onSubmit={handleLogMissedSale} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
            <h4 className="text-sm font-extrabold text-slate-900">
              {rText(effectiveLang, 'Log "Asked, But Not Available" Item', 'ग्राहक ने माँगा पर उपलब्ध नहीं (Missed Sale)')}
            </h4>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                data-testid="missed-sale-item-input"
                value={missedItemName}
                onChange={(e) => setMissedItemName(e.target.value)}
                placeholder={rText(effectiveLang, 'Item requested by customer...', 'ग्राहक ने क्या माँगा...')}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base sm:col-span-2"
              />
              <input
                type="number"
                min={1}
                value={missedQty}
                onChange={(e) => setMissedQty(Math.max(1, Number(e.target.value) || 1))}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
            </div>
            <input
              type="text"
              value={missedNote}
              onChange={(e) => setMissedNote(e.target.value)}
              placeholder={rText(effectiveLang, 'Optional brand / pack size note', 'ब्रांड या पैक साइज़ नोट (वैकल्पिक)')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
            />
            <button
              type="submit"
              data-testid="missed-sale-save-btn"
              className="min-h-[48px] rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-amber-700"
            >
              {rText(effectiveLang, 'Save Missed Sale', 'Missed Sale सेव करें')}
            </button>
          </form>

          {localState.missedSales.map((ms) => (
            <div key={ms.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <div>
                <p className="font-extrabold text-slate-900">{ms.itemNameRequested} × {ms.requestedQty}</p>
                <p className="text-[11px] text-slate-500">{ms.date} • {ms.loggedBy} {ms.customerNote ? `• ${ms.customerNote}` : ''}</p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">{ms.syncStatus}</span>
            </div>
          ))}
        </div>
      )}

      {/* VIEW 4: REGISTERED TILLS & SHIFTS */}
      {subView === 'TILLS' && (
        <div data-testid="retail-tills-shifts-view" className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 text-xs">
            <h4 className="text-sm font-extrabold text-slate-900">
              {rText(effectiveLang, 'Registered Tills (Devices)', 'रजिस्टर्ड काउंटर (Tills)')}
            </h4>
            {localState.tills.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-0.5">
                <p className="font-extrabold text-slate-900">{t.name} ({t.seriesPrefix})</p>
                <p className="font-mono text-[10px] text-slate-500">Device: {t.deviceFingerprint} • Last Bill #{t.lastBillSeq}</p>
                <p className="text-[10px] text-emerald-700 font-bold">Idle Lock: {t.idleLockMinutes} min • Chain Hash: {t.lastBillHash}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 text-xs">
            <h4 className="text-sm font-extrabold text-slate-900">
              {rText(effectiveLang, 'Active Cashier Shift', 'चालू शिफ्ट (Shift)')}
            </h4>
            {localState.shifts.map((sh) => (
              <div key={sh.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <p className="font-extrabold text-slate-900">{sh.cashierName} • {sh.status}</p>
                <p className="text-[11px] text-slate-600">
                  Bills: {sh.billsCount} • Cash: {formatINR(sh.cashSalesINR)} • UPI: {formatINR(sh.upiSalesINR)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
  </>
);
