import { checkLines, checkTotals } from './validation.mjs';
// Approval planner. It works out every write for one approval, but writes nothing itself.
// The browser runs the returned operations in ONE Firestore transaction, using the approver's session.
// If any check fails, nothing is written: the planner returns errors and no operations.

export const APPROVER_ROLES = ['admin', 'manager', 'purchase_mgr', 'accountant'];
export const MIN_OVERRIDE_REASON = 8;

const stockBalId = (wh, item) =>
  String(wh || '').replace(/[^A-Za-z0-9_-]/g, '_') + '__' + String(item || '').replace(/[^A-Za-z0-9_-]/g, '_');

/**
 * @param {object} input
 * @param {{uid:string, role:string, name?:string}} input.actor
 * @param {{id:string, type:string, status:string, keyHash:string, businessKey:string, uploadedBy?:string}} input.staging
 * @param {{header:object, lines:object[], totals:object}} input.finalApproved reviewer's final draft, money in paise
 * @param {Object<string,string>} [input.overrides] path -> reason, admin only
 * @param {string[]} [input.lowConfidence] paths the reviewer must confirm
 * @param {string[]} [input.confirmed] paths the reviewer confirmed
 * @param {Array<{skuId:string, warehouseId:string, qtyMilli:number}>} input.lines
 * @param {Record<string,number>} [input.currentBalances] optional map of stockBalId -> current available qty
 * @param {boolean} [input.enforceMakerChecker] when true, blocks uploader from self-approving
 * @param {string} [input.cProjectId] optional construction project cost-centre ID
 * @param {string} [input.cSiteId] optional construction site ID
 * @param {string|null} [input.existingKeyStagingId] staging ID already holding this business key
 * @param {object} input.rawExtracted what the model returned, kept unchanged
 * @param {string} [input.linkedPoId] purchase order to link
 * @param {string} input.nowIso
 * @param {string} input.autoId function-free unique ID supplied by the caller
 */
