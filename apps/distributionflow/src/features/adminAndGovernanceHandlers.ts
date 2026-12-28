import {
  ExceptionPolicyMap, ExceptionRecord, LicenseKey, OfflineOrderItem,
  PlatformCommercialConfig, PrincipalAuthRequest, SaasBillingInvoice,
  SupportTicketCategory, SupportTicketPriority, TenantInvite, TenantOrganisation,
  SaasFeatureFlag, UserProfile, VendorChangeLog, VendorLead, VendorMember, VendorSupportTicket
} from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { generateDocumentId } from '../lib/idGenerator';
import { isOwnerLevelRole } from '../lib/rbac';
import {createLicenseKeyInFirestore, createSaasBillingInvoiceInFirestore, createTenantInviteInFirestore, redeemLicenseKeyInFirestore, reviewPrincipalAuthRequestInFirestore, revokeLicenseKeyInFirestore, revokeTenantInviteInFirestore, savePlatformConfigInFirestore, submitPrincipalAuthRequestInFirestore, updateTeamMemberInFirestore, updateTenantOrganisationInFirestore, upsertVendorLeadInFirestore, upsertVendorChangeLogInFirestore, upsertVendorMemberInFirestore, upsertVendorTicketInFirestore} from '../lib/storageService';
import {
  adjustConflictOrderQty,
  enqueueOfflineOrderIdempotent,
  getOfflineOrderIdempotencyId,
  removeOfflineOrderItem,
  syncOfflineOrdersWithStockCheck
} from '../lib/offlineOrderSyncEngine';
import {SetupWizardStepId} from '../lib/setupWizardEngine';
import { downloadLocalCsvBackup, downloadLocalJsonBackup } from '../lib/localBackupEngine';
import { setPracticeModeEnabled, wipePracticeModeData } from '../lib/practiceModeEngine';
import { computeExtendedExpiry, validateLicenseKey } from '../lib/ownerConsoleEngine';
import type { AppHandlerContext } from './appHandlerContext';
import type { DataHealthFixAction } from '../lib/dataHealthEngine';
import { getIstDateIso } from '../lib/istDate';

