import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Copy,
  Link2,
  MessageCircle,
  Mic,
  RefreshCw,
  Share2,
  Sparkles,
  Truck
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  ProductSKU,
  RetailOrder,
  RetailOrderAttachment,
  RetailOrderStatus,
  RetailParserCorrection,
  UserProfile
} from '../../types/domain';
import {
  applyOrderLineSubstitution,
  buildPublicShopCataloguePayload,
  buildRepeatLastOrderDraft,
  buildShareableCatalogueUrl,
  createRetailDeskOrder,
  extractAndroidSharedTextFromUrl,
  findLastOrderForCustomer,
  loadParserCorrections,
  markOrderLineOutOfStock,
  parseWhatsAppOrderMessage,
  rememberParserCorrection,
  saveParserCorrections,
  transitionRetailOrderStatus,
  validateAndCreateOrderAttachment
} from '../../lib/retailOrderDeskEngine';
import {
  buildOrderWhatsAppNotification,
  calculateDeliveryChargeAndEligibility,
  DEFAULT_DELIVERY_AREA_RULES,
  DEFAULT_DELIVERY_TIME_SLOTS
} from '../../lib/retailHomeDeliveryEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  products: ProductSKU[];
  outletId: string;
  onDispatchOrderToDelivery?: (order: RetailOrder) => void;
  onNotify: (msg: string) => void;
}

type DeskSubTab = 'NEW_ORDER' | 'ORDERS' | 'CATALOGUE';

const ORDERS_STORAGE_PREFIX = 'distflow_retail_orders_v54_';

