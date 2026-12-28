import React, { Suspense, lazy, useState } from 'react';
const B2bConnectionsHub = lazy(() => import('../b2b/B2bConnectionsHub').then((m) => ({ default: m.B2bConnectionsHub })));
import { tUi } from '../../lib/uiTextDictionary';
import { ArrowRight, CheckCircle2, Link2, Send, Truck } from 'lucide-react';
import type {
  AppLanguage,
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  RetailDistributorLinkRecord,
  RetailLinkedDistributorOrder,
  RetailLinkedOrderStage,
  SalesOrder,
  StockMovement,
  TenantOrganisation,
  UserProfile
} from '../../types/domain';
import {
  acceptDistributorLinkInvite,
  advanceLinkedOrderStage,
  buildShopToOwnWarehouseAutoTransfer,
  createDistributorLinkInviteCode,
  createLinkedB2BReorderSalesOrder
} from '../../lib/retailDistributorLinkEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companyName: string;
  currentTenantOrg: TenantOrganisation | null;
  outlets: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  onSubmitLinkedB2BOrder?: (order: SalesOrder) => void;
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onNotify: (msg: string) => void;
}

export const RetailDistributorLinkPanel: React.FC<Props> = ({
  user,
  lang,
  companyName,
  currentTenantOrg,
  outlets,
  products,
  batches,
  onSubmitLinkedB2BOrder,
  onPostSharedStockMovements,
  onNotify
}) => {
  const isBothMode = currentTenantOrg?.customerType === 'BOTH';
  const [inviteCode, setInviteCode] = useState('');
  const [distName, setDistName] = useState('Sharma FMCG Distributors');
  const [generatedCode, setGeneratedCode] = useState('');
  const [links, setLinks] = useState<RetailDistributorLinkRecord[]>([]);
  const [trackedOrders, setTrackedOrders] = useState<RetailLinkedDistributorOrder[]>([]);
  const [orderSkuId, setOrderSkuId] = useState(products[0]?.id ?? '');
  const [orderQty, setOrderQty] = useState(10);

  const handleLinkWithInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = acceptDistributorLinkInvite({
      inviteCode,
      retailTenantId: user.tenantId,
      retailShopName: companyName,
      distributorTenantId: `dist-${inviteCode.slice(0, 6).toLowerCase()}`,
      distributorName: distName
    });
    if (!res.ok) { onNotify(res.error); return; }
    setLinks((p) => [res.link, ...p]);
    setInviteCode('');
    onNotify(rText(lang, `Linked shop to ${res.link.distributorName}!`, `${res.link.distributorName} से दुकान जुड़ गई!`));
  };

  const handleAutoTransferFromOwnWarehouse = () => {
    const wh = outlets.find((o) => o.type === 'warehouse' || o.type === 'both') ?? outlets[0];
    const shop = outlets.find((o) => o.type === 'shop' && o.id !== wh?.id) ?? outlets[1] ?? outlets[0];
    if (!wh || !shop || wh.id === shop.id) {
      onNotify(rText(lang, 'Add both a Warehouse and a Shop outlet to run warehouse-to-shop transfers.', 'पहले गोदाम और दुकान दोनों आउटलेट जोड़ें।'));
      return;
    }
    const res = buildShopToOwnWarehouseAutoTransfer({
      transferSeq: trackedOrders.length + 1,
      warehouse: wh,
      shopOutlet: shop,
      products,
      batches,
      createdBy: user.displayName
    });
    if (!res.ok) { onNotify(res.error); return; }
    onPostSharedStockMovements?.(res.outMovements);
    onNotify(rText(lang, `Created auto-transfer ${res.transfer.transferNumber} from ${wh.name} → ${shop.name}.`, `${wh.name} से ${shop.name} के लिए ऑटो-ट्रांसफर बन गया।`));
  };

  const handleSendReorderToDistributor = (link: RetailDistributorLinkRecord) => {
    const sku = products.find((p) => p.id === orderSkuId);
    if (!sku) return;
    const res = createLinkedB2BReorderSalesOrder({
      link,
      orderSeq: trackedOrders.length + 1,
      items: [{ sku, qty: orderQty }],
      createdBy: user.displayName
    });
    if (!res.ok) { onNotify(res.error); return; }
    setTrackedOrders((p) => [res.tracker, ...p]);
    onSubmitLinkedB2BOrder?.(res.salesOrder);
    onNotify(rText(lang, `Sent B2B Reorder ${res.tracker.orderNumber} to ${link.distributorName}.`, `${link.distributorName} को B2B ऑर्डर ${res.tracker.orderNumber} भेजा गया।`));
  };

  return (
    <div data-testid="retail-distributor-link-panel" className="space-y-4 text-xs">
      <Suspense fallback={null}>
        <B2bConnectionsHub
          role="RETAILER"
          user={user}
          businessName={companyName}
          businessGstin={currentTenantOrg?.gstin}
          lang={lang}
          demoMode={user.tenantId.includes('demo')}
          onNotify={onNotify}
        />
      </Suspense>
      <div className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isBothMode
                  ? rText(lang, 'Warehouse ↔ Shop Direct Link ("Both" Suite Mode)', 'गोदाम से दुकान डायरेक्ट लिंक (Both मोड)')
                  : rText(lang, 'RetailFlow ↔ DistributionFlow Distributor Link', 'डिस्ट्रीब्यूटर लिंक (B2B ऑर्डर पोर्टल)')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {rText(lang, 'Auto-replenish from your own warehouse OR link with a separate distributor via invite code.', 'अपने गोदाम से ऑटो-ऑर्डर करें या इनवाइट कोड से अलग डिस्ट्रीब्यूटर से जुड़ें।')}
              </p>
            </div>
          </div>
          {isBothMode && (
            <button type="button" data-testid="dist-link-own-wh-auto-btn" onClick={handleAutoTransferFromOwnWarehouse} className="min-h-[44px] rounded-xl bg-indigo-600 px-4 py-2 font-extrabold text-white">
              {rText(lang, 'Auto-Order from Own Warehouse', 'अपने गोदाम से ऑटो-ऑर्डर')}
            </button>
          )}
        </div>
      </div>

      <details className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <summary className="cursor-pointer font-bold text-slate-700">
          {rText(lang, 'Own-Warehouse Direct Transfer & Legacy Quick Reorder (Optional)', 'स्वयं गोदाम ट्रांसफर व पुराना क्विक रीऑर्डर (वैकल्पिक)')}
        </summary>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <form onSubmit={handleLinkWithInvite} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Link2 className="h-4 w-4 text-emerald-700" />
            <span>{rText(lang, 'Connect to Distributor via Invite Code', 'इनवाइट कोड से डिस्ट्रीब्यूटर जोड़ें')}</span>
          </h4>
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="text" data-testid="dist-link-code-input" value={inviteCode} onChange={(e) => setInviteCode(e.target.value.toUpperCase())} placeholder="DF-LINK-XXXXXX" className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-sm uppercase" />
            <input type="text" value={distName} onChange={(e) => setDistName(e.target.value)} placeholder="Distributor Name" className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" data-testid="dist-link-connect-btn" className="min-h-[44px] rounded-xl bg-emerald-600 px-4 py-2 font-extrabold text-white">
              {rText(lang, 'Link Distributor', 'डिस्ट्रीब्यूटर जोड़ें')}
            </button>
            <button type="button" data-testid="dist-link-mint-code-btn" onClick={() => { const code = createDistributorLinkInviteCode('DF'); setGeneratedCode(code); setInviteCode(code); }} className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800">
              {tUi(lang, 'ui_generate_sample_invite_code_a3fd')}
            </button>
          </div>
          {generatedCode && <p className="font-mono text-[11px] font-bold text-indigo-800">Invite Code: {generatedCode}</p>}

          {links.map((lk) => (
            <div key={lk.id} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
              <p className="font-extrabold text-emerald-950">{lk.distributorName} ({lk.inviteCode})</p>
              <div className="flex flex-wrap gap-2">
                <select value={orderSkuId} onChange={(e) => setOrderSkuId(e.target.value)} className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-2 font-bold">
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input type="number" min={1} value={orderQty} onChange={(e) => setOrderQty(Number(e.target.value) || 1)} className="min-h-[40px] w-20 rounded-lg border border-slate-300 bg-white px-2 font-bold" />
                <button type="button" data-testid={`send-b2b-reorder-${lk.id}`} onClick={() => handleSendReorderToDistributor(lk)} className="flex min-h-[40px] items-center gap-1 rounded-xl bg-indigo-600 px-3 font-bold text-white">
                  <Send className="h-3.5 w-3.5" /> {tUi(lang, 'ui_send_reorder_432b')}
                </button>
              </div>
            </div>
          ))}
        </form>

        <div data-testid="dist-link-order-tracker" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h4 className="text-sm font-extrabold text-slate-900">
            {rText(lang, 'Linked Reorders Tracker (Ordered → Delivered → Billed → Paid)', 'ऑर्डर ट्रैकर (Ordered → Delivered → Billed → Paid)')}
          </h4>
          {trackedOrders.length === 0 ? (
            <p className="text-slate-500">{rText(lang, 'Send a linked reorder to track Ordered, Delivered, Billed & Paid stages here.', 'डिस्ट्रीब्यूटर को ऑर्डर भेजने पर यहाँ पूरा ट्रैक दिखेगा।')}</p>
          ) : (
            trackedOrders.map((ord) => {
              const nextStage: RetailLinkedOrderStage | null =
                ord.stage === 'ORDERED' ? 'DELIVERED' : ord.stage === 'DELIVERED' ? 'BILLED' : ord.stage === 'BILLED' ? 'PAID' : null;
              return (
                <div key={ord.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex justify-between">
                    <span className="font-mono font-extrabold text-slate-900">{ord.orderNumber} • {ord.distributorName}</span>
                    <span className="font-extrabold text-indigo-800">{formatINR(ord.totalAmountINR)}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-extrabold text-emerald-900">
                      <CheckCircle2 className="h-3 w-3" /> {ord.stage}
                    </span>
                    {nextStage && (
                      <button type="button" onClick={() => setTrackedOrders((p) => p.map((x) => (x.id === ord.id ? advanceLinkedOrderStage(x, nextStage) : x)))} className="flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-[11px] font-bold text-white">
                        Mark {nextStage} <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      </details>
    </div>
  );
};
