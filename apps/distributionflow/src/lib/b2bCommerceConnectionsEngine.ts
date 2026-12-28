import type {
  AppLanguage,
  B2bAuditLogEntry,
  B2bBusinessConnection,
  B2bBusinessInvitation,
  B2bConnectionCommercialTerms,
  B2bConnectionStatus,
  B2bDataMode,
  B2bCommercialKycProfile,
  B2bInviteDirection,
  B2bKycRequirementConfig,
  B2bPartyRole,
  PaymentMode
} from '../types/domain';
import { addDaysIst, getIstDateIso, getIstDateTimeIso, parseIstDateEndMs } from './istDate';
import { generateCryptoRandomToken } from './secureCodeGenerator';
import { generateDocumentId } from './idGenerator';
import { validateB2bCommercialKycProfile } from './b2bKycOnboardingEngine';

const LIVE_B2B_CONN_STORAGE_KEY = 'distflow_b2b_connections_live_v74';
const DEMO_B2B_CONN_STORAGE_KEY = 'distflow_b2b_connections_demo_v74';

export interface B2bLocalConnectionsStore {
  invitations: B2bBusinessInvitation[];
  connections: B2bBusinessConnection[];
  auditLogs: B2bAuditLogEntry[];
}

const memoryLiveStore: B2bLocalConnectionsStore = { invitations: [], connections: [], auditLogs: [] };
const memoryDemoStore: B2bLocalConnectionsStore = { invitations: [], connections: [], auditLogs: [] };

