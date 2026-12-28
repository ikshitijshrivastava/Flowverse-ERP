import type {
  ProductSKU,
  RetailOrder,
  RetailOrderAttachment,
  RetailOrderLineItem,
  RetailOrderSource,
  RetailOrderStatus,
  RetailParserCorrection,
  RetailPublicCatalogueItem,
  RetailPublicCataloguePayload
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { getRetailPublicOrigin } from './siteConfig';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { normalizeMobile10 } from './retailOffersEngine';
import { skuSupportsChannel } from './entitlementsEngine';

const CORRECTIONS_STORAGE_PREFIX = 'distflow_retail_order_aliases_v54_';

// Built-in English <-> Hindi (Devanagari) <-> Romanized Hinglish customer alias groups
// Used strictly for matching incoming customer WhatsApp text (e.g. "2 kg cheeni, 1 packet atta")
const ORDER_ALIAS_GROUPS: ReadonlyArray<readonly string[]> = [
  ['sugar', 'cheeni', 'chini', 'shakkar', 'चीनी', 'शक्कर'],
  ['atta', 'aata', 'wheat flour', 'flour', 'gehu', 'आटा', 'गेहूँ'],
  ['rice', 'chawal', 'basmati', 'चावल', 'बासमती'],
  ['oil', 'tel', 'sunflower', 'mustard', 'sarso', 'refined', 'तेल', 'सरसों'],
  ['soap', 'sabun', 'saabun', 'detergent', 'surf', 'साबुन', 'सर्फ़'],
  ['tea', 'chai', 'chay', 'patti', 'चाय', 'पत्ती'],
  ['milk', 'doodh', 'dudh', 'दूध'],
  ['curd', 'dahi', 'दही'],
  ['salt', 'namak', 'नमक'],
  ['dal', 'daal', 'lentil', 'toor', 'arhar', 'moong', 'masoor', 'दाल', 'तूर', 'मूँग'],
  ['ghee', 'घी'],
  ['biscuit', 'biscuits', 'biskut', 'बिस्कुट'],
  ['toothpaste', 'paste', 'manjan', 'colgate', 'मंजन', 'पेस्ट'],
  ['shampoo', 'शैम्पू'],
  ['maida', 'मैदा'],
  ['besan', 'बेसन'],
  ['sooji', 'suji', 'rava', 'सूजी', 'रवा'],
  ['poha', 'पोहा'],
  ['noodles', 'maggi', 'मैगी'],
  ['bulb', 'led', 'बल्ब'],
  ['wire', 'taar', 'cable', 'तार', 'केबल']
];

const WORD_NUMBERS: Record<string, number> = {
  ek: 1, one: 1, 'एक': 1,
  do: 2, two: 2, 'दो': 2,
  teen: 3, three: 3, 'तीन': 3,
  char: 4, four: 4, 'चार': 4,
  paanch: 5, panch: 5, five: 5, 'पाँच': 5,
  chhe: 6, six: 6, 'छह': 6,
  half: 0.5, aadha: 0.5, adha: 0.5, 'आधा': 0.5,
  pao: 0.25, pav: 0.25, 'पाव': 0.25
};

export interface ParsedWhatsAppLineResult {
  rawLine: string;
  matched: boolean;
  qty: number;
  unit: string;
  normalizedPhrase: string;
  matchedSku?: ProductSKU;
  matchedBy?: 'REMEMBERED_CORRECTION' | 'EXACT_CODE' | 'NAME_OR_ALIAS';
}

export interface WhatsAppParseOutput {
  matchedLines: RetailOrderLineItem[];
  unmatchedLines: string[];
  details: ParsedWhatsAppLineResult[];
}

export function normalizeOrderPhrase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[-•*\d.)\s]+/, '')
    .replace(/\b(please|pls|plz|bhej|dena|send|chahiye|de do|dedo|order|for)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitRawWhatsAppMessage(rawText: string): string[] {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\s+(?:aur|and|और)\s+/gi, '\n');

  const segments: string[] = [];
  for (const line of cleaned.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Skip obvious metadata lines like "Order for ...", "Name: ...", "Address: ...", "Est Total: ..."
    if (/^(?:order\s+for|name:|address:|est\s+total:|phone:|mobile:)/i.test(trimmed)) continue;
    for (const part of trimmed.split(/[,;]+/)) {
      const p = part.trim();
      if (p.length >= 2) segments.push(p);
    }
  }
  return segments;
}

