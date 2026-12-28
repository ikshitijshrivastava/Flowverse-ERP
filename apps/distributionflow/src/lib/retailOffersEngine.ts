import type {
  AppLanguage,
  AppliedOfferLineDetail,
  BeatDayOfWeek,
  OfferPerformanceSummary,
  ProductSKU,
  RetailCustomerGroup,
  RetailLoyaltyAccount,
  RetailLoyaltyPointLot,
  RetailMarginGuardWarning,
  RetailOffer,
  RetailPinCredential,
  RetailVoucher,
  UserRole
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney } from './moneyMath';
import { addDaysIst, getIstDateIso, getIstDateTimeIso, getIstTimeHHMM, getIstWeekdayCode } from './istDate';
import { generateDocumentId } from './idGenerator';
import { formatINR } from './indianFormat';
import { buildCsvReport } from './principalBiEngine';
import { verifyManagerPinOverride } from './retailPinAuth';
import { rText } from './retailFlowConfig';

export interface OfferEvalCartLine {
  sku: ProductSKU;
  qty: number;
  unitPriceInclusive: number;
}

export interface OfferEvaluationResult {
  appliedOffers: AppliedOfferLineDetail[];
  totalOfferDiscountINR: number;
  shopBorneDiscountINR: number;
  partnerBorneDiscountINR: number; // Distributor or Manufacturer borne
  voucherDiscountINR: number;
  loyaltyBurnDiscountINR: number;
  manualDiscountINR: number;
  totalSavedINR: number;
  savedSummaryLine: string;
  lineDiscountsBySkuId: Record<string, number>;
  marginWarnings: RetailMarginGuardWarning[];
  blockedReasons: string[];
}

export const ROLE_MAX_MANUAL_DISCOUNT_PCT: Partial<Record<UserRole, number>> = {
  retail_cashier: 5,
  retail_delivery_boy: 0,
  retail_manager: 15,
  sales_manager: 15,
  accountant: 10,
  retail_owner: 100,
  distributor_owner: 100,
  owner_accountant: 100
};

export function checkManualDiscountPermission(input: {
  role: UserRole;
  discountPercent: number;
  reason?: string;
  managerPin?: string;
  credentials?: RetailPinCredential[];
  nowMs?: number;
}): {
  allowed: boolean;
  requiresManagerPin: boolean;
  approvedByManagerName?: string;
  error?: string;
} {
  const pct = Math.max(0, input.discountPercent);
  const roleCap = ROLE_MAX_MANUAL_DISCOUNT_PCT[input.role] ?? 0;
  if (pct <= roleCap) {
    return { allowed: true, requiresManagerPin: false };
  }

  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return {
      allowed: false,
      requiresManagerPin: true,
      error: `Discount ${pct}% exceeds role limit (${roleCap}%). Enter a mandatory reason (>= 5 chars) and Manager PIN.`
    };
  }
  if (!input.managerPin || !input.credentials) {
    return {
      allowed: false,
      requiresManagerPin: true,
      error: `Discount ${pct}% exceeds role limit (${roleCap}%). Manager PIN is required.`
    };
  }
  const pinRes = verifyManagerPinOverride({
    pin: input.managerPin,
    credentials: input.credentials,
    nowMs: input.nowMs
  });
  if (!pinRes.ok) {
    return { allowed: false, requiresManagerPin: true, error: pinRes.error };
  }
  return {
    allowed: true,
    requiresManagerPin: true,
    approvedByManagerName: pinRes.manager.displayName
  };
}

