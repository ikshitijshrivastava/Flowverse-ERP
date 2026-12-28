import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle, Ban, Building2, CheckCircle2, Copy, FileText, FlaskConical, History,
  Inbox, Link2, MessageCircle, QrCode, ShieldCheck, SlidersHorizontal, Upload, UserPlus, XCircle
} from 'lucide-react';
import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bBusinessInvitation,
  B2bCommercialKycProfile,
  B2bConnectionStatus,
  B2bDataMode,
  B2bPartyRole,
  Retailer,
  UserProfile
} from '../../types/domain';
import {
  b2bText,
  buildB2bInviteShareLinks,
  createB2bInvitation,
  finalizeB2bConnectionApproval,
  listConnectionsForTenant,
  listIncomingInvitesForUser,
  loadLocalB2bConnectionsStore,
  respondToB2bInvitation,
  saveLocalB2bConnectionsStore,
  transitionB2bConnectionStatus,
  updateB2bConnectionCommercialTerms,
  type B2bLocalConnectionsStore
} from '../../lib/b2bCommerceConnectionsEngine';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateTimeIso } from '../../lib/istDate';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { B2bInvitesAndKycRepoPanel } from './B2bInvitesAndKycRepoPanel';
import { B2bKycOnboardingModal } from './B2bKycOnboardingModal';
import { B2bHistoricalRequestsPanel } from './B2bHistoricalRequestsPanel';
import { captureB2bInviteFromWindowLocation, clearPendingB2bDeepLink } from '../../lib/b2bInviteDeepLink';
import { buildRetailerMasterFromB2bConnection, DEFAULT_B2B_KYC_REQUIREMENTS } from '../../lib/b2bKycOnboardingEngine';

interface Props {
  role: B2bPartyRole;
  user: UserProfile;
  businessName: string;
  businessGstin?: string;
  businessCity?: string;
  businessPhone?: string;
  lang: AppLanguage;
  demoMode?: boolean;
  onRegisterApprovedRetailer?: (retailer: Retailer) => void;
  onNotify: (msg: string) => void;
}