function parseQuantityUnitAndPhrase(segment: string): { qty: number; unit: string; phrase: string } {
  let s = segment.trim().replace(/^[-•*]\s*/, '');

  // Pattern 1: leading numeric qty + optional unit (e.g. "2 kg cheeni", "500 gm sugar", "1 packet atta", "2x soap")
  const mNum = s.match(
    /^(\d+(?:\.\d+)?)\s*(?:x\s*)?(kg|kilo|kilos|gm|gms|gram|grams|g|ltr|litre|litres|liter|l|ml|pkt|pkts|packet|packets|pack|packs|pcs|pc|piece|pieces|box|boxes|bottle|bottles|btl|dozen|dz|bag|bags|किलो|ग्राम|लीटर|पैकेट)?\b\.?\s*(.+)$/i
  );
  if (mNum) {
    let qty = Number.parseFloat(mNum[1]);
    let rawUnit = (mNum[2] || '').toLowerCase();
    const rest = mNum[3].trim();
    if (rawUnit === 'gm' || rawUnit === 'gms' || rawUnit === 'gram' || rawUnit === 'grams' || rawUnit === 'g' || rawUnit === 'ग्राम') {
      qty = Math.round((qty / 1000) * 1000) / 1000;
      rawUnit = 'KG';
    } else if (rawUnit === 'ml') {
      qty = Math.round((qty / 1000) * 1000) / 1000;
      rawUnit = 'LTR';
    } else if (rawUnit === 'kilo' || rawUnit === 'kilos' || rawUnit === 'kg' || rawUnit === 'किलो') {
      rawUnit = 'KG';
    } else if (rawUnit === 'litre' || rawUnit === 'litres' || rawUnit === 'liter' || rawUnit === 'l' || rawUnit === 'ltr' || rawUnit === 'लीटर') {
      rawUnit = 'LTR';
    } else if (rawUnit === 'dozen' || rawUnit === 'dz') {
      qty = qty * 12;
      rawUnit = 'PCS';
    } else if (rawUnit === 'pkt' || rawUnit === 'pkts' || rawUnit === 'packet' || rawUnit === 'packets' || rawUnit === 'pack' || rawUnit === 'packs' || rawUnit === 'पैकेट') {
      rawUnit = 'PKT';
    } else {
      rawUnit = rawUnit ? rawUnit.toUpperCase() : 'PCS';
    }
    return { qty: qty > 0 ? qty : 1, unit: rawUnit, phrase: normalizeOrderPhrase(rest) };
  }

  // Pattern 2: trailing quantity (e.g. "cheeni 2 kg", "atta 1 packet")
  const mTrail = s.match(
    /^(.+?)\s+(\d+(?:\.\d+)?)\s*(kg|kilo|gm|g|ltr|l|ml|pkt|packet|pack|pcs|pc|किलो|ग्राम|पैकेट)?$/i
  );
  if (mTrail) {
    let qty = Number.parseFloat(mTrail[2]);
    let rawUnit = (mTrail[3] || '').toLowerCase();
    if (rawUnit === 'gm' || rawUnit === 'g' || rawUnit === 'ग्राम') {
      qty = Math.round((qty / 1000) * 1000) / 1000;
      rawUnit = 'KG';
    } else if (rawUnit === 'kilo' || rawUnit === 'kg' || rawUnit === 'किलो') {
      rawUnit = 'KG';
    } else if (rawUnit === 'pkt' || rawUnit === 'packet' || rawUnit === 'pack' || rawUnit === 'पैकेट') {
      rawUnit = 'PKT';
    } else {
      rawUnit = rawUnit ? rawUnit.toUpperCase() : 'PCS';
    }
    return { qty: qty > 0 ? qty : 1, unit: rawUnit, phrase: normalizeOrderPhrase(mTrail[1]) };
  }

  // Pattern 3: Hindi/Hinglish word numbers ("aadha kilo cheeni", "pao dal", "do packet biscuit")
  const tokens = s.split(/\s+/);
  const firstLow = tokens[0]?.toLowerCase() ?? '';
  if (firstLow in WORD_NUMBERS && tokens.length >= 2) {
    const qty = WORD_NUMBERS[firstLow];
    const secondLow = tokens[1]?.toLowerCase() ?? '';
    const isUnitTok = /^(kg|kilo|किलो|pkt|packet|पैकेट|ltr|लीटर)$/i.test(secondLow);
    const unit = /^(kg|kilo|किलो)$/i.test(secondLow) || firstLow === 'aadha' || firstLow === 'adha' || firstLow === 'pao' || firstLow === 'पाव' || firstLow === 'आधा'
      ? 'KG'
      : /^(pkt|packet|पैकेट)$/i.test(secondLow)
        ? 'PKT'
        : 'PCS';
    const phrase = normalizeOrderPhrase(tokens.slice(isUnitTok ? 2 : 1).join(' '));
    return { qty, unit, phrase };
  }

  return { qty: 1, unit: 'PCS', phrase: normalizeOrderPhrase(s) };
}

