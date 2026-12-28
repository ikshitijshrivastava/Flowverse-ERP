import React, { Suspense, lazy, useState } from 'react';
const B2bConnectionsHub = lazy(() => import('./b2b/B2bConnectionsHub').then((m) => ({ default: m.B2bConnectionsHub })));
const DistributorTradeCatalogPanel = lazy(() => import('./b2b/DistributorTradeCatalogPanel').then((m) => ({ default: m.DistributorTradeCatalogPanel })));
const DistributorB2bOrdersPanel = lazy(() => import('./b2b/DistributorB2bOrdersPanel').then((m) => ({ default: m.DistributorB2bOrdersPanel })));
const B2bInvoicingReconciliationPanel = lazy(() => import('./b2b/B2bInvoicingReconciliationPanel').then((m) => ({ default: m.B2bInvoicingReconciliationPanel })));
const B2bClaimsAndBiPanel = lazy(() => import('./b2b/B2bClaimsAndBiPanel').then((m) => ({ default: m.B2bClaimsAndBiPanel })));
const B2bDemoNetworkSandboxPanel = lazy(() => import('./b2b/B2bDemoNetworkSandboxPanel').then((m) => ({ default: m.B2bDemoNetworkSandboxPanel })));
import { generateDocumentId } from '../lib/idGenerator';
import { ClipboardCheck, Plus, Trash2, CheckCircle2, XCircle, ArrowRight, Smartphone, FileText } from 'lucide-react';
import {
  BranchWarehouse,
  CompanySettings,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  Retailer,
  SalesOrder,
  TradeScheme,
  UserProfile
} from '../types/domain';
import { buildSalesOrderDraft } from '../lib/payablesAndGstr3bEngine';
import { calculateGSTInvoice } from '../lib/gstEngine';
import { allocateStockFEFO } from '../lib/fefoEngine';
import { checkRetailerCreditLimit } from '../lib/orderToCashEngine';
import { formatINR } from '../lib/indianFormat';
import { captureB2bInviteFromWindowLocation } from '../lib/b2bInviteDeepLink';
import { hasPermission } from '../lib/rbac';
import { filterRetailersForUser, filterSalesOrdersForUser } from '../lib/stakeholderIsolationEngine';
import { NumericInput } from './NumericInput';
import { buildUpiPaymentLink } from '../lib/commercialGrowthEngine';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

interface OrderCartRow {
  skuId: string;
  qty: number;
}

interface Props {
  user: UserProfile;
  companySettings: CompanySettings;
  sellerBranch: BranchWarehouse;
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  salesOrders: SalesOrder[];
  invoices?: GSTInvoice[];
  onSaveOrder: (order: SalesOrder) => void;
  onAllocateInvoiceNumber?: () => Promise<string>;
  onConvertToInvoice: (
    order: SalesOrder,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>,
    updatedBatches: InventoryBatch[],
    retailerId: string
  ) => Promise<GSTInvoice | null> | boolean | void;
  onQuickCreateRetailer?: (retailer: Retailer) => void;
  onNotify: (msg: string) => void;
}