/** Checks IST date range, day of week & HH:MM time window + customer group eligibility. */
export function isOfferEligibleAtInstant(input: {
  offer: RetailOffer;
  customerGroup: RetailCustomerGroup;
  asOfDateIso?: string;
  asOfTimeHHMM?: string;
  weekdayCode?: BeatDayOfWeek;
}): boolean {
  const { offer, customerGroup } = input;
  if (!offer.active) return false;

  const todayIso = input.asOfDateIso ?? getIstDateIso();
  const timeHHMM = input.asOfTimeHHMM ?? getIstTimeHHMM();
  const weekday = input.weekdayCode ?? getIstWeekdayCode(todayIso);

  if (offer.startDate && todayIso < offer.startDate) return false;
  if (offer.endDate && todayIso > offer.endDate) return false;

  if (offer.validDaysOfWeek && offer.validDaysOfWeek.length > 0) {
    if (!offer.validDaysOfWeek.includes(weekday)) return false;
  }

  if (offer.startTimeHHMM && timeHHMM < offer.startTimeHHMM) return false;
  if (offer.endTimeHHMM && timeHHMM > offer.endTimeHHMM) return false;

  if (offer.customerGroups && offer.customerGroups.length > 0 && !offer.customerGroups.includes('ALL')) {
    if (!offer.customerGroups.includes(customerGroup)) return false;
  }

  return true;
}

function lineMatchesOfferScope(line: OfferEvalCartLine, offer: RetailOffer): boolean {
  if (offer.scope === 'BILL') return true;
  if (offer.scope === 'ITEM') {
    return Boolean(offer.skuIds?.includes(line.sku.id));
  }
  if (offer.scope === 'BRAND') {
    const b = (line.sku.brand || '').trim().toLowerCase();
    return Boolean(offer.brands?.some((x) => x.trim().toLowerCase() === b));
  }
  if (offer.scope === 'CATEGORY') {
    const c = (line.sku.category || '').trim().toLowerCase();
    return Boolean(offer.categories?.some((x) => x.trim().toLowerCase() === c));
  }
  return false;
}