function expandPhraseTokensWithAliases(phrase: string): Set<string> {
  const out = new Set<string>();
  const clean = phrase.trim().toLowerCase();
  if (!clean) return out;
  out.add(clean);
  const words = clean.split(/\s+/).filter((w) => w.length >= 2);
  for (const w of words) out.add(w);

  for (const grp of ORDER_ALIAS_GROUPS) {
    const hit = grp.some((syn) => {
      const s = syn.toLowerCase();
      return clean === s || words.includes(s) || (s.length >= 4 && clean.includes(s));
    });
    if (hit) {
      for (const syn of grp) out.add(syn.toLowerCase());
    }
  }
  return out;
}

/**
 * Converts a pasted or Android-shared WhatsApp order message into cart items
 * using remembered corrections, exact SKU/barcode codes, item names, and Hindi/Hinglish aliases.
 */
export function parseWhatsAppOrderMessage(input: {
  rawMessage: string;
  products: ProductSKU[];
  rememberedCorrections?: RetailParserCorrection[];
}): WhatsAppParseOutput {
  const active = input.products.filter((p) => p.active);
  const retailTagged = active.filter((p) => skuSupportsChannel(p, 'retail'));
  const pool = retailTagged.length > 0 ? retailTagged : active;
  const skuById = new Map(pool.map((p) => [p.id, p]));
  const correctionsMap = new Map<string, RetailParserCorrection>(
    (input.rememberedCorrections ?? []).map((c) => [c.phrase.trim().toLowerCase(), c])
  );

  const segments = splitRawWhatsAppMessage(input.rawMessage);
  const details: ParsedWhatsAppLineResult[] = [];
  const matchedBySku = new Map<string, RetailOrderLineItem>();
  const unmatchedLines: string[] = [];

  for (const rawSeg of segments) {
    const { qty, unit, phrase } = parseQuantityUnitAndPhrase(rawSeg);
    if (!phrase) {
      unmatchedLines.push(rawSeg);
      details.push({ rawLine: rawSeg, matched: false, qty, unit, normalizedPhrase: '' });
      continue;
    }

    let matchedSku: ProductSKU | undefined;
    let matchedBy: ParsedWhatsAppLineResult['matchedBy'];

    // 1. Highest priority: Remembered Corrections (exact phrase or contained phrase)
    const exactCorr = correctionsMap.get(phrase);
    if (exactCorr && skuById.has(exactCorr.skuId)) {
      matchedSku = skuById.get(exactCorr.skuId);
      matchedBy = 'REMEMBERED_CORRECTION';
    } else {
      for (const [corrPhrase, corr] of correctionsMap.entries()) {
        if (corrPhrase.length >= 3 && phrase.includes(corrPhrase) && skuById.has(corr.skuId)) {
          matchedSku = skuById.get(corr.skuId);
          matchedBy = 'REMEMBERED_CORRECTION';
          break;
        }
      }
    }

    // 2. Exact Barcode / SKU Code match
    if (!matchedSku) {
      matchedSku = pool.find(
        (p) => p.barcode.trim().toLowerCase() === phrase || p.skuCode.trim().toLowerCase() === phrase
      );
      if (matchedSku) matchedBy = 'EXACT_CODE';
    }

    // 3. Name, localNicknames & Hindi/Hinglish alias scoring
    if (!matchedSku) {
      const expanded = expandPhraseTokensWithAliases(phrase);
      let bestScore = 0;
      let bestSku: ProductSKU | undefined;

      for (const sku of pool) {
        const hay = [
          sku.name,
          sku.brand,
          sku.category,
          sku.skuCode,
          ...(sku.localNicknames ?? [])
        ]
          .join(' ')
          .toLowerCase();

        let score = 0;
        if (sku.name.toLowerCase() === phrase) score += 100;
        if (sku.name.toLowerCase().includes(phrase) && phrase.length >= 3) score += 40;
        for (const nick of sku.localNicknames ?? []) {
          if (nick.toLowerCase() === phrase) score += 80;
          else if (phrase.includes(nick.toLowerCase()) && nick.length >= 2) score += 35;
        }
        for (const term of expanded) {
          if (term.length < 2) continue;
          if (hay.includes(term)) {
            score += term.length >= 4 ? 15 : 8;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestSku = sku;
        }
      }

      if (bestSku && bestScore >= 12) {
        matchedSku = bestSku;
        matchedBy = 'NAME_OR_ALIAS';
      }
    }

    if (matchedSku) {
      const unitPrice = matchedSku.sellingPrice > 0 ? Math.min(matchedSku.mrp, matchedSku.sellingPrice) : matchedSku.mrp;
      const existing = matchedBySku.get(matchedSku.id);
      if (existing) {
        const nextQty = Math.round((existing.qty + qty) * 1000) / 1000;
        matchedBySku.set(matchedSku.id, {
          ...existing,
          qty: nextQty,
          lineTotalINR: mulMoney(existing.unitPriceINR, nextQty)
        });
      } else {
        matchedBySku.set(matchedSku.id, {
          skuId: matchedSku.id,
          skuName: matchedSku.name,
          qty,
          unit: matchedSku.isLooseItem ? (matchedSku.looseUnit ?? 'KG') : unit || matchedSku.uom,
          unitPriceINR: roundMoney(unitPrice),
          lineTotalINR: mulMoney(unitPrice, qty),
          status: 'OK',
          rawParsedLine: rawSeg
        });
      }
      details.push({ rawLine: rawSeg, matched: true, qty, unit, normalizedPhrase: phrase, matchedSku, matchedBy });
    } else {
      unmatchedLines.push(rawSeg);
      details.push({ rawLine: rawSeg, matched: false, qty, unit, normalizedPhrase: phrase });
    }
  }

  return {
    matchedLines: Array.from(matchedBySku.values()),
    unmatchedLines,
    details
  };
}

export function rememberParserCorrection(
  existing: RetailParserCorrection[],
  rawPhrase: string,
  sku: ProductSKU
): RetailParserCorrection[] {
  const cleanPhrase = normalizeOrderPhrase(rawPhrase);
  if (!cleanPhrase) return existing;
  const filtered = existing.filter((c) => c.phrase !== cleanPhrase);
  return [
    {
      phrase: cleanPhrase,
      skuId: sku.id,
      skuName: sku.name,
      savedAt: getIstDateTimeIso()
    },
    ...filtered
  ].slice(0, 200);
}

export function loadParserCorrections(tenantId: string): RetailParserCorrection[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${CORRECTIONS_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as RetailParserCorrection[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveParserCorrections(tenantId: string, corrections: RetailParserCorrection[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${CORRECTIONS_STORAGE_PREFIX}${tenantId}`, JSON.stringify(corrections));
    }
  } catch {
    // ignore
  }
}

/** Reads text shared from Android WhatsApp via PWA Web Share Target (`/?sharedText=...`). */
export function extractAndroidSharedTextFromUrl(searchStr?: string): string {
  const rawSearch = searchStr ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (!rawSearch) return '';
  const params = new URLSearchParams(rawSearch);
  const parts = [params.get('sharedText'), params.get('text'), params.get('sharedTitle')]
    .map((x) => (x || '').trim())
    .filter(Boolean);
  return parts.join('\n');
}

// ===== REPEAT LAST ORDER =====

export function findLastOrderForCustomer(
  orders: RetailOrder[],
  phoneOrName: string
): RetailOrder | null {
  const q = phoneOrName.trim();
  if (!q) return null;
  const mob = normalizeMobile10(q);
  const qLow = q.toLowerCase();
  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    sorted.find((o) => {
      if (mob.length === 10 && normalizeMobile10(o.customerPhone) === mob) return true;
      return o.customerName.toLowerCase().includes(qLow);
    }) ?? null
  );
}

export function buildRepeatLastOrderDraft(lastOrder: RetailOrder): {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  areaName: string;
  lines: RetailOrderLineItem[];
} {
  return {
    customerName: lastOrder.customerName,
    customerPhone: lastOrder.customerPhone,
    deliveryAddress: lastOrder.deliveryAddress ?? '',
    areaName: lastOrder.areaName ?? '',
    lines: lastOrder.lines
      .filter((l) => l.status !== 'OUT_OF_STOCK')
      .map((l) => ({
        skuId: l.status === 'SUBSTITUTED' && l.substituteSkuId ? l.substituteSkuId : l.skuId,
        skuName: l.status === 'SUBSTITUTED' && l.substituteSkuName ? l.substituteSkuName : l.skuName,
        qty: l.qty,
        unit: l.unit,
        unitPriceINR: l.status === 'SUBSTITUTED' && l.substituteUnitPriceINR ? l.substituteUnitPriceINR : l.unitPriceINR,
        lineTotalINR: mulMoney(
          l.status === 'SUBSTITUTED' && l.substituteUnitPriceINR ? l.substituteUnitPriceINR : l.unitPriceINR,
          l.qty
        ),
        status: 'OK'
      }))
  };
}

// ===== PHOTOS & VOICE NOTES ATTACHMENT VALIDATOR =====

const MAX_PHOTO_CHARS = 360_000;
const MAX_VOICE_CHARS = 520_000;

export function validateAndCreateOrderAttachment(input: {
  kind: 'PHOTO' | 'VOICE_NOTE';
  label: string;
  mimeType: string;
  dataUrl: string;
}): { ok: true; attachment: RetailOrderAttachment } | { ok: false; error: string } {
  const url = (input.dataUrl || '').trim();
  if (!url.startsWith('data:')) {
    return { ok: false, error: 'Attachment must be a valid local data URL.' };
  }
  if (input.kind === 'PHOTO') {
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(url)) {
      return { ok: false, error: 'Photo must be a PNG, JPEG, or WebP image.' };
    }
    if (url.length > MAX_PHOTO_CHARS) {
      return { ok: false, error: 'Photo exceeds 350 KB Spark-safe limit. Please pick a smaller image.' };
    }
  } else {
    if (!/^data:audio\/(webm|ogg|mp4|mpeg|wav|aac);base64,/i.test(url)) {
      return { ok: false, error: 'Voice note must be a standard audio recording (webm/mp3/ogg/wav/m4a).' };
    }
    if (url.length > MAX_VOICE_CHARS) {
      return { ok: false, error: 'Voice note exceeds 500 KB limit. Keep voice notes short (under 30s).' };
    }
  }
  return {
    ok: true,
    attachment: {
      id: generateDocumentId(input.kind === 'PHOTO' ? 'oph' : 'ovn'),
      kind: input.kind,
      label: input.label.trim() || (input.kind === 'PHOTO' ? 'Order List Photo' : 'Customer Voice Note'),
      mimeType: input.mimeType,
      dataUrl: url,
      createdAt: getIstDateTimeIso()
    }
  };
}

// ===== ORDER CREATION, SUBSTITUTIONS, OUT-OF-STOCK & STATUS TRANSITIONS =====

export function recomputeOrderTotals(
  lines: RetailOrderLineItem[],
  deliveryChargeINR: number
): { subtotalINR: number; grandTotalINR: number } {
  const activeLines = lines.filter((l) => l.status !== 'OUT_OF_STOCK');
  const subtotalINR = sumMoney(activeLines.map((l) => l.lineTotalINR));
  const grandTotalINR = roundMoney(addMoney(subtotalINR, Math.max(0, deliveryChargeINR)));
  return { subtotalINR, grandTotalINR };
}

export function createRetailDeskOrder(input: {
  orderSeq: number;
  outletId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  areaName?: string;
  timeSlot?: string;
  source: RetailOrderSource;
  rawMessage?: string;
  lines: RetailOrderLineItem[];
  unmatchedLines?: string[];
  deliveryChargeINR?: number;
  attachments?: RetailOrderAttachment[];
  notes?: string;
  createdBy: string;
  dateIso?: string;
}): RetailOrder {
  const dateIso = input.dateIso ?? getIstDateIso();
  const delCharge = roundMoney(Math.max(0, input.deliveryChargeINR ?? 0));
  const totals = recomputeOrderTotals(input.lines, delCharge);
  return {
    id: generateDocumentId('rord'),
    orderNumber: `ORD-${String(input.orderSeq).padStart(5, '0')}`,
    outletId: input.outletId,
    date: dateIso,
    createdAt: getIstDateTimeIso(),
    customerName: input.customerName.trim() || 'Walk-In / WhatsApp Customer',
    customerPhone: input.customerPhone.trim(),
    deliveryAddress: input.deliveryAddress?.trim() || undefined,
    areaName: input.areaName?.trim() || undefined,
    timeSlot: input.timeSlot?.trim() || undefined,
    source: input.source,
    rawMessage: input.rawMessage,
    lines: input.lines,
    unmatchedLines: input.unmatchedLines ?? [],
    subtotalINR: totals.subtotalINR,
    deliveryChargeINR: delCharge,
    grandTotalINR: totals.grandTotalINR,
    status: 'RECEIVED',
    attachments: input.attachments ?? [],
    notes: input.notes?.trim() || undefined,
    createdBy: input.createdBy,
    syncStatus: 'LOCAL_ONLY'
  };
}

export function applyOrderLineSubstitution(
  order: RetailOrder,
  originalSkuId: string,
  substituteSku: ProductSKU,
  note?: string
): RetailOrder {
  const subPrice = roundMoney(substituteSku.sellingPrice > 0 ? Math.min(substituteSku.mrp, substituteSku.sellingPrice) : substituteSku.mrp);
  const nextLines: RetailOrderLineItem[] = order.lines.map((l) =>
    l.skuId === originalSkuId
      ? {
          ...l,
          status: 'SUBSTITUTED',
          substituteSkuId: substituteSku.id,
          substituteSkuName: substituteSku.name,
          substituteUnitPriceINR: subPrice,
          lineTotalINR: mulMoney(subPrice, l.qty),
          note: note?.trim() || `Substituted with ${substituteSku.name}`
        }
      : l
  );
  const totals = recomputeOrderTotals(nextLines, order.deliveryChargeINR);
  return { ...order, lines: nextLines, ...totals };
}

export function markOrderLineOutOfStock(
  order: RetailOrder,
  skuId: string,
  note?: string
): RetailOrder {
  const nextLines: RetailOrderLineItem[] = order.lines.map((l) =>
    l.skuId === skuId
      ? {
          ...l,
          status: 'OUT_OF_STOCK',
          lineTotalINR: 0,
          note: note?.trim() || 'Out of stock'
        }
      : l
  );
  const totals = recomputeOrderTotals(nextLines, order.deliveryChargeINR);
  return { ...order, lines: nextLines, ...totals };
}

export function transitionRetailOrderStatus(
  order: RetailOrder,
  nextStatus: RetailOrderStatus
): RetailOrder {
  return { ...order, status: nextStatus };
}

// ===== FREE STATIC SHAREABLE CATALOGUE PUBLISHER (ZERO PRIVATE DATA!) =====

export function buildPublicShopCataloguePayload(input: {
  shopName: string;
  whatsappPhone: string;
  selectedProducts: ProductSKU[];
  minOrderINR?: number;
}): RetailPublicCataloguePayload {
  // STRICT PRIVACY WHITELIST: ONLY public shelf fields! Never purchasePrice, cost, margin, GSTIN, or customer data!
  const items: RetailPublicCatalogueItem[] = input.selectedProducts
    .filter((p) => p.active)
    .map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      unit: p.isLooseItem ? (p.looseUnit ?? 'KG') : p.uom,
      priceINR: roundMoney(p.sellingPrice > 0 ? Math.min(p.mrp, p.sellingPrice) : p.mrp),
      mrpINR: roundMoney(p.mrp)
    }));

  return {
    shopName: input.shopName.trim() || 'Our Shop',
    whatsappPhone: normalizeMobile10(input.whatsappPhone),
    minOrderINR: Math.max(0, Math.round(input.minOrderINR ?? 0)),
    items
  };
}

export function buildShareableCatalogueUrl(
  payload: RetailPublicCataloguePayload,
  hostedOrigin?: string
): string {
  const jsonStr = JSON.stringify(payload);
  const utf8Bytes = encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (_, h: string) =>
    String.fromCharCode(Number.parseInt(h, 16))
  );
  const base64Url = btoa(utf8Bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const origin = getRetailPublicOrigin(hostedOrigin);
  return `${origin.replace(/\/$/, '')}/shop.html?data=${base64Url}`;
}
