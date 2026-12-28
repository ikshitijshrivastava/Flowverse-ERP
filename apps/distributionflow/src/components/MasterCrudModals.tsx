import React, { useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import { X } from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  PrincipalCompany,
  ProductSKU,
  PurchaseOrder,
  Retailer,
  RetailerChannel,
  RetailerOutletClass,
  RetailerSegment
} from '../types/domain';
import { INDIAN_STATE_CODES, isValidGSTIN, isValidIndianMobile } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import { OUTLET_CLASSES, pickLabel, RETAILER_CHANNELS } from '../lib/fieldForceEngine';
import { getIstDateIso } from '../lib/istDate';

export type CrudModalType = 'retailer' | 'product' | 'branch' | 'principal' | 'po';

interface Props {
  type: CrudModalType;
  lang?: AppLanguage;
  editingRetailer?: Retailer | null;
  editingProduct?: ProductSKU | null;
  editingBranch?: BranchWarehouse | null;
  editingPrincipal?: PrincipalCompany | null;
  principals: PrincipalCompany[];
  branches: BranchWarehouse[];
  products: ProductSKU[];
  onClose: () => void;
  onSaveRetailer: (r: Retailer) => void;
  onSaveProduct: (p: ProductSKU) => void;
  onSaveBranch: (b: BranchWarehouse) => void;
  onSavePrincipal: (pr: PrincipalCompany) => void;
  onSavePO: (po: PurchaseOrder) => void;
}