function computeSingleOfferCandidate(
  offer: RetailOffer,
  lines: OfferEvalCartLine[],
  billGrossINR: number
): AppliedOfferLineDetail | null {
  if (offer.type === 'BILL_VALUE') {
    const minBill = offer.minBillAmountINR ?? 0;
    if (billGrossINR < minBill || billGrossINR <= 0) return null;
    const disc =
      offer.discountRupees && offer.discountRupees > 0
        ? roundMoney(Math.min(billGrossINR, offer.discountRupees))
        : offer.discountPercent && offer.discountPercent > 0
          ? roundMoney((billGrossINR * offer.discountPercent) / 100)
          : 0;
    if (disc <= 0) return null;
    return {
      offerId: offer.id,
      offerName: offer.name,
      offerType: offer.type,
      costBearer: offer.costBearer,
      discountINR: disc,
      affectedSkuIds: lines.map((l) => l.sku.id)
    };
  }

  if (offer.type === 'COMBO') {
    const reqIds = offer.comboSkuIds ?? [];
    if (reqIds.length < 2) return null;
    const qtyBySku = new Map(lines.map((l) => [l.sku.id, l]));
    if (!reqIds.every((id) => (qtyBySku.get(id)?.qty ?? 0) >= 1)) return null;
    const bundleCount = Math.min(...reqIds.map((id) => Math.floor(qtyBySku.get(id)!.qty)));
    if (bundleCount <= 0) return null;
    const singleBundleOriginal = sumMoney(reqIds.map((id) => qtyBySku.get(id)!.unitPriceInclusive));
    const singleDiscount =
      typeof offer.comboFixedPriceINR === 'number' && offer.comboFixedPriceINR > 0
        ? roundMoney(Math.max(0, subMoney(singleBundleOriginal, offer.comboFixedPriceINR)))
        : roundMoney(offer.discountRupees ?? 0);
    const totalDisc = mulMoney(singleDiscount, bundleCount);
    if (totalDisc <= 0) return null;
    return {
      offerId: offer.id,
      offerName: offer.name,
      offerType: offer.type,
      costBearer: offer.costBearer,
      discountINR: totalDisc,
      affectedSkuIds: [...reqIds]
    };
  }

  const matchedLines = lines.filter((l) => lineMatchesOfferScope(l, offer));
  if (matchedLines.length === 0) return null;

  if (offer.type === 'BUY_X_GET_Y' || offer.type === 'SCHEME_FREE_GOODS') {
    const buyQty = Math.max(1, Math.floor(offer.buyQty ?? 1));
    const freePerBundle = Math.max(1, Math.floor(offer.getFreeQty ?? 1));
    const totalMatchedQty = matchedLines.reduce((s, l) => s + l.qty, 0);
    const bundles = Math.floor(totalMatchedQty / buyQty);
    if (bundles <= 0) return null;
    const freeQty = bundles * freePerBundle;
    // Value of free goods = unitPrice of target freeSku (if in cart) or cheapest matched item
    const targetLine = offer.freeSkuId
      ? lines.find((l) => l.sku.id === offer.freeSkuId) ?? matchedLines[0]
      : matchedLines[0];
    const freeValue = mulMoney(targetLine.unitPriceInclusive, freeQty);
    return {
      offerId: offer.id,
      offerName: offer.name,
      offerType: offer.type,
      costBearer: offer.costBearer,
      discountINR: freeValue,
      freeQty,
      freeSkuId: targetLine.sku.id,
      affectedSkuIds: matchedLines.map((l) => l.sku.id)
    };
  }

  if (offer.type === 'QUANTITY_SLAB') {
    const tiers = offer.slabTiers ?? [];
    let totalDisc = 0;
    for (const ln of matchedLines) {
      let bestPct = 0;
      for (const t of tiers) {
        if (ln.qty >= t.minQty && t.discountPercent > bestPct) bestPct = t.discountPercent;
      }
      if (bestPct > 0) {
        totalDisc = addMoney(totalDisc, roundMoney((mulMoney(ln.unitPriceInclusive, ln.qty) * bestPct) / 100));
      }
    }
    if (totalDisc <= 0) return null;
    return {
      offerId: offer.id,
      offerName: offer.name,
      offerType: offer.type,
      costBearer: offer.costBearer,
      discountINR: totalDisc,
      affectedSkuIds: matchedLines.map((l) => l.sku.id)
    };
  }

  // PERCENT_OFF, RUPEE_OFF, TIME_BASED, CUSTOMER_GROUP
  const matchedGross = sumMoney(matchedLines.map((l) => mulMoney(l.unitPriceInclusive, l.qty)));
  let disc = 0;
  if (offer.discountRupees && offer.discountRupees > 0) {
    const totalQty = matchedLines.reduce((s, l) => s + l.qty, 0);
    disc = roundMoney(Math.min(matchedGross, offer.scope === 'BILL' ? offer.discountRupees : mulMoney(offer.discountRupees, totalQty)));
  } else if (offer.discountPercent && offer.discountPercent > 0) {
    disc = roundMoney((matchedGross * offer.discountPercent) / 100);
  }
  if (disc <= 0) return null;

  return {
    offerId: offer.id,
    offerName: offer.name,
    offerType: offer.type,
    costBearer: offer.costBearer,
    discountINR: disc,
    affectedSkuIds: matchedLines.map((l) => l.sku.id)
  };
}

/**
 * Evaluates ALL eligible offers automatically with strict overlap rules:
 * - `EXCLUSIVE`: highest-priority / highest-saving exclusive offer wins alone (no stacking).
 * - `BEST_OF_GROUP`: for overlapping line/bill offers in this group, automatically picks the single best saving for the customer.
 * - `STACKABLE`: combines cleanly alongside non-exclusive offers (capped at bill gross).
 * Also validates optional coupon/gift voucher, loyalty burn (with consent!), manual discount, and runs Margin Guard!
 */