export function planApproval(input) {
  const errors = [];
  const { actor, staging } = input;

  if (!APPROVER_ROLES.includes(actor.role)) errors.push('Only an admin, manager, purchase manager or accountant can approve');
  if (input.enforceMakerChecker && staging && staging.uploadedBy && staging.uploadedBy === actor.uid) {
    errors.push('Maker-checker violation: uploader cannot approve their own voucher');
  }
  if (staging.status !== 'needs_review') errors.push(`Voucher is "${staging.status}", not ready for approval`);
  if (input.existingKeyStagingId && input.existingKeyStagingId !== staging.id) {
    errors.push(`Duplicate: this voucher is already stored (${input.existingKeyStagingId})`);
  }

  // The math is recomputed here from the final draft, never taken from the caller.
  const fa = input.finalApproved || {};
  const discrepancies = fa.lines && fa.totals && fa.header
    ? [...checkLines(fa.lines, fa.header.gstin || '', String(fa.header.placeOfSupply || '').slice(0, 2)), ...checkTotals(fa.lines, fa.totals)]
    : [{ code: 'DRAFT_INCOMPLETE', path: 'finalApproved', message: 'Draft is incomplete' }];

  const overrides = input.overrides || {};
  for (const d of discrepancies) {
    const reason = (overrides[d.path] || '').trim();
    if (!reason) {
      errors.push(`Math check failed (${d.code}) at ${d.path}: fix the figures or give a reason`);
    } else if (actor.role !== 'admin') {
      errors.push(`Only an admin can override ${d.code} at ${d.path}`);
    } else if (reason.length < MIN_OVERRIDE_REASON) {
      errors.push(`Override reason for ${d.path} is too short`);
    }
  }

  const confirmed = new Set(input.confirmed || []);
  for (const path of input.lowConfidence || []) {
    if (!confirmed.has(path)) errors.push(`Low-confidence field needs checking: ${path}`);
  }

  const lines = input.lines || [];
  if (!lines.length) errors.push('Voucher has no lines to post');
  lines.forEach((l, i) => {
    if (!l.skuId) errors.push(`Line ${i + 1} has no SKU`);
    if (!l.warehouseId) errors.push(`Line ${i + 1} has no warehouse`);
    if (!(l.qtyMilli > 0)) errors.push(`Line ${i + 1} quantity must be above zero`);
  });

  if (errors.length) return { ok: false, errors, ops: [], discrepancies };

  const ops = [];
  const stagingPath = `orgs/${input.orgId}/staging_vouchers/${staging.id}`;
  const nowMs = Date.parse(input.nowIso) || Date.now();
  const voucherRef = String((fa.header && fa.header.voucherNo) || staging.businessKey || staging.id);

  // 1. Claim the business key. A concurrent approval fails here, so only one copy can be posted.
  ops.push({ op: 'create', path: `orgs/${input.orgId}/voucher_keys/${staging.keyHash}`,
    data: { stagingId: staging.id, businessKey: staging.businessKey, createdAt: input.nowIso } });

  // 2. Mark the voucher approved and store what was approved.
  ops.push({ op: 'update', path: stagingPath,
    data: { status: 'approved', draft: input.finalApproved, approvedBy: actor.uid, approvedAt: input.nowIso, updatedAt: input.nowIso, updatedBy: actor.uid } });

  // 3. Single-ledger stock IN movements (compatible with BuildFlow-ERP stock rules + atomic stock_balances).
  const balDeltas = new Map();
  for (const l of lines) {
    const qty = Math.round(Number(l.qtyMilli) || 0) / 1000;
    const stockData = {
      // BuildFlow-ERP unified stock ledger fields (required by firestore.rules & effectiveBalances)
      wh: l.warehouseId,
      item: l.skuId,
      type: 'in',
      qty,
      ref: voucherRef,
      exception: null,
      // IDP traceability fields preserved for backward compatibility
      kind: 'voucher_in',
      voucherId: staging.id,
      skuId: l.skuId,
      warehouseId: l.warehouseId,
      qtyMilli: l.qtyMilli,
      at: nowMs,
      atIso: input.nowIso,
      by: actor.name || actor.uid,
      byUid: actor.uid,
    };
    if (input.cProjectId) stockData.cProjectId = input.cProjectId;
    if (input.cSiteId) stockData.cSiteId = input.cSiteId;
    ops.push({ op: 'create', path: `orgs/${input.orgId}/stock/${input.autoId}-${l.skuId}-${l.warehouseId}`, data: stockData });

    const bKey = stockBalId(l.warehouseId, l.skuId);
    const curDelta = balDeltas.get(bKey) || { wh: l.warehouseId, item: l.skuId, delta: 0 };
    curDelta.delta = Math.round((curDelta.delta + qty) * 1000) / 1000;
    balDeltas.set(bKey, curDelta);
  }

  // 3b. Atomic stock_balances updates (prevents balance drift between stock ledger and stock_balances)
  const curBals = input.currentBalances || {};
  for (const [bKey, info] of balDeltas.entries()) {
    const prevAvail = Number(curBals[bKey]) || 0;
    const nextAvail = Math.round((prevAvail + info.delta) * 1000) / 1000;
    ops.push({
      op: 'set',
      merge: true,
      path: `orgs/${input.orgId}/stock_balances/${bKey}`,
      data: { wh: info.wh, item: info.item, avail: nextAvail, updatedAt: nowMs, lastRef: voucherRef },
    });
  }

  // 4. Link to a purchase order when one was chosen.
  if (input.linkedPoId) {
    ops.push({ op: 'update', path: `orgs/${input.orgId}/purchases/${input.linkedPoId}`,
      data: { linkedVoucherIds: { arrayUnion: staging.id }, updatedAt: input.nowIso } });
  }

  // 5. Immutable audit record: raw OCR output, final output, and what the reviewer changed.
  ops.push({ op: 'create', path: `orgs/${input.orgId}/audit_logs/${input.autoId}`,
    data: { stagingId: staging.id, action: 'approve', actorUid: actor.uid, actorRole: actor.role,
      rawExtracted: input.rawExtracted, finalApproved: input.finalApproved,
      diff: diffObjects(input.rawExtracted, input.finalApproved), overrides, postedLines: lines.length, createdAt: input.nowIso } });

  // 6. Search index entry for the voucher.
  ops.push({ op: 'set', path: `orgs/${input.orgId}/search_index/${staging.type}__${staging.id}`,
    data: { type: staging.type, id: staging.id, title: input.searchTitle || staging.id, tokens: input.searchTokens || [],
      amount: input.amountPaise ?? null, date: input.voucherDate || null, status: 'approved', updatedAt: input.nowIso } });

  return { ok: true, errors: [], ops, discrepancies };
}

/** Field-level differences between two objects, as dotted paths. */
export function diffObjects(a, b, prefix = '', out = []) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const k of keys) {
    const p = prefix ? `${prefix}.${k}` : k;
    const av = a ? a[k] : undefined, bv = b ? b[k] : undefined;
    if (av && bv && typeof av === 'object' && typeof bv === 'object' && !Array.isArray(av) && !Array.isArray(bv)) {
      diffObjects(av, bv, p, out);
    } else if (JSON.stringify(av) !== JSON.stringify(bv)) {
      out.push({ path: p, from: av === undefined ? null : av, to: bv === undefined ? null : bv });
    }
  }
  return out;
}