export const MasterCrudModals: React.FC<Props> = ({
  type,
  lang = 'en',
  editingRetailer,
  editingProduct,
  editingBranch,
  editingPrincipal,
  principals,
  branches,
  products,
  onClose,
  onSaveRetailer,
  onSaveProduct,
  onSaveBranch,
  onSavePrincipal,
  onSavePO
}) => {
  const [error, setError] = useState<string | null>(null);

  // Retailer state
  const [rName, setRName] = useState(editingRetailer?.name ?? '');
  const [rGstin, setRGstin] = useState(editingRetailer?.gstin ?? '');
  const [rPhone, setRPhone] = useState(editingRetailer?.phone ?? '');
  const [rAddress, setRAddress] = useState(editingRetailer?.address ?? '');
  const [rCity, setRCity] = useState(editingRetailer?.city ?? 'Bengaluru');
  const [rState, setRState] = useState(editingRetailer?.stateCode ?? '29');
  const [rTerritory, setRTerritory] = useState(editingRetailer?.territory ?? 'BLR-East');
  const [rSegment, setRSegment] = useState<RetailerSegment>(editingRetailer?.segment ?? 'B_REGULAR');
  const [rOutletClass, setROutletClass] = useState<RetailerOutletClass>(editingRetailer?.outletClass ?? 'B');
  const [rChannel, setRChannel] = useState<RetailerChannel>(editingRetailer?.channel ?? 'KIRANA');
  const [rLastVisitDate, setRLastVisitDate] = useState<string>(editingRetailer?.lastVisitDate ?? '');
  const [rLastOrderDate, setRLastOrderDate] = useState<string>(editingRetailer?.lastOrderDate ?? '');
  const [rCredit, setRCredit] = useState(editingRetailer?.creditLimit ?? 100000);
  const [rDefaultDisc, setRDefaultDisc] = useState<number>(editingRetailer?.defaultDiscountPercent ?? 0);
  const [rCustomPrices, setRCustomPrices] = useState<Record<string, number>>(editingRetailer?.customPrices ?? {});
  const [rRateSkuId, setRRateSkuId] = useState<string>(products[0]?.id ?? '');
  const [rRateVal, setRRateVal] = useState<number>(products[0]?.sellingPrice ?? 100);

  // Product SKU state
  const [pCode, setPCode] = useState(editingProduct?.skuCode ?? '');
  const [pBarcode, setPBarcode] = useState(editingProduct?.barcode ?? '');
  const [pName, setPName] = useState(editingProduct?.name ?? '');
  const [pBrand, setPBrand] = useState(editingProduct?.brand ?? '');
  const [pCat, setPCat] = useState(editingProduct?.category ?? 'FMCG');
  const [pPrincipal, setPPrincipal] = useState(editingProduct?.principalId ?? (principals[0]?.id ?? 'pr-01'));
  const [pHsn, setPHsn] = useState(editingProduct?.hsnCode ?? '34011190');
  const [pGst, setPGst] = useState(editingProduct?.gstRate ?? 18);
  const [pUom, setPUom] = useState<ProductSKU['uom']>(editingProduct?.uom ?? 'PCS');
  const [pPurchaseUom, setPPurchaseUom] = useState<ProductSKU['uom'] | ''>(editingProduct?.purchaseUom ?? '');
  const [pConvFactor, setPConvFactor] = useState<number>(editingProduct?.conversionFactor ?? 12);
  const [pMrp, setPMrp] = useState(editingProduct?.mrp ?? 200);
  const [pPurchase, setPPurchase] = useState(editingProduct?.purchasePrice ?? 140);
  const [pSell, setPSell] = useState(editingProduct?.sellingPrice ?? 165);
  const [pReorder, setPReorder] = useState(editingProduct?.reorderLevel ?? 30);

  // Branch state
  const [bName, setBName] = useState(editingBranch?.name ?? '');
  const [bCode, setBCode] = useState(editingBranch?.code ?? '');
  const [bType, setBType] = useState<BranchWarehouse['type']>(editingBranch?.type ?? 'warehouse');
  const [bCity, setBCity] = useState(editingBranch?.city ?? 'Bengaluru');
  const [bState, setBState] = useState(editingBranch?.stateCode ?? '29');
  const [bGstin, setBGstin] = useState(editingBranch?.gstin ?? '');

  // Principal Company state
  const [prName, setPrName] = useState(editingPrincipal?.name ?? '');
  const [prGstin, setPrGstin] = useState(editingPrincipal?.gstin ?? '');
  const [prState, setPrState] = useState(editingPrincipal?.stateCode ?? '27');
  const [prContact, setPrContact] = useState(editingPrincipal?.contactName ?? '');
  const [prPhone, setPrPhone] = useState(editingPrincipal?.phone ?? '');
  const [prTerms, setPrTerms] = useState(editingPrincipal?.paymentTermsDays ?? 21);

  // PO state
  const [poPrincipal, setPoPrincipal] = useState(principals[0]?.id ?? '');
  const [poWarehouse, setPoWarehouse] = useState(branches[0]?.id ?? '');
  const [poSku, setPoSku] = useState(products[0]?.id ?? '');
  const [poQty, setPoQty] = useState(50);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (type === 'retailer') {
      if (rGstin.trim() && !isValidGSTIN(rGstin)) {
        setError('Invalid 15-character Indian GSTIN format.');
        return;
      }
      if (!isValidIndianMobile(rPhone)) {
        setError('Enter a valid 10-digit Indian mobile number (starting with 6-9).');
        return;
      }
      onSaveRetailer({
        id: editingRetailer?.id ?? `ret-${Date.now()}`,
        name: rName.trim(),
        gstin: rGstin.trim() ? rGstin.trim().toUpperCase() : undefined,
        phone: rPhone.trim(),
        address: rAddress.trim(),
        city: rCity.trim(),
        stateCode: rState,
        territory: rTerritory.trim(),
        segment: rSegment,
        outletClass: rOutletClass,
        channel: rChannel,
        ...(rLastVisitDate ? { lastVisitDate: rLastVisitDate } : {}),
        ...(rLastOrderDate ? { lastOrderDate: rLastOrderDate } : {}),
        creditLimit: Math.max(0, rCredit),
        outstandingBalance: editingRetailer?.outstandingBalance ?? 0,
        active: true,
        detailsPending: false,
        defaultDiscountPercent: Math.max(0, Math.min(50, rDefaultDisc)),
        ...(Object.keys(rCustomPrices).length > 0 ? { customPrices: rCustomPrices } : {})
      });
      onClose();
      return;
    }

    if (type === 'product') {
      if (pHsn.trim().length < 4) {
        setError('HSN code must be at least 4 digits.');
        return;
      }
      onSaveProduct({
        id: editingProduct?.id ?? `sku-${Date.now()}`,
        skuCode: pCode.trim().toUpperCase(),
        barcode: pBarcode.trim() || `890${Date.now().toString().slice(-10)}`,
        name: pName.trim(),
        brand: pBrand.trim(),
        category: pCat.trim(),
        principalId: pPrincipal || (principals[0]?.id ?? 'pr-01'),
        hsnCode: pHsn.trim(),
        gstRate: pGst,
        cessRate: 0,
        uom: pUom,
        ...(pPurchaseUom && pPurchaseUom !== pUom && pConvFactor > 1
          ? { purchaseUom: pPurchaseUom, conversionFactor: Math.floor(pConvFactor) }
          : {}),
        mrp: Math.max(1, pMrp),
        purchasePrice: Math.max(1, pPurchase),
        sellingPrice: Math.max(1, pSell),
        reorderLevel: Math.max(1, pReorder),
        active: true
      });
      onClose();
      return;
    }

    if (type === 'branch') {
      if (bGstin.trim() && !isValidGSTIN(bGstin)) {
        setError('Invalid branch GSTIN format.');
        return;
      }
      onSaveBranch({
        id: editingBranch?.id ?? `br-${Date.now()}`,
        name: bName.trim(),
        code: bCode.trim().toUpperCase(),
        type: bType,
        city: bCity.trim(),
        stateCode: bState,
        gstin: bGstin.trim() ? bGstin.trim().toUpperCase() : undefined,
        active: true
      });
      onClose();
      return;
    }

    if (type === 'principal') {
      if (!isValidGSTIN(prGstin)) {
        setError('Principal Company requires a valid 15-character Indian GSTIN.');
        return;
      }
      if (!isValidIndianMobile(prPhone)) {
        setError('Enter a valid 10-digit Indian mobile number for the Principal contact.');
        return;
      }
      const cleanGstin = prGstin.trim().toUpperCase();
      onSavePrincipal({
        id: editingPrincipal?.id ?? `pr-${Date.now()}`,
        name: prName.trim(),
        gstin: cleanGstin,
        stateCode: prState || cleanGstin.slice(0, 2),
        contactName: prContact.trim(),
        phone: prPhone.trim(),
        paymentTermsDays: Math.max(0, prTerms),
        active: true
      });
      onClose();
      return;
    }

    if (type === 'po') {
      const sku = products.find((p) => p.id === (poSku || products[0]?.id));
      if (!sku) {
        setError('Please add at least one Product SKU in Masters before creating a Purchase Order.');
        return;
      }
      const activePrincipal = poPrincipal || principals[0]?.id || 'pr-01';
      const activeWarehouse = poWarehouse || branches[0]?.id || 'br-hq-01';
      const qty = Math.max(1, poQty);
      const base = qty * sku.purchasePrice;
      const totalWithGst = Math.round(base + (base * sku.gstRate) / 100);
      onSavePO({
        id: generateDocumentId('po'),
        poNumber: `PO/26-27/${String(Date.now()).slice(-3)}`,
        principalId: activePrincipal,
        warehouseId: activeWarehouse,
        orderDate: getIstDateIso(),
        status: 'ORDERED',
        lines: [{ skuId: sku.id, qtyOrdered: qty, purchasePrice: sku.purchasePrice, gstRate: sku.gstRate }],
        totalAmount: totalWithGst
      });
      onClose();
    }
  };

  const titles: Record<CrudModalType, string> = {
    retailer: editingRetailer ? 'Edit Retailer' : 'Add New Retailer',
    product: editingProduct ? 'Edit Product SKU' : 'Add New Product SKU',
    branch: editingBranch ? 'Edit Branch / Warehouse' : 'Add New Branch / Warehouse',
    principal: editingPrincipal ? 'Edit Principal / Supplier' : 'Add New Principal / Supplier',
    po: 'Create Purchase Order (Principal)'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{titles[type]}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {type === 'retailer' && (
            <>
              <input required value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Retailer / Shop Name *" className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={rPhone} onChange={(e) => setRPhone(e.target.value)} placeholder="10-Digit Mobile *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input value={rGstin} onChange={(e) => setRGstin(e.target.value)} placeholder="GSTIN (Optional)" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
              </div>
              <input required value={rAddress} onChange={(e) => setRAddress(e.target.value)} placeholder="Street Address *" className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={rCity} onChange={(e) => setRCity(e.target.value)} placeholder="City *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <select value={rState} onChange={(e) => setRState(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  {Object.entries(INDIAN_STATE_CODES).map(([code, name]) => (
                    <option key={code} value={code}>{code} - {name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input required value={rTerritory} onChange={(e) => setRTerritory(e.target.value)} placeholder="Territory *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <select value={rSegment} onChange={(e) => setRSegment(e.target.value as RetailerSegment)} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  <option value="A_KEY">A - Key Account</option>
                  <option value="B_REGULAR">B - Regular</option>
                  <option value="C_SMALL">C - Small</option>
                  <option value="WHOLESALE">Wholesale</option>
                </select>
                <NumericInput min={0} value={rCredit} onChange={setRCredit} placeholder="Credit Limit ₹" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Outlet Class (A / B / C)</label>
                  <select
                    data-testid="retailer-outlet-class-select"
                    aria-label="Outlet Class"
                    value={rOutletClass}
                    onChange={(e) => setROutletClass(e.target.value as RetailerOutletClass)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base"
                  >
                    {OUTLET_CLASSES.map((oc) => (
                      <option key={oc.code} value={oc.code}>{pickLabel(lang, oc)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {lang === 'hinglish' || lang === 'hi' ? 'Channel (दुकान का प्रकार)' : 'Channel'}
                  </label>
                  <select
                    data-testid="retailer-channel-select"
                    aria-label="Retailer Channel"
                    value={rChannel}
                    onChange={(e) => setRChannel(e.target.value as RetailerChannel)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base"
                  >
                    {RETAILER_CHANNELS.map((ch) => (
                      <option key={ch.code} value={ch.code}>{pickLabel(lang, ch)}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {lang === 'hinglish' || lang === 'hi' ? 'Last Visit तारीख' : 'Last Visit Date'}
                  </label>
                  <input
                    type="date"
                    data-testid="retailer-last-visit-input"
                    aria-label="Last Visit Date"
                    value={rLastVisitDate}
                    onChange={(e) => setRLastVisitDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {lang === 'hinglish' || lang === 'hi' ? 'Last Order तारीख' : 'Last Order Date'}
                  </label>
                  <input
                    type="date"
                    data-testid="retailer-last-order-input"
                    aria-label="Last Order Date"
                    value={rLastOrderDate}
                    onChange={(e) => setRLastOrderDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base"
                  />
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-emerald-950">Party Default Discount &amp; &ldquo;Set Rate Once&rdquo; Price List</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600">Default Disc %:</span>
                    <NumericInput
                      min={0}
                      max={50}
                      allowDecimal
                      value={rDefaultDisc}
                      onChange={setRDefaultDisc}
                      ariaLabel="Retailer Default Discount Percent"
                      className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold"
                    />
                  </div>
                </div>
                {products.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <select
                      value={rRateSkuId || products[0]?.id || ''}
                      onChange={(e) => {
                        setRRateSkuId(e.target.value);
                        const found = products.find((p) => p.id === e.target.value);
                        if (found) setRRateVal(rCustomPrices[found.id] ?? found.sellingPrice);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 sm:col-span-6"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} (Std ₹{p.sellingPrice})</option>
                      ))}
                    </select>
                    <NumericInput
                      min={0.01}
                      allowDecimal
                      value={rRateVal}
                      onChange={setRRateVal}
                      ariaLabel="Party Special Rate"
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-bold sm:col-span-3"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = rRateSkuId || products[0]?.id;
                        if (!targetId || rRateVal <= 0) return;
                        setRCustomPrices((prev) => ({ ...prev, [targetId]: rRateVal }));
                      }}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700 sm:col-span-3"
                    >
                      Set Rate
                    </button>
                  </div>
                )}
                {Object.keys(rCustomPrices).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {Object.entries(rCustomPrices).map(([skuId, price]) => {
                      const sku = products.find((p) => p.id === skuId);
                      return (
                        <span
                          key={skuId}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-900"
                        >
                          {sku?.name ?? skuId}: ₹{price}
                          <button
                            type="button"
                            data-compact-touch="true"
                            onClick={() =>
                              setRCustomPrices((prev) => {
                                const next = { ...prev };
                                delete next[skuId];
                                return next;
                              })
                            }
                            className="ml-1 text-rose-600"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {type === 'product' && (
            <>
              <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Product Name *" className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={pCode} onChange={(e) => setPCode(e.target.value)} placeholder="SKU Code (e.g. HCG-09) *" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
                <input value={pBarcode} onChange={(e) => setPBarcode(e.target.value)} placeholder="EAN-13 Barcode" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={pBrand} onChange={(e) => setPBrand(e.target.value)} placeholder="Brand *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input required value={pCat} onChange={(e) => setPCat(e.target.value)} placeholder="Category *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input required value={pHsn} onChange={(e) => setPHsn(e.target.value)} placeholder="HSN Code *" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
                <select value={pGst} onChange={(e) => setPGst(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  <option value={0}>0% GST</option>
                  <option value={5}>5% GST</option>
                  <option value={12}>12% GST</option>
                  <option value={18}>18% GST</option>
                  <option value={28}>28% GST</option>
                </select>
                <select value={pUom} onChange={(e) => setPUom(e.target.value as ProductSKU['uom'])} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  <option value="PCS">PCS (Sell/Stock Unit)</option>
                  <option value="BOX">BOX</option>
                  <option value="CASE">CASE</option>
                  <option value="KG">KG</option>
                  <option value="LTR">LTR</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-indigo-900">Buy Unit (Optional Conversion)</label>
                  <select
                    aria-label="Purchase Unit Conversion"
                    value={pPurchaseUom}
                    onChange={(e) => setPPurchaseUom(e.target.value as ProductSKU['uom'] | '')}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium"
                  >
                    <option value="">Same as Sell Unit ({pUom})</option>
                    {(['BOX', 'CASE', 'KG', 'LTR', 'PCS'] as const)
                      .filter((u) => u !== pUom)
                      .map((u) => (
                        <option key={u} value={u}>Buy in {u}</option>
                      ))}
                  </select>
                </div>
                {pPurchaseUom && pPurchaseUom !== pUom && (
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-indigo-900">
                      1 {pPurchaseUom} = ? {pUom}
                    </label>
                    <NumericInput
                      min={2}
                      value={pConvFactor}
                      onChange={setPConvFactor}
                      ariaLabel="Units per Buy Pack"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold"
                    />
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <div><label className="text-[10px] text-slate-500">MRP ₹</label><NumericInput min={1} allowDecimal value={pMrp} onChange={setPMrp} className="w-full rounded-lg border border-slate-200 px-2 py-2" /></div>
                <div><label className="text-[10px] text-slate-500">Buy ₹</label><NumericInput min={1} allowDecimal value={pPurchase} onChange={setPPurchase} className="w-full rounded-lg border border-slate-200 px-2 py-2" /></div>
                <div><label className="text-[10px] text-slate-500">Sell ₹</label><NumericInput min={1} allowDecimal value={pSell} onChange={setPSell} className="w-full rounded-lg border border-slate-200 px-2 py-2" /></div>
                <div><label className="text-[10px] text-slate-500">Reorder</label><NumericInput min={1} value={pReorder} onChange={setPReorder} className="w-full rounded-lg border border-slate-200 px-2 py-2" /></div>
              </div>
              {principals.length > 0 && (
                <select value={pPrincipal || principals[0]?.id || ''} onChange={(e) => setPPrincipal(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5">
                  {principals.map((pr) => (
                    <option key={pr.id} value={pr.id}>Principal: {pr.name}</option>
                  ))}
                </select>
              )}
            </>
          )}

          {type === 'branch' && (
            <>
              <input required value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Branch / Warehouse Name *" className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={bCode} onChange={(e) => setBCode(e.target.value)} placeholder="Code (e.g. BLR-03) *" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
                <select value={bType} onChange={(e) => setBType(e.target.value as BranchWarehouse['type'])} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  <option value="warehouse">Warehouse</option>
                  <option value="branch">Branch</option>
                  <option value="both">Both</option>
                </select>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={bCity} onChange={(e) => setBCity(e.target.value)} placeholder="City *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <select value={bState} onChange={(e) => setBState(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  {Object.entries(INDIAN_STATE_CODES).map(([code, name]) => (
                    <option key={code} value={code}>{code} - {name}</option>
                  ))}
                </select>
              </div>
              <input value={bGstin} onChange={(e) => setBGstin(e.target.value)} placeholder="Branch GSTIN (Optional)" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
            </>
          )}

          {type === 'principal' && (
            <>
              <input required value={prName} onChange={(e) => setPrName(e.target.value)} placeholder="Principal / Manufacturer Legal Name *" className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={prGstin} onChange={(e) => setPrGstin(e.target.value.toUpperCase())} placeholder="15-Digit GSTIN *" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono uppercase" />
                <select value={prState} onChange={(e) => setPrState(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5">
                  {Object.entries(INDIAN_STATE_CODES).map(([code, name]) => (
                    <option key={code} value={code}>{code} - {name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input required value={prContact} onChange={(e) => setPrContact(e.target.value)} placeholder="Key Account Manager Name *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input required value={prPhone} onChange={(e) => setPrPhone(e.target.value)} placeholder="10-Digit Mobile *" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Supplier Credit Payment Terms (Days)</label>
                <NumericInput min={0} value={prTerms} onChange={setPrTerms} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-semibold" />
              </div>
            </>
          )}

          {type === 'po' && (
            <>
              <select value={poPrincipal || principals[0]?.id || ''} onChange={(e) => setPoPrincipal(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5">
                {principals.length > 0 ? (
                  principals.map((pr) => (
                    <option key={pr.id} value={pr.id}>Principal: {pr.name}</option>
                  ))
                ) : (
                  <option value="pr-01">Default Supplier</option>
                )}
              </select>
              <select value={poWarehouse || branches[0]?.id || ''} onChange={(e) => setPoWarehouse(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5">
                {branches.map((br) => (
                  <option key={br.id} value={br.id}>Target Warehouse: {br.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select value={poSku || products[0]?.id || ''} onChange={(e) => setPoSku(e.target.value)} className="col-span-2 rounded-xl border border-slate-200 px-3 py-2.5">
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (₹{p.purchasePrice})</option>
                  ))}
                </select>
                <NumericInput min={1} value={poQty} onChange={setPoQty} placeholder="Order Qty" className="rounded-xl border border-slate-200 px-3 py-2.5 font-semibold" />
              </div>
            </>
          )}

          <div className="mobile-sticky-save"><button type="submit" className="min-h-[46px] w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700">
            Save Record
          </button></div>
        </form>
      </div>
    </div>
  );
};