export function evaluateRetailOffersAndMargin(input: {
  lines: OfferEvalCartLine[];
  offers: RetailOffer[];
  customerGroup?: RetailCustomerGroup;
  couponOrVoucher?: RetailVoucher | null;
  loyaltyAccount?: RetailLoyaltyAccount | null;
  loyaltyPointsToBurn?: number;
  manualDiscountINR?: number;
  minMarginWarnPct?: number;
  asOfDateIso?: string;
  asOfTimeHHMM?: string;
  weekdayCode?: BeatDayOfWeek;
  lang?: AppLanguage;
}): OfferEvaluationResult {
  const lang = input.lang ?? 'en';
  const todayIso = input.asOfDateIso ?? getIstDateIso();
  const billGross = sumMoney(input.lines.map((l) => mulMoney(l.unitPriceInclusive, l.qty)));
  const blockedReasons: string[] = [];

  if (input.lines.length === 0 || billGross <= 0) {
    return {
      appliedOffers: [],
      totalOfferDiscountINR: 0,
      shopBorneDiscountINR: 0,
      partnerBorneDiscountINR: 0,
      voucherDiscountINR: 0,
      loyaltyBurnDiscountINR: 0,
      manualDiscountINR: 0,
      totalSavedINR: 0,
      savedSummaryLine: '',
      lineDiscountsBySkuId: {},
      marginWarnings: [],
      blockedReasons: []
    };
  }

  // 1. Collect all eligible candidate offers
  const candidates: Array<{ offer: RetailOffer; detail: AppliedOfferLineDetail }> = [];
  for (const offer of input.offers) {
    const ok = isOfferEligibleAtInstant({
      offer,
      customerGroup: input.customerGroup ?? 'WALKIN',
      asOfDateIso: todayIso,
      asOfTimeHHMM: input.asOfTimeHHMM,
      weekdayCode: input.weekdayCode
    });
    if (!ok) continue;
    const detail = computeSingleOfferCandidate(offer, input.lines, billGross);
    if (detail) candidates.push({ offer, detail });
  }

  // Sort by priority desc, then highest rupee discount desc
  candidates.sort((a, b) => (b.offer.priority - a.offer.priority) || (b.detail.discountINR - a.detail.discountINR));

  // 2. Resolve overlaps deterministically!
  const exclusiveCands = candidates.filter((c) => c.offer.overlapRule === 'EXCLUSIVE');
  const nonExclusiveCands = candidates.filter((c) => c.offer.overlapRule !== 'EXCLUSIVE');

  // Build non-exclusive basket: BEST_OF_GROUP picks 1 winner per SKU + 1 bill winner; STACKABLE adds all!
  const nonExclusiveChosen: AppliedOfferLineDetail[] = [];
  const bestGroupWinnerByKey = new Map<string, AppliedOfferLineDetail>();

  for (const c of nonExclusiveCands) {
    if (c.offer.overlapRule === 'STACKABLE') {
      nonExclusiveChosen.push(c.detail);
    } else {
      // BEST_OF_GROUP key = scope + affected target
      const groupKey = c.offer.scope === 'BILL' ? 'BILL' : `TARGET:${c.detail.affectedSkuIds.sort().join(',')}`;
      const existing = bestGroupWinnerByKey.get(groupKey);
      if (!existing || c.detail.discountINR > existing.discountINR) {
        bestGroupWinnerByKey.set(groupKey, c.detail);
      }
    }
  }
  const nonExclCombined = [...bestGroupWinnerByKey.values(), ...nonExclusiveChosen];
  const nonExclTotal = sumMoney(nonExclCombined.map((d) => d.discountINR));

  // Compare top EXCLUSIVE offer vs non-exclusive combined (highest priority exclusive wins if higher priority or greater saving!)
  let appliedOffers: AppliedOfferLineDetail[] = nonExclCombined;
  if (exclusiveCands.length > 0) {
    const topExcl = exclusiveCands[0];
    const highestNonExclPrio = nonExclusiveCands.length > 0 ? Math.max(...nonExclusiveCands.map((x) => x.offer.priority)) : -1;
    if (topExcl.offer.priority > highestNonExclPrio || topExcl.detail.discountINR >= nonExclTotal) {
      appliedOffers = [topExcl.detail];
    }
  }

  const rawOfferDisc = sumMoney(appliedOffers.map((a) => a.discountINR));
  const totalOfferDiscountINR = roundMoney(Math.min(billGross, rawOfferDisc));
  const shopBorneDiscountINR = roundMoney(
    Math.min(
      totalOfferDiscountINR,
      sumMoney(appliedOffers.filter((a) => a.costBearer === 'SHOP').map((a) => a.discountINR))
    )
  );
  const partnerBorneDiscountINR = roundMoney(
    Math.min(
      subMoney(totalOfferDiscountINR, shopBorneDiscountINR),
      sumMoney(appliedOffers.filter((a) => a.costBearer !== 'SHOP').map((a) => a.discountINR))
    )
  );

  // 3. Coupon / Gift Voucher validation & balance deduction
  let voucherDiscountINR = 0;
  const remainingAfterOffers = roundMoney(Math.max(0, subMoney(billGross, totalOfferDiscountINR)));
  if (input.couponOrVoucher) {
    const v = input.couponOrVoucher;
    if (v.status !== 'ACTIVE' || v.balanceINR <= 0) {
      blockedReasons.push(`Voucher ${v.code} has no remaining balance.`);
    } else if (v.expiryDate < todayIso) {
      blockedReasons.push(`Voucher ${v.code} expired on ${v.expiryDate}.`);
    } else if (v.minBillAmountINR && billGross < v.minBillAmountINR) {
      blockedReasons.push(`Voucher ${v.code} requires minimum bill ${formatINR(v.minBillAmountINR)}.`);
    } else {
      voucherDiscountINR = roundMoney(Math.min(remainingAfterOffers, v.balanceINR));
    }
  }

  // 4. Loyalty Points Burn (strictly requires consent + non-expired points!)
  let loyaltyBurnDiscountINR = 0;
  const remainingAfterVoucher = roundMoney(Math.max(0, subMoney(remainingAfterOffers, voucherDiscountINR)));
  if (input.loyaltyAccount && (input.loyaltyPointsToBurn ?? 0) > 0) {
    const usablePoints = getAvailableUnexpiredPoints(input.loyaltyAccount, todayIso);
    if (!input.loyaltyAccount.consentGiven) {
      blockedReasons.push('Loyalty consent is required before redeeming points.');
    } else if (usablePoints <= 0) {
      blockedReasons.push('No unexpired loyalty points available.');
    } else {
      const requested = Math.floor(input.loyaltyPointsToBurn ?? 0);
      const burnable = Math.min(requested, usablePoints, Math.floor(remainingAfterVoucher));
      loyaltyBurnDiscountINR = roundMoney(Math.max(0, burnable));
    }
  }

  // 5. Manual discount (capped cleanly)
  const remainingAfterLoyalty = roundMoney(Math.max(0, subMoney(remainingAfterVoucher, loyaltyBurnDiscountINR)));
  const manualDiscountINR = roundMoney(Math.min(remainingAfterLoyalty, Math.max(0, input.manualDiscountINR ?? 0)));

  const totalSavedINR = roundMoney(
    sumMoney([totalOfferDiscountINR, voucherDiscountINR, loyaltyBurnDiscountINR, manualDiscountINR])
  );

  // 6. Allocate line-level discounts + Margin Guard Warning!
  const lineDiscountsBySkuId: Record<string, number> = {};
  const partnerSubsidyBySkuId: Record<string, number> = {};
  for (const l of input.lines) {
    lineDiscountsBySkuId[l.sku.id] = 0;
    partnerSubsidyBySkuId[l.sku.id] = 0;
  }

  for (const ao of appliedOffers) {
    const targets = input.lines.filter((l) => ao.affectedSkuIds.includes(l.sku.id));
    const targetGross = sumMoney(targets.map((l) => mulMoney(l.unitPriceInclusive, l.qty)));
    if (targetGross <= 0) continue;
    for (const t of targets) {
      const share = roundMoney((mulMoney(t.unitPriceInclusive, t.qty) / targetGross) * ao.discountINR);
      lineDiscountsBySkuId[t.sku.id] = addMoney(lineDiscountsBySkuId[t.sku.id], share);
      if (ao.costBearer !== 'SHOP') {
        partnerSubsidyBySkuId[t.sku.id] = addMoney(partnerSubsidyBySkuId[t.sku.id], share);
      }
    }
  }
  const extraBillDiscounts = sumMoney([voucherDiscountINR, loyaltyBurnDiscountINR, manualDiscountINR]);
  if (extraBillDiscounts > 0 && billGross > 0) {
    for (const l of input.lines) {
      const share = roundMoney((mulMoney(l.unitPriceInclusive, l.qty) / billGross) * extraBillDiscounts);
      lineDiscountsBySkuId[l.sku.id] = addMoney(lineDiscountsBySkuId[l.sku.id], share);
    }
  }

  const minWarnPct = input.minMarginWarnPct ?? 5;
  const marginWarnings: RetailMarginGuardWarning[] = [];
  for (const l of input.lines) {
    const gross = mulMoney(l.unitPriceInclusive, l.qty);
    const netTotal = Math.max(0, subMoney(gross, lineDiscountsBySkuId[l.sku.id] ?? 0));
    const netUnit = l.qty > 0 ? roundMoney(netTotal / l.qty) : 0;
    const subsidyUnit = l.qty > 0 ? roundMoney((partnerSubsidyBySkuId[l.sku.id] ?? 0) / l.qty) : 0;
    const effectiveUnitAfterSubsidy = roundMoney(addMoney(netUnit, subsidyUnit));
    const cost = l.sku.purchasePrice;
    if (cost > 0) {
      const marginPct = effectiveUnitAfterSubsidy > 0
        ? roundMoney(((effectiveUnitAfterSubsidy - cost) / effectiveUnitAfterSubsidy) * 100)
        : -100;
      const belowCost = effectiveUnitAfterSubsidy < cost;
      if (belowCost || marginPct < minWarnPct) {
        marginWarnings.push({
          skuId: l.sku.id,
          skuName: l.sku.name,
          purchasePrice: cost,
          netUnitPrice: netUnit,
          effectiveUnitAfterSubsidy,
          marginPercent: marginPct,
          belowCost,
          message: belowCost
            ? rText(
                lang,
                `Margin Guard: "${l.sku.name}" net ₹${effectiveUnitAfterSubsidy.toFixed(2)} is below purchase cost ₹${cost.toFixed(2)}!`,
                `मार्जिन चेतावनी: "${l.sku.name}" का नेट रेट ₹${effectiveUnitAfterSubsidy.toFixed(2)} खरीद लागत ₹${cost.toFixed(2)} से कम है!`
              )
            : rText(
                lang,
                `Low Margin (${marginPct}%): "${l.sku.name}" is below ${minWarnPct}% target margin.`,
                `कम मार्जिन (${marginPct}%): "${l.sku.name}" पर ${minWarnPct}% से कम मार्जिन बच रहा है।`
              )
        });
      }
    }
  }

  const savedSummaryLine =
    totalSavedINR > 0
      ? rText(
          lang,
          `You saved ${formatINR(totalSavedINR)} on this bill!`,
          `इस bill पर आपकी बचत ${formatINR(totalSavedINR)} हुई!`
        )
      : '';

  return {
    appliedOffers,
    totalOfferDiscountINR,
    shopBorneDiscountINR,
    partnerBorneDiscountINR,
    voucherDiscountINR,
    loyaltyBurnDiscountINR,
    manualDiscountINR,
    totalSavedINR,
    savedSummaryLine,
    lineDiscountsBySkuId,
    marginWarnings,
    blockedReasons
  };
}