export const SalesOrderPortalPanel: React.FC<Props> = ({
  user,
  companySettings,
  sellerBranch,
  retailers,
  products,
  batches,
  schemes,
  salesOrders,
  invoices = [],
  onSaveOrder,
  onAllocateInvoiceNumber,
  onConvertToInvoice,
  onQuickCreateRetailer,
  onNotify
}) => {
  const [retailerId, setRetailerId] = useState<string>(retailers[0]?.id ?? '');
  const [pickSkuId, setPickSkuId] = useState<string>(products[0]?.id ?? '');
  const [pickQty, setPickQty] = useState<number>(10);
  const [notes, setNotes] = useState<string>('');
  const [showTradeNetwork, setShowTradeNetwork] = useState<boolean>(() => retailers.length === 0 || Boolean(captureB2bInviteFromWindowLocation()));
  const [showTradeCatalog, setShowTradeCatalog] = useState<boolean>(false);
  const [showIncomingB2bOrders, setShowIncomingB2bOrders] = useState<boolean>(false);
  const [showB2bFinanceRecon, setShowB2bFinanceRecon] = useState<boolean>(false);
  const [showB2bClaimsBi, setShowB2bClaimsBi] = useState<boolean>(false);
  const [showB2bDemoSandbox, setShowB2bDemoSandbox] = useState<boolean>(false);
  const [cart, setCart] = useState<OrderCartRow[]>([]);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const isRetailerRole = user.role === 'retailer';
  const visibleRetailers = filterRetailersForUser(retailers, user);
  const selectedRetailer = isRetailerRole
    ? visibleRetailers[0]
    : visibleRetailers.find((r) => r.id === (retailerId || visibleRetailers[0]?.id)) ?? visibleRetailers[0];
  const visibleOrders = filterSalesOrdersForUser(salesOrders, user, selectedRetailer?.id);
  const sellerStateCode = companySettings.stateCode || sellerBranch.stateCode || '29';
  const canCreateOrder = hasPermission(user, 'create_sales_order');
  const canApproveAndBill = hasPermission(user, 'generate_gst_invoice');

  const handleAddLine = () => {
    const skuId = pickSkuId || products[0]?.id;
    if (!skuId) return;
    const qty = Math.max(1, pickQty);
    setCart((prev) => {
      const existing = prev.find((r) => r.skuId === skuId);
      if (existing) {
        return prev.map((r) => (r.skuId === skuId ? { ...r, qty: r.qty + qty } : r));
      }
      return [...prev, { skuId, qty }];
    });
  };

  const handleRemoveLine = (skuId: string) => {
    setCart((prev) => prev.filter((r) => r.skuId !== skuId));
  };

  const cartItems = cart
    .map((r) => {
      const sku = products.find((p) => p.id === r.skuId);
      return sku ? { sku, qty: r.qty } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const preview =
    selectedRetailer && cartItems.length > 0
      ? calculateGSTInvoice(cartItems, sellerStateCode, selectedRetailer.stateCode, schemes)
      : null;

  const creditCheck =
    selectedRetailer && preview ? checkRetailerCreditLimit(selectedRetailer, preview.grandTotal) : null;

  const handleSubmitOrder = () => {
    if (!selectedRetailer || cartItems.length === 0) return;
    const orderNum = `SO/26-27/${String(salesOrders.length + 1).padStart(3, '0')}`;
    const source: SalesOrder['source'] =
      user.role === 'retailer'
        ? 'B2B_PORTAL'
        : user.role === 'sales_rep'
          ? 'SFA_FIELD'
          : 'BACKOFFICE';

    const draft = buildSalesOrderDraft(
      orderNum,
      selectedRetailer,
      sellerBranch.id,
      sellerStateCode,
      cartItems,
      schemes,
      source,
      user.displayName,
      notes
    );
    onSaveOrder(draft);
    setCart([]);
    setNotes('');
    onNotify(`Sales Order ${draft.orderNumber} submitted for ${selectedRetailer.name} (${formatINR(draft.estimatedTotal)}).`);
  };

  const handleStatusChange = (order: SalesOrder, status: 'APPROVED' | 'CANCELLED') => {
    const updated: SalesOrder = {
      ...order,
      status,
      approvedBy: status === 'APPROVED' ? user.displayName : undefined,
      approvedAt: status === 'APPROVED' ? new Date().toISOString() : undefined
    };
    onSaveOrder(updated);
    onNotify(`Order ${order.orderNumber} marked ${status}.`);
  };

  const handleConvertOrderToInvoice = async (order: SalesOrder) => {
    if (convertingId) return;
    const ret = retailers.find((r) => r.id === order.retailerId);
    if (!ret) {
      onNotify('Retailer record not found for this Sales Order.');
      return;
    }

    const lineItems = order.lines
      .map((l) => {
        const sku = products.find((p) => p.id === l.skuId);
        return sku ? { sku, qty: l.qty, unitPrice: l.unitPrice, manualDiscountPercent: l.discountPercent } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (lineItems.length === 0) {
      onNotify('No valid product SKUs found on this Sales Order.');
      return;
    }

    setConvertingId(order.id);
    try {
      const gst = calculateGSTInvoice(lineItems, sellerStateCode, ret.stateCode, schemes);
      let workingBatches = batches.map((b) => ({ ...b }));

      for (const line of gst.lines) {
        const totalNeeded = line.qty + line.freeQty;
        const fefo = allocateStockFEFO(workingBatches, line.skuId, order.warehouseId || sellerBranch.id, totalNeeded);
        if (!fefo.fulfilled) {
          onNotify(`Insufficient non-expired stock for ${line.skuName} (shortfall: ${fefo.shortfallQty}). Receive GRN first.`);
          return;
        }
        const deductMap = new Map(fefo.allocations.map((a) => [a.batchId, a.allocatedQty]));
        workingBatches = workingBatches.map((b) =>
          deductMap.has(b.id) ? { ...b, qtyAvailable: b.qtyAvailable - (deductMap.get(b.id) ?? 0) } : b
        );
      }

      const today = getIstDateIso();
      const due = addDaysIst(today, 15);

      const draftInv: Omit<GSTInvoice, 'invoiceNumber'> = {
        id: generateDocumentId('inv'),
        salesOrderId: order.id,
        retailerId: ret.id,
        retailerName: ret.name,
        retailerGstin: ret.gstin,
        sellerName: companySettings.legalName,
        sellerGstin: companySettings.gstin || sellerBranch.gstin || '',
        sellerStateCode,
        buyerStateCode: ret.stateCode,
        supplyType: gst.supplyType,
        invoiceDate: today,
        dueDate: due,
        lines: gst.lines,
        totalTaxableValue: gst.totalTaxableValue,
        totalCgst: gst.totalCgst,
        totalSgst: gst.totalSgst,
        totalIgst: gst.totalIgst,
        totalCess: gst.totalCess,
        roundOff: gst.roundOff,
        grandTotal: gst.grandTotal,
        amountPaid: 0,
        balanceDue: gst.grandTotal,
        status: 'UNPAID'
      };

      const res = await onConvertToInvoice(order, draftInv, workingBatches, ret.id);
      if (res && typeof res === 'object' && 'invoiceNumber' in res) {
        onNotify(`Converted ${order.orderNumber} into GST Tax Invoice ${res.invoiceNumber} (${formatINR(res.grandTotal)}) & deducted FEFO stock.`);
      } else if (res === true) {
        onNotify(`Converted ${order.orderNumber} into GST Tax Invoice & deducted FEFO stock.`);
      }
    } finally {
      setConvertingId(null);
    }
  };



  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-200 bg-white px-4 py-3 shadow-sm text-xs">
        <div>
          <p className="font-extrabold text-slate-900">Distributor Trade Portal — B2B Retailer Network</p>
          <p className="text-[11px] text-slate-600">Invite RetailFlow shops via QR/WhatsApp, approve two-way connections &amp; set retailer-specific credit/price terms.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="df-toggle-b2b-network-btn"
            onClick={() => { setShowTradeNetwork((v) => !v); setShowTradeCatalog(false); setShowIncomingB2bOrders(false); setShowB2bFinanceRecon(false); setShowB2bClaimsBi(false); setShowB2bDemoSandbox(false); }}
            className="min-h-[44px] rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white hover:bg-indigo-800"
          >
            {showTradeNetwork ? 'Hide Retailer Network' : 'Manage Connected Retailers'}
          </button>
          <button
            type="button"
            data-testid="df-toggle-b2b-catalog-btn"
            onClick={() => { setShowTradeCatalog((v) => !v); setShowTradeNetwork(false); setShowIncomingB2bOrders(false); setShowB2bFinanceRecon(false); setShowB2bClaimsBi(false); setShowB2bDemoSandbox(false); }}
            className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800"
          >
            {showTradeCatalog ? 'Hide Catalogue & Schemes' : 'Catalogue, Price Lists & Schemes'}
          </button>
          <button
            type="button"
            data-testid="df-toggle-b2b-orders-btn"
            onClick={() => { setShowIncomingB2bOrders((v) => !v); setShowTradeNetwork(false); setShowTradeCatalog(false); setShowB2bFinanceRecon(false); setShowB2bClaimsBi(false); setShowB2bDemoSandbox(false); }}
            className="min-h-[44px] rounded-xl bg-amber-600 px-4 py-2 font-extrabold text-white hover:bg-amber-700"
          >
            {showIncomingB2bOrders ? 'Hide Incoming B2B Orders' : 'Incoming B2B Orders & Dispatch'}
          </button>
          <button
            type="button"
            data-testid="df-toggle-b2b-finance-btn"
            onClick={() => { setShowB2bFinanceRecon((v) => !v); setShowTradeNetwork(false); setShowTradeCatalog(false); setShowIncomingB2bOrders(false); setShowB2bClaimsBi(false); setShowB2bDemoSandbox(false); }}
            className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 font-extrabold text-white hover:bg-slate-800"
          >
            {showB2bFinanceRecon ? 'Hide B2B Invoices & Recon' : 'B2B Invoices, Payments & Recon'}
          </button>
          <button
            type="button"
            data-testid="df-toggle-b2b-claims-btn"
            onClick={() => { setShowB2bClaimsBi((v) => !v); setShowTradeNetwork(false); setShowTradeCatalog(false); setShowIncomingB2bOrders(false); setShowB2bFinanceRecon(false); setShowB2bDemoSandbox(false); }}
            className="min-h-[44px] rounded-xl bg-rose-700 px-4 py-2 font-extrabold text-white hover:bg-rose-800"
          >
            {showB2bClaimsBi ? 'Hide Claims & Consolidation' : 'Claims, Consolidation & Alerts'}
          </button>
          <button
            type="button"
            data-testid="df-toggle-b2b-demo-btn"
            onClick={() => { setShowB2bDemoSandbox((v) => !v); setShowTradeNetwork(false); setShowTradeCatalog(false); setShowIncomingB2bOrders(false); setShowB2bFinanceRecon(false); setShowB2bClaimsBi(false); }}
            className="min-h-[44px] rounded-xl bg-amber-500 px-4 py-2 font-extrabold text-slate-950 hover:bg-amber-400"
          >
            {showB2bDemoSandbox ? 'Hide B2B Demo Sandbox' : 'B2B Demo Sandbox (3D×5R)'}
          </button>
        </div>
      </div>
      {showTradeNetwork && (
        <div className="lg:col-span-5">
        <Suspense fallback={null}>
          <B2bConnectionsHub
            role="DISTRIBUTOR"
            user={user}
            businessName={companySettings.legalName}
            businessGstin={companySettings.gstin}
            businessCity={companySettings.city}
            businessPhone={companySettings.phone}
            lang="en"
            demoMode={user.tenantId.includes('demo')}
            onRegisterApprovedRetailer={onQuickCreateRetailer ? (newRet) => {
              const dup = retailers.some((r) => r.id === newRet.id || (r.gstin && newRet.gstin && r.gstin === newRet.gstin));
              if (!dup) onQuickCreateRetailer(newRet);
            } : undefined}
            onNotify={onNotify}
          />
        </Suspense>
        </div>
      )}
      {showTradeCatalog && (
        <div className="lg:col-span-5">
        <Suspense fallback={null}>
          <DistributorTradeCatalogPanel
            user={user}
            businessName={companySettings.legalName}
            lang="en"
            demoMode={user.tenantId.includes('demo')}
            onNotify={onNotify}
          />
        </Suspense>
        </div>
      )}
      {showIncomingB2bOrders && (
        <div className="lg:col-span-5">
        <Suspense fallback={null}>
          <DistributorB2bOrdersPanel
            user={user}
            lang="en"
            branches={[sellerBranch]}
            products={products}
            batches={batches}
            demoMode={user.tenantId.includes('demo')}
            onNotify={onNotify}
          />
        </Suspense>
        </div>
      )}
      {showB2bFinanceRecon && (
        <div className="lg:col-span-5">
        <Suspense fallback={null}>
          <B2bInvoicingReconciliationPanel
            role="DISTRIBUTOR"
            user={user}
            lang="en"
            businessGstin={companySettings.gstin}
            stateCode={companySettings.stateCode}
            demoMode={user.tenantId.includes('demo')}
            onNotify={onNotify}
          />
        </Suspense>
        </div>
      )}
      {showB2bClaimsBi && (
        <div className="lg:col-span-5">
        <Suspense fallback={null}>
          <B2bClaimsAndBiPanel
            role="DISTRIBUTOR"
            user={user}
            lang="en"
            demoMode={user.tenantId.includes('demo')}
            onNotify={onNotify}
          />
        </Suspense>
        </div>
      )}
      {showB2bDemoSandbox && (
        <div className="lg:col-span-5">
        <Suspense fallback={null}>
          <B2bDemoNetworkSandboxPanel lang="en" onNotify={onNotify} />
        </Suspense>
        </div>
      )}
      {!selectedRetailer || products.length === 0 ? (
        <div data-testid="sop-no-masters-notice" className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-sm">
          You can invite &amp; approve RetailFlow shops above immediately without creating Masters first. To book a manual direct order below, add at least one Retailer (or approve a B2B retailer above) and one Product SKU in <strong>Masters</strong>.
        </div>
      ) : (
      <>
      {/* Left 2 cols: Place B2B / Field Order */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4 lg:col-span-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="font-semibold text-slate-900">B2B Self-Order &amp; Field Booking</h2>
            <p className="text-xs text-slate-500">Submit multi-SKU orders for manager approval &amp; 1-click invoicing</p>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-600">Retailer</label>
            {isRetailerRole ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 font-semibold text-indigo-900">
                {selectedRetailer.name} (My Account • Due: {formatINR(selectedRetailer.outstandingBalance)})
              </div>
            ) : (
              <select
                value={selectedRetailer.id}
                onChange={(e) => setRetailerId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                {visibleRetailers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (Due: {formatINR(r.outstandingBalance)} / Limit: {formatINR(r.creditLimit)})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-12 gap-2">
            <select
              value={pickSkuId || products[0]?.id || ''}
              onChange={(e) => setPickSkuId(e.target.value)}
              className="col-span-7 rounded-xl border border-slate-200 px-2.5 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatINR(p.sellingPrice)})
                </option>
              ))}
            </select>
            <NumericInput
              min={1}
              value={pickQty}
              onChange={setPickQty}
              className="col-span-2 rounded-xl border border-slate-200 px-2 py-2 font-semibold"
            />
            <button
              type="button"
              onClick={handleAddLine}
              className="col-span-3 flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-2 py-2 font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>

          {cartItems.length > 0 && preview && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {preview.lines.map((l) => (
                <div key={l.skuId} className="flex items-center justify-between text-[11px]">
                  <div>
                    <span className="font-semibold text-slate-900">{l.skuName}</span>
                    <span className="ml-1.5 text-slate-500">
                      × {l.qty}{l.freeQty > 0 ? ` (+${l.freeQty} free)` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{formatINR(l.lineTotal)}</span>
                    <button onClick={() => handleRemoveLine(l.skuId)} className="text-rose-500">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-xs font-bold text-slate-900">
                <span>Estimated GST Total:</span>
                <span>{formatINR(preview.grandTotal)}</span>
              </div>
              {creditCheck && !creditCheck.allowed && (
                <p className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700">
                  Credit Warning: Exceeds credit limit by {formatINR(creditCheck.excessAmount)}
                </p>
              )}
            </div>
          )}

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Delivery instructions or order note (optional)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2"
          />

          {canCreateOrder && (
            <button
              type="button"
              disabled={cartItems.length === 0}
              onClick={handleSubmitOrder}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Submit B2B Sales Order
            </button>
          )}
        </div>
      </div>

      {/* Right 3 cols: Order Approval & Invoice Conversion Queue */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3 lg:col-span-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{isRetailerRole ? `My B2B Orders (${visibleOrders.length})` : `Sales Order Approval & Conversion Queue (${visibleOrders.length})`}</h2>
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            {visibleOrders.filter((o) => o.status === 'DRAFT' || o.status === 'APPROVED').length} Actionable
          </span>
        </div>

        {visibleOrders.length === 0 ? (
          <p className="text-xs text-slate-500">No B2B sales orders submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const ret = retailers.find((r) => r.id === order.retailerId);
              return (
                <div key={order.id} className="rounded-xl border border-slate-100 p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-slate-900">{order.orderNumber}</span>
                      <span className="ml-2 font-semibold text-slate-800">{order.retailerName ?? ret?.name ?? order.retailerId}</span>
                      {order.source && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {order.source}
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        order.status === 'INVOICED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : order.status === 'APPROVED'
                            ? 'bg-indigo-50 text-indigo-700'
                            : order.status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Date: {order.orderDate} • {order.lines.length} SKU line(s) • Est. Value: <strong>{formatINR(order.estimatedTotal)}</strong>
                    {order.convertedInvoiceNumber ? ` • Billed as ${order.convertedInvoiceNumber}` : ''}
                  </p>
                  {order.notes && <p className="text-[11px] italic text-slate-600">Note: {order.notes}</p>}

                  {canApproveAndBill && (order.status === 'DRAFT' || order.status === 'APPROVED') && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {order.status === 'DRAFT' && (
                        <button
                          onClick={() => handleStatusChange(order, 'APPROVED')}
                          className="flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      <button
                        disabled={convertingId === order.id}
                        onClick={() => void handleConvertOrderToInvoice(order)}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                        {convertingId === order.id ? 'Converting...' : 'Convert to GST Invoice'}
                      </button>
                      <button
                        onClick={() => handleStatusChange(order, 'CANCELLED')}
                        className="flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Retailer Self-Service: Own Unpaid GST Invoices & Direct UPI Payment */}
        {isRetailerRole && selectedRetailer && (
          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <FileText className="h-4 w-4 text-indigo-600" /> My Recent GST Invoices
            </h3>
            {(() => {
              const myInvoices = invoices.filter(
                (i) => i.retailerId === selectedRetailer.id && i.status !== 'CANCELLED'
              );
              if (myInvoices.length === 0) {
                return <p className="text-[11px] text-slate-500">No billed GST invoices for your account yet.</p>;
              }
              return myInvoices.slice(0, 5).map((inv) => {
                const upiHref =
                  inv.balanceDue > 0 && companySettings.upiId
                    ? buildUpiPaymentLink({
                        upiId: companySettings.upiId,
                        payeeName: companySettings.legalName,
                        amountINR: inv.balanceDue,
                        note: `Payment for ${inv.invoiceNumber}`
                      })
                    : '';
                return (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                    <div>
                      <p className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</p>
                      <p className="text-[11px] text-slate-500">
                        Date: {inv.invoiceDate} • Total: {formatINR(inv.grandTotal)} • Due: <strong>{formatINR(inv.balanceDue)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${inv.status === 'PAID' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                        {inv.status}
                      </span>
                      {upiHref && (
                        <a
                          href={upiHref}
                          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          <Smartphone className="h-3 w-3" /> Initiate UPI
                        </a>
                      )}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
};
