import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Gift,
  Heart,
  Percent,
  Plus,
  Tag
} from 'lucide-react';
import type {
  AppLanguage,
  ProductSKU,
  RetailCustomerGroup,
  RetailLoyaltyAccount,
  RetailOffer,
  RetailOfferCostBearer,
  RetailOfferOverlapRule,
  RetailOfferScope,
  RetailOfferType,
  RetailVoucher,
  UserProfile
} from '../../types/domain';
import {
  buildOfferPerformanceCsv,
  burnLoyaltyPointsFifo,
  computeOfferPerformanceReport,
  createRetailVoucher,
  earnLoyaltyPoints,
  evaluateRetailOffersAndMargin,
  getAvailableUnexpiredPoints,
  normalizeMobile10,
  OfferUsageRecord
} from '../../lib/retailOffersEngine';
import { rText } from '../../lib/retailFlowConfig';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { formatINR } from '../../lib/indianFormat';
import { generateDocumentId } from '../../lib/idGenerator';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  products: ProductSKU[];
  onNotify: (msg: string) => void;
}

type OffersSubTab = 'OFFERS' | 'VOUCHERS' | 'LOYALTY' | 'REPORT';

const OFFERS_STORAGE_PREFIX = 'distflow_retail_offers_v53_';

interface StoredOffersState {
  offers: RetailOffer[];
  vouchers: RetailVoucher[];
  loyaltyAccounts: RetailLoyaltyAccount[];
  usageRecords: OfferUsageRecord[];
}