// ===== COUPONS & GIFT VOUCHERS =====

export function createRetailVoucher(input: {
  code: string;
  kind: RetailVoucher['kind'];
  valueINR: number;
  expiryDate: string;
  minBillAmountINR?: number;
  customerMobile?: string;
  issuedBy: string;
}): { ok: true; voucher: RetailVoucher } | { ok: false; error: string } {
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 4) return { ok: false, error: 'Voucher code must be at least 4 characters.' };
  if (input.valueINR <= 0) return { ok: false, error: 'Voucher value must be greater than ₹0.' };
  const val = roundMoney(input.valueINR);
  return {
    ok: true,
    voucher: {
      id: generateDocumentId('rvch'),
      code: cleanCode,
      kind: input.kind,
      initialValueINR: val,
      balanceINR: val,
      minBillAmountINR: input.minBillAmountINR,
      expiryDate: input.expiryDate.slice(0, 10),
      customerMobile: input.customerMobile?.trim() || undefined,
      status: 'ACTIVE',
      issuedAt: getIstDateTimeIso(),
      issuedBy: input.issuedBy,
      redemptions: []
    }
  };
}

export function redeemRetailVoucher(input: {
  voucher: RetailVoucher;
  amountToUseINR: number;
  billId: string;
  billNumber: string;
  asOfDateIso?: string;
}): { ok: true; updatedVoucher: RetailVoucher; redeemedAmountINR: number } | { ok: false; error: string } {
  const today = input.asOfDateIso ?? getIstDateIso();
  if (input.voucher.status !== 'ACTIVE' || input.voucher.balanceINR <= 0) {
    return { ok: false, error: `Voucher ${input.voucher.code} is not active or has ₹0 balance.` };
  }
  if (input.voucher.expiryDate < today) {
    return { ok: false, error: `Voucher ${input.voucher.code} expired on ${input.voucher.expiryDate}.` };
  }
  const used = roundMoney(Math.min(input.voucher.balanceINR, Math.max(0, input.amountToUseINR)));
  if (used <= 0) return { ok: false, error: 'Redeem amount must be greater than ₹0.' };
  const nextBal = roundMoney(subMoney(input.voucher.balanceINR, used));
  return {
    ok: true,
    redeemedAmountINR: used,
    updatedVoucher: {
      ...input.voucher,
      balanceINR: nextBal,
      status: nextBal <= 0 ? 'REDEEMED' : 'ACTIVE',
      redemptions: [
        ...input.voucher.redemptions,
        { billId: input.billId, billNumber: input.billNumber, amountUsedINR: used, date: today }
      ]
    }
  };
}