function loadOrders(tenantId: string): RetailOrder[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${ORDERS_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as RetailOrder[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveOrders(tenantId: string, orders: RetailOrder[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${ORDERS_STORAGE_PREFIX}${tenantId}`, JSON.stringify(orders));
    }
  } catch {
    // ignore
  }
}

export const RetailOrderDeskPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  products,
  outletId,
  onDispatchOrderToDelivery,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<DeskSubTab>('NEW_ORDER');
  const [orders, setOrders] = useState<RetailOrder[]>(() => loadOrders(user.tenantId));
  const [corrections, setCorrections] = useState<RetailParserCorrection[]>(() => loadParserCorrections(user.tenantId));

  // New Order / Paste WhatsApp form state
  const [rawMsg, setRawMsg] = useState<string>(() => extractAndroidSharedTextFromUrl());
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddr, setCustAddr] = useState('');
  const [areaName, setAreaName] = useState(DEFAULT_DELIVERY_AREA_RULES[0].areaName);
  const [timeSlot, setTimeSlot] = useState(DEFAULT_DELIVERY_TIME_SLOTS[0].label);
  const [attachments, setAttachments] = useState<RetailOrderAttachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [mapTargetSkuByLine, setMapTargetSkuByLine] = useState<Record<string, string>>({});

  // Shareable Catalogue Publisher state
  const [selectedCatalogueSkuIds, setSelectedCatalogueSkuIds] = useState<string[]>(() =>
    products.filter((p) => p.active).slice(0, 12).map((p) => p.id)
  );
  const [catalogueMinOrder, setCatalogueMinOrder] = useState<number>(150);

  const persistOrders = (next: RetailOrder[]) => {
    setOrders(next);
    saveOrders(user.tenantId, next);
  };

  const parsed = useMemo(
    () => parseWhatsAppOrderMessage({ rawMessage: rawMsg, products, rememberedCorrections: corrections }),
    [rawMsg, products, corrections]
  );

  const parsedSubtotal = useMemo(
    () => parsed.matchedLines.reduce((s, l) => s + l.lineTotalINR, 0),
    [parsed.matchedLines]
  );

  const delCheck = useMemo(
    () => calculateDeliveryChargeAndEligibility({ orderSubtotalINR: parsedSubtotal, areaName }),
    [parsedSubtotal, areaName]
  );

  const cataloguePayload = useMemo(
    () =>
      buildPublicShopCataloguePayload({
        shopName: companySettings.legalName,
        whatsappPhone: companySettings.phone,
        selectedProducts: products.filter((p) => selectedCatalogueSkuIds.includes(p.id)),
        minOrderINR: catalogueMinOrder
      }),
    [companySettings.legalName, companySettings.phone, products, selectedCatalogueSkuIds, catalogueMinOrder]
  );

  const shareableCatalogueUrl = useMemo(
    () => buildShareableCatalogueUrl(cataloguePayload),
    [cataloguePayload]
  );

  const handleRememberMapping = (unmatchedPhrase: string) => {
    const targetId = mapTargetSkuByLine[unmatchedPhrase] || products[0]?.id;
    const sku = products.find((p) => p.id === targetId);
    if (!sku) return;
    const next = rememberParserCorrection(corrections, unmatchedPhrase, sku);
    setCorrections(next);
    saveParserCorrections(user.tenantId, next);
    onNotify(
      rText(
        lang,
        `Remembered "${unmatchedPhrase}" → ${sku.name} for all future WhatsApp orders.`,
        `"${unmatchedPhrase}" → ${sku.name} याद कर लिया गया है।`
      )
    );
  };

  const handleRepeatLastOrder = () => {
    const found = findLastOrderForCustomer(orders, custPhone || custName);
    if (!found) {
      onNotify(rText(lang, 'No previous order found for this phone/name.', 'इस ग्राहक का कोई पुराना ऑर्डर नहीं मिला।'));
      return;
    }
    const draft = buildRepeatLastOrderDraft(found);
    setCustName(draft.customerName);
    setCustPhone(draft.customerPhone);
    setCustAddr(draft.deliveryAddress);
    if (draft.areaName) setAreaName(draft.areaName);
    setRawMsg(draft.lines.map((l) => `${l.qty} ${l.unit} ${l.skuName}`).join('\n'));
    onNotify(rText(lang, `Loaded repeat order from ${found.orderNumber}.`, `${found.orderNumber} से पिछला ऑर्डर लोड हुआ।`));
  };

  const handleAttachFile = (kind: 'PHOTO' | 'VOICE_NOTE', file: File | null) => {
    if (!file) return;
    setAttachError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const res = validateAndCreateOrderAttachment({
        kind,
        label: file.name,
        mimeType: file.type || (kind === 'PHOTO' ? 'image/jpeg' : 'audio/webm'),
        dataUrl
      });
      if (!res.ok) {
        setAttachError(res.error);
        return;
      }
      setAttachments((prev) => [...prev, res.attachment]);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.matchedLines.length === 0) {
      onNotify(rText(lang, 'Paste or map at least one item before saving the order.', 'ऑर्डर सेव करने से पहले कम से कम एक आइटम जोड़ें।'));
      return;
    }
    const created = createRetailDeskOrder({
      orderSeq: orders.length + 1,
      outletId,
      customerName: custName,
      customerPhone: custPhone,
      deliveryAddress: custAddr,
      areaName,
      timeSlot,
      source: extractAndroidSharedTextFromUrl() ? 'ANDROID_SHARE' : 'WHATSAPP_PASTE',
      rawMessage: rawMsg,
      lines: parsed.matchedLines,
      unmatchedLines: parsed.unmatchedLines,
      deliveryChargeINR: delCheck.deliveryChargeINR,
      attachments,
      createdBy: user.displayName
    });
    persistOrders([created, ...orders]);
    setRawMsg('');
    setAttachments([]);
    setSubTab('ORDERS');
    onNotify(rText(lang, `Order ${created.orderNumber} received (${formatINR(created.grandTotalINR)}).`, `ऑर्डर ${created.orderNumber} दर्ज हो गया।`));
  };

  const updateOrder = (nextOrd: RetailOrder) => {
    persistOrders(orders.map((o) => (o.id === nextOrd.id ? nextOrd : o)));
  };

  return (
    <div data-testid="retail-order-desk-panel" className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {([
          ['NEW_ORDER', rText(lang, 'Paste / Share WhatsApp Order', 'WhatsApp ऑर्डर पेस्ट करें'), Sparkles],
          ['ORDERS', `${rText(lang, 'Orders Board', 'सभी ऑर्डर')} (${orders.length})`, ClipboardList],
          ['CATALOGUE', rText(lang, 'Shareable Catalogue Link', 'शेयर करने योग्य कैटलॉग'), Share2]
        ] as const).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            data-testid={`order-desk-tab-${id}`}
            onClick={() => setSubTab(id)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
              subTab === id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PASTE / ANDROID-SHARE WHATSAPP ORDER PARSER */}
      {subTab === 'NEW_ORDER' && (
        <form onSubmit={handleSaveOrder} className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Paste or Share WhatsApp Message', 'WhatsApp संदेश पेस्ट या शेयर करें')}
              </h3>
              <button
                type="button"
                data-testid="order-repeat-last-btn"
                onClick={handleRepeatLastOrder}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-900"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{rText(lang, 'Repeat Last Order', 'पिछला ऑर्डर दोहराएँ')}</span>
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                data-testid="order-cust-name-input"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder={rText(lang, 'Customer Name', 'ग्राहक का नाम')}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
              <input
                type="tel"
                data-testid="order-cust-phone-input"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder={rText(lang, 'WhatsApp Mobile (10 digits)', 'WhatsApp मोबाइल नंबर')}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={custAddr}
                onChange={(e) => setCustAddr(e.target.value)}
                placeholder={rText(lang, 'Flat / Street Address', 'डिलीवरी पता')}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
              <select
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
              >
                {DEFAULT_DELIVERY_AREA_RULES.map((a) => (
                  <option key={a.id} value={a.areaName}>{a.areaName} (₹{a.chargeINR})</option>
                ))}
              </select>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
              >
                {DEFAULT_DELIVERY_TIME_SLOTS.map((sl) => (
                  <option key={sl.id} value={sl.label}>{sl.label}</option>
                ))}
              </select>
            </div>

            <textarea
              rows={4}
              data-testid="whatsapp-order-paste-textarea"
              value={rawMsg}
              onChange={(e) => setRawMsg(e.target.value)}
              placeholder={rText(lang, 'Paste WhatsApp list e.g. "2 kg cheeni, 1 packet atta, 500 gm chai"...', 'WhatsApp ऑर्डर लिस्ट यहाँ पेस्ट करें (जैसे: 2 kg चीनी, 1 पैकेट आटा)...')}
              className="w-full rounded-xl border-2 border-indigo-200 bg-indigo-50/20 p-3 text-base focus:border-indigo-600 focus:bg-white focus:outline-none"
            />

            {/* Photos & Voice Notes Attachments */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800">
                <Camera className="h-4 w-4 text-indigo-600" />
                <span>{rText(lang, 'Attach List Photo', 'लिस्ट की फोटो जोड़ें')}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleAttachFile('PHOTO', e.target.files?.[0] ?? null)}
                />
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800">
                <Mic className="h-4 w-4 text-emerald-600" />
                <span>{rText(lang, 'Attach Voice Note', 'वॉइस नोट जोड़ें')}</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => handleAttachFile('VOICE_NOTE', e.target.files?.[0] ?? null)}
                />
              </label>
              {attachments.length > 0 && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                  {attachments.length} attachment(s) saved
                </span>
              )}
            </div>
            {attachError && <p className="text-xs font-bold text-rose-700">{attachError}</p>}
          </div>

          {/* Right: Live Parsed Cart & Highlighted Unmatched Lines */}
          <div className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, `Parsed Cart Items (${parsed.matchedLines.length})`, `पहचाने गए आइटम (${parsed.matchedLines.length})`)}
            </h3>

            {parsed.matchedLines.length > 0 && (
              <div data-testid="order-parsed-matched-list" className="space-y-1.5">
                {parsed.matchedLines.map((ln) => (
                  <div key={ln.skuId} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2">
                    <div>
                      <p className="font-extrabold text-slate-900">{ln.skuName}</p>
                      <p className="text-[10px] text-slate-600">{ln.qty} {ln.unit} × {formatINR(ln.unitPriceINR)}</p>
                    </div>
                    <span className="font-extrabold text-emerald-900">{formatINR(ln.lineTotalINR)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Highlighted Unmatched Lines with 1-Tap Remember Correction */}
            {parsed.unmatchedLines.length > 0 && (
              <div data-testid="order-parsed-unmatched-box" className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3 space-y-2">
                <p className="flex items-center gap-1 font-extrabold text-amber-950">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>{rText(lang, `Unmatched Lines (${parsed.unmatchedLines.length}) — Map & Remember`, `न मिलने वाली लाइनें (${parsed.unmatchedLines.length})`)}</span>
                </p>
                {parsed.unmatchedLines.map((uLine) => (
                  <div key={uLine} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-white p-2 border border-amber-200">
                    <span className="font-bold text-rose-800 flex-1 min-w-[100px]">“{uLine}”</span>
                    <select
                      value={mapTargetSkuByLine[uLine] ?? products[0]?.id ?? ''}
                      onChange={(e) => setMapTargetSkuByLine((p) => ({ ...p, [uLine]: e.target.value }))}
                      className="min-h-[38px] rounded-lg border border-slate-300 px-2 text-xs font-semibold"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      data-testid={`remember-correction-btn-${uLine}`}
                      onClick={() => handleRememberMapping(uLine)}
                      className="min-h-[38px] rounded-lg bg-indigo-600 px-2.5 text-[11px] font-bold text-white"
                    >
                      {rText(lang, 'Remember', 'याद रखें')}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl bg-slate-900 p-3 text-white space-y-1">
              <div className="flex justify-between text-slate-300">
                <span>{tUi(lang, 'ui_subtotal_2194')}</span>
                <span>{formatINR(parsedSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Delivery ({areaName})</span>
                <span>{delCheck.deliveryChargeINR === 0 ? 'FREE' : formatINR(delCheck.deliveryChargeINR)}</span>
              </div>
              {!delCheck.eligible && delCheck.reason && (
                <p className="text-[11px] text-amber-300">{delCheck.reason}</p>
              )}
              <div className="flex justify-between border-t border-slate-700 pt-1 text-sm font-extrabold">
                <span>{tUi(lang, 'ui_estimated_total_f8f4')}</span>
                <span>{formatINR(parsedSubtotal + delCheck.deliveryChargeINR)}</span>
              </div>
            </div>

            <button
              type="submit"
              data-testid="order-desk-save-btn"
              disabled={parsed.matchedLines.length === 0}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{rText(lang, 'Save Order (Received)', 'ऑर्डर सेव करें (Received)')}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: ORDERS BOARD (STATUSES, SUBSTITUTIONS, OUT-OF-STOCK, WHATSAPP & DISPATCH) */}
      {subTab === 'ORDERS' && (
        <div data-testid="order-desk-board" className="space-y-3">
          {orders.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              {rText(lang, 'No phone or WhatsApp orders yet.', 'अभी कोई ऑर्डर दर्ज नहीं है।')}
            </p>
          ) : (
            orders.map((ord) => {
              const waReceived = buildOrderWhatsAppNotification({
                kind: 'RECEIVED',
                shopName: companySettings.legalName,
                customerName: ord.customerName,
                customerPhone: ord.customerPhone,
                orderNumber: ord.orderNumber,
                amountINR: ord.grandTotalINR,
                timeSlot: ord.timeSlot,
                lang
              });
              return (
                <div key={ord.id} data-testid={`retail-order-card-${ord.orderNumber}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-extrabold text-slate-900">
                        {ord.orderNumber} • {ord.customerName} ({ord.customerPhone || 'No phone'})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {ord.timeSlot || ''} • {ord.areaName || ''} • Total: <strong>{formatINR(ord.grandTotalINR)}</strong>
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${ord.orderNumber}`}
                      data-testid={`order-status-select-${ord.orderNumber}`}
                      value={ord.status}
                      onChange={(e) => updateOrder(transitionRetailOrderStatus(ord, e.target.value as RetailOrderStatus))}
                      className="min-h-[40px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-950"
                    >
                      <option value="RECEIVED">{tUi(lang, 'ui_received_ac5b')}</option>
                      <option value="PACKED">{tUi(lang, 'ui_packed_a197')}</option>
                      <option value="OUT_FOR_DELIVERY">{tUi(lang, 'ui_out_for_delivery_600d')}</option>
                      <option value="DELIVERED">{tUi(lang, 'ui_delivered_67ed')}</option>
                      <option value="FAILED">{tUi(lang, 'ui_failed_d7c8')}</option>
                      <option value="CANCELLED">{tUi(lang, 'ui_cancelled_a149')}</option>
                    </select>
                  </div>

                  {/* Order lines with Out-of-Stock & Substitution actions */}
                  <div className="space-y-1.5">
                    {ord.lines.map((ln) => (
                      <div key={ln.skuId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                        <div>
                          <p className={`font-bold ${ln.status === 'OUT_OF_STOCK' ? 'line-through text-rose-700' : 'text-slate-900'}`}>
                            {ln.skuName} × {ln.qty} {ln.unit}
                            {ln.status === 'SUBSTITUTED' && ln.substituteSkuName ? ` → ${ln.substituteSkuName}` : ''}
                          </p>
                          <p className="text-[10px] text-slate-500">{ln.status} • {formatINR(ln.lineTotalINR)}</p>
                        </div>
                        {ln.status === 'OK' && (
                          <div className="flex gap-1.5">
                            {products.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const sub = products.find((p) => p.id !== ln.skuId);
                                  if (sub) updateOrder(applyOrderLineSubstitution(ord, ln.skuId, sub));
                                }}
                                className="min-h-[36px] rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-bold text-indigo-800"
                              >
                                {rText(lang, 'Substitute', 'विकल्प दें')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => updateOrder(markOrderLineOutOfStock(ord, ln.skuId))}
                              className="min-h-[36px] rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-800"
                            >
                              {rText(lang, 'Out of Stock', 'स्टॉक खत्म')}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={waReceived.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{rText(lang, 'WhatsApp "Received"', 'WhatsApp "ऑर्डर मिला"')}</span>
                    </a>
                    {onDispatchOrderToDelivery && !ord.linkedDeliveryId && (
                      <button
                        type="button"
                        data-testid={`dispatch-order-btn-${ord.orderNumber}`}
                        onClick={() => {
                          const updated = transitionRetailOrderStatus(ord, 'OUT_FOR_DELIVERY');
                          updateOrder(updated);
                          onDispatchOrderToDelivery(updated);
                        }}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        <Truck className="h-4 w-4" />
                        <span>{rText(lang, 'Create Bill & Send to Home Delivery', 'बिल बनाएँ व डिलीवरी भेजें')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: FREE SHAREABLE CATALOGUE PUBLISHER (ONLY OWNER-SELECTED ITEMS, ZERO PRIVATE DATA!) */}
      {subTab === 'CATALOGUE' && (
        <div data-testid="order-desk-catalogue-publisher" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Free Shareable Shop Catalogue (/shop.html)', 'मुफ़्त शेयर करने योग्य दुकान कैटलॉग')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {rText(lang, 'Publishes ONLY selected shelf items & prices — zero cost, margin, GSTIN or private data!', 'सिर्फ़ चुने हुए आइटम व दाम दिखेंगे — कोई खरीद लागत या निजी डेटा नहीं!')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="font-bold text-slate-700">{tUi(lang, 'ui_min_order_aa4d')}</label>
              <input
                type="number"
                min={0}
                value={catalogueMinOrder}
                onChange={(e) => setCatalogueMinOrder(Number(e.target.value) || 0)}
                className="min-h-[40px] w-24 rounded-xl border border-slate-300 px-2.5 text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {products.filter((p) => p.active).map((sku) => {
              const checked = selectedCatalogueSkuIds.includes(sku.id);
              return (
                <button
                  key={sku.id}
                  type="button"
                  data-testid={`cat-publish-sku-${sku.id}`}
                  onClick={() =>
                    setSelectedCatalogueSkuIds((prev) =>
                      prev.includes(sku.id) ? prev.filter((id) => id !== sku.id) : [...prev, sku.id]
                    )
                  }
                  className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left ${
                    checked ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <span className="font-bold truncate">{checked ? '✓ ' : '+ '}{sku.name}</span>
                  <span className="shrink-0 font-mono font-extrabold">{formatINR(sku.sellingPrice || sku.mrp)}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
            <p className="flex items-center gap-1.5 font-extrabold text-emerald-950">
              <Link2 className="h-4 w-4 text-emerald-700" />
              <span>{selectedCatalogueSkuIds.length} item(s) ready in free static catalogue link</span>
            </p>
            <p data-testid="shareable-catalogue-url-preview" className="truncate font-mono text-[10px] text-slate-700">
              {shareableCatalogueUrl}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="copy-catalogue-link-btn"
                onClick={() => {
                  if (navigator.clipboard) void navigator.clipboard.writeText(shareableCatalogueUrl);
                  onNotify(rText(lang, 'Copied free shop catalogue link!', 'दुकान कैटलॉग लिंक कॉपी हो गया!'));
                }}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                <Copy className="h-4 w-4" />
                <span>{rText(lang, 'Copy Link', 'लिंक कॉपी करें')}</span>
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${companySettings.legalName} — Order online via WhatsApp: ${shareableCatalogueUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{rText(lang, 'Share on WhatsApp', 'WhatsApp पर शेयर करें')}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