export const B2bConnectionsHub: React.FC<Props> = ({
  role,
  user,
  businessName,
  businessGstin,
  businessCity,
  businessPhone,
  lang,
  demoMode = false,
  onRegisterApprovedRetailer,
  onNotify
}) => {
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [store, setStore] = useState<B2bLocalConnectionsStore>(() => loadLocalB2bConnectionsStore(dataMode));
  const [targetHint, setTargetHint] = useState('');
  const [targetPhone, setTargetPhone] = useState('');
  const [targetEmail, setTargetEmail] = useState('');
  const [reqPan, setReqPan] = useState<boolean>(DEFAULT_B2B_KYC_REQUIREMENTS.requirePanDetails);
  const [reqGst, setReqGst] = useState<boolean>(DEFAULT_B2B_KYC_REQUIREMENTS.requireGstDetailsIfRegistered);
  const [reqBank, setReqBank] = useState<boolean>(DEFAULT_B2B_KYC_REQUIREMENTS.requireBankDetails);
  const [reqLicence, setReqLicence] = useState<boolean>(DEFAULT_B2B_KYC_REQUIREMENTS.requireTradeLicence);
  const [extraDocsNote, setExtraDocsNote] = useState('');
  const [expiryDays, setExpiryDays] = useState(7);

  // Accept incoming invite form + Deep-link + KYC Modals
  const [acceptCode, setAcceptCode] = useState('');
  const [acceptToken, setAcceptToken] = useState('');
  const [deepLinkLoaded, setDeepLinkLoaded] = useState<boolean>(false);
  const [kycSubmitTarget, setKycSubmitTarget] = useState<B2bBusinessInvitation | null>(null);
  const [kycSubmitting, setKycSubmitting] = useState<boolean>(false);
  const [kycReviewTarget, setKycReviewTarget] = useState<{ title: string; kyc: B2bCommercialKycProfile; pendingInv?: B2bBusinessInvitation } | null>(null);
  const [declineInviteTarget, setDeclineInviteTarget] = useState<B2bBusinessInvitation | null>(null);
  const [declineInviteReason, setDeclineInviteReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // QR preview for latest invite
  const [qrInviteCode, setQrInviteCode] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Terms edit modal state (Distributor only)
  const [editingTermsConn, setEditingTermsConn] = useState<B2bBusinessConnection | null>(null);
  const [termsPriceList, setTermsPriceList] = useState('Standard Trade Price List');
  const [termsCredit, setTermsCredit] = useState(50000);
  const [termsDays, setTermsDays] = useState(14);
  const [termsTerritory, setTermsTerritory] = useState('Local Route');
  const [termsMinOrder, setTermsMinOrder] = useState(1000);

  // Safe confirmation for Suspend / Terminate / Reactivate
  const [statusTarget, setStatusTarget] = useState<{ conn: B2bBusinessConnection; nextStatus: B2bConnectionStatus } | null>(null);
  const [statusReason, setStatusReason] = useState('');

  // History expand
  const [historyConnId, setHistoryConnId] = useState<string | null>(null);
  const [migratingLegacy, setMigratingLegacy] = useState<boolean>(false);
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({ status: demoMode ? 'DEMO_SANDBOX' : 'IDLE', messageEn: demoMode ? 'Practice network isolated from LIVE database.' : 'Shared live B2B cloud sync active.', messageHinglish: demoMode ? 'अभ्यास नेटवर्क असली लाइव डेटा से अलग है।' : 'लाइव B2B क्लाउड सिंक चालू है।' }));

  // Lazy Firestore subscription ONLY in LIVE mode (zero static firestore import!)
  useEffect(() => {
    if (dataMode !== 'LIVE') return;
    let unsub: (() => void) | null = null;
    let active = true;
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      const onSyncErr = (err: Error) => {
        setCloudBanner((prev) => ({
          ...prev,
          status: 'SYNC_FAILED',
          isStale: true,
          messageEn: `Connection sync error: ${err.message}`,
          messageHinglish: `कनेक्शन सिंक त्रुटि: ${err.message}`
        }));
      };
      const markSynced = (en: string, hi: string) =>
        setCloudBanner({ status: 'CLOUD_SYNCHRONISED', isStale: false, lastConfirmedAtIst: getIstDateTimeIso(), messageEn: en, messageHinglish: hi });
      const uConn = mod.subscribeB2bConnectionsForTenant(user.tenantId, role, (cloudRows) => {
        setStore((prev) => {
          const next = { ...prev, connections: cloudRows };
          saveLocalB2bConnectionsStore(dataMode, next);
          return next;
        });
        markSynced(`${cloudRows.length} live connection(s) synced.`, `${cloudRows.length} लाइव कनेक्शन सिंक हुए।`);
      }, onSyncErr);
      const uInv = mod.subscribeB2bInvitationsForTenant(user.tenantId, (cloudInvs) => {
        setStore((prev) => {
          const next = { ...prev, invitations: cloudInvs };
          saveLocalB2bConnectionsStore(dataMode, next);
          return next;
        });
        markSynced(`${cloudInvs.length} invitation(s) synced.`, `${cloudInvs.length} आमंत्रण सिंक हुए।`);
      }, user.email, onSyncErr);
      const uAud = mod.subscribeB2bAuditLogsForTenant(user.tenantId, role, (cloudAuds) => {
        setStore((prev) => {
          const next = { ...prev, auditLogs: cloudAuds };
          saveLocalB2bConnectionsStore(dataMode, next);
          return next;
        });
      }, onSyncErr);
      unsub = () => { uConn(); uInv(); uAud(); };
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, [dataMode, user.tenantId, role]);

  useEffect(() => {
    const dl = captureB2bInviteFromWindowLocation();
    if (dl) {
      setAcceptCode(dl.inviteCode);
      if (dl.secureToken) setAcceptToken(dl.secureToken);
      setDeepLinkLoaded(true);
    }
  }, []);

  const persistStore = (next: B2bLocalConnectionsStore) => {
    setStore(next);
    saveLocalB2bConnectionsStore(dataMode, next);
  };

  const myConnections = useMemo(
    () => listConnectionsForTenant(store.connections, user.tenantId, role),
    [store.connections, user.tenantId, role]
  );

  const mySentInvites = useMemo(
    () => store.invitations.filter((inv) => inv.initiatorTenantId === user.tenantId),
    [store.invitations, user.tenantId]
  );

  const awaitingMyFinalApproval = useMemo(
    () => mySentInvites.filter((inv) => inv.status === 'AWAITING_INITIATOR_APPROVAL'),
    [mySentInvites]
  );

  const incomingInvitesForMe = useMemo(
    () =>
      listIncomingInvitesForUser(store.invitations, {
        tenantId: user.tenantId,
        email: user.email,
        phone: businessPhone,
        role
      }),
    [store.invitations, user.tenantId, user.email, businessPhone, role]
  );

  const handleGenerateQr = async (inv: B2bBusinessInvitation) => {
    const links = buildB2bInviteShareLinks(inv, lang);
    setQrInviteCode(inv.inviteCode);
    try {
      const url = await QRCode.toDataURL(links.qrPayload, { width: 200, margin: 1 });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl(null);
    }
  };

  const commitCreatedInvitation = async (invitation: B2bBusinessInvitation) => {
    setErrorMsg(null);
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Invite ${invitation.inviteCode}`,
        actionLabelHinglish: `आमंत्रण ${invitation.inviteCode}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void commitCreatedInvitation(invitation); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bInvitationInFirestore(invitation)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    } else {
      setCloudBanner({ status: 'DEMO_SANDBOX', messageEn: `Invite ${invitation.inviteCode} saved in Demo Sandbox.`, messageHinglish: `आमंत्रण ${invitation.inviteCode} डेमो सैंडबॉक्स में सेव हुआ।` });
    }
    persistStore({ ...store, invitations: [invitation, ...store.invitations.filter((i) => i.inviteCode !== invitation.inviteCode)] });
    setTargetHint('');
    setTargetPhone('');
    setTargetEmail('');
    setExtraDocsNote('');
    void handleGenerateQr(invitation);
    onNotify(
      b2bText(
        lang,
        `Created B2B Invite ${invitation.inviteCode} (valid until ${invitation.expiresAtIso}). Share via WhatsApp or QR.`,
        `B2B आमंत्रण ${invitation.inviteCode} बन गया (${invitation.expiresAtIso} तक वैध)। WhatsApp या QR से भेजें।`
      )
    );
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const direction = role === 'DISTRIBUTOR' ? 'DISTRIBUTOR_TO_RETAILER' : 'RETAILER_TO_DISTRIBUTOR';
    const res = createB2bInvitation({
      direction,
      initiatorTenantId: user.tenantId,
      initiatorBusinessName: businessName,
      initiatorGstin: businessGstin,
      initiatorCity: businessCity,
      initiatorPhone: businessPhone,
      targetBusinessNameHint: targetHint,
      targetPhoneHint: targetPhone,
      targetEmailHint: targetEmail || undefined,
      requestedKycFields: {
        requirePanDetails: reqPan,
        requireGstDetailsIfRegistered: reqGst,
        requireBankDetails: reqBank,
        requireTradeLicence: reqLicence,
        additionalDocsNote: extraDocsNote.trim() || undefined
      },
      expiryDays,
      createdByUid: user.uid,
      createdByName: user.displayName,
      dataMode
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    await commitCreatedInvitation(res.invitation);
  };

  const commitInvitationResponse = async (
    targetInv: B2bBusinessInvitation,
    providedToken: string,
    decision: 'ACCEPT' | 'REJECT',
    responderKyc?: B2bCommercialKycProfile,
    rejectionReason?: string
  ) => {
    setErrorMsg(null);
    const res = respondToB2bInvitation({
      invitation: targetInv,
      providedToken,
      responderTenantId: user.tenantId,
      responderBusinessName: responderKyc?.firmLegalName || businessName,
      responderGstin: responderKyc?.gstin || businessGstin,
      responderCity: responderKyc?.city || businessCity,
      responderPhone: responderKyc?.mobile || businessPhone,
      responderName: user.displayName,
      responderKyc,
      decision,
      rejectionReason
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return false;
    }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: decision === 'ACCEPT' ? `Acceptance & KYC (${res.updatedInvitation.inviteCode})` : `Decline (${res.updatedInvitation.inviteCode})`,
        actionLabelHinglish: decision === 'ACCEPT' ? `स्वीकृति व KYC (${res.updatedInvitation.inviteCode})` : `अस्वीकृति (${res.updatedInvitation.inviteCode})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void commitInvitationResponse(targetInv, providedToken, decision, responderKyc, rejectionReason); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).acceptB2bInvitationAtomicTx(res.updatedInvitation)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return false; }
    }
    const existsLocally = store.invitations.some((i) => i.inviteCode === res.updatedInvitation.inviteCode);
    const nextInvites = existsLocally
      ? store.invitations.map((i) => (i.inviteCode === res.updatedInvitation.inviteCode ? res.updatedInvitation : i))
      : [res.updatedInvitation, ...store.invitations];
    persistStore({ ...store, invitations: nextInvites });
    clearPendingB2bDeepLink();
    setDeepLinkLoaded(false);
    setAcceptCode('');
    setAcceptToken('');
    onNotify(
      decision === 'ACCEPT'
        ? b2bText(
            lang,
            `Submitted commercial KYC & accepted invite ${res.updatedInvitation.inviteCode}! Awaiting final approval from ${res.updatedInvitation.initiatorBusinessName}.`,
            `${res.updatedInvitation.initiatorBusinessName} के लिए KYC जमा कर आमंत्रण ${res.updatedInvitation.inviteCode} स्वीकार किया — अब उनकी अंतिम मंज़ूरी बाकी है।`
          )
        : b2bText(
            lang,
            `Declined invitation from ${res.updatedInvitation.initiatorBusinessName}.`,
            `${res.updatedInvitation.initiatorBusinessName} का आमंत्रण अस्वीकार किया गया।`
          )
    );
    return true;
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanCode = acceptCode.trim().toUpperCase();
    let targetInv = store.invitations.find((i) => i.inviteCode.toUpperCase() === cleanCode) ?? null;
    if (!targetInv && dataMode === 'LIVE') {
      const mod = await import('../../lib/storageB2bCommerceService');
      targetInv = await mod.fetchB2bInvitationByCode(cleanCode);
    }
    if (!targetInv) {
      setErrorMsg(
        b2bText(
          lang,
          `Invitation code "${cleanCode}" not found. Ask the sender to share a valid code.`,
          `आमंत्रण कोड "${cleanCode}" नहीं मिला। कृपया सही कोड जाँचें।`
        )
      );
      return;
    }
    if (acceptToken.trim().toUpperCase() !== targetInv.secureToken.toUpperCase()) {
      setErrorMsg(b2bText(lang, 'Security token does not match this invitation code.', 'सुरक्षा टोकन इस आमंत्रण कोड से मेल नहीं खाता।'));
      return;
    }
    if (targetInv.status !== 'PENDING_INVITEE') {
      setErrorMsg(b2bText(lang, `Invitation ${targetInv.inviteCode} is already ${targetInv.status}.`, `आमंत्रण ${targetInv.inviteCode} पहले ही ${targetInv.status} है।`));
      return;
    }
    setKycSubmitTarget(targetInv);
  };

  const handleKycModalSubmit = async (kyc: B2bCommercialKycProfile) => {
    if (!kycSubmitTarget) return;
    setKycSubmitting(true);
    try {
      const ok = await commitInvitationResponse(kycSubmitTarget, kycSubmitTarget.secureToken, 'ACCEPT', kyc);
      if (ok) setKycSubmitTarget(null);
    } finally {
      setKycSubmitting(false);
    }
  };

  const handleConfirmDeclineIncoming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineInviteTarget) return;
    const ok = await commitInvitationResponse(declineInviteTarget, declineInviteTarget.secureToken, 'REJECT', undefined, declineInviteReason);
    if (ok) { setDeclineInviteTarget(null); setDeclineInviteReason(''); }
  };

  const handleFinalApproval = async (inv: B2bBusinessInvitation, decision: 'APPROVE' | 'REJECT') => {
    setErrorMsg(null);
    const res = finalizeB2bConnectionApproval({
      invitation: inv, approverTenantId: user.tenantId, approverUid: user.uid, approverName: user.displayName,
      decision, existingConnections: store.connections
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode, actionLabelEn: decision === 'APPROVE' ? 'Connection Approval' : 'Connection Decline',
        actionLabelHinglish: decision === 'APPROVE' ? 'कनेक्शन मंज़ूरी' : 'कनेक्शन अस्वीकृति',
        onBannerChange: setCloudBanner,
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).commitB2bConnectionApprovalInFirestore({
          invitation: res.updatedInvitation, connection: res.connection, auditLog: res.auditLog
        })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    const nextInvites = store.invitations.map((i) => (i.inviteCode === inv.inviteCode ? res.updatedInvitation : i));
    const nextConnections = res.connection ? [res.connection, ...store.connections.filter((c) => c.id !== res.connection!.id)] : store.connections;
    persistStore({ invitations: nextInvites, connections: nextConnections, auditLogs: [res.auditLog, ...store.auditLogs] });
    if (decision === 'APPROVE' && res.connection && role === 'DISTRIBUTOR' && onRegisterApprovedRetailer) {
      onRegisterApprovedRetailer(buildRetailerMasterFromB2bConnection(res.connection, inv.responderKyc));
    }
    setKycReviewTarget(null);
    onNotify(
      decision === 'APPROVE'
        ? b2bText(
            lang,
            role === 'DISTRIBUTOR' && onRegisterApprovedRetailer
              ? 'Connection is now ACTIVE & retailer has been auto-registered in Masters!'
              : 'Two-party business connection is now ACTIVE!',
            role === 'DISTRIBUTOR' && onRegisterApprovedRetailer
              ? 'कनेक्शन सक्रिय हो गया और रिटेलर अपने-आप मास्टर्स में पंजीकृत हो गया!'
              : 'दोनों पक्षों की मंज़ूरी पूरी — बिज़नेस कनेक्शन सक्रिय हो गया!'
          )
        : b2bText(lang, 'Connection request declined.', 'कनेक्शन अनुरोध अस्वीकार किया गया।')
    );
  };

  const commitTermsUpdate = async () => {
    if (!editingTermsConn) return;
    setErrorMsg(null);
    const res = updateB2bConnectionCommercialTerms({
      connection: editingTermsConn,
      actorTenantId: user.tenantId,
      actorUid: user.uid,
      actorName: user.displayName,
      patch: {
        priceListName: termsPriceList,
        creditLimitINR: termsCredit,
        paymentTermsDays: termsDays,
        deliveryTerritory: termsTerritory,
        minOrderValueINR: termsMinOrder
      }
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: 'Commercial Terms Update',
        actionLabelHinglish: 'व्यापारिक शर्तें अपडेट',
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void commitTermsUpdate(); },
        runCloudWrite: async () =>
          (await import('../../lib/storageB2bCommerceService')).saveB2bConnectionUpdateInFirestore({
            connection: res.updatedConnection,
            auditLog: res.auditLog
          })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({
      ...store,
      connections: store.connections.map((c) => (c.id === res.updatedConnection.id ? res.updatedConnection : c)),
      auditLogs: [res.auditLog, ...store.auditLogs]
    });
    setEditingTermsConn(null);
    onNotify(b2bText(lang, 'Updated commercial terms & recorded in relationship history.', 'व्यापारिक शर्तें अपडेट होकर इतिहास में दर्ज हुईं।'));
  };
  const handleSaveTerms = (e: React.FormEvent) => { e.preventDefault(); void commitTermsUpdate(); };

  const commitStatusChange = async () => {
    if (!statusTarget) return;
    setErrorMsg(null);
    const res = transitionB2bConnectionStatus({
      connection: statusTarget.conn,
      actorTenantId: user.tenantId,
      actorUid: user.uid,
      actorName: user.displayName,
      nextStatus: statusTarget.nextStatus,
      reason: statusReason
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Connection Status (${res.updatedConnection.status})`,
        actionLabelHinglish: `कनेक्शन स्थिति (${res.updatedConnection.status})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void commitStatusChange(); },
        runCloudWrite: async () =>
          (await import('../../lib/storageB2bCommerceService')).saveB2bConnectionUpdateInFirestore({
            connection: res.updatedConnection,
            auditLog: res.auditLog
          })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({
      ...store,
      connections: store.connections.map((c) => (c.id === res.updatedConnection.id ? res.updatedConnection : c)),
      auditLogs: [res.auditLog, ...store.auditLogs]
    });
    setStatusTarget(null);
    setStatusReason('');
    onNotify(b2bText(lang, `Connection updated to ${res.updatedConnection.status}.`, `कनेक्शन स्थिति ${res.updatedConnection.status} हुई।`));
  };
  const handleConfirmStatusChange = (e: React.FormEvent) => { e.preventDefault(); void commitStatusChange(); };

  const handleMigrateLegacyLocalLive = async () => {
    setErrorMsg(null);
    setMigratingLegacy(true);
    try {
      const mod = await import('../../lib/storageB2bCommerceService');
      if (!mod.isB2bCloudLiveAvailable()) {
        setErrorMsg(b2bText(lang, 'Firebase Cloud is not connected right now — connect to internet first.', 'Firebase क्लाउड अभी जुड़ा नहीं है — पहले इंटरनेट जाँचें।'));
        return;
      }
      const { loadLocalB2bOrdersStore } = await import('../../lib/b2bOrdersFulfilmentEngine');
      const { loadLocalB2bFinanceStore } = await import('../../lib/b2bInvoicingAccountingEngine');
      const res = await mod.migrateLegacyLocalLiveB2bRecordsToCloud({
        connections: store.connections.filter((c) => c.dataMode === 'LIVE'),
        orders: loadLocalB2bOrdersStore('LIVE').orders.filter((o) => o.dataMode === 'LIVE'),
        invoices: loadLocalB2bFinanceStore('LIVE').invoices.filter((i) => i.dataMode === 'LIVE')
      });
      if (res.failedCount > 0) {
        setCloudBanner({ status: 'SYNC_FAILED', messageEn: `Migrated ${res.migratedCount}, failed ${res.failedCount}.`, messageHinglish: `${res.migratedCount} माइग्रेट हुए, ${res.failedCount} विफल।` });
        setErrorMsg(res.errors.join(' | '));
      } else {
        setCloudBanner({
          status: 'CLOUD_SYNCHRONISED',
          messageEn: res.migratedCount > 0 ? `Migrated ${res.migratedCount} legacy record(s) (${res.alreadyPresentCount} already synced).` : 'All local LIVE records are already present in cloud.',
          messageHinglish: res.migratedCount > 0 ? `${res.migratedCount} पुराने LIVE रिकॉर्ड क्लाउड में सुरक्षित भेजे गए।` : 'सभी स्थानीय LIVE रिकॉर्ड पहले से क्लाउड में मौजूद हैं।'
        });
        onNotify(b2bText(lang, `Migration complete (${res.migratedCount} uploaded, ${res.alreadyPresentCount} already synced).`, `माइग्रेशन पूरा (${res.migratedCount} भेजे गए)।`));
      }
    } finally {
      setMigratingLegacy(false);
    }
  };

  const partnerLabel =
    role === 'DISTRIBUTOR'
      ? b2bText(lang, 'Retailer / Kirana Shop', 'रिटेलर / किराना दुकान')
      : b2bText(lang, 'Distributor / Wholesaler', 'डिस्ट्रीब्यूटर / थोक विक्रेता');

  return (
    <div data-testid="b2b-connections-hub" data-b2b-role={role} className="min-w-0 max-w-full space-y-4 text-xs">
      {/* Header & Live vs Demo Distinction */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4 shadow-sm ${
          demoMode ? 'border-amber-400 bg-amber-50 text-amber-950' : 'border-indigo-300 bg-indigo-50/60 text-slate-900'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${demoMode ? 'bg-amber-500 text-slate-950' : 'bg-indigo-700 text-white'}`}>
            {demoMode ? <FlaskConical className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="b2b-hub-mode-badge"
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                  demoMode ? 'bg-amber-500 text-slate-950' : 'bg-emerald-700 text-white'
                }`}
              >
                {demoMode ? b2bText(lang, 'DEMO SANDBOX', 'डेमो सैंडबॉक्स') : b2bText(lang, 'LIVE B2B NETWORK', 'लाइव B2B नेटवर्क')}
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">
                {role === 'DISTRIBUTOR'
                  ? b2bText(lang, 'Distributor Trade Portal — Two-Way Retailer Connections', 'डिस्ट्रीब्यूटर ट्रेड पोर्टल — टू-वे रिटेलर कनेक्शन')
                  : b2bText(lang, 'Buy from Distributor — Two-Way Business Connections', 'डिस्ट्रीब्यूटर से खरीदें — टू-वे बिज़नेस कनेक्शन')}
              </h3>
            </div>
            <p className="text-[11px] font-semibold text-slate-700">
              {b2bText(
                lang,
                'Connect multiple distributors & retailers with expiring QR/WhatsApp invites, mandatory two-party approval & confidential pricing isolation.',
                'सुरक्षित QR/WhatsApp आमंत्रण और दोनों पक्षों की मंज़ूरी के साथ कई डिस्ट्रीब्यूटर व रिटेलर को सुरक्षित रूप से जोड़ें।'
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 font-extrabold">
          <span className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-indigo-900">
            {b2bText(lang, `Connected: ${myConnections.filter((c) => c.status === 'ACTIVE').length}`, `सक्रिय कनेक्शन: ${myConnections.filter((c) => c.status === 'ACTIVE').length}`)}
          </span>
        </div>
      </div>

      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? undefined} />
      {dataMode === 'LIVE' && (
        <div data-testid="b2b-legacy-migration-strip" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2 text-[11px]">
          <span className="font-semibold text-indigo-950">
            {b2bText(lang, 'Have pre-v81 local LIVE records? Upload them safely to Firebase Cloud (skips duplicates).', 'पुराने स्थानीय LIVE रिकॉर्ड हैं? बिना डुप्लिकेट के उन्हें सुरक्षित क्लाउड में भेजें।')}
          </span>
          <button
            type="button"
            data-testid="b2b-migrate-legacy-cloud-btn"
            disabled={migratingLegacy}
            onClick={() => void handleMigrateLegacyLocalLive()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-700 px-3 py-1 font-extrabold text-white disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{migratingLegacy ? b2bText(lang, 'Syncing...', 'भेज रहे हैं...') : b2bText(lang, 'Migrate Local → Cloud', 'स्थानीय → क्लाउड सिंक')}</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <p role="alert" data-testid="b2b-conn-error" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 font-bold text-rose-900 break-words whitespace-normal">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* Two-Way Incoming Invites Inbox */}
      {incomingInvitesForMe.length > 0 && (
        <div data-testid="b2b-incoming-invites-inbox" className="rounded-2xl border-2 border-indigo-400 bg-indigo-50 p-4 shadow-sm space-y-2.5">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-950">
            <Inbox className="h-4 w-4 text-indigo-700" />
            <span>
              {b2bText(lang, `Incoming Invitations from ${partnerLabel} (${incomingInvitesForMe.length})`, `${partnerLabel} से आए नए आमंत्रण (${incomingInvitesForMe.length})`)}
            </span>
          </p>
          {incomingInvitesForMe.map((inv) => (
            <div key={inv.inviteCode} data-testid={`b2b-incoming-invite-${inv.inviteCode}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-white p-3">
              <div>
                <p className="font-extrabold text-slate-900">{inv.initiatorBusinessName}</p>
                <p className="text-[11px] text-slate-600">
                  {inv.inviteCode} • {inv.initiatorCity || 'India'} {inv.initiatorGstin ? `• GSTIN ${inv.initiatorGstin}` : ''} • {b2bText(lang, 'Expires:', 'वैधता:')} {inv.expiresAtIso}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid={`b2b-inbox-accept-${inv.inviteCode}`}
                  onClick={() => setKycSubmitTarget(inv)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{b2bText(lang, 'Fill KYC & Accept', 'KYC भरें व स्वीकार करें')}</span>
                </button>
                <button
                  type="button"
                  data-testid={`b2b-inbox-decline-${inv.inviteCode}`}
                  onClick={() => setDeclineInviteTarget(inv)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 font-bold text-rose-800"
                >
                  <XCircle className="h-4 w-4" />
                  <span>{b2bText(lang, 'Decline', 'अस्वीकार')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pending Two-Party Final Approvals */}
      {awaitingMyFinalApproval.length > 0 && (
        <div data-testid="b2b-pending-approvals-card" className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 shadow-sm space-y-2.5">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-950">
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
            <span>
              {b2bText(
                lang,
                `Action Needed: Approve Connected ${partnerLabel} (${awaitingMyFinalApproval.length})`,
                `मंज़ूरी बाकी: नए ${partnerLabel} कनेक्शन की पुष्टि करें (${awaitingMyFinalApproval.length})`
              )}
            </span>
          </p>
          {awaitingMyFinalApproval.map((inv) => (
            <div key={inv.inviteCode} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white p-3">
              <div>
                <p className="font-extrabold text-slate-900">{inv.responderBusinessName}</p>
                <p className="text-[11px] text-slate-600">
                  {inv.inviteCode} • {inv.responderCity || 'India'} {inv.responderGstin ? `• GSTIN ${inv.responderGstin}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                {inv.responderKyc && (
                  <button
                    type="button"
                    data-testid={`b2b-review-kyc-invite-${inv.inviteCode}`}
                    onClick={() => setKycReviewTarget({ title: `${inv.responderBusinessName} — ${inv.inviteCode}`, kyc: inv.responderKyc!, pendingInv: inv })}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 font-extrabold text-indigo-900"
                  >
                    <FileText className="h-4 w-4" />
                    <span>{b2bText(lang, `Review KYC (${inv.responderKyc.documents.length} Docs)`, `KYC देखें (${inv.responderKyc.documents.length} दस्तावेज़)`)}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid={`b2b-approve-invite-${inv.inviteCode}`}
                  onClick={() => void handleFinalApproval(inv, 'APPROVE')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{b2bText(lang, 'Approve Connection', 'कनेक्शन मंज़ूर करें')}</span>
                </button>
                <button
                  type="button"
                  data-testid={`b2b-reject-invite-${inv.inviteCode}`}
                  onClick={() => void handleFinalApproval(inv, 'REJECT')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-800"
                >
                  <XCircle className="h-4 w-4" />
                  <span>{b2bText(lang, 'Decline', 'अस्वीकार')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Two-Column Action Cards: 1. Send Invitation | 2. Accept Incoming Invitation */}
      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(e) => void handleCreateInvite(e)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <UserPlus className="h-4 w-4 text-indigo-700" />
            <span>{b2bText(lang, `Invite a ${partnerLabel}`, `नया ${partnerLabel} आमंत्रित करें`)}</span>
          </h4>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              data-testid="b2b-invite-target-name"
              value={targetHint}
              onChange={(e) => setTargetHint(e.target.value)}
              placeholder={b2bText(lang, `${partnerLabel} name (optional)`, `${partnerLabel} का नाम (वैकल्पिक)`)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base"
            />
            <input
              type="tel"
              data-testid="b2b-invite-target-phone"
              value={targetPhone}
              onChange={(e) => setTargetPhone(e.target.value)}
              placeholder={b2bText(lang, 'WhatsApp mobile (optional)', 'WhatsApp नंबर (वैकल्पिक)')}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base"
            />
            <input
              type="email"
              data-testid="b2b-invite-target-email"
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              placeholder={b2bText(lang, `${partnerLabel} login email (shows directly in their Inbox)`, `${partnerLabel} ईमेल (उनके इनबॉक्स में सीधे दिखेगा)`)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base sm:col-span-2"
            />
            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
              <p className="text-[11px] font-extrabold text-slate-800">
                {b2bText(lang, 'Ask Invitee for Commercial Registration & KYC Documents:', 'पंजीकरण हेतु आवश्यक कमर्शियल जानकारी व दस्तावेज़:')}
              </p>
              <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-700">
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={reqPan} onChange={(e) => setReqPan(e.target.checked)} /><span>{b2bText(lang, 'PAN No. & Photo', 'PAN नंबर व फोटो')}</span></label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={reqGst} onChange={(e) => setReqGst(e.target.checked)} /><span>{b2bText(lang, 'GSTIN & Certificate', 'GSTIN व सर्टिफ़िकेट')}</span></label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={reqBank} onChange={(e) => setReqBank(e.target.checked)} /><span>{b2bText(lang, 'Bank A/C & Cheque', 'बैंक खाता व चेक')}</span></label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={reqLicence} onChange={(e) => setReqLicence(e.target.checked)} /><span>{b2bText(lang, 'Shop / FSSAI Licence', 'दुकान / FSSAI लाइसेंस')}</span></label>
              </div>
              <input
                type="text"
                value={extraDocsNote}
                onChange={(e) => setExtraDocsNote(e.target.value)}
                placeholder={b2bText(lang, 'Any other document note (optional, e.g. Drug Licence / Cancelled Cheque)', 'अन्य दस्तावेज़ निर्देश (वैकल्पिक)')}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-[11px]"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 font-bold text-slate-700">
              <span>{b2bText(lang, 'Valid for (days):', 'वैधता (दिन):')}</span>
              <input
                type="number"
                min={1}
                max={30}
                value={expiryDays}
                onChange={(e) => setExpiryDays(Math.max(1, Math.min(30, Number(e.target.value) || 7)))}
                className="min-h-[44px] w-20 rounded-xl border border-slate-300 px-2.5 text-base font-bold"
              />
            </label>
            <button
              type="submit"
              data-testid="b2b-create-invite-btn"
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-800"
            >
              <QrCode className="h-4 w-4" />
              <span>{b2bText(lang, 'Generate Invite, QR & WhatsApp', 'आमंत्रण, QR व WhatsApp बनाएँ')}</span>
            </button>
          </div>

          {mySentInvites.slice(0, 3).map((inv) => {
            const links = buildB2bInviteShareLinks(inv, lang);
            return (
              <div key={inv.inviteCode} data-testid={`b2b-sent-invite-${inv.inviteCode}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-extrabold text-slate-900">{inv.inviteCode}</p>
                    <p className="font-mono text-[10px] text-slate-600">
                      {b2bText(lang, 'Token:', 'टोकन:')} {inv.secureToken} • {b2bText(lang, 'Expires:', 'वैधता:')} {inv.expiresAtIso}
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-indigo-900">
                    {inv.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        void navigator.clipboard.writeText(`Code: ${inv.inviteCode} | Token: ${inv.secureToken} | Link: ${links.inviteUrl}`);
                        onNotify(b2bText(lang, 'Copied invite code & security token.', 'आमंत्रण कोड व टोकन कॉपी हो गया।'));
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1 font-bold text-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Copy', 'कॉपी')}</span>
                  </button>
                  <a
                    href={links.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1 font-extrabold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleGenerateQr(inv)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 font-bold text-indigo-900"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>QR</span>
                  </button>
                </div>
                {qrInviteCode === inv.inviteCode && qrDataUrl && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
                    <img src={qrDataUrl} alt={inv.inviteCode} className="h-24 w-24 rounded-lg border border-slate-100" />
                    <p className="text-[11px] font-semibold text-slate-600">
                      {b2bText(lang, 'Show this QR code to scan or share the WhatsApp link above.', 'यह QR कोड स्कैन करवाएँ या ऊपर WhatsApp लिंक भेजें।')}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </form>

        <form onSubmit={(e) => void handleAcceptInvite(e)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Link2 className="h-4 w-4 text-emerald-700" />
            <span>{b2bText(lang, `Accept an Invitation from a ${partnerLabel}`, `${partnerLabel} का आमंत्रण स्वीकार करें`)}</span>
          </h4>
          <p className="text-[11px] text-slate-600">
            {b2bText(
              lang,
              'Enter the Invite Code and Security Token shared via WhatsApp or QR. Both businesses must approve before trading starts.',
              'WhatsApp या QR से मिला आमंत्रण कोड और सुरक्षा टोकन डालें। दोनों पक्षों की मंज़ूरी के बाद व्यापार शुरू होगा।'
            )}
          </p>
          {deepLinkLoaded && (
            <p data-testid="b2b-deeplink-prefilled-banner" className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-900">
              {b2bText(lang, 'Invite link detected & auto-filled! Tap below to complete KYC & submit.', 'आमंत्रण लिंक अपने-आप भर गया है! KYC पूरा करने के लिए नीचे दबाएँ।')}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              data-testid="b2b-accept-code-input"
              value={acceptCode}
              onChange={(e) => setAcceptCode(e.target.value.toUpperCase())}
              placeholder="B2B-DIST-XXXXXX"
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-base uppercase"
            />
            <input
              type="text"
              data-testid="b2b-accept-token-input"
              value={acceptToken}
              onChange={(e) => setAcceptToken(e.target.value.toUpperCase())}
              placeholder={b2bText(lang, 'Security Token', 'सुरक्षा टोकन')}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-base uppercase"
            />
          </div>
          <button
            type="submit"
            data-testid="b2b-accept-invite-btn"
            disabled={!acceptCode.trim() || !acceptToken.trim()}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-40"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{b2bText(lang, 'Verify & Submit Acceptance', 'सत्यापित करें और स्वीकार करें')}</span>
          </button>
        </form>
      </div>

      {/* Connected Business Partners List */}
      <div data-testid="b2b-active-connections-list" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Building2 className="h-4 w-4 text-indigo-700" />
          <span>
            {role === 'DISTRIBUTOR'
              ? b2bText(lang, `Connected Retailers (${myConnections.length})`, `जुड़े हुए रिटेलर (${myConnections.length})`)
              : b2bText(lang, `Connected Distributors (${myConnections.length})`, `जुड़े हुए डिस्ट्रीब्यूटर (${myConnections.length})`)}
          </span>
        </h4>

        {myConnections.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center font-semibold text-slate-500">
            {b2bText(
              lang,
              'No connected business partners yet. Send an invitation or enter an invite code above to link securely.',
              'अभी कोई जुड़ा हुआ बिज़नेस पार्टनर नहीं है। सुरक्षित रूप से जुड़ने के लिए ऊपर आमंत्रण भेजें या कोड डालें।'
            )}
          </p>
        ) : (
          <div className="space-y-3">
            {myConnections.map((conn) => {
              const partnerName = role === 'DISTRIBUTOR' ? conn.retailerBusinessName : conn.distributorBusinessName;
              const partnerCity = role === 'DISTRIBUTOR' ? conn.retailerCity : conn.distributorCity;
              const partnerGstin = role === 'DISTRIBUTOR' ? conn.retailerGstin : conn.distributorGstin;
              return (
                <div key={conn.id} data-testid={`b2b-conn-card-${conn.id}`} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{partnerName}</p>
                      <p className="text-[11px] text-slate-600">
                        {partnerCity || 'India'} {partnerGstin ? `• GSTIN ${partnerGstin}` : ''} • {conn.terms.deliveryTerritory}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                        conn.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-900'
                          : conn.status === 'SUSPENDED'
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-rose-100 text-rose-900'
                      }`}
                    >
                      {conn.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
                    <div className="rounded-xl bg-white border border-slate-200 p-2">
                      <span className="text-slate-500">{b2bText(lang, 'Price List', 'प्राइस लिस्ट')}</span>
                      <p className="font-extrabold text-slate-900 truncate">{conn.terms.priceListName}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2">
                      <span className="text-slate-500">{b2bText(lang, 'Credit Limit', 'क्रेडिट सीमा')}</span>
                      <p className="font-extrabold text-emerald-800">{formatINR(conn.terms.creditLimitINR)}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2">
                      <span className="text-slate-500">{b2bText(lang, 'Payment Terms', 'भुगतान अवधि')}</span>
                      <p className="font-extrabold text-slate-900">{conn.terms.paymentTermsDays}d</p>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2">
                      <span className="text-slate-500">{b2bText(lang, 'Min Order', 'न्यूनतम ऑर्डर')}</span>
                      <p className="font-extrabold text-slate-900">{formatINR(conn.terms.minOrderValueINR)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(conn.retailerKyc || conn.distributorKyc) && (
                    <button
                      type="button"
                      data-testid={`b2b-conn-view-kyc-${conn.id}`}
                      onClick={() => setKycReviewTarget({ title: role === 'DISTRIBUTOR' ? conn.retailerBusinessName : conn.distributorBusinessName, kyc: (conn.retailerKyc || conn.distributorKyc)! })}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 font-bold text-indigo-900"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{b2bText(lang, 'View KYC', 'KYC देखें')}</span>
                    </button>
                  )}
                  {role === 'DISTRIBUTOR' && conn.status !== 'TERMINATED' && (
                      <button
                        type="button"
                        data-testid={`b2b-edit-terms-${conn.id}`}
                        onClick={() => {
                          setEditingTermsConn(conn);
                          setTermsPriceList(conn.terms.priceListName);
                          setTermsCredit(conn.terms.creditLimitINR);
                          setTermsDays(conn.terms.paymentTermsDays);
                          setTermsTerritory(conn.terms.deliveryTerritory);
                          setTermsMinOrder(conn.terms.minOrderValueINR);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 font-bold text-indigo-900"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Edit Credit & Terms', 'क्रेडिट व शर्तें बदलें')}</span>
                      </button>
                    )}
                    {conn.status === 'ACTIVE' && (
                      <button
                        type="button"
                        data-testid={`b2b-suspend-btn-${conn.id}`}
                        onClick={() => { setStatusTarget({ conn, nextStatus: 'SUSPENDED' }); setStatusReason(''); }}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 font-bold text-amber-950"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Suspend', 'निलंबित करें')}</span>
                      </button>
                    )}
                    {conn.status === 'SUSPENDED' && (
                      <button
                        type="button"
                        data-testid={`b2b-reactivate-btn-${conn.id}`}
                        onClick={() => { setStatusTarget({ conn, nextStatus: 'ACTIVE' }); setStatusReason(''); }}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 font-extrabold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Reactivate', 'दोबारा चालू करें')}</span>
                      </button>
                    )}
                    {conn.status !== 'TERMINATED' && (
                      <button
                        type="button"
                        data-testid={`b2b-terminate-btn-${conn.id}`}
                        onClick={() => { setStatusTarget({ conn, nextStatus: 'TERMINATED' }); setStatusReason(''); }}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-800"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>{b2bText(lang, 'Terminate', 'समाप्त करें')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`b2b-history-btn-${conn.id}`}
                      onClick={() => setHistoryConnId((cur) => (cur === conn.id ? null : conn.id))}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>{b2bText(lang, `History (${conn.history.length})`, `इतिहास (${conn.history.length})`)}</span>
                    </button>
                  </div>

                  {historyConnId === conn.id && (
                    <div data-testid={`b2b-history-panel-${conn.id}`} className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                      {conn.history.map((h) => (
                        <p key={h.id} className="text-[11px] text-slate-700">
                          <span className="font-mono text-[10px] text-slate-500">{h.timestampIst.slice(0, 16).replace('T', ' ')}</span>{' '}
                          <strong>{h.actorName}:</strong> {h.summary} {h.reason ? `(${h.reason})` : ''}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Commercial Terms Modal (Distributor Only) */}
      <B2bHistoricalRequestsPanel tenantId={user.tenantId} invitations={store.invitations} auditLogs={store.auditLogs} lang={lang} onInspectKyc={(title, kyc, pendingInv) => setKycReviewTarget({ title, kyc, pendingInv })} />

      {editingTermsConn && (
        <div role="dialog" aria-modal="true" data-testid="b2b-edit-terms-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleSaveTerms} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-slate-900">
              {b2bText(lang, `Commercial Terms — ${editingTermsConn.retailerBusinessName}`, `व्यापारिक शर्तें — ${editingTermsConn.retailerBusinessName}`)}
            </h4>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">{b2bText(lang, 'Price List Name', 'प्राइस लिस्ट नाम')}</span>
              <input type="text" value={termsPriceList} onChange={(e) => setTermsPriceList(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Credit Limit (₹)', 'क्रेडिट सीमा (₹)')}</span>
                <input type="number" min={0} value={termsCredit} onChange={(e) => setTermsCredit(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Payment Days', 'भुगतान दिन')}</span>
                <input type="number" min={0} max={180} value={termsDays} onChange={(e) => setTermsDays(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Delivery Route', 'डिलीवरी रूट')}</span>
                <input type="text" value={termsTerritory} onChange={(e) => setTermsTerritory(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Min Order (₹)', 'न्यूनतम ऑर्डर (₹)')}</span>
                <input type="number" min={0} value={termsMinOrder} onChange={(e) => setTermsMinOrder(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingTermsConn(null)} className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" data-testid="b2b-save-terms-btn" className="min-h-[48px] rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Save Terms', 'शर्तें सेव करें')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Safe Confirmation Modal for Suspend / Terminate / Reactivate */}
      {statusTarget && (
        <div role="dialog" aria-modal="true" data-testid="b2b-status-confirm-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleConfirmStatusChange} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-rose-900">
              {b2bText(
                lang,
                `Change Connection Status to ${statusTarget.nextStatus}?`,
                `कनेक्शन स्थिति ${statusTarget.nextStatus} में बदलें?`
              )}
            </h4>
            <p className="text-slate-600">
              {b2bText(
                lang,
                'Past invoices and ledgers stay safely preserved. Enter a mandatory reason (minimum 5 characters) for the relationship history.',
                'पुराने बिल और बही-खाता सुरक्षित रहेंगे। इतिहास में दर्ज करने के लिए कारण लिखें (कम से कम 5 अक्षर)।'
              )}
            </p>
            <input
              type="text"
              data-testid="b2b-status-reason-input"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder={b2bText(lang, 'Reason (min 5 chars)...', 'कारण लिखें (कम से कम 5 अक्षर)...')}
              className="min-h-[44px] w-full rounded-xl border-2 border-slate-300 px-3 text-base"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStatusTarget(null)} className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" data-testid="b2b-status-confirm-btn" className="min-h-[48px] rounded-xl bg-rose-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Confirm Change', 'बदलाव की पुष्टि करें')}
              </button>
            </div>
          </form>
        </div>
      )}
      {kycSubmitTarget && (
        <B2bKycOnboardingModal
          mode="SUBMIT"
          invitation={kycSubmitTarget}
          user={user}
          defaultFirmName={businessName}
          defaultGstin={businessGstin}
          defaultCity={businessCity}
          defaultPhone={businessPhone}
          lang={lang}
          submitting={kycSubmitting}
          onSubmitKyc={handleKycModalSubmit}
          onClose={() => setKycSubmitTarget(null)}
        />
      )}

      {kycReviewTarget && (
        <B2bKycOnboardingModal
          mode="REVIEW"
          title={kycReviewTarget.title}
          kyc={kycReviewTarget.kyc}
          lang={lang}
          canApprove={Boolean(kycReviewTarget.pendingInv)}
          onApprove={kycReviewTarget.pendingInv ? () => { void handleFinalApproval(kycReviewTarget.pendingInv!, 'APPROVE'); } : undefined}
          onDecline={kycReviewTarget.pendingInv ? () => { void handleFinalApproval(kycReviewTarget.pendingInv!, 'REJECT'); } : undefined}
          onClose={() => setKycReviewTarget(null)}
        />
      )}

      <B2bInvitesAndKycRepoPanel role={role} user={user} dataMode={dataMode} invitations={store.invitations} connections={store.connections} lang={lang} onNotify={onNotify} />

      {declineInviteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={(e) => void handleConfirmDeclineIncoming(e)} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900">
              {b2bText(lang, `Decline Invitation from ${declineInviteTarget.initiatorBusinessName}`, `${declineInviteTarget.initiatorBusinessName} का आमंत्रण अस्वीकार करें`)}
            </h3>
            <input
              type="text"
              data-testid="b2b-decline-reason-input"
              value={declineInviteReason}
              onChange={(e) => setDeclineInviteReason(e.target.value)}
              placeholder={b2bText(lang, 'Optional reason for declining', 'अस्वीकार करने का कारण (वैकल्पिक)')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeclineInviteTarget(null)} className="min-h-[44px] rounded-xl border border-slate-300 px-4 font-bold">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" data-testid="b2b-confirm-decline-btn" className="min-h-[44px] rounded-xl bg-rose-700 px-4 font-extrabold text-white">
                {b2bText(lang, 'Confirm Decline', 'अस्वीकार पक्का करें')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
