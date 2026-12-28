import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import { ArrowRightLeft, Building2, CheckCircle2, Tag } from 'lucide-react';
import type {
  AppLanguage,
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  RetailBill,
  RetailOutletPriceOverride,
  RetailOutletTransfer,
  StockMovement,
  UserProfile
} from '../../types/domain';
import {
  computeHeadOfficeOutletDashboard,
  confirmInterOutletTransferReceipt,
  createInterOutletTransfer,
  getAllowedOutletsForUser,
  resolveEffectiveOutletPrice
} from '../../lib/retailMultiOutletEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateTimeIso } from '../../lib/istDate';
import { recordAndQueueRetailAudit } from '../../lib/retailAuditSyncEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  outlets: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  bills?: RetailBill[];
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onNotify: (msg: string) => void;
}

const EMPTY_BILLS: RetailBill[] = [];

export const RetailMultiOutletPanel: React.FC<Props> = ({
  user,
  lang,
  outlets,
  products,
  batches,
  bills = EMPTY_BILLS,
  onPostSharedStockMovements,
  onNotify
}) => {
  const allowedOutlets = useMemo(() => getAllowedOutletsForUser(user, outlets), [user, outlets]);
  const [overrides, setOverrides] = useState<RetailOutletPriceOverride[]>([]);
  const [transfers, setTransfers] = useState<RetailOutletTransfer[]>([]);

  const [fromId, setFromId] = useState(allowedOutlets[0]?.id ?? '');
  const [toId, setToId] = useState(allowedOutlets[1]?.id ?? allowedOutlets[0]?.id ?? '');
  const [trSkuId, setTrSkuId] = useState(products[0]?.id ?? '');
  const [trQty, setTrQty] = useState(5);

  const [ovOutletId, setOvOutletId] = useState(allowedOutlets[0]?.id ?? '');
  const [ovSkuId, setOvSkuId] = useState(products[0]?.id ?? '');
  const [ovPrice, setOvPrice] = useState<number>(products[0]?.sellingPrice ?? 45);

  const hoDash = useMemo(
    () => computeHeadOfficeOutletDashboard({ outlets: allowedOutlets, products, batches, bills, transfers }),
    [allowedOutlets, products, batches, bills, transfers]
  );

  const handleDispatchTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const fromO = allowedOutlets.find((o) => o.id === fromId);
    const toO = allowedOutlets.find((o) => o.id === toId);
    const sku = products.find((p) => p.id === trSkuId);
    if (!fromO || !toO || !sku) return;
    const res = createInterOutletTransfer({
      transferSeq: transfers.length + 1,
      fromOutlet: fromO,
      toOutlet: toO,
      lines: [{ skuId: sku.id, skuName: sku.name, sentQty: trQty, unitCostINR: sku.purchasePrice }],
      createdBy: user.displayName
    });
    if (!res.ok) { onNotify(res.error); return; }
    setTransfers((p) => [res.transfer, ...p]);
    onPostSharedStockMovements?.(res.outMovements);
    onNotify(rText(lang, `Dispatched ${res.transfer.transferNumber} (In-Transit).`, `ट्रांसफर ${res.transfer.transferNumber} रवाना हुआ।`));
  };

  const handleConfirmReceipt = (tr: RetailOutletTransfer) => {
    const res = confirmInterOutletTransferReceipt({ transfer: tr, confirmedBy: user.displayName });
    if (!res.ok) { onNotify(res.error); return; }
    setTransfers((p) => p.map((x) => (x.id === tr.id ? res.updatedTransfer : x)));
    onPostSharedStockMovements?.(res.inMovements);
    onNotify(rText(lang, `Confirmed receipt for ${tr.transferNumber}.`, `${tr.transferNumber} प्राप्त हो गया।`));
  };

  return (
    <div data-testid="retail-multi-outlet-panel" className="space-y-4 text-xs">
      <div data-testid="multi-outlet-ho-dashboard" className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-emerald-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, `Head-Office Multi-Outlet Dashboard (${allowedOutlets.length} Outlets)`, `हेड-ऑफिस Multi-Outlet डैशबोर्ड (${allowedOutlets.length} दुकानें)`)}
            </h3>
          </div>
          <span className="font-extrabold text-emerald-800">
            Total Sales: {formatINR(hoDash.totalSalesINR)} • Stock: {formatINR(hoDash.totalStockValueINR)} • In-Transit: {hoDash.totalInTransitTransfers}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {hoDash.rows.map((r) => (
            <div key={r.outletId} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-extrabold text-slate-900">{r.outletName}</p>
              <p className="text-[11px] text-slate-600">{tUi(lang, 'ui_sales_ec3e')} <strong>{formatINR(r.salesINR)}</strong> ({r.billsCount} bills)</p>
              <p className="text-[11px] text-slate-600">{tUi(lang, 'ui_stock_value_e9da')} <strong>{formatINR(r.stockValueINR)}</strong> • Inbound Transit: {r.inTransitInboundCount}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={handleDispatchTransfer} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <ArrowRightLeft className="h-4 w-4 text-indigo-600" />
            <span>{rText(lang, 'Inter-Outlet Transfer (In-Transit)', 'आउटलेट-टू-आउटलेट स्टॉक ट्रांसफर')}</span>
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <select value={fromId} onChange={(e) => setFromId(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 font-bold">
              {allowedOutlets.map((o) => <option key={o.id} value={o.id}>From: {o.name}</option>)}
            </select>
            <select value={toId} onChange={(e) => setToId(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 font-bold">
              {allowedOutlets.map((o) => <option key={o.id} value={o.id}>To: {o.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select value={trSkuId} onChange={(e) => setTrSkuId(e.target.value)} className="min-h-[42px] col-span-2 rounded-xl border border-slate-300 px-2.5 font-bold">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input type="number" min={1} value={trQty} onChange={(e) => setTrQty(Number(e.target.value) || 1)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 font-bold" />
          </div>
          <button type="submit" data-testid="multi-outlet-dispatch-btn" className="min-h-[46px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-extrabold text-white">
            {rText(lang, 'Dispatch Stock (Mark In-Transit)', 'स्टॉक रवाना करें (In-Transit)')}
          </button>

          {transfers.map((tr) => (
            <div key={tr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div>
                <p className="font-mono font-extrabold text-slate-900">{tr.transferNumber} • {tr.status}</p>
                <p className="text-[11px] text-slate-600">{tr.fromOutletName} → {tr.toOutletName} ({formatINR(tr.totalValueINR)})</p>
              </div>
              {tr.status === 'IN_TRANSIT' && (
                <button type="button" onClick={() => handleConfirmReceipt(tr)} className="flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {tUi(lang, 'ui_confirm_receipt_3152')}
                </button>
              )}
            </div>
          ))}
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Tag className="h-4 w-4 text-emerald-700" />
            <span>{rText(lang, 'Outlet Price Overrides (Capped at Printed MRP)', 'आउटलेट-अनुसार कीमत ओवरराइड')}</span>
          </h4>
          <div className="grid grid-cols-3 gap-2">
            <select value={ovOutletId} onChange={(e) => setOvOutletId(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2 text-xs font-bold">
              {allowedOutlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <select value={ovSkuId} onChange={(e) => setOvSkuId(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2 text-xs font-bold">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input type="number" min={1} value={ovPrice} onChange={(e) => setOvPrice(Number(e.target.value) || 0)} className="min-h-[42px] rounded-xl border border-slate-300 px-2 text-sm font-bold" />
          </div>
          <button
            type="button"
            data-testid="save-outlet-price-override-btn"
            onClick={() => {
              const sku = products.find((p) => p.id === ovSkuId);
              if (!sku || !ovOutletId) return;
              const next: RetailOutletPriceOverride = {
                outletId: ovOutletId,
                skuId: sku.id,
                overrideSellingPriceINR: Math.min(sku.mrp, ovPrice),
                updatedAt: getIstDateTimeIso(),
                updatedBy: user.displayName
              };
              setOverrides((p) => [next, ...p.filter((x) => !(x.outletId === ovOutletId && x.skuId === sku.id))]);
              recordAndQueueRetailAudit({
                tenantId: user.tenantId, outletId: ovOutletId, tillId: 'till-01',
                action: 'RETAIL_PRICE_CHANGE', entityType: 'product', entityId: sku.id,
                actorUid: user.uid, actorName: user.displayName, actorRole: user.role,
                reason: `Outlet price updated for ${sku.name} to INR ${next.overrideSellingPriceINR}`,
                amountINR: next.overrideSellingPriceINR
              });
              onNotify(`Saved outlet price override for ${sku.name}.`);
            }}
            className="min-h-[46px] w-full rounded-xl bg-emerald-600 px-4 py-2.5 font-extrabold text-white"
          >
            {rText(lang, 'Save Outlet Price Override', 'आउटलेट रेट सेव करें')}
          </button>

          {products.slice(0, 4).map((p) => {
            const eff = resolveEffectiveOutletPrice({ sku: p, outletId: ovOutletId, overrides });
            return (
              <div key={p.id} className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-200">
                <span className="font-bold text-slate-800">{p.name}</span>
                <span className="font-extrabold text-emerald-800">
                  {formatINR(eff.priceINR)} {eff.isOverridden ? '(Outlet Override)' : '(Central)'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