export function createAdminAndGovernanceHandlers(ctx: AppHandlerContext) {
  const {
    user,
    sellerBranch,
    activeCompanyTitle,
    liveTenantUsage,
    effectiveOnline,
    setActiveTab,
    setStatusBanner,
    setCrudModal,
    setEditingBranch,
    setEditingRetailer,
    setBulkImportKind,
    setSyncError,
    setShowSetupWizard,
    setPracticeMode,
    offlineQueue,
    setOfflineQueue,
    pushAudit,
    branches,
    principals,
    retailers,
    setRetailers,
    products,
    batches,
    setBatches,
    schemes,
    purchaseOrders,
    salesOrders,
    setSalesOrders,
    estimates,
    invoices,
    setInvoices,
    creditNotes,
    payments,
    setPayments,
    purchaseInvoices,
    debitNotes,
    supplierPayments,
    expenses,
    manualJournals,
    bankReconciliations,
    dayCloses,
    beats,
    customReports,
    attendance,
    targets,
    visits,
    deliveries,
    claims,
    setClaims,
    principalAuthRequests,
    setPrincipalAuthRequests,
    auditLogs,
    exceptions,
    saveExceptionPolicies,
    saveExceptionRecord,
    setOrganisations,
    currentTenantOrg,
    setCurrentTenantOrg,
    licenseKeys,
    setLicenseKeys,
    setSaasBillingInvoices,
    setVendorLeads,
    vendorTickets,
    setVendorTickets,
    setVendorTeam,
    setVendorChangeLogs,
    mySupportTickets,
    setMySupportTickets,
    setPlatformConfig,
    setTeamMembers,
    setInvites,
    companySettings,
    liveCloud,
    commitAtomic,
    syncDoc,
    resetPracticeSampleData
  } = ctx;

  const handleUpdateTeamMember = async (member: UserProfile) => {
    setTeamMembers((prev) => prev.map((m) => (m.uid === member.uid ? member : m)));
    if (liveCloud) {
      const res = await updateTeamMemberInFirestore(user.tenantId, member);
      if (!res.ok) {
        setSyncError(`Failed to update team member: ${res.error || 'Permission denied'}`);
      }
    }
    pushAudit(
      'TEAM_MEMBER_UPDATED',
      'user',
      member.uid,
      `Updated ${member.displayName}: role=${member.role}, active=${member.active}`
    );
  };

  const handleOwnerUpdateTenant = async (org: TenantOrganisation) => {
    setOrganisations((prev) => {
      const exists = prev.some((o) => o.tenantId === org.tenantId);
      return exists ? prev.map((o) => (o.tenantId === org.tenantId ? org : o)) : [org, ...prev];
    });
    if (org.tenantId === user.tenantId) {
      setCurrentTenantOrg(org);
    }
    if (liveCloud) {
      const res = await updateTenantOrganisationInFirestore(org);
      if (!res.ok) setSyncError(`Failed to update tenant ${org.tenantId}: ${res.error || 'Permission denied'}`);
    }
    pushAudit(
      'OWNER_TENANT_UPDATED',
      'tenant',
      org.tenantId,
      `Owner Console updated ${org.companyName}: plan=${org.planId}, status=${org.status}`
    );
  };

  const handleOwnerCreateLicenseKey = async (key: LicenseKey) => {
    setLicenseKeys((prev) => [key, ...prev]);
    if (liveCloud) {
      const res = await createLicenseKeyInFirestore(key);
      if (!res.ok) setSyncError(`Failed to save license key: ${res.error || 'Permission denied'}`);
    }
    pushAudit('LICENSE_KEY_MINTED', 'license_key', key.keyCode, `Minted ${key.keyCode} (${key.planId}, ${key.durationDays}d)`);
  };

  const handleOwnerRevokeLicenseKey = async (keyCode: string) => {
    setLicenseKeys((prev) => prev.map((k) => (k.keyCode === keyCode ? { ...k, active: false } : k)));
    if (liveCloud) {
      const res = await revokeLicenseKeyInFirestore(keyCode);
      if (!res.ok) setSyncError(`Failed to revoke license key: ${res.error || 'Permission denied'}`);
    }
    pushAudit('LICENSE_KEY_REVOKED', 'license_key', keyCode, `Revoked license key ${keyCode}`);
    setStatusBanner(`License key ${keyCode} revoked.`);
  };

  const handleOwnerRecordSaasBilling = async (inv: SaasBillingInvoice) => {
    setSaasBillingInvoices((prev) => [inv, ...prev]);
    if (liveCloud) {
      const res = await createSaasBillingInvoiceInFirestore(inv);
      if (!res.ok) setSyncError(`Failed to save SaaS receipt: ${res.error || 'Permission denied'}`);
    }
    pushAudit('SAAS_REVENUE_RECORDED', 'subscription_invoice', inv.id, `Recorded ${inv.invoiceNumber} (${formatINR(inv.totalAmountINR)}) from ${inv.companyName}`);
  };

  const handleOwnerSavePlatformConfig = async (cfg: PlatformCommercialConfig) => {
    setPlatformConfig(cfg);
    if (liveCloud) {
      const res = await savePlatformConfigInFirestore(cfg);
      if (!res.ok) setSyncError(`Failed to save platform settings: ${res.error || 'Permission denied'}`);
    }
    pushAudit('PLATFORM_CONFIG_UPDATED', 'saas_config', 'global', `Updated global platform controls (signups=${cfg.allowPublicSignups}, maintenance=${cfg.maintenanceMode})`);
  };

  const handleSaveVendorLead = async (lead: VendorLead) => {
    setVendorLeads((prev) => {
      const exists = prev.some((l) => l.id === lead.id);
      return exists ? prev.map((l) => (l.id === lead.id ? lead : l)) : [lead, ...prev];
    });
    if (liveCloud) {
      const res = await upsertVendorLeadInFirestore(lead);
      if (!res.ok) setSyncError(`Failed to save vendor lead: ${res.error}`);
    }
  };

  const handleSaveVendorTicket = async (ticket: VendorSupportTicket) => {
    setVendorTickets((prev) => {
      const exists = prev.some((t) => t.id === ticket.id);
      return exists ? prev.map((t) => (t.id === ticket.id ? ticket : t)) : [ticket, ...prev];
    });
    if (liveCloud) {
      const res = await upsertVendorTicketInFirestore(ticket);
      if (!res.ok) setSyncError(`Failed to save support ticket: ${res.error}`);
    }
  };

  const handleSaveVendorMember = async (member: VendorMember) => {
    setVendorTeam((prev) => {
      const exists = prev.some((m) => m.id === member.id);
      return exists ? prev.map((m) => (m.id === member.id ? member : m)) : [...prev, member];
    });
    if (liveCloud) {
      const res = await upsertVendorMemberInFirestore(member);
      if (!res.ok) setSyncError(`Failed to save vendor staff: ${res.error}`);
    }
  };

  const handleRecordVendorChangeLog = async (log: VendorChangeLog) => {
    setVendorChangeLogs((prev) => [log, ...prev]);
    if (liveCloud) {
      const res = await upsertVendorChangeLogInFirestore(log);
      if (!res.ok) setSyncError(res.error ?? 'Failed to save vendor change log.');
    }
  };

  const handleCustomerRaiseSupportTicket = async (input: {
    category: SupportTicketCategory;
    priority: SupportTicketPriority;
    subject: string;
    reporterPhone?: string;
    requestType?: 'SUPPORT' | 'MODULE_ENABLE_REQUEST';
    requestedFeature?: SaasFeatureFlag;
    requestedModuleTitle?: string;
  }) => {
    const today = getIstDateIso();
    const ticket: VendorSupportTicket = {
      id: generateDocumentId('vtkt'),
      ticketNumber: `SUP/26-27/${String(mySupportTickets.length + vendorTickets.length + 1).padStart(3, '0')}`,
      tenantId: user.tenantId,
      companyName: activeCompanyTitle,
      reporterName: user.displayName,
      reporterPhone: input.reporterPhone,
      category: input.category,
      priority: input.priority,
      status: 'OPEN',
      subject: input.subject,
      assignedTo: 'Support Queue',
      createdAt: today,
      updatedAt: today
    };
    setMySupportTickets((prev) => [ticket, ...prev]);
    if (liveCloud) {
      const res = await upsertVendorTicketInFirestore(ticket);
      if (!res.ok) {
        setSyncError(`Failed to submit support ticket: ${res.error}`);
      }
    }
    pushAudit('SUPPORT_TICKET_RAISED', 'support_ticket', ticket.id, `Submitted support ticket ${ticket.ticketNumber}: ${ticket.subject}`);
    setStatusBanner(`Support ticket ${ticket.ticketNumber} submitted to DistributionFlow Support Desk.`);
  };

  const handleRedeemLicenseKey = async (keyCode: string): Promise<{ ok: boolean; message: string }> => {
    const cleanCode = keyCode.trim().toUpperCase();
    if (liveCloud) {
      const res = await redeemLicenseKeyInFirestore(
        user.tenantId,
        user.email,
        cleanCode,
        currentTenantOrg?.licenseExpiresAt ?? currentTenantOrg?.trialEndsAt
      );
      if (!res.ok) {
        return { ok: false, message: res.error || 'Invalid or already used license key.' };
      }
      pushAudit('LICENSE_KEY_REDEEMED', 'license_key', cleanCode, `Activated ${res.planId} plan until ${res.newExpiry}`);
      setStatusBanner(`License activated! Plan upgraded to ${res.planId} (valid until ${res.newExpiry}).`);
      return { ok: true, message: `Activated ${res.planId} plan — valid until ${res.newExpiry}.` };
    }

    // Demo Mode local redemption
    const found = licenseKeys.find((k) => k.keyCode === cleanCode);
    const check = validateLicenseKey(found);
    if (!check.valid || !found) {
      return { ok: false, message: check.reason || 'Key not found. Generate one in Owner Console -> License Key Studio first!' };
    }
    const newExpiry = computeExtendedExpiry(
      currentTenantOrg?.licenseExpiresAt ?? currentTenantOrg?.trialEndsAt,
      found.durationDays
    );
    setLicenseKeys((prev) =>
      prev.map((k) =>
        k.keyCode === cleanCode
          ? { ...k, active: false, redeemedByTenantId: user.tenantId, redeemedByEmail: user.email, redeemedAt: new Date().toISOString() }
          : k
      )
    );
    const updatedOrg: TenantOrganisation = {
      ...(currentTenantOrg ?? {
        tenantId: user.tenantId,
        companyName: activeCompanyTitle,
        gstin: companySettings.gstin,
        stateCode: companySettings.stateCode,
        ownerEmail: user.email,
        activeUsersCount: liveTenantUsage.activeUsers,
        warehousesCount: liveTenantUsage.warehouses,
        monthlyInvoicesCount: liveTenantUsage.monthlyInvoices,
        createdAt: getIstDateIso()
      }),
      planId: found.planId,
      status: 'ACTIVE',
      licenseExpiresAt: newExpiry,
      activeLicenseKey: cleanCode,
      suspendedReason: ''
    };
    setCurrentTenantOrg(updatedOrg);
    setOrganisations((prev) => prev.map((o) => (o.tenantId === updatedOrg.tenantId ? updatedOrg : o)));
    pushAudit('LICENSE_KEY_REDEEMED', 'license_key', cleanCode, `Activated ${found.planId} plan until ${newExpiry}`);
    return { ok: true, message: `Activated ${found.planId} plan — valid until ${newExpiry}.` };
  };

  const handleCreateInvite = async (invite: TenantInvite) => {
    setInvites((prev) => [invite, ...prev]);
    if (liveCloud) {
      const res = await createTenantInviteInFirestore(invite);
      if (!res.ok) {
        setSyncError(`Failed to save invite code to cloud: ${res.error || 'Permission denied'}`);
      }
    }
    pushAudit('STAFF_INVITE_CREATED', 'invite', invite.code, `Generated invite ${invite.code} for role ${invite.role}`);
  };

  const handleRevokeInvite = async (code: string) => {
    setInvites((prev) => prev.map((i) => (i.code === code ? { ...i, active: false } : i)));
    if (liveCloud) {
      const res = await revokeTenantInviteInFirestore(code);
      if (!res.ok) {
        setSyncError(`Failed to revoke invite code: ${res.error || 'Permission denied'}`);
      }
    }
    pushAudit('STAFF_INVITE_REVOKED', 'invite', code, `Revoked staff invite ${code}`);
    setStatusBanner(`Invite code ${code} revoked.`);
  };

  const handleSubmitPrincipalAuthRequest = (principalId: string) => {
    const existing = principalAuthRequests.find((r) => r.principalId === principalId && r.status === 'PENDING');
    if (existing) {
      setStatusBanner('An authorization request for this Principal is already PENDING review.');
      return;
    }
    const nowIso = new Date().toISOString();
    const req: PrincipalAuthRequest = {
      id: `${principalId}_${user.tenantId}`,
      tenantId: user.tenantId,
      principalId,
      distributorName: activeCompanyTitle,
      gstin: companySettings.gstin,
      requestedByUid: user.uid,
      requestedByName: user.displayName,
      status: 'PENDING',
      requestedAt: nowIso,
      approvalHistory: [{ status: 'PENDING', actorName: user.displayName, timestamp: nowIso }]
    };
    setPrincipalAuthRequests((prev) => [req, ...prev]);
    if (liveCloud) {
      void submitPrincipalAuthRequestInFirestore(req).then((res) => {
        if (!res.ok) setSyncError(`Failed to submit principal auth request: ${res.error}`);
      });
    }
    pushAudit('PRINCIPAL_AUTH_REQUESTED', 'principal_auth', req.id, `Submitted distributor authorization request to Principal ${principalId}`);
    setStatusBanner('Distributor Authorization Request submitted (PENDING Principal Admin approval).');
  };

  const handleReviewPrincipalAuthRequest = (req: PrincipalAuthRequest, decision: 'APPROVED' | 'REJECTED') => {
    const nowIso = new Date().toISOString();
    const updated: PrincipalAuthRequest = {
      ...req,
      status: decision,
      reviewedBy: user.displayName,
      reviewedAt: nowIso,
      approvalHistory: [...req.approvalHistory, { status: decision, actorName: user.displayName, timestamp: nowIso }]
    };
    setPrincipalAuthRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
    if (liveCloud) {
      void reviewPrincipalAuthRequestInFirestore(updated).then((res) => {
        if (!res.ok) setSyncError(`Failed to persist authorization decision: ${res.error}`);
      });
    }
    pushAudit(`PRINCIPAL_AUTH_${decision}`, 'principal_auth', req.id, `Principal Admin marked ${req.distributorName} authorization ${decision}`);
    setStatusBanner(`Authorization request for ${req.distributorName} marked ${decision}.`);
  };

  const handleSyncOfflineOrders = (includeConflicts: boolean = true) => {
    if (!effectiveOnline) {
      setStatusBanner('Currently offline. Orders are saved safely and will auto-sync when connection returns.');
      return;
    }
    const res = syncOfflineOrdersWithStockCheck({
      queue: offlineQueue,
      batches,
      products,
      retailers,
      existingSalesOrders: salesOrders,
      defaultWarehouseId: sellerBranch.id,
      actorName: user.displayName,
      includeConflicts
    });
    setOfflineQueue(res.updatedQueue);
    if (res.createdSalesOrders.length > 0) {
      setSalesOrders((prev) => {
        const existingIds = new Set(prev.map((o) => o.id));
        const fresh = res.createdSalesOrders.filter((o) => !existingIds.has(o.id));
        return [...fresh, ...prev];
      });
      commitAtomic(
        res.createdSalesOrders.map((o) => ({
          collectionName: 'sales_orders',
          docId: o.id,
          record: o as unknown as Record<string, unknown>
        }))
      );
      pushAudit(
        'OFFLINE_ORDERS_SYNCED',
        'sales_order',
        res.createdSalesOrders[0].id,
        `Synced ${res.syncedCount} offline field order(s) after live stock re-check`
      );
    }

    if (res.conflictCount > 0) {
      setStatusBanner(
        `Synced ${res.syncedCount} order(s). ${res.conflictCount} order(s) need attention due to live stock conflicts.`
      );
    } else if (res.syncedCount > 0) {
      setStatusBanner(`Synced ${res.syncedCount} offline order(s) cleanly after verifying live stock.`);
    } else if (res.skippedDuplicateCount > 0) {
      setStatusBanner(`Verified ${res.skippedDuplicateCount} already-synced order(s) — duplicate submission prevented.`);
    } else {
      setStatusBanner('All field orders are already synced.');
    }
  };

  const handleCaptureOfflineOrder = (item: OfflineOrderItem) => {
    const { queue: nextQueue, added } = enqueueOfflineOrderIdempotent(offlineQueue, item);
    if (!added) {
      setStatusBanner(`Duplicate offline order blocked (ID: ${getOfflineOrderIdempotencyId(item)}).`);
      return;
    }
    setOfflineQueue(nextQueue);
    if (!effectiveOnline) {
      pushAudit(
        'OFFLINE_ORDER_QUEUED',
        'sales_order',
        item.id,
        `Queued offline order for ${item.retailerName}: ${item.qty} x ${item.skuName} [${getOfflineOrderIdempotencyId(item)}]`
      );
      setStatusBanner(
        `Saved offline order for ${item.retailerName} (ID: ${getOfflineOrderIdempotencyId(item)}). Will auto-sync when online.`
      );
    }
  };

  const handleAdjustConflictQty = (itemId: string, newQty: number, unitPrice: number) => {
    setOfflineQueue((prev) => adjustConflictOrderQty(prev, itemId, newQty, unitPrice));
    setStatusBanner(`Adjusted conflicted order quantity to ${newQty} unit(s) — syncing now.`);
  };

  const handleDismissConflictOrder = (itemId: string) => {
    setOfflineQueue((prev) => removeOfflineOrderItem(prev, itemId));
    setStatusBanner('Removed conflicted offline order from the Needs Attention list.');
  };

  const handleSetupWizardStepAction = (stepId: SetupWizardStepId) => {
    setShowSetupWizard(false);
    if (stepId === 'company_gstin') {
      setActiveTab('settings');
    } else if (stepId === 'first_warehouse') {
      setEditingBranch(null);
      setCrudModal('branch');
    } else if (stepId === 'first_products') {
      setBulkImportKind('products');
    } else if (stepId === 'first_retailer') {
      setEditingRetailer(null);
      setCrudModal('retailer');
    } else if (stepId === 'first_invoice') {
      setActiveTab('billing');
    }
  };

  const handleSaveExceptionPolicies = async (next: ExceptionPolicyMap) => {
    const res = await saveExceptionPolicies(next, user.displayName);
    if (!res.ok) {
      setStatusBanner(`Could not save exception policies: ${res.error || 'Permission denied'}`);
      return;
    }
    pushAudit('EXCEPTION_POLICIES_UPDATED', 'company_settings', 'exceptions', 'Updated Proceed-with-Exception policy rules');
  };

  const handleRecordException = (record: ExceptionRecord) => {
    void saveExceptionRecord(record);
    pushAudit(
      record.status === 'PENDING_APPROVAL' ? 'EXCEPTION_APPROVAL_REQUESTED' : 'EXCEPTION_OVERRIDDEN',
      'exception',
      record.id,
      `[${record.type}] ${record.title} — Reason: ${record.reason}`
    );
  };

  const handleApproveException = (record: ExceptionRecord) => {
    if (!isOwnerLevelRole(user.role)) return;
    const updated: ExceptionRecord = {
      ...record,
      status: 'APPROVED',
      approvedBy: user.displayName,
      approvedByUid: user.uid,
      reviewedAt: new Date().toISOString()
    };
    void saveExceptionRecord(updated);
    pushAudit('EXCEPTION_APPROVED', 'exception', record.id, `Owner approved ${record.type} (${record.entityReference ?? record.entityId})`);
    setStatusBanner(`Approved exception ${record.type} requested by ${record.requestedBy}.`);
  };

  const handleRejectException = (record: ExceptionRecord) => {
    if (!isOwnerLevelRole(user.role)) return;
    const updated: ExceptionRecord = {
      ...record,
      status: 'REJECTED',
      resolved: true,
      approvedBy: user.displayName,
      approvedByUid: user.uid,
      reviewedAt: new Date().toISOString()
    };
    void saveExceptionRecord(updated);
    pushAudit('EXCEPTION_REJECTED', 'exception', record.id, `Owner rejected ${record.type} (${record.entityReference ?? record.entityId})`);
    setStatusBanner(`Rejected exception request from ${record.requestedBy}.`);
  };

  const handleToggleExceptionResolved = (record: ExceptionRecord) => {
    if (!isOwnerLevelRole(user.role) && user.role !== 'accountant') return;
    const updated: ExceptionRecord = {
      ...record,
      resolved: !record.resolved,
      reviewedAt: new Date().toISOString()
    };
    void saveExceptionRecord(updated);
    setStatusBanner(updated.resolved ? 'Marked exception as Resolved.' : 'Reopened exception in register.');
  };

  const getBackupCollectionsMap = (): Record<string, unknown[]> => ({
    branches, principals, retailers, products, batches, schemes,
    purchaseOrders, salesOrders, estimates, invoices, creditNotes, payments,
    purchaseInvoices, debitNotes, supplierPayments, expenses,
    journalEntries: manualJournals, bankReconciliations, dayCloses,
    beats, customReports, attendance, targets, visits, deliveries, claims, auditLogs, exceptions
  });

  const handleDownloadJsonBackup = () => {
    const filename = downloadLocalJsonBackup(user.tenantId, getBackupCollectionsMap());
    pushAudit('TENANT_BACKUP_EXPORTED', 'tenant', user.tenantId, `Downloaded JSON backup ${filename}`);
    setStatusBanner(`Downloaded JSON backup (${filename}) to Downloads.`);
  };

  const handleDownloadCsvBackup = () => {
    const filename = downloadLocalCsvBackup(user.tenantId, getBackupCollectionsMap());
    pushAudit('TENANT_CSV_BACKUP_EXPORTED', 'tenant', user.tenantId, `Downloaded CSV backup ${filename}`);
    setStatusBanner(`Downloaded CSV backup (${filename}) to Downloads.`);
  };

  const handleStartPracticeMode = () => {
    setPracticeModeEnabled(user.tenantId, true);
    setPracticeMode(true);
    setStatusBanner('Practice Mode started with sample data (unit conversion BOX→PCS, overdue bills & racks). Your real data is 100% untouched.');
  };

  const handleWipePracticeMode = () => {
    wipePracticeModeData(user.tenantId);
    setPracticeMode(false);
    setStatusBanner('All Practice Mode sample data wiped cleanly. Back in your real workspace.');
  };

  const handleResetPracticeData = () => {
    resetPracticeSampleData();
    setStatusBanner('Practice Mode sample data reset to fresh defaults.');
  };


  const handleApplyDataHealthFix = async (action: DataHealthFixAction) => {
    if (action.kind === 'SYNC_RETAILER_OUTSTANDING') {
      const target = retailers.find((r) => r.id === action.retailerId);
      if (!target) return;
      const updated = { ...target, outstandingBalance: action.expectedBalance };
      setRetailers((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      syncDoc('retailers', updated);
      pushAudit('DATA_HEALTH_FIX_RETAILER', 'retailer', updated.id, `Reconciled ${updated.name} outstanding from ${target.outstandingBalance} to ${updated.outstandingBalance}`);
      return;
    }
    if (action.kind === 'SYNC_BATCH_QTY') {
      const target = batches.find((b) => b.id === action.batchId);
      if (!target) return;
      const updated = { ...target, qtyAvailable: action.expectedQty };
      setBatches((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      syncDoc('inventory_batches', updated);
      pushAudit('DATA_HEALTH_FIX_BATCH', 'inventory_batch', updated.id, `Reconciled batch ${updated.batchNumber} qty from ${target.qtyAvailable} to ${updated.qtyAvailable}`);
      return;
    }
    if (action.kind === 'FIX_INVOICE_BALANCE_PARITY') {
      const target = invoices.find((i) => i.id === action.invoiceId);
      if (!target) return;
      const updated = { ...target, balanceDue: action.expectedBalanceDue, status: action.expectedStatus };
      setInvoices((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      syncDoc('invoices', updated);
      pushAudit('DATA_HEALTH_FIX_INVOICE', 'invoice', updated.id, `Fixed ${updated.invoiceNumber} balanceDue to ${updated.balanceDue} (${updated.status})`);
      return;
    }
    if (action.kind === 'FIX_PAYMENT_UNALLOCATED') {
      const target = payments.find((p) => p.id === action.paymentId);
      if (!target) return;
      const updated = { ...target, unallocatedAmount: action.expectedUnallocated };
      setPayments((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      syncDoc('payments', updated);
      pushAudit('DATA_HEALTH_FIX_PAYMENT', 'payment', updated.id, `Normalized unallocated advance on receipt ${updated.referenceNo} to ${updated.unallocatedAmount}`);
      return;
    }
    if (action.kind === 'NORMALIZE_CLAIM_SETTLEMENT') {
      const target = claims.find((c) => c.id === action.claimId);
      if (!target) return;
      const updated = { ...target, settledAmount: action.expectedSettledAmount };
      setClaims((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      syncDoc('principal_claims', updated);
      pushAudit('DATA_HEALTH_FIX_CLAIM', 'principal_claim', updated.id, `Normalized settledAmount on claim ${updated.claimNumber}`);
      return;
    }
    if (action.kind === 'RECALC_INVOICE_GST_TOTALS') {
      const target = invoices.find((i) => i.id === action.invoiceId);
      if (!target) return;
      const updated = {
        ...target,
        totalTaxableValue: action.totalTaxableValue,
        totalCgst: action.totalCgst,
        totalSgst: action.totalSgst,
        totalIgst: action.totalIgst,
        totalCess: action.totalCess,
        grandTotal: action.grandTotal,
        balanceDue: action.balanceDue,
        status: action.status
      };
      setInvoices((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      syncDoc('invoices', updated);
      pushAudit('DATA_HEALTH_FIX_GST', 'invoice', updated.id, `Recalculated GST header totals on ${updated.invoiceNumber} to ${updated.grandTotal}`);
    }
  };

  return {
    handleUpdateTeamMember,
    handleApplyDataHealthFix,
    handleOwnerUpdateTenant,
    handleOwnerCreateLicenseKey,
    handleOwnerRevokeLicenseKey,
    handleOwnerRecordSaasBilling,
    handleOwnerSavePlatformConfig,
    handleSaveVendorLead,
    handleSaveVendorTicket,
    handleSaveVendorMember,
    handleRecordVendorChangeLog,
    handleCustomerRaiseSupportTicket,
    handleRedeemLicenseKey,
    handleCreateInvite,
    handleRevokeInvite,
    handleSubmitPrincipalAuthRequest,
    handleReviewPrincipalAuthRequest,
    handleSyncOfflineOrders,
    handleCaptureOfflineOrder,
    handleAdjustConflictQty,
    handleDismissConflictOrder,
    handleSetupWizardStepAction,
    handleSaveExceptionPolicies,
    handleRecordException,
    handleApproveException,
    handleRejectException,
    handleToggleExceptionResolved,
    handleDownloadJsonBackup,
    handleDownloadCsvBackup,
    handleStartPracticeMode,
    handleWipePracticeMode,
    handleResetPracticeData
  };
}