export function b2bText(lang: AppLanguage, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

function cleanKeySegment(raw: string, fallback: string, maxLen: number = 48): string {
  const cleaned = (raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || fallback;
}

/** Deterministic composite connection ID prevents duplicate distributor-retailer links. */
export function buildB2bConnectionId(distributorTenantId: string, retailerTenantId: string): string {
  return `${cleanKeySegment(distributorTenantId, 'dist', 40)}__${cleanKeySegment(retailerTenantId, 'ret', 40)}`;
}

export function buildDefaultB2bCommercialTerms(actorName: string): B2bConnectionCommercialTerms {
  return {
    priceListId: 'STD-GENERAL',
    priceListName: 'Standard Trade Price List',
    creditLimitINR: 50000,
    paymentTermsDays: 14,
    allowedPaymentModes: ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'],
    deliveryTerritory: 'Local Route',
    deliveryScheduleNote: 'Next-day dispatch (Mon–Sat)',
    minOrderValueINR: 1000,
    allowPartialFulfilment: true,
    defaultDiscountPercent: 0,
    updatedAtIst: getIstDateTimeIso(),
    updatedBy: actorName || 'Owner'
  };
}

export function buildB2bInviteShareLinks(
  invite: B2bBusinessInvitation,
  lang: AppLanguage = 'en'
): { inviteUrl: string; whatsappUrl: string; qrPayload: string } {
  const targetOrigin =
    invite.direction === 'DISTRIBUTOR_TO_RETAILER'
      ? 'https://retailflow-erp.pages.dev'
      : 'https://distributionflow-erp.pages.dev';
  const inviteUrl = `${targetOrigin}/?b2bInvite=${encodeURIComponent(invite.inviteCode)}&t=${encodeURIComponent(invite.secureToken)}`;
  const qrPayload = inviteUrl;
  const msg =
    lang === 'hinglish' || lang === 'hi'
      ? `${invite.initiatorBusinessName} ने आपको DistributionFlow + RetailFlow B2B नेटवर्क से जुड़ने का आमंत्रण भेजा है।\nकोड: ${invite.inviteCode}\nटोकन: ${invite.secureToken}\nवैधता: ${invite.expiresAtIso}\nलिंक: ${inviteUrl}`
      : `${invite.initiatorBusinessName} invited you to connect on DistributionFlow + RetailFlow B2B Commerce.\nInvite Code: ${invite.inviteCode}\nSecurity Token: ${invite.secureToken}\nValid until: ${invite.expiresAtIso}\nOpen Link: ${inviteUrl}`;
  const digits = (invite.targetPhoneHint || '').replace(/\D/g, '').slice(-10);
  const whatsappUrl =
    digits.length === 10
      ? `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  return { inviteUrl, whatsappUrl, qrPayload };
}

/** Step 1 of Two-Way Invitation: Either Distributor OR Retailer creates an expiring, token-protected invite. */
export function createB2bInvitation(input: {
  direction: B2bInviteDirection;
  initiatorTenantId: string;
  initiatorBusinessName: string;
  initiatorGstin?: string;
  initiatorCity?: string;
  initiatorPhone?: string;
  targetBusinessNameHint?: string;
  targetPhoneHint?: string;
  targetEmailHint?: string;
  targetTenantIdHint?: string;
  requestedKycFields?: B2bKycRequirementConfig;
  expiryDays?: number;
  createdByUid: string;
  createdByName: string;
  dataMode?: B2bDataMode;
  todayIso?: string;
}): { ok: true; invitation: B2bBusinessInvitation } | { ok: false; error: string } {
  const cleanName = (input.initiatorBusinessName || '').trim();
  if (cleanName.length < 2) {
    return { ok: false, error: 'Business name is required to create an invitation.' };
  }
  if (!input.initiatorTenantId?.trim()) {
    return { ok: false, error: 'Valid workspace tenant ID is required.' };
  }
  const todayIso = input.todayIso || getIstDateIso();
  const validDays = Math.min(30, Math.max(1, Math.round(input.expiryDays ?? 7)));
  const expiresAtIso = addDaysIst(todayIso, validDays);
  const expiresAtMs = parseIstDateEndMs(expiresAtIso);
  const prefix = input.direction === 'DISTRIBUTOR_TO_RETAILER' ? 'DIST' : 'RETL';
  const inviteCode = `B2B-${prefix}-${generateCryptoRandomToken(6)}`;
  const secureToken = generateCryptoRandomToken(10);

  const invitation: B2bBusinessInvitation = {
    id: inviteCode,
    inviteCode,
    secureToken,
    direction: input.direction,
    initiatorTenantId: input.initiatorTenantId.trim(),
    initiatorBusinessName: cleanName,
    initiatorGstin: input.initiatorGstin?.trim() || undefined,
    initiatorCity: input.initiatorCity?.trim() || undefined,
    initiatorPhone: input.initiatorPhone?.trim() || undefined,
    initiatorRole: input.direction === 'DISTRIBUTOR_TO_RETAILER' ? 'DISTRIBUTOR' : 'RETAILER',
    targetBusinessNameHint: input.targetBusinessNameHint?.trim() || undefined,
    targetPhoneHint: input.targetPhoneHint?.trim() || undefined,
    targetEmailHint: input.targetEmailHint?.trim().toLowerCase() || undefined,
    targetTenantIdHint: input.targetTenantIdHint?.trim() || undefined,
    requestedKycFields: input.requestedKycFields,
    status: 'PENDING_INVITEE',
    createdAtIst: getIstDateTimeIso(),
    expiresAtIso,
    expiresAtMs,
    createdByUid: input.createdByUid,
    createdByName: input.createdByName || 'Owner',
    dataMode: input.dataMode ?? 'LIVE'
  };

  return { ok: true, invitation };
}

/** Step 2 of Two-Way Invitation: Invited party verifies code + token + expiry and submits acceptance (or rejects). */
export function respondToB2bInvitation(input: {
  invitation: B2bBusinessInvitation;
  providedToken: string;
  responderTenantId: string;
  responderBusinessName: string;
  responderGstin?: string;
  responderCity?: string;
  responderPhone?: string;
  responderName: string;
  responderKyc?: B2bCommercialKycProfile;
  decision: 'ACCEPT' | 'REJECT';
  rejectionReason?: string;
  nowMs?: number;
}): { ok: true; updatedInvitation: B2bBusinessInvitation } | { ok: false; error: string } {
  const { invitation } = input;
  const nowMs = input.nowMs ?? Date.now();

  if (invitation.status !== 'PENDING_INVITEE') {
    return { ok: false, error: `Invitation ${invitation.inviteCode} is already ${invitation.status}.` };
  }
  if (nowMs > invitation.expiresAtMs) {
    return { ok: false, error: `Invitation ${invitation.inviteCode} expired on ${invitation.expiresAtIso}. Request a fresh invite.` };
  }
  if (input.providedToken.trim().toUpperCase() !== invitation.secureToken.toUpperCase()) {
    return { ok: false, error: 'Security token does not match this invitation code.' };
  }
  if (input.responderTenantId.trim() === invitation.initiatorTenantId.trim()) {
    return { ok: false, error: 'Cannot connect a business workspace to itself.' };
  }
  if (input.decision === 'REJECT') {
    return {
      ok: true,
      updatedInvitation: {
        ...invitation,
        responderTenantId: input.responderTenantId.trim(),
        responderBusinessName: input.responderBusinessName.trim(),
        status: 'REJECTED',
        rejectionReason: (input.rejectionReason || 'Declined by invited business').trim()
      }
    };
  }

  let normalizedKyc: B2bCommercialKycProfile | undefined = undefined;
  if (input.responderKyc) {
    const kycCheck = validateB2bCommercialKycProfile(input.responderKyc, invitation.requestedKycFields);
    if (!kycCheck.ok) return { ok: false, error: kycCheck.errors[0] || 'Please complete required commercial KYC details.' };
    normalizedKyc = kycCheck.normalized;
  }

  return {
    ok: true,
    updatedInvitation: {
      ...invitation,
      responderTenantId: input.responderTenantId.trim(),
      responderBusinessName: (normalizedKyc?.firmLegalName || input.responderBusinessName).trim() || 'Connected Business',
      responderGstin: (normalizedKyc?.gstin || input.responderGstin)?.trim().toUpperCase() || undefined,
      responderCity: (normalizedKyc?.city || input.responderCity)?.trim() || undefined,
      responderPhone: (normalizedKyc?.mobile || input.responderPhone)?.trim() || undefined,
      responderAcceptedAtIst: getIstDateTimeIso(),
      responderAcceptedBy: input.responderName || 'Owner',
      responderKyc: normalizedKyc,
      status: 'AWAITING_INITIATOR_APPROVAL'
    }
  };
}

/**
 * Step 3 of Two-Way Invitation (Mandatory Two-Party Approval):
 * Initiator reviews the responding business and gives final approval, creating the active B2bBusinessConnection
 * and append-only audit log entry.
 */
export function finalizeB2bConnectionApproval(input: {
  invitation: B2bBusinessInvitation;
  approverTenantId: string;
  approverUid: string;
  approverName: string;
  decision: 'APPROVE' | 'REJECT';
  rejectionReason?: string;
  initialTerms?: Partial<B2bConnectionCommercialTerms>;
  existingConnections?: readonly B2bBusinessConnection[];
}):
  | {
      ok: true;
      updatedInvitation: B2bBusinessInvitation;
      connection?: B2bBusinessConnection;
      auditLog: B2bAuditLogEntry;
    }
  | { ok: false; error: string } {
  const { invitation } = input;
  if (invitation.status !== 'AWAITING_INITIATOR_APPROVAL') {
    return { ok: false, error: 'Both parties must confirm: invitation is not awaiting initiator approval.' };
  }
  if (input.approverTenantId.trim() !== invitation.initiatorTenantId.trim()) {
    return { ok: false, error: 'Only the inviting business can give final approval for this invitation.' };
  }
  if (!invitation.responderTenantId || !invitation.responderBusinessName) {
    return { ok: false, error: 'Responding business details are incomplete.' };
  }

  const nowIst = getIstDateTimeIso();
  const isDistInit = invitation.direction === 'DISTRIBUTOR_TO_RETAILER';
  const distTenantId = isDistInit ? invitation.initiatorTenantId : invitation.responderTenantId;
  const distName = isDistInit ? invitation.initiatorBusinessName : invitation.responderBusinessName;
  const distGstin = isDistInit ? invitation.initiatorGstin : invitation.responderGstin;
  const distCity = isDistInit ? invitation.initiatorCity : invitation.responderCity;
  const distPhone = isDistInit ? invitation.initiatorPhone : invitation.responderPhone;

  const retTenantId = isDistInit ? invitation.responderTenantId : invitation.initiatorTenantId;
  const retName = isDistInit ? invitation.responderBusinessName : invitation.initiatorBusinessName;
  const retGstin = isDistInit ? invitation.responderGstin : invitation.initiatorGstin;
  const retCity = isDistInit ? invitation.responderCity : invitation.initiatorCity;
  const retPhone = isDistInit ? invitation.responderPhone : invitation.initiatorPhone;

  const connectionId = buildB2bConnectionId(distTenantId, retTenantId);

  if (input.decision === 'REJECT') {
    const reason = (input.rejectionReason || 'Connection request declined by initiator').trim();
    const auditLog: B2bAuditLogEntry = {
      id: generateDocumentId('b2baud'),
      timestampIst: nowIst,
      inviteCode: invitation.inviteCode,
      distributorTenantId: distTenantId,
      retailerTenantId: retTenantId,
      actorTenantId: input.approverTenantId,
      actorUid: input.approverUid,
      actorName: input.approverName,
      action: 'CONNECTION_REJECTED',
      summary: `Rejected invitation ${invitation.inviteCode} (${distName} ↔ ${retName})`,
      reason,
      dataMode: invitation.dataMode
    };
    return {
      ok: true,
      updatedInvitation: { ...invitation, status: 'REJECTED', rejectionReason: reason },
      auditLog
    };
  }

  // Prevent duplicate active connections for the same pair
  const existing = (input.existingConnections ?? []).find((c) => c.id === connectionId);
  if (existing && existing.status === 'ACTIVE') {
    return { ok: false, error: `Active business connection already exists between ${distName} and ${retName}.` };
  }

  const defaultTerms = buildDefaultB2bCommercialTerms(input.approverName);
  const terms: B2bConnectionCommercialTerms = {
    ...defaultTerms,
    ...(input.initialTerms ?? {}),
    updatedAtIst: nowIst,
    updatedBy: input.approverName
  };

  const connection: B2bBusinessConnection = {
    id: connectionId,
    distributorTenantId: distTenantId,
    distributorBusinessName: distName,
    distributorGstin: distGstin,
    distributorCity: distCity,
    distributorPhone: distPhone,
    retailerTenantId: retTenantId,
    retailerBusinessName: retName,
    retailerGstin: retGstin,
    retailerCity: retCity,
    retailerPhone: retPhone,
    inviteCode: invitation.inviteCode,
    retailerKyc: isDistInit ? invitation.responderKyc : undefined,
    distributorKyc: !isDistInit ? invitation.responderKyc : undefined,
    status: 'ACTIVE',
    terms,
    connectedAtIst: nowIst,
    updatedAtIst: nowIst,
    history: [
      ...(existing?.history ?? []),
      {
        id: generateDocumentId('b2bhis'),
        timestampIst: invitation.createdAtIst,
        actorTenantId: invitation.initiatorTenantId,
        actorName: invitation.createdByName,
        action: 'INVITE_SENT',
        summary: `Invitation ${invitation.inviteCode} created (${invitation.direction})`
      },
      {
        id: generateDocumentId('b2bhis'),
        timestampIst: invitation.responderAcceptedAtIst || nowIst,
        actorTenantId: invitation.responderTenantId,
        actorName: invitation.responderAcceptedBy || invitation.responderBusinessName,
        action: 'INVITEE_ACCEPTED',
        summary: `${invitation.responderBusinessName} accepted invitation ${invitation.inviteCode}`
      },
      {
        id: generateDocumentId('b2bhis'),
        timestampIst: nowIst,
        actorTenantId: input.approverTenantId,
        actorName: input.approverName,
        action: 'CONNECTION_APPROVED',
        summary: `Two-party approval completed — ${distName} ↔ ${retName} connected`
      }
    ],
    dataMode: invitation.dataMode
  };

  const auditLog: B2bAuditLogEntry = {
    id: generateDocumentId('b2baud'),
    timestampIst: nowIst,
    connectionId,
    inviteCode: invitation.inviteCode,
    distributorTenantId: distTenantId,
    retailerTenantId: retTenantId,
    actorTenantId: input.approverTenantId,
    actorUid: input.approverUid,
    actorName: input.approverName,
    action: 'CONNECTION_APPROVED',
    summary: `Approved B2B connection ${distName} ↔ ${retName} (Credit ₹${terms.creditLimitINR}, ${terms.paymentTermsDays}d)`,
    dataMode: invitation.dataMode
  };

  return {
    ok: true,
    updatedInvitation: {
      ...invitation,
      status: 'APPROVED',
      initiatorApprovedAtIst: nowIst,
      initiatorApprovedBy: input.approverName,
      connectionId
    },
    connection,
    auditLog
  };
}

/** Updates retailer-specific commercial terms (strictly restricted to the Distributor tenant!). */
export function updateB2bConnectionCommercialTerms(input: {
  connection: B2bBusinessConnection;
  actorTenantId: string;
  actorUid: string;
  actorName: string;
  patch: Partial<{
    priceListId: string;
    priceListName: string;
    creditLimitINR: number;
    paymentTermsDays: number;
    allowedPaymentModes: PaymentMode[];
    deliveryTerritory: string;
    deliveryScheduleNote: string;
    minOrderValueINR: number;
    allowPartialFulfilment: boolean;
    defaultDiscountPercent: number;
  }>;
  reason?: string;
}): { ok: true; updatedConnection: B2bBusinessConnection; auditLog: B2bAuditLogEntry } | { ok: false; error: string } {
  const { connection } = input;
  if (input.actorTenantId !== connection.distributorTenantId) {
    return { ok: false, error: 'Only the connected Distributor can modify commercial pricing, credit limits, and payment terms.' };
  }
  if (connection.status === 'TERMINATED') {
    return { ok: false, error: 'Cannot update terms on a terminated connection.' };
  }
  const credit = input.patch.creditLimitINR ?? connection.terms.creditLimitINR;
  const days = input.patch.paymentTermsDays ?? connection.terms.paymentTermsDays;
  const mov = input.patch.minOrderValueINR ?? connection.terms.minOrderValueINR;
  if (credit < 0 || !Number.isFinite(credit)) return { ok: false, error: 'Credit limit cannot be negative.' };
  if (days < 0 || days > 180) return { ok: false, error: 'Payment period must be between 0 and 180 days.' };
  if (mov < 0) return { ok: false, error: 'Minimum order value cannot be negative.' };

  const nowIst = getIstDateTimeIso();
  const nextTerms: B2bConnectionCommercialTerms = {
    ...connection.terms,
    ...input.patch,
    creditLimitINR: Math.round(credit * 100) / 100,
    paymentTermsDays: Math.round(days),
    minOrderValueINR: Math.round(mov * 100) / 100,
    updatedAtIst: nowIst,
    updatedBy: input.actorName
  };

  const summary = `Updated terms for ${connection.retailerBusinessName}: Price List ${nextTerms.priceListName}, Credit ₹${nextTerms.creditLimitINR}, Terms ${nextTerms.paymentTermsDays}d, Territory ${nextTerms.deliveryTerritory}`;

  const updatedConnection: B2bBusinessConnection = {
    ...connection,
    terms: nextTerms,
    updatedAtIst: nowIst,
    history: [
      ...connection.history,
      {
        id: generateDocumentId('b2bhis'),
        timestampIst: nowIst,
        actorTenantId: input.actorTenantId,
        actorName: input.actorName,
        action: 'TERMS_UPDATED',
        summary,
        reason: input.reason?.trim() || undefined
      }
    ]
  };

  const auditLog: B2bAuditLogEntry = {
    id: generateDocumentId('b2baud'),
    timestampIst: nowIst,
    connectionId: connection.id,
    distributorTenantId: connection.distributorTenantId,
    retailerTenantId: connection.retailerTenantId,
    actorTenantId: input.actorTenantId,
    actorUid: input.actorUid,
    actorName: input.actorName,
    action: 'TERMS_UPDATED',
    summary,
    reason: input.reason?.trim() || undefined,
    dataMode: connection.dataMode
  };

  return { ok: true, updatedConnection, auditLog };
}

/** Controlled Suspend / Reactivate / Terminate transition with mandatory reason & complete history. */
export function transitionB2bConnectionStatus(input: {
  connection: B2bBusinessConnection;
  actorTenantId: string;
  actorUid: string;
  actorName: string;
  nextStatus: B2bConnectionStatus;
  reason: string;
}): { ok: true; updatedConnection: B2bBusinessConnection; auditLog: B2bAuditLogEntry } | { ok: false; error: string } {
  const { connection, nextStatus } = input;
  if (!canTenantAccessB2bConnection(input.actorTenantId, connection)) {
    return { ok: false, error: 'Unauthorized: only the connected Distributor or Retailer can change connection status.' };
  }
  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'Please provide a clear reason (at least 5 characters) for this relationship status change.' };
  }
  if (connection.status === 'TERMINATED' && nextStatus !== 'TERMINATED') {
    return { ok: false, error: 'Terminated connections cannot be reactivated — send a fresh two-way invitation instead.' };
  }
  if (connection.status === nextStatus) {
    return { ok: false, error: `Connection is already ${nextStatus}.` };
  }

  const nowIst = getIstDateTimeIso();
  const histAction =
    nextStatus === 'SUSPENDED' ? 'SUSPENDED' : nextStatus === 'TERMINATED' ? 'TERMINATED' : 'REACTIVATED';
  const summary = `Connection ${connection.distributorBusinessName} ↔ ${connection.retailerBusinessName} changed to ${nextStatus}`;

  const updatedConnection: B2bBusinessConnection = {
    ...connection,
    status: nextStatus,
    statusReason: cleanReason,
    updatedAtIst: nowIst,
    history: [
      ...connection.history,
      {
        id: generateDocumentId('b2bhis'),
        timestampIst: nowIst,
        actorTenantId: input.actorTenantId,
        actorName: input.actorName,
        action: histAction,
        summary,
        reason: cleanReason
      }
    ]
  };

  const auditLog: B2bAuditLogEntry = {
    id: generateDocumentId('b2baud'),
    timestampIst: nowIst,
    connectionId: connection.id,
    distributorTenantId: connection.distributorTenantId,
    retailerTenantId: connection.retailerTenantId,
    actorTenantId: input.actorTenantId,
    actorUid: input.actorUid,
    actorName: input.actorName,
    action: `CONNECTION_${histAction}`,
    summary,
    reason: cleanReason,
    dataMode: connection.dataMode
  };

  return { ok: true, updatedConnection, auditLog };
}

/** Strict multi-tenant isolation helper — prevents any unauthorized tenant from accessing commercial info. */
export function canTenantAccessB2bConnection(tenantId: string, conn: B2bBusinessConnection): boolean {
  if (!tenantId) return false;
  return conn.distributorTenantId === tenantId || conn.retailerTenantId === tenantId;
}

export function listConnectionsForTenant(
  connections: readonly B2bBusinessConnection[],
  tenantId: string,
  roleFilter?: 'DISTRIBUTOR' | 'RETAILER'
): B2bBusinessConnection[] {
  return connections.filter((c) => {
    if (roleFilter === 'DISTRIBUTOR') return c.distributorTenantId === tenantId;
    if (roleFilter === 'RETAILER') return c.retailerTenantId === tenantId;
    return canTenantAccessB2bConnection(tenantId, c);
  });
}

// ===== ISOLATED LOCAL STORAGE (STRICTLY SEPARATING LIVE VS DEMO_SANDBOX!) =====

function getStorageKey(mode: B2bDataMode): string {
  return mode === 'DEMO_SANDBOX' ? DEMO_B2B_CONN_STORAGE_KEY : LIVE_B2B_CONN_STORAGE_KEY;
}

function getMemStore(mode: B2bDataMode): B2bLocalConnectionsStore {
  return mode === 'DEMO_SANDBOX' ? memoryDemoStore : memoryLiveStore;
}

export function loadLocalB2bConnectionsStore(mode: B2bDataMode = 'LIVE'): B2bLocalConnectionsStore {
  const mem = getMemStore(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(getStorageKey(mode));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<B2bLocalConnectionsStore>;
        return {
          invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
          connections: Array.isArray(parsed.connections) ? parsed.connections : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : []
        };
      }
    }
  } catch { /* fallback */ }
  return {
    invitations: [...mem.invitations],
    connections: [...mem.connections],
    auditLogs: [...mem.auditLogs]
  };
}

export function saveLocalB2bConnectionsStore(mode: B2bDataMode, store: B2bLocalConnectionsStore): void {
  const mem = getMemStore(mode);
  mem.invitations = [...store.invitations];
  mem.connections = [...store.connections];
  mem.auditLogs = [...store.auditLogs];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(getStorageKey(mode), JSON.stringify(store));
    }
  } catch { /* ignore */ }
}

export function clearLocalB2bConnectionsStore(mode: 'ALL' | B2bDataMode = 'ALL'): void {
  const modes: B2bDataMode[] = mode === 'ALL' ? ['LIVE', 'DEMO_SANDBOX'] : [mode];
  for (const m of modes) {
    const mem = getMemStore(m);
    mem.invitations = [];
    mem.connections = [];
    mem.auditLogs = [];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(getStorageKey(m));
      }
    } catch { /* ignore */ }
  }
}

export function listIncomingInvitesForUser(
  invitations: readonly B2bBusinessInvitation[],
  user: { tenantId: string; email?: string; phone?: string; role: B2bPartyRole },
  nowMs: number = Date.now()
): B2bBusinessInvitation[] {
  const myEmail = (user.email || '').trim().toLowerCase();
  const myPhone = (user.phone || '').replace(/\D/g, '').slice(-10);
  const expectedDirection: B2bInviteDirection =
    user.role === 'DISTRIBUTOR' ? 'RETAILER_TO_DISTRIBUTOR' : 'DISTRIBUTOR_TO_RETAILER';

  return invitations.filter((inv) => {
    if (inv.status !== 'PENDING_INVITEE') return false;
    if (inv.direction !== expectedDirection) return false;
    if (inv.initiatorTenantId === user.tenantId) return false;
    if (nowMs > inv.expiresAtMs) return false;
    const matchTenant = Boolean(inv.targetTenantIdHint && inv.targetTenantIdHint.trim() === user.tenantId);
    const matchEmail = Boolean(myEmail && inv.targetEmailHint && inv.targetEmailHint.trim().toLowerCase() === myEmail);
    const invPhone = (inv.targetPhoneHint || '').replace(/\D/g, '').slice(-10);
    const matchPhone = Boolean(myPhone.length === 10 && invPhone.length === 10 && invPhone === myPhone);
    return matchTenant || matchEmail || matchPhone;
  });
}