function loadOffersState(tenantId: string, products: ProductSKU[]): StoredOffersState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${OFFERS_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredOffersState>;
        if (Array.isArray(parsed.offers)) {
          return {
            offers: parsed.offers,
            vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
            loyaltyAccounts: Array.isArray(parsed.loyaltyAccounts) ? parsed.loyaltyAccounts : [],
            usageRecords: Array.isArray(parsed.usageRecords) ? parsed.usageRecords : []
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  const today = getIstDateIso();
  const firstSku = products[0];
  const sampleOffers: RetailOffer[] = [
    {
      id: 'rofr-demo-bill500',
      name: '₹50 Off on Bills Above ₹500',
      nameHinglish: '₹500 से ऊपर के बिल पर ₹50 छूट',
      type: 'BILL_VALUE',
      scope: 'BILL',
      overlapRule: 'STACKABLE',
      priority: 10,
      costBearer: 'SHOP',
      active: true,
      minBillAmountINR: 500,
      discountRupees: 50,
      customerGroups: ['ALL'],
      createdAt: getIstDateTimeIso(),
      createdBy: 'System'
    },
    ...(firstSku
      ? [
          {
            id: 'rofr-demo-scheme',
            name: `Buy 5 Get 1 Free — ${firstSku.name} (Distributor Scheme)`,
            nameHinglish: `5 पर 1 फ्री — ${firstSku.name} (डिस्ट्रीब्यूटर स्कीम)`,
            type: 'SCHEME_FREE_GOODS' as const,
            scope: 'ITEM' as const,
            overlapRule: 'BEST_OF_GROUP' as const,
            priority: 20,
            costBearer: 'DISTRIBUTOR' as const,
            active: true,
            skuIds: [firstSku.id],
            buyQty: 5,
            getFreeQty: 1,
            startDate: today,
            endDate: addDaysIst(today, 30),
            customerGroups: ['ALL' as const],
            createdAt: getIstDateTimeIso(),
            createdBy: 'System'
          }
        ]
      : [])
  ];
  return {
    offers: sampleOffers,
    vouchers: [],
    loyaltyAccounts: [],
    usageRecords: []
  };
}

export const RetailOffersLoyaltyPanel: React.FC<Props> = ({
  user,
  lang,
  products,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<OffersSubTab>('OFFERS');
  const [state, setState] = useState<StoredOffersState>(() => loadOffersState(user.tenantId, products));

  // New Offer form state
  const [oName, setOName] = useState('');
  const [oType, setOType] = useState<RetailOfferType>('PERCENT_OFF');
  const [oScope, setOScope] = useState<RetailOfferScope>('CATEGORY');
  const [oOverlap, setOOverlap] = useState<RetailOfferOverlapRule>('BEST_OF_GROUP');
  const [oBearer, setOBearer] = useState<RetailOfferCostBearer>('SHOP');
  const [oTargetText, setOTargetText] = useState(products[0]?.category ?? 'FMCG');
  const [oPercent, setOPercent] = useState<number>(10);
  const [oRupees, setORupees] = useState<number>(50);
  const [oMinBill, setOMinBill] = useState<number>(500);
  const [oBuyQty, setOBuyQty] = useState<number>(3);
  const [oFreeQty, setOFreeQty] = useState<number>(1);
  const [oStartTime, setOStartTime] = useState('');
  const [oEndTime, setOEndTime] = useState('');
  const [oGroup, setOGroup] = useState<RetailCustomerGroup>('ALL');

  // Voucher form state
  const [vCode, setVCode] = useState('');
  const [vKind, setVKind] = useState<RetailVoucher['kind']>('GIFT_VOUCHER');
  const [vAmount, setVAmount] = useState<number>(250);
  const [vExpiry, setVExpiry] = useState<string>(() => addDaysIst(getIstDateIso(), 90));
  const [vError, setVError] = useState<string | null>(null);

  // Loyalty form state
  const [lMobile, setLMobile] = useState('');
  const [lName, setLName] = useState('');
  const [lConsent, setLConsent] = useState(false);
  const [lBillAmt, setLBillAmt] = useState<number>(500);
  const [lBurnPts, setLBurnPts] = useState<number>(5);
  const [lError, setLError] = useState<string | null>(null);

  const persist = (next: StoredOffersState) => {
    setState(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${OFFERS_STORAGE_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore storage errors
    }
  };

  // Live offer simulator preview on first 2 products to show Margin Guard & "Saved ₹X"
  const livePreview = useMemo(() => {
    const sampleLines = products.slice(0, 2).map((p) => ({
      sku: p,
      qty: 5,
      unitPriceInclusive: p.sellingPrice > 0 ? Math.min(p.mrp, p.sellingPrice) : p.mrp
    }));
    return evaluateRetailOffersAndMargin({
      lines: sampleLines,
      offers: state.offers,
      customerGroup: oGroup,
      lang
    });
  }, [products, state.offers, oGroup, lang]);

  const perfRows = useMemo(
    () => computeOfferPerformanceReport(state.offers, state.usageRecords),
    [state.offers, state.usageRecords]
  );

  const handleCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (oName.trim().length < 3) return;
    const newOffer: RetailOffer = {
      id: generateDocumentId('rofr'),
      name: oName.trim(),
      type: oType,
      scope: oType === 'BILL_VALUE' ? 'BILL' : oScope,
      overlapRule: oOverlap,
      priority: oOverlap === 'EXCLUSIVE' ? 50 : 20,
      costBearer: oBearer,
      active: true,
      ...(oScope === 'ITEM' && products[0] ? { skuIds: [products[0].id] } : {}),
      ...(oScope === 'BRAND' ? { brands: [oTargetText.trim()] } : {}),
      ...(oScope === 'CATEGORY' ? { categories: [oTargetText.trim()] } : {}),
      ...(oType === 'COMBO' && products.length >= 2 ? { comboSkuIds: [products[0].id, products[1].id], discountRupees: oRupees } : {}),
      ...(oType === 'PERCENT_OFF' || oType === 'TIME_BASED' || oType === 'CUSTOMER_GROUP' ? { discountPercent: oPercent } : {}),
      ...(oType === 'RUPEE_OFF' ? { discountRupees: oRupees } : {}),
      ...(oType === 'BILL_VALUE' ? { minBillAmountINR: oMinBill, discountRupees: oRupees } : {}),
      ...(oType === 'BUY_X_GET_Y' || oType === 'SCHEME_FREE_GOODS' ? { buyQty: oBuyQty, getFreeQty: oFreeQty } : {}),
      ...(oType === 'QUANTITY_SLAB' ? { slabTiers: [{ minQty: oBuyQty, discountPercent: oPercent }] } : {}),
      ...(oStartTime ? { startTimeHHMM: oStartTime } : {}),
      ...(oEndTime ? { endTimeHHMM: oEndTime } : {}),
      customerGroups: [oGroup],
      createdAt: getIstDateTimeIso(),
      createdBy: user.displayName
    };
    persist({ ...state, offers: [newOffer, ...state.offers] });
    setOName('');
    onNotify(rText(lang, `Created offer "${newOffer.name}" (${newOffer.overlapRule}).`, `नया ऑफर "${newOffer.name}" सेव हो गया।`));
  };

  const handleCreateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    setVError(null);
    const res = createRetailVoucher({
      code: vCode || `GV${Date.now().toString().slice(-5)}`,
      kind: vKind,
      valueINR: vAmount,
      expiryDate: vExpiry,
      issuedBy: user.displayName
    });
    if (!res.ok) {
      setVError(res.error);
      return;
    }
    persist({ ...state, vouchers: [res.voucher, ...state.vouchers] });
    setVCode('');
    onNotify(rText(lang, `Issued ${res.voucher.kind} ${res.voucher.code} (${formatINR(res.voucher.balanceINR)}).`, `वाउचर ${res.voucher.code} जारी हो गया।`));
  };

  const handleEnrollOrEarnLoyalty = (e: React.FormEvent) => {
    e.preventDefault();
    setLError(null);
    const mob = normalizeMobile10(lMobile);
    if (mob.length !== 10) {
      setLError(rText(lang, 'Enter a valid 10-digit Indian mobile number.', 'सही 10 अंकों का मोबाइल नंबर डालें।'));
      return;
    }
    if (!lConsent) {
      setLError(rText(lang, 'Customer consent is mandatory before storing loyalty points.', 'Loyalty पॉइंट्स सेव करने के लिए ग्राहक की सहमति ज़रूरी है।'));
      return;
    }
    const existing = state.loyaltyAccounts.find((a) => a.mobile === mob);
    const baseAccount: RetailLoyaltyAccount = existing ?? {
      id: mob,
      mobile: mob,
      customerName: lName.trim() || `Customer ${mob.slice(-4)}`,
      consentGiven: true,
      consentAt: getIstDateTimeIso(),
      pointsBalance: 0,
      lifetimeEarned: 0,
      lifetimeBurned: 0,
      lots: [],
      updatedAt: getIstDateTimeIso()
    };
    const earned = earnLoyaltyPoints({
      account: { ...baseAccount, consentGiven: true },
      billNetAmountINR: lBillAmt,
      billId: `pos-${Date.now()}`
    });
    if (!earned.ok) {
      setLError(earned.error);
      return;
    }
    const nextList = existing
      ? state.loyaltyAccounts.map((a) => (a.mobile === mob ? earned.updatedAccount : a))
      : [earned.updatedAccount, ...state.loyaltyAccounts];
    persist({ ...state, loyaltyAccounts: nextList });
    onNotify(rText(lang, `Credited +${earned.pointsEarned} pts to ${mob}.`, `${mob} के खाते में +${earned.pointsEarned} पॉइंट्स जुड़े।`));
  };

  return (
    <div data-testid="retail-offers-loyalty-panel" className="space-y-4">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {([
          ['OFFERS', `${rText(lang, 'Offers & Schemes', 'ऑफ़र और स्कीम')} (${state.offers.length})`, Percent],
          ['VOUCHERS', `${rText(lang, 'Coupons & Vouchers', 'कूपन व वाउचर')} (${state.vouchers.length})`, Gift],
          ['LOYALTY', `${rText(lang, 'Loyalty Points', 'Loyalty पॉइंट्स')} (${state.loyaltyAccounts.length})`, Heart],
          ['REPORT', rText(lang, 'Offer Performance', 'ऑफ़र रिपोर्ट'), BarChart3]
        ] as const).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            data-testid={`offers-subtab-${id}`}
            onClick={() => setSubTab(id)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
              subTab === id ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {/* Live Saved ₹X & Margin Guard Preview Strip */}
      {livePreview.totalSavedINR > 0 && (
        <div data-testid="offers-live-saved-strip" className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs space-y-1.5">
          <p className="flex items-center gap-1.5 font-extrabold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{livePreview.savedSummaryLine}</span>
          </p>
          <p className="text-[11px] text-emerald-800">
            {rText(
              lang,
              `Shop cost: ${formatINR(livePreview.shopBorneDiscountINR)} • Distributor/Manufacturer funded: ${formatINR(livePreview.partnerBorneDiscountINR)}`,
              `दुकान का खर्च: ${formatINR(livePreview.shopBorneDiscountINR)} • कंपनी/डिस्ट्रीब्यूटर द्वारा वहन: ${formatINR(livePreview.partnerBorneDiscountINR)}`
            )}
          </p>
          {livePreview.marginWarnings.map((w) => (
            <p key={w.skuId} data-testid={`margin-guard-warn-${w.skuId}`} className="flex items-center gap-1 font-bold text-rose-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{w.message}</span>
            </p>
          ))}
        </div>
      )}

      {/* TAB 1: OFFERS & SCHEMES */}
      {subTab === 'OFFERS' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateOffer} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Create Automatic Offer or Scheme', 'नया ऑटोमैटिक ऑफ़र या स्कीम बनाएँ')}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                data-testid="offer-name-input"
                value={oName}
                onChange={(e) => setOName(e.target.value)}
                placeholder={rText(lang, 'Offer name (e.g. Happy Hour 10% Off)', 'ऑफ़र नाम (जैसे: दोपहर 10% छूट)')}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
              <select
                data-testid="offer-type-select"
                value={oType}
                onChange={(e) => setOType(e.target.value as RetailOfferType)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                <option value="PERCENT_OFF">{tUi(lang, 'ui_off_item_brand_category_988c')}</option>
                <option value="RUPEE_OFF">{tUi(lang, 'ui_off_item_brand_category_f96c')}</option>
                <option value="BUY_X_GET_Y">{tUi(lang, 'ui_buy_x_get_y_free_7edc')}</option>
                <option value="COMBO">{tUi(lang, 'ui_combo_deal_c126')}</option>
                <option value="BILL_VALUE">{tUi(lang, 'ui_bill_value_discount_8f51')}</option>
                <option value="QUANTITY_SLAB">{tUi(lang, 'ui_quantity_slab_ec76')}</option>
                <option value="TIME_BASED">{tUi(lang, 'ui_time_based_happy_hours_9021')}</option>
                <option value="CUSTOMER_GROUP">{tUi(lang, 'ui_customer_group_offer_371a')}</option>
                <option value="SCHEME_FREE_GOODS">{tUi(lang, 'ui_distributor_brand_free_goods_12d9')}</option>
              </select>
              <select
                value={oScope}
                onChange={(e) => setOScope(e.target.value as RetailOfferScope)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                <option value="ITEM">{tUi(lang, 'ui_scope_specific_item_c936')}</option>
                <option value="BRAND">{tUi(lang, 'ui_scope_brand_9873')}</option>
                <option value="CATEGORY">{tUi(lang, 'ui_scope_category_bb57')}</option>
                <option value="BILL">{tUi(lang, 'ui_scope_whole_bill_b59e')}</option>
              </select>
              <select
                data-testid="offer-overlap-select"
                value={oOverlap}
                onChange={(e) => setOOverlap(e.target.value as RetailOfferOverlapRule)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                <option value="BEST_OF_GROUP">{tUi(lang, 'ui_overlap_best_savings_wins_2ef7')}</option>
                <option value="STACKABLE">{tUi(lang, 'ui_overlap_stackable_635c')}</option>
                <option value="EXCLUSIVE">{tUi(lang, 'ui_overlap_exclusive_only_374a')}</option>
              </select>
              <select
                data-testid="offer-bearer-select"
                value={oBearer}
                onChange={(e) => setOBearer(e.target.value as RetailOfferCostBearer)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                <option value="SHOP">{tUi(lang, 'ui_cost_bearer_shop_c774')}</option>
                <option value="DISTRIBUTOR">{tUi(lang, 'ui_cost_bearer_distributor_5c06')}</option>
                <option value="MANUFACTURER">{tUi(lang, 'ui_cost_bearer_manufacturer_brand_eb58')}</option>
              </select>
              <select
                value={oGroup}
                onChange={(e) => setOGroup(e.target.value as RetailCustomerGroup)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                <option value="ALL">{tUi(lang, 'ui_group_all_customers_044a')}</option>
                <option value="VIP_REGULAR">{tUi(lang, 'ui_group_vip_regular_f918')}</option>
                <option value="WHOLESALE_BULK">{tUi(lang, 'ui_group_wholesale_bulk_5cb6')}</option>
                <option value="MONTHLY_ACCOUNT">{tUi(lang, 'ui_group_monthly_pay_later_ca9c')}</option>
              </select>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-4">
              <input
                type="text"
                value={oTargetText}
                onChange={(e) => setOTargetText(e.target.value)}
                placeholder="Brand / Category name"
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
              <input
                type="number"
                min={0}
                value={oType === 'RUPEE_OFF' || oType === 'BILL_VALUE' || oType === 'COMBO' ? oRupees : oPercent}
                onChange={(e) =>
                  oType === 'RUPEE_OFF' || oType === 'BILL_VALUE' || oType === 'COMBO'
                    ? setORupees(Number(e.target.value) || 0)
                    : setOPercent(Number(e.target.value) || 0)
                }
                placeholder={oType === 'RUPEE_OFF' ? '₹ Off' : '% Off'}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
              {oType === 'BILL_VALUE' ? (
                <input
                  type="number"
                  min={0}
                  value={oMinBill}
                  onChange={(e) => setOMinBill(Number(e.target.value) || 0)}
                  placeholder="Min Bill ₹"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
                />
              ) : (
                <input
                  type="number"
                  min={1}
                  value={oBuyQty}
                  onChange={(e) => setOBuyQty(Number(e.target.value) || 1)}
                  placeholder="Buy / Min Qty"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
                />
              )}
              {oType === 'TIME_BASED' ? (
                <div className="flex gap-1">
                  <input type="time" value={oStartTime} onChange={(e) => setOStartTime(e.target.value)} className="min-h-[44px] w-1/2 rounded-xl border border-slate-300 px-2 text-xs" />
                  <input type="time" value={oEndTime} onChange={(e) => setOEndTime(e.target.value)} className="min-h-[44px] w-1/2 rounded-xl border border-slate-300 px-2 text-xs" />
                </div>
              ) : (
                <input
                  type="number"
                  min={1}
                  value={oFreeQty}
                  onChange={(e) => setOFreeQty(Number(e.target.value) || 1)}
                  placeholder="Free Qty"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
                />
              )}
            </div>

            <button
              type="submit"
              data-testid="offer-create-btn"
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>{rText(lang, 'Save Offer', 'ऑफ़र सेव करें')}</span>
            </button>
          </form>

          <div className="space-y-2">
            {state.offers.map((o) => (
              <div key={o.id} data-testid={`retail-offer-row-${o.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm">
                <div className="space-y-0.5">
                  <p className="font-extrabold text-slate-900">{o.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {o.type} • {o.overlapRule} • {rText(lang, 'Cost:', 'खर्च:')} <strong>{o.costBearer}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    persist({
                      ...state,
                      offers: state.offers.map((x) => (x.id === o.id ? { ...x, active: !x.active } : x))
                    })
                  }
                  className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                    o.active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {o.active ? rText(lang, 'Active', 'चालू') : rText(lang, 'Paused', 'बंद')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: COUPONS & GIFT VOUCHERS */}
      {subTab === 'VOUCHERS' && (
        <div data-testid="retail-vouchers-section" className="space-y-4">
          <form onSubmit={handleCreateVoucher} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Issue Coupon or Gift Voucher (With Balance & Expiry)', 'कूपन या गिफ्ट वाउचर जारी करें')}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <input
                type="text"
                data-testid="voucher-code-input"
                value={vCode}
                onChange={(e) => setVCode(e.target.value.toUpperCase())}
                placeholder="DIWALI250"
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 font-mono text-base uppercase"
              />
              <select value={vKind} onChange={(e) => setVKind(e.target.value as RetailVoucher['kind'])} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
                <option value="GIFT_VOUCHER">{tUi(lang, 'ui_gift_voucher_25ff')}</option>
                <option value="COUPON">{tUi(lang, 'ui_discount_coupon_481e')}</option>
                <option value="STORE_CREDIT">{tUi(lang, 'ui_store_credit_abab')}</option>
              </select>
              <input type="number" min={1} value={vAmount} onChange={(e) => setVAmount(Number(e.target.value) || 0)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
              <input type="date" value={vExpiry} onChange={(e) => setVExpiry(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
            </div>
            {vError && <p className="text-xs font-bold text-rose-700">{vError}</p>}
            <button type="submit" data-testid="voucher-create-btn" className="min-h-[48px] rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white">
              {rText(lang, 'Issue Voucher', 'वाउचर बनाएँ')}
            </button>
          </form>

          {state.vouchers.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
              <div>
                <p className="font-mono font-extrabold text-slate-900">{v.code} • {v.kind}</p>
                <p className="text-[11px] text-slate-500">
                  {tUi(lang, 'ui_balance_b539')} <strong>{formatINR(v.balanceINR)}</strong> / {formatINR(v.initialValueINR)} • Expires {v.expiryDate}
                </p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">{v.status}</span>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: LOYALTY POINTS BY MOBILE WITH CONSENT */}
      {subTab === 'LOYALTY' && (
        <div data-testid="retail-loyalty-section" className="space-y-4">
          <form onSubmit={handleEnrollOrEarnLoyalty} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Loyalty Points by Mobile Number (With Consent)', 'मोबाइल नंबर से Loyalty पॉइंट्स (सहमति के साथ)')}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input type="tel" data-testid="loyalty-mobile-input" value={lMobile} onChange={(e) => setLMobile(e.target.value)} placeholder="10-digit mobile" className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
              <input type="text" value={lName} onChange={(e) => setLName(e.target.value)} placeholder={rText(lang, 'Customer name', 'ग्राहक का नाम')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
              <input type="number" min={100} value={lBillAmt} onChange={(e) => setLBillAmt(Number(e.target.value) || 0)} placeholder="Bill ₹ (1 pt / ₹100)" className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base" />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <input type="checkbox" data-testid="loyalty-consent-checkbox" checked={lConsent} onChange={(e) => setLConsent(e.target.checked)} className="h-5 w-5 rounded" />
              <span>{rText(lang, 'Customer gave consent to earn & redeem loyalty points via mobile number.', 'ग्राहक ने मोबाइल नंबर पर Loyalty पॉइंट्स के लिए सहमति दी है।')}</span>
            </label>
            {lError && <p className="text-xs font-bold text-rose-700">{lError}</p>}
            <button type="submit" data-testid="loyalty-earn-btn" className="min-h-[48px] rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white">
              {rText(lang, 'Enroll & Credit Points', 'पॉइंट्स जोड़ें')}
            </button>
          </form>

          {state.loyaltyAccounts.map((acc) => {
            const avail = getAvailableUnexpiredPoints(acc);
            return (
              <div key={acc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
                <div>
                  <p className="font-extrabold text-slate-900">{acc.customerName} ({acc.mobile})</p>
                  <p className="text-[11px] text-slate-500">
                    {tUi(lang, 'ui_unexpired_balance_8c4a')} <strong>{avail} pts</strong> • Earned: {acc.lifetimeEarned} • Burned: {acc.lifetimeBurned}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, avail)}
                    value={lBurnPts}
                    onChange={(e) => setLBurnPts(Number(e.target.value) || 1)}
                    className="min-h-[40px] w-20 rounded-xl border border-slate-300 px-2 text-sm font-bold"
                  />
                  <button
                    type="button"
                    disabled={avail <= 0}
                    onClick={() => {
                      const res = burnLoyaltyPointsFifo({ account: acc, pointsToBurn: lBurnPts });
                      if (!res.ok) { onNotify(res.error); return; }
                      persist({
                        ...state,
                        loyaltyAccounts: state.loyaltyAccounts.map((a) => (a.id === acc.id ? res.updatedAccount : a))
                      });
                      onNotify(`Redeemed ${res.pointsBurned} pts (₹${res.pointsBurned} off) for ${acc.customerName}.`);
                    }}
                    className="min-h-[40px] rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                  >
                    {rText(lang, 'Burn Pts', 'पॉइंट्स भुनाएँ')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: OFFER PERFORMANCE REPORT */}
      {subTab === 'REPORT' && (
        <div data-testid="retail-offer-performance-report" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Offer Performance & Cost-Bearer Report', 'ऑफ़र प्रदर्शन और खर्च रिपोर्ट')}
              </h3>
            </div>
            <button
              type="button"
              data-testid="offer-report-export-csv-btn"
              onClick={() => {
                const csv = buildOfferPerformanceCsv(perfRows);
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `retail-offer-performance-${getIstDateIso()}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
            >
              <Download className="h-4 w-4" /> {tUi(lang, 'ui_export_csv_c04f')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-2.5">{tUi(lang, 'ui_offer_6bb2')}</th>
                  <th className="p-2.5">{tUi(lang, 'ui_bearer_83de')}</th>
                  <th className="p-2.5 text-right">{tUi(lang, 'ui_bills_f132')}</th>
                  <th className="p-2.5 text-right">{tUi(lang, 'ui_sales_11ff')}</th>
                  <th className="p-2.5 text-right">{tUi(lang, 'ui_shop_cost_effd')}</th>
                  <th className="p-2.5 text-right">{tUi(lang, 'ui_brand_dist_cost_0f4d')}</th>
                </tr>
              </thead>
              <tbody>
                {perfRows.map((r) => (
                  <tr key={r.offerId} className="border-t border-slate-100">
                    <td className="p-2.5 font-bold">{r.offerName}</td>
                    <td className="p-2.5">{r.costBearer}</td>
                    <td className="p-2.5 text-right">{r.billsCount}</td>
                    <td className="p-2.5 text-right font-semibold">{formatINR(r.salesDrivenINR)}</td>
                    <td className="p-2.5 text-right text-amber-800">{formatINR(r.shopBorneCostINR)}</td>
                    <td className="p-2.5 text-right text-emerald-800">{formatINR(r.partnerBorneCostINR)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