// ===== LOYALTY POINTS (BY MOBILE NUMBER, EXPLICIT CONSENT, EARN / BURN / FIFO EXPIRY) =====

export function normalizeMobile10(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function getAvailableUnexpiredPoints(
  account: RetailLoyaltyAccount,
  asOfDateIso: string = getIstDateIso()
): number {
  return account.lots
    .filter((lot) => lot.pointsRemaining > 0 && lot.expiryDate >= asOfDateIso)
    .reduce((sum, lot) => sum + lot.pointsRemaining, 0);
}

export function earnLoyaltyPoints(input: {
  account: RetailLoyaltyAccount;
  billNetAmountINR: number;
  billId: string;
  rupeesPerPoint?: number;
  expiryDays?: number;
  asOfDateIso?: string;
}): { ok: true; updatedAccount: RetailLoyaltyAccount; pointsEarned: number } | { ok: false; error: string } {
  if (!input.account.consentGiven) {
    return { ok: false, error: 'Customer consent is required before earning loyalty points.' };
  }
  const today = input.asOfDateIso ?? getIstDateIso();
  const rate = Math.max(1, input.rupeesPerPoint ?? 100);
  const pointsEarned = Math.floor(Math.max(0, input.billNetAmountINR) / rate);
  if (pointsEarned <= 0) {
    return { ok: true, updatedAccount: input.account, pointsEarned: 0 };
  }
  const newLot: RetailLoyaltyPointLot = {
    id: generateDocumentId('lpt'),
    earnedDate: today,
    expiryDate: addDaysIst(today, Math.max(1, input.expiryDays ?? 180)),
    pointsEarned,
    pointsRemaining: pointsEarned,
    billId: input.billId
  };
  const nextLots = [...input.account.lots, newLot];
  return {
    ok: true,
    pointsEarned,
    updatedAccount: {
      ...input.account,
      lots: nextLots,
      lifetimeEarned: input.account.lifetimeEarned + pointsEarned,
      pointsBalance: getAvailableUnexpiredPoints({ ...input.account, lots: nextLots }, today),
      updatedAt: getIstDateTimeIso()
    }
  };
}

export function burnLoyaltyPointsFifo(input: {
  account: RetailLoyaltyAccount;
  pointsToBurn: number;
  asOfDateIso?: string;
}): { ok: true; updatedAccount: RetailLoyaltyAccount; pointsBurned: number } | { ok: false; error: string } {
  if (!input.account.consentGiven) {
    return { ok: false, error: 'Customer consent is required to burn loyalty points.' };
  }
  const today = input.asOfDateIso ?? getIstDateIso();
  const available = getAvailableUnexpiredPoints(input.account, today);
  const requested = Math.floor(Math.max(0, input.pointsToBurn));
  if (requested <= 0 || requested > available) {
    return { ok: false, error: `Requested ${requested} pts exceeds available unexpired balance (${available} pts).` };
  }

  let remaining = requested;
  // FIFO burn: earliest-expiring valid lots burn first!
  const sorted = [...input.account.lots].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const nextLots = sorted.map((lot) => {
    if (remaining <= 0 || lot.pointsRemaining <= 0 || lot.expiryDate < today) return lot;
    const take = Math.min(lot.pointsRemaining, remaining);
    remaining -= take;
    return { ...lot, pointsRemaining: lot.pointsRemaining - take };
  });

  return {
    ok: true,
    pointsBurned: requested,
    updatedAccount: {
      ...input.account,
      lots: nextLots,
      lifetimeBurned: input.account.lifetimeBurned + requested,
      pointsBalance: getAvailableUnexpiredPoints({ ...input.account, lots: nextLots }, today),
      updatedAt: getIstDateTimeIso()
    }
  };
}

// ===== OFFER PERFORMANCE REPORT =====

export interface OfferUsageRecord {
  billId: string;
  billGrandTotalINR: number;
  appliedOffers: AppliedOfferLineDetail[];
}

export function computeOfferPerformanceReport(
  offers: RetailOffer[],
  usageRecords: OfferUsageRecord[]
): OfferPerformanceSummary[] {
  const map = new Map<string, OfferPerformanceSummary>();
  for (const o of offers) {
    map.set(o.id, {
      offerId: o.id,
      offerName: o.name,
      offerType: o.type,
      costBearer: o.costBearer,
      billsCount: 0,
      salesDrivenINR: 0,
      totalDiscountINR: 0,
      shopBorneCostINR: 0,
      partnerBorneCostINR: 0,
      roiRatio: 0
    });
  }

  for (const rec of usageRecords) {
    for (const ao of rec.appliedOffers) {
      const cur = map.get(ao.offerId) ?? {
        offerId: ao.offerId,
        offerName: ao.offerName,
        offerType: ao.offerType,
        costBearer: ao.costBearer,
        billsCount: 0,
        salesDrivenINR: 0,
        totalDiscountINR: 0,
        shopBorneCostINR: 0,
        partnerBorneCostINR: 0,
        roiRatio: 0
      };
      cur.billsCount += 1;
      cur.salesDrivenINR = addMoney(cur.salesDrivenINR, rec.billGrandTotalINR);
      cur.totalDiscountINR = addMoney(cur.totalDiscountINR, ao.discountINR);
      if (ao.costBearer === 'SHOP') {
        cur.shopBorneCostINR = addMoney(cur.shopBorneCostINR, ao.discountINR);
      } else {
        cur.partnerBorneCostINR = addMoney(cur.partnerBorneCostINR, ao.discountINR);
      }
      cur.roiRatio = cur.totalDiscountINR > 0 ? roundMoney(cur.salesDrivenINR / cur.totalDiscountINR) : 0;
      map.set(ao.offerId, cur);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.salesDrivenINR - a.salesDrivenINR);
}

export function buildOfferPerformanceCsv(rows: OfferPerformanceSummary[]): string {
  return buildCsvReport(
    ['Offer Name', 'Type', 'Cost Bearer', 'Bills', 'Sales Driven (INR)', 'Total Discount (INR)', 'Shop Cost (INR)', 'Partner Cost (INR)', 'Sales / Discount Ratio'],
    rows.map((r) => [
      r.offerName,
      r.offerType,
      r.costBearer,
      r.billsCount,
      r.salesDrivenINR.toFixed(2),
      r.totalDiscountINR.toFixed(2),
      r.shopBorneCostINR.toFixed(2),
      r.partnerBorneCostINR.toFixed(2),
      r.roiRatio.toFixed(2)
    ])
  );
}
