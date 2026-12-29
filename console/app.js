import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  writeBatch,
  Timestamp,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  FLOWVERSE_SHORT_VERSION,
  DEFAULT_COMMERCIAL_PLANS,
  escapeHtml,
  formatInr,
  isValidIsoDate,
  isDateExpiredIst,
  daysUntilIst,
  isValidGstin,
  isStrictValidGstin,
  isValidPan,
  formatTimestamp,
  friendlyAuthError,
  WORKSPACE_STAFF_ROLES,
  generateStaffInviteCode,
  parseGstinMetadata,
  getCurrentIndianFy,
  WORKSPACE_FLEX_MODES,
  BUSINESS_SIZE_PRESETS,
  ATO_BUSINESS_CATEGORIES,
  ATO_BUSINESS_CATEGORY_MAP,
  normalizeAtoCategoryKey,
  recommendPlansForBusiness,
  getAppBrandIconHtml,
  evaluateSmartTrialNudge,
  computeMultiBranchRollup,
  classifyGstBillingFollowUp,
  DEFAULT_VENDOR_BILLING_PROFILE,
  buildSelfRenewalUpiPayload,
  buildSelfRenewalWhatsAppText,
  buildWhatsAppUrl,
  BACKUP_SNOOZE_UNTIL_KEY,
  CROSS_APP_LOW_STOCK_CACHE_PREFIX,
  buildCaFilingShareUrl,
  buildCaFilingShareWhatsAppText,
  evaluateScheduledBackupReminder,
  evaluateCrossAppLowStock,
  buildLowStockReorderWhatsAppText,
  RULE55_MOVEMENT_TYPES,
  evaluateEwayRequirement,
  buildEwayBillJsonPayload,
  buildRule55ChallanHtml,
  buildRule55WhatsAppText,
  evaluateSupplierPaymentAging,
  buildSupplierPaymentWhatsAppText,
  buildDailyOwnerDigestWhatsApp,
  OFFLINE_CASHBOOK_KEY_PREFIX,
  evaluateCreditLimitHolds,
  buildCreditHoldWhatsAppText,
  computeOfflineCashbookDayEnd,
  buildCashbookDayEndWhatsApp,
  EXPORT_INVOICES_KEY_PREFIX,
  EXPORT_CURRENCIES,
  computeExportInvoicePayload,
  buildExportInvoicePrintableHtml,
  buildExportInvoiceWhatsAppText,
  aggregateStaffAttendanceForMonth,
  buildStaffAttendanceWhatsAppSlip,
  parseGstr2bPortalCsvOrJson,
  reconcileGstr2bPurchases,
  buildGstr2bMismatchWhatsAppText,
  buildGstr2bReconCsv,
  LOYALTY_WALLET_KEY_PREFIX,
  WA_CAMPAIGN_TEMPLATES,
  parseBankStatementCsv,
  reconcileUpiBankCredits,
  buildUpiBankReconCsv,
  computeLoyaltyWalletSummary,
  computeBillLoyaltyRedemption,
  buildLoyaltyWalletWhatsAppText,
  buildWhatsAppBroadcastAudience,
  buildBroadcastCampaignPlan,
  addCalendarDaysIso,
  RECURRING_AMC_KEY_PREFIX,
  FEFO_BATCHES_KEY_PREFIX,
  evaluateRecurringAmcContracts,
  advanceRecurringContractBilling,
  buildRecurringAmcInvoiceHtml,
  buildRecurringAmcWhatsAppText,
  evaluateStockExpiryFefo,
  buildFefoClearanceWhatsAppText,
  computeUnifiedPnlSnapshot,
  buildUnifiedPnlWhatsAppText,
  buildUnifiedPnlCsv,
  EINVOICE_IRN_LOG_KEY_PREFIX,
  WH_TRANSFER_LOG_KEY_PREFIX,
  NPS_FEEDBACK_KEY_PREFIX,
  buildNicEInvoiceIrnPayload,
  buildWarehouseTransferSlip,
  buildWarehouseTransferHtml,
  buildWarehouseTransferWhatsAppText,
  computeNpsSummary,
  buildNpsRequestWhatsAppText,
  buildNpsFollowUpWhatsAppText,
  SALES_COMMISSION_KEY_PREFIX,
  parsePoOrGrnLinesText,
  reconcilePoToGrn,
  buildPoGrnDisputeWhatsAppText,
  buildPoGrnReconCsv,
  computeSalespersonCommission,
  buildCommissionSlipWhatsAppText,
  buildCommissionPayoutCsv,
  searchGstHsnSac,
  PDC_REGISTRY_KEY_PREFIX,
  MULTI_GSTIN_PROFILES_KEY_PREFIX,
  parseBomComponentsText,
  computeBomJobWorkCosting,
  buildBomCostingPrintableHtml,
  buildBomCostingCsv,
  evaluatePdcMaturityTracker,
  buildPdcReminderWhatsAppText,
  buildPdcRegisterCsv,
  parseMultiGstinVouchersText,
  buildMultiGstinConsolidatedGstr1,
  buildMultiGstinGstr1Csv,
  isStrictValidPan,
  FIXED_ASSETS_KEY_PREFIX,
  TDS_LEDGER_KEY_PREFIX,
  QUOTES_HUB_KEY_PREFIX,
  POD_LR_KEY_PREFIX,
  WARRANTY_SERIAL_KEY_PREFIX,
  PTP_CALENDAR_KEY_PREFIX,
  FIXED_ASSET_BLOCKS,
  computeFixedAssetRegister,
  buildFixedAssetRegisterCsv,
  evaluateTdsDeductionEntries,
  buildTdsForm26qCsv,
  evaluateQuotesHub,
  convertQuoteToTaxInvoice,
  buildConvertedQuoteInvoiceHtml,
  evaluatePodLrDispatches,
  buildPodWhatsAppNotice,
  evaluateWarrantySerialRegistry,
  evaluatePaymentPromises,
  buildPtpWhatsAppText,
  computeLoanEmiSchedule,
  buildLoanScheduleCsv,
  parseAnnualGstReconText,
  reconcileAnnualGstr1Vs3b,
  buildAnnualGstReconCsv,
  computeMarginBreakEvenSimulation,
  FLOWVERSE_TOOL_REGISTRY,
  evaluateToolEntitlement,
  STAFF_EXPENSE_KEY_PREFIX,
  computeVendorRfqComparison,
  buildVendorRfqCsv,
  analyzeSalesReturnReasons,
  buildSalesReturnsCsv,
  evaluateStaffExpenseClaims,
  buildStaffExpenseCsv,
  optimizeMultiGodownTransfers,
  buildGodownOptimizerCsv,
  computeCustomerAbcRfm,
  buildCustomerAbcRfmCsv,
  RA_RETENTION_KEY_PREFIX,
  SCRAP_RECOVERY_KEY_PREFIX,
  parseShelfLabelLinesText,
  buildBarcodeShelfLabelsHtml,
  buildShelfLabelsCsv,
  evaluateSubcontractorRaBillLedger,
  buildRaBillRetentionCsv,
  evaluateScrapRecoveryValuation,
  buildScrapRecoveryCsv,
  evaluateBeatCoverageScorecard,
  buildBeatScorecardCsv,
  evaluateFestiveSchemeRoi,
  evaluateAmcRenewalQueue,
  buildAmcRenewalFollowUpText,
  buildAmcRenewalQueueCsv,
  mergeAndUpgradeSuitePlans,
  normalizeSuitePlanLabel,
  EQUIP_FUEL_KEY_PREFIX,
  evaluateRecipeFoodCostVariance,
  buildRecipeCostCsv,
  evaluateSiteEquipmentFuelCosting,
  buildEquipmentFuelCsv,
  evaluateDeadStockLiquidationPlan,
  buildDeadStockCsv,
  computeEmployeeGratuityBonusLiability,
  buildGratuityBonusCsv,
  evaluateLeadSourceCacRoi,
  buildLeadCacRoiCsv,
  computeVanLoadUtilization,
  buildVanLoadCsv,
  auditStockShrinkageVariance,
  buildStockShrinkageCsv,
  reconcileConstructionBoqMaterials,
  buildBoqMaterialReconCsv,
  evaluateMenuEngineeringMatrix,
  buildMenuEngineeringCsv,
  computeEmployeeFnfSettlement,
  buildFnfAndExperienceLetterHtml,
  computeWeightedPipelineForecast,
  buildPipelineForecastCsv,
  evaluateSecondarySalesSit,
  buildSecondarySitCsv,
  computeMoqEoqPurchasePlan,
  buildMoqEoqCsv,
  evaluateConstructionSCurveMilestones,
  buildSCurveMilestonesCsv,
  buildKitchenPrepDailyIndent,
  buildKitchenPrepIndentCsv,
  computeShiftOvertimeAllowance,
  buildShiftOvertimeCsv,
  evaluateSupportSlaAging,
  buildSupportSlaCsv,
  computeRetailerCreditScore,
  buildRetailerCreditScoreCsv,
  GST_2026_COMPLIANCE_RULES,
  DPDP_2025_RULES_META,
  TURNOVER_TIERS,
  LAST_BACKUP_TS_KEY,
  loadCachedHubMasters,
  addDaysIsoIst,
  isSubscriptionExpired,
  mapFlowverseRoleToModuleRole,
  FLOWVERSE_TAGLINE_MAIN,
  FLOWVERSE_TAGLINE_SUB,
  normalizeEmailKey
} from "/firebase-config.js";

import {
  savePendingRegistrationDraft,
  loadPendingRegistrationDraft,
  clearPendingRegistrationDraft,
  evaluateModuleAccess,
  ensureWorkspaceProvisioned
} from "/provisioning-engine.js";
import { startRealtimeWorkspaceSync } from "/flowverse-realtime-sync.js";
import { VOICE_QUICK_CHIPS, parseVoiceQuickAction, startVoiceCapture, queryMicrophonePermission, requestMicrophonePermission } from "/flowverse-voice-actions.js";

// Lazy-loaded heavy secondary modules (zero initial boot cost!)
let _showMeHowMod = null;
let _sandboxMod = null;
let _sharedMastersMod = null;
let _backupRestoreMod = null;
const loadShowMeHowMod = () => (_showMeHowMod ? Promise.resolve(_showMeHowMod) : import("/show-me-how.js").then((m) => (_showMeHowMod = m)));
const loadSandboxMod = () => (_sandboxMod ? Promise.resolve(_sandboxMod) : import("/practice-sandbox.js").then((m) => (_sandboxMod = m)));
const loadSharedMastersMod = () => (_sharedMastersMod ? Promise.resolve(_sharedMastersMod) : import("/shared-masters.js").then((m) => (_sharedMastersMod = m)));
const loadBackupRestoreMod = () => (_backupRestoreMod ? Promise.resolve(_backupRestoreMod) : import("/backup-restore.js").then((m) => (_backupRestoreMod = m)));
let _gstPackMod = null;
let _qrSvgMod = null;
const loadGstPackMod = () => (_gstPackMod ? Promise.resolve(_gstPackMod) : import("/gst-filing-pack.js").then((m) => (_gstPackMod = m)));
const loadQrSvgMod = () => (_qrSvgMod ? Promise.resolve(_qrSvgMod) : import("/qr-svg.js").then((m) => (_qrSvgMod = m)));
let _tallyBusyMod = null;
const loadTallyBusyMod = () => (_tallyBusyMod ? Promise.resolve(_tallyBusyMod) : import("/tally-busy-xml.js").then((m) => (_tallyBusyMod = m)));

const app = initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = (() => {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    return getFirestore(app);
  }
})();

const LOGOUT_BROADCAST_KEY = "fv_auth_logout_ts_v5";
const SSO_ACTIVE_KEY = "fv_sso_active_uid_v12";
const CACHE_KEY = "fv_customer_cache_v5";

const URL_PARAMS = new URLSearchParams(window.location.search);
const REQUESTED_NEXT_PATH = (() => {
  const raw = (URL_PARAMS.get("next") || "").trim();
  return FLOWVERSE_APPS.some((a) => a.path === raw) ? raw : "";
})();
const REQUESTED_TAB = (URL_PARAMS.get("tab") || "").trim().toLowerCase();
const REQUESTED_AUTH_MODE = (URL_PARAMS.get("mode") || "").trim().toLowerCase();
const REQUESTED_INVITE_CODE = (URL_PARAMS.get("invite") || "").trim().toUpperCase();
const REQUESTED_GUIDE_OPEN = URL_PARAMS.get("guide") === "1";
const REQUESTED_CA_GST_MONTH = /^\d{4}-\d{2}$/.test((URL_PARAMS.get("ca_gst") || "").trim()) ? (URL_PARAMS.get("ca_gst") || "").trim() : "";
let nextRedirectHandled = false;
const LAST_USED_KEY = "fv_last_used_v5";
const LANG_KEY = "fv_lang_v5";

// Customer State
let currentUser = null;
let customerProfile = null;
let releaseControl = {};
let buildManifest = null;
let catalogPlans = [];
let myUpgradeRequests = [];
let myTickets = [];
let activeStaffLink = null;
let activeWorkspaceUid = null;
let pendingInvitePreview = null;
let workspaceStaffList = [];
let workspaceInvitesList = [];
let workspaceAuditLogs = [];
let practiceSandboxOpen = false;
let wizardStep = 1;
let wizardSelectedMode = "SIMPLE";
let wizardAutoPrompted = false;
let preProvPromise = null;
let isSigningUp = false;
let lang = (() => {
  try {
    return localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
})();

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

function showToast(message, type = "info") {
  const stack = $("fv-toast-stack");
  if (!stack) return;
  const toast = document.createElement("div");
  const safeType = ["ok", "error", "warn", "info"].includes(type) ? type : "info";
  toast.className = `fv-toast fv-toast-${safeType}`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  toast.querySelector("button")?.addEventListener("click", () => toast.remove());
  stack.appendChild(toast);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  const ttl = safeType === "error" ? 7500 : 4800;
  setTimeout(() => { if (toast.parentNode) toast.remove(); }, ttl);
}

function flashAlert(message, type = "info") {
  const el = $("global-alert");
  if (el) {
    el.className = `alert alert-${type}`;
    el.textContent = message;
    show("global-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => {
        if (el.textContent === message) hide("global-alert");
      }, 5500);
    }
  }
  showToast(message, type);
}

async function withButtonFeedback(btn, busyText, fn) {
  if (btn && btn.dataset.fvBusy === "1") return;
  const origText = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.fvBusy = "1";
    btn.disabled = true;
    if (busyText) btn.textContent = busyText;
  }
  try {
    return await fn();
  } finally {
    if (btn) {
      delete btn.dataset.fvBusy;
      btn.disabled = false;
      btn.textContent = origText;
    }
  }
}

function clearAlert() {
  hide("global-alert");
}

function updateConnectionIndicator() {
  const dot = $("conn-dot");
  if (!dot) return;
  const online = navigator.onLine !== false;
  dot.textContent = online ? "● Online" : "○ Offline";
  dot.classList.toggle("offline", !online);
}

window.addEventListener("online", () => {
  updateConnectionIndicator();
  if (currentUser) hydrateCustomerWorkspace(currentUser);
});
window.addEventListener("offline", updateConnectionIndicator);
updateConnectionIndicator();

function applyLanguageLabels() {
  const isHi = lang === "hi";
  const tag = $("brand-tagline");
  if (tag) {
    tag.textContent = isHi
      ? "मल्टी-फंक्शन, मल्टी-इंडस्ट्री, सिंगल लॉगिन"
      : FLOWVERSE_TAGLINE_MAIN;
  }
  const subTag = $("brand-sub-tagline");
  if (subTag) {
    subTag.textContent = isHi
      ? "सरल, शक्तिशाली और विश्वसनीय समाधान"
      : FLOWVERSE_TAGLINE_SUB;
  }
  const hActive = $("heading-active-apps");
  if (hActive) hActive.textContent = isHi ? "आपके चालू सॉफ्टवेयर (Active Modules)" : "Enabled Business Modules";
  const hAddon = $("heading-addon-apps");
  if (hAddon) hAddon.textContent = isHi ? "अन्य उपलब्ध सॉफ्टवेयर (Add-Ons)" : "Available FlowVerse Add-On Modules";
  renderAuthGuide();
}

function renderAuthGuide() {
  const isHi = lang === "hi";
  const heading = $("auth-guide-heading");
  const stepsEl = $("auth-guide-steps");
  if (heading) {
    heading.textContent = isHi
      ? "📘 FlowVerse-ERP कैसे इस्तेमाल करें (3 आसान कदम)"
      : "📘 How to Use FlowVerse-ERP (3 Simple Steps)";
  }
  if (stepsEl) {
    const items = isHi
      ? [
          ["1. लॉगिन या नया अकाउंट बनाएँ", "पहले से जुड़े ग्राहक Work Email और Password से Sign In करें। नए ग्राहक Register Business दबाकर 1 मिनट में अकाउंट बनाएँ।"],
          ["2. प्लान और मॉड्यूल चालू कराएँ", "नया अकाउंट बनने के बाद Plans & Upgrades में जाकर अपने पसंदीदा सॉफ्टवेयर (1 या सभी 5) का अनुरोध भेजें।"],
          ["3. एक क्लिक में सभी ऐप चलाएँ", "एक्टिवेट होते ही Launch → दबाएँ। किसी भी ऐप से दूसरे ऐप पर जाने के लिए नीचे बाएँ  FlowVerse बटन का उपयोग करें।"]
        ]
      : [
          ["1. Sign In or Register Once", "Existing businesses sign in with Work Email & Password. New businesses tap Register Business to create one unified FlowVerse account."],
          ["2. Activate Your Software Modules", "New accounts start in Pending status. Pick any single ERP or combination under Plans & Upgrades for your vendor to activate."],
          ["3. Launch & Switch Without Re-Login", "Once active, tap Launch → on any module. Use the  FlowVerse button at bottom-left to switch modules seamlessly."]
        ];
    stepsEl.innerHTML = items
      .map(([t, d]) => `<div class="guide-step"><strong>${escapeHtml(t)}</strong>${escapeHtml(d)}</div>`)
      .join("");
  }

  const nextBanner = $("auth-next-banner");
  if (nextBanner) {
    if (REQUESTED_INVITE_CODE) {
      nextBanner.textContent = `Team Invite Code detected (${REQUESTED_INVITE_CODE}). Sign in or Register Business below to join your company's workspace.`;
      show("auth-next-banner");
    } else if (REQUESTED_NEXT_PATH) {
      const targetApp = FLOWVERSE_APPS.find((a) => a.path === REQUESTED_NEXT_PATH);
      nextBanner.textContent = targetApp
        ? `Sign in below to continue directly to ${targetApp.name} (${targetApp.path}).`
        : "Sign in below to open your requested FlowVerse module.";
      show("auth-next-banner");
    } else {
      hide("auth-next-banner");
    }
  }
}

$("btn-lang-toggle")?.addEventListener("click", () => {
  lang = lang === "en" ? "hi" : "en";
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
  applyLanguageLabels();
  renderAppsView();
});
applyLanguageLabels();

function saveOfflineSnapshot(uid, docData) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, data: docData, savedAt: Date.now() }));
  } catch {
    // ignore
  }
}

function loadOfflineSnapshot(uid) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.uid === uid && parsed.data) return parsed.data;
  } catch {
    // ignore
  }
  return null;
}

function getLastUsedMap() {
  try {
    const raw = localStorage.getItem(LAST_USED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function loadBuildManifest() {
  try {
    const res = await fetch("/flowverse-manifest.json?t=" + Date.now(), { cache: "no-store" });
    if (res.ok) buildManifest = await res.json();
  } catch {
    buildManifest = null;
  }
}

// Auth tabs
$("tab-signin")?.addEventListener("click", () => {
  $("tab-signin").classList.add("active");
  $("tab-signup").classList.remove("active");
  show("form-signin");
  hide("form-signup");
  clearAlert();
});

$("tab-signup")?.addEventListener("click", () => {
  $("tab-signup").classList.add("active");
  $("tab-signin").classList.remove("active");
  show("form-signup");
  hide("form-signin");
  clearAlert();
});

if (REQUESTED_AUTH_MODE === "signup") {
  $("tab-signup")?.click();
  const preEmail = (URL_PARAMS.get("email") || "").trim();
  if (preEmail && $("signup-email")) $("signup-email").value = preEmail;
}

// Sign In
$("form-signin")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Signing in...";
  }
  try {
    await signInWithEmailAndPassword(auth, $("signin-email").value.trim(), $("signin-password").value);
  } catch (err) {
    flashAlert("Sign-in failed: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Sign In to Workspace";
    }
  }
});

// Forgot password
$("btn-reset-pw")?.addEventListener("click", async () => {
  const email = $("signin-email").value.trim();
  if (!email) {
    flashAlert("Enter your work email above first, then tap Forgot Password.", "warn");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    flashAlert("Password reset link sent to " + email + ". Check Inbox and Spam/Promotions folder.", "ok");
  } catch (err) {
    flashAlert("Reset failed: " + friendlyAuthError(err), "error");
  }
});

// Business Registration (race-free)
$("form-signup")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  if ($("signup-terms-agree") && !$("signup-terms-agree").checked) {
    flashAlert("Please agree to FlowVerse Terms of Service & Privacy Policy (DPDP Act 2023) to continue.", "warn");
    return;
  }
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Creating workspace...";
  }
  const companyName = $("signup-company").value.trim();
  const ownerName = $("signup-name").value.trim();
  const phone = $("signup-phone").value.trim();
  const businessType = $("signup-btype").value;
  const signupAto = normalizeAtoCategoryKey($("signup-ato")?.value || "ATO_LT_10L");
  const signupAtoMeta = ATO_BUSINESS_CATEGORY_MAP[signupAto] || ATO_BUSINESS_CATEGORIES[0];
  const city = $("signup-city").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;

  savePendingRegistrationDraft({ companyName, ownerName, phone, businessType, city, email, preferredLang: lang, termsVersion: "v23" });
  isSigningUp = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: ownerName }).catch(() => {});

    const preKey = normalizeEmailKey(email);
    let preDoc = null;
    try {
      const preSnap = await getDoc(doc(db, "flowverse_preallocations", preKey));
      if (preSnap.exists() && preSnap.data()?.status === "OPEN") {
        preDoc = preSnap.data();
      }
    } catch {}

    const batch = writeBatch(db);
    const custData = {
      uid: cred.user.uid,
      vendorId: preDoc?.vendorId || "primary",
      email,
      ownerName: ownerName || preDoc?.ownerName || "",
      companyName: companyName || preDoc?.companyName || "",
      phone: phone || preDoc?.phone || "",
      businessType,
      city: city || preDoc?.city || "",
      state: preDoc?.state || "",
      gstin: preDoc?.gstin || "",
      pan: preDoc?.pan || "",
      preferredLang: lang,
      workspaceMode: signupAtoMeta.workspaceMode || "SIMPLE",
      governance: {
        turnoverTier: signupAtoMeta.id,
        atoCategory: signupAtoMeta.id,
        approvalThresholdInr: signupAtoMeta.approvalThresholdInr,
        requireMakerChecker: Boolean(signupAtoMeta.requireMakerChecker),
        periodLockDate: ""
      },
      onboardingCompleted: false,
      status: preDoc ? preDoc.statusTarget : "PENDING",
      planId: preDoc?.planId || "",
      planName: preDoc?.planName || "Awaiting Plan Allocation",
      billingCycle: preDoc?.billingCycle || "MONTHLY",
      monthlyPriceInr: Number(preDoc?.monthlyPriceInr || 0),
      enabledApps: preDoc && Array.isArray(preDoc.enabledApps) ? preDoc.enabledApps : [],
      lockedModules: [],
      releaseChannel: preDoc?.releaseChannel || "STABLE",
      quotas: preDoc?.quotas || { maxUsers: 5, maxBranches: 1, maxStorageMb: 100, maxGstins: 1 },
      validUntil: preDoc?.validUntil || "",
      notes: preDoc?.notes || "",
      termsAcceptedAt: serverTimestamp(),
      termsVersion: "v24",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (preDoc) {
      custData.preallocationKey = preKey;
      batch.update(doc(db, "flowverse_preallocations", preKey), {
        status: "CLAIMED",
        claimedByUid: cred.user.uid,
        claimedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    batch.set(doc(db, "flowverse_customers", cred.user.uid), custData);
    batch.set(doc(db, "flowverse_workspaces", cred.user.uid), {
      workspaceUid: cred.user.uid,
      ownerUid: cred.user.uid,
      vendorId: custData.vendorId,
      companyName: custData.companyName,
      workspaceMode: "SIMPLE",
      provisioningVersion: FLOWVERSE_VERSION,
      enabledApps: custData.enabledApps,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await batch.commit();
    clearPendingRegistrationDraft();
    isSigningUp = false;
    flashAlert("Business account registered! Activate your free 14-day trial or complete the 3-minute setup.", "ok");
    await hydrateCustomerWorkspace(cred.user);
  } catch (err) {
    isSigningUp = false;
    if (auth.currentUser) {
      await hydrateCustomerWorkspace(auth.currentUser);
      if (customerProfile && customerProfile.uid === auth.currentUser.uid) {
        flashAlert("Workspace recovered & registered cleanly! You can now start your 14-day trial or 3-minute setup.", "ok");
      } else {
        flashAlert("Registration note: " + friendlyAuthError(err), "error");
      }
    } else {
      flashAlert("Registration note: " + friendlyAuthError(err), "error");
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Create Business Account";
    }
  }
});

// Sign Out with Cross-Tab Broadcast
$("btn-logout")?.addEventListener("click", async () => {
  try {
    if (currentUser?.uid) localStorage.removeItem(`fv_entitlement_cache_v36_${currentUser.uid}`);
    localStorage.removeItem(SSO_ACTIVE_KEY);
    localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now()));
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
  await signOut(auth);
  flashAlert("Signed out safely across all open FlowVerse tabs.", "info");
});

$("btn-refresh-latest")?.addEventListener("click", () => window.location.reload());

// Customer Workspace Tab Switching
const CUSTOMER_TAB_LABELS = {
  apps: "My Apps",
  plans: "Plans & Upgrades",
  masters: "Shared Masters",
  team: "Team & MCA Audit",
  profile: "Business Profile & Safety",
  support: "Support & System Health"
};
const customerTabHistory = ["apps"];

function updateCustomerPathBar(tab) {
  const crumb = $("c-path-crumb");
  if (crumb) crumb.textContent = `FlowVerse-ERP › ${CUSTOMER_TAB_LABELS[tab] || tab}`;
  const backBtn = $("btn-c-back");
  if (backBtn) backBtn.disabled = customerTabHistory.length <= 1;
}

function switchCustomerTab(tab, fromBack = false) {
  if (!fromBack && customerTabHistory[customerTabHistory.length - 1] !== tab) {
    customerTabHistory.push(tab);
    if (customerTabHistory.length > 25) customerTabHistory.shift();
  }
  ["apps", "plans", "masters", "team", "profile", "support"].forEach((t) => {
    $("ctab-" + t)?.classList.toggle("active", t === tab);
    $("cpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  updateCustomerPathBar(tab);
  $("c-sidebar")?.classList.remove("mobile-open");
  if (tab === "plans") loadPlansAndRequests();
  if (tab === "masters") openSharedMastersTab();
  if (tab === "team") loadTeamAndAudit();
  if (tab === "profile") populateProfileForm();
  if (tab === "support") loadTicketsAndHealth();
}

$("btn-c-back")?.addEventListener("click", () => {
  if (customerTabHistory.length > 1) {
    customerTabHistory.pop();
    const prev = customerTabHistory[customerTabHistory.length - 1] || "apps";
    switchCustomerTab(prev, true);
  }
});

$("btn-c-sidebar-toggle")?.addEventListener("click", () => {
  const shell = $("c-shell");
  if (!shell) return;
  const collapsed = shell.classList.toggle("collapsed");
  const btn = $("btn-c-sidebar-toggle");
  if (btn) btn.textContent = collapsed ? "▸" : "◂";
  try { localStorage.setItem("fv_c_sb_collapsed", collapsed ? "1" : "0"); } catch {}
});

$("btn-c-mobile-menu")?.addEventListener("click", () => {
  $("c-sidebar")?.classList.toggle("mobile-open");
});

try {
  if (localStorage.getItem("fv_c_sb_collapsed") === "1") {
    $("c-shell")?.classList.add("collapsed");
    if ($("btn-c-sidebar-toggle")) $("btn-c-sidebar-toggle").textContent = "▸";
  }
} catch {}
updateCustomerPathBar("apps");

// v43.0 Collapsible Top Card Controller (Auto-Collapsed on Mobile Phones so Workspace Fills Screen!)
(() => {
  const hdr = $("c-topbar");
  const btn = $("btn-toggle-topbar");
  if (!hdr || !btn) return;
  const apply = (collapsed) => {
    hdr.classList.toggle("is-collapsed", collapsed);
    btn.textContent = collapsed ? "▾ Menu" : "▴";
    btn.setAttribute("aria-expanded", String(!collapsed));
  };
  let initCollapsed = window.innerWidth <= 768;
  try {
    const saved = localStorage.getItem("fv_c_topbar_collapsed_v43");
    if (saved === "1") initCollapsed = true;
    else if (saved === "0") initCollapsed = false;
  } catch {}
  apply(initCollapsed);
  btn.addEventListener("click", () => {
    const next = !hdr.classList.contains("is-collapsed");
    apply(next);
    try { localStorage.setItem("fv_c_topbar_collapsed_v43", next ? "1" : "0"); } catch {}
  });
})();

$("ctab-apps")?.addEventListener("click", () => switchCustomerTab("apps"));
$("ctab-plans")?.addEventListener("click", () => switchCustomerTab("plans"));
$("ctab-masters")?.addEventListener("click", () => switchCustomerTab("masters"));
$("ctab-team")?.addEventListener("click", () => switchCustomerTab("team"));
$("ctab-profile")?.addEventListener("click", () => switchCustomerTab("profile"));
$("ctab-support")?.addEventListener("click", () => switchCustomerTab("support"));

// Render Release Banner
function renderReleaseBanner() {
  const banner = $("release-banner");
  const textEl = $("release-banner-text");
  if (!banner || !textEl) return;

  if (releaseControl.globalMaintenance) {
    banner.className = "alert alert-warn";
    textEl.textContent =
      "Scheduled Maintenance: " +
      (releaseControl.maintenanceMessage || "Modules are briefly upgrading. Please check back soon.");
    show("release-banner");
    return;
  }

  if (releaseControl.announcementActive && releaseControl.announcementText) {
    const sev = String(releaseControl.announcementSeverity || "INFO").toUpperCase();
    banner.className = "alert " + (sev === "WARNING" ? "alert-warn" : sev === "UPGRADE" ? "alert-ok" : "alert-info");
    textEl.textContent =
      (releaseControl.currentVersion ? `[v${releaseControl.currentVersion}] ` : "") + releaseControl.announcementText;
    show("release-banner");
    return;
  }

  hide("release-banner");
}

// Render Apps Launcher View
function renderAppsView() {
  if (currentUser) renderCustomerIdentityPill(currentUser, customerProfile, activeStaffLink);
  hydrateSyncMatrixUi(customerProfile);
  const cust = customerProfile || {};
  const status = String(cust.status || "PENDING").toUpperCase();
  const ownerApps = Array.isArray(cust.enabledApps) ? cust.enabledApps : [];
  const staffRoleKey = activeStaffLink ? String(activeStaffLink.role || "billing_operator") : "workspace_owner";
  const staffRoleMeta = WORKSPACE_STAFF_ROLES[staffRoleKey] || WORKSPACE_STAFF_ROLES.workspace_owner;
  const enabledApps = activeStaffLink && Array.isArray(activeStaffLink.allowedApps)
    ? ownerApps.filter((id) => activeStaffLink.allowedApps.includes(id))
    : ownerApps;
  const lockedModules = Array.isArray(cust.lockedModules) ? cust.lockedModules : [];
  const validUntil = cust.validUntil || "";
  const isExpired = isSubscriptionExpired(cust);
  const daysLeft = daysUntilIst(validUntil);
  const isActivePlan = (status === "ACTIVE" || status === "TRIAL") && !isExpired;
  const quotas = cust.quotas || {};

  // Renewal alert
  const renEl = $("renewal-alert");
  if (renEl) {
    if (status === "SUSPENDED") {
      renEl.className = "alert alert-error";
      renEl.textContent =
        cust.suspendedReason
          ? "Account Suspended: " + cust.suspendedReason
          : "Your subscription is currently suspended. Contact your FlowVerse vendor to restore access.";
      show("renewal-alert");
    } else if (isExpired) {
      renEl.className = "alert alert-error";
      renEl.textContent = `Your plan expired on ${validUntil}. Contact your vendor or raise an upgrade request to renew immediately.`;
      show("renewal-alert");
    } else if (daysLeft !== null && daysLeft <= 15 && daysLeft >= 0) {
      renEl.className = "alert alert-warn";
      renEl.textContent = `Renewal reminder: Your FlowVerse plan expires in ${daysLeft} day(s) (${validUntil}).`;
      show("renewal-alert");
    } else {
      hide("renewal-alert");
    }
  }

  $("hero-company").textContent = cust.companyName || "My Business Workspace";
  $("hero-subtitle").textContent = isActivePlan
    ? lang === "hi"
      ? `आपके खाते में ${enabledApps.length} बिज़नेस मॉड्यूल सक्रिय हैं। नीचे क्लिक करके तुरंत शुरू करें।`
      : `You have ${enabledApps.length} of ${FLOWVERSE_APPS.length} FlowVerse modules active under one login.`
    : status === "PENDING"
    ? "Account registered! Awaiting plan & module activation from your FlowVerse vendor."
    : "Access to modules is paused. Check status details or request renewal.";

  const badge = $("hero-status-badge");
  badge.textContent = isExpired ? "EXPIRED" : status;
  badge.className =
    "status-badge " +
    (isExpired || status === "SUSPENDED"
      ? "badge-suspended"
      : status === "ACTIVE"
      ? "badge-active"
      : status === "TRIAL"
      ? "badge-trial"
      : "badge-pending");

  $("hero-plan-meta").textContent = [
    activeStaffLink ? `Role: ${staffRoleMeta.label}` : "Role: Business Owner",
    cust.planName ? `Plan: ${cust.planName}` : "",
    validUntil ? `Valid until: ${validUntil}` : "",
    cust.releaseChannel ? `Channel: ${cust.releaseChannel}` : ""
  ]
    .filter(Boolean)
    .join(" · ");

  $("hero-quotas").innerHTML = [
    quotas.maxUsers ? `👥 Up to ${quotas.maxUsers} Users` : "",
    quotas.maxBranches ? `🏬 ${quotas.maxBranches} Branches` : "",
    quotas.maxStorageMb ? `💾 ${quotas.maxStorageMb} MB Storage` : "",
    quotas.maxGstins ? `🧾 ${quotas.maxGstins} GSTINs` : ""
  ]
    .filter(Boolean)
    .map((label) => `<span class="quota-pill">${escapeHtml(label)}</span>`)
    .join("");

  const manifestMap = {};
  if (buildManifest && Array.isArray(buildManifest.modules)) {
    buildManifest.modules.forEach((m) => {
      manifestMap[m.id] = m;
    });
  }
  const moduleStates = releaseControl.moduleStates || {};
  const lastUsedMap = getLastUsedMap();

  const activeList = [];
  const lockedList = [];

  FLOWVERSE_APPS.forEach((a) => {
    const modState = String(moduleStates[a.id] || "LIVE").toUpperCase();
    const isMaint = releaseControl.globalMaintenance === true || modState === "MAINTENANCE";
    const isPilotBlocked = modState === "PILOT_ONLY" && String(cust.releaseChannel || "STABLE").toUpperCase() !== "PILOT";
    const isUnlocked = isActivePlan && enabledApps.includes(a.id) && !lockedModules.includes(a.id);

    const modInfo = manifestMap[a.id];
    const lastUsed = lastUsedMap[a.id] ? "Last opened: " + formatTimestamp(lastUsedMap[a.id]) : "";

    if (isUnlocked) {
      activeList.push({ app: a, isMaint, isPilotBlocked, modInfo, lastUsed });
    } else {
      lockedList.push({ app: a, isMaint, modInfo });
    }
  });

  const guideBox = $("customer-guide-card");
  if (guideBox) {
    const isHi = lang === "hi";
    if (status === "SUSPENDED" || isExpired) {
      guideBox.innerHTML = `
        <h4>${isHi ? "⚠️ अकाउंट चालू करने के लिए क्या करें" : "⚠️ What to Do to Restore Workspace Access"}</h4>
        <div class="guide-steps">
          <div class="guide-step"><strong>1. Check Status Notice</strong>Review the expiry or suspension alert shown above. Your data remains safely stored.</div>
          <div class="guide-step"><strong>2. Request Renewal / Help</strong>Open <em>Plans &amp; Upgrades</em> or <em>Support &amp; System Health</em> to message your vendor.</div>
          <div class="guide-step"><strong>3. Refresh &amp; Resume</strong>Once your vendor reactivates your plan, refresh this page and tap <strong>Launch →</strong>.</div>
        </div>`;
    } else if (!isActivePlan || activeList.length === 0) {
      guideBox.innerHTML = `
        <h4>${isHi ? "🧭 शुरुआत करने के 3 आसान कदम" : "🧭 Your Next 3 Steps to Activate FlowVerse"}</h4>
        <div class="guide-steps">
          <div class="guide-step"><strong>1. Verify Business Profile</strong>Open <em>Business Profile &amp; Safety</em> and confirm your firm name, mobile &amp; GSTIN.</div>
          <div class="guide-step"><strong>2. Choose Your Modules</strong>Open <em>Plans &amp; Upgrades</em> and tap <strong>Request This Plan</strong> (any 1 app or combo).</div>
          <div class="guide-step"><strong>3. Launch With 1 Login</strong>After vendor activation, your modules move to <em>Enabled Business Modules</em> below.</div>
        </div>`;
    } else {
      guideBox.innerHTML = `
        <h4>${isHi ? "💡 FlowVerse इस्तेमाल करने के सुझाव" : "💡 Quick Guide — Using Your Unified Workspace"}</h4>
        <div class="guide-steps">
          <div class="guide-step"><strong>1. One-Click Launch</strong>Tap <strong>Launch →</strong> on any enabled module below — you are automatically signed in.</div>
          <div class="guide-step"><strong>2. Instant App Switcher</strong>Inside any module, tap the dark <strong> FlowVerse</strong> button (bottom-left) to switch apps or return home.</div>
          <div class="guide-step"><strong>3. Add More Modules Anytime</strong>Request add-ons under <em>Plans &amp; Upgrades</em> or raise help tickets under <em>Support</em>.</div>
        </div>`;
    }
  }

  const canSelfTrial = !activeStaffLink && status === "PENDING" && cust.trialClaimed !== true;
  if (canSelfTrial) show("self-trial-card");
  else hide("self-trial-card");

  renderFlexModeAndGovernance();
  renderTodayFourTasks(activeList, isActivePlan, staffRoleKey);

  $("active-apps-count").textContent = `${activeList.length} module(s) ready`;

  const activeGrid = $("active-apps-grid");
  if (!activeList.length) {
    activeGrid.innerHTML = `
      <div class="panel" style="grid-column:1/-1;margin:0;">
        <h3 style="margin:0 0 6px;">No Active Modules Yet</h3>
        <p class="small-muted" style="margin:0 0 12px;">
          Your business account is registered. Explore available plans below and tap <strong>Request Upgrade</strong> so your vendor activates your chosen modules.
        </p>
        <button id="btn-jump-plans" type="button" class="btn btn-primary btn-sm">Explore Commercial Plans →</button>
      </div>
    `;
    $("btn-jump-plans")?.addEventListener("click", () => switchCustomerTab("plans"));
  } else {
    activeGrid.innerHTML = activeList
      .map(({ app: a, isMaint, isPilotBlocked, modInfo, lastUsed }) => {
        const dotClass = isMaint || isPilotBlocked ? "maint" : "live";
        const dotLabel = isMaint
          ? "⚠ Maintenance"
          : isPilotBlocked
          ? "◐ Pilot Rollout"
          : modInfo && modInfo.status !== "LIVE"
          ? "○ " + modInfo.status
          : "● Live & Ready";

        return `
          <article class="app-card">
            <div>
              <div class="app-card-head">
                <div class="app-icon" style="background:transparent;padding:0;">${getAppBrandIconHtml(a.id, 44)}</div>
                <span class="app-badge">${escapeHtml(a.badge)}</span>
              </div>
              <h3 class="app-title" style="margin-top:14px;">${escapeHtml(a.name)}</h3>
              <p class="app-desc">${escapeHtml(a.description)}</p>
              ${lastUsed ? `<div class="small-muted" style="margin-top:8px;font-size:11px;">${escapeHtml(lastUsed)}</div>` : ""}
            </div>
            <div class="app-footer">
              <span class="deploy-dot ${dotClass}">${escapeHtml(dotLabel)}</span>
              ${
                isMaint || isPilotBlocked
                  ? `<span class="small-muted" style="font-weight:700;">Paused for Upgrade</span>`
                  : `<a href="${escapeHtml(a.path)}" data-fv-launch="${escapeHtml(a.id)}" class="btn btn-primary btn-sm" style="background:${escapeHtml(a.color)};">Launch →</a>`
              }
            </div>
          </article>
        `;
      })
      .join("");

    // Validate EVERY module launch request against live subscription/activation rules + ensure SSO provisioning
    activeGrid.querySelectorAll("a[data-fv-launch]").forEach((link) => {
      link.addEventListener("click", async (ev) => {
        if (!currentUser || !customerProfile) return;
        ev.preventDefault();
        const modId = link.getAttribute("data-fv-launch");
        const targetHref = link.getAttribute("href");
        const verdict = evaluateModuleAccess({
          appId: modId,
          customerProfile,
          staffLink: activeStaffLink,
          releaseControl,
          isAdmin: false
        });
        if (!verdict.allowed) {
          flashAlert(verdict.reason, "warn");
          return;
        }
        const origText = link.textContent;
        link.textContent = "Verifying SSO...";
        try {
          if (["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm"].includes(modId)) {
            const p = preProvPromise || runRecoverableProvisioning(currentUser, customerProfile, activeWorkspaceUid, activeStaffLink, false);
            await Promise.race([p, new Promise((r) => setTimeout(r, 1400))]);
          }
        } catch {}
        link.textContent = origText;
        window.location.href = targetHref;
      });
    });
  }

  const lockedSection = $("locked-apps-section");
  const lockedGrid = $("locked-apps-grid");
  if (!lockedList.length) {
    hide("locked-apps-section");
  } else {
    show("locked-apps-section");
    lockedGrid.innerHTML = lockedList
      .map(({ app: a }) => `
        <article class="app-card locked">
          <div>
            <div class="app-card-head">
              <div class="app-icon" style="background:transparent;padding:0;opacity:0.82;">${getAppBrandIconHtml(a.id, 44)}</div>
              <span class="app-badge">From ${formatInr(a.defaultMonthlyInr)}/mo</span>
            </div>
            <h3 class="app-title" style="margin-top:14px;">${escapeHtml(a.name)}</h3>
            <p class="app-desc">${escapeHtml(a.description)}</p>
          </div>
          <div class="app-footer">
            <span class="small-muted" style="font-weight:700;">🔒 Add-On Module</span>
            <button type="button" class="btn btn-outline btn-sm" data-req-module="${escapeHtml(a.id)}">Request Access</button>
          </div>
        </article>
      `)
      .join("");

    lockedGrid.querySelectorAll("button[data-req-module]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const modId = btn.getAttribute("data-req-module");
        const mod = FLOWVERSE_APPS.find((x) => x.id === modId);
        await submitUpgradeRequest({
          requestedPlanId: "",
          requestedPlanName: mod ? `Add-On: ${mod.name}` : modId,
          requestedModules: [modId],
          notes: "Requested directly from FlowVerse My Apps Hub"
        });
      });
    });
  }
  refreshAppScopedToolGating();
}

// Submit Upgrade Request to Vendor Console Queue
async function submitUpgradeRequest({ requestedPlanId, requestedPlanName, requestedModules, notes }) {
  if (!currentUser) return;
  try {
    // Deduplicate against existing OPEN upgrade requests for the same plan/modules
    const existingSnap = await getDocs(query(collection(db, "flowverse_upgrade_requests"), where("uid", "==", currentUser.uid)));
    const reqKey = (requestedPlanId || (Array.isArray(requestedModules) ? [...requestedModules].sort().join(",") : requestedPlanName)).toLowerCase();
    const dup = existingSnap.docs
      .map((d) => d.data())
      .find((r) => {
        if (String(r.status || "").toUpperCase() !== "OPEN") return false;
        const k = (r.requestedPlanId || (Array.isArray(r.requestedModules) ? [...r.requestedModules].sort().join(",") : r.requestedPlanName || "")).toLowerCase();
        return k === reqKey;
      });
    if (dup) {
      flashAlert(`You already have an OPEN upgrade request for "${dup.requestedPlanName || requestedPlanName}". Our commercial team will activate it shortly.`, "info");
      return;
    }

    await addDoc(collection(db, "flowverse_upgrade_requests"), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      companyName: customerProfile?.companyName || currentUser.displayName || "Business",
      phone: customerProfile?.phone || "",
      currentPlanName: customerProfile?.planName || "",
      requestedPlanId: requestedPlanId || "",
      requestedPlanName: requestedPlanName || "Custom Upgrade",
      requestedModules: Array.isArray(requestedModules) ? requestedModules : [],
      notes: notes || "",
      status: "OPEN",
      vendorReply: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    flashAlert(`Upgrade request sent for "${requestedPlanName}". Our commercial team will activate it soon.`, "ok");
    await loadPlansAndRequests();
  } catch (err) {
    flashAlert("Could not submit upgrade request: " + (err.message || err.code), "error");
  }
}

// Load Plans & Customer Upgrade Requests
async function loadPlansAndRequests() {
  const grid = $("customer-plans-grid");
  const reqList = $("customer-upgrade-list");
  if (grid) grid.innerHTML = '<p class="small-muted">Loading commercial plans...</p>';
  if (reqList) reqList.innerHTML = '<p class="small-muted">Loading your requests...</p>';

  try {
    const snap = await getDocs(collection(db, "flowverse_plans"));
    const dbPlans = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => p.active !== false && p.showInCustomerCatalog !== false);
    catalogPlans = dbPlans.length ? mergeAndUpgradeSuitePlans(dbPlans).plans : DEFAULT_COMMERCIAL_PLANS;
  } catch {
    catalogPlans = DEFAULT_COMMERCIAL_PLANS;
  }

  renderPlansCatalogWithRecommendations();
  renderSelfRenewalPortal();

  // Load my upgrade requests (single-field where -> no composite index needed!)
  if (currentUser && reqList) {
    try {
      const rq = query(collection(db, "flowverse_upgrade_requests"), where("uid", "==", currentUser.uid));
      const rsnap = await getDocs(rq);
      myUpgradeRequests = rsnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (!myUpgradeRequests.length) {
        reqList.innerHTML = '<p class="small-muted">No upgrade requests submitted yet.</p>';
      } else {
        reqList.innerHTML = myUpgradeRequests
          .map((r) => {
            const st = String(r.status || "OPEN").toUpperCase();
            return `
              <div class="item-card">
                <div>
                  <strong>${escapeHtml(r.requestedPlanName || "Upgrade Request")}</strong>
                  <div class="small-muted">Submitted: ${escapeHtml(formatTimestamp(r.createdAt))}</div>
                  ${r.vendorReply ? `<div class="small-muted" style="margin-top:4px;color:#0f172a;"><strong>Vendor note:</strong> ${escapeHtml(r.vendorReply)}</div>` : ""}
                </div>
                <span class="status-badge ${st === "OPEN" ? "badge-open" : "badge-resolved"}">${escapeHtml(st)}</span>
              </div>
            `;
          })
          .join("");
      }
    } catch (err) {
      reqList.innerHTML = `<div class="alert alert-warn">Could not load requests: ${escapeHtml(err.message)}</div>`;
    }
  }

  // Load Customer's own GST Subscription Invoices (for CA / ITC filing)
  const invBox = $("customer-invoices-list");
  if (currentUser && activeWorkspaceUid && invBox) {
    invBox.innerHTML = '<p class="small-muted">Loading GST subscription invoices...</p>';
    try {
      const iq = query(collection(db, "flowverse_invoices"), where("workspaceUid", "==", activeWorkspaceUid));
      const isnap = await getDocs(iq);
      const myInvs = isnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (!myInvs.length) {
        invBox.innerHTML = '<p class="small-muted">No GST subscription invoices issued yet. Once your paid plan is billed, your GST tax invoices appear here automatically.</p>';
      } else {
        invBox.innerHTML = myInvs
          .map((inv) => {
            const st = String(inv.status || "UNPAID").toUpperCase();
            const fuMeta = classifyGstBillingFollowUp(inv);
            const cls = st === "PAID" ? "badge-active" : st === "CANCELLED" ? "badge-suspended" : "badge-trial";
            const taxStr = inv.isInterState
              ? `IGST ${formatInr(inv.igstInr)}`
              : `CGST ${formatInr(inv.cgstInr)} + SGST ${formatInr(inv.sgstInr)}`;
            return `
              <div class="item-card">
                <div>
                  <strong>${escapeHtml(inv.invoiceNo)} · ${escapeHtml(inv.planName || "FlowVerse-ERP")}</strong>
                  <div class="small-muted">Date: ${escapeHtml(inv.invoiceDate || "")} · SAC ${escapeHtml(inv.sacCode || "998314")} · Taxable: ${formatInr(inv.taxableInr)} · ${escapeHtml(taxStr)}</div>
                  <div style="font-weight:800;margin-top:3px;">Total: ${formatInr(inv.grandTotalInr)} ${inv.paymentRef ? `· Ref: <code>${escapeHtml(inv.paymentRef)}</code>` : ""}</div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <span class="status-badge ${cls}">${escapeHtml(st)}</span>${fuMeta.needsFollowUp ? `<span class="badge badge-trial" style="font-size:10.5px;">${escapeHtml(fuMeta.cadenceLabel)} · Bal ${formatInr(fuMeta.balanceDueInr)}</span>` : ""}
                  <button type="button" class="btn btn-outline btn-sm" data-cust-print-inv="${escapeHtml(inv.id)}">🖨️ View / Print</button>
                </div>
              </div>`;
          })
          .join("");

        invBox.querySelectorAll("button[data-cust-print-inv]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const inv = myInvs.find((x) => x.id === btn.getAttribute("data-cust-print-inv"));
            if (!inv) return;
            openCustomerTaxInvoicePrint(inv);
          });
        });
      }
    } catch (err) {
      invBox.innerHTML = `<div class="alert alert-warn">Could not load invoices: ${escapeHtml(err.message)}</div>`;
    }
  }
}

$("btn-reload-plans")?.addEventListener("click", (ev) => withButtonFeedback(ev.currentTarget, "Refreshing...", async () => { await loadPlansAndRequests(); flashAlert("Commercial plans & requests refreshed.", "ok"); }));

// Business Profile & Safety
function populateProfileForm() {
  const c = customerProfile || {};
  $("prof-company").value = c.companyName || "";
  $("prof-owner").value = c.ownerName || currentUser?.displayName || "";
  $("prof-phone").value = c.phone || "";
  $("prof-btype").value = c.businessType || "Distribution";
  $("prof-gstin").value = c.gstin || "";
  $("prof-pan").value = c.pan || "";
  $("prof-city").value = c.city || "";
  $("prof-state").value = c.state || "";

  const isStaff = Boolean(activeStaffLink);
  const profForm = $("form-profile");
  if (profForm) {
    profForm.querySelectorAll("input, select, button[type='submit']").forEach((el) => {
      el.disabled = isStaff;
    });
    const subBtn = profForm.querySelector("button[type='submit']");
    if (subBtn) {
      subBtn.textContent = isStaff
        ? "🔒 Business Owner Only (Read-Only for Team Staff)"
        : "Save Business Profile";
    }
  }

  const restorePanel = $("panel-workspace-restore");
  if (restorePanel) restorePanel.classList.toggle("hidden", isStaff);

  const box = $("safety-info-box");
  if (box) {
    box.innerHTML = `
      <div class="item-card">
        <div>
          <strong>Workspace Identity &amp; Security</strong>
          <div class="small-muted">Email: ${escapeHtml(currentUser?.email || "")} · UID: <code>${escapeHtml(currentUser?.uid || "")}</code></div>
          <div class="small-muted">Origin: <code>${escapeHtml(window.location.origin)}</code> · FlowVerse Console v${escapeHtml(FLOWVERSE_VERSION)}</div>
        </div>
        <span class="status-badge badge-active">SSO PROTECTED</span>
      </div>
      <div class="item-card">
        <div>
          <strong>Offline Sync &amp; Local Backup Health</strong>
          <div class="small-muted">${(() => {
            let ts = 0;
            try { ts = Number(localStorage.getItem(LAST_BACKUP_TS_KEY) || 0); } catch {}
            const m = loadCachedHubMasters(activeWorkspaceUid);
            const bText = ts ? "Last Local Backup: " + formatTimestamp(new Date(ts)) : "No local backup downloaded yet (recommended weekly)";
            return `${escapeHtml(bText)} · Cached Hub Masters: ${m.branches.length} Branches, ${m.parties.length} Parties, ${m.items.length} Items`;
          })()}</div>
        </div>
        <span class="status-badge ${navigator.onLine !== false ? "badge-active" : "badge-trial"}">${navigator.onLine !== false ? "ONLINE" : "OFFLINE CACHE"}</span>
      </div>
    `;
  }
}

$("form-profile")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  if (activeStaffLink) {
    flashAlert("Only the Business Owner can modify company statutory profile details.", "warn");
    return;
  }
  const gstin = $("prof-gstin").value.trim().toUpperCase();
  const pan = $("prof-pan").value.trim().toUpperCase();
  if (!isValidGstin(gstin)) {
    flashAlert("Invalid GSTIN format. Leave blank or enter a valid 15-character Indian GSTIN.", "error");
    return;
  }
  if (!isValidPan(pan)) {
    flashAlert("Invalid PAN format. Leave blank or enter a valid 10-character Indian PAN.", "error");
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  const payload = {
    companyName: $("prof-company").value.trim(),
    ownerName: $("prof-owner").value.trim(),
    phone: $("prof-phone").value.trim(),
    businessType: $("prof-btype").value,
    gstin,
    pan,
    city: $("prof-city").value.trim(),
    state: $("prof-state").value.trim(),
    preferredLang: lang,
    updatedAt: serverTimestamp()
  };

  try {
    const prevSnap = {
      companyName: customerProfile?.companyName || "",
      ownerName: customerProfile?.ownerName || "",
      phone: customerProfile?.phone || "",
      gstin: customerProfile?.gstin || "",
      pan: customerProfile?.pan || "",
      city: customerProfile?.city || "",
      state: customerProfile?.state || ""
    };
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), payload);
    customerProfile = { ...(customerProfile || {}), ...payload };
    saveOfflineSnapshot(currentUser.uid, customerProfile);
    await writeWorkspaceAuditLog("PROFILE_UPDATED", currentUser.uid, "Updated business statutory profile", prevSnap, {
      companyName: payload.companyName,
      ownerName: payload.ownerName,
      phone: payload.phone,
      gstin: payload.gstin,
      pan: payload.pan,
      city: payload.city,
      state: payload.state
    });
    renderAppsView();
    flashAlert("Business profile saved & recorded in MCA immutable audit trail.", "ok");
  } catch (err) {
    flashAlert("Could not update profile: " + (err.message || err.code), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

$("btn-copy-diag")?.addEventListener("click", async () => {
  const diag = [
    `FlowVerse Diagnostics v${FLOWVERSE_VERSION}`,
    `Email: ${currentUser?.email || "-"}`,
    `UID: ${currentUser?.uid || "-"}`,
    `Company: ${customerProfile?.companyName || "-"}`,
    `Status: ${customerProfile?.status || "-"}`,
    `Modules: ${(customerProfile?.enabledApps || []).join(", ") || "None"}`,
    `Build: ${buildManifest?.builtAtIst || "-"}`,
    `Online: ${navigator.onLine}`,
    `Browser: ${navigator.userAgent}`
  ].join("\n");
  try {
    await navigator.clipboard.writeText(diag);
    flashAlert("Diagnostics copied! Paste into WhatsApp or a support ticket.", "ok");
  } catch {
    flashAlert("Copy blocked by browser; screenshot your UID above for support.", "warn");
  }
});

$("btn-clear-cache")?.addEventListener("click", async () => {
  try {
    localStorage.removeItem(CACHE_KEY);
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
  window.location.reload();
});

$("btn-send-pw-reset")?.addEventListener("click", async () => {
  if (!currentUser?.email) return;
  try {
    await sendPasswordResetEmail(auth, currentUser.email);
    flashAlert("Password reset link emailed to " + currentUser.email + ".", "ok");
  } catch (err) {
    flashAlert("Could not send reset email: " + err.message, "error");
  }
});

// Support Tickets & Health
$("form-ticket")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    await addDoc(collection(db, "flowverse_tickets"), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      companyName: customerProfile?.companyName || "",
      phone: customerProfile?.phone || "",
      module: $("ticket-module").value,
      priority: $("ticket-priority").value,
      subject: $("ticket-subject").value.trim(),
      description: $("ticket-desc").value.trim(),
      status: "OPEN",
      vendorReply: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
    flashAlert("Support ticket submitted! Our team will respond shortly.", "ok");
    await loadTicketsAndHealth();
  } catch (err) {
    flashAlert("Could not submit ticket: " + (err.message || err.code), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

async function loadTicketsAndHealth() {
  const listEl = $("customer-tickets-list");
  if (listEl && currentUser) {
    listEl.innerHTML = '<p class="small-muted">Loading tickets...</p>';
    try {
      const tq = query(collection(db, "flowverse_tickets"), where("uid", "==", currentUser.uid));
      const tsnap = await getDocs(tq);
      myTickets = tsnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (!myTickets.length) {
        listEl.innerHTML = '<p class="small-muted">No support tickets raised yet.</p>';
      } else {
        listEl.innerHTML = myTickets
          .map((t) => {
            const st = String(t.status || "OPEN").toUpperCase();
            return `
              <div class="item-card">
                <div>
                  <strong>[${escapeHtml(t.priority || "NORMAL")}] ${escapeHtml(t.subject || "Ticket")}</strong>
                  <div class="small-muted">Module: ${escapeHtml(t.module || "console")} · ${escapeHtml(formatTimestamp(t.createdAt))}</div>
                  <div class="small-muted" style="margin-top:4px;">${escapeHtml(t.description || "")}</div>
                  ${t.vendorReply ? `<div class="small-muted" style="margin-top:6px;color:#0f172a;"><strong>Support Reply:</strong> ${escapeHtml(t.vendorReply)}</div>` : ""}
                </div>
                <span class="status-badge ${st === "OPEN" ? "badge-open" : "badge-resolved"}">${escapeHtml(st)}</span>
              </div>
            `;
          })
          .join("");
      }
    } catch (err) {
      listEl.innerHTML = `<div class="alert alert-warn">Could not load tickets: ${escapeHtml(err.message)}</div>`;
    }
  }

  // Render Release Notes & Health
  const wn = $("whats-new-box");
  if (wn) {
    if (releaseControl.releaseNotes) {
      wn.innerHTML = `<div><strong>What's New (${escapeHtml(releaseControl.currentVersion || FLOWVERSE_VERSION)}):</strong> ${escapeHtml(releaseControl.releaseNotes)}</div>`;
      show("whats-new-box");
    } else {
      hide("whats-new-box");
    }
  }

  const ts = $("health-timestamp");
  const modBox = $("health-modules-list");
  if (ts) ts.textContent = buildManifest ? "Last Build: " + (buildManifest.builtAtIst || "") : "Live Status";
  if (modBox) {
    const states = releaseControl.moduleStates || {};
    modBox.innerHTML = FLOWVERSE_APPS.map((a) => {
      const st = releaseControl.globalMaintenance ? "MAINTENANCE" : String(states[a.id] || "LIVE").toUpperCase();
      return `
        <div class="item-card">
          <div>
            <strong style="display:inline-flex;align-items:center;gap:6px;">${getAppBrandIconHtml(a.id, 18)} ${escapeHtml(a.name)}</strong>
            <div class="small-muted">Path: <code>${escapeHtml(a.path)}</code></div>
          </div>
          <span class="status-badge ${st === "LIVE" ? "badge-active" : "badge-trial"}">${escapeHtml(st)}</span>
        </div>
      `;
    }).join("");
  }
}

$("btn-reload-tickets")?.addEventListener("click", (ev) => withButtonFeedback(ev.currentTarget, "Refreshing...", async () => { await loadTicketsAndHealth(); flashAlert("Support tickets & system health refreshed.", "ok"); }));

let lastProvisionReport = null;
let onboardingChecklistCollapsed = false;
let pendingRestorePreview = null;

async function runRecoverableProvisioning(user, cust, wsUid, staffLink, force = false) {
  const rep = await ensureWorkspaceProvisioned({
    db,
    user,
    customerProfile: cust,
    workspaceUid: wsUid,
    staffLink,
    force
  });
  lastProvisionReport = rep;
  const card = $("prov-recovery-card");
  const msg = $("prov-recovery-msg");
  if (card && msg) {
    if (!rep.ok && rep.failedSteps.length > 0) {
      msg.textContent = `Incomplete steps: ${rep.failedSteps.join(" · ")}. Tap Repair to complete cleanly without creating duplicates.`;
      show("prov-recovery-card");
    } else {
      hide("prov-recovery-card");
    }
  }
  return rep;
}

function renderCustomerIdentityPill(user, profile, staffLink) {
  const pill = $("topbar-user-pill");
  if (!pill || !user) return;
  const email = String(user.email || profile?.email || "").trim();
  const name = String(
    staffLink?.name ||
    staffLink?.displayName ||
    profile?.ownerName ||
    user.displayName ||
    (email ? email.split("@")[0] : "") ||
    "User"
  ).trim();
  pill.innerHTML = `<span class="fv-id-name">👤 ${escapeHtml(name)}</span>${email ? `<span class="fv-id-email">✉ ${escapeHtml(email)}</span>` : ""}`;
  pill.title = email ? `${name} (${email})` : name;
}

if ($("auth-version-short")) $("auth-version-short").textContent = FLOWVERSE_SHORT_VERSION;
if ($("footer-version-short")) $("footer-version-short").textContent = FLOWVERSE_SHORT_VERSION;

// Hydrate Customer Workspace (v20 Fast Boot: Instant SWR Paint + 1-Round-Trip Parallel Hydration)
async function hydrateCustomerWorkspace(user) {
  currentUser = user;
  try { localStorage.setItem(SSO_ACTIVE_KEY, user.uid); } catch {}
  hide("view-loading");
  hide("view-auth");
  hide("auth-customer-guide");
  show("topbar-user-area");
  show("view-workspace");
  renderCustomerIdentityPill(user, customerProfile, activeStaffLink);

  // 1. INSTANT CACHED PAINT (< 50ms) — zero blank spinner for returning users!
  const cachedSnap = loadOfflineSnapshot(user.uid);
  if (cachedSnap) {
    customerProfile = cachedSnap;
    activeWorkspaceUid = cachedSnap.uid || user.uid;
    renderAppsView();
  }

  // 2. Non-blocking manifest fetch in background (never blocks workspace paint!)
  loadBuildManifest().then(() => {
    if (currentUser && customerProfile) renderAppsView();
  }).catch(() => {});

  // 3. NETWORK-SAFE SINGLE PARALLEL ROUND-TRIP (never mistakes a transient read error for a missing doc!)
  try {
    const [staffRes, ownCustRes, relSnap] = await Promise.all([
      getDoc(doc(db, "flowverse_staff_links", user.uid)).then((snap) => ({ ok: true, snap })).catch((err) => ({ ok: false, err })),
      getDoc(doc(db, "flowverse_customers", user.uid)).then((snap) => ({ ok: true, snap })).catch((err) => ({ ok: false, err })),
      getDoc(doc(db, "flowverse_platform", "release_control")).catch(() => null)
    ]);

    releaseControl = relSnap && relSnap.exists() ? relSnap.data() : {};
    const sData = staffRes.ok && staffRes.snap.exists() ? staffRes.snap.data() : null;
    let custSnap = ownCustRes.ok ? ownCustRes.snap : null;
    let custReadSucceeded = ownCustRes.ok;

    if (sData && sData.active === true) {
      activeStaffLink = sData;
      activeWorkspaceUid = sData.workspaceUid;
      hide("btn-open-wizard");
      if (activeWorkspaceUid !== user.uid) {
        custSnap = await getDoc(doc(db, "flowverse_customers", activeWorkspaceUid));
        custReadSucceeded = true;
      }
    } else {
      activeStaffLink = null;
      activeWorkspaceUid = user.uid;
      show("btn-open-wizard");
      if (sData && sData.active === false) {
        flashAlert("Your team staff link was paused by the Business Owner. Contact your manager or enter a new invite code under Team & MCA Audit.", "warn");
      }
    }

    if (!custReadSucceeded) {
      throw ownCustRes.err || new Error("Temporary network error reading workspace record.");
    }

    if (custSnap && custSnap.exists()) {
      customerProfile = custSnap.data();
      clearPendingRegistrationDraft();
    } else if (activeStaffLink) {
      customerProfile = {
        uid: activeWorkspaceUid,
        companyName: activeStaffLink.companyName || "Linked Workspace",
        status: "PENDING",
        enabledApps: []
      };
    } else {
      // Recover exact signup fields if browser/network interrupted registration right after Auth creation
      const draft = loadPendingRegistrationDraft(user.email);
      customerProfile = {
        uid: user.uid,
        email: user.email || "",
        ownerName: draft?.ownerName || user.displayName || "",
        companyName: draft?.companyName || user.displayName || "My Business",
        phone: draft?.phone || "",
        businessType: draft?.businessType || "Distribution",
        city: draft?.city || "",
        state: "",
        gstin: "",
        pan: "",
        preferredLang: draft?.preferredLang || lang,
        workspaceMode: "SIMPLE",
        onboardingCompleted: false,
        status: "PENDING",
        planId: "",
        planName: "Awaiting Plan Allocation",
        enabledApps: [],
        lockedModules: [],
        releaseChannel: "STABLE",
        quotas: { maxUsers: 5, maxBranches: 1, maxStorageMb: 100, maxGstins: 1 },
        validUntil: "",
        termsVersion: draft?.termsVersion || "v23"
      };
      const initBatch = writeBatch(db);
      initBatch.set(doc(db, "flowverse_customers", user.uid), {
        ...customerProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      initBatch.set(doc(db, "flowverse_workspaces", user.uid), {
        workspaceUid: user.uid,
        ownerUid: user.uid,
        companyName: customerProfile.companyName,
        workspaceMode: "SIMPLE",
        provisioningVersion: FLOWVERSE_VERSION,
        enabledApps: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await initBatch.commit();
      clearPendingRegistrationDraft();
    }
    saveOfflineSnapshot(user.uid, customerProfile);
  } catch (err) {
    if (!customerProfile) {
      flashAlert("Could not load workspace details: " + (err.message || err.code), "warn");
    } else {
      flashAlert("Loaded cached workspace snapshot (offline/reconnecting). Live license verification requires internet.", "warn");
    }
  }

  renderReleaseBanner();
  renderAppsView();

  // 4. Proactive idempotent workspace & module SSO provisioning (recoverable, zero duplicates!)
  preProvPromise = runRecoverableProvisioning(user, customerProfile, activeWorkspaceUid, activeStaffLink, false);

  // 5. Lazy non-blocking background sync of Shared Hub Masters cache + debounced Spark Telemetry
  if (activeWorkspaceUid) {
    setTimeout(() => {
      loadSharedMastersMod().then(({ syncHubMastersToCache, publishWorkspaceTelemetry }) => {
        syncHubMastersToCache(db, activeWorkspaceUid).then((cached) => {
          publishWorkspaceTelemetry(db, {
            workspaceUid: activeWorkspaceUid,
            companyName: customerProfile?.companyName || "",
            primaryGstin: customerProfile?.gstin || "",
            workspaceMode: customerProfile?.workspaceMode || "SIMPLE",
            enabledAppsCount: (customerProfile?.enabledApps || []).length,
            staffSeatsUsed: 1 + workspaceStaffList.filter((s) => s.active !== false).length,
            moduleId: "console",
            masters: cached
          }, false);
        }).catch(() => {});
      }).catch(() => {});
    }, 800);
  }

  // Auto-open 3-Min Setup Wizard once for new Business Owners (never interrupts invited staff or ?next= redirects)
  if (
    !activeStaffLink &&
    customerProfile &&
    customerProfile.onboardingCompleted !== true &&
    !wizardAutoPrompted &&
    !REQUESTED_NEXT_PATH &&
    !REQUESTED_INVITE_CODE
  ) {
    wizardAutoPrompted = true;
    openSetupWizard(1);
  }

  if (REQUESTED_INVITE_CODE && !activeStaffLink) { await previewInviteCode(REQUESTED_INVITE_CODE); }

  if (REQUESTED_GUIDE_OPEN) { openShowMeHowModal(); }

  if (REQUESTED_TAB && ["apps", "plans", "masters", "team", "profile", "support"].includes(REQUESTED_TAB)) {
    switchCustomerTab(REQUESTED_TAB);
  }

  // If user arrived from a module login gate (?next=/restaurant/), auto-continue cleanly if that module is unlocked
  if (REQUESTED_NEXT_PATH && !nextRedirectHandled) {
    nextRedirectHandled = true;
    const targetApp = FLOWVERSE_APPS.find((a) => a.path === REQUESTED_NEXT_PATH);
    const cust = customerProfile || {};
    const st = String(cust.status || "PENDING").toUpperCase();
    const enabled = Array.isArray(cust.enabledApps) ? cust.enabledApps : [];
    const expired = isSubscriptionExpired(cust);
    if (targetApp && (st === "ACTIVE" || st === "TRIAL") && !expired && enabled.includes(targetApp.id)) {
      window.location.replace(targetApp.path);
      return;
    }
    if (targetApp) {
      flashAlert(
        `Signed in! ${targetApp.name} is not active on this workspace yet — review your plan or request access below.`,
        "info"
      );
    }
  }
}

onAuthStateChanged(auth, async (user) => {
  if (isSigningUp) return;
  if (!user || user.isAnonymous) {
    currentUser = null;
    customerProfile = null;
    activeStaffLink = null;
    activeWorkspaceUid = null;
    pendingInvitePreview = null;
    workspaceStaffList = [];
    workspaceInvitesList = [];
    workspaceAuditLogs = [];
    practiceSandboxOpen = false;
    wizardAutoPrompted = false;
    hide("practice-sandbox-container");
    hide("modal-setup-wizard");
    hide("modal-wa-reminder");
    hide("modal-show-me-how");
    hide("prov-recovery-card");
    hide("self-diag-results");
    hide("restore-preview-container");
    pendingRestorePreview = null;
    lastProvisionReport = null;
    preProvPromise = null;
    clearPendingRegistrationDraft();
    hide("invite-accept-banner");
    hide("view-loading");
    hide("view-workspace");
    hide("topbar-user-area");
    hide("release-banner");
    show("view-auth");
    show("auth-customer-guide");
    renderAuthGuide();
    return;
  }
  await hydrateCustomerWorkspace(user);
});

// Password show/hide toggles (tablet-friendly)
document.querySelectorAll("button[data-toggle-pw]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const inp = $(btn.getAttribute("data-toggle-pw"));
    if (!inp) return;
    const isHidden = inp.type === "password";
    inp.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "🙈" : "👁";
  });
});

// Change Password Modal Logic
function openChangePwModal() {
  hide("cpw-alert");
  $("form-change-pw")?.reset();
  show("modal-change-pw");
}

function closeChangePwModal() {
  hide("modal-change-pw");
  $("form-change-pw")?.reset();
}

function flashModalCpw(msg, type = "error") {
  const el = $("cpw-alert");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = msg;
  show("cpw-alert");
}

$("btn-open-change-pw")?.addEventListener("click", openChangePwModal);
$("btn-profile-change-pw")?.addEventListener("click", openChangePwModal);
$("btn-close-change-pw")?.addEventListener("click", closeChangePwModal);
$("modal-change-pw")?.addEventListener("click", (ev) => {
  if (ev.target === $("modal-change-pw")) closeChangePwModal();
});

$("btn-modal-forgot-pw")?.addEventListener("click", async () => {
  if (!currentUser?.email) return;
  try {
    await sendPasswordResetEmail(auth, currentUser.email);
    flashModalCpw("Password reset link sent to " + currentUser.email + ". Check Inbox & Spam.", "ok");
  } catch (err) {
    flashModalCpw("Could not send reset email: " + friendlyAuthError(err), "error");
  }
});

$("form-change-pw")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hide("cpw-alert");
  if (!currentUser || !currentUser.email) return;

  const currentPw = $("cpw-current").value;
  const newPw = $("cpw-new").value;
  const confirmPw = $("cpw-confirm").value;

  if (newPw.length < 6) {
    flashModalCpw("New password must be at least 6 characters.", "error");
    return;
  }
  if (newPw !== confirmPw) {
    flashModalCpw("New password and confirmation do not match.", "error");
    return;
  }
  if (newPw === currentPw) {
    flashModalCpw("New password must be different from your current password.", "warn");
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Updating password...";
  }

  try {
    const cred = EmailAuthProvider.credential(currentUser.email, currentPw);
    await reauthenticateWithCredential(currentUser, cred);
    await updatePassword(currentUser, newPw);
    closeChangePwModal();
    await writeWorkspaceAuditLog("PASSWORD_CHANGED", currentUser.uid, "User updated login password via Customer Portal");
    flashAlert("Password updated successfully! Use your new password on your next sign-in.", "ok");
  } catch (err) {
    flashModalCpw("Could not change password: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Update Password";
    }
  }
});

// ===== PHASE 1: HUB STAFF MANAGEMENT, QUOTA ENFORCEMENT & MCA RULE 3(1) AUDIT TRAIL =====
async function writeWorkspaceAuditLog(action, target, summary, beforeSnapshot = null, afterSnapshot = null) {
  if (!currentUser || !activeWorkspaceUid) return;
  if (activeStaffLink && WORKSPACE_STAFF_ROLES[activeStaffLink.role]?.readOnly) return;
  try {
    await addDoc(collection(db, "flowverse_workspace_audit_logs"), {
      workspaceUid: activeWorkspaceUid,
      actorUid: currentUser.uid,
      actorEmail: currentUser.email || "",
      actorRole: activeStaffLink ? activeStaffLink.role : "workspace_owner",
      action,
      target: String(target || ""),
      summary: String(summary || ""),
      beforeSnapshot: beforeSnapshot || null,
      afterSnapshot: afterSnapshot || null,
      immutableStandard: "MCA_RULE_3_1",
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[FlowVerse Workspace Audit]", err);
  }
}

function downloadClientFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function previewInviteCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code || !currentUser) return;
  try {
    const snap = await getDoc(doc(db, "flowverse_staff_invites", code));
    if (!snap.exists()) {
      flashAlert(`Invite code "${code}" was not found. Please check the code with your Business Owner.`, "error");
      return;
    }
    const inv = snap.data();
    if (inv.status !== "OPEN") {
      flashAlert(`Invite code "${code}" is already ${inv.status}. Request a fresh invite code from your Business Owner.`, "warn");
      return;
    }
    if (inv.workspaceUid === currentUser.uid) {
      flashAlert("You are already the Business Owner of this workspace — share this invite code with your staff member.", "info");
      return;
    }
    pendingInvitePreview = { code, ...inv };
    const roleLabel = WORKSPACE_STAFF_ROLES[inv.role]?.label || inv.role;
    const mods = (inv.allowedApps || []).map((id) => FLOWVERSE_APPS.find((a) => a.id === id)?.shortName || id).join(", ");
    $("invite-accept-title").textContent = `🤝 Join ${inv.companyName || "Business Workspace"}`;
    $("invite-accept-details").textContent = `Code: ${code} · Role: ${roleLabel} · Modules: ${mods || "Assigned modules"}`;
    show("invite-accept-banner");
  } catch (err) {
    flashAlert("Could not verify invite code: " + (err.message || err.code), "error");
  }
}

$("btn-dismiss-invite")?.addEventListener("click", () => {
  pendingInvitePreview = null;
  hide("invite-accept-banner");
});

$("btn-accept-invite")?.addEventListener("click", async () => {
  if (!pendingInvitePreview || !currentUser) return;
  const btn = $("btn-accept-invite");
  btn.disabled = true;
  btn.textContent = "Joining...";
  const inv = pendingInvitePreview;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "flowverse_staff_invites", inv.code), {
      status: "CLAIMED",
      claimedByUid: currentUser.uid,
      claimedByEmail: currentUser.email || "",
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.set(doc(db, "flowverse_staff_links", currentUser.uid), {
      uid: currentUser.uid,
      workspaceUid: inv.workspaceUid,
      companyName: inv.companyName || "",
      email: currentUser.email || "",
      displayName: currentUser.displayName || inv.staffName || currentUser.email || "",
      role: inv.role,
      allowedApps: Array.isArray(inv.allowedApps) ? inv.allowedApps : [],
      inviteCode: inv.code,
      active: true,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.set(doc(db, "flowverse_workspaces", inv.workspaceUid, "staff", currentUser.uid), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      displayName: currentUser.displayName || inv.staffName || currentUser.email || "",
      role: inv.role,
      allowedApps: Array.isArray(inv.allowedApps) ? inv.allowedApps : [],
      inviteCode: inv.code,
      active: true,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await batch.commit();
    pendingInvitePreview = null;
    hide("invite-accept-banner");
    flashAlert(`Welcome to ${inv.companyName || "the team"}! Your modules are now ready.`, "ok");
    await hydrateCustomerWorkspace(currentUser);
    await writeWorkspaceAuditLog("STAFF_JOINED", currentUser.uid, `${currentUser.email} joined as ${inv.role} using ${inv.code}`);
  } catch (err) {
    flashAlert("Could not accept team invite: " + (err.message || err.code), "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "✔ Accept & Join Team";
  }
});

$("form-redeem-code")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = ($("redeem-code-input")?.value || "").trim().toUpperCase();
  if (!code) return;
  await previewInviteCode(code);
});

function renderInviteModuleChips() {
  const wrap = $("inv-modules-grid");
  if (!wrap) return;
  const ownerApps = Array.isArray(customerProfile?.enabledApps) ? customerProfile.enabledApps : [];
  if (!ownerApps.length) {
    wrap.innerHTML = '<span class="small-muted">No active modules allocated yet. Once your plan is active, you can assign modules to staff here.</span>';
    return;
  }
  wrap.innerHTML = FLOWVERSE_APPS.filter((a) => ownerApps.includes(a.id))
    .map(
      (a) => `
        <label class="mod-chip on">
          <input type="checkbox" value="${escapeHtml(a.id)}" checked />
          <span style="display:inline-flex;align-items:center;gap:5px;">${getAppBrandIconHtml(a.id, 16)} ${escapeHtml(a.shortName)}</span>
        </label>
      `
    )
    .join("");
  wrap.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener("change", () => cb.closest(".mod-chip")?.classList.toggle("on", cb.checked));
  });
}

async function loadTeamAndAudit() {
  if (!currentUser || !activeWorkspaceUid) return;

  const isOwner = !activeStaffLink;
  if (isOwner) {
    show("team-owner-section");
    show("team-redeem-panel");
    renderInviteModuleChips();
  } else {
    hide("team-owner-section");
    hide("team-redeem-panel");
  }

  // 1. Load staff & invites for Workspace Owner
  if (isOwner) {
    try {
      const [staffSnap, invSnap] = await Promise.all([
        getDocs(collection(db, "flowverse_workspaces", activeWorkspaceUid, "staff")),
        getDocs(query(collection(db, "flowverse_staff_invites"), where("workspaceUid", "==", activeWorkspaceUid)))
      ]);
      workspaceStaffList = staffSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      workspaceInvitesList = invSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      const maxUsers = Math.max(1, Number(customerProfile?.quotas?.maxUsers || 5));
      const activeStaffCount = workspaceStaffList.filter((s) => s.active !== false).length;
      const openInvitesCount = workspaceInvitesList.filter((i) => i.status === "OPEN").length;
      const usedSeats = 1 + activeStaffCount;
      const pct = Math.min(100, Math.round((usedSeats / maxUsers) * 100));

      $("team-quota-label").textContent = `Seats Used: ${usedSeats} / ${maxUsers} (${openInvitesCount} open invite${openInvitesCount === 1 ? "" : "s"})`;
      $("team-quota-hint").textContent = usedSeats >= maxUsers ? "Quota reached — upgrade plan for more seats" : `${maxUsers - usedSeats} seat(s) available`;
      const bar = $("team-quota-bar");
      if (bar) {
        bar.style.width = `${pct}%`;
        bar.classList.toggle("full", usedSeats >= maxUsers);
      }

      renderInvitesList();
      renderStaffMembersList();
    } catch (err) {
      flashAlert("Could not load workspace team: " + (err.message || err.code), "warn");
    }
  }

  // 2. Load immutable MCA Workspace Audit Trail (visible to Owner AND CA / Auditor!)
  const auditEl = $("workspace-audit-list");
  if (auditEl) {
    auditEl.innerHTML = '<p class="small-muted">Loading MCA immutable edit log...</p>';
    try {
      const aq = query(collection(db, "flowverse_workspace_audit_logs"), where("workspaceUid", "==", activeWorkspaceUid));
      const asnap = await getDocs(aq);
      workspaceAuditLogs = asnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (!workspaceAuditLogs.length) {
        auditEl.innerHTML = '<p class="small-muted">No workspace audit entries recorded yet. Profile updates, team changes, and password updates are automatically logged here.</p>';
      } else {
        auditEl.innerHTML = workspaceAuditLogs
          .slice(0, 60)
          .map((l) => {
            let diffHtml = "";
            if (l.beforeSnapshot && l.afterSnapshot) {
              const changes = Object.keys(l.afterSnapshot)
                .filter((k) => String(l.beforeSnapshot[k] ?? "") !== String(l.afterSnapshot[k] ?? ""))
                .map((k) => `${k}: "${l.beforeSnapshot[k] || "—"}" → "${l.afterSnapshot[k] || "—"}"`);
              if (changes.length) {
                diffHtml = `<div class="audit-diff">${escapeHtml(changes.join(" | "))}</div>`;
              }
            }
            return `
              <div class="item-card" style="flex-direction:column;gap:4px;">
                <div style="width:100%;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <strong>${escapeHtml(l.action)}</strong>
                  <span class="small-muted">${escapeHtml(formatTimestamp(l.createdAt))}</span>
                </div>
                <div class="small-muted">${escapeHtml(l.summary || "")}</div>
                <div class="small-muted" style="font-size:11px;">Actor: ${escapeHtml(l.actorEmail || l.actorUid)} (${escapeHtml(l.actorRole || "")}) · Immutable MCA Rule 3(1)</div>
                ${diffHtml}
              </div>
            `;
          })
          .join("");
      }
    } catch (err) {
      auditEl.innerHTML = `<div class="alert alert-warn">Could not load audit trail: ${escapeHtml(err.message)}</div>`;
    }
  }
}

function renderInvitesList() {
  const el = $("team-invites-list");
  if (!el) return;
  const openList = workspaceInvitesList.filter((i) => i.status === "OPEN");
  if (!openList.length) {
    el.innerHTML = '<p class="small-muted">No pending invites. Generate an invite code above to add staff or your Chartered Accountant.</p>';
    return;
  }
  el.innerHTML = openList
    .map((inv) => {
      const roleLabel = WORKSPACE_STAFF_ROLES[inv.role]?.label || inv.role;
      const mods = (inv.allowedApps || []).join(", ");
      return `
        <div class="item-card">
          <div>
            <strong>${escapeHtml(inv.staffName || "Invited Member")} · <code>${escapeHtml(inv.id)}</code></strong>
            <div class="small-muted">Role: ${escapeHtml(roleLabel)} · Modules: ${escapeHtml(mods)}</div>
            <div class="small-muted" style="font-size:11px;">Created: ${escapeHtml(formatTimestamp(inv.createdAt))}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-copy-inv="${escapeHtml(inv.id)}">📋 Copy WhatsApp Invite</button>
            <button type="button" class="btn btn-outline btn-sm" data-revoke-inv="${escapeHtml(inv.id)}">Revoke</button>
          </div>
        </div>
      `;
    })
    .join("");

  el.querySelectorAll("button[data-copy-inv]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.getAttribute("data-copy-inv");
      const inv = openList.find((x) => x.id === code);
      const roleLabel = WORKSPACE_STAFF_ROLES[inv?.role]?.label || inv?.role || "Staff";
      const link = `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
      const msg = `You are invited to join *${customerProfile?.companyName || "our business"}* on FlowVerse-ERP as *${roleLabel}*.\n\n1. Open: ${link}\n2. Sign in or create an account\n3. Tap Accept & Join Team (Code: *${code}*)`;
      try {
        await navigator.clipboard.writeText(msg);
        flashAlert("WhatsApp invite message copied! Send it to your team member.", "ok");
      } catch {
        flashAlert(`Share this link & code (${code}): ${link}`, "info");
      }
    });
  });

  el.querySelectorAll("button[data-revoke-inv]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.getAttribute("data-revoke-inv");
      try {
        await updateDoc(doc(db, "flowverse_staff_invites", code), { status: "REVOKED", updatedAt: serverTimestamp() });
        await writeWorkspaceAuditLog("STAFF_INVITE_REVOKED", code, `Revoked unused staff invite ${code}`);
        flashAlert(`Invite ${code} revoked.`, "ok");
        await loadTeamAndAudit();
      } catch (err) {
        flashAlert("Could not revoke invite: " + err.message, "error");
      }
    });
  });
}

function renderStaffMembersList() {
  const el = $("team-members-list");
  if (!el) return;
  if (!workspaceStaffList.length) {
    el.innerHTML = '<p class="small-muted">No linked staff members yet. Share an invite code above to onboard your team.</p>';
    return;
  }
  const ownerApps = Array.isArray(customerProfile?.enabledApps) ? customerProfile.enabledApps : [];

  el.innerHTML = workspaceStaffList
    .map((m) => {
      const isAct = m.active !== false;
      const roleOptions = Object.entries(WORKSPACE_STAFF_ROLES)
        .filter(([k]) => k !== "workspace_owner")
        .map(([k, meta]) => `<option value="${escapeHtml(k)}" ${m.role === k ? "selected" : ""}>${escapeHtml(meta.label)}</option>`)
        .join("");
      const mApps = Array.isArray(m.allowedApps) ? m.allowedApps : [];
      const chips = FLOWVERSE_APPS.filter((a) => ownerApps.includes(a.id))
        .map((a) => {
          const on = mApps.includes(a.id);
          return `
            <label class="mod-chip ${on ? "on" : ""}">
              <input type="checkbox" data-staff-app="${escapeHtml(a.id)}" ${on ? "checked" : ""} />
              <span style="display:inline-flex;align-items:center;gap:5px;">${getAppBrandIconHtml(a.id, 16)} ${escapeHtml(a.shortName)}</span>
            </label>
          `;
        })
        .join("");

      return `
        <div class="item-card" data-staff-uid="${escapeHtml(m.id)}" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;">
            <div>
              <strong>${escapeHtml(m.displayName || m.email || m.id)}</strong>
              <div class="small-muted">${escapeHtml(m.email || "")} · Joined: ${escapeHtml(formatTimestamp(m.joinedAt))}</div>
            </div>
            <span class="status-badge ${isAct ? "badge-active" : "badge-suspended"}">${isAct ? "ACTIVE" : "PAUSED"}</span>
          </div>
          <div class="field" style="margin:8px 0 4px;">
            <label>Role</label>
            <select data-staff-role>${roleOptions}</select>
          </div>
          <div class="toggle-grid">${chips}</div>
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn ${isAct ? "btn-danger" : "btn-outline"} btn-sm" data-staff-toggle="${escapeHtml(m.id)}">
              ${isAct ? "Pause / Revoke Access" : "Re-Enable Member"}
            </button>
            <button type="button" class="btn btn-success btn-sm" data-staff-save="${escapeHtml(m.id)}">💾 Save Role &amp; Modules</button>
          </div>
        </div>
      `;
    })
    .join("");

  el.querySelectorAll("[data-staff-uid]").forEach((card) => {
    const memberUid = card.getAttribute("data-staff-uid");
    const existing = workspaceStaffList.find((x) => x.id === memberUid);

    card.querySelectorAll('input[type="checkbox"][data-staff-app]').forEach((cb) => {
      cb.addEventListener("change", () => cb.closest(".mod-chip")?.classList.toggle("on", cb.checked));
    });

    card.querySelector("button[data-staff-save]")?.addEventListener("click", async () => {
      const nextRole = card.querySelector("[data-staff-role]").value;
      const nextApps = Array.from(card.querySelectorAll('input[type="checkbox"][data-staff-app]:checked')).map((c) =>
        c.getAttribute("data-staff-app")
      );
      try {
        const batch = writeBatch(db);
        const upd = { role: nextRole, allowedApps: nextApps, updatedAt: serverTimestamp() };
        batch.update(doc(db, "flowverse_staff_links", memberUid), upd);
        batch.update(doc(db, "flowverse_workspaces", activeWorkspaceUid, "staff", memberUid), upd);
        await batch.commit();
        await writeWorkspaceAuditLog(
          "STAFF_ACCESS_UPDATED",
          memberUid,
          `Updated ${existing?.email || memberUid}: role=${nextRole}, apps=[${nextApps.join(",")}]`,
          { role: existing?.role, allowedApps: existing?.allowedApps },
          { role: nextRole, allowedApps: nextApps }
        );
        flashAlert("Staff role & module access updated immediately!", "ok");
        await loadTeamAndAudit();
      } catch (err) {
        flashAlert("Could not update staff member: " + (err.message || err.code), "error");
      }
    });

    card.querySelector("button[data-staff-toggle]")?.addEventListener("click", async () => {
      const nextActive = existing?.active === false;
      const maxUsers = Math.max(1, Number(customerProfile?.quotas?.maxUsers || 5));
      const activeCount = workspaceStaffList.filter((s) => s.active !== false).length;
      if (nextActive && 1 + activeCount >= maxUsers) {
        flashAlert(`User seat quota (${maxUsers}) is full. Pause another seat or upgrade under Plans & Upgrades.`, "warn");
        return;
      }
      try {
        const batch = writeBatch(db);
        const upd = { active: nextActive, updatedAt: serverTimestamp() };
        batch.update(doc(db, "flowverse_staff_links", memberUid), upd);
        batch.update(doc(db, "flowverse_workspaces", activeWorkspaceUid, "staff", memberUid), upd);
        await batch.commit();
        await writeWorkspaceAuditLog(
          nextActive ? "STAFF_REACTIVATED" : "STAFF_REVOKED",
          memberUid,
          `${existing?.email || memberUid} access set to active=${nextActive}`
        );
        flashAlert(nextActive ? "Staff access re-enabled." : "Staff access revoked immediately across all modules.", "ok");
        await loadTeamAndAudit();
      } catch (err) {
        flashAlert("Could not update access status: " + (err.message || err.code), "error");
      }
    });
  });
}

$("form-staff-invite")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser || activeStaffLink) return;
  const st = String(customerProfile?.status || "PENDING").toUpperCase();
  if (st !== "ACTIVE" && st !== "TRIAL") {
    flashAlert("Your workspace plan must be ACTIVE or TRIAL before inviting staff members.", "warn");
    return;
  }
  const maxUsers = Math.max(1, Number(customerProfile?.quotas?.maxUsers || 5));
  const activeCount = workspaceStaffList.filter((s) => s.active !== false).length;
  const openInvites = workspaceInvitesList.filter((i) => i.status === "OPEN").length;
  if (1 + activeCount + openInvites >= maxUsers) {
    flashAlert(`Seat quota reached (${maxUsers} max users including open invites). Revoke an unused invite or request a plan upgrade.`, "warn");
    return;
  }

  const allowedApps = Array.from($("inv-modules-grid").querySelectorAll('input[type="checkbox"]:checked')).map((c) => c.value);
  if (!allowedApps.length) {
    flashAlert("Select at least one enabled software module for this staff member.", "error");
    return;
  }

  const staffName = $("inv-name").value.trim();
  const staffEmail = $("inv-email").value.trim().toLowerCase();
  const role = $("inv-role").value;

  if (staffEmail) {
    if (staffEmail === String(currentUser.email || "").toLowerCase()) {
      flashAlert("You are already the Business Owner of this workspace.", "warn");
      return;
    }
    const existingMember = workspaceStaffList.find((m) => String(m.email || "").toLowerCase() === staffEmail && m.active !== false);
    if (existingMember) {
      flashAlert(`${staffEmail} is already an active member of your team. Edit their role directly under Active Workspace Team.`, "warn");
      return;
    }
    const existingOpenInv = workspaceInvitesList.find((i) => i.status === "OPEN" && String(i.staffEmail || "").toLowerCase() === staffEmail);
    if (existingOpenInv) {
      flashAlert(`An OPEN invite (${existingOpenInv.id}) already exists for ${staffEmail}. Copy or revoke that invite below.`, "warn");
      return;
    }
  }

  const code = generateStaffInviteCode();

  const btn = $("btn-create-invite");
  if (btn) btn.disabled = true;
  try {
    await setDoc(doc(db, "flowverse_staff_invites", code), {
      code,
      workspaceUid: currentUser.uid,
      createdByUid: currentUser.uid,
      companyName: customerProfile?.companyName || "FlowVerse Business",
      staffName,
      staffEmail,
      role,
      allowedApps,
      status: "OPEN",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await writeWorkspaceAuditLog("STAFF_INVITE_CREATED", code, `Created invite ${code} for ${staffName} (${role}) -> [${allowedApps.join(",")}]`);
    e.target.reset();
    renderInviteModuleChips();
    flashAlert(`Invite code ${code} created! Tap Copy WhatsApp Invite below to share it.`, "ok");
    await loadTeamAndAudit();
  } catch (err) {
    flashAlert("Could not generate invite: " + (err.message || err.code), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

$("btn-reload-team")?.addEventListener("click", (ev) => withButtonFeedback(ev.currentTarget, "Refreshing...", async () => { await loadTeamAndAudit(); flashAlert("Workspace team & MCA audit trail refreshed.", "ok"); }));

$("btn-export-ca-json")?.addEventListener("click", async () => {
  const pack = {
    standard: "MCA Rule 3(1) & Rule 11(g) — 8-Year Archival Compliance Audit Pack",
    exportedAtIst: new Date(Date.now() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST",
    exportedBy: currentUser?.email || "",
    exportedByRole: activeStaffLink ? activeStaffLink.role : "workspace_owner",
    workspace: {
      workspaceUid: activeWorkspaceUid,
      companyName: customerProfile?.companyName || "",
      ownerName: customerProfile?.ownerName || "",
      gstin: customerProfile?.gstin || "",
      pan: customerProfile?.pan || "",
      planName: customerProfile?.planName || "",
      enabledApps: customerProfile?.enabledApps || []
    },
    staffDirectory: workspaceStaffList,
    immutableEditLogs: workspaceAuditLogs
  };
  const fname = `flowverse-ca-audit-pack-${new Date().toISOString().slice(0, 10)}.json`;
  downloadClientFile(fname, JSON.stringify(pack, null, 2), "application/json");
  await writeWorkspaceAuditLog("CA_AUDIT_PACK_EXPORTED", fname, `Exported ${workspaceAuditLogs.length} immutable audit records`);
  flashAlert("Downloaded MCA Rule 3(1) CA Audit Pack (JSON).", "ok");
});

$("btn-export-ca-csv")?.addEventListener("click", () => {
  const cols = ["createdAt", "action", "actorEmail", "actorRole", "target", "summary", "immutableStandard"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    cols.join(","),
    ...workspaceAuditLogs.map((l) =>
      [formatTimestamp(l.createdAt), l.action, l.actorEmail, l.actorRole, l.target, l.summary, l.immutableStandard || "MCA_RULE_3_1"]
        .map(esc)
        .join(",")
    )
  ];
  downloadClientFile(`flowverse-mca-edit-log-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flashAlert("Exported MCA Immutable Edit Log (CSV).", "ok");
});

// ===== PHASE 2 & PHASE 3: 3-TIER FLEXIBILITY MODE, TODAY'S 4 TASKS, 3-MIN WIZARD, PRACTICE SANDBOX & WA REMINDER =====

function getActiveWorkspaceMode() {
  const raw = String(customerProfile?.workspaceMode || "SIMPLE").toUpperCase();
  return WORKSPACE_FLEX_MODES[raw] ? raw : "SIMPLE";
}

function renderFlexModeAndGovernance() {
  const modeKey = getActiveWorkspaceMode();
  const modeMeta = WORKSPACE_FLEX_MODES[modeKey];
  const isOwner = !activeStaffLink;
  const isHi = lang === "hi";

  const titleEl = $("mode-bar-title");
  const descEl = $("mode-bar-desc");
  if (titleEl) titleEl.textContent = `${isHi ? "कार्य मोड" : "Working Mode"}: ${modeMeta.icon} ${isHi ? modeMeta.labelHi : modeMeta.labelEn} (${modeMeta.segment})`;
  if (descEl) descEl.textContent = isHi ? modeMeta.summaryHi : modeMeta.summaryEn;

  ["SIMPLE", "GROWTH", "ENTERPRISE"].forEach((k) => {
    const btn = $("btn-mode-" + k.toLowerCase());
    if (!btn) return;
    btn.classList.remove("active-simple", "active-growth", "active-enterprise");
    if (k === modeKey) btn.classList.add("active-" + k.toLowerCase());
    btn.disabled = !isOwner;
  });

  // Enterprise / Growth Governance Strip
  const govStrip = $("enterprise-gov-strip");
  const govSub = $("gov-strip-sub");
  const govTiles = $("gov-strip-tiles");
  if (!govStrip || !govTiles) return;

  // Adapt visual workspace styling & navigation labels for Simple / Growth / Enterprise
  document.body.classList.remove("mode-simple", "mode-growth", "mode-enterprise");
  document.body.classList.add("mode-" + modeKey.toLowerCase());

  const tabMasters = $("ctab-masters");
  const tabTeam = $("ctab-team");
  if (tabMasters) tabMasters.textContent = modeKey === "SIMPLE" ? "📚 Parties & Items" : "📚 Shared Masters";
  if (tabTeam) tabTeam.textContent = modeKey === "SIMPLE" ? "👥 Staff & Audit" : "👥 Team & MCA Audit";

  renderOnboardingChecklist();

  if (modeKey === "SIMPLE") {
    hide("growth-mode-strip");
    hide("enterprise-gov-strip");
    return;
  }

  if (modeKey === "GROWTH") {
    show("growth-mode-strip");
    hide("enterprise-gov-strip");
    const gSub = $("growth-strip-sub");
    if (gSub) {
      const m = loadCachedHubMasters(activeWorkspaceUid);
      const q = customerProfile?.quotas || {};
      gSub.textContent = `Plan Quotas: ${q.maxUsers || 5} Users · ${q.maxBranches || 1} Branches · ${q.maxGstins || 1} GSTINs · Cached Masters: ${m.parties.length} Parties, ${m.items.length} Items`;
    }
    return;
  }

  hide("growth-mode-strip");
  show("enterprise-gov-strip");
  const gov = customerProfile?.governance || {};
  const tierKey = normalizeAtoCategoryKey(gov.atoCategory || gov.turnoverTier || "ATO_LT_10L");
  const tierMeta = TURNOVER_TIERS[tierKey] || ATO_BUSINESS_CATEGORY_MAP[tierKey] || TURNOVER_TIERS.ATO_LT_10L;
  const threshold = Number(gov.approvalThresholdInr || 25000);
  const lockDate = gov.periodLockDate || "";
  const makerOn = gov.requireMakerChecker === true || modeKey === "ENTERPRISE";

  if (govSub) {
    govSub.textContent = `${tierMeta.label} · FY ${customerProfile?.financialYear || getCurrentIndianFy()} · ${isOwner ? "Owner Configurable" : "Set by Business Owner"}`;
  }

  const editBtn = $("btn-edit-governance");
  if (editBtn) editBtn.classList.toggle("hidden", !isOwner);

  govTiles.innerHTML = `
    <div class="gov-tile">
      <strong>${makerOn ? "🛡️ Maker-Checker ON" : " Direct Approval"}</strong>
      <span>Threshold: ${formatInr(threshold)}</span>
    </div>
    <div class="gov-tile">
      <strong>${lockDate ? "🔒 Locked ≤ " + escapeHtml(lockDate) : "🔓 Books Open"}</strong>
      <span>Backdated Entry Control</span>
    </div>
    <div class="gov-tile">
      <strong>${tierMeta.irp30DayWindow ? "⏱ 30-Day IRP Active" : tierMeta.eInvoiceMandatory ? "🧾 e-Invoice Mandatory" : "📄 Standard GST"}</strong>
      <span>2026 Turnover Compliance</span>
    </div>
    <div class="gov-tile">
      <strong>📜 MCA Rule 3(1) ON</strong>
      <span>Non-Disableable 8-Yr Edit Log</span>
    </div>
  `;
}

async function applyWorkspaceModeChange(nextMode) {
  if (!currentUser || activeStaffLink) {
    flashAlert("Only the Business Owner can change the workspace flexibility mode.", "warn");
    return;
  }
  const cleanMode = WORKSPACE_FLEX_MODES[nextMode] ? nextMode : "SIMPLE";
  const prevMode = getActiveWorkspaceMode();
  if (cleanMode === prevMode) return;

  const existingGov = customerProfile?.governance || {};
  const nextGov = {
    turnoverTier: existingGov.turnoverTier || (cleanMode === "ENTERPRISE" ? "ABOVE_10CR" : cleanMode === "GROWTH" ? "CR_1_5_TO_5" : "UNDER_1_5CR"),
    approvalThresholdInr: Number(existingGov.approvalThresholdInr || 25000),
    periodLockDate: existingGov.periodLockDate || "",
    requireMakerChecker: cleanMode === "ENTERPRISE" ? true : Boolean(existingGov.requireMakerChecker)
  };

  try {
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), {
      workspaceMode: cleanMode,
      governance: nextGov,
      updatedAt: serverTimestamp()
    });
    customerProfile = { ...(customerProfile || {}), workspaceMode: cleanMode, governance: nextGov };
    saveOfflineSnapshot(currentUser.uid, customerProfile);
    await writeWorkspaceAuditLog(
      "WORKSPACE_MODE_CHANGED",
      currentUser.uid,
      `Switched workspace flexibility mode: ${prevMode} -> ${cleanMode}`,
      { workspaceMode: prevMode },
      { workspaceMode: cleanMode }
    );
    preProvPromise = runRecoverableProvisioning(currentUser, customerProfile, activeWorkspaceUid, activeStaffLink, true);
    renderAppsView();
    flashAlert(`Switched to ${WORKSPACE_FLEX_MODES[cleanMode].labelEn}! All enabled modules receive this mode automatically.`, "ok");
  } catch (err) {
    flashAlert("Could not switch mode: " + (err.message || err.code), "error");
  }
}

document.querySelectorAll("button[data-set-mode]").forEach((btn) => {
  btn.addEventListener("click", () => applyWorkspaceModeChange(btn.getAttribute("data-set-mode")));
});

$("btn-edit-governance")?.addEventListener("click", () => openSetupWizard(2));

// Action-First "Today's 4 Tasks" Engine (Role + Mode + Enabled-App Aware)
function renderTodayFourTasks(activeList, isActivePlan, staffRoleKey) {
  const grid = $("today-tasks-grid");
  const head = $("heading-today-tasks");
  const hint = $("today-tasks-hint");
  if (!grid) return;

  const isHi = lang === "hi";
  const modeKey = getActiveWorkspaceMode();
  const activeIds = new Set(activeList.map((x) => x.app.id));

  if (head) {
    head.textContent =
      staffRoleKey === "ca_auditor"
        ? isHi ? "📑 CA / ऑडिटर के 4 मुख्य कार्य" : "📑 CA / Auditor's 4 Compliance Tasks"
        : isHi ? " आज के 4 मुख्य काम (बिना ट्रेनिंग)" : " Today's 4 Quick Tasks";
  }
  if (hint) {
    hint.textContent = isHi
      ? "सीधा काम शुरू करें — एक क्लिक में बिल, भुगतान और स्टॉक"
      : `Tailored for ${WORKSPACE_STAFF_ROLES[staffRoleKey]?.label || "Owner"} · ${WORKSPACE_FLEX_MODES[modeKey].labelEn}`;
  }

  let tasks = [];

  if (staffRoleKey === "ca_auditor") {
    tasks = [
      { icon: "📥", title: isHi ? "MCA ऑडिट पैक डाउनलोड" : "Export MCA Audit Pack", sub: "Download 8-year Rule 3(1) immutable JSON/CSV logs", action: "tab:team" },
      { icon: "🏢", title: isHi ? "GSTIN / PAN प्रोफ़ाइल देखें" : "Verify Statutory Profile", sub: "Check legal name, GSTIN, state code & FY settings", action: "tab:profile" },
      { icon: "📊", title: isHi ? "अकाउंटिंग / GST रिपोर्ट" : "Open GST & Ledgers", sub: "Launch enabled ERP in strict Read-Only compliance mode", href: activeList[0]?.app.path || "#" },
      { icon: "🧪", title: isHi ? "प्रैक्टिस सैंडबॉक्स टेस्ट" : "Preview Governance Checks", sub: "Verify Maker-Checker & Period Lock behavior safely", action: "sandbox" }
    ];
  } else if (!isActivePlan || activeList.length === 0) {
    tasks = [
      { icon: "🧪", title: isHi ? "सैंपल डेटा में प्रैक्टिस करें" : "Try 1-Tap Practice Sandbox", sub: "Test GST bills, UPI khata & stock with zero risk", action: "sandbox" },
      { icon: "🪄", title: isHi ? "3-मिनट बिज़नेस सेटअप" : "Complete 3-Minute Setup", sub: "Add GSTIN, UPI ID & pick Simple/Growth/Enterprise", action: "wizard:1" },
      { icon: "💼", title: isHi ? "प्लान चुनें और एक्टिवेट कराएँ" : "Pick Plan & Request Access", sub: "Select any 1 software or combo for your business", action: "tab:plans" },
      { icon: "🛟", title: isHi ? "सपोर्ट / डेमो सहायता" : "Request Onboarding Help", sub: "Raise a quick ticket for guided setup assistance", action: "tab:support" }
    ];
  } else {
    // Primary billing target based on enabled modules
    const billTarget = activeIds.has("retail")
      ? "/retail/"
      : activeIds.has("distribution")
      ? "/distribution/#billing"
      : activeIds.has("stock")
      ? "/stock/"
      : activeIds.has("restaurant")
      ? "/restaurant/"
      : "/build/";

    const stockTarget = activeIds.has("stock")
      ? "/stock/"
      : activeIds.has("distribution")
      ? "/distribution/#inventory"
      : activeIds.has("build")
      ? "/build/"
      : activeList[0].app.path;

    const task1 =
      staffRoleKey === "site_engineer" && activeIds.has("build")
        ? { icon: "🏗️", title: isHi ? "साइट BOQ और प्रगति" : "Open Site BOQ & Progress", sub: "Update milestones, variations & contractor entries", href: "/build/" }
        : { icon: "🧾", title: isHi ? "नया GST बिल / POS सेल" : "Create GST Bill / POS Sale", sub: "Launch billing counter immediately — already logged in", href: billTarget };

    const task2 = {
      icon: "💬",
      title: isHi ? "WhatsApp पेमेंट रिमाइंडर" : "Send WhatsApp Reminder",
      sub: "1-tap polite payment reminder with your UPI ID",
      action: "wa-reminder"
    };

    const task3 = {
      icon: "📦",
      title: isHi ? "स्टॉक और कम माल देखें" : "Check Low Stock & Inventory",
      sub: "Inspect live stock levels, batches & inward GRNs",
      href: stockTarget
    };

    const task4 =
      modeKey === "SIMPLE"
        ? { icon: "🧪", title: isHi ? "बिना डर प्रैक्टिस करें" : "1-Tap Practice Sandbox", sub: "Train staff on sample GST bills without touching live books", action: "sandbox" }
        : { icon: "👥", title: isHi ? "स्टाफ और MCA ऑडिट लॉग" : "Team, CA Role & MCA Log", sub: "Manage staff seats, CA Read-Only & 8-year audit export", action: "tab:team" };

    tasks = [task1, task2, task3, task4];
  }

  grid.innerHTML = tasks
    .map((t, idx) => {
      if (t.href && t.href !== "#") {
        return `
          <a href="${escapeHtml(t.href)}" class="task-card">
            <div class="task-card-icon">${escapeHtml(t.icon)}</div>
            <div>
              <div class="task-card-title">${escapeHtml(t.title)}</div>
              <div class="task-card-sub">${escapeHtml(t.sub)}</div>
            </div>
          </a>`;
      }
      return `
        <button type="button" class="task-card" data-quick-task="${escapeHtml(t.action || "")}" data-task-idx="${idx}">
          <div class="task-card-icon">${escapeHtml(t.icon)}</div>
          <div>
            <div class="task-card-title">${escapeHtml(t.title)}</div>
            <div class="task-card-sub">${escapeHtml(t.sub)}</div>
          </div>
        </button>`;
    })
    .join("");

  grid.querySelectorAll("button[data-quick-task]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.getAttribute("data-quick-task") || "";
      if (act === "sandbox") togglePracticeSandbox(true);
      else if (act === "wa-reminder") openWaReminderModal();
      else if (act.startsWith("wizard:")) openSetupWizard(Number(act.split(":")[1] || 1));
      else if (act.startsWith("tab:")) switchCustomerTab(act.split(":")[1]);
    });
  });
}

// 1-Tap Isolated Practice Sandbox Toggle
function togglePracticeSandbox(forceOpen) {
  const host = $("practice-sandbox-container");
  if (!host) return;
  practiceSandboxOpen = typeof forceOpen === "boolean" ? forceOpen : !practiceSandboxOpen;
  if (practiceSandboxOpen) {
    switchCustomerTab("apps");
    show("practice-sandbox-container");
    host.innerHTML = '<div class="panel"><p class="small-muted">Opening Practice Sandbox...</p></div>';
    loadSandboxMod().then(({ mountPracticeSandbox }) => {
      if (!practiceSandboxOpen) return;
      mountPracticeSandbox(host, {
        onFlash: flashAlert,
        onExit: () => togglePracticeSandbox(false),
        companyName: customerProfile?.companyName || "",
        upiId: customerProfile?.upiId || "",
        governance: customerProfile?.governance || {}
      });
    }).catch((err) => flashAlert("Could not load Practice Sandbox: " + err.message, "error"));
    host.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    hide("practice-sandbox-container");
    host.innerHTML = "";
  }
}

$("btn-open-sandbox")?.addEventListener("click", () => togglePracticeSandbox(true));

// Zero-Training 3-Minute Unified Setup Wizard
function renderWizardModeCards() {
  const wrap = $("wiz-mode-cards");
  if (!wrap) return;
  const isHi = lang === "hi";
  wrap.innerHTML = Object.values(WORKSPACE_FLEX_MODES)
    .map((m) => {
      const selected = wizardSelectedMode === m.id;
      const feats = m.features.map((f) => `<div style="font-size:11px;color:#334155;">• ${escapeHtml(f)}</div>`).join("");
      return `
        <div class="mode-opt-card ${selected ? "selected" : ""}" data-wiz-mode="${escapeHtml(m.id)}">
          <strong style="font-size:14px;">${escapeHtml(m.icon + " " + (isHi ? m.labelHi : m.labelEn))}</strong>
          <div class="small-muted" style="margin:2px 0 6px;">${escapeHtml(m.segment)}</div>
          ${feats}
        </div>
      `;
    })
    .join("");

  wrap.querySelectorAll("[data-wiz-mode]").forEach((card) => {
    card.addEventListener("click", () => {
      wizardSelectedMode = card.getAttribute("data-wiz-mode");
      if (wizardSelectedMode === "ENTERPRISE") {
        $("wiz-maker-checker").value = "true";
        if (["ATO_LT_10L", "ATO_10L_25L", "ATO_25L_50L", "ATO_50L_1CR"].includes($("wiz-turnover").value)) $("wiz-turnover").value = "ATO_10CR_PLUS";
      } else if (wizardSelectedMode === "SIMPLE") {
        $("wiz-maker-checker").value = "false";
      }
      renderWizardModeCards();
    });
  });
}

function setWizardStep(stepNum) {
  wizardStep = Math.min(3, Math.max(1, Number(stepNum || 1)));
  [1, 2, 3].forEach((n) => {
    $("wiz-step-" + n)?.classList.toggle("hidden", n !== wizardStep);
    const dot = $("wiz-dot-" + n);
    if (dot) {
      dot.classList.toggle("active", n === wizardStep);
      dot.classList.toggle("done", n < wizardStep);
    }
  });
  $("btn-wiz-prev")?.classList.toggle("hidden", wizardStep === 1);
  $("btn-wiz-next")?.classList.toggle("hidden", wizardStep === 3);
  $("btn-wiz-finish")?.classList.toggle("hidden", wizardStep !== 3);
  hide("wiz-alert");
}

function openSetupWizard(startStep = 1) {
  if (activeStaffLink) {
    flashAlert("Workspace Setup Wizard is managed by the Business Owner.", "info");
    return;
  }
  const c = customerProfile || {};
  const gov = c.governance || {};
  const fy = c.financialYear || getCurrentIndianFy();
  $("wiz-company").value = c.companyName || "";
  $("wiz-owner").value = c.ownerName || currentUser?.displayName || "";
  $("wiz-gstin").value = c.gstin || "";
  $("wiz-pan").value = c.pan || "";
  $("wiz-state").value = c.state || "";
  $("wiz-city").value = c.city || "";
  $("wiz-fy").value = fy;
  $("wiz-inv-prefix").value = c.invoicePrefix || `INV/${fy.slice(2)}/`;
  $("wiz-turnover").value = normalizeAtoCategoryKey(gov.atoCategory || gov.turnoverTier || "ATO_LT_10L");
  $("wiz-approval-amt").value = Number(gov.approvalThresholdInr ?? 25000);
  $("wiz-lock-date").value = gov.periodLockDate || "";
  $("wiz-maker-checker").value = gov.requireMakerChecker === true ? "true" : "false";
  $("wiz-upi").value = c.upiId || "";
  $("wiz-wa-phone").value = c.whatsappPhone || c.phone || "";
  $("wiz-signatory").value = c.signatoryName || c.ownerName || "";
  $("wiz-lang").value = c.preferredLang || lang;
  $("wiz-footer").value = c.invoiceFooter || "Thank you for your business!";

  wizardSelectedMode = getActiveWorkspaceMode();
  updateWizardGstinHint();
  renderWizardModeCards();
  setWizardStep(startStep);
  show("modal-setup-wizard");
}

function updateWizardGstinHint() {
  const hint = $("wiz-gstin-hint");
  const raw = ($("wiz-gstin")?.value || "").trim().toUpperCase();
  const meta = parseGstinMetadata(raw);
  if (!hint) return;
  if (meta.empty) {
    hint.textContent = "Leave blank if unregistered / composition dealer.";
    hint.style.color = "#475569";
    return;
  }
  if (meta.valid) {
    hint.textContent = `✔ Valid GSTIN · State: ${meta.stateCode} (${meta.stateName}) · PAN: ${meta.pan}`;
    hint.style.color = "#059669";
    if ($("wiz-state")) $("wiz-state").value = meta.stateName;
    if ($("wiz-pan")) $("wiz-pan").value = meta.pan;
  } else {
    hint.textContent = raw.length < 15 ? `Enter 15 characters (${raw.length}/15)...` : "⚠ Invalid Indian GSTIN format or unknown state code.";
    hint.style.color = raw.length < 15 ? "#64748b" : "#dc2626";
  }
}

$("wiz-gstin")?.addEventListener("input", updateWizardGstinHint);
$("btn-open-wizard")?.addEventListener("click", () => openSetupWizard(1));
$("btn-close-wizard")?.addEventListener("click", () => hide("modal-setup-wizard"));
$("modal-setup-wizard")?.addEventListener("click", (ev) => {
  if (ev.target === $("modal-setup-wizard")) hide("modal-setup-wizard");
});

$("btn-wiz-prev")?.addEventListener("click", () => setWizardStep(wizardStep - 1));
$("btn-wiz-next")?.addEventListener("click", () => {
  if (wizardStep === 1) {
    if (!$("wiz-company").value.trim() || !$("wiz-owner").value.trim()) {
      const a = $("wiz-alert");
      a.className = "alert alert-error";
      a.textContent = "Please enter Business Name and Owner Name to continue.";
      show("wiz-alert");
      return;
    }
    const gMeta = parseGstinMetadata($("wiz-gstin").value);
    if (!gMeta.empty && !gMeta.valid) {
      const a = $("wiz-alert");
      a.className = "alert alert-error";
      a.textContent = "GSTIN format is invalid. Fix it or leave blank if unregistered.";
      show("wiz-alert");
      return;
    }
  }
  setWizardStep(wizardStep + 1);
});

$("form-setup-wizard")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser || activeStaffLink) return;

  // Prevent premature save when pressing Enter in Step 1 or Step 2 — advance step cleanly instead
  if (wizardStep < 3) {
    $("btn-wiz-next")?.click();
    return;
  }

  const gstin = $("wiz-gstin").value.trim().toUpperCase();
  const pan = $("wiz-pan").value.trim().toUpperCase();
  const gMeta = parseGstinMetadata(gstin);
  if (!gMeta.empty && !gMeta.valid) {
    const a = $("wiz-alert");
    a.className = "alert alert-error";
    a.textContent = "Invalid Indian GSTIN. Fix it or leave blank.";
    show("wiz-alert");
    setWizardStep(1);
    return;
  }
  if (!isValidPan(pan)) {
    const a = $("wiz-alert");
    a.className = "alert alert-error";
    a.textContent = "Invalid 10-character PAN format.";
    show("wiz-alert");
    setWizardStep(1);
    return;
  }
  const lockDateRaw = ($("wiz-lock-date")?.value || "").trim();
  if (lockDateRaw && !isValidIsoDate(lockDateRaw)) {
    const a = $("wiz-alert");
    a.className = "alert alert-error";
    a.textContent = "Invalid Period Lock Date. Use YYYY-MM-DD format or leave blank.";
    show("wiz-alert");
    setWizardStep(2);
    return;
  }

  const btn = $("btn-wiz-finish");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Saving setup...";
  }

  const nextLang = $("wiz-lang").value === "hi" ? "hi" : "en";
  const payload = {
    companyName: $("wiz-company").value.trim(),
    ownerName: $("wiz-owner").value.trim(),
    gstin,
    pan: pan || gMeta.pan || "",
    gstStateCode: gMeta.stateCode || "",
    gstType: gMeta.gstType || "UNREGISTERED",
    state: $("wiz-state").value.trim() || gMeta.stateName || "",
    city: $("wiz-city").value.trim(),
    financialYear: $("wiz-fy").value.trim() || getCurrentIndianFy(),
    invoicePrefix: $("wiz-inv-prefix").value.trim(),
    upiId: $("wiz-upi").value.trim(),
    whatsappPhone: $("wiz-wa-phone").value.trim(),
    signatoryName: $("wiz-signatory").value.trim(),
    invoiceFooter: $("wiz-footer").value.trim(),
    preferredLang: nextLang,
    workspaceMode: wizardSelectedMode,
    governance: {
      turnoverTier: $("wiz-turnover").value,
      approvalThresholdInr: Math.max(0, Number($("wiz-approval-amt").value || 0)),
      periodLockDate: $("wiz-lock-date").value.trim(),
      requireMakerChecker: $("wiz-maker-checker").value === "true"
    },
    onboardingCompleted: true,
    updatedAt: serverTimestamp()
  };

  try {
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), payload);
    customerProfile = { ...(customerProfile || {}), ...payload };
    saveOfflineSnapshot(currentUser.uid, customerProfile);
    lang = nextLang;
    try { localStorage.setItem(LANG_KEY, lang); } catch {}
    applyLanguageLabels();
    await writeWorkspaceAuditLog(
      "SETUP_WIZARD_COMPLETED",
      currentUser.uid,
      `Completed 3-Min Setup: mode=${payload.workspaceMode}, FY=${payload.financialYear}, GSTIN=${payload.gstin || "Unregistered"}, LockDate=${payload.governance.periodLockDate || "Open"}`
    );
    hide("modal-setup-wizard");
    preProvPromise = runRecoverableProvisioning(currentUser, customerProfile, activeWorkspaceUid, activeStaffLink, true);
    renderAppsView();
    flashAlert("🎉 3-Minute Setup Saved! Your workspace mode, GST details & defaults are now active across FlowVerse.", "ok");
  } catch (err) {
    const a = $("wiz-alert");
    a.className = "alert alert-error";
    a.textContent = "Could not save setup: " + (err.message || err.code);
    show("wiz-alert");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "✔ Save & Launch Workspace";
    }
  }
});

// 1-Tap WhatsApp Payment / Dispatch Reminder Modal
function updateWaReminderPreview() {
  const party = ($("warem-party")?.value || "").trim() || "Valued Customer";
  const phone = ($("warem-phone")?.value || "").replace(/\D/g, "");
  const amt = Number($("warem-amt")?.value || 0);
  const note = ($("warem-note")?.value || "").trim();
  const firm = customerProfile?.companyName || "Our Business";
  const upi = customerProfile?.upiId || "";

  const isHi = lang === "hi";
  const lines = isHi
    ? [
        `नमस्ते *${party}* जी,`,
        `*${firm}* की ओर से विनम्र पेमेंट रिमाइंडर।`,
        amt > 0 ? `बकाया राशि: *${formatInr(amt)}*` : "",
        note ? `संदर्भ: ${note}` : "",
        upi ? `UPI से तुरंत भुगतान करें: *${upi}*` : "",
        `धन्यवाद!`
      ]
    : [
        `Namaste *${party}*,`,
        `Gentle payment reminder from *${firm}*.`,
        amt > 0 ? `Pending Amount: *${formatInr(amt)}*` : "",
        note ? `Reference: ${note}` : "",
        upi ? `Pay easily via UPI: *${upi}*` : "",
        `Thank you for your business!`
      ];
  const msg = lines.filter(Boolean).join("\n");
  const prev = $("warem-preview");
  if (prev) prev.textContent = msg;

  const openLink = $("btn-warem-open");
  if (openLink) {
    const waTarget = phone.length === 10 ? `91${phone}` : phone;
    openLink.href = waTarget
      ? `https://wa.me/${waTarget}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }
  return msg;
}

function openWaReminderModal() {
  updateWaReminderPreview();
  show("modal-wa-reminder");
}

["warem-party", "warem-phone", "warem-amt", "warem-note"].forEach((id) => {
  $(id)?.addEventListener("input", updateWaReminderPreview);
});
$("btn-close-wa-rem")?.addEventListener("click", () => hide("modal-wa-reminder"));
$("modal-wa-reminder")?.addEventListener("click", (ev) => {
  if (ev.target === $("modal-wa-reminder")) hide("modal-wa-reminder");
});
$("btn-warem-copy")?.addEventListener("click", async () => {
  const msg = updateWaReminderPreview();
  try {
    await navigator.clipboard.writeText(msg);
    flashAlert("WhatsApp reminder copied! Paste in WhatsApp.", "ok");
  } catch {
    flashAlert("Copy blocked; tap Open in WhatsApp directly.", "warn");
  }
});

// ===== PHASE 4 & 5: SHARED HUB MASTERS LOADER & 1-TAP FULL WORKSPACE BACKUP =====
async function openSharedMastersTab() {
  const host = $("shared-masters-host");
  if (!host || !currentUser || !activeWorkspaceUid) return;
  host.innerHTML = '<div class="panel"><p class="small-muted">Loading Shared Business Masters...</p></div>';
  const isReadOnly = Boolean(activeStaffLink && WORKSPACE_STAFF_ROLES[activeStaffLink.role]?.readOnly);
  const { mountSharedMastersPanel, publishWorkspaceTelemetry } = await loadSharedMastersMod();
  mountSharedMastersPanel(host, {
    db,
    workspaceUid: activeWorkspaceUid,
    isReadOnly,
    quotas: customerProfile?.quotas || {},
    companyName: customerProfile?.companyName || "",
    primaryGstin: customerProfile?.gstin || "",
    onFlash: flashAlert,
    onAuditLog: writeWorkspaceAuditLog,
    onMastersSynced: (freshMasters) => {
      publishWorkspaceTelemetry(db, {
        workspaceUid: activeWorkspaceUid,
        companyName: customerProfile?.companyName || "",
        primaryGstin: customerProfile?.gstin || "",
        workspaceMode: customerProfile?.workspaceMode || "SIMPLE",
        enabledAppsCount: (customerProfile?.enabledApps || []).length,
        staffSeatsUsed: 1 + workspaceStaffList.filter((s) => s.active !== false).length,
        moduleId: "masters",
        masters: freshMasters
      }, true);
    }
  });
}

// ===== v23: ZERO-TRAINING ONBOARDING CHECKLIST, SHA-256 BACKUP, PREVIEW-FIRST RESTORE & LIVE DIAGNOSTICS =====
let consoleRealtimeCtrl = null;

function renderSmartTrialNudgeCard() {
  const card = $("smart-trial-nudge-card");
  if (!card || !customerProfile) return;
  const nudge = evaluateSmartTrialNudge(customerProfile);
  if (!nudge.showNudge) {
    card.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");
  card.style.borderLeftColor = nudge.tone === "error" ? "#dc2626" : nudge.tone === "warn" ? "#F97316" : "#2563EB";
  if ($("smart-nudge-title")) $("smart-nudge-title").textContent = nudge.headline;
  const atoKey = getActiveAtoCategoryKey();
  const rec = recommendPlansForBusiness({
    atoCategory: atoKey,
    businessType: customerProfile.businessType || "",
    enabledApps: customerProfile.enabledApps || [],
    catalogPlans: catalogPlans.length ? catalogPlans : DEFAULT_COMMERCIAL_PLANS
  });
  const topNote = rec.topPick ? ` Suggested for your ATO: ${rec.topPick.name} (${formatInr(rec.topPick.monthlyInr)}/mo).` : "";
  if ($("smart-nudge-msg")) $("smart-nudge-msg").textContent = nudge.message + topNote;
  if ($("smart-nudge-bar")) $("smart-nudge-bar").style.width = `${nudge.progressPct}%`;
  const cta = $("btn-smart-nudge-cta");
  if (cta) {
    cta.textContent = nudge.ctaLabel;
    cta.onclick = () => switchCustomerTab(nudge.targetTab || "plans");
  }
}

function renderMultiBranchRollupCard() {
  const kpiEl = $("rollup-kpi-strip");
  const gridEl = $("rollup-branches-grid");
  const badgeEl = $("rollup-health-badge");
  if (!kpiEl || !gridEl || !customerProfile) return;

  const wsUid = activeWorkspaceUid || currentUser?.uid || "";
  const masters = loadCachedHubMasters(wsUid);
  const sessions = consoleRealtimeCtrl && typeof consoleRealtimeCtrl.getActiveSessions === "function"
    ? consoleRealtimeCtrl.getActiveSessions()
    : [];
  const rollup = computeMultiBranchRollup({
    customerProfile,
    masters,
    activeSessions: sessions,
    enabledApps: customerProfile.enabledApps || []
  });

  if (badgeEl) {
    badgeEl.textContent = rollup.sparkHealth.label;
    badgeEl.style.color = rollup.sparkHealth.color;
  }

  kpiEl.innerHTML = `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;">
      <div class="small-muted" style="font-size:11px;">Branches Used</div>
      <strong style="font-size:17px;color:#0B1120;">${rollup.totalBranches} / ${rollup.maxBranches}</strong>
    </div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;">
      <div class="small-muted" style="font-size:11px;">Active Suite Apps</div>
      <strong style="font-size:17px;color:#2563EB;">${rollup.activeAppsCount} / ${rollup.totalSuiteApps}</strong>
    </div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;">
      <div class="small-muted" style="font-size:11px;">Shared Masters</div>
      <strong style="font-size:17px;color:#7C3AED;">${rollup.partiesCount}P · ${rollup.itemsCount}I</strong>
    </div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;">
      <div class="small-muted" style="font-size:11px;">Live Devices</div>
      <strong style="font-size:17px;color:#F97316;">${rollup.liveDevicesCount} Online</strong>
    </div>
  `;

  gridEl.innerHTML = rollup.branches
    .map((br) => {
      const appIcons = br.activeApps.length
        ? br.activeApps.map((id) => getAppBrandIconHtml(id, 18)).join(" ")
        : '<span class="small-muted" style="font-size:11px;">No active apps yet</span>';
      return `<div style="background:#ffffff;border:1px solid ${br.isHq ? "#93c5fd" : "#e2e8f0"};border-radius:11px;padding:10px 12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:13px;color:#0B1120;">${escapeHtml(br.name)}</strong>
          <span class="badge ${br.isHq ? "badge-active" : "badge-trial"}" style="font-size:10px;">${escapeHtml(br.code)}</span>
        </div>
        <div class="small-muted" style="font-size:11.5px;margin:4px 0 8px;">
          ${escapeHtml(br.city)}${br.state ? ", " + escapeHtml(br.state) : ""}${br.gstin ? " · GSTIN: " + escapeHtml(br.gstin) : " · GSTIN pending"}
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">${appIcons}</div>
      </div>`;
    })
    .join("");
}

$("btn-rollup-manage-branches")?.addEventListener("click", () => switchCustomerTab("masters"));

function renderPilotReadinessCard() {
  renderSmartTrialNudgeCard();
  renderMultiBranchRollupCard();
  renderScheduledBackupNudgeCard();
  maybeAutoScanCrossAppLowStock();
  applyCaGstHandoffLanding();
  renderPwaInstallHub();
  renderRule55SavedList();
  maybeAutoLoadPhase42();
  const titleEl = $("pilot-readiness-title");
  const badgeEl = $("pilot-readiness-badge");
  const itemsEl = $("pilot-readiness-items");
  if (!titleEl || !badgeEl || !itemsEl || !customerProfile) return;
  const wsUid = activeWorkspaceUid || currentUser?.uid || "";
  const cachedM = loadCachedHubMasters(wsUid);
  const hasMasters = (cachedM.parties.length + cachedM.items.length + cachedM.branches.length) > 0;
  const hasProfile = Boolean(customerProfile.companyName && (customerProfile.city || customerProfile.gstin));
  const hasActiveApp = Array.isArray(customerProfile.enabledApps) && customerProfile.enabledApps.length > 0 && ["ACTIVE", "TRIAL"].includes(String(customerProfile.status || "").toUpperCase());
  const hasBackup = Boolean(localStorage.getItem(LAST_BACKUP_TS_KEY));
  const hasSessions = Boolean(consoleRealtimeCtrl);
  const checks = [
    { label: "Business Profile", ok: hasProfile, tab: "profile" },
    { label: "Active Module(s)", ok: hasActiveApp, tab: "home" },
    { label: "Shared Masters", ok: hasMasters, tab: "masters" },
    { label: "Live Multi-Device Sync", ok: hasSessions, tab: "profile" },
    { label: "Local Safety Backup", ok: hasBackup, tab: "profile" }
  ];
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  titleEl.textContent = `🚀 Commercial Pilot Readiness Score: ${score}%`;
  badgeEl.textContent = score >= 80 ? "PILOT READY ✔" : `${score}% COMPLETE`;
  badgeEl.className = score >= 80 ? "badge badge-active" : "badge badge-trial";
  itemsEl.innerHTML = checks
    .map(
      (c) =>
        `<button type="button" data-pilot-jump="${c.tab}" style="border:1px solid ${c.ok ? "#86efac" : "#fde68a"};background:${c.ok ? "#ecfdf5" : "#fffbeb"};color:${c.ok ? "#065f46" : "#92400e"};padding:4px 9px;border-radius:999px;font-size:11.5px;font-weight:700;cursor:pointer;">${c.ok ? "✔" : "○"} ${escapeHtml(c.label)}</button>`
    )
    .join("");
  itemsEl.querySelectorAll("[data-pilot-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-pilot-jump");
      const tabBtn = document.querySelector(`[data-ctab="${target}"]`);
      if (tabBtn) tabBtn.click();
    });
  });

  renderAtoSelectorAndBanner();
}

function renderLiveSessionsList(sessions) {
  const listEl = $("live-sessions-list");
  if (!listEl) return;
  const myDev = consoleRealtimeCtrl ? consoleRealtimeCtrl.deviceId : "";
  if (!Array.isArray(sessions) || sessions.length === 0) {
    listEl.innerHTML = `<div class="small-muted">Active on this device (${escapeHtml(consoleRealtimeCtrl?.deviceLabel || "Browser")}). Additional team phones/tablets appear here in real time.</div>`;
    return;
  }
  listEl.innerHTML = sessions
    .map((s) => {
      const isMe = s.deviceId === myDev;
      const agoSec = Math.max(0, Math.round((Date.now() - Number(s.lastSeenMs || Date.now())) / 1000));
      const ago = agoSec < 60 ? `${agoSec}s ago` : `${Math.round(agoSec / 60)}m ago`;
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#f8fafc;border:1px solid ${isMe ? "#93c5fd" : "#e2e8f0"};font-size:12.5px;">
        <div>
          <strong>${escapeHtml(s.userName || s.email || "User")}${isMe ? " (This Device)" : ""}</strong>
          <div class="small-muted">${escapeHtml(s.deviceLabel || "Browser")} · App: <b>${escapeHtml(String(s.appId || "console").toUpperCase())}</b> · Role: ${escapeHtml(s.role || "owner")}</div>
        </div>
        <span class="badge badge-active">● ${escapeHtml(ago)}</span>
      </div>`;
    })
    .join("");
}

function ensureConsoleRealtimeStarted() {
  if (!currentUser || !activeWorkspaceUid) return;
  if (consoleRealtimeCtrl && consoleRealtimeCtrl._wsUid === activeWorkspaceUid && consoleRealtimeCtrl._uid === currentUser.uid) return;
  try { consoleRealtimeCtrl?.stop(); } catch {}
  const isRo = Boolean(activeStaffLink && WORKSPACE_STAFF_ROLES[activeStaffLink.role]?.readOnly);
  const ctrl = startRealtimeWorkspaceSync({
    db,
    workspaceUid: activeWorkspaceUid,
    uid: currentUser.uid,
    email: currentUser.email || "",
    userName: customerProfile?.ownerName || currentUser.displayName || currentUser.email || "Owner",
    role: activeStaffLink ? activeStaffLink.role : "workspace_owner",
    appId: "console",
    isReadOnly: isRo,
    onSessionsUpdate: (sessions) => {
      renderLiveSessionsList(sessions);
      renderPilotReadinessCard();
    },
    onRemoteRevoke: async () => {
      flashAlert("This device was signed out remotely by the workspace owner.", "warn");
      try { await signOut(auth); } catch {}
    }
  });
  ctrl._wsUid = activeWorkspaceUid;
  ctrl._uid = currentUser.uid;
  consoleRealtimeCtrl = ctrl;
  renderLiveSessionsList(ctrl.getActiveSessions());
  renderPilotReadinessCard();
}

let previewAtoOverride = "";

function getActiveAtoCategoryKey() {
  if (previewAtoOverride && ATO_BUSINESS_CATEGORY_MAP[previewAtoOverride]) return previewAtoOverride;
  const raw = customerProfile?.governance?.atoCategory || customerProfile?.governance?.turnoverTier || "ATO_LT_10L";
  return normalizeAtoCategoryKey(raw);
}

function renderAtoSelectorAndBanner() {
  const atoKey = getActiveAtoCategoryKey();
  const atoMeta = ATO_BUSINESS_CATEGORY_MAP[atoKey] || ATO_BUSINESS_CATEGORIES[0];
  const badgeEl = $("ato-active-badge");
  if (badgeEl) badgeEl.textContent = `${atoMeta.icon} ATO: ${atoMeta.shortLabel}`;
  const swEl = $("plans-ato-switcher");
  if (swEl && swEl.value !== atoKey) swEl.value = atoKey;

  document.querySelectorAll("[data-ato-cat]").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-ato-cat") === atoKey);
  });

  const rec = recommendPlansForBusiness({
    atoCategory: atoKey,
    businessType: customerProfile?.businessType || "",
    enabledApps: customerProfile?.enabledApps || [],
    catalogPlans: catalogPlans.length ? catalogPlans : DEFAULT_COMMERCIAL_PLANS
  });
  const top = rec.topPick;
  const bannerTxt = $("ato-auto-plan-text");
  if (bannerTxt && top) {
    const addonNote = rec.suggestedAddons.length
      ? ` · Suggested Add-on: ${rec.suggestedAddons.slice(0, 2).map((a) => a.shortName).join(", ")}`
      : "";
    bannerTxt.innerHTML = `
      <strong>✨ Auto-Suggested for ${escapeHtml(atoMeta.shortLabel)} ATO:</strong>
      <span style="color:#0f172a;font-weight:800;">${escapeHtml(top.name)}</span> (${formatInr(top.monthlyInr)}/mo · ${formatInr(top.annualInr)}/yr)
      <div style="font-size:11.5px;color:#334155;margin-top:2px;">${escapeHtml(atoMeta.gstGuidance)}${escapeHtml(addonNote)}</div>
    `;
  }
}

function renderPlansCatalogWithRecommendations() {
  const grid = $("customer-plans-grid");
  const sugBody = $("plans-auto-suggest-body");
  const atoKey = getActiveAtoCategoryKey();
  const plansPool = catalogPlans.length ? catalogPlans : DEFAULT_COMMERCIAL_PLANS;
  const rec = recommendPlansForBusiness({
    atoCategory: atoKey,
    businessType: customerProfile?.businessType || "",
    enabledApps: customerProfile?.enabledApps || [],
    catalogPlans: plansPool
  });
  const atoMeta = rec.atoMeta;
  const top = rec.topPick;

  const swEl = $("plans-ato-switcher");
  if (swEl && swEl.value !== atoKey) swEl.value = atoKey;

  if (sugBody && top) {
    const mods = Array.isArray(top.modules) ? top.modules : [];
    const modChips = mods
      .map((id) => {
        const m = FLOWVERSE_APPS.find((a) => a.id === id);
        return `<span class="chip" style="display:inline-flex;align-items:center;gap:4px;">${m ? getAppBrandIconHtml(m.id, 15) + " " + escapeHtml(m.shortName) : escapeHtml(id)}</span>`;
      })
      .join("");
    const addonChips = rec.suggestedAddons.length
      ? `<div style="margin-top:8px;font-size:12px;color:#475569;"><strong>Optional Add-Ons for ${escapeHtml(atoMeta.shortLabel)}:</strong> ${rec.suggestedAddons.map((a) => `<span style="display:inline-flex;align-items:center;gap:4px;">${getAppBrandIconHtml(a.id, 14)} ${escapeHtml(a.shortName)}</span>`).join(" · ")}</div>`
      : "";
    sugBody.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;padding:12px 14px;border-radius:12px;background:#ffffff;border:1.5px solid #93c5fd;">
        <div style="flex:1;min-width:230px;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="badge badge-active" style="background:#7C3AED;color:#fff;">⭐ #1 AUTO-MATCH FOR ${escapeHtml(atoMeta.shortLabel)} ATO</span>
            <span class="badge badge-trial">${escapeHtml(atoMeta.workspaceMode)} MODE</span>
            ${atoMeta.eInvoiceMandatory ? '<span class="badge badge-pending">e-Invoice Mandatory</span>' : ""}
            ${atoMeta.irp30DayWindow ? '<span class="badge badge-pending">30-Day IRP Window</span>' : ""}
          </div>
          <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:6px;">${escapeHtml(top.name)}</div>
          <div class="small-muted" style="margin:3px 0 8px;">${escapeHtml(top.tagline || "")}</div>
          <div class="chip-row" style="margin-bottom:6px;">${modChips}</div>
          <ul style="margin:6px 0 0;padding-left:18px;font-size:12px;color:#334155;line-height:1.45;">
            ${(top._reasons || []).map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
            <li>${escapeHtml(atoMeta.gstGuidance)}</li>
          </ul>
          ${addonChips}
        </div>
        <div style="min-width:190px;text-align:left;display:flex;flex-direction:column;gap:6px;justify-content:center;">
          <div class="plan-price" style="font-size:22px;">${formatInr(top.monthlyInr)}<span class="small-muted" style="font-size:12px;"> / mo</span></div>
          <div class="small-muted">Annual: <strong>${formatInr(top.annualInr)}/yr</strong> + ${Number(top.gstRate ?? 18)}% GST</div>
          <button id="btn-req-top-suggested-plan" type="button" class="btn btn-primary btn-sm" data-req-plan="${escapeHtml(top.id)}">
            🚀 Request Suggested Plan
          </button>
        </div>
      </div>
    `;
    sugBody.querySelector("button[data-req-plan]")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      await submitUpgradeRequest({
        requestedPlanId: top.id,
        requestedPlanName: top.name,
        requestedModules: Array.isArray(top.modules) ? top.modules : [],
        notes: `Auto-suggested for ${atoMeta.label} (${customerProfile?.businessType || "Business"})`
      });
      btn.disabled = false;
    });
  }

  if (grid) {
    grid.innerHTML = rec.rankedPlans
      .map((p) => {
        const mods = Array.isArray(p.modules) ? p.modules : [];
        const modChips = mods
          .map((id) => {
            const m = FLOWVERSE_APPS.find((a) => a.id === id);
            return `<span class="chip" style="display:inline-flex;align-items:center;gap:4px;">${m ? getAppBrandIconHtml(m.id, 15) + " " + escapeHtml(m.shortName) : escapeHtml(id)}</span>`;
          })
          .join("");
        const q = p.quotas || {};
        const borderStyle = p.isTopPick
          ? "border:2px solid #2563EB;box-shadow:0 8px 24px rgba(37,99,235,0.12);"
          : p.tierBadge.startsWith("✔")
          ? "border:1.5px solid #a7f3d0;"
          : "";
        return `
          <div class="plan-card" style="${borderStyle}">
            <div>
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap;">
                <strong style="font-size:16px;">${escapeHtml(p.name)}</strong>
                <span class="app-badge" style="${p.isTopPick ? "background:#2563EB;color:#fff;" : ""}">${escapeHtml(p.tierBadge)}</span>
              </div>
              <div class="small-muted" style="font-size:11.5px;margin-top:2px;">${escapeHtml(p.segment || "MSME")}</div>
              <p class="small-muted" style="margin:6px 0 8px;">${escapeHtml(p.tagline || "")}</p>
              <div class="plan-price">${formatInr(p.monthlyInr)}<span class="small-muted" style="font-weight:600;"> / month</span></div>
              <div class="small-muted" style="margin:2px 0 8px;">Annual: <strong>${formatInr(p.annualInr)}/yr</strong> + ${Number(p.gstRate ?? 18)}% GST · ${Number(p.trialDays || 0)}d trial</div>
              <div class="chip-row" style="margin-bottom:8px;">${modChips}</div>
              <div class="small-muted" style="font-size:11px;margin-bottom:6px;">
                Users: ${q.maxUsers || 5} · Branches: ${q.maxBranches || 1} · Storage: ${q.maxStorageMb || 100} MB · GSTINs: ${q.maxGstins || 1}
              </div>
              ${p._reasons && p._reasons.length ? `<div style="font-size:11px;color:#1d4ed8;font-weight:600;margin-bottom:8px;">💡 ${escapeHtml(p._reasons[0])}</div>` : ""}
            </div>
            <button type="button" class="btn btn-primary btn-sm btn-full" data-req-plan="${escapeHtml(p.id)}">
              ${p.isTopPick ? "⭐ Request Best-Match Plan" : "Request This Plan"}
            </button>
          </div>
        `;
      })
      .join("");

    grid.querySelectorAll("button[data-req-plan]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = btn.getAttribute("data-req-plan");
        const plan = plansPool.find((x) => x.id === pid);
        if (!plan) return;
        btn.disabled = true;
        await submitUpgradeRequest({
          requestedPlanId: plan.id,
          requestedPlanName: plan.name,
          requestedModules: Array.isArray(plan.modules) ? plan.modules : [],
          notes: `Requested via Plans Catalog (ATO: ${atoMeta.shortLabel})`
        });
        btn.disabled = false;
      });
    });
  }
}

async function applyAtoBusinessCategory(atoKey) {
  const normKey = normalizeAtoCategoryKey(atoKey);
  const meta = ATO_BUSINESS_CATEGORY_MAP[normKey];
  if (!meta) return;
  previewAtoOverride = normKey;
  renderAtoSelectorAndBanner();
  renderPlansCatalogWithRecommendations();

  if (!currentUser || activeStaffLink) {
    flashAlert(`Previewing plans for ${meta.label}. Only the Business Owner can save this ATO category.`, "warn");
    return;
  }
  try {
    const nextGov = {
      ...(customerProfile?.governance || {}),
      turnoverTier: meta.id,
      atoCategory: meta.id,
      approvalThresholdInr: meta.approvalThresholdInr,
      requireMakerChecker: Boolean(meta.requireMakerChecker)
    };
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), {
      workspaceMode: meta.workspaceMode,
      governance: nextGov,
      updatedAt: serverTimestamp()
    });
    if (customerProfile) {
      customerProfile.workspaceMode = meta.workspaceMode;
      customerProfile.governance = nextGov;
      saveOfflineSnapshot(currentUser.uid, customerProfile);
    }
    previewAtoOverride = "";
    renderAtoSelectorAndBanner();
    renderPlansCatalogWithRecommendations();
    renderPilotReadinessCard();
    try { consoleRealtimeCtrl?.emitSyncEvent("SYNC_SETTINGS_UPDATED", { summary: `Updated ATO Category to ${meta.shortLabel}` }); } catch {}
    await writeWorkspaceAuditLog("ATO_CATEGORY_UPDATED", meta.id, `Updated ATO Business Size to ${meta.label} (${meta.workspaceMode} mode)`);
    flashAlert(`Updated Business Size to ${meta.label}. Plans auto-suggested for your ATO slab!`, "ok");
  } catch (err) {
    flashAlert("Could not save ATO Business Size Category: " + (err?.message || err?.code || "Error"), "error");
  }
}

document.querySelectorAll("[data-ato-cat]").forEach((btn) => {
  btn.addEventListener("click", () => applyAtoBusinessCategory(btn.getAttribute("data-ato-cat")));
});

$("plans-ato-switcher")?.addEventListener("change", (ev) => {
  applyAtoBusinessCategory(ev.target.value);
});

$("btn-ato-open-suggested-plan")?.addEventListener("click", () => {
  const plansTab = document.querySelector('[data-ctab="plans"]');
  if (plansTab) plansTab.click();
});

$("btn-signout-other-devices")?.addEventListener("click", async () => {
  if (!currentUser || activeStaffLink) {
    flashAlert("Only the Business Owner can sign out other devices.", "warn");
    return;
  }
  if (!consoleRealtimeCtrl) return;
  await consoleRealtimeCtrl.revokeOtherDevices();
  await writeWorkspaceAuditLog("REMOTE_SIGNOUT_OTHER_DEVICES", currentUser.uid, "Owner signed out all other active workspace devices");
  flashAlert("Signed out all other active devices in real time.", "ok");
});

$("btn-dpdp-export-me")?.addEventListener("click", async () => {
  if (!currentUser) return;
  const exportObj = {
    schema: "FLOWVERSE_DPDP_2025_DATA_PRINCIPAL_EXPORT",
    lawReference: DPDP_2025_RULES_META.notificationRef,
    exportedAtUtc: new Date().toISOString(),
    gst2026Rules: GST_2026_COMPLIANCE_RULES,
    account: {
      uid: currentUser.uid,
      email: currentUser.email || "",
      ownerName: customerProfile?.ownerName || "",
      companyName: customerProfile?.companyName || "",
      phone: customerProfile?.phone || "",
      city: customerProfile?.city || "",
      state: customerProfile?.state || "",
      gstin: customerProfile?.gstin || "",
      enabledApps: customerProfile?.enabledApps || [],
      status: customerProfile?.status || "",
      workspaceMode: customerProfile?.workspaceMode || "SIMPLE"
    }
  };
  const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `flowverse-dpdp-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  await writeWorkspaceAuditLog("DPDP_PERSONAL_DATA_EXPORTED", currentUser.uid, "Data Principal exported personal data JSON under DPDP Rules 2025");
  flashAlert("Downloaded your DPDP 2025 Personal Data JSON copy.", "ok");
});

function renderOnboardingChecklist() {
  ensureConsoleRealtimeStarted();
  renderPilotReadinessCard();
  const card = $("onboarding-checklist-card");
  const grid = $("onboard-steps-grid");
  if (!card || !grid || !customerProfile) return;

  // Linked staff see quick tasks directly without owner setup checklist
  if (activeStaffLink) {
    hide("onboarding-checklist-card");
    return;
  }

  const isHi = lang === "hi";
  const st = String(customerProfile.status || "PENDING").toUpperCase();
  const hasActiveMod = (st === "ACTIVE" || st === "TRIAL") && !isSubscriptionExpired(customerProfile) && (customerProfile.enabledApps || []).length > 0;
  const setupDone = customerProfile.onboardingCompleted === true || Boolean(customerProfile.gstin);
  const lastUsed = getLastUsedMap();
  const usedAnyApp = Object.keys(lastUsed).length > 0;
  let lastBakTs = 0;
  try { lastBakTs = Number(localStorage.getItem(LAST_BACKUP_TS_KEY) || 0); } catch {}
  const backupDone = lastBakTs > 0;

  const steps = [
    {
      done: setupDone,
      title: isHi ? "1. बिज़नेस और GSTIN सेटअप" : "1. 3-Minute Business Setup",
      desc: isHi ? "अपना GSTIN, UPI ID और भाषा सेट करें (सभी 5 ऐप्स में लागू)" : "Add GSTIN (auto-fills State/PAN), UPI ID & invoice defaults",
      cta: isHi ? "सेटअप खोलें →" : "Open Setup →",
      act: "wizard:1"
    },
    {
      done: hasActiveMod,
      title: isHi ? "2. 14-दिन ट्रायल या प्लान चालू करें" : "2. Activate 14-Day Trial or Plan",
      desc: isHi ? "बिना कार्ड के तुरंत 1 मॉड्यूल चालू करें या प्लान चुनें" : "Unlock 1 module free for 14 days or pick a commercial combo",
      cta: isHi ? "प्लान देखें →" : "View Plans →",
      act: "tab:plans"
    },
    {
      done: usedAnyApp,
      title: isHi ? "3. पहला ऐप चलाएँ या प्रैक्टिस करें" : "3. Launch App or Try Sandbox",
      desc: isHi ? "1-टैप सैंडबॉक्स में बिना डर के बिलिंग का अभ्यास करें" : "Practice GST billing safely in Sandbox or launch your module",
      cta: isHi ? "सैंडबॉक्स खोलें →" : "Try Sandbox →",
      act: "sandbox"
    },
    {
      done: backupDone,
      title: isHi ? "4. पहला सेफ़्टी बैकअप लें" : "4. Save First Safety Backup",
      desc: isHi ? "अपने टैबलेट/फ़ोन पर SHA-256 सत्यापित बैकअप डाउनलोड करें" : "Download a SHA-256 verified JSON copy to your device",
      cta: isHi ? "बैकअप खोलें →" : "Backup & Safety →",
      act: "tab:profile"
    }
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  if (doneCount === steps.length && onboardingChecklistCollapsed) {
    hide("onboarding-checklist-card");
    return;
  }

  show("onboarding-checklist-card");
  $("onboard-title").textContent = isHi
    ? `🎯 शुरुआत करने की आसान चेकलिस्ट (${doneCount}/4 पूर्ण)`
    : `🎯 First-Time Launch Checklist (${doneCount}/4 Complete — Zero Training Needed)`;
  $("onboard-pct-badge").textContent = `${pct}% READY`;
  $("onboard-pct-badge").className = `status-badge ${pct === 100 ? "badge-active" : "badge-pending"}`;
  const bar = $("onboard-progress-bar");
  if (bar) bar.style.width = `${pct}%`;

  const toggleBtn = $("btn-toggle-onboard");
  if (toggleBtn) toggleBtn.textContent = onboardingChecklistCollapsed ? "Show Steps" : "Hide";
  grid.classList.toggle("hidden", onboardingChecklistCollapsed);

  grid.innerHTML = steps
    .map(
      (s) => `
      <div class="onboard-step ${s.done ? "done" : ""}">
        <div>
          <strong>${s.done ? "✅" : "⭕"} ${escapeHtml(s.title)}</strong>
          <div class="small-muted" style="margin-top:3px;">${escapeHtml(s.desc)}</div>
        </div>
        ${s.done ? '<span class="small-muted" style="color:#059669;font-weight:700;">Completed</span>' : `<button type="button" class="btn btn-outline btn-sm" data-ob-act="${escapeHtml(s.act)}">${escapeHtml(s.cta)}</button>`}
      </div>`
    )
    .join("");

  grid.querySelectorAll("[data-ob-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.getAttribute("data-ob-act") || "";
      if (act === "sandbox") togglePracticeSandbox(true);
      else if (act.startsWith("wizard:")) openSetupWizard(Number(act.split(":")[1] || 1));
      else if (act.startsWith("tab:")) switchCustomerTab(act.split(":")[1]);
    });
  });
}

$("btn-toggle-onboard")?.addEventListener("click", () => {
  onboardingChecklistCollapsed = !onboardingChecklistCollapsed;
  renderOnboardingChecklist();
});

$("btn-growth-open-team")?.addEventListener("click", () => switchCustomerTab("team"));
$("btn-growth-open-masters")?.addEventListener("click", () => switchCustomerTab("masters"));

async function handleRepairProvisioningClick(btn) {
  if (!currentUser || !customerProfile) return;
  await withButtonFeedback(btn, "Repairing SSO...", async () => {
    const rep = await runRecoverableProvisioning(currentUser, customerProfile, activeWorkspaceUid, activeStaffLink, true);
    if (rep.ok) {
      flashAlert(`✔ Provisioning verified & repaired (${rep.steps.length} checks clean, zero duplicates).`, "ok");
    } else {
      flashAlert(`Partial repair completed. Remaining issue: ${rep.failedSteps.join("; ")}`, "warn");
    }
  });
}

$("btn-repair-provisioning")?.addEventListener("click", (ev) => handleRepairProvisioningClick(ev.currentTarget));
$("btn-repair-prov-profile")?.addEventListener("click", (ev) => handleRepairProvisioningClick(ev.currentTarget));

// SHA-256 Verified Full Workspace Backup
$("btn-full-workspace-backup")?.addEventListener("click", async (ev) => {
  if (!currentUser || !activeWorkspaceUid) return;
  await withButtonFeedback(ev.currentTarget, "Generating SHA-256 Backup...", async () => {
    try {
      const { createVerifiedWorkspaceBackup } = await loadBackupRestoreMod();
      const { envelope, freshMasters, freshStaff, freshAudits } = await createVerifiedWorkspaceBackup({
        db,
        user: currentUser,
        workspaceUid: activeWorkspaceUid,
        customerProfile
      });
      workspaceStaffList = freshStaff;
      workspaceAuditLogs = freshAudits;
      const fname = `flowverse-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
      downloadClientFile(fname, JSON.stringify(envelope, null, 2), "application/json");
      await writeWorkspaceAuditLog(
        "WORKSPACE_FULL_BACKUP",
        fname,
        `Exported SHA-256 verified backup (${freshMasters.branches.length}B, ${freshMasters.parties.length}P, ${freshMasters.items.length}I, sha256=${envelope.checksumSha256.slice(0, 12)}...)`
      );
      populateProfileForm();
      renderOnboardingChecklist();
      flashAlert("✔ SHA-256 Verified Workspace Backup downloaded safely to your device!", "ok");
    } catch (err) {
      flashAlert("Backup failed: " + (err.message || err.code), "error");
    }
  });
});

// Live 6-Point Self-Diagnostics Runner
$("btn-run-self-diag")?.addEventListener("click", async (ev) => {
  if (!currentUser || !activeWorkspaceUid) return;
  const out = $("self-diag-results");
  await withButtonFeedback(ev.currentTarget, "Running 6 checks...", async () => {
    try {
      const { runLiveSelfDiagnostics, renderDiagnosticsHtml } = await loadBackupRestoreMod();
      const diag = await runLiveSelfDiagnostics({
        db,
        user: currentUser,
        workspaceUid: activeWorkspaceUid,
        customerProfile,
        staffLink: activeStaffLink,
        releaseControl
      });
      if (out) {
        out.innerHTML = renderDiagnosticsHtml(diag);
        show("self-diag-results");
      }
      flashAlert(
        diag.allHealthy
          ? "✔ All 6 workspace self-diagnostic checks passed!"
          : "Self-diagnostics finished — review amber CHECK items below.",
        diag.allHealthy ? "ok" : "warn"
      );
    } catch (err) {
      flashAlert("Self-diagnostics failed: " + (err.message || err.code), "error");
    }
  });
});

// Preview-First Idempotent Workspace Restore (Owner-Only)
$("btn-clear-restore")?.addEventListener("click", () => {
  pendingRestorePreview = null;
  if ($("input-restore-file")) $("input-restore-file").value = "";
  hide("restore-preview-container");
  hide("btn-clear-restore");
});

$("input-restore-file")?.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file || !currentUser || !activeWorkspaceUid) return;
  if (activeStaffLink) {
    flashAlert("Only the Business Owner can restore workspace backups.", "warn");
    ev.target.value = "";
    return;
  }
  const box = $("restore-preview-container");
  if (box) {
    box.innerHTML = '<p class="small-muted">Verifying backup schema &amp; SHA-256 integrity...</p>';
    show("restore-preview-container");
  }
  show("btn-clear-restore");
  try {
    const rawText = await file.text();
    const { inspectBackupFileJson, executeIdempotentWorkspaceRestore } = await loadBackupRestoreMod();
    const preview = await inspectBackupFileJson(rawText, activeWorkspaceUid, customerProfile?.quotas || {});
    if (!preview.valid) {
      pendingRestorePreview = null;
      if (box) box.innerHTML = `<div class="alert alert-error" style="margin:0;">${escapeHtml(preview.error)}</div>`;
      flashAlert(preview.error, "error");
      return;
    }

    pendingRestorePreview = preview;
    const chkBadge =
      preview.checksumState === "VERIFIED_SHA256"
        ? '<span class="status-badge badge-active">SHA-256 VERIFIED ✔</span>'
        : preview.checksumState === "CHECKSUM_MISMATCH"
        ? '<span class="status-badge badge-suspended">CHECKSUM MISMATCH ⚠</span>'
        : '<span class="status-badge badge-pending">LEGACY BACKUP</span>';

    const warnHtml = preview.warnings.length
      ? `<div class="alert alert-warn" style="margin:8px 0;">${preview.warnings.map((w) => `<div>• ${escapeHtml(w)}</div>`).join("")}</div>`
      : "";

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <strong>Backup Preview (${escapeHtml(preview.exportedAt)})</strong>
        ${chkBadge}
      </div>
      ${warnHtml}
      <div class="small-muted" style="margin-bottom:10px;">
        Ready to restore safely (idempotent merge, zero duplicates):
        <strong>${preview.counts.profileFields} Profile field(s)</strong> ·
        <strong>${preview.counts.branches} Branch(es)</strong> ·
        <strong>${preview.counts.parties} Party(ies)</strong> ·
        <strong>${preview.counts.items} Item(s)/HSN</strong>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:10px;font-size:12px;font-weight:700;">
        <label style="display:inline-flex;align-items:center;gap:6px;"><input id="chk-restore-profile" type="checkbox" checked /> Restore Business Profile &amp; Governance</label>
        <label style="display:inline-flex;align-items:center;gap:6px;"><input id="chk-restore-masters" type="checkbox" checked /> Restore Shared Hub Masters</label>
      </div>
      <button id="btn-confirm-restore" type="button" class="btn btn-success btn-sm">♻️ Confirm Safe Restore Now</button>
    `;

    $("btn-confirm-restore")?.addEventListener("click", async (clickEv) => {
      if (!pendingRestorePreview) return;
      const doProf = Boolean($("chk-restore-profile")?.checked);
      const doMast = Boolean($("chk-restore-masters")?.checked);
      if (!doProf && !doMast) {
        flashAlert("Select at least one section (Profile or Shared Masters) to restore.", "warn");
        return;
      }
      await withButtonFeedback(clickEv.currentTarget, "Restoring safely...", async () => {
        try {
          const sum = await executeIdempotentWorkspaceRestore({
            db,
            user: currentUser,
            workspaceUid: activeWorkspaceUid,
            preview: pendingRestorePreview,
            quotas: customerProfile?.quotas || {},
            restoreProfile: doProf,
            restoreMasters: doMast
          });
          await writeWorkspaceAuditLog(
            "WORKSPACE_BACKUP_RESTORED",
            activeWorkspaceUid,
            `Restored backup (${preview.schema}): profile=${sum.profileUpdated}, branches=${sum.branchesRestored}, parties=${sum.partiesRestored}, items=${sum.itemsRestored}`
          );
          pendingRestorePreview = null;
          if ($("input-restore-file")) $("input-restore-file").value = "";
          hide("restore-preview-container");
          hide("btn-clear-restore");
          await hydrateCustomerWorkspace(currentUser);
          populateProfileForm();
          flashAlert(
            `✔ Workspace restored cleanly (${sum.branchesRestored} Branches, ${sum.partiesRestored} Parties, ${sum.itemsRestored} Items — zero duplicates)!`,
            "ok"
          );
        } catch (err) {
          flashAlert("Restore failed: " + (err.message || err.code), "error");
        }
      });
    });
  } catch (err) {
    if (box) box.innerHTML = `<div class="alert alert-error" style="margin:0;">Could not read backup file: ${escapeHtml(err.message)}</div>`;
    flashAlert("Could not inspect backup file: " + err.message, "error");
  }
});

// ===== PHASE 6: 14-DAY SELF-SERVICE GUIDED TRIAL, SHOW-ME-HOW MICRO-GUIDES & TAX INVOICE PRINT =====
$("btn-start-self-trial")?.addEventListener("click", async () => {
  if (!currentUser || activeStaffLink) return;
  const modId = $("self-trial-module")?.value || "distribution";
  const mod = FLOWVERSE_APPS.find((a) => a.id === modId);
  if (!mod) return;

  const btn = $("btn-start-self-trial");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Activating trial...";
  }

  const validUntil = addDaysIsoIst(14);
  const trialExpiresAt = Timestamp.fromDate(new Date(Date.now() + Math.round(14.5 * 86400000)));
  const payload = {
    status: "TRIAL",
    trialClaimed: true,
    trialStartedAt: serverTimestamp(),
    trialExpiresAt,
    trialModule: modId,
    enabledApps: [modId],
    planName: `14-Day Guided Trial — ${mod.name}`,
    validUntil,
    updatedAt: serverTimestamp()
  };

  try {
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), payload);
    customerProfile = { ...(customerProfile || {}), ...payload };
    saveOfflineSnapshot(currentUser.uid, customerProfile);
    await writeWorkspaceAuditLog(
      "SELF_SERVICE_TRIAL_STARTED",
      modId,
      `Activated 14-day self-service guided trial for ${mod.name} (validUntil=${validUntil})`
    );
    preProvPromise = runRecoverableProvisioning(currentUser, customerProfile, activeWorkspaceUid, activeStaffLink, true);
    renderAppsView();
    flashAlert(`🎉 Your 14-Day Guided Trial for ${mod.name} is LIVE until ${validUntil}! Tap Launch → below.`, "ok");
  } catch (err) {
    flashAlert("Could not activate trial: " + (err.message || err.code), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "🚀 Activate 14-Day Trial Now";
    }
  }
});

async function openShowMeHowModal() {
  const body = $("smh-modal-body");
  if (body) body.innerHTML = '<p class="small-muted">Loading guides...</p>';
  show("modal-show-me-how");
  try {
    const { renderShowMeHowContent } = await loadShowMeHowMod();
    renderShowMeHowContent(body, {
      lang,
      onLangChange: (nextLang) => {
        lang = nextLang === "hi" ? "hi" : "en";
        try { localStorage.setItem(LANG_KEY, lang); } catch {}
        applyLanguageLabels();
        renderAppsView();
      },
      onAction: (act) => {
        hide("modal-show-me-how");
        if (act === "sandbox") togglePracticeSandbox(true);
        else if (act === "wa-reminder") openWaReminderModal();
        else if (act.startsWith("wizard:")) openSetupWizard(Number(act.split(":")[1] || 1));
        else if (act.startsWith("tab:")) switchCustomerTab(act.split(":")[1]);
      }
    });
  } catch (err) {
    if (body) body.innerHTML = `<div class="alert alert-error">Could not load guides: ${escapeHtml(err.message)}</div>`;
  }
}

$("btn-open-show-me-how")?.addEventListener("click", openShowMeHowModal);
$("btn-close-show-me-how")?.addEventListener("click", () => hide("modal-show-me-how"));
$("modal-show-me-how")?.addEventListener("click", (ev) => {
  if (ev.target === $("modal-show-me-how")) hide("modal-show-me-how");
});

function openCustomerTaxInvoicePrint(inv) {
  const taxRows = inv.isInterState
    ? `<tr><td>IGST (${Number(inv.gstRate || 18)}%)</td><td style="text-align:right;">${formatInr(inv.igstInr)}</td></tr>`
    : `<tr><td>CGST (${Number(inv.gstRate || 18) / 2}%)</td><td style="text-align:right;">${formatInr(inv.cgstInr)}</td></tr>
       <tr><td>SGST (${Number(inv.gstRate || 18) / 2}%)</td><td style="text-align:right;">${formatInr(inv.sgstInr)}</td></tr>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>Tax Invoice ${escapeHtml(inv.invoiceNo || "")}</title>
  <style>body{font-family:system-ui,sans-serif;margin:24px;max-width:760px;color:#0f172a}table{width:100%;border-collapse:collapse;margin:14px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:8px}th{background:#f1f5f9}.m{font-size:12px;color:#475569}@media print{.np{display:none}}</style>
  </head><body>
  <div class="np" style="margin-bottom:12px;"><button onclick="window.print()" style="padding:8px 16px;background:#0f172a;color:#fff;border:0;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Print / Save PDF</button></div>
  <div style="border:1px solid #cbd5e1;border-radius:12px;padding:20px;">
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
      <div><h2 style="margin:0 0 4px;">${escapeHtml(inv.vendorLegalName || "FlowVerse-ERP Solutions")}</h2><div class="m">${escapeHtml(inv.vendorAddress || "")}</div><div class="m">GSTIN: <strong>${escapeHtml(inv.vendorGstin || "Unregistered")}</strong></div></div>
      <div style="text-align:right;"><div style="font-size:18px;font-weight:800;">TAX INVOICE</div><div class="m">No: <strong>${escapeHtml(inv.invoiceNo || "")}</strong> · Date: ${escapeHtml(inv.invoiceDate || "")}</div><div class="m">Status: <strong>${escapeHtml(inv.status || "UNPAID")}</strong></div></div>
    </div>
    <div style="margin-bottom:10px;"><strong>Billed To: ${escapeHtml(inv.customerCompany || "")}</strong><div class="m">GSTIN: ${escapeHtml(inv.customerGstin || "Unregistered")} · SAC: ${escapeHtml(inv.sacCode || "998314")}</div></div>
    <table><thead><tr><th>Description</th><th>Cycle</th><th style="text-align:right;">Taxable</th></tr></thead><tbody><tr><td>${escapeHtml(inv.planName || "")} — ${escapeHtml(inv.description || "")}</td><td>${escapeHtml(inv.billingCycle || "")}</td><td style="text-align:right;">${formatInr(inv.taxableInr)}</td></tr></tbody></table>
    <table style="max-width:340px;margin-left:auto;"><tbody><tr><td>Taxable Value</td><td style="text-align:right;">${formatInr(inv.taxableInr)}</td></tr>${taxRows}<tr style="font-weight:800;background:#ecfdf5;"><td>Grand Total</td><td style="text-align:right;">${formatInr(inv.grandTotalInr)}</td></tr></tbody></table>
    ${inv.vendorUpiId ? `<div class="m">Pay via UPI: <strong>${escapeHtml(inv.vendorUpiId)}</strong></div>` : ""}
    ${inv.paymentRef ? `<div class="m">Payment Ref: <strong>${escapeHtml(inv.paymentRef)}</strong></div>` : ""}
  </div></body></html>`;
  const w = window.open("", "_blank", "noopener,noreferrer");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  } else {
    downloadClientFile(`flowverse-invoice-${(inv.invoiceNo || "tax").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`, html, "text/html;charset=utf-8");
  }
}

// ===== v32.5 APP SYNC MATRIX SETTINGS (Owner-Only, Verified Rules + Audit Log) =====
function hydrateSyncMatrixUi(cust) {
  const s = {
    autoHubSync: true,
    distToStock: true,
    retailToStock: true,
    buildToStock: true,
    restaurantToStock: false,
    ...(cust?.syncSettings || {})
  };
  const isOwner = Boolean(currentUser && activeWorkspaceUid === currentUser.uid && !activeStaffLink);
  if ($("chk-sync-auto-hub")) {
    $("chk-sync-auto-hub").checked = s.autoHubSync !== false;
    $("chk-sync-auto-hub").disabled = !isOwner;
  }
  if ($("chk-sync-dist-stock")) {
    $("chk-sync-dist-stock").checked = true;
    $("chk-sync-dist-stock").disabled = true;
  }
  if ($("chk-sync-retail-stock")) {
    $("chk-sync-retail-stock").checked = true;
    $("chk-sync-retail-stock").disabled = true;
  }
  if ($("chk-sync-build-stock")) {
    $("chk-sync-build-stock").checked = true;
    $("chk-sync-build-stock").disabled = true;
  }
  if ($("chk-sync-rest-stock")) {
    $("chk-sync-rest-stock").checked = s.restaurantToStock === true;
    $("chk-sync-rest-stock").disabled = !isOwner;
  }
  if ($("chk-sync-crm-hub")) {
    $("chk-sync-crm-hub").checked = s.crmToHub !== false;
    $("chk-sync-crm-hub").disabled = !isOwner;
  }
  if ($("chk-sync-hrms-hub")) {
    $("chk-sync-hrms-hub").checked = s.hrmsToHub !== false;
    $("chk-sync-hrms-hub").disabled = !isOwner;
  }
  if ($("btn-save-sync-settings")) {
    $("btn-save-sync-settings").disabled = !isOwner;
  }
}

$("btn-save-sync-settings")?.addEventListener("click", async () => {
  if (!currentUser || !activeWorkspaceUid) return;
  const isReadOnly = Boolean(activeStaffLink && WORKSPACE_STAFF_ROLES[activeStaffLink.role]?.readOnly);
  if (isReadOnly || activeWorkspaceUid !== currentUser.uid || activeStaffLink) {
    flashAlert("Only the Business Owner can change App Sync Settings.", "error");
    return;
  }
  const btn = $("btn-save-sync-settings");
  const orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Saving...";
  const syncSettings = {
    autoHubSync: Boolean($("chk-sync-auto-hub")?.checked),
    distToStock: true,
    retailToStock: true,
    buildToStock: true,
    restaurantToStock: Boolean($("chk-sync-rest-stock")?.checked),
    crmToHub: Boolean($("chk-sync-crm-hub")?.checked),
    hrmsToHub: Boolean($("chk-sync-hrms-hub")?.checked)
  };
  try {
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), {
      syncSettings,
      updatedAt: serverTimestamp()
    });
    if (customerProfile) {
      customerProfile.syncSettings = syncSettings;
      saveOfflineSnapshot(currentUser.uid, customerProfile);
    }
    await writeWorkspaceAuditLog(
      "SYNC_SETTINGS_UPDATED",
      currentUser.uid,
      `Updated App Sync Settings (autoHubSync=${syncSettings.autoHubSync}, restaurantToStock=${syncSettings.restaurantToStock})`
    );
    try { consoleRealtimeCtrl?.emitSyncEvent("SYNC_SETTINGS_UPDATED", { summary: "Updated 8-App Sync Settings" }); } catch {}
    flashAlert("App Sync Settings saved & pushed in real time to open apps.", "ok");
  } catch (err) {
    flashAlert("Could not save App Sync Settings: " + (err?.message || err?.code || "Error"), "error");
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
});

// ===== v40.0 PHASE 40: 1-TAP GST FILING PACK, VOICE-FIRST QUICK ACTIONS & SELF-SERVICE UPI RENEWAL =====
let cachedVendorBillingProfile = null;
let activeVoiceRec = null;

function getDefaultIstMonthStr() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7);
}
if ($("gst-pack-month") && !$("gst-pack-month").value) {
  $("gst-pack-month").value = getDefaultIstMonthStr();
}

async function runGstFilingPack(downloadZip = true) {
  if (!currentUser || !activeWorkspaceUid) {
    flashAlert("Sign in first to generate your Monthly GST Filing Pack.", "warn");
    return;
  }
  const monthStr = ($("gst-pack-month")?.value || getDefaultIstMonthStr()).trim();
  const box = $("gst-pack-preview-box");
  const dlBtn = $("btn-download-gst-pack");
  if (box) box.textContent = `Collecting GST records across active apps for ${monthStr}...`;
  if (dlBtn) dlBtn.disabled = true;
  try {
    const mod = await loadGstPackMod();
    const collected = await mod.collectWorkspaceGstRecordsForMonth({
      db,
      workspaceUid: activeWorkspaceUid,
      monthStr,
      enabledApps: customerProfile?.enabledApps || []
    });
    const pack = mod.consolidateMonthlyGstData({
      monthStr,
      companyProfile: customerProfile || {},
      appSalesRecords: collected.appSalesRecords,
      subscriptionInvoices: collected.subscriptionInvoices
    });
    const s = pack.summary;
    if (box) {
      box.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:4px;">
          <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:7px 9px;"><div class="small-muted" style="font-size:10.5px;">Outward Taxable</div><strong>${formatInr(s.totalOutwardTaxable)}</strong></div>
          <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:7px 9px;"><div class="small-muted" style="font-size:10.5px;">Outward GST</div><strong style="color:#1D4ED8;">${formatInr(s.totalOutwardGst)}</strong></div>
          <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:7px 9px;"><div class="small-muted" style="font-size:10.5px;">Eligible ITC</div><strong style="color:#15803d;">${formatInr(s.totalItcGst)}</strong></div>
          <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:7px 9px;"><div class="small-muted" style="font-size:10.5px;">Files in ZIP</div><strong>${pack.entries.length} CSV/TXT</strong> (${s.b2bCount} B2B · ${s.hsnCount} HSN)</div>
        </div>
      `;
    }
    if (downloadZip) {
      const blob = new Blob([pack.zipBytes], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = pack.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await writeWorkspaceAuditLog("GST_FILING_PACK_EXPORTED", monthStr, `Exported ${pack.fileName} (${s.totalRecords} records, Outward GST ${formatInr(s.totalOutwardGst)})`);
      flashAlert(`Downloaded ${pack.fileName} (${pack.entries.length} GSTN/CA files ready)!`, "ok");
    }
  } catch (err) {
    if (box) box.textContent = "Could not build GST Filing Pack: " + (err?.message || err?.code || "Error");
    flashAlert("GST Filing Pack export failed: " + (err?.message || err?.code || "Error"), "error");
  } finally {
    if (dlBtn) dlBtn.disabled = false;
  }
}

$("btn-download-gst-pack")?.addEventListener("click", () => runGstFilingPack(true));
$("btn-preview-gst-pack")?.addEventListener("click", () => runGstFilingPack(false));

// ---- Self-Service UPI QR Renewal Portal ----
async function loadVendorBillingProfileOnce() {
  if (cachedVendorBillingProfile) return cachedVendorBillingProfile;
  try {
    const snap = await getDoc(doc(db, "flowverse_platform", "billing_profile"));
    cachedVendorBillingProfile = snap.exists() ? { ...DEFAULT_VENDOR_BILLING_PROFILE, ...snap.data() } : { ...DEFAULT_VENDOR_BILLING_PROFILE };
  } catch {
    cachedVendorBillingProfile = { ...DEFAULT_VENDOR_BILLING_PROFILE };
  }
  return cachedVendorBillingProfile;
}

let lastSelfRenewalPayload = null;

async function renderSelfRenewalPortal() {
  const planSel = $("self-renew-plan");
  const cycleSel = $("self-renew-cycle");
  const sumEl = $("self-renew-summary");
  const qrBox = $("self-renew-qr-box");
  const upiBtn = $("btn-self-renew-upi-open");
  const capEl = $("self-renew-upi-caption");
  const badgeEl = $("self-renew-status-badge");
  if (!planSel || !cycleSel || !sumEl || !qrBox) return;

  const plansPool = catalogPlans.length ? catalogPlans : DEFAULT_COMMERCIAL_PLANS;
  if (!planSel.options.length) {
    const defPayload = buildSelfRenewalUpiPayload({ customerProfile: customerProfile || {}, catalogPlans: plansPool });
    planSel.innerHTML = plansPool
      .map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === defPayload.plan?.id ? "selected" : ""}>${escapeHtml(p.name)} (${formatInr(p.monthlyInr)}/mo · ${formatInr(p.annualInr)}/yr)</option>`)
      .join("");
  }

  const vbp = await loadVendorBillingProfileOnce();
  const payload = buildSelfRenewalUpiPayload({
    customerProfile: customerProfile || {},
    vendorBillingProfile: vbp,
    catalogPlans: plansPool,
    billingCycle: cycleSel.value || "ANNUAL",
    selectedPlanId: planSel.value || ""
  });
  lastSelfRenewalPayload = payload;

  sumEl.innerHTML = `
    <div><strong>${escapeHtml(payload.plan?.name || "FlowVerse Plan")}</strong> · ${escapeHtml(payload.cycle)} (${payload.durationDays} days)</div>
    <div style="margin-top:4px;">Base: <strong>${formatInr(payload.baseInr)}</strong> + ${payload.gstRate}% GST (<strong>${formatInr(payload.gstInr)}</strong>) = <strong style="font-size:15px;color:#1D4ED8;">${formatInr(payload.grossInr)}</strong></div>
    <div class="small-muted" style="margin-top:3px;">New Validity After Verification: <strong>${escapeHtml(payload.projectedValidUntil)}</strong> · SAC 998314 Tax Invoice issued automatically.</div>
  `;

  if (payload.hasVendorUpi && payload.upiUri) {
    if (badgeEl) badgeEl.textContent = `UPI: ${payload.upiId}`;
    if (upiBtn) {
      upiBtn.href = payload.upiUri;
      upiBtn.classList.remove("hidden");
    }
    if (capEl) capEl.textContent = `Payee: ${payload.payeeName} (${payload.upiId})`;
    try {
      const qrMod = await loadQrSvgMod();
      qrBox.innerHTML = qrMod.generateQrSvg(payload.upiUri, 168);
    } catch {
      qrBox.innerHTML = `<div class="small-muted">UPI ID: <strong>${escapeHtml(payload.upiId)}</strong></div>`;
    }
  } else {
    if (badgeEl) badgeEl.textContent = "Manual / Bank Transfer";
    if (upiBtn) upiBtn.classList.add("hidden");
    qrBox.innerHTML = `<div class="small-muted" style="padding:12px;">Vendor UPI ID is not configured yet in Billing Profile.<br/>You can still submit your renewal request below!</div>`;
    if (capEl) capEl.textContent = "Vendor can set UPI ID in Vendor Console → Billing & Renewals.";
  }
}

$("self-renew-plan")?.addEventListener("change", () => renderSelfRenewalPortal());
$("self-renew-cycle")?.addEventListener("change", () => renderSelfRenewalPortal());

$("btn-submit-self-renewal")?.addEventListener("click", async () => {
  if (!currentUser || !lastSelfRenewalPayload) return;
  const isStaff = Boolean(activeStaffLink);
  if (isStaff) {
    flashAlert("Only the Business Owner can submit a self-service renewal.", "warn");
    return;
  }
  const utrRef = ($("self-renew-utr")?.value || "").trim().toUpperCase();
  if (utrRef && utrRef.length < 6) {
    flashAlert("Enter a valid UPI UTR / Bank Reference (at least 6 characters), or leave blank for invoice-first renewal.", "warn");
    return;
  }
  const btn = $("btn-submit-self-renewal");
  btn.disabled = true;
  const orig = btn.textContent;
  btn.textContent = "Submitting...";
  try {
    const p = lastSelfRenewalPayload;
    await addDoc(collection(db, "flowverse_upgrade_requests"), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      companyName: customerProfile?.companyName || currentUser.displayName || "Business",
      phone: customerProfile?.phone || "",
      vendorId: customerProfile?.vendorId || "primary",
      requestType: "SELF_RENEWAL_UPI",
      billingCycle: p.cycle,
      grossAmountInr: p.grossInr,
      utrRef: utrRef || "INVOICE_REQUESTED",
      projectedValidUntil: p.projectedValidUntil,
      currentPlanName: customerProfile?.planName || "",
      requestedPlanId: p.plan?.id || "",
      requestedPlanName: p.plan?.name || "Renewal",
      requestedModules: Array.isArray(p.plan?.modules) ? p.plan.modules : [],
      notes: `Self-Service Renewal (${p.cycle}, ${formatInr(p.grossInr)} incl. GST, UTR: ${utrRef || "Invoice Requested"})`,
      status: "OPEN",
      createdAt: serverTimestamp()
    });
    await writeWorkspaceAuditLog("SELF_RENEWAL_UPI_SUBMITTED", p.plan?.id || "renewal", `Submitted ${p.cycle} self-renewal (${formatInr(p.grossInr)}, UTR: ${utrRef || "pending"})`);
    const waBtn = $("btn-self-renew-wa");
    if (waBtn) {
      const waText = buildSelfRenewalWhatsAppText({ customerProfile: customerProfile || {}, renewalPayload: p, utrRef: utrRef || "INVOICE_REQUESTED" });
      waBtn.href = buildWhatsAppUrl(p.vendorSupportPhone, waText);
      waBtn.classList.remove("hidden");
    }
    if ($("self-renew-utr")) $("self-renew-utr").value = "";
    flashAlert("Self-Renewal request submitted! Tap 'Send UTR on WhatsApp' for fastest activation.", "ok");
    await loadPlansAndRequests();
  } catch (err) {
    flashAlert("Could not submit self-renewal: " + (err?.message || err?.code || "Error"), "error");
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
});

// ---- Devanagari Hinglish & English Voice-First Quick Actions (v42.0 Android Chrome Synchronous Fix) ----
function executeVoiceCommandText(rawCmd) {
  const statusEl = $("voice-status-box");
  const parsed = parseVoiceQuickAction(rawCmd, customerProfile?.enabledApps || []);
  if (!parsed.matched) {
    if (statusEl) statusEl.textContent = `कमांड समझ नहीं आया: "${rawCmd}" — नीचे किसी चिप पर टैप करें या "रिटेल खोलो" / "ओनर रिपोर्ट" / "जीएसटी पैक" बोलें।`;
    return;
  }
  if (parsed.locked) {
    if (statusEl) statusEl.textContent = `${parsed.labelHi} आपके मौजूदा प्लान में शामिल नहीं है — Plans & Upgrades खोला जा रहा है।`;
    hide("modal-voice-actions");
    switchCustomerTab("plans");
    flashAlert(`${parsed.labelEn} is an add-on module — view auto-matched plans below.`, "info");
    return;
  }
  if (statusEl) statusEl.textContent = `✔ ${parsed.labelHi} (${parsed.labelEn})`;
  hide("modal-voice-actions");
  if (parsed.actionType === "LAUNCH_APP") {
    const targetApp = FLOWVERSE_APPS.find((a) => a.id === parsed.targetId);
    if (targetApp) window.location.href = targetApp.path;
  } else if (parsed.actionType === "SWITCH_TAB") {
    switchCustomerTab(parsed.targetId);
  } else if (parsed.actionType === "GST_PACK") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-gst-filing-pack");
    runGstFilingPack(true);
  } else if (parsed.actionType === "SELF_RENEW") {
    switchCustomerTab("plans");
    setTimeout(() => $("panel-self-renewal-portal")?.scrollIntoView({ behavior: "smooth", block: "center" }), 180);
  } else if (parsed.actionType === "OWNER_DIGEST") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-daily-owner-digest");
    refreshDailyOwnerDigest();
  } else if (parsed.actionType === "EWAY_CHALLAN") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-eway-rule55-hub");
  } else if (parsed.actionType === "SUPPLIER_AGING") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-supplier-aging");
    scanAndRenderSupplierAging(true);
  } else if (parsed.actionType === "TALLY_BUSY_XML") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-tally-busy-xml");
  } else if (parsed.actionType === "CREDIT_HOLDS") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-credit-limit-holds");
    scanAndRenderCreditHolds(true);
  } else if (parsed.actionType === "CASHBOOK_DAYEND") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-cashbook-dayend");
  } else if (parsed.actionType === "EXPORT_INVOICE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-export-invoicing");
  } else if (parsed.actionType === "ATTENDANCE_SLIP") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-staff-attendance-slip");
    loadAndRenderStaffAttendanceSlips(true);
  } else if (parsed.actionType === "GSTR2B_RECON") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-gstr2b-recon");
  } else if (parsed.actionType === "UPI_BANK_RECON") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-upi-bank-recon");
  } else if (parsed.actionType === "LOYALTY_WALLET") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-loyalty-wallet");
  } else if (parsed.actionType === "WA_BROADCAST") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-wa-broadcast");
    buildAndRenderBroadcastQueue();
  } else if (parsed.actionType === "UNIFIED_PNL") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-unified-pnl");
    refreshUnifiedPnlSnapshot();
  } else if (parsed.actionType === "RECURRING_AMC") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-recurring-amc");
  } else if (parsed.actionType === "STOCK_FEFO") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-stock-fefo-alerts");
    scanAndRenderFefoBatches(false);
  } else if (parsed.actionType === "EINVOICE_IRN") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-einvoice-irn-hub");
    refreshEInvoiceIrnPreview();
  } else if (parsed.actionType === "WH_TRANSFER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-warehouse-transfer-slip");
    renderWarehouseTransferList();
  } else if (parsed.actionType === "NPS_FEEDBACK") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-customer-nps-loop");
    renderNpsDashboard();
  } else if (parsed.actionType === "PO_GRN_MATCH") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-po-grn-matcher");
  } else if (parsed.actionType === "SALES_COMMISSION") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-sales-commission");
    renderSalesCommissionRoster();
  } else if (parsed.actionType === "HSN_SAC_FINDER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-hsn-sac-finder");
    renderHsnSacFinder();
  } else if (parsed.actionType === "BOM_COSTING") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-bom-jobwork-costing");
  } else if (parsed.actionType === "PDC_TRACKER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-pdc-cheque-tracker");
    renderPdcTrackerList();
  } else if (parsed.actionType === "MULTI_GSTIN_GSTR1") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-multi-gstin-gstr1");
    renderMultiGstinBranchChips();
  } else if (parsed.actionType === "FIXED_ASSETS") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-fixed-asset-register");
    renderFixedAssetRegister();
  } else if (parsed.actionType === "TDS_TRACKER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-tds-challan-tracker");
    renderTdsTracker();
  } else if (parsed.actionType === "QUOTE_TO_INVOICE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-quote-to-invoice");
    renderQuotesHub();
  } else if (parsed.actionType === "POD_LR_TRACKER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-pod-lr-tracker");
    renderPodLrList();
  } else if (parsed.actionType === "WARRANTY_SERIAL") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-warranty-serial-tracker");
    renderWarrantySerialList();
  } else if (parsed.actionType === "PTP_CALENDAR") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-ptp-collection-calendar");
    renderPtpCalendar();
  } else if (parsed.actionType === "LOAN_EMI_PLANNER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-loan-emi-planner");
    runLoanEmiCalculation();
  } else if (parsed.actionType === "ANNUAL_GST_RECON") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-annual-gst-recon");
  } else if (parsed.actionType === "MARGIN_BREAKEVEN") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-margin-breakeven-sim");
    runMarginBreakEvenSim();
  } else if (parsed.actionType === "CASHFLOW_RUNWAY") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-cashflow-runway-90d")) runHubCashflowRunway90d();
  } else if (parsed.actionType === "PETTY_CASH") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-petty-cash-imprest");
  } else if (parsed.actionType === "STATUTORY_CALENDAR") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-statutory-calendar")) renderHubStatutoryPreview();
  } else if (parsed.actionType === "YEAREND_CLOSE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-yearend-books-close");
  } else if (parsed.actionType === "VENDOR_RFQ") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-vendor-rfq-matrix");
  } else if (parsed.actionType === "SALES_RETURNS") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-sales-return-analytics");
  } else if (parsed.actionType === "STAFF_EXPENSE_TADA") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-staff-expense-tada")) renderStaffExpenseDesk();
  } else if (parsed.actionType === "GODOWN_OPTIMIZER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-godown-reorder-opt");
  } else if (parsed.actionType === "CUSTOMER_ABC_RFM") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-customer-abc-rfm");
  } else if (parsed.actionType === "CA_AUDIT_BINDER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-ca-audit-binder");
  } else if (parsed.actionType === "CHEQUE_ADVICE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-cheque-payment-advice");
  } else if (parsed.actionType === "MSME_UDYAM") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-msme-udyam-tracker");
  } else if (parsed.actionType === "BARCODE_LABELS") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-barcode-shelf-labels");
  } else if (parsed.actionType === "RA_RETENTION") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-ra-bill-retention")) renderRaRetentionLedger();
  } else if (parsed.actionType === "SCRAP_RECOVERY") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-scrap-recovery-tracker")) renderScrapRecoveryList();
  } else if (parsed.actionType === "BEAT_SCORECARD") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-beat-coverage-scorecard");
  } else if (parsed.actionType === "SCHEME_ROI") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-scheme-roi-evaluator")) runSchemeRoiEvaluator();
  } else if (parsed.actionType === "AMC_RENEWAL_QUEUE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-amc-renewal-queue");
  } else if (parsed.actionType === "GSTR3B_SETOFF") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-gstr3b-setoff-88a");
  } else if (parsed.actionType === "ADVANCE_TAX") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-advance-tax-est");
  } else if (parsed.actionType === "BGLC_REGISTER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-bglc-expiry-register");
  } else if (parsed.actionType === "RECIPE_FOOD_COST") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-recipe-food-cost");
  } else if (parsed.actionType === "SITE_EQUIP_FUEL") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-site-equip-fuel")) renderEquipFuelLogs();
  } else if (parsed.actionType === "DEAD_STOCK_LIQ") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-dead-stock-liquidator");
  } else if (parsed.actionType === "GRATUITY_BONUS") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-gratuity-bonus-est");
  } else if (parsed.actionType === "LEAD_CAC_ROI") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-lead-cac-roi");
  } else if (parsed.actionType === "VAN_LOAD_PLANNER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-van-load-planner");
  } else if (parsed.actionType === "RCM_SELF_INVOICE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-rcm-self-invoice");
  } else if (parsed.actionType === "MULTIBANK_SWEEP") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-multibank-cash-sweep");
  } else if (parsed.actionType === "VENDOR_CONFIRMATION") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-vendor-balance-confirm");
  } else if (parsed.actionType === "STOCK_SHRINKAGE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-stock-shrinkage-audit");
  } else if (parsed.actionType === "BOQ_MATERIAL_RECON") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-boq-steel-cement-recon");
  } else if (parsed.actionType === "MENU_ENGINEERING") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-menu-engineering-matrix");
  } else if (parsed.actionType === "EMPLOYEE_FNF") {
    switchCustomerTab("apps");
    if (openUtilityCardById("panel-employee-fnf-letter")) runEmployeeFnfCalc();
  } else if (parsed.actionType === "WEIGHTED_PIPELINE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-weighted-pipeline-fc");
  } else if (parsed.actionType === "SECONDARY_SIT") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-secondary-sit-tracker");
  } else if (parsed.actionType === "ITC_HOLD_BLOCKER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-itc-hold-blocker");
  } else if (parsed.actionType === "BRANCH_COST_PNL") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-branch-cost-center-pnl");
  } else if (parsed.actionType === "PARTNER_CAPITAL") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-partner-capital-ledger");
  } else if (parsed.actionType === "MOQ_EOQ_PLANNER") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-moq-eoq-planner");
  } else if (parsed.actionType === "BOQ_SCURVE_BILLING") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-boq-scurve-billing");
  } else if (parsed.actionType === "KITCHEN_PREP_INDENT") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-kitchen-prep-indent");
  } else if (parsed.actionType === "SHIFT_OT_NIGHT") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-shift-ot-night-calc");
  } else if (parsed.actionType === "SUPPORT_SLA_DESK") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-support-sla-aging");
  } else if (parsed.actionType === "RETAILER_CREDIT_SCORE") {
    switchCustomerTab("apps");
    openUtilityCardById("panel-retailer-credit-score");
  }
}

async function refreshVoicePermBadge() {
  const badge = $("voice-perm-badge");
  if (!badge) return;
  const st = await queryMicrophonePermission();
  if (st === "granted") {
    badge.className = "badge badge-active";
    badge.textContent = "🎙️ Mic Allowed";
  } else if (st === "denied") {
    badge.className = "badge badge-suspended";
    badge.textContent = "🚫 Mic Blocked";
  } else {
    badge.className = "badge badge-trial";
    badge.textContent = "🔓 Tap Allow Mic";
  }
}

function openVoiceActionsModal() {
  show("modal-voice-actions");
  refreshVoicePermBadge();
  const chipsEl = $("voice-chips-grid");
  if (chipsEl && !chipsEl.childElementCount) {
    chipsEl.innerHTML = VOICE_QUICK_CHIPS
      .map((c) => `<button type="button" class="btn btn-outline btn-sm" data-voice-chip="${escapeHtml(c.cmd)}" style="font-size:12px;">${escapeHtml(c.labelHi)}</button>`)
      .join("");
    chipsEl.querySelectorAll("[data-voice-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cmd = btn.getAttribute("data-voice-chip") || "";
        if ($("voice-cmd-input")) $("voice-cmd-input").value = cmd;
        executeVoiceCommandText(cmd);
      });
    });
  }
}

$("btn-c-voice-actions")?.addEventListener("click", () => openVoiceActionsModal());
$("btn-close-voice-modal")?.addEventListener("click", () => {
  try { activeVoiceRec?.stop(); } catch {}
  hide("modal-voice-actions");
});
$("modal-voice-actions")?.addEventListener("click", (ev) => {
  if (ev.target === $("modal-voice-actions")) {
    try { activeVoiceRec?.stop(); } catch {}
    hide("modal-voice-actions");
  }
});
$("btn-voice-run")?.addEventListener("click", () => {
  const txt = ($("voice-cmd-input")?.value || "").trim();
  if (txt) executeVoiceCommandText(txt);
});
$("btn-voice-req-perm")?.addEventListener("click", async () => {
  const btn = $("btn-voice-req-perm");
  const statusEl = $("voice-status-box");
  if (btn) btn.disabled = true;
  const res = await requestMicrophonePermission();
  if (statusEl) statusEl.textContent = res.message;
  await refreshVoicePermBadge();
  if (btn) btn.disabled = false;
  if (res.granted) flashAlert("Microphone permission granted! Tap 'बोलना शुरू करें' to speak.", "ok");
});

$("btn-voice-gboard")?.addEventListener("click", () => {
  const inp = $("voice-cmd-input");
  if (inp) {
    inp.focus();
    inp.select?.();
  }
  if ($("voice-status-box")) {
    $("voice-status-box").textContent = "⌨️ कीबोर्ड खुल गया है — अपने Android कीबोर्ड (Gboard) का 🎤 माइक दबाकर बोलें और 'चलाएँ →' दबाएँ।";
  }
});
$("voice-cmd-input")?.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") {
    ev.preventDefault();
    const txt = ($("voice-cmd-input")?.value || "").trim();
    if (txt) executeVoiceCommandText(txt);
  }
});
// CRITICAL ANDROID CHROME FIX: 100% SYNCHRONOUS click handler (NO `await` before `rec.start()`)!
$("btn-voice-mic")?.addEventListener("click", () => {
  const micBtn = $("btn-voice-mic");
  const statusEl = $("voice-status-box");
  if (activeVoiceRec) {
    try { activeVoiceRec.stop(); } catch {}
    activeVoiceRec = null;
    if (micBtn) micBtn.textContent = "🎤 बोलना शुरू करें (Speak)";
    return;
  }
  const lang = $("voice-lang-select")?.value || "hi-IN";
  if (micBtn) micBtn.textContent = "🔴 सुन रहा हूँ... (Tap to Stop)";
  if (statusEl) statusEl.textContent = "🎙️ माइक चालू हो रहा है — अब बोलें (जैसे \"रिटेल खोलो\", \"ओनर रिपोर्ट\", \"जीएसटी पैक\")...";
  activeVoiceRec = startVoiceCapture({
    lang,
    onStatus: (msg) => {
      if (statusEl) statusEl.textContent = msg;
    },
    onInterim: (t) => {
      if ($("voice-cmd-input")) $("voice-cmd-input").value = t;
      if (statusEl) statusEl.textContent = `🗣️ सुना जा रहा है: "${t}"`;
    },
    onResult: (finalText) => {
      if ($("voice-cmd-input")) $("voice-cmd-input").value = finalText;
      if (statusEl) statusEl.textContent = `✔ रिकॉर्ड हुआ: "${finalText}"`;
      executeVoiceCommandText(finalText);
    },
    onError: (msg) => {
      if (statusEl) statusEl.textContent = msg;
    },
    onEnd: () => {
      activeVoiceRec = null;
      if (micBtn) micBtn.textContent = "🎤 बोलना शुरू करें (Speak)";
    }
  });
});

if (URL_PARAMS.get("voice") === "1") {
  setTimeout(() => {
    if (currentUser) openVoiceActionsModal();
  }, 900);
}

// ===== v41.0 PHASE 41: 1-TAP CA FILING SHARE LINK, SCHEDULED 7-DAY BACKUP REMINDERS & CROSS-APP LOW-STOCK ALERTS =====
let lowStockAutoScannedWs = "";
let caHandoffApplied = false;

function applyCaGstHandoffLanding() {
  if (caHandoffApplied || !REQUESTED_CA_GST_MONTH) return;
  caHandoffApplied = true;
  if ($("gst-pack-month")) $("gst-pack-month").value = REQUESTED_CA_GST_MONTH;
  const box = $("gst-pack-preview-box");
  if (box) {
    box.innerHTML = `<div style="padding:8px 10px;border-radius:9px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-weight:700;">🤝 CA Filing Handoff Ready for <strong>${escapeHtml(REQUESTED_CA_GST_MONTH)}</strong> — Tap <strong>Download GST ZIP</strong> above to get GSTR-1 (B2B/B2CS/HSN), GSTR-3B &amp; 2026 IMS Checklist.</div>`;
  }
  setTimeout(() => $("panel-gst-filing-pack")?.scrollIntoView({ behavior: "smooth", block: "center" }), 350);
}

// 1. Scheduled 7-Day Local Backup Reminder
function renderScheduledBackupNudgeCard() {
  const card = $("scheduled-backup-nudge-card");
  if (!card || !customerProfile) return;
  let lastTs = 0;
  let snoozeTs = 0;
  try {
    lastTs = Number(localStorage.getItem(LAST_BACKUP_TS_KEY) || 0);
    snoozeTs = Number(localStorage.getItem(BACKUP_SNOOZE_UNTIL_KEY) || 0);
  } catch {}
  const res = evaluateScheduledBackupReminder({ lastBackupTsMs: lastTs, nowMs: Date.now(), snoozeUntilMs: snoozeTs, intervalDays: 7 });
  if (!res.showReminder) {
    card.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");
  card.style.borderLeftColor = res.tone === "error" ? "#dc2626" : res.tone === "warn" ? "#F97316" : "#2563EB";
  if ($("backup-nudge-title")) $("backup-nudge-title").textContent = res.headline;
  if ($("backup-nudge-msg")) $("backup-nudge-msg").textContent = res.message;
}

$("btn-backup-nudge-now")?.addEventListener("click", async () => {
  const fullBtn = $("btn-full-workspace-backup");
  if (fullBtn) {
    fullBtn.click();
    setTimeout(() => {
      try { localStorage.setItem(LAST_BACKUP_TS_KEY, String(Date.now())); } catch {}
      renderScheduledBackupNudgeCard();
      renderPilotReadinessCard();
    }, 1200);
  } else {
    switchCustomerTab("profile");
  }
});

$("btn-backup-nudge-snooze")?.addEventListener("click", () => {
  try { localStorage.setItem(BACKUP_SNOOZE_UNTIL_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch {}
  $("scheduled-backup-nudge-card")?.classList.add("hidden");
  flashAlert("Backup reminder snoozed for 24 hours.", "info");
});

// 2. 1-Tap CA Filing Share Link (Read-Only `ca_auditor` Monthly GST Pack Handoff)
$("btn-ca-share-gst-link")?.addEventListener("click", async () => {
  if (!currentUser || !activeWorkspaceUid) return;
  if (activeStaffLink) {
    flashAlert("Only the Business Owner can generate a new Read-Only CA Share Link.", "warn");
    return;
  }
  const st = String(customerProfile?.status || "").toUpperCase();
  if (st !== "ACTIVE" && st !== "TRIAL") {
    flashAlert("Activate a Free Trial or Commercial Plan first to generate a Read-Only CA Filing Share Link.", "warn");
    return;
  }
  const btn = $("btn-ca-share-gst-link");
  const shareBox = $("ca-gst-share-box");
  const monthStr = ($("gst-pack-month")?.value || getDefaultIstMonthStr()).trim();
  const origTxt = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "Generating CA Link..."; }

  try {
    // Reuse an existing OPEN ca_auditor invite if present to avoid cluttering Firestore
    let inviteCode = "";
    try {
      const invSnap = await getDocs(query(collection(db, "flowverse_staff_invites"), where("workspaceUid", "==", currentUser.uid)));
      const openCa = invSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .find((x) => x.status === "OPEN" && x.role === "ca_auditor");
      if (openCa) inviteCode = openCa.code || openCa.id;
    } catch {}

    const allowedApps = Array.isArray(customerProfile?.enabledApps) && customerProfile.enabledApps.length
      ? customerProfile.enabledApps.slice(0, 7)
      : ["stock"];

    if (!inviteCode) {
      inviteCode = generateStaffInviteCode();
      await setDoc(doc(db, "flowverse_staff_invites", inviteCode), {
        code: inviteCode,
        workspaceUid: currentUser.uid,
        createdByUid: currentUser.uid,
        companyName: customerProfile?.companyName || "FlowVerse Business",
        staffName: `CA GST Filing (${monthStr})`,
        staffEmail: "",
        role: "ca_auditor",
        allowedApps,
        purpose: "CA_GST_FILING_HANDOFF",
        gstMonth: monthStr,
        status: "OPEN",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    const shareUrl = buildCaFilingShareUrl({ origin: window.location.origin, inviteCode, monthStr });
    const waText = buildCaFilingShareWhatsAppText({
      companyName: customerProfile?.companyName || "FlowVerse Business",
      gstin: customerProfile?.gstin || "",
      monthStr,
      atoCategory: getActiveAtoCategoryKey(),
      shareUrl,
      inviteCode
    });
    const waUrl = buildWhatsAppUrl("", waText);

    if (shareBox) {
      shareBox.classList.remove("hidden");
      shareBox.innerHTML = `
        <div style="font-weight:800;color:#4c1d95;margin-bottom:5px;">🤝 Read-Only CA GST Filing Link Ready (${escapeHtml(monthStr)})</div>
        <div style="word-break:break-all;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;font-family:monospace;font-size:11.5px;margin-bottom:8px;">${escapeHtml(shareUrl)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button id="btn-copy-ca-gst-link" type="button" class="btn btn-primary btn-sm">📋 Copy CA Link</button>
          <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#2563EB;color:#1D4ED8;">💬 Share to CA on WhatsApp</a>
          <span class="small-muted" style="font-size:11px;">Strict Read-Only · Invite Code: <code>${escapeHtml(inviteCode)}</code></span>
        </div>
      `;
      $("btn-copy-ca-gst-link")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(shareUrl);
          flashAlert("Copied Read-Only CA GST Filing Share Link!", "ok");
        } catch {
          flashAlert("Copy the link from the box above to share with your CA.", "info");
        }
      });
    }

    await writeWorkspaceAuditLog("CA_GST_HANDOFF_LINK_CREATED", inviteCode, `Generated Read-Only CA GST Filing Share Link for ${monthStr}`);
    flashAlert(`Read-Only CA GST Filing Share Link ready for ${monthStr}!`, "ok");
  } catch (err) {
    flashAlert("Could not generate CA Share Link: " + (err?.message || err?.code || "Error"), "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = origTxt; }
  }
});

// 3. Smart Cross-App Low-Stock & Reorder Alerts (StockFlow -> Distribution / Retail / Build / Restaurant)
async function scanAndRenderCrossAppLowStock(manualTrigger = false) {
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return;
  const listEl = $("low-stock-alerts-list");
  const badgeEl = $("low-stock-status-badge");
  const impactEl = $("low-stock-impacted-apps");
  const waBtn = $("btn-wa-low-stock-reorder");
  const scanBtn = $("btn-scan-low-stock");
  if (!listEl) return;

  if (scanBtn) scanBtn.disabled = true;
  if (manualTrigger) listEl.innerHTML = '<div class="small-muted">Scanning StockFlow-ERP &amp; Shared Masters reorder levels...</div>';

  try {
    const enabledApps = Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : [];
    const masters = loadCachedHubMasters(activeWorkspaceUid);
    const stockItems = [];

    if (enabledApps.includes("stock") || enabledApps.includes("distribution") || enabledApps.includes("retail") || enabledApps.includes("build")) {
      const [itemsSnap, balSnap] = await Promise.all([
        getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "items")).catch(() => null),
        getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "stockBalances")).catch(() => null)
      ]);
      const balTotals = {};
      if (balSnap) {
        balSnap.docs.forEach((d) => {
          const x = d.data() || {};
          const itemId = x.itemId || (d.id.includes("|") ? d.id.split("|")[1] : d.id);
          const q = Number(x.avail ?? x.qty ?? x.qtyOnHand ?? x.balance ?? 0);
          if (itemId && Number.isFinite(q)) balTotals[itemId] = (balTotals[itemId] || 0) + q;
        });
      }
      if (itemsSnap) {
        itemsSnap.docs.forEach((d) => {
          const it = d.data() || {};
          const hasBal = Object.prototype.hasOwnProperty.call(balTotals, d.id);
          stockItems.push({
            id: d.id,
            code: it.code || it.sku || d.id.slice(0, 8),
            name: it.name || it.itemName || d.id,
            unit: it.unit || "NOS",
            minStock: Number(it.minStock ?? it.minStockQty ?? it.reorderLevel ?? 0),
            avail: hasBal ? balTotals[d.id] : Number(it.qtyOnHand ?? it.stockQty ?? it.currentStock ?? it.openingStock ?? 0)
          });
        });
      }
    }

    const res = evaluateCrossAppLowStock({
      stockItems,
      hubItems: masters?.items || [],
      enabledApps,
      syncSettings: customerProfile.syncSettings || {}
    });

    // Persist summary locally for all 8 apps + broadcast over real-time bus
    try {
      localStorage.setItem(
        CROSS_APP_LOW_STOCK_CACHE_PREFIX + activeWorkspaceUid,
        JSON.stringify({
          scannedAtMs: Date.now(),
          alertCount: res.alertCount,
          outOfStockCount: res.outOfStockCount,
          criticalCount: res.criticalCount,
          impactedApps: res.impactedApps,
          topAlerts: res.alerts.slice(0, 10)
        })
      );
    } catch {}

    if (res.alertCount > 0 && consoleRealtimeCtrl) {
      consoleRealtimeCtrl.emitSyncEvent("LOW_STOCK_ALERT", {
        summary: `${res.alertCount} low-stock SKU(s) (${res.outOfStockCount} out of stock) impacting ${res.impactedApps.join(", ") || "StockFlow"}`
      }).catch(() => {});
    }

    if (badgeEl) {
      if (res.outOfStockCount > 0) {
        badgeEl.className = "badge badge-suspended";
        badgeEl.textContent = `${res.outOfStockCount} Out of Stock · ${res.alertCount} Alerts`;
      } else if (res.alertCount > 0) {
        badgeEl.className = "badge badge-trial";
        badgeEl.textContent = `${res.alertCount} Reorder Due`;
      } else {
        badgeEl.className = "badge badge-active";
        badgeEl.textContent = res.totalTrackedWithMin > 0 ? `All ${res.totalTrackedWithMin} SKUs Healthy` : "Stock Ready";
      }
    }

    if (impactEl) {
      impactEl.innerHTML = res.impactedApps.length
        ? `<span class="small-muted" style="font-size:11.5px;font-weight:700;">Synced Alerts To:</span> ` +
          res.impactedApps.map((id) => {
            const appMeta = FLOWVERSE_APPS.find((a) => a.id === id);
            return `<span class="chip" style="display:inline-flex;align-items:center;gap:4px;">${getAppBrandIconHtml(id, 14)} ${escapeHtml(appMeta?.shortName || id)}</span>`;
          }).join("")
        : "";
    }

    if (waBtn) {
      if (res.alertCount > 0) {
        waBtn.href = buildWhatsAppUrl("", buildLowStockReorderWhatsAppText({ companyName: customerProfile.companyName || "FlowVerse Business", alerts: res.alerts }));
        waBtn.classList.remove("hidden");
      } else {
        waBtn.classList.add("hidden");
      }
    }

    if (res.alertCount === 0) {
      listEl.innerHTML = `<div class="small-muted" style="font-size:12px;">${
        res.totalTrackedWithMin > 0
          ? `✔ All ${res.totalTrackedWithMin} item(s) with minimum stock rules are comfortably above reorder levels.`
          : `No minimum stock thresholds configured yet. Set <strong>Min Stock</strong> on any item in <strong>StockFlow-ERP</strong> to receive live cross-app reorder alerts.`
      }</div>`;
    } else {
      listEl.innerHTML = res.alerts.slice(0, 8).map((a) => {
        const isOut = a.severity === "OUT_OF_STOCK";
        const sevLabel = isOut ? "OUT OF STOCK" : a.severity === "CRITICAL_LOW" ? "CRITICAL LOW" : "REORDER DUE";
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#ffffff;border:1px solid ${isOut ? "#fecaca" : "#fed7aa"};font-size:12px;">
          <div>
            <strong>${escapeHtml(a.name)}</strong> <code style="font-size:11px;">${escapeHtml(a.code)}</code>
            <span class="badge ${isOut ? "badge-suspended" : "badge-trial"}" style="margin-left:5px;font-size:10px;">${sevLabel}</span>
            <div class="small-muted" style="font-size:11.5px;margin-top:2px;">Avail: <strong>${a.avail} ${escapeHtml(a.unit)}</strong> / Min: ${a.minStock} · Suggested Order: <strong style="color:#1D4ED8;">${a.suggestedReorderQty} ${escapeHtml(a.unit)}</strong> (${escapeHtml(a.source)})</div>
          </div>
          <a href="/stock/" class="btn btn-outline btn-sm" style="text-decoration:none;">Restock in StockFlow →</a>
        </div>`;
      }).join("");
    }
  } catch (err) {
    listEl.innerHTML = `<div class="small-muted">Could not scan low-stock alerts: ${escapeHtml(err?.message || err?.code || "Offline")}</div>`;
  } finally {
    if (scanBtn) scanBtn.disabled = false;
  }
}

function maybeAutoScanCrossAppLowStock() {
  if (!activeWorkspaceUid || lowStockAutoScannedWs === activeWorkspaceUid) return;
  lowStockAutoScannedWs = activeWorkspaceUid;
  scanAndRenderCrossAppLowStock(false);
}

$("btn-scan-low-stock")?.addEventListener("click", () => scanAndRenderCrossAppLowStock(true));

// ===== v42.0: HOME SCREEN INSTALL HUB (SUITE GROUP OR INDIVIDUAL APPS) + PHASE 42 CONTROLLERS =====
let suiteInstallPrompt = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    suiteInstallPrompt = ev;
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => { try { reg.update(); } catch {} })
      .catch(() => {});
  }
}

async function triggerSuiteHomeScreenInstall() {
  if (suiteInstallPrompt) {
    try {
      suiteInstallPrompt.prompt();
      const choice = await suiteInstallPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        flashAlert("FlowVerse-ERP Suite saved to your Home Screen!", "ok");
      }
    } catch {}
    suiteInstallPrompt = null;
    return;
  }
  flashAlert('To save FlowVerse-ERP Suite to your Home Screen: tap Chrome ⋮ (top-right) → "Add to Home screen" / "Install app" → Install.', "info");
}

$("btn-install-suite-group")?.addEventListener("click", () => triggerSuiteHomeScreenInstall());
$("btn-c-install-suite-top")?.addEventListener("click", () => {
  openUtilityCardById("panel-pwa-install-hub");
  triggerSuiteHomeScreenInstall();
});

function renderPwaInstallHub() {
  const grid = $("pwa-individual-apps-grid");
  if (!grid) return;
  const enabled = new Set(Array.isArray(customerProfile?.enabledApps) ? customerProfile.enabledApps : []);
  const list = enabled.size ? FLOWVERSE_APPS.filter((a) => enabled.has(a.id)) : FLOWVERSE_APPS;
  grid.innerHTML = list
    .map(
      (a) =>
        `<a href="${escapeHtml((a.standaloneUrl || a.path) + "/?install=1")}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;">${getAppBrandIconHtml(a.id, 18)} <span>Save ${escapeHtml(a.shortName)} ↗</span></a>`
    )
    .join("");
}

// ---- Phase 42A: 1-Tap E-Way Bill & CGST Rule 55 Delivery Challan Hub ----
const R55_STORAGE_PREFIX = "fv_rule55_challans_v42_";

function loadSavedRule55Challans() {
  try {
    const raw = localStorage.getItem(R55_STORAGE_PREFIX + (activeWorkspaceUid || "anon"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRule55ChallanRecord(rec) {
  try {
    const list = loadSavedRule55Challans();
    list.unshift(rec);
    localStorage.setItem(R55_STORAGE_PREFIX + (activeWorkspaceUid || "anon"), JSON.stringify(list.slice(0, 25)));
  } catch {}
}

function collectRule55FormChallan() {
  const mType = $("r55-type")?.value || "MULTI_BATCH_SUPPLY";
  const cityPin = ($("r55-to-city")?.value || "").trim();
  const pinMatch = cityPin.match(/\b(\d{6})\b/);
  const val = Math.max(0, Number($("r55-value")?.value || 0));
  const todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const seq = loadSavedRule55Challans().length + 1;
  return {
    id: `r55_${Date.now().toString(36)}`,
    challanNo: `DC-${todayIso.replace(/-/g, "").slice(2)}-${String(seq).padStart(3, "0")}`,
    challanDate: todayIso,
    movementType: mType,
    fromName: customerProfile?.companyName || "My Business",
    fromGstin: customerProfile?.gstin || "",
    fromCity: customerProfile?.city || "Bengaluru",
    fromStateCode: Number(customerProfile?.gstStateCode || 29),
    toName: ($("r55-to-name")?.value || "Project Site / Branch").trim(),
    toCity: cityPin.replace(/\b\d{6}\b/, "").trim() || "Destination",
    toPin: pinMatch ? pinMatch[1] : "560001",
    itemDesc: ($("r55-item")?.value || "Material / Equipment Batch").trim(),
    taxableInr: val,
    totalInr: val,
    vehicleNo: ($("r55-vehicle")?.value || "").trim().toUpperCase(),
    returnable: Boolean($("r55-returnable")?.checked),
    status: Boolean($("r55-returnable")?.checked) ? "OUT_AT_SITE" : "DISPATCHED"
  };
}

function updateRule55Badge() {
  const val = Number($("r55-value")?.value || 0);
  const mType = $("r55-type")?.value || "MULTI_BATCH_SUPPLY";
  const ev = evaluateEwayRequirement({ taxableInr: val, totalInr: val, movementType: mType });
  const badge = $("r55-eway-badge");
  if (badge) {
    badge.textContent = ev.badgeLabel;
    badge.className = ev.ewayMandatory ? "badge badge-suspended" : "badge badge-active";
  }
}

$("r55-value")?.addEventListener("input", updateRule55Badge);
$("r55-type")?.addEventListener("change", () => {
  const meta = RULE55_MOVEMENT_TYPES[$("r55-type")?.value || ""];
  if (meta && $("r55-returnable")) $("r55-returnable").checked = Boolean(meta.returnableDefault);
  updateRule55Badge();
});

function renderRule55SavedList() {
  const box = $("r55-saved-list");
  if (!box) return;
  const list = loadSavedRule55Challans();
  if (!list.length) {
    box.innerHTML = '<div class="small-muted" style="font-size:11.5px;">No Rule 55 challans logged yet on this device. Fill details above and tap Print or NIC E-Way JSON.</div>';
    return;
  }
  box.innerHTML = list.slice(0, 5).map((c) => {
    const isOut = c.status === "OUT_AT_SITE";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>${escapeHtml(c.challanNo)}</strong> · ${escapeHtml(c.toName)} (${formatInr(c.taxableInr)}) <span class="badge ${isOut ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(c.status)}</span></div>
      ${isOut ? `<button type="button" class="btn btn-outline btn-sm" data-r55-close="${escapeHtml(c.id)}">✔ Mark Returned</button>` : ""}
    </div>`;
  }).join("");
  box.querySelectorAll("[data-r55-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.getAttribute("data-r55-close");
      const updated = loadSavedRule55Challans().map((x) => (x.id === cid ? { ...x, status: "RETURNED" } : x));
      try { localStorage.setItem(R55_STORAGE_PREFIX + (activeWorkspaceUid || "anon"), JSON.stringify(updated)); } catch {}
      renderRule55SavedList();
      flashAlert("Marked returnable challan as Returned!", "ok");
    });
  });
}

function printHtmlViaHiddenIframe(htmlStr) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const w = iframe.contentWindow;
  if (!w) { iframe.remove(); return; }
  w.document.open();
  w.document.write(htmlStr);
  w.document.close();
  setTimeout(() => {
    try { w.focus(); w.print(); } catch {}
    setTimeout(() => iframe.remove(), 5000);
  }, 350);
}

$("btn-r55-print")?.addEventListener("click", async () => {
  const ch = collectRule55FormChallan();
  saveRule55ChallanRecord(ch);
  renderRule55SavedList();
  printHtmlViaHiddenIframe(buildRule55ChallanHtml(ch));
  await writeWorkspaceAuditLog("RULE55_CHALLAN_ISSUED", ch.challanNo, `Issued ${ch.movementType} Rule 55 Challan (${formatInr(ch.taxableInr)})`);
  flashAlert(`Generated CGST Rule 55 Challan ${ch.challanNo} — tap Print / Save PDF.`, "ok");
});

$("btn-r55-eway-json")?.addEventListener("click", async () => {
  const ch = collectRule55FormChallan();
  saveRule55ChallanRecord(ch);
  renderRule55SavedList();
  const payload = buildEwayBillJsonPayload(ch);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-EWay-${ch.challanNo}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  await writeWorkspaceAuditLog("EWAY_JSON_EXPORTED", ch.challanNo, `Exported NIC E-Way JSON for ${ch.challanNo}`);
  flashAlert(`Downloaded NIC E-Way Bill JSON (${ch.challanNo}) — ready for ewaybillgst.gov.in!`, "ok");
});

$("btn-r55-wa")?.addEventListener("click", () => {
  const ch = collectRule55FormChallan();
  window.open(buildWhatsAppUrl("", buildRule55WhatsAppText(ch)), "_blank", "noopener,noreferrer");
});

// ---- Phase 42B: Supplier Payment Aging & MSME Section 43B(h) Payables Radar ----
let cachedSupplierAging = null;

async function scanAndRenderSupplierAging(manual = false) {
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return;
  const kpiEl = $("supplier-aging-kpis");
  const listEl = $("supplier-aging-list");
  const badgeEl = $("supplier-aging-badge");
  if (!kpiEl || !listEl) return;
  if (manual) listEl.innerHTML = '<div class="small-muted">Scanning StockFlow &amp; DistributionFlow purchase bills...</div>';

  const bills = [];
  const apps = new Set(Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : []);
  const tasks = [];
  if (apps.has("stock")) {
    tasks.push(
      getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "transactions"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            const typ = String(x.txnType || x.type || "").toUpperCase();
            if (!typ.includes("PURCHASE")) return;
            bills.push({
              id: d.id,
              billNo: x.docNo || x.billNo || d.id,
              supplierName: x.partyName || x.supplierName || "Supplier",
              supplierPhone: x.partyPhone || "",
              billDate: String(x.dateStr || x.date || "").slice(0, 10),
              grandTotalInr: Number(x.grandTotal ?? x.total ?? x.amount ?? 0),
              paidAmountInr: Number(x.paidAmountInr ?? x.paid ?? 0),
              status: x.paymentStatus || x.status || "UNPAID",
              sourceApp: "StockFlow-ERP"
            });
          });
        })
        .catch(() => {})
    );
  }
  if (apps.has("distribution") || apps.has("retail")) {
    tasks.push(
      getDocs(collection(db, "tenants", activeWorkspaceUid, "purchases"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            bills.push({
              id: d.id,
              billNo: x.billNumber || x.invoiceNo || d.id,
              supplierName: x.supplierName || x.vendorName || "Supplier",
              supplierPhone: x.supplierPhone || "",
              billDate: String(x.date || x.billDate || "").slice(0, 10),
              grandTotalInr: Number(x.grandTotal ?? x.totalAmount ?? 0),
              paidAmountInr: Number(x.paidAmount ?? 0),
              status: x.paymentStatus || x.status || "UNPAID",
              sourceApp: "DistributionFlow-ERP"
            });
          });
        })
        .catch(() => {})
    );
  }
  await Promise.all(tasks);

  const aging = evaluateSupplierPaymentAging(bills);
  cachedSupplierAging = aging;

  if (badgeEl) {
    if (aging.msmeCriticalCount > 0) {
      badgeEl.className = "badge badge-suspended";
      badgeEl.textContent = `${aging.msmeCriticalCount} MSME 43B(h) Critical (45d+)`;
    } else if (aging.openBillsCount > 0) {
      badgeEl.className = "badge badge-trial";
      badgeEl.textContent = `${aging.openBillsCount} Open · ${formatInr(aging.totalPayableInr)}`;
    } else {
      badgeEl.className = "badge badge-active";
      badgeEl.textContent = "Zero Overdue Payables";
    }
  }

  kpiEl.innerHTML = `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">0–15d Current</div><strong>${formatInr(aging.buckets.current0To15Inr)}</strong></div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">16–30d Due Soon</div><strong style="color:#1D4ED8;">${formatInr(aging.buckets.due16To30Inr)}</strong></div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">31–45d Pay Now</div><strong style="color:#F97316;">${formatInr(aging.buckets.overdue31To45Inr)}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">45d+ MSME 43B(h)</div><strong style="color:#dc2626;">${formatInr(aging.buckets.msme45PlusInr)}</strong></div>
  `;

  if (!aging.items.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">✔ No unpaid supplier bills found across StockFlow &amp; DistributionFlow.</div>';
  } else {
    listEl.innerHTML = aging.items.slice(0, 6).map((b) => {
      const waUrl = buildWhatsAppUrl(b.supplierPhone, buildSupplierPaymentWhatsAppText({ companyName: customerProfile.companyName || "Business", bill: b }));
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${b.tone === "error" ? "#fecaca" : "#e2e8f0"};font-size:12px;">
        <div><strong>${escapeHtml(b.supplierName)}</strong> · <code>${escapeHtml(b.billNo)}</code> <span class="badge ${b.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(b.label)}</span><div class="small-muted" style="font-size:11px;">Due: <strong>${formatInr(b.balanceDueInr)}</strong> · Bill: ${escapeHtml(b.billDate)} · 45d Limit: ${escapeHtml(b.msme45DueDate)}</div></div>
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA Supplier</a>
      </div>`;
    }).join("");
  }
}

$("btn-scan-supplier-aging")?.addEventListener("click", () => scanAndRenderSupplierAging(true));

// ---- Phase 42C: Smart WhatsApp Daily 9 PM Owner Digest ----
let lastOwnerDigestText = "";

async function refreshDailyOwnerDigest() {
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return;
  const kpiEl = $("owner-digest-kpi-grid");
  const preEl = $("owner-digest-preview");
  const waEl = $("btn-wa-owner-digest");
  const badgeEl = $("digest-9pm-badge");
  if (!kpiEl || !preEl) return;

  const todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const istHour = new Date(Date.now() + 330 * 60 * 1000).getUTCHours();
  if (badgeEl) {
    badgeEl.textContent = istHour >= 20 ? "🕘 9 PM Digest Ready Now" : "9 PM IST Daily Digest";
    badgeEl.className = istHour >= 20 ? "badge badge-trial" : "badge badge-active";
  }

  let salesTotal = 0;
  let cashInr = 0;
  let upiInr = 0;
  let creditInr = 0;
  let overdueRec = 0;
  let overdueCnt = 0;
  try {
    const mod = await loadGstPackMod();
    const collected = await mod.collectWorkspaceGstRecordsForMonth({
      db,
      workspaceUid: activeWorkspaceUid,
      monthStr: todayIso.slice(0, 7),
      enabledApps: customerProfile.enabledApps || []
    });
    for (const r of collected.appSalesRecords || []) {
      if (String(r.dateIso || "").startsWith(todayIso)) {
        const amt = Number(r.grandTotalInr || 0);
        salesTotal += amt;
        const pm = String(r.paymentMode || "").toUpperCase();
        if (pm.includes("CASH")) cashInr += amt;
        else if (pm.includes("UPI") || pm.includes("ONLINE")) upiInr += amt;
        else creditInr += amt;
      }
    }
    for (const inv of collected.subscriptionInvoices || []) {
      const m = classifyGstBillingFollowUp(inv, todayIso);
      if (m.needsFollowUp) { overdueRec += m.balanceDueInr; overdueCnt += 1; }
    }
  } catch {}

  let lowStockCount = 0;
  let outOfStockCount = 0;
  try {
    const rawLs = localStorage.getItem(CROSS_APP_LOW_STOCK_CACHE_PREFIX + activeWorkspaceUid);
    if (rawLs) {
      const parsed = JSON.parse(rawLs);
      lowStockCount = Number(parsed.alertCount || 0);
      outOfStockCount = Number(parsed.outOfStockCount || 0);
    }
  } catch {}

  const masters = loadCachedHubMasters(activeWorkspaceUid);
  const activeAppNames = (customerProfile.enabledApps || [])
    .map((id) => FLOWVERSE_APPS.find((a) => a.id === id)?.shortName || id);

  const langSel = $("digest-lang-select")?.value || "en";
  lastOwnerDigestText = buildDailyOwnerDigestWhatsApp({
    companyName: customerProfile.companyName || "My Business",
    dateIso: todayIso,
    lang: langSel,
    salesTotalInr: salesTotal,
    cashInr,
    upiInr,
    creditInr,
    overdueReceivablesInr: overdueRec,
    overdueInvoicesCount: overdueCnt,
    lowStockCount,
    outOfStockCount,
    supplierPayableInr: cachedSupplierAging?.totalPayableInr || 0,
    supplierDue45dCount: cachedSupplierAging?.msmeCriticalCount || 0,
    activeBranchesCount: Math.max(1, (masters?.branches || []).length),
    activeApps: activeAppNames
  });

  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Today's Sales</div><strong style="color:#1D4ED8;">${formatInr(salesTotal)}</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Low-Stock Alerts</div><strong style="color:${lowStockCount ? "#dc2626" : "#15803d"};">${lowStockCount} SKUs</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Supplier Payables</div><strong style="color:#F97316;">${formatInr(cachedSupplierAging?.totalPayableInr || 0)}</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Active Suite</div><strong>${activeAppNames.length} App(s)</strong></div>
  `;
  preEl.textContent = lastOwnerDigestText;
  if (waEl) waEl.href = buildWhatsAppUrl(customerProfile.phone || "", lastOwnerDigestText);
}

let phase42AutoLoadedWs = "";
function maybeAutoLoadPhase42() {
  if (!activeWorkspaceUid || phase42AutoLoadedWs === activeWorkspaceUid) return;
  phase42AutoLoadedWs = activeWorkspaceUid;
  updateRule55Badge();
  scanAndRenderSupplierAging(false).then(() => refreshDailyOwnerDigest()).catch(() => {});
  scanAndRenderCreditHolds(false);
  syncPendingOfflineCashbook();
  refreshExportInvoicePreview();
  loadAndRenderStaffAttendanceSlips(false);
  renderLoyaltyWalletList();
  syncBroadcastTemplateBody();
  renderRecurringAmcList();
  scanAndRenderFefoBatches(false);
  refreshUnifiedPnlSnapshot();
  refreshEInvoiceIrnPreview();
  renderWarehouseTransferList();
  renderNpsDashboard();
  renderSalesCommissionRoster();
  renderHsnSacFinder();
  renderPdcTrackerList();
  renderMultiGstinBranchChips();
  renderFixedAssetRegister();
  renderTdsTracker();
  renderQuotesHub();
  renderPodLrList();
  renderWarrantySerialList();
  renderPtpCalendar();
  runLoanEmiCalculation();
  runMarginBreakEvenSim();
  refreshAppScopedToolGating();
  renderStaffExpenseDesk();
  renderRaRetentionLedger();
  renderScrapRecoveryList();
  runSchemeRoiEvaluator();
  renderEquipFuelLogs();
  runEmployeeFnfCalc();
  const deepTool = URL_PARAMS.get("openTool");
  if (deepTool) {
    switchCustomerTab("apps");
    openUtilityCardById(deepTool);
  }
}

$("btn-refresh-owner-digest")?.addEventListener("click", () => refreshDailyOwnerDigest());
$("digest-lang-select")?.addEventListener("change", () => refreshDailyOwnerDigest());
$("btn-copy-owner-digest")?.addEventListener("click", async () => {
  if (!lastOwnerDigestText) await refreshDailyOwnerDigest();
  try {
    await navigator.clipboard.writeText(lastOwnerDigestText);
    flashAlert("Copied Daily 9 PM Owner Digest!", "ok");
  } catch {
    flashAlert("Copy the digest text from the box above.", "info");
  }
});

// ===== v43.0 PHASE 43: TALLYPRIME & BUSY XML PACK, CREDIT-LIMIT HOLDS & OFFLINE CASHBOOK DAY-END SYNC =====
if ($("xml-pack-month") && !$("xml-pack-month").value) {
  $("xml-pack-month").value = getDefaultIstMonthStr();
}

async function exportTallyOrBusyXml(target = "tally") {
  if (!currentUser || !activeWorkspaceUid) {
    flashAlert("Sign in first to export Accounting XML.", "warn");
    return;
  }
  const monthStr = ($("xml-pack-month")?.value || getDefaultIstMonthStr()).trim();
  const statusEl = $("tally-busy-xml-status");
  if (statusEl) statusEl.textContent = `Collecting ${monthStr} vouchers across active apps for ${target === "busy" ? "Busy Accounting" : "TallyPrime"}...`;
  try {
    const [gstMod, xmlMod] = await Promise.all([loadGstPackMod(), loadTallyBusyMod()]);
    const collected = await gstMod.collectWorkspaceGstRecordsForMonth({
      db,
      workspaceUid: activeWorkspaceUid,
      monthStr,
      enabledApps: customerProfile?.enabledApps || []
    });
    const sellerState = String(customerProfile?.gstStateCode || (customerProfile?.gstin || "").slice(0, 2) || "29");
    const res = target === "busy"
      ? xmlMod.buildBusyAccountingXml({ companyName: customerProfile?.companyName || "FlowVerse Business", monthStr, sellerState, records: collected.appSalesRecords })
      : xmlMod.buildTallyPrimeXml({ companyName: customerProfile?.companyName || "FlowVerse Business", monthStr, sellerState, records: collected.appSalesRecords });

    const blob = new Blob([res.xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    if (statusEl) {
      statusEl.innerHTML = `✔ Exported <strong>${escapeHtml(res.fileName)}</strong> — <strong>${res.voucherCount}</strong> voucher(s) · Value: <strong>${formatInr(res.totalValueInr)}</strong> · GST: <strong>${formatInr(res.totalTaxInr)}</strong>.`;
    }
    await writeWorkspaceAuditLog(target === "busy" ? "BUSY_XML_EXPORTED" : "TALLY_XML_EXPORTED", monthStr, `Exported ${res.fileName} (${res.voucherCount} vouchers)`);
    flashAlert(`Downloaded ${res.fileName} (${res.voucherCount} voucher(s))!`, "ok");
  } catch (err) {
    if (statusEl) statusEl.textContent = "XML export error: " + (err?.message || err?.code || "Error");
    flashAlert("Accounting XML export failed: " + (err?.message || err?.code || "Error"), "error");
  }
}

$("btn-download-tally-xml")?.addEventListener("click", () => exportTallyOrBusyXml("tally"));
$("btn-download-busy-xml")?.addEventListener("click", () => exportTallyOrBusyXml("busy"));

async function scanAndRenderCreditHolds(manual = false) {
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return;
  const listEl = $("credit-hold-list");
  const badgeEl = $("credit-hold-badge");
  if (!listEl) return;
  if (manual) listEl.innerHTML = '<div class="small-muted">Scanning party receivables vs credit limits...</div>';

  const masters = loadCachedHubMasters(activeWorkspaceUid);
  const defaultLimit = Math.max(0, Number($("credit-default-limit")?.value || 50000));
  const unpaidInvs = [];
  const apps = new Set(Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : []);

  if (apps.has("distribution") || apps.has("retail")) {
    await getDocs(collection(db, "tenants", activeWorkspaceUid, "invoices"))
      .then((snap) => {
        snap.docs.forEach((d) => {
          const x = d.data() || {};
          unpaidInvs.push({
            id: d.id,
            partyName: x.retailerName || x.customerName || "",
            partyPhone: x.retailerPhone || x.customerPhone || "",
            grandTotalInr: Number(x.grandTotal ?? x.totalAmount ?? 0),
            paidAmountInr: Number(x.paidAmount ?? 0),
            status: x.paymentStatus || x.status || "UNPAID"
          });
        });
      })
      .catch(() => {});
  }
  if (apps.has("stock")) {
    await getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "transactions"))
      .then((snap) => {
        snap.docs.forEach((d) => {
          const x = d.data() || {};
          if (!String(x.txnType || x.type || "").toUpperCase().includes("SALE")) return;
          unpaidInvs.push({
            id: d.id,
            partyName: x.partyName || "",
            partyPhone: x.partyPhone || "",
            grandTotalInr: Number(x.grandTotal ?? x.total ?? x.amount ?? 0),
            paidAmountInr: Number(x.paidAmountInr ?? x.paid ?? 0),
            status: x.paymentStatus || x.status || "UNPAID"
          });
        });
      })
      .catch(() => {});
  }

  const res = evaluateCreditLimitHolds({
    parties: masters?.parties || [],
    invoices: unpaidInvs,
    defaultLimitInr: defaultLimit
  });

  if (badgeEl) {
    if (res.holdCount > 0) {
      badgeEl.className = "badge badge-suspended";
      badgeEl.textContent = `${res.holdCount} Credit Hold · ${res.nearLimitCount} Near Limit`;
    } else if (res.nearLimitCount > 0) {
      badgeEl.className = "badge badge-trial";
      badgeEl.textContent = `${res.nearLimitCount} Near Limit (80%+)`;
    } else {
      badgeEl.className = "badge badge-active";
      badgeEl.textContent = "All Parties Within Limit";
    }
  }

  if (res.holdCount > 0 && consoleRealtimeCtrl) {
    consoleRealtimeCtrl.emitSyncEvent("CREDIT_LIMIT_HOLD", {
      summary: `${res.holdCount} party account(s) exceeded credit limit (${formatInr(res.totalExposureInr)} exposure)`
    }).catch(() => {});
  }

  if (!res.alerts.length) {
    listEl.innerHTML = `<div class="small-muted" style="font-size:12px;">✔ Zero parties above 80% of credit limit (Default ₹${defaultLimit.toLocaleString("en-IN")}).</div>`;
  } else {
    listEl.innerHTML = res.alerts.slice(0, 6).map((p) => {
      const waUrl = buildWhatsAppUrl(p.phone, buildCreditHoldWhatsAppText({ companyName: customerProfile.companyName || "Business", party: p }));
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${p.status === "HOLD" ? "#fecaca" : "#fed7aa"};font-size:12px;">
        <div><strong>${escapeHtml(p.name)}</strong> <span class="badge ${p.status === "HOLD" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(p.label)}</span><div class="small-muted" style="font-size:11px;">Outstanding: <strong>${formatInr(p.outstandingInr)}</strong> / Limit: ${formatInr(p.creditLimitInr)}${p.overLimitInr > 0 ? ` · Over by <strong style="color:#dc2626;">${formatInr(p.overLimitInr)}</strong>` : ""}</div></div>
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#dc2626;color:#b91c1c;">💬 WA Hold Notice</a>
      </div>`;
    }).join("");
  }
}

$("btn-scan-credit-holds")?.addEventListener("click", () => scanAndRenderCreditHolds(true));

function getCashbookStorageKey() {
  return OFFLINE_CASHBOOK_KEY_PREFIX + (activeWorkspaceUid || "local");
}

function loadOfflineCashbookLog() {
  try {
    const raw = localStorage.getItem(getCashbookStorageKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveOfflineCashbookLog(list) {
  try {
    localStorage.setItem(getCashbookStorageKey(), JSON.stringify(list.slice(0, 60)));
  } catch {}
}

function readCashbookFormSummary() {
  return computeOfflineCashbookDayEnd({
    openingFloatInr: $("cb-opening")?.value || 0,
    cashSalesInr: $("cb-cash-sales")?.value || 0,
    cashReceiptsInr: $("cb-cash-rec")?.value || 0,
    cashExpensesInr: $("cb-cash-exp")?.value || 0,
    upiBankInr: $("cb-upi")?.value || 0,
    physicalCountInr: $("cb-counted")?.value || 0
  });
}

function refreshCashbookPreview() {
  const sum = readCashbookFormSummary();
  const box = $("cashbook-live-summary");
  const waBtn = $("btn-wa-cashbook-dayend");
  if (box) {
    const vCol = sum.varianceStatus === "TALLIED" ? "#15803d" : sum.varianceStatus === "SHORT" ? "#dc2626" : "#1D4ED8";
    box.innerHTML = `Expected Cash Closing: <strong>${formatInr(sum.expectedCashClosingInr)}</strong> · Variance: <strong style="color:${vCol};">${formatInr(sum.varianceInr)} (${sum.varianceStatus})</strong> · Total Day Collection (Cash+UPI): <strong>${formatInr(sum.totalDayCollectionInr)}</strong>`;
  }
  if (waBtn) {
    waBtn.href = buildWhatsAppUrl(
      customerProfile?.phone || "",
      buildCashbookDayEndWhatsApp({ companyName: customerProfile?.companyName || "My Business", summary: sum })
    );
  }
  const pend = loadOfflineCashbookLog().filter((x) => x.syncStatus !== "SYNCED").length;
  if ($("cashbook-pending-count")) {
    $("cashbook-pending-count").textContent = pend > 0 ? `${pend} offline closing(s) queued for cloud sync` : "All day-end closings synced";
  }
}

["cb-opening", "cb-cash-sales", "cb-cash-rec", "cb-cash-exp", "cb-upi", "cb-counted"].forEach((id) => {
  $(id)?.addEventListener("input", refreshCashbookPreview);
});

async function syncPendingOfflineCashbook() {
  const badge = $("cashbook-sync-badge");
  const list = loadOfflineCashbookLog();
  const pending = list.filter((x) => x.syncStatus !== "SYNCED");
  if (!pending.length) {
    if (badge) { badge.className = "badge badge-active"; badge.textContent = "All Closings Synced"; }
    refreshCashbookPreview();
    return;
  }
  if (navigator.onLine === false || !consoleRealtimeCtrl) {
    if (badge) { badge.className = "badge badge-trial"; badge.textContent = `Offline · ${pending.length} Queued`; }
    refreshCashbookPreview();
    return;
  }
  let synced = 0;
  for (const entry of pending) {
    try {
      await consoleRealtimeCtrl.emitSyncEvent("CASHBOOK_DAYEND_CLOSED", {
        summary: `${entry.dateIso}: Expected ${formatInr(entry.expectedCashClosingInr)}, Counted ${formatInr(entry.physicalCountInr)} (${entry.varianceStatus}), Total ${formatInr(entry.totalDayCollectionInr)}`
      });
      entry.syncStatus = "SYNCED";
      synced += 1;
    } catch {
      break;
    }
  }
  saveOfflineCashbookLog(list);
  if (badge) {
    badge.className = synced === pending.length ? "badge badge-active" : "badge badge-trial";
    badge.textContent = synced === pending.length ? "Cloud Synced ✔" : `${pending.length - synced} Pending`;
  }
  refreshCashbookPreview();
}

$("btn-save-cashbook-dayend")?.addEventListener("click", async () => {
  const entry = readCashbookFormSummary();
  const list = loadOfflineCashbookLog().filter((x) => x.id !== entry.id);
  list.unshift(entry);
  saveOfflineCashbookLog(list);
  await syncPendingOfflineCashbook();
  if (currentUser && activeWorkspaceUid && navigator.onLine !== false) {
    await writeWorkspaceAuditLog("CASHBOOK_DAYEND_CLOSED", entry.id, `Closed ${entry.dateIso}: Cash ${formatInr(entry.physicalCountInr)} (${entry.varianceStatus}), UPI ${formatInr(entry.upiBankInr)}`);
  }
  flashAlert(
    navigator.onLine === false
      ? `Saved Day-End Cashbook (${entry.dateIso}) OFFLINE — will sync automatically when online!`
      : `Closed & synced Day-End Cashbook (${entry.dateIso})!`,
    "ok"
  );
});

window.addEventListener("online", () => syncPendingOfflineCashbook());
refreshCashbookPreview();

// ===== v44.0 PHASE 44: MULTI-CURRENCY EXPORT INVOICING, STAFF ATTENDANCE WA SLIP & GSTR-2B RECON =====
if ($("att-slip-month") && !$("att-slip-month").value) {
  $("att-slip-month").value = getDefaultIstMonthStr();
}

function loadSavedExportInvoices() {
  try {
    const raw = localStorage.getItem(EXPORT_INVOICES_KEY_PREFIX + (activeWorkspaceUid || "local"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function readExportInvoiceFromForm() {
  const saved = loadSavedExportInvoices();
  const curCode = $("exp-currency")?.value || "USD";
  const supplyType = $("exp-supply-type")?.value || "LUT_ZERO_RATED";
  const todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  return computeExportInvoicePayload({
    invoiceNo: `EXP-${todayIso.replace(/-/g, "").slice(2)}-${String(saved.length + 1).padStart(3, "0")}`,
    invoiceDate: todayIso,
    currencyCode: curCode,
    exchangeRateInr: $("exp-fx-rate")?.value || 85.5,
    supplyType,
    lutArn: $("exp-lut-arn")?.value || "",
    sellerName: customerProfile?.companyName || "My Business",
    sellerGstin: customerProfile?.gstin || "",
    sellerCity: customerProfile?.city || "India",
    buyerName: ($("exp-buyer-name")?.value || "Overseas Client").trim(),
    buyerCountry: ($("exp-buyer-country")?.value || "United States").trim(),
    itemDesc: ($("exp-item-desc")?.value || "Export Goods / Services").trim(),
    qty: $("exp-qty")?.value || 1,
    unitPriceFx: $("exp-unit-fx")?.value || 0,
    igstRate: supplyType === "IGST_WITH_PAYMENT" ? 18 : 0
  });
}

function refreshExportInvoicePreview() {
  const inv = readExportInvoiceFromForm();
  const sumEl = $("exp-live-summary");
  const badgeEl = $("exp-live-badge");
  const cntEl = $("exp-saved-count");
  if (badgeEl) {
    badgeEl.textContent = inv.igstRate === 0 ? `${inv.supplyType === "SEZ_LUT" ? "SEZ LUT" : "LUT Zero-Rated"} (0%)` : `Export IGST (${inv.igstRate}%)`;
    badgeEl.className = inv.igstRate === 0 ? "badge badge-active" : "badge badge-trial";
  }
  if (sumEl) {
    const sym = inv.currency?.symbol || "$";
    sumEl.innerHTML = `Total: <strong>${escapeHtml(sym)}${inv.totalFx.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${escapeHtml(inv.currencyCode)}</strong> · INR Equivalent: <strong style="color:#1D4ED8;">${formatInr(inv.totalInr)}</strong> (1 ${escapeHtml(inv.currencyCode)} = ₹${inv.exchangeRateInr} · IGST ${inv.igstRate}%)`;
  }
  if (cntEl) {
    const n = loadSavedExportInvoices().length;
    cntEl.textContent = n > 0 ? `${n} export invoice(s) saved locally` : "";
  }
}

$("exp-currency")?.addEventListener("change", () => {
  const c = EXPORT_CURRENCIES[$("exp-currency")?.value || "USD"];
  if (c && $("exp-fx-rate")) $("exp-fx-rate").value = String(c.defaultRateInr);
  refreshExportInvoicePreview();
});
["exp-fx-rate", "exp-supply-type", "exp-buyer-name", "exp-buyer-country", "exp-lut-arn", "exp-item-desc", "exp-qty", "exp-unit-fx"].forEach((id) => {
  $(id)?.addEventListener("input", refreshExportInvoicePreview);
  $(id)?.addEventListener("change", refreshExportInvoicePreview);
});

$("btn-exp-print")?.addEventListener("click", async () => {
  const inv = readExportInvoiceFromForm();
  const list = loadSavedExportInvoices();
  list.unshift(inv);
  try { localStorage.setItem(EXPORT_INVOICES_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 40))); } catch {}
  refreshExportInvoicePreview();
  printHtmlViaHiddenIframe(buildExportInvoicePrintableHtml(inv));
  if (currentUser && activeWorkspaceUid) {
    await writeWorkspaceAuditLog("EXPORT_INVOICE_ISSUED", inv.invoiceNo, `Issued ${inv.currencyCode} ${inv.totalFx} (${formatInr(inv.totalInr)}) ${inv.supplyType}`);
  }
  flashAlert(`Generated Export Invoice ${inv.invoiceNo} (${inv.currencyCode}) — tap Print / Save PDF.`, "ok");
});

$("btn-exp-wa")?.addEventListener("click", () => {
  const inv = readExportInvoiceFromForm();
  window.open(buildWhatsAppUrl("", buildExportInvoiceWhatsAppText(inv)), "_blank", "noopener,noreferrer");
});

// ---- Phase 44B: 1-Tap Staff Shift & Attendance WhatsApp Slip ----
async function loadAndRenderStaffAttendanceSlips(manual = false) {
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return;
  const listEl = $("att-slips-list");
  if (!listEl) return;
  const monthStr = ($("att-slip-month")?.value || getDefaultIstMonthStr()).trim();
  const lang = $("att-slip-lang")?.value || "en";
  if (manual) listEl.innerHTML = `<div class="small-muted">Loading HRMSFlow staff &amp; attendance for ${escapeHtml(monthStr)}...</div>`;

  let emps = [];
  let atts = [];
  try {
    const [eSnap, aSnap] = await Promise.all([
      getDocs(collection(db, "hr_orgs", activeWorkspaceUid, "employees")).catch(() => null),
      getDocs(collection(db, "hr_orgs", activeWorkspaceUid, "attendance")).catch(() => null)
    ]);
    if (eSnap) emps = eSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (aSnap) atts = aSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {}

  const summaries = aggregateStaffAttendanceForMonth(atts, emps, monthStr);
  if (!summaries.length) {
    listEl.innerHTML = `<div class="small-muted" style="font-size:12px;">No staff attendance records found for <strong>${escapeHtml(monthStr)}</strong>. Add staff &amp; punch attendance in <a href="/hrms/" style="color:#1D4ED8;font-weight:700;">HRMSFlow →</a> to send 1-tap WhatsApp slips.</div>`;
    return;
  }

  listEl.innerHTML = summaries.slice(0, 10).map((s) => {
    const msg = buildStaffAttendanceWhatsAppSlip({
      companyName: customerProfile.companyName || "My Business",
      monthStr,
      ...s,
      lang
    });
    const waUrl = buildWhatsAppUrl(s.phone, msg);
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div>
        <strong>${escapeHtml(s.employeeName)}</strong> <code style="font-size:11px;">${escapeHtml(s.empCode)}</code>
        <div class="small-muted" style="font-size:11px;">Shift: ${escapeHtml(s.shiftLabel)} · Present: <strong>${s.presentDays}d</strong> · Half: ${s.halfDays}d · Leave: ${s.leaveDays}d · OT: ${s.overtimeMinTotal}m · Late: ${s.lateMinTotal}m</div>
      </div>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#7C3AED;color:#6d28d9;">💬 WA Slip</a>
    </div>`;
  }).join("");
}

$("btn-load-att-slips")?.addEventListener("click", () => loadAndRenderStaffAttendanceSlips(true));
$("att-slip-month")?.addEventListener("change", () => loadAndRenderStaffAttendanceSlips(true));
$("att-slip-lang")?.addEventListener("change", () => loadAndRenderStaffAttendanceSlips(true));

// ---- Phase 44C: Automated GSTR-2B Purchase Reconciliation ----
let lastGstr2bReconResult = null;

async function collectBooksPurchasesFor2b() {
  const books = [];
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return books;
  const apps = new Set(Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : []);
  const jobs = [];
  if (apps.has("stock")) {
    jobs.push(
      getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "transactions"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            if (!String(x.txnType || x.type || "").toUpperCase().includes("PURCHASE")) return;
            books.push({
              supplierGstin: x.partyGstin || x.supplierGstin || x.gstin || "",
              supplierName: x.partyName || x.supplierName || "Supplier",
              supplierPhone: x.partyPhone || "",
              invoiceNo: x.docNo || x.billNo || x.invoiceNo || d.id,
              invoiceDate: String(x.dateStr || x.date || "").slice(0, 10),
              taxableInr: Number(x.taxableInr ?? x.subtotal ?? x.amount ?? 0),
              totalTaxInr: Number(x.totalGstInr ?? x.gstAmount ?? 0)
            });
          });
        })
        .catch(() => {})
    );
  }
  if (apps.has("distribution") || apps.has("retail")) {
    jobs.push(
      getDocs(collection(db, "tenants", activeWorkspaceUid, "purchases"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            books.push({
              supplierGstin: x.supplierGstin || x.vendorGstin || x.gstin || "",
              supplierName: x.supplierName || x.vendorName || "Supplier",
              supplierPhone: x.supplierPhone || "",
              invoiceNo: x.billNumber || x.invoiceNo || d.id,
              invoiceDate: String(x.date || x.billDate || "").slice(0, 10),
              taxableInr: Number(x.taxableAmount ?? x.subtotal ?? 0),
              totalTaxInr: Number(x.totalGst ?? x.gstAmount ?? 0)
            });
          });
        })
        .catch(() => {})
    );
  }
  await Promise.all(jobs);
  return books;
}

function renderGstr2bReconResults(recon) {
  lastGstr2bReconResult = recon;
  const badgeEl = $("gstr2b-recon-badge");
  const kpiEl = $("gstr2b-kpi-grid");
  const listEl = $("gstr2b-results-list");
  const dlBtn = $("btn-download-gstr2b-csv");
  if (!kpiEl || !listEl) return;

  if (dlBtn) dlBtn.classList.toggle("hidden", !recon.rows.length);
  if (badgeEl) {
    const riskCnt = recon.missingIn2bCount + recon.mismatchCount + recon.duplicateCount;
    badgeEl.className = riskCnt > 0 ? "badge badge-suspended" : "badge badge-active";
    badgeEl.textContent = riskCnt > 0 ? `${riskCnt} ITC Action(s) Needed` : `100% Matched (${recon.exactCount})`;
  }

  kpiEl.innerHTML = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Eligible ITC (Matched)</div><strong style="color:#15803d;">${formatInr(recon.eligibleItcInr)}</strong> <span class="small-muted">(${recon.exactCount})</span></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">ITC At Risk</div><strong style="color:#dc2626;">${formatInr(recon.atRiskItcInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Missing in 2B</div><strong style="color:#c2410c;">${recon.missingIn2bCount}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Mismatch / Extra 2B</div><strong style="color:#1D4ED8;">${recon.mismatchCount} / ${recon.missingInBooksCount}</strong></div>
  `;

  if (!recon.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No GSTIN-tagged invoices found in file or purchase books.</div>';
    return;
  }

  const mStr = getDefaultIstMonthStr();
  listEl.innerHTML = recon.rows.slice(0, 10).map((r) => {
    const isOk = r.status === "EXACT_MATCH";
    const needsWa = r.status === "MISSING_IN_2B" || r.status === "VALUE_MISMATCH";
    const waUrl = needsWa
      ? buildWhatsAppUrl(r.supplierPhone, buildGstr2bMismatchWhatsAppText({ companyName: customerProfile?.companyName || "Business", monthStr: mStr, entry: r }))
      : "";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${isOk ? "#bbf7d0" : "#fed7aa"};font-size:12px;">
      <div>
        <strong>${escapeHtml(r.supplierName)}</strong> · <code>${escapeHtml(r.invoiceNo)}</code>
        <span class="badge ${isOk ? "badge-active" : r.status === "MISSING_IN_2B" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.status)}</span>
        <div class="small-muted" style="font-size:11px;">GSTIN: ${escapeHtml(r.supplierGstin)} · Books GST: <strong>${formatInr(r.totalTaxInr)}</strong> · 2B GST: <strong>${formatInr(r.portalTaxInr)}</strong> · IMS: ${escapeHtml(r.imsAction)}</div>
      </div>
      ${needsWa ? `<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#F97316;color:#c2410c;">💬 WA Supplier</a>` : ""}
    </div>`;
  }).join("");
}

$("input-gstr2b-file")?.addEventListener("change", async (ev) => {
  const file = ev.target?.files?.[0];
  if (!file) return;
  try {
    const rawText = await file.text();
    const portalEntries = parseGstr2bPortalCsvOrJson(rawText);
    if (!portalEntries.length) {
      flashAlert("Could not parse any B2B invoices from that GSTR-2B file. Upload official GSTN GSTR-2B JSON or CSV.", "warn");
      return;
    }
    const books = await collectBooksPurchasesFor2b();
    const recon = reconcileGstr2bPurchases({ booksPurchases: books, gstr2bEntries: portalEntries, toleranceInr: 2 });
    renderGstr2bReconResults(recon);
    flashAlert(`Reconciled ${portalEntries.length} GSTR-2B entries against ${books.length} purchase bill(s)!`, "ok");
  } catch (err) {
    flashAlert("GSTR-2B parse error: " + (err?.message || "Invalid file"), "error");
  }
});

$("btn-run-gstr2b-sample")?.addEventListener("click", () => {
  const sampleBooks = [
    { supplierGstin: "29AABCB1234F1Z5", supplierName: "Bharat Steel Traders", invoiceNo: "INV-0045", invoiceDate: "2026-12-05", taxableInr: 100000, totalTaxInr: 18000 },
    { supplierGstin: "27AACCM5678K1Z2", supplierName: "Metro Cables India", invoiceNo: "MC/26/109", invoiceDate: "2026-12-10", taxableInr: 50000, totalTaxInr: 9000 },
    { supplierGstin: "29AADCP9988L1Z9", supplierName: "Prime Packaging Co", invoiceNo: "PP-882", invoiceDate: "2026-12-15", taxableInr: 25000, totalTaxInr: 4500 }
  ];
  const sample2bCsv = [
    "GSTIN of Supplier,Supplier Name,Invoice Number,Invoice Date,Taxable Value,IGST,CGST,SGST",
    "29AABCB1234F1Z5,Bharat Steel Traders,INV45,05-12-2026,100000,0,9000,9000",
    "27AACCM5678K1Z2,Metro Cables India,MC/26/109,10-12-2026,48000,8640,0,0",
    "29AAECR4411M1Z3,Rapid Logistics,RL-301,18-12-2026,15000,0,1350,1350"
  ].join("\n");
  const parsed2b = parseGstr2bPortalCsvOrJson(sample2bCsv);
  const recon = reconcileGstr2bPurchases({ booksPurchases: sampleBooks, gstr2bEntries: parsed2b, toleranceInr: 2 });
  renderGstr2bReconResults(recon);
  flashAlert("Loaded interactive GSTR-2B sample match (1 Exact, 1 Mismatch, 1 Missing in 2B, 1 Extra in 2B)!", "info");
});

$("btn-download-gstr2b-csv")?.addEventListener("click", () => {
  if (!lastGstr2bReconResult) return;
  const csv = buildGstr2bReconCsv(lastGstr2bReconResult);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-GSTR2B-Recon-${getDefaultIstMonthStr()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded GSTR-2B CA Reconciliation CSV!", "ok");
});

refreshExportInvoicePreview();

// ===== v45.0 PHASE 45: 1-TAP UPI BANK CSV RECON, LOYALTY WALLET & WHATSAPP BROADCAST =====
let lastUpiReconResult = null;

async function collectLedgerUpiPaymentsForRecon() {
  const list = [];
  if (!currentUser || !activeWorkspaceUid || !customerProfile) return list;
  const apps = new Set(Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : []);
  const jobs = [];
  if (apps.has("distribution") || apps.has("retail")) {
    jobs.push(
      getDocs(collection(db, "tenants", activeWorkspaceUid, "invoices"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            const pm = String(x.paymentMode || x.payMode || "").toUpperCase();
            if (!pm.includes("UPI") && !pm.includes("ONLINE") && !x.utr && !x.paymentRef) return;
            list.push({
              id: d.id,
              invoiceNo: x.invoiceNumber || x.invoiceNo || d.id,
              customerName: x.retailerName || x.customerName || "Customer",
              customerPhone: x.retailerPhone || x.customerPhone || "",
              dateIso: String(x.date || x.invoiceDate || "").slice(0, 10),
              utr: x.utr || x.paymentRef || "",
              amountInr: Number(x.grandTotal ?? x.totalAmount ?? 0),
              sourceApp: x.channel === "RETAIL" ? "RetailFlow POS" : "DistributionFlow-ERP"
            });
          });
        })
        .catch(() => {})
    );
  }
  if (apps.has("stock")) {
    jobs.push(
      getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "transactions"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            if (!String(x.txnType || x.type || "").toUpperCase().includes("SALE")) return;
            const pm = String(x.paymentMode || x.payMode || "").toUpperCase();
            if (!pm.includes("UPI") && !x.utr && !x.paymentRef) return;
            list.push({
              id: d.id,
              invoiceNo: x.docNo || x.invoiceNo || d.id,
              customerName: x.partyName || "Customer",
              customerPhone: x.partyPhone || "",
              dateIso: String(x.dateStr || x.date || "").slice(0, 10),
              utr: x.utr || x.paymentRef || "",
              amountInr: Number(x.grandTotal ?? x.total ?? x.amount ?? 0),
              sourceApp: "StockFlow-ERP"
            });
          });
        })
        .catch(() => {})
    );
  }
  await Promise.all(jobs);
  return list;
}

function renderUpiBankReconResults(recon) {
  lastUpiReconResult = recon;
  const badgeEl = $("upi-recon-badge");
  const kpiEl = $("upi-recon-kpis");
  const listEl = $("upi-recon-results");
  const dlBtn = $("btn-download-upi-recon-csv");
  if (!kpiEl || !listEl) return;

  if (dlBtn) dlBtn.classList.toggle("hidden", !recon.rows.length);
  const issues = recon.mismatchCount + recon.unsettledLedgerCount + recon.unmatchedBankCount;
  if (badgeEl) {
    badgeEl.className = issues > 0 ? "badge badge-trial" : "badge badge-active";
    badgeEl.textContent = issues > 0 ? `${recon.exactUtrCount + recon.amountDateCount} Matched · ${issues} To Review` : `100% Bank Reconciled`;
  }

  kpiEl.innerHTML = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Matched UPI</div><strong style="color:#15803d;">${formatInr(recon.matchedAmountInr)}</strong> <span class="small-muted">(${recon.exactUtrCount + recon.amountDateCount})</span></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Unmatched Bank Cr</div><strong style="color:#1D4ED8;">${formatInr(recon.unmatchedBankAmountInr)}</strong> <span class="small-muted">(${recon.unmatchedBankCount})</span></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Unsettled Ledger</div><strong style="color:#dc2626;">${formatInr(recon.unsettledLedgerAmountInr)}</strong> <span class="small-muted">(${recon.unsettledLedgerCount})</span></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Amount Mismatch</div><strong style="color:#c2410c;">${recon.mismatchCount}</strong></div>
  `;

  listEl.innerHTML = recon.rows.slice(0, 10).map((r) => {
    const isOk = r.status === "EXACT_UTR_MATCH" || r.status === "AMOUNT_DATE_MATCH";
    const waUrl = r.status === "UNSETTLED_LEDGER_UPI" || r.status === "UTR_AMOUNT_MISMATCH"
      ? buildWhatsAppUrl(r.customerPhone, `Namaste ${r.customerName || "Sir/Madam"}, checking UPI payment for Invoice ${r.invoiceNo} (${formatInr(r.ledgerAmountInr)}). Could you share the 12-digit UPI UTR reference? — ${customerProfile?.companyName || "FlowVerse Business"}`)
      : "";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${isOk ? "#bbf7d0" : "#fed7aa"};font-size:12px;">
      <div>
        <strong>${escapeHtml(r.customerName || r.narration.slice(0, 34) || "Bank Credit")}</strong>
        ${r.invoiceNo ? ` · <code>${escapeHtml(r.invoiceNo)}</code>` : ""}
        <span class="badge ${isOk ? "badge-active" : r.status === "UNSETTLED_LEDGER_UPI" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.status)}</span>
        <div class="small-muted" style="font-size:11px;">UTR: <code>${escapeHtml(r.utr || "—")}</code> · Bank: <strong>${formatInr(r.bankAmountInr)}</strong> · Ledger: <strong>${formatInr(r.ledgerAmountInr)}</strong>${r.diffInr ? ` · Diff: ${formatInr(r.diffInr)}` : ""}</div>
      </div>
      ${waUrl ? `<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#2563EB;color:#1D4ED8;">💬 WA Verify</a>` : ""}
    </div>`;
  }).join("");
}

$("input-bank-upi-csv")?.addEventListener("change", async (ev) => {
  const file = ev.target?.files?.[0];
  if (!file) return;
  try {
    const csvTxt = await file.text();
    const credits = parseBankStatementCsv(csvTxt);
    if (!credits.length) {
      flashAlert("No positive bank credit entries found in CSV. Check that Credit/Deposit column has values.", "warn");
      return;
    }
    const ledger = await collectLedgerUpiPaymentsForRecon();
    const recon = reconcileUpiBankCredits({ bankCredits: credits, ledgerPayments: ledger, toleranceInr: 1, maxDayGap: 5 });
    renderUpiBankReconResults(recon);
    flashAlert(`Auto-matched ${credits.length} bank credit(s) against ${ledger.length} UPI invoice(s)!`, "ok");
  } catch (err) {
    flashAlert("Bank CSV parse error: " + (err?.message || "Invalid CSV"), "error");
  }
});

$("btn-run-upi-sample")?.addEventListener("click", () => {
  const sampleCsv = [
    "Txn Date,Narration,Chq/Ref No,Debit,Credit",
    "28/12/2026,UPI/436218904512/RAMESH KIRANA/OKHDFCBANK,,0,4850.00",
    "28/12/2026,UPI/436218909901/SHREE GANESH/YBL,,0,1950.00",
    "28/12/2026,UPI/436219112233/WALKIN CUSTOMER/OKICICI,,0,1250.00",
    "29/12/2026,UPI/436219884455/KAVERI STORES/OKAXIS,,0,3200.00"
  ].join("\n");
  const sampleLedger = [
    { invoiceNo: "INV-901", customerName: "Ramesh Kirana", customerPhone: "9876543210", dateIso: "2026-12-28", utr: "436218904512", amountInr: 4850 },
    { invoiceNo: "INV-902", customerName: "Shree Ganesh Stores", customerPhone: "9876500001", dateIso: "2026-12-28", utr: "436218909901", amountInr: 2000 },
    { invoiceNo: "INV-903", customerName: "Kaveri Stores", customerPhone: "9876500002", dateIso: "2026-12-28", utr: "", amountInr: 3200 },
    { invoiceNo: "INV-904", customerName: "Metro Mart", customerPhone: "9876500003", dateIso: "2026-12-28", utr: "436219999888", amountInr: 6400 }
  ];
  const parsedCredits = parseBankStatementCsv(sampleCsv);
  const recon = reconcileUpiBankCredits({ bankCredits: parsedCredits, ledgerPayments: sampleLedger, toleranceInr: 1, maxDayGap: 5 });
  renderUpiBankReconResults(recon);
  flashAlert("Loaded sample Bank CSV auto-match (1 Exact UTR, 1 Amount+Date, 1 Short-Pay Mismatch, 1 Unmatched Bank Cr, 1 Unsettled Ledger)!", "info");
});

$("btn-download-upi-recon-csv")?.addEventListener("click", () => {
  if (!lastUpiReconResult) return;
  const csv = buildUpiBankReconCsv(lastUpiReconResult);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-UPI-Bank-Recon-${getDefaultIstMonthStr()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded UPI Bank Reconciliation CSV!", "ok");
});

// ---- Phase 45B: Customer Loyalty Wallet ----
function getLoyaltyStorageKey() {
  return LOYALTY_WALLET_KEY_PREFIX + (activeWorkspaceUid || "local");
}

function loadLoyaltyMembers() {
  try {
    const raw = localStorage.getItem(getLoyaltyStorageKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLoyaltyMembers(list) {
  try {
    localStorage.setItem(getLoyaltyStorageKey(), JSON.stringify(list.slice(0, 200)));
  } catch {}
}

function renderLoyaltyWalletList() {
  const listEl = $("lw-members-list");
  const badgeEl = $("lw-total-badge");
  if (!listEl) return;
  const lang = $("lw-lang")?.value || "en";
  const members = loadLoyaltyMembers();
  if (badgeEl) badgeEl.textContent = `${members.length} Member${members.length === 1 ? "" : "s"}`;

  if (!members.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No loyalty wallet members yet. Enter a customer name, mobile &amp; points above to credit their first points!</div>';
    return;
  }

  listEl.innerHTML = members.slice(0, 8).map((m) => {
    const sum = computeLoyaltyWalletSummary({
      customerName: m.customerName,
      customerPhone: m.customerPhone,
      ledgerEntries: m.ledgerEntries || []
    });
    const waUrl = buildWhatsAppUrl(
      sum.customerPhone,
      buildLoyaltyWalletWhatsAppText({ companyName: customerProfile?.companyName || "My Business", wallet: sum, lang })
    );
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div>
        <strong>${escapeHtml(sum.customerName)}</strong> ${sum.customerPhone ? `<span class="small-muted">(${escapeHtml(sum.customerPhone)})</span>` : ""}
        <span class="badge badge-active" style="font-size:10px;background:${sum.tier.color};color:#fff;">${escapeHtml(sum.tier.label)}</span>
        <div class="small-muted" style="font-size:11px;">Available: <strong style="color:#7C3AED;">${sum.availablePoints} pts (${formatInr(sum.walletValueInr)})</strong> · Earned: ${sum.lifetimeEarned} · Redeemed: ${sum.totalRedeemed}</div>
      </div>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#7C3AED;color:#6d28d9;">💬 WA Wallet Pass</a>
    </div>`;
  }).join("");
}

function mutateLoyaltyWallet(mode) {
  const name = ($("lw-cust-name")?.value || "").trim();
  const phone = ($("lw-cust-phone")?.value || "").trim();
  const billAmt = Math.max(0, Number($("lw-bill-amt")?.value || 0));
  const pts = Math.max(1, Math.floor(Number($("lw-points-delta")?.value || 0)));
  if (!name) {
    flashAlert("Enter Customer Name to update their Loyalty Wallet.", "warn");
    return;
  }
  const members = loadLoyaltyMembers();
  const key = (phone.replace(/\D/g, "").slice(-10) || name.toLowerCase());
  let rec = members.find((m) => (m.customerPhone?.replace(/\D/g, "").slice(-10) || m.customerName.toLowerCase()) === key);
  if (!rec) {
    rec = { id: `lw_${Date.now().toString(36)}`, customerName: name, customerPhone: phone, ledgerEntries: [], whatsappOptIn: true };
    members.unshift(rec);
  } else {
    rec.customerName = name;
    if (phone) rec.customerPhone = phone;
  }

  if (mode === "EARN") {
    rec.ledgerEntries.push({ type: "EARN", points: pts, billAmountInr: billAmt, atIso: new Date().toISOString() });
    saveLoyaltyMembers(members);
    renderLoyaltyWalletList();
    flashAlert(`Credited +${pts} Loyalty Points to ${name}!`, "ok");
  } else {
    const curSum = computeLoyaltyWalletSummary({ customerName: rec.customerName, customerPhone: rec.customerPhone, ledgerEntries: rec.ledgerEntries });
    const red = computeBillLoyaltyRedemption({ billAmountInr: billAmt || 500, availablePoints: curSum.availablePoints, requestedPoints: pts, maxRedeemPct: 20 });
    if (red.redeemedPoints <= 0) {
      flashAlert(`Cannot redeem: ${name} has ${curSum.availablePoints} pts (max 20% of ₹${billAmt || 500} bill).`, "warn");
      return;
    }
    rec.ledgerEntries.push({ type: "REDEEM", points: red.redeemedPoints, billAmountInr: billAmt, atIso: new Date().toISOString() });
    saveLoyaltyMembers(members);
    renderLoyaltyWalletList();
    flashAlert(`Redeemed ${red.redeemedPoints} pts (${formatInr(red.discountInr)} off) for ${name}! Net bill: ${formatInr(red.netPayableInr)}.`, "ok");
  }
}

$("btn-lw-earn")?.addEventListener("click", () => mutateLoyaltyWallet("EARN"));
$("btn-lw-redeem")?.addEventListener("click", () => mutateLoyaltyWallet("REDEEM"));
$("lw-lang")?.addEventListener("change", () => renderLoyaltyWalletList());

// ---- Phase 45C: DPDP-Safe WhatsApp Broadcast Campaigns ----
function syncBroadcastTemplateBody() {
  const sel = $("wab-template");
  const ta = $("wab-msg-body");
  if (!sel || !ta) return;
  const tpl = WA_CAMPAIGN_TEMPLATES[sel.value] || WA_CAMPAIGN_TEMPLATES.FESTIVAL_OFFER_HI;
  ta.value = tpl.body;
}

$("wab-template")?.addEventListener("change", syncBroadcastTemplateBody);

function buildAndRenderBroadcastQueue() {
  const listEl = $("wab-queue-list");
  const badgeEl = $("wab-audience-badge");
  const exclEl = $("wab-excluded-note");
  if (!listEl) return;

  const masters = loadCachedHubMasters(activeWorkspaceUid || "");
  const wallets = loadLoyaltyMembers().map((m) => {
    const s = computeLoyaltyWalletSummary({ customerName: m.customerName, customerPhone: m.customerPhone, ledgerEntries: m.ledgerEntries || [] });
    return { ...m, availablePoints: s.availablePoints };
  });

  const segment = $("wab-segment")?.value || "ALL_OPTED_IN";
  const requireOptIn = Boolean($("wab-dpdp-optin")?.checked);
  const audience = buildWhatsAppBroadcastAudience({
    parties: masters?.parties || [],
    loyaltyWallets: wallets,
    segment,
    requireOptIn
  });

  const plan = buildBroadcastCampaignPlan({
    companyName: customerProfile?.companyName || "My Business",
    templateText: $("wab-msg-body")?.value || WA_CAMPAIGN_TEMPLATES.FESTIVAL_OFFER_HI.body,
    offerLine: ($("wab-offer-line")?.value || "").trim(),
    audience
  });

  if (badgeEl) {
    badgeEl.className = plan.length > 0 ? "badge badge-active" : "badge badge-trial";
    badgeEl.textContent = `${plan.length} Recipient${plan.length === 1 ? "" : "s"} Ready`;
  }
  if (exclEl) {
    exclEl.textContent = `DPDP Filter: ${audience.excludedOptOut} opted-out · ${audience.excludedNoPhone} missing mobile`;
  }

  if (!plan.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No eligible customers with 10-digit mobiles found for this segment. Add parties in <strong>Shared Masters</strong> or members in <strong>Loyalty Wallet</strong> above.</div>';
    return;
  }

  listEl.innerHTML = plan.slice(0, 15).map((item, idx) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div>
        <strong>${idx + 1}. ${escapeHtml(item.name)}</strong> <code style="font-size:11px;">+91 ${escapeHtml(item.phone10)}</code>
        ${item.points > 0 ? `<span class="badge badge-trial" style="font-size:10px;">${item.points} pts</span>` : ""}
      </div>
      <a href="${escapeHtml(item.waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" data-wab-send="${escapeHtml(item.phone10)}" style="text-decoration:none;">💬 Send WA</a>
    </div>
  `).join("");

  listEl.querySelectorAll("[data-wab-send]").forEach((a) => {
    a.addEventListener("click", () => {
      a.textContent = "✔ Opened in WA";
      a.className = "btn btn-outline btn-sm";
    });
  });
}

$("btn-wab-build-queue")?.addEventListener("click", () => buildAndRenderBroadcastQueue());
syncBroadcastTemplateBody();
renderLoyaltyWalletList();

// ===== v46.0: CLUTTER-FREE GROUPED 1-STEP UTILITY HUB + PHASE 46 CONTROLLERS =====
function showToolLockBanner(ent) {
  const banner = $("fv-tool-lock-banner");
  const txt = $("fv-tool-lock-text");
  if (!banner || !txt) return;
  const reqStr = (ent?.requiredLabels || []).join(" or ") || ent?.ownerName || "subscribed app";
  txt.textContent = `🔒 "${ent?.tool?.title || "This 1-Tap tool"}" requires an active subscription to ${reqStr}.`;
  banner.classList.remove("hidden");
  banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function openUtilityCardById(panelId) {
  const ent = evaluateToolEntitlement(panelId, customerProfile?.enabledApps || [], false);
  if (currentUser && customerProfile && !ent.allowed) {
    showToolLockBanner(ent);
    flashAlert(`Requires ${ent.requiredLabels.join(" or ")} — tap View Plans & Activate to unlock.`, "warn");
    return false;
  }
  const lockBan = $("fv-tool-lock-banner");
  if (lockBan) lockBan.classList.add("hidden");
  const panelEl = $(panelId);
  if (!panelEl) return false;
  const grp = panelEl.closest(".fv-util-group");
  if (grp) {
    grp.classList.add("is-open");
    const hdrBtn = grp.querySelector(".fv-util-group-btn");
    if (hdrBtn) hdrBtn.setAttribute("aria-expanded", "true");
    grp.querySelectorAll(".fv-util-card-slot > .panel, .fv-util-card-slot > .guide-card").forEach((c) => {
      c.classList.toggle("fv-card-open", c.id === panelId);
    });
    grp.querySelectorAll(".fv-util-chip").forEach((ch) => {
      ch.classList.toggle("is-active", ch.getAttribute("data-open-panel") === panelId);
    });
  }
  setTimeout(() => {
    panelEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, 60);
  return true;
}

(() => {
  const hub = $("fv-utility-groups-hub");
  if (!hub) return;

  // Toggle group accordion headers
  hub.querySelectorAll("[data-toggle-util-group]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const grp = btn.closest(".fv-util-group");
      if (!grp) return;
      const nowOpen = !grp.classList.contains("is-open");
      grp.classList.toggle("is-open", nowOpen);
      btn.setAttribute("aria-expanded", String(nowOpen));
    });
  });

  // 1-step chip toggles: tap a chip to open ONLY that card inside its group (tap again to collapse)
  hub.querySelectorAll("[data-open-panel]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const pid = chip.getAttribute("data-open-panel") || "";
      const grp = chip.closest(".fv-util-group");
      const panelEl = $(pid);
      if (!grp || !panelEl) return;
      const ent = evaluateToolEntitlement(pid, customerProfile?.enabledApps || [], false);
      if (currentUser && customerProfile && !ent.allowed) {
        showToolLockBanner(ent);
        flashAlert(`Locked: activate ${ent.requiredLabels.join(" or ")} to use this 1-Tap tool.`, "warn");
        return;
      }
      const lockBan = $("fv-tool-lock-banner");
      if (lockBan) lockBan.classList.add("hidden");
      const alreadyOpen = panelEl.classList.contains("fv-card-open");
      grp.querySelectorAll(".fv-util-card-slot > .panel, .fv-util-card-slot > .guide-card").forEach((c) => c.classList.remove("fv-card-open"));
      grp.querySelectorAll(".fv-util-chip").forEach((ch) => ch.classList.remove("is-active"));
      if (!alreadyOpen) {
        panelEl.classList.add("fv-card-open");
        chip.classList.add("is-active");
        if (pid === "panel-unified-pnl") refreshUnifiedPnlSnapshot();
        else if (pid === "panel-recurring-amc") renderRecurringAmcList();
        else if (pid === "panel-stock-fefo-alerts") scanAndRenderFefoBatches(false);
        else if (pid === "panel-wa-broadcast") buildAndRenderBroadcastQueue();
        else if (pid === "panel-cashflow-runway-90d") runHubCashflowRunway90d();
        else if (pid === "panel-statutory-calendar") renderHubStatutoryPreview();
        setTimeout(() => panelEl.scrollIntoView({ behavior: "smooth", block: "nearest" }), 40);
      }
    });
  });

  // Collapse All button
  $("btn-fv-util-collapse-all")?.addEventListener("click", () => {
    hub.querySelectorAll(".fv-util-group").forEach((grp) => {
      grp.classList.remove("is-open");
      grp.style.display = "";
      const b = grp.querySelector(".fv-util-group-btn");
      if (b) b.setAttribute("aria-expanded", "false");
    });
    hub.querySelectorAll(".fv-util-card-slot > .panel, .fv-util-card-slot > .guide-card").forEach((c) => c.classList.remove("fv-card-open"));
    hub.querySelectorAll(".fv-util-chip").forEach((ch) => { ch.classList.remove("is-active"); ch.style.display = ""; });
    if ($("fv-util-search")) $("fv-util-search").value = "";
  });

  // Instant search across all 5 groups & 22 1-step tools (English & Hindi!)
  $("fv-util-search")?.addEventListener("input", () => {
    const q = ($("fv-util-search")?.value || "").trim().toLowerCase();
    hub.querySelectorAll(".fv-util-group").forEach((grp) => {
      const chips = [...grp.querySelectorAll(".fv-util-chip")];
      if (!q) {
        grp.style.display = "";
        grp.classList.remove("is-open");
        chips.forEach((ch) => { ch.style.display = ""; });
        return;
      }
      let hits = 0;
      chips.forEach((ch) => {
        const hay = ((ch.textContent || "") + " " + (ch.getAttribute("data-kw") || "")).toLowerCase();
        const match = hay.includes(q);
        ch.style.display = match ? "" : "none";
        if (match) hits += 1;
      });
      grp.style.display = hits > 0 ? "" : "none";
      grp.classList.toggle("is-open", hits > 0);
      const b = grp.querySelector(".fv-util-group-btn");
      if (b) b.setAttribute("aria-expanded", String(hits > 0));
    });
  });
})();

// ---- Phase 46A: 1-Tap Recurring Subscription & AMC Billing ----
if ($("amc-due-date") && !$("amc-due-date").value) {
  $("amc-due-date").value = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function getAmcStorageKey() {
  return RECURRING_AMC_KEY_PREFIX + (activeWorkspaceUid || "local");
}

function loadAmcContracts() {
  try {
    const raw = localStorage.getItem(getAmcStorageKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAmcContracts(list) {
  try {
    localStorage.setItem(getAmcStorageKey(), JSON.stringify(list.slice(0, 100)));
  } catch {}
}

function renderRecurringAmcList() {
  const listEl = $("amc-contracts-list");
  const badgeEl = $("amc-summary-badge");
  if (!listEl) return;
  const evalRes = evaluateRecurringAmcContracts(loadAmcContracts());
  if (badgeEl) {
    badgeEl.className = evalRes.overdueCount > 0 ? "badge badge-suspended" : "badge badge-active";
    badgeEl.textContent = `MRR: ${formatInr(evalRes.mrrInr)} · ${evalRes.dueActionCount} Due Now`;
  }
  if (!evalRes.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No recurring AMC / retainer contracts yet. Add your first contract above to track due cycles &amp; issue 1-tap GST invoices.</div>';
    return;
  }
  listEl.innerHTML = evalRes.rows.slice(0, 10).map((c) => {
    const waUrl = buildWhatsAppUrl(c.customerPhone, buildRecurringAmcWhatsAppText({ companyName: customerProfile?.companyName || "Business", contract: c }));
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${c.tone === "error" ? "#fecaca" : "#e2e8f0"};font-size:12px;">
      <div>
        <strong>${escapeHtml(c.customerName)}</strong> · ${escapeHtml(c.planTitle)}
        <span class="badge ${c.tone === "error" ? "badge-suspended" : c.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(c.badgeLabel)}</span>
        <div class="small-muted" style="font-size:11px;">${escapeHtml(c.freqMeta.label)} · Gross: <strong>${formatInr(c.grossInr)}</strong> (incl. ${c.gstRate}% GST) · Due: ${escapeHtml(c.nextDueDate)} · Billed: ${c.billedCount}x</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" data-amc-bill="${escapeHtml(c.id)}">🧾 Bill &amp; Advance</button>
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA</a>
      </div>
    </div>`;
  }).join("");

  listEl.querySelectorAll("[data-amc-bill]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const cid = btn.getAttribute("data-amc-bill");
      const all = loadAmcContracts();
      const idx = all.findIndex((x) => x.id === cid);
      if (idx < 0) return;
      const adv = advanceRecurringContractBilling(all[idx]);
      all[idx] = adv.updatedContract;
      saveAmcContracts(all);
      renderRecurringAmcList();
      printHtmlViaHiddenIframe(buildRecurringAmcInvoiceHtml({
        companyName: customerProfile?.companyName || "My Business",
        sellerGstin: customerProfile?.gstin || "",
        invoice: adv.invoice
      }));
      if (currentUser && activeWorkspaceUid) {
        await writeWorkspaceAuditLog("RECURRING_AMC_BILLED", adv.invoice.invoiceNo, `Billed ${adv.invoice.customerName} (${formatInr(adv.invoice.grossInr)}), next due ${adv.invoice.nextDueDate}`);
      }
      flashAlert(`Generated ${adv.invoice.invoiceNo} & advanced next due date to ${adv.invoice.nextDueDate}!`, "ok");
    });
  });
}

$("btn-amc-add")?.addEventListener("click", () => {
  const name = ($("amc-cust-name")?.value || "").trim();
  const title = ($("amc-plan-title")?.value || "").trim();
  const baseAmt = Math.max(1, Number($("amc-base-inr")?.value || 0));
  if (!name || !title) {
    flashAlert("Enter Client Name and AMC / Retainer Title.", "warn");
    return;
  }
  const all = loadAmcContracts();
  all.unshift({
    id: `amc_${Date.now().toString(36)}`,
    customerName: name,
    customerPhone: ($("amc-cust-phone")?.value || "").trim(),
    planTitle: title,
    frequency: $("amc-freq")?.value || "MONTHLY",
    baseAmountInr: baseAmt,
    gstRate: 18,
    nextDueDate: $("amc-due-date")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
    status: "ACTIVE",
    billedCount: 0
  });
  saveAmcContracts(all);
  if ($("amc-cust-name")) $("amc-cust-name").value = "";
  if ($("amc-plan-title")) $("amc-plan-title").value = "";
  renderRecurringAmcList();
  flashAlert(`Added recurring AMC contract for ${name}!`, "ok");
});

// ---- Phase 46B: Automated Stock-Expiry FEFO Alerts ----
if ($("fefo-exp-date") && !$("fefo-exp-date").value) {
  $("fefo-exp-date").value = addCalendarDaysIso(new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10), 20);
}

function getFefoStorageKey() {
  return FEFO_BATCHES_KEY_PREFIX + (activeWorkspaceUid || "local");
}

function loadLocalFefoBatches() {
  try {
    const raw = localStorage.getItem(getFefoStorageKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalFefoBatches(list) {
  try {
    localStorage.setItem(getFefoStorageKey(), JSON.stringify(list.slice(0, 200)));
  } catch {}
}

function renderFefoResult(res) {
  const badgeEl = $("fefo-status-badge");
  const kpiEl = $("fefo-kpi-grid");
  const listEl = $("fefo-alerts-list");
  const waBtn = $("btn-wa-fefo-list");
  if (!kpiEl || !listEl) return;

  if (badgeEl) {
    if (res.expiredCount > 0 || res.critical7dCount > 0) {
      badgeEl.className = "badge badge-suspended";
      badgeEl.textContent = `${res.expiredCount} Expired · ${res.critical7dCount} ≤7d Critical`;
    } else if (res.expiring30dCount > 0) {
      badgeEl.className = "badge badge-trial";
      badgeEl.textContent = `${res.expiring30dCount} Expiring ≤30d`;
    } else {
      badgeEl.className = "badge badge-active";
      badgeEl.textContent = res.totalBatches ? `All ${res.totalBatches} Batches Safe` : "FEFO Ready";
    }
  }

  if (waBtn) {
    if (res.alertCount > 0) {
      waBtn.href = buildWhatsAppUrl("", buildFefoClearanceWhatsAppText({ companyName: customerProfile?.companyName || "Business", alerts: res.rows }));
      waBtn.classList.remove("hidden");
    } else {
      waBtn.classList.add("hidden");
    }
  }

  kpiEl.innerHTML = `
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Expired Value</div><strong style="color:#dc2626;">${formatInr(res.expiredValueInr)}</strong> <span class="small-muted">(${res.expiredCount})</span></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">At Risk (≤30d)</div><strong style="color:#c2410c;">${formatInr(res.atRisk30dValueInr)}</strong> <span class="small-muted">(${res.critical7dCount + res.expiring30dCount})</span></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Watch (31–60d)</div><strong style="color:#1D4ED8;">${res.watch60dCount}</strong></div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Tracked Batches</div><strong>${res.totalBatches}</strong></div>
  `;

  if (!res.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No expiry-tracked batches found yet. Add a batch above or tap <strong>Sample FEFO</strong> to preview First-Expired-First-Out dispatch alerts.</div>';
    return;
  }

  listEl.innerHTML = res.rows.slice(0, 10).map((b) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${b.tone === "error" ? "#fecaca" : b.tone === "warn" ? "#fed7aa" : "#e2e8f0"};font-size:12px;">
      <div>
        <strong>${escapeHtml(b.itemName)}</strong> <code style="font-size:11px;">${escapeHtml(b.batchNo)}</code>
        <span class="badge ${b.tone === "error" ? "badge-suspended" : b.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(b.label)}</span>
        <div class="small-muted" style="font-size:11px;">Exp: <strong>${escapeHtml(b.expiryDate)}</strong> · Qty: ${b.qty} ${escapeHtml(b.unit)} · Value: <strong>${formatInr(b.stockValueInr)}</strong> · Action: ${escapeHtml(b.action)}</div>
      </div>
      <a href="/stock/" class="btn btn-outline btn-sm" style="text-decoration:none;">Open StockFlow →</a>
    </div>
  `).join("");
}

async function scanAndRenderFefoBatches(manual = false) {
  const batches = [...loadLocalFefoBatches()];
  if (currentUser && activeWorkspaceUid && customerProfile) {
    const apps = new Set(Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : []);
    if (apps.has("stock")) {
      await getDocs(collection(db, "sf_orgs", activeWorkspaceUid, "items"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            if (!x.expiryDate && !x.expDate) return;
            batches.push({
              id: d.id,
              itemName: x.name || x.itemName || d.id,
              sku: x.code || x.sku || "",
              batchNo: x.batchNo || "LOT-1",
              expiryDate: String(x.expiryDate || x.expDate).slice(0, 10),
              qty: Number(x.qtyOnHand ?? x.stockQty ?? x.openingStock ?? 0),
              unitCostInr: Number(x.purchaseRate ?? x.rate ?? x.mrp ?? 0),
              unit: x.unit || "NOS",
              sourceApp: "StockFlow-ERP"
            });
          });
        })
        .catch(() => {});
    }
  }
  const res = evaluateStockExpiryFefo({ batches });
  renderFefoResult(res);
  if (manual) flashAlert(`Scanned ${res.totalBatches} expiry batch(es) in FEFO order!`, "ok");
}

$("btn-fefo-scan")?.addEventListener("click", () => scanAndRenderFefoBatches(true));
$("btn-fefo-add")?.addEventListener("click", () => {
  const item = ($("fefo-item")?.value || "").trim();
  const exp = ($("fefo-exp-date")?.value || "").trim();
  if (!item || !exp) {
    flashAlert("Enter Item Name and Expiry Date.", "warn");
    return;
  }
  const list = loadLocalFefoBatches();
  list.unshift({
    id: `ff_${Date.now().toString(36)}`,
    itemName: item,
    batchNo: ($("fefo-batch")?.value || "LOT-01").trim().toUpperCase(),
    expiryDate: exp,
    qty: Math.max(1, Number($("fefo-qty")?.value || 1)),
    unitCostInr: Math.max(0, Number($("fefo-rate")?.value || 0)),
    unit: "NOS",
    sourceApp: "Local FEFO Tracker"
  });
  saveLocalFefoBatches(list);
  if ($("fefo-item")) $("fefo-item").value = "";
  scanAndRenderFefoBatches(false);
  flashAlert(`Added ${item} (Exp: ${exp}) to FEFO Expiry Radar!`, "ok");
});
$("btn-fefo-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const sample = [
    { itemName: "Amul Butter 500g", batchNo: "AB-901", expiryDate: addCalendarDaysIso(today, -3), qty: 12, unitCostInr: 245, unit: "PKT" },
    { itemName: "Paracetamol 650 Strip", batchNo: "PM-442", expiryDate: addCalendarDaysIso(today, 5), qty: 80, unitCostInr: 28, unit: "STRIP" },
    { itemName: "Sunflower Oil 1L Pouch", batchNo: "SO-118", expiryDate: addCalendarDaysIso(today, 22), qty: 45, unitCostInr: 138, unit: "NOS" },
    { itemName: "Basmati Rice 5Kg", batchNo: "BR-770", expiryDate: addCalendarDaysIso(today, 52), qty: 20, unitCostInr: 490, unit: "BAG" }
  ];
  renderFefoResult(evaluateStockExpiryFefo({ batches: sample, todayIso: today }));
  flashAlert("Loaded FEFO sample batches (1 Expired, 1 Critical ≤7d, 1 Expiring ≤30d, 1 Watch ≤60d)!", "info");
});

// ---- Phase 46C: Unified Profit-and-Loss (P&L) Snapshot ----
if ($("pnl-month") && !$("pnl-month").value) {
  $("pnl-month").value = getDefaultIstMonthStr();
}
let lastUnifiedPnl = null;

async function refreshUnifiedPnlSnapshot() {
  const kpiEl = $("pnl-kpi-grid");
  const brkEl = $("pnl-breakdown-box");
  const waEl = $("btn-wa-pnl");
  if (!kpiEl || !brkEl) return;

  const monthStr = ($("pnl-month")?.value || getDefaultIstMonthStr()).trim();
  const lang = $("pnl-lang")?.value || "en";
  let salesRecords = [];
  let subscriptionInvoices = [];
  let purchaseRecords = [];
  let payrollRuns = [];

  if (currentUser && activeWorkspaceUid && customerProfile) {
    try {
      const gstMod = await loadGstPackMod();
      const [colSales, colPurch, prSnap] = await Promise.all([
        gstMod.collectWorkspaceGstRecordsForMonth({ db, workspaceUid: activeWorkspaceUid, monthStr, enabledApps: customerProfile.enabledApps || [] }),
        collectBooksPurchasesFor2b(),
        (customerProfile.enabledApps || []).includes("hrms")
          ? getDocs(collection(db, "hr_orgs", activeWorkspaceUid, "payroll_runs")).catch(() => null)
          : Promise.resolve(null)
      ]);
      salesRecords = colSales.appSalesRecords || [];
      subscriptionInvoices = colSales.subscriptionInvoices || [];
      purchaseRecords = colPurch || [];
      if (prSnap) payrollRuns = prSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {}
  }

  const pnl = computeUnifiedPnlSnapshot({
    monthStr,
    salesRecords,
    purchaseRecords,
    payrollRuns,
    cashbookEntries: loadOfflineCashbookLog(),
    subscriptionInvoices
  });
  lastUnifiedPnl = pnl;

  const netColor = pnl.netProfitInr > 0 ? "#15803d" : pnl.netProfitInr < 0 ? "#dc2626" : "#475569";
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Net Revenue</div><strong style="color:#1D4ED8;">${formatInr(pnl.taxableRevenueInr)}</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Purchases / COGS</div><strong>${formatInr(pnl.cogsPurchasesInr)}</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Gross Profit</div><strong>${formatInr(pnl.grossProfitInr)}</strong> <span class="small-muted">(${pnl.grossMarginPct}%)</span></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Operating Exp</div><strong style="color:#F97316;">${formatInr(pnl.totalOpexInr)}</strong></div>
    <div style="background:#f8fafc;border:1px solid ${netColor};border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Net Profit / (Loss)</div><strong style="color:${netColor};">${formatInr(pnl.netProfitInr)} (${pnl.netMarginPct}%)</strong></div>
  `;
  brkEl.innerHTML = `OpEx Breakdown (${escapeHtml(monthStr)}): HRMS Payroll <strong>${formatInr(pnl.payrollExpenseInr)}</strong> · Cashbook Expenses <strong>${formatInr(pnl.cashExpensesInr)}</strong> · SaaS <strong>${formatInr(pnl.subscriptionCostInr)}</strong> · Invoices: ${pnl.salesCount} sales / ${pnl.purchaseCount} purchases.`;
  if (waEl) {
    waEl.href = buildWhatsAppUrl(
      customerProfile?.phone || "",
      buildUnifiedPnlWhatsAppText({ companyName: customerProfile?.companyName || "My Business", pnl, lang })
    );
  }
}

$("btn-refresh-pnl")?.addEventListener("click", () => refreshUnifiedPnlSnapshot());
$("pnl-month")?.addEventListener("change", () => refreshUnifiedPnlSnapshot());
$("pnl-lang")?.addEventListener("change", () => refreshUnifiedPnlSnapshot());
$("btn-csv-pnl")?.addEventListener("click", async () => {
  if (!lastUnifiedPnl) await refreshUnifiedPnlSnapshot();
  if (!lastUnifiedPnl) return;
  const csv = buildUnifiedPnlCsv(lastUnifiedPnl);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-Unified-PnL-${lastUnifiedPnl.monthStr}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded Unified P&L Snapshot CSV for CA!", "ok");
});

renderRecurringAmcList();

// ===== v47.0 PHASE 47: E-INVOICE IRN JSON (NIC v1.1), MULTI-WAREHOUSE TRANSFER SLIP & CUSTOMER NPS LOOP =====
if ($("irn-inv-date") && !$("irn-inv-date").value) {
  $("irn-inv-date").value = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function loadSavedIrnLogs() {
  try {
    const raw = localStorage.getItem(EINVOICE_IRN_LOG_KEY_PREFIX + (activeWorkspaceUid || "local"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function readEInvoiceIrnFromForm() {
  const cityPin = ($("irn-buyer-pin")?.value || "Bengaluru 560001").trim();
  const pinM = cityPin.match(/\b(\d{6})\b/);
  return buildNicEInvoiceIrnPayload({
    invoiceNo: ($("irn-inv-no")?.value || "").trim(),
    invoiceDate: ($("irn-inv-date")?.value || "").trim(),
    supplyType: $("irn-supply-type")?.value || "B2B",
    sellerGstin: customerProfile?.gstin || "",
    sellerLegalName: customerProfile?.companyName || "My Business",
    sellerAddress: customerProfile?.address || customerProfile?.city || "Main Premises",
    sellerCity: customerProfile?.city || "Bengaluru",
    sellerPin: customerProfile?.pincode || "560001",
    sellerStateCode: customerProfile?.gstStateCode || "29",
    buyerGstin: ($("irn-buyer-gstin")?.value || "").trim(),
    buyerLegalName: ($("irn-buyer-name")?.value || "").trim(),
    buyerCity: cityPin.replace(/\b\d{6}\b/, "").trim() || "Bengaluru",
    buyerPin: pinM ? pinM[1] : "560001",
    itemDesc: ($("irn-item-desc")?.value || "Taxable Supply").trim(),
    hsnCode: ($("irn-hsn")?.value || "998314").trim(),
    qty: $("irn-qty")?.value || 1,
    unitPriceInr: $("irn-rate")?.value || 0,
    gstRate: $("irn-gst-rate")?.value ?? 18,
    atoCategory: getActiveAtoCategoryKey()
  });
}

function refreshEInvoiceIrnPreview() {
  const res = readEInvoiceIrnFromForm();
  const badge = $("irn-validation-badge");
  const statusEl = $("irn-live-status");
  const cntEl = $("irn-log-count");
  if (badge) {
    badge.className = res.valid ? "badge badge-active" : "badge badge-trial";
    badge.textContent = res.valid ? "NIC v1.1 Valid ✔" : `${res.errors.length} Field(s) Needed`;
  }
  if (statusEl) {
    if (res.valid) {
      const taxStr = res.isInterState
        ? `IGST ${formatInr(res.igstAmt)}`
        : `CGST ${formatInr(res.cgstAmt)} + SGST ${formatInr(res.sgstAmt)}`;
      statusEl.innerHTML = `<strong style="color:#15803d;">✔ Valid NIC Schema v1.1 (${escapeHtml(res.supplyType)}):</strong> Taxable <strong>${formatInr(res.assAmt)}</strong> + ${taxStr} = <strong style="color:#1D4ED8;">${formatInr(res.totInvVal)}</strong>${res.warnings.length ? `<div style="color:#b45309;margin-top:3px;">⚠️ ${escapeHtml(res.warnings.join(" · "))}</div>` : ""}`;
    } else {
      statusEl.innerHTML = `<span style="color:#b45309;font-weight:700;">Checklist before NIC IRP upload:</span> ${escapeHtml(res.errors.join(" · "))}`;
    }
  }
  if (cntEl) {
    const n = loadSavedIrnLogs().length;
    cntEl.textContent = n > 0 ? `${n} NIC JSON export(s) logged` : "";
  }
  return res;
}

["irn-inv-no", "irn-inv-date", "irn-supply-type", "irn-buyer-gstin", "irn-buyer-name", "irn-buyer-pin", "irn-item-desc", "irn-hsn", "irn-qty", "irn-rate", "irn-gst-rate"].forEach((id) => {
  $(id)?.addEventListener("input", refreshEInvoiceIrnPreview);
  $(id)?.addEventListener("change", refreshEInvoiceIrnPreview);
});

$("btn-irn-sample")?.addEventListener("click", () => {
  if ($("irn-inv-no")) $("irn-inv-no").value = `FV/26-27/${String(loadSavedIrnLogs().length + 1).padStart(3, "0")}`;
  if ($("irn-buyer-gstin")) $("irn-buyer-gstin").value = "29AABCB1234F1Z5";
  if ($("irn-buyer-name")) $("irn-buyer-name").value = "Shree Balaji Wholesale Distributors";
  if ($("irn-buyer-pin")) $("irn-buyer-pin").value = "Bengaluru 560002";
  if ($("irn-item-desc")) $("irn-item-desc").value = "Commercial Goods Supply (GST 18%)";
  if ($("irn-rate")) $("irn-rate").value = "65000";
  refreshEInvoiceIrnPreview();
  flashAlert("Filled sample B2B e-Invoice fields! Ensure your Seller GSTIN is saved in Business Profile for 100% NIC pass.", "info");
});

$("btn-irn-download-json")?.addEventListener("click", async () => {
  const res = refreshEInvoiceIrnPreview();
  if (!res.valid) {
    flashAlert("Fix NIC validation items first: " + res.errors[0], "warn");
    return;
  }
  const blob = new Blob([JSON.stringify(res.nicJson, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = res.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  const logs = loadSavedIrnLogs();
  logs.unshift({ invoiceNo: res.invoiceNo, date: res.nicDate, total: res.totInvVal, atIso: new Date().toISOString() });
  try { localStorage.setItem(EINVOICE_IRN_LOG_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(logs.slice(0, 50))); } catch {}
  refreshEInvoiceIrnPreview();
  if (currentUser && activeWorkspaceUid) {
    await writeWorkspaceAuditLog("EINVOICE_NIC_JSON_EXPORTED", res.invoiceNo, `Exported NIC v1.1 JSON (${formatInr(res.totInvVal)}, ${res.supplyType})`);
  }
  flashAlert(`Downloaded ${res.fileName} — upload directly to einvoice1.gst.gov.in!`, "ok");
});

$("btn-irn-copy-json")?.addEventListener("click", async () => {
  const res = refreshEInvoiceIrnPreview();
  try {
    await navigator.clipboard.writeText(JSON.stringify(res.nicJson, null, 2));
    flashAlert("Copied NIC E-Invoice v1.1 JSON to clipboard!", "ok");
  } catch {
    flashAlert("Use Download NIC E-Invoice JSON button to save the file.", "info");
  }
});

// ---- Phase 47B: Multi-Warehouse Stock Transfer Slip ----
function loadSavedWhTransfers() {
  try {
    const raw = localStorage.getItem(WH_TRANSFER_LOG_KEY_PREFIX + (activeWorkspaceUid || "local"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveWhTransfers(list) {
  try {
    localStorage.setItem(WH_TRANSFER_LOG_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 60)));
  } catch {}
}

function readWhTransferFromForm() {
  const seq = loadSavedWhTransfers().length + 1;
  const todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const drvRaw = ($("wht-driver")?.value || "").trim();
  const phoneM = drvRaw.match(/\b([6-9]\d{9})\b/);
  return buildWarehouseTransferSlip({
    transferNo: `STN-${todayIso.replace(/-/g, "").slice(2)}-${String(seq).padStart(3, "0")}`,
    transferDate: todayIso,
    companyName: customerProfile?.companyName || "My Business",
    companyGstin: customerProfile?.gstin || "",
    fromWarehouse: ($("wht-from")?.value || "Main Godown (HQ)").trim(),
    fromStateCode: customerProfile?.gstStateCode || "29",
    toWarehouse: ($("wht-to")?.value || "Branch Godown").trim(),
    toStateCode: customerProfile?.gstStateCode || "29",
    itemName: ($("wht-item")?.value || "Stock Material").trim(),
    batchNo: ($("wht-batch")?.value || "").trim(),
    qty: $("wht-qty")?.value || 1,
    unitCostInr: $("wht-rate")?.value || 0,
    vehicleNo: ($("wht-vehicle")?.value || "").trim(),
    driverName: drvRaw.replace(/\b[6-9]\d{9}\b/, "").trim(),
    driverPhone: phoneM ? phoneM[1] : ""
  });
}

function updateWhTransferBadge() {
  const val = Math.max(0, Number($("wht-qty")?.value || 1)) * Math.max(0, Number($("wht-rate")?.value || 0));
  const badge = $("wht-eway-badge");
  if (badge) {
    badge.className = val > 50000 ? "badge badge-suspended" : "badge badge-active";
    badge.textContent = val > 50000 ? `E-Way Mandatory (${formatInr(val)})` : `Rule 55 Slip (${formatInr(val)})`;
  }
}

$("wht-qty")?.addEventListener("input", updateWhTransferBadge);
$("wht-rate")?.addEventListener("input", updateWhTransferBadge);

function renderWarehouseTransferList() {
  const box = $("wht-history-list");
  if (!box) return;
  const list = loadSavedWhTransfers();
  if (!list.length) {
    box.innerHTML = '<div class="small-muted" style="font-size:11.5px;">No warehouse stock transfers logged yet. Enter destination godown &amp; material above to print a Transfer Slip.</div>';
    return;
  }
  box.innerHTML = list.slice(0, 6).map((t) => {
    const inTransit = t.status === "IN_TRANSIT";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid ${inTransit ? "#fed7aa" : "#bbf7d0"};font-size:12px;">
      <div><strong>${escapeHtml(t.transferNo)}</strong> · ${escapeHtml(t.fromWarehouse)} → ${escapeHtml(t.toWarehouse)} · ${escapeHtml(t.itemName)} (${t.qty} ${escapeHtml(t.unit)}, ${formatInr(t.totalValueInr)}) <span class="badge ${inTransit ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(t.status)}</span></div>
      ${inTransit ? `<button type="button" class="btn btn-outline btn-sm" data-wht-recv="${escapeHtml(t.id)}">✔ Confirm Received</button>` : ""}
    </div>`;
  }).join("");
  box.querySelectorAll("[data-wht-recv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tid = btn.getAttribute("data-wht-recv");
      const updated = loadSavedWhTransfers().map((x) => (x.id === tid ? { ...x, status: "RECEIVED" } : x));
      saveWhTransfers(updated);
      renderWarehouseTransferList();
      flashAlert("Marked warehouse stock transfer as RECEIVED!", "ok");
    });
  });
}

$("btn-wht-print")?.addEventListener("click", async () => {
  const stn = readWhTransferFromForm();
  const list = loadSavedWhTransfers();
  list.unshift(stn);
  saveWhTransfers(list);
  renderWarehouseTransferList();
  printHtmlViaHiddenIframe(buildWarehouseTransferHtml(stn));
  if (consoleRealtimeCtrl) {
    consoleRealtimeCtrl.emitSyncEvent("STOCK_TRANSFER_DISPATCHED", {
      summary: `${stn.transferNo}: ${stn.itemName} (${stn.qty} ${stn.unit}) ${stn.fromWarehouse} → ${stn.toWarehouse}`
    }).catch(() => {});
  }
  if (currentUser && activeWorkspaceUid) {
    await writeWorkspaceAuditLog("WAREHOUSE_TRANSFER_DISPATCHED", stn.transferNo, `${stn.fromWarehouse} -> ${stn.toWarehouse}: ${stn.itemName} (${formatInr(stn.totalValueInr)})`);
  }
  flashAlert(`Generated Stock Transfer Slip ${stn.transferNo} — tap Print / Save PDF.`, "ok");
});

$("btn-wht-wa")?.addEventListener("click", () => {
  const stn = readWhTransferFromForm();
  window.open(buildWhatsAppUrl(stn.driverPhone, buildWarehouseTransferWhatsAppText(stn)), "_blank", "noopener,noreferrer");
});

// ---- Phase 47C: Smart Customer Feedback / NPS WhatsApp Loop ----
function loadSavedNpsEntries() {
  try {
    const raw = localStorage.getItem(NPS_FEEDBACK_KEY_PREFIX + (activeWorkspaceUid || "local"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveNpsEntries(list) {
  try {
    localStorage.setItem(NPS_FEEDBACK_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150)));
  } catch {}
}

function renderNpsDashboard() {
  const badgeEl = $("nps-score-badge");
  const kpiEl = $("nps-kpi-grid");
  const listEl = $("nps-responses-list");
  if (!kpiEl || !listEl) return;

  const summary = computeNpsSummary(loadSavedNpsEntries());
  const revUrl = ($("nps-review-url")?.value || "").trim();

  if (badgeEl) {
    badgeEl.className = !summary.totalResponses ? "badge badge-trial" : summary.npsScore >= 20 ? "badge badge-active" : "badge badge-suspended";
    badgeEl.textContent = summary.totalResponses ? `NPS: ${summary.npsScore > 0 ? "+" : ""}${summary.npsScore} · ${summary.healthLabel}` : "NPS: No Ratings Yet";
  }

  kpiEl.innerHTML = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Promoters (9–10)</div><strong style="color:#15803d;">${summary.promoters} (${summary.promoterPct}%)</strong></div>
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Passives (7–8)</div><strong style="color:#b45309;">${summary.passives} (${summary.passivePct}%)</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Detractors (0–6)</div><strong style="color:#dc2626;">${summary.detractors} (${summary.detractorPct}%)</strong></div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Avg Rating</div><strong>${summary.avgScore} / 10</strong> (${summary.totalResponses})</div>
  `;

  if (!summary.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">Send a 1-tap WhatsApp Rating Ask above or log a customer rating (0–10) to start your NPS feedback &amp; recovery loop.</div>';
    return;
  }

  listEl.innerHTML = summary.rows.slice(0, 8).map((r) => {
    const fuText = buildNpsFollowUpWhatsAppText({
      companyName: customerProfile?.companyName || "My Business",
      entry: r,
      googleReviewUrl: revUrl
    });
    const fuUrl = buildWhatsAppUrl(r.customerPhone, fuText);
    const ctaLbl = r.bucket === "PROMOTER" ? "⭐ Ask Review" : r.bucket === "DETRACTOR" ? "🛠️ WA Recovery" : "💬 Follow Up";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${r.tone === "error" ? "#fecaca" : r.tone === "ok" ? "#bbf7d0" : "#fde68a"};font-size:12px;">
      <div>
        <strong>${escapeHtml(r.customerName)}</strong> · <strong>${r.score}/10</strong>
        <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "ok" ? "badge-active" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.label)}</span>
        ${r.comment ? `<div class="small-muted" style="font-size:11px;">"${escapeHtml(r.comment)}"</div>` : ""}
      </div>
      <a href="${escapeHtml(fuUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">${ctaLbl}</a>
    </div>`;
  }).join("");
}

$("btn-nps-send-ask")?.addEventListener("click", () => {
  const name = ($("nps-cust-name")?.value || "Valued Customer").trim();
  const phone = ($("nps-cust-phone")?.value || "").trim();
  const invRef = ($("nps-inv-ref")?.value || "").trim();
  const lang = $("nps-lang")?.value || "en";
  const txt = buildNpsRequestWhatsAppText({
    companyName: customerProfile?.companyName || "My Business",
    customerName: name,
    invoiceRef: invRef,
    lang
  });
  window.open(buildWhatsAppUrl(phone, txt), "_blank", "noopener,noreferrer");
});

$("btn-nps-log-rating")?.addEventListener("click", () => {
  const name = ($("nps-cust-name")?.value || "").trim();
  if (!name) {
    flashAlert("Enter Customer Name before logging an NPS rating.", "warn");
    return;
  }
  const score = Math.min(10, Math.max(0, Math.round(Number($("nps-score-input")?.value ?? 10))));
  const list = loadSavedNpsEntries();
  list.unshift({
    id: `nps_${Date.now().toString(36)}`,
    customerName: name,
    customerPhone: ($("nps-cust-phone")?.value || "").trim(),
    invoiceRef: ($("nps-inv-ref")?.value || "").trim(),
    score,
    comment: ($("nps-comment")?.value || "").trim(),
    createdAtIso: new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
  });
  saveNpsEntries(list);
  if ($("nps-comment")) $("nps-comment").value = "";
  renderNpsDashboard();
  flashAlert(`Logged ${score}/10 rating from ${name} — NPS updated!`, "ok");
});

updateWhTransferBadge();
renderWarehouseTransferList();
renderNpsDashboard();

// ===== v48.0 PHASE 48: PO-TO-GRN AUTO-MATCHER, SALESPERSON COMMISSION CALCULATOR & GST HSN/SAC FINDER =====
let lastPoGrnRecon = null;

function renderPoGrnReconResult(recon) {
  lastPoGrnRecon = recon;
  const badge = $("pgrn-status-badge");
  const kpiEl = $("pgrn-kpi-grid");
  const listEl = $("pgrn-results-list");
  const waBtn = $("btn-pgrn-wa");
  const csvBtn = $("btn-pgrn-csv");
  if (!kpiEl || !listEl) return;

  if (csvBtn) csvBtn.classList.toggle("hidden", !recon.rows.length);
  if (waBtn) {
    if (recon.issueCount > 0) {
      waBtn.href = buildWhatsAppUrl(recon.supplierPhone, buildPoGrnDisputeWhatsAppText({ companyName: customerProfile?.companyName || "My Business", recon }));
      waBtn.classList.remove("hidden");
    } else {
      waBtn.classList.add("hidden");
    }
  }
  if (badge) {
    badge.className = recon.issueCount > 0 ? "badge badge-suspended" : "badge badge-active";
    badge.textContent = recon.issueCount > 0 ? `${recon.matchPct}% Matched · ${recon.issueCount} Issue(s)` : `100% PO ↔ GRN Matched`;
  }

  kpiEl.innerHTML = `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">PO Value</div><strong>${formatInr(recon.poTotalInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">GRN Received</div><strong style="color:#1D4ED8;">${formatInr(recon.grnTotalInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Approved Payable</div><strong style="color:#15803d;">${formatInr(recon.netPayableApprovedInr)}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Debit Note / Risk</div><strong style="color:#dc2626;">${formatInr(recon.debitNoteAmountInr)}</strong></div>
  `;

  listEl.innerHTML = recon.rows.map((r) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${r.tone === "error" ? "#fecaca" : r.tone === "warn" ? "#fed7aa" : "#bbf7d0"};font-size:12px;">
      <div>
        <strong>${escapeHtml(r.itemName)}</strong> <code style="font-size:11px;">${escapeHtml(r.sku)}</code>
        <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span>
        <div class="small-muted" style="font-size:11px;">PO: ${r.poQty} × ₹${r.poRateInr} (${formatInr(r.poValInr)}) · GRN: ${r.grnQty} × ₹${r.grnRateInr} (${formatInr(r.grnValInr)}) · Action: ${escapeHtml(r.action)}</div>
      </div>
    </div>
  `).join("");
}

$("btn-pgrn-match")?.addEventListener("click", () => {
  const poLines = parsePoOrGrnLinesText($("pgrn-po-lines")?.value || "");
  const grnLines = parsePoOrGrnLinesText($("pgrn-grn-lines")?.value || "");
  if (!poLines.length && !grnLines.length) {
    flashAlert("Enter PO & GRN lines (or tap 'Try Sample PO/GRN') first.", "warn");
    return;
  }
  const recon = reconcilePoToGrn({
    poNo: ($("pgrn-po-no")?.value || "PO-001").trim(),
    grnNo: ($("pgrn-grn-no")?.value || "GRN-001").trim(),
    supplierName: ($("pgrn-supplier")?.value || "Supplier").trim(),
    supplierPhone: ($("pgrn-phone")?.value || "").trim(),
    poLines,
    grnLines
  });
  renderPoGrnReconResult(recon);
  flashAlert(`Matched ${recon.totalLines} PO/GRN line(s) — ${recon.matchPct}% exact match!`, recon.issueCount ? "info" : "ok");
});

$("btn-pgrn-sample")?.addEventListener("click", () => {
  if ($("pgrn-supplier")) $("pgrn-supplier").value = "Bharat Steel & Infra";
  if ($("pgrn-phone")) $("pgrn-phone").value = "9876543210";
  if ($("pgrn-po-lines")) {
    $("pgrn-po-lines").value = [
      "SKU, Item, Qty, Rate",
      "CEM50, OPC 53 Cement 50kg, 100, 380",
      "TMT12, TMT Steel Bar 12mm, 50, 620",
      "PVC2, CPVC Pipe 2inch, 40, 250",
      "WIR15, Copper Wire Coil, 10, 1400"
    ].join("\n");
  }
  if ($("pgrn-grn-lines")) {
    $("pgrn-grn-lines").value = [
      "SKU, Item, Qty, Rate",
      "CEM50, OPC 53 Cement 50kg, 100, 380",
      "TMT12, TMT Steel Bar 12mm, 45, 620",
      "PVC2, CPVC Pipe 2inch, 40, 275",
      "BKT1, Free Promotional Bucket, 5, 120"
    ].join("\n");
  }
  $("btn-pgrn-match")?.click();
});

$("btn-pgrn-csv")?.addEventListener("click", () => {
  if (!lastPoGrnRecon) return;
  const csv = buildPoGrnReconCsv(lastPoGrnRecon);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-PO-GRN-Recon-${lastPoGrnRecon.poNo.replace(/[^A-Za-z0-9_-]/g, "_")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded PO vs GRN Reconciliation CSV!", "ok");
});

// ---- Phase 48B: Smart Salesperson Commission & Incentive Calculator ----
function loadSavedCommissions() {
  try {
    const raw = localStorage.getItem(SALES_COMMISSION_KEY_PREFIX + (activeWorkspaceUid || "local"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCommissions(list) {
  try {
    localStorage.setItem(SALES_COMMISSION_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 100)));
  } catch {}
}

function renderSalesCommissionRoster() {
  const listEl = $("comm-roster-list");
  const badgeEl = $("comm-total-badge");
  const csvBtn = $("btn-comm-csv");
  if (!listEl) return;
  const lang = $("comm-lang")?.value || "en";
  const list = loadSavedCommissions();
  const totalOut = list.reduce((s, x) => s + Number(x.netPayoutInr || 0), 0);
  if (badgeEl) badgeEl.textContent = `Total Payout: ${formatInr(totalOut)} (${list.length} Rep${list.length === 1 ? "" : "s"})`;
  if (csvBtn) csvBtn.classList.toggle("hidden", !list.length);

  if (!list.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">Enter a salesperson\'s target, collected sales &amp; rate above to calculate tiered slab payouts &amp; WhatsApp slips.</div>';
    return;
  }

  listEl.innerHTML = list.slice(0, 10).map((r) => {
    const waUrl = buildWhatsAppUrl(
      r.repPhone,
      buildCommissionSlipWhatsAppText({ companyName: customerProfile?.companyName || "My Business", result: r, lang })
    );
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div>
        <strong>${escapeHtml(r.repName)}</strong> · <strong style="color:#7C3AED;">${formatInr(r.netPayoutInr)}</strong>
        <span class="badge ${r.tone === "ok" ? "badge-active" : "badge-trial"}" style="font-size:10px;">${r.targetAchievementPct}% · ${escapeHtml(r.tierLabel)}</span>
        <div class="small-muted" style="font-size:11px;">Eligible (${escapeHtml(r.basisMode)}): ${formatInr(r.netEligibleSalesInr)} @ ${r.effectiveRatePct}% (${formatInr(r.baseCommissionInr)}) + Bonus ${formatInr(r.acceleratorBonusEarnedInr)}</div>
      </div>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#7C3AED;color:#6d28d9;">💬 WA Rep Slip</a>
    </div>`;
  }).join("");
}

$("btn-comm-add")?.addEventListener("click", () => {
  const name = ($("comm-rep-name")?.value || "").trim();
  if (!name) {
    flashAlert("Enter Salesperson Name to calculate commission.", "warn");
    return;
  }
  const calc = computeSalespersonCommission({
    repName: name,
    repPhone: ($("comm-rep-phone")?.value || "").trim(),
    monthStr: getDefaultIstMonthStr(),
    basisMode: $("comm-basis")?.value || "COLLECTED",
    targetInr: $("comm-target")?.value || 0,
    invoicedSalesInr: $("comm-invoiced")?.value || 0,
    collectedSalesInr: $("comm-collected")?.value || 0,
    returnsInr: $("comm-returns")?.value || 0,
    baseRatePct: $("comm-rate")?.value ?? 2,
    acceleratorBonusInr: $("comm-bonus")?.value ?? 2500
  });
  const list = loadSavedCommissions();
  list.unshift(calc);
  saveCommissions(list);
  if ($("comm-rep-name")) $("comm-rep-name").value = "";
  renderSalesCommissionRoster();
  flashAlert(`Calculated ${formatInr(calc.netPayoutInr)} payout for ${calc.repName} (${calc.targetAchievementPct}% achievement)!`, "ok");
});

$("comm-lang")?.addEventListener("change", renderSalesCommissionRoster);
$("btn-comm-csv")?.addEventListener("click", () => {
  const list = loadSavedCommissions();
  if (!list.length) return;
  const csv = buildCommissionPayoutCsv(list);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-Sales-Commissions-${getDefaultIstMonthStr()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded Salesperson Commission Payroll CSV!", "ok");
});

// ---- Phase 48C: Automated GST HSN/SAC Rate Finder ----
function renderHsnSacFinder() {
  const listEl = $("hsn-results-list");
  const badgeEl = $("hsn-ato-digit-badge");
  const guideEl = $("hsn-ato-guidance");
  if (!listEl) return;

  const res = searchGstHsnSac({
    query: $("hsn-search-input")?.value || "",
    category: $("hsn-cat-filter")?.value || "ALL",
    rateFilter: $("hsn-rate-filter")?.value || "ALL",
    atoCategory: getActiveAtoCategoryKey()
  });

  if (badgeEl) badgeEl.textContent = `${res.minDigitsRequired}-Digit HSN Mandatory (${res.matchCount}/${res.totalDirectoryCount})`;
  if (guideEl) guideEl.textContent = res.digitGuidance;

  if (!res.results.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No matching HSN/SAC code found — try another keyword like <em>rice, cement, steel, mobile, saas, amc, medicine</em> or clear filters.</div>';
    return;
  }

  listEl.innerHTML = res.results.slice(0, 12).map((item) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div style="min-width:0;flex:1;">
        <code style="font-weight:900;color:#1D4ED8;font-size:12.5px;">${escapeHtml(item.code)}</code>
        <span class="badge badge-trial" style="font-size:10px;margin-left:4px;">${escapeHtml(item.type)}</span>
        <span class="badge badge-active" style="font-size:10px;margin-left:4px;">${item.gstRate}% GST${item.cessRate ? ` + ${item.cessRate}% Cess` : ""}</span>
        <div style="font-weight:700;color:#0B1120;margin-top:3px;">${escapeHtml(item.desc)}</div>
        <div class="small-muted" style="font-size:11px;">${escapeHtml(item.category)} · Intra: CGST ${item.cgstRate}% + SGST ${item.sgstRate}% · Inter: IGST ${item.igstRate}%</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" data-copy-hsn="${escapeHtml(item.code)}">📋 Copy ${escapeHtml(item.code)}</button>
    </div>
  `).join("");

  listEl.querySelectorAll("[data-copy-hsn]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.getAttribute("data-copy-hsn") || "";
      try {
        await navigator.clipboard.writeText(code);
        flashAlert(`Copied HSN/SAC code ${code}!`, "ok");
      } catch {
        flashAlert(`HSN/SAC Code: ${code}`, "info");
      }
    });
  });
}

["hsn-search-input", "hsn-cat-filter", "hsn-rate-filter"].forEach((id) => {
  $(id)?.addEventListener("input", renderHsnSacFinder);
  $(id)?.addEventListener("change", renderHsnSacFinder);
});

renderSalesCommissionRoster();
renderHsnSacFinder();

// ===== v49.0 PHASE 49: JOB-WORK & BOM COSTING, PDC / CHEQUE MATURITY TRACKER & MULTI-GSTIN GSTR-1 =====
// ---- Phase 49A: Job-Work & Manufacturing BOM Costing Sheet ----
let lastBomCosting = null;

function renderBomCostingResult(costing) {
  lastBomCosting = costing;
  const badge = $("bom-summary-badge");
  const kpiEl = $("bom-kpi-grid");
  const listEl = $("bom-lines-list");
  const prBtn = $("btn-bom-print");
  const csvBtn = $("btn-bom-csv");
  if (!kpiEl || !listEl) return;

  const hasLines = Array.isArray(costing.lines) && costing.lines.length > 0;
  if (prBtn) prBtn.classList.toggle("hidden", !hasLines);
  if (csvBtn) csvBtn.classList.toggle("hidden", !hasLines);
  if (badge) {
    badge.className = hasLines ? "badge badge-active" : "badge badge-trial";
    badge.textContent = hasLines ? `Unit Cost: ${formatInr(costing.costPerUnitInr)}` : "Add Components";
  }

  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Total Batch Cost</div><strong>${formatInr(costing.totalBatchCostInr)}</strong> <span class="small-muted">(${costing.batchQty} ${escapeHtml(costing.unitLabel)})</span></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Scrap / Wastage Loss</div><strong style="color:#c2410c;">${formatInr(costing.scrapLossBatchInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Cost / Unit</div><strong style="color:#1D4ED8;">${formatInr(costing.costPerUnitInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Suggested Incl. ${costing.gstRate}% GST</div><strong style="color:#15803d;">${formatInr(costing.finalPriceInclGstInr)}</strong></div>
  `;

  if (!hasLines) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No valid BOM lines parsed. Use format: <code>Material, QtyPerUnit, Unit, Rate, Scrap%</code>.</div>';
    return;
  }

  listEl.innerHTML = costing.lines.map((l) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>${escapeHtml(l.material)}</strong> · ${l.qtyPerUnit} ${escapeHtml(l.unit)}/unit (+${l.scrapPct}% scrap → <strong>${l.grossQtyBatch} ${escapeHtml(l.unit)}</strong> batch)</div>
      <div><strong>${formatInr(l.totalCostBatchInr)}</strong> <span class="small-muted">(${formatInr(l.costPerUnitInr)}/u)</span></div>
    </div>
  `).join("") + `<div class="small-muted" style="font-size:11px;padding:4px 2px;">Ex-GST Selling: <strong>${formatInr(costing.recommendedPriceExGstInr)}</strong> · Profit/Unit: <strong>${formatInr(costing.profitPerUnitInr)}</strong> (${costing.targetMarginPct}% margin / ${costing.markupPct}% markup) · Batch Profit: <strong>${formatInr(costing.totalBatchProfitInr)}</strong></div>`;
}

$("btn-bom-calc")?.addEventListener("click", () => {
  const components = parseBomComponentsText($("bom-lines-input")?.value || "");
  if (!components.length) {
    flashAlert("Enter BOM component lines (or tap 'Load Sample BOM') first.", "warn");
    return;
  }
  const prodTitle = ($("bom-product")?.value || "Finished Product").trim();
  const skuSlug = prodTitle.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "FG-001";
  const costing = computeBomJobWorkCosting({
    productName: prodTitle,
    skuCode: skuSlug,
    batchQty: $("bom-batch-qty")?.value || 1,
    unitLabel: ($("bom-unit")?.value || "NOS").trim(),
    components,
    jobWorkChargesInr: $("bom-jobwork")?.value || 0,
    packagingPerUnitInr: $("bom-pack")?.value || 0,
    overheadPct: $("bom-overhead")?.value || 0,
    targetMarginPct: $("bom-margin")?.value ?? 20,
    gstRate: $("bom-gst")?.value ?? 18
  });
  renderBomCostingResult(costing);
  flashAlert(`Calculated unit cost ${formatInr(costing.costPerUnitInr)} (suggested ${formatInr(costing.finalPriceInclGstInr)} incl. GST)!`, "ok");
});

$("btn-bom-sample")?.addEventListener("click", () => {
  if ($("bom-product")) $("bom-product").value = "Artisan Almond Cookies 250g";
  if ($("bom-batch-qty")) $("bom-batch-qty").value = "100";
  if ($("bom-unit")) $("bom-unit").value = "PKT";
  if ($("bom-jobwork")) $("bom-jobwork").value = "1500";
  if ($("bom-pack")) $("bom-pack").value = "8";
  if ($("bom-overhead")) $("bom-overhead").value = "10";
  if ($("bom-margin")) $("bom-margin").value = "25";
  if ($("bom-lines-input")) {
    $("bom-lines-input").value = [
      "Material, QtyPerUnit, Unit, Rate, Scrap%",
      "Whole-Wheat Flour, 0.14, KG, 45, 2",
      "Cultured Butter, 0.08, KG, 520, 1",
      "California Almonds, 0.05, KG, 860, 4",
      "Organic Jaggery Sugar, 0.06, KG, 95, 1"
    ].join("\n");
  }
  $("btn-bom-calc")?.click();
});

$("btn-bom-print")?.addEventListener("click", () => {
  if (!lastBomCosting) return;
  printHtmlViaHiddenIframe(buildBomCostingPrintableHtml({
    companyName: customerProfile?.companyName || "My Business",
    costing: lastBomCosting
  }));
});

$("btn-bom-csv")?.addEventListener("click", () => {
  if (!lastBomCosting) return;
  const csv = buildBomCostingCsv(lastBomCosting);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-BOM-Costing-${lastBomCosting.skuCode}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded BOM & Job-Work Costing CSV!", "ok");
});

// ---- Phase 49B: Automated PDC / Cheque Maturity Tracker ----
if ($("pdc-date") && !$("pdc-date").value) {
  $("pdc-date").value = addCalendarDaysIso(new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10), 2);
}

function getPdcStorageKey() {
  return PDC_REGISTRY_KEY_PREFIX + (activeWorkspaceUid || "local");
}

function loadSavedPdcs() {
  try {
    const raw = localStorage.getItem(getPdcStorageKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePdcs(list) {
  try {
    localStorage.setItem(getPdcStorageKey(), JSON.stringify(list.slice(0, 200)));
  } catch {}
}

let lastPdcEval = null;

function renderPdcTrackerList() {
  const listEl = $("pdc-list");
  const kpiEl = $("pdc-kpi-grid");
  const badgeEl = $("pdc-status-badge");
  const csvBtn = $("btn-pdc-csv");
  if (!listEl || !kpiEl) return;

  const ev = evaluatePdcMaturityTracker(loadSavedPdcs());
  lastPdcEval = ev;
  if (csvBtn) csvBtn.classList.toggle("hidden", !ev.rows.length);
  if (badgeEl) {
    badgeEl.className = ev.bouncedInr > 0 ? "badge badge-suspended" : ev.actionCount > 0 ? "badge badge-trial" : "badge badge-active";
    badgeEl.textContent = ev.totalCount ? `${ev.totalCount} PDCs · ${ev.actionCount} Action Due` : "0 PDCs Tracked";
  }

  kpiEl.innerHTML = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Inward Pending</div><strong style="color:#15803d;">${formatInr(ev.inwardPendingInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Outward Pending</div><strong style="color:#c2410c;">${formatInr(ev.outwardPendingInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Due ≤ 7 Days</div><strong style="color:#1D4ED8;">${formatInr(ev.dueWithin7dInr)}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Bounced</div><strong style="color:#dc2626;">${formatInr(ev.bouncedInr)}</strong></div>
  `;

  if (!ev.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No post-dated cheques tracked yet. Add a cheque above or tap <strong>Load Sample PDCs</strong>.</div>';
    return;
  }

  listEl.innerHTML = ev.rows.slice(0, 12).map((c) => {
    const waUrl = buildWhatsAppUrl(c.partyPhone, buildPdcReminderWhatsAppText({ companyName: customerProfile?.companyName || "My Business", cheque: c }));
    const openActions = c.status === "PENDING" || c.status === "DEPOSITED";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${c.tone === "error" ? "#fecaca" : c.tone === "warn" ? "#fed7aa" : "#e2e8f0"};font-size:12px;">
      <div>
        <strong>${escapeHtml(c.partyName)}</strong> · <code>#${escapeHtml(c.chequeNo)}</code> (${escapeHtml(c.bankName)})
        <span class="badge ${c.tone === "error" ? "badge-suspended" : c.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(c.label)}</span>
        <div class="small-muted" style="font-size:11px;">${escapeHtml(c.direction)} · <strong>${formatInr(c.amountInr)}</strong> · Date: ${escapeHtml(c.chequeDate)} · 90d Stale: ${escapeHtml(c.staleDate)}</div>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        ${c.status === "PENDING" ? `<button type="button" class="btn btn-outline btn-sm" data-pdc-act="DEPOSITED" data-pdc-id="${escapeHtml(c.id)}">🏦 Deposited</button>` : ""}
        ${openActions ? `<button type="button" class="btn btn-outline btn-sm" data-pdc-act="CLEARED" data-pdc-id="${escapeHtml(c.id)}">✔ Cleared</button>` : ""}
        ${openActions ? `<button type="button" class="btn btn-outline btn-sm" style="border-color:#dc2626;color:#b91c1c;" data-pdc-act="BOUNCED" data-pdc-id="${escapeHtml(c.id)}">✖ Bounced</button>` : ""}
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA</a>
      </div>
    </div>`;
  }).join("");

  listEl.querySelectorAll("[data-pdc-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.getAttribute("data-pdc-id");
      const nextStatus = btn.getAttribute("data-pdc-act");
      const updated = loadSavedPdcs().map((x) => (x.id === pid ? { ...x, status: nextStatus } : x));
      savePdcs(updated);
      renderPdcTrackerList();
      flashAlert(`Updated PDC status to ${nextStatus}!`, nextStatus === "BOUNCED" ? "warn" : "ok");
    });
  });
}

$("btn-pdc-add")?.addEventListener("click", () => {
  const partyName = ($("pdc-party")?.value || "").trim();
  const chequeNo = ($("pdc-no")?.value || "").trim();
  const amountInr = Math.max(1, Number($("pdc-amount")?.value || 0));
  if (!partyName || !chequeNo) {
    flashAlert("Enter Party Name and Cheque Number.", "warn");
    return;
  }
  const list = loadSavedPdcs();
  list.unshift({
    id: `pdc_${Date.now().toString(36)}`,
    direction: $("pdc-direction")?.value || "RECEIVED",
    status: "PENDING",
    partyName,
    partyPhone: ($("pdc-phone")?.value || "").trim(),
    bankName: ($("pdc-bank")?.value || "Bank").trim(),
    chequeNo,
    chequeDate: $("pdc-date")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
    amountInr,
    invoiceRef: ($("pdc-ref")?.value || "").trim()
  });
  savePdcs(list);
  if ($("pdc-party")) $("pdc-party").value = "";
  if ($("pdc-no")) $("pdc-no").value = "";
  renderPdcTrackerList();
  flashAlert(`Added PDC #${chequeNo} (${formatInr(amountInr)}) to maturity tracker!`, "ok");
});

$("btn-pdc-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const sample = [
    { id: "pdc_s1", direction: "RECEIVED", status: "PENDING", partyName: "Kaveri Distributors", partyPhone: "9876543210", bankName: "HDFC Bank", chequeNo: "402819", chequeDate: addCalendarDaysIso(today, 0), amountInr: 45000, invoiceRef: "INV-201" },
    { id: "pdc_s2", direction: "RECEIVED", status: "PENDING", partyName: "Metro Mart", partyPhone: "9876500001", bankName: "ICICI Bank", chequeNo: "881032", chequeDate: addCalendarDaysIso(today, 2), amountInr: 28000, invoiceRef: "INV-214" },
    { id: "pdc_s3", direction: "ISSUED", status: "PENDING", partyName: "Bharat Steel Traders", partyPhone: "9876500002", bankName: "SBI Current", chequeNo: "110544", chequeDate: addCalendarDaysIso(today, 6), amountInr: 62000, invoiceRef: "PO-88" },
    { id: "pdc_s4", direction: "RECEIVED", status: "BOUNCED", partyName: "Sri Laxmi Agencies", partyPhone: "9876500003", bankName: "Axis Bank", chequeNo: "559201", chequeDate: addCalendarDaysIso(today, -12), amountInr: 18500, invoiceRef: "INV-175" }
  ];
  savePdcs(sample);
  renderPdcTrackerList();
  flashAlert("Loaded 4 sample PDCs (Maturing Today, 2d, Outward 6d, Bounced Sec 138)!", "info");
});

$("btn-pdc-csv")?.addEventListener("click", () => {
  if (!lastPdcEval) return;
  const csv = buildPdcRegisterCsv(lastPdcEval);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-PDC-Register-${getDefaultIstMonthStr()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded PDC / Cheque Maturity Register CSV!", "ok");
});

// ---- Phase 49C: Multi-GSTIN Consolidated GSTR-1 Export ----
if ($("mgst-month") && !$("mgst-month").value) {
  $("mgst-month").value = getDefaultIstMonthStr();
}

function loadSavedBranchGstins() {
  try {
    const raw = localStorage.getItem(MULTI_GSTIN_PROFILES_KEY_PREFIX + (activeWorkspaceUid || "local"));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveBranchGstins(list) {
  try {
    localStorage.setItem(MULTI_GSTIN_PROFILES_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 30)));
  } catch {}
}

function renderMultiGstinBranchChips() {
  const el = $("mgst-branches-chips");
  if (!el) return;
  const branches = loadSavedBranchGstins();
  el.textContent = branches.length
    ? `Saved: ${branches.map((b) => `${b.label || b.gstin.slice(0, 2)} (${b.gstin})`).join(" · ")}`
    : "No branch GSTINs saved yet.";
}

$("btn-mgst-add-branch")?.addEventListener("click", () => {
  const g = ($("mgst-add-gstin")?.value || "").trim().toUpperCase();
  const label = ($("mgst-add-label")?.value || "").trim();
  if (!isStrictValidGstin(g)) {
    flashAlert("Enter a valid 15-character Indian GSTIN (e.g., 29AABCB1234F1Z5).", "warn");
    return;
  }
  const list = loadSavedBranchGstins().filter((x) => x.gstin !== g);
  list.push({ gstin: g, label: label || `State ${g.slice(0, 2)}` });
  saveBranchGstins(list);
  if ($("mgst-add-gstin")) $("mgst-add-gstin").value = "";
  if ($("mgst-add-label")) $("mgst-add-label").value = "";
  renderMultiGstinBranchChips();
  flashAlert(`Saved Branch GSTIN ${g}!`, "ok");
});

let lastMultiGstinGstr1 = null;

function renderMultiGstinResult(cons) {
  lastMultiGstinGstr1 = cons;
  const badge = $("mgst-summary-badge");
  const kpiEl = $("mgst-kpi-grid");
  const listEl = $("mgst-branches-list");
  const csvBtn = $("btn-mgst-csv");
  const jsonBtn = $("btn-mgst-json");
  if (!kpiEl || !listEl) return;

  const hasBranches = cons.branchSummaries.length > 0;
  if (csvBtn) csvBtn.classList.toggle("hidden", !hasBranches);
  if (jsonBtn) jsonBtn.classList.toggle("hidden", !hasBranches);
  if (badge) {
    badge.className = cons.invalidCount > 0 ? "badge badge-trial" : hasBranches ? "badge badge-active" : "badge badge-trial";
    badge.textContent = hasBranches ? `${cons.gstinCount} GSTIN(s) · FP ${cons.returnPeriodFp}` : "No Valid Vouchers";
  }

  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Group Taxable</div><strong>${formatInr(cons.totalTaxableInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Total IGST / C+S</div><strong style="color:#1D4ED8;">${formatInr(cons.totalIgstInr)} / ${formatInr(cons.totalCgstInr + cons.totalSgstInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Inter-Branch (Same PAN)</div><strong style="color:#c2410c;">${cons.interBranchTransferCount} (${formatInr(cons.interBranchValueInr)})</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Group Gross Outward</div><strong style="color:#15803d;">${formatInr(cons.grandTotalInr)}</strong></div>
  `;

  listEl.innerHTML = cons.branchSummaries.map((b) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div>
        <code style="font-weight:900;color:#1D4ED8;">${escapeHtml(b.gstin)}</code> <span class="badge badge-trial" style="font-size:10px;">State ${escapeHtml(b.stateCode)}</span>
        <div class="small-muted" style="font-size:11px;">B2B: ${b.b2bCount} · B2CL: ${b.b2clCount} · B2CS: ${b.b2csCount}${b.interBranchCount ? ` · Inter-Branch: ${b.interBranchCount}` : ""} · Tax: IGST ${formatInr(b.igstInr)}, CGST ${formatInr(b.cgstInr)}, SGST ${formatInr(b.sgstInr)}</div>
      </div>
      <strong>${formatInr(b.totalValueInr)}</strong>
    </div>
  `).join("") + (cons.invalidCount ? `<div class="small-muted" style="color:#b45309;font-size:11.5px;">Skipped ${cons.invalidCount} row(s) with invalid branch GSTIN.</div>` : "");
}

$("btn-mgst-consolidate")?.addEventListener("click", () => {
  const vouchers = parseMultiGstinVouchersText($("mgst-vouchers-input")?.value || "");
  if (!vouchers.length) {
    flashAlert("Paste multi-branch sales lines (or tap 'Try 2-Branch Sample') first.", "warn");
    return;
  }
  const cons = buildMultiGstinConsolidatedGstr1({
    monthStr: ($("mgst-month")?.value || getDefaultIstMonthStr()).trim(),
    legalName: customerProfile?.companyName || "FlowVerse Group",
    branchGstins: loadSavedBranchGstins(),
    vouchers
  });
  renderMultiGstinResult(cons);
  flashAlert(`Consolidated ${cons.gstinCount} GSTIN(s) for FP ${cons.returnPeriodFp}!`, "ok");
});

$("btn-mgst-sample")?.addEventListener("click", () => {
  const mStr = ($("mgst-month")?.value || getDefaultIstMonthStr()).trim();
  if ($("mgst-vouchers-input")) {
    $("mgst-vouchers-input").value = [
      "BranchGSTIN, InvoiceNo, Date, BuyerGSTIN, BuyerName, POS, Taxable, GstRate, HSN",
      `29AABCB1234F1Z5, KA/26/001, ${mStr}-05, 29AACCM5678K1Z2, Bengaluru Retail, 29, 100000, 18, 998314`,
      `29AABCB1234F1Z5, KA/26/002, ${mStr}-08, 27AABCB1234F1Z9, Mumbai Sister Branch, 27, 80000, 18, 998314`,
      `27AABCB1234F1Z9, MH/26/011, ${mStr}-12, , Walk-In Interstate, 29, 120000, 18, 847130`,
      `27AABCB1234F1Z9, MH/26/012, ${mStr}-18, , Local Retail B2CS, 27, 40000, 12, 190531`
    ].join("\n");
  }
  $("btn-mgst-consolidate")?.click();
});

$("btn-mgst-csv")?.addEventListener("click", () => {
  if (!lastMultiGstinGstr1) return;
  const csv = buildMultiGstinGstr1Csv(lastMultiGstinGstr1);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-MultiGSTIN-GSTR1-${lastMultiGstinGstr1.returnPeriodFp}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded Multi-GSTIN Group Consolidated GSTR-1 CSV!", "ok");
});

$("btn-mgst-json")?.addEventListener("click", () => {
  if (!lastMultiGstinGstr1) return;
  const blob = new Blob([JSON.stringify(lastMultiGstinGstr1.perGstinPayloads, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FlowVerse-MultiGSTIN-GSTR1-${lastMultiGstinGstr1.returnPeriodFp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flashAlert("Downloaded per-GSTIN GSTR-1 JSON bundle!", "ok");
});

renderPdcTrackerList();
renderMultiGstinBranchChips();

// ===== v50.0 MEGA-RELEASE CONTROLLERS (PHASES 50, 51 & 52) =====
function downloadCsvBlob(filename, csvText) {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---- Phase 50A: Fixed-Asset & Depreciation Register ----
let lastFaRegister = null;
function loadFixedAssets() {
  try { return JSON.parse(localStorage.getItem(FIXED_ASSETS_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveFixedAssets(list) {
  try { localStorage.setItem(FIXED_ASSETS_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}

$("fa-block")?.addEventListener("change", () => {
  const meta = FIXED_ASSET_BLOCKS[$("fa-block")?.value || "PLANT_MACHINERY"];
  if (meta && $("fa-rate")) $("fa-rate").value = String(meta.defaultRatePct);
});

function renderFixedAssetRegister() {
  const listEl = $("fa-list");
  const kpiEl = $("fa-kpi-grid");
  const badge = $("fa-summary-badge");
  const csvBtn = $("btn-fa-csv");
  if (!listEl || !kpiEl) return;
  const reg = computeFixedAssetRegister({ assets: loadFixedAssets() });
  lastFaRegister = reg;
  if (csvBtn) csvBtn.classList.toggle("hidden", !reg.rows.length);
  if (badge) badge.textContent = `${reg.assetCount} Asset${reg.assetCount === 1 ? "" : "s"}`;
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Original Cost</div><strong>${formatInr(reg.totalCostInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">FY Depreciation</div><strong style="color:#c2410c;">${formatInr(reg.totalDepreciationInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Closing WDV</div><strong style="color:#1D4ED8;">${formatInr(reg.totalClosingWdvInr)}</strong></div>
  `;
  if (!reg.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No fixed assets logged yet. Add computers, vehicles, or machinery above or tap <strong>Sample Assets</strong>.</div>';
    return;
  }
  listEl.innerHTML = reg.rows.slice(0, 10).map((r) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>${escapeHtml(r.assetName)}</strong> <code>${escapeHtml(r.assetTag)}</code> <span class="badge badge-trial" style="font-size:10px;">${escapeHtml(r.method)} ${r.ratePct}%${r.halfYearApplied ? " · Half-Yr" : ""}</span><div class="small-muted" style="font-size:11px;">Put to use: ${escapeHtml(r.putToUseDate)} · Cost: ${formatInr(r.costInr)} · Dep: <strong>${formatInr(r.depreciationInr)}</strong></div></div>
      <strong>WDV ${formatInr(r.closingWdvInr)}</strong>
    </div>
  `).join("");
}

$("btn-fa-add")?.addEventListener("click", () => {
  const name = ($("fa-name")?.value || "").trim();
  const cost = Math.max(1, Number($("fa-cost")?.value || 0));
  if (!name) { flashAlert("Enter Asset Name first.", "warn"); return; }
  const list = loadFixedAssets();
  list.unshift({
    id: `fa_${Date.now().toString(36)}`,
    assetName: name,
    blockId: $("fa-block")?.value || "PLANT_MACHINERY",
    method: $("fa-method")?.value || "WDV",
    putToUseDate: $("fa-date")?.value || "2026-04-15",
    costInr: cost,
    ratePct: Number($("fa-rate")?.value ?? 15)
  });
  saveFixedAssets(list);
  if ($("fa-name")) $("fa-name").value = "";
  renderFixedAssetRegister();
  flashAlert(`Added ${name} to Fixed-Asset Register!`, "ok");
});
$("btn-fa-sample")?.addEventListener("click", () => {
  saveFixedAssets([
    { id: "fa_s1", assetTag: "FA-001", assetName: "Billing Laptops & Barcode Scanners", blockId: "COMPUTERS_IT", method: "WDV", putToUseDate: "2026-05-10", costInr: 180000, ratePct: 40 },
    { id: "fa_s2", assetTag: "FA-002", assetName: "Delivery Van (Bolero Pik-Up)", blockId: "VEHICLES_MOTOR", method: "WDV", putToUseDate: "2026-11-20", costInr: 840000, ratePct: 15 },
    { id: "fa_s3", assetTag: "FA-003", assetName: "Warehouse Pallet Racks", blockId: "FURNITURE_FIX", method: "SLM", putToUseDate: "2026-04-01", costInr: 300000, salvageInr: 30000, ratePct: 10 }
  ]);
  renderFixedAssetRegister();
  flashAlert("Loaded 3 sample Fixed Assets (Full-Year IT WDV, <180d Half-Year WDV & SLM)!", "info");
});
$("btn-fa-csv")?.addEventListener("click", () => {
  if (!lastFaRegister) return;
  downloadCsvBlob(`FlowVerse-Fixed-Assets-${getDefaultIstMonthStr()}.csv`, buildFixedAssetRegisterCsv(lastFaRegister));
  flashAlert("Downloaded Fixed-Asset Register CSV!", "ok");
});

// ---- Phase 50B: Automated TDS Deduction & Challan 281 Tracker ----
if ($("tds-date") && !$("tds-date").value) $("tds-date").value = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
let lastTdsEval = null;
function loadTdsEntries() {
  try { return JSON.parse(localStorage.getItem(TDS_LEDGER_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveTdsEntries(list) {
  try { localStorage.setItem(TDS_LEDGER_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 200))); } catch {}
}

function renderTdsTracker() {
  const listEl = $("tds-list");
  const kpiEl = $("tds-kpi-grid");
  const badge = $("tds-status-badge");
  const csvBtn = $("btn-tds-csv");
  if (!listEl || !kpiEl) return;
  const ev = evaluateTdsDeductionEntries(loadTdsEntries());
  lastTdsEval = ev;
  if (csvBtn) csvBtn.classList.toggle("hidden", !ev.rows.length);
  if (badge) {
    badge.className = ev.overdueChallanCount > 0 || ev.sec206aaAlertCount > 0 ? "badge badge-suspended" : "badge badge-active";
    badge.textContent = `${ev.entryCount} Entries · Pending ${formatInr(ev.totalPendingInr)}`;
  }
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Total TDS</div><strong>${formatInr(ev.totalTdsPayableInr)}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Pending Challan 281</div><strong style="color:#dc2626;">${formatInr(ev.totalPendingInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Deposited</div><strong style="color:#15803d;">${formatInr(ev.totalDepositedInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Sec 206AA (20%) Alerts</div><strong style="color:#c2410c;">${ev.sec206aaAlertCount}</strong></div>
  `;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No TDS deductions logged yet. Record a 194C/194J/194I payment above or tap <strong>Sample TDS Entries</strong>.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.slice(0, 10).map((r) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${r.tone === "error" ? "#fecaca" : r.sec206aaApplied ? "#fed7aa" : "#e2e8f0"};font-size:12px;">
      <div><strong>${escapeHtml(r.partyName)}</strong> · <code>${escapeHtml(r.section)}</code> @ <strong>${r.effectiveRatePct}%</strong> ${r.sec206aaApplied ? '<span class="badge badge-suspended" style="font-size:10px;">206AA Missing PAN</span>' : ""} <span class="badge ${r.stage === "DEPOSITED" ? "badge-active" : r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.stage)}</span>
      <div class="small-muted" style="font-size:11px;">Gross: ${formatInr(r.grossAmountInr)} · TDS: <strong>${formatInr(r.tdsAmountInr)}</strong> · Net Pay: ${formatInr(r.netPayableToPartyInr)} · Challan Due: ${escapeHtml(r.challanDueDate)}</div></div>
      ${r.status !== "DEPOSITED" && r.thresholdCrossed ? `<button type="button" class="btn btn-outline btn-sm" data-tds-dep="${escapeHtml(r.id)}">✔ Mark Deposited</button>` : ""}
    </div>
  `).join("");
  listEl.querySelectorAll("[data-tds-dep]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-tds-dep");
      saveTdsEntries(loadTdsEntries().map((x) => (x.id === id ? { ...x, status: "DEPOSITED", challanNo: `CH281-${Date.now().toString().slice(-5)}` } : x)));
      renderTdsTracker();
      flashAlert("Marked TDS Challan 281 as DEPOSITED!", "ok");
    });
  });
}

$("btn-tds-add")?.addEventListener("click", () => {
  const partyName = ($("tds-party")?.value || "").trim();
  const grossAmountInr = Math.max(1, Number($("tds-amount")?.value || 0));
  if (!partyName) { flashAlert("Enter Vendor / Deductee Name.", "warn"); return; }
  const pan = ($("tds-pan")?.value || "").trim().toUpperCase();
  const list = loadTdsEntries();
  list.unshift({
    id: `tds_${Date.now().toString(36)}`,
    partyName,
    deducteePan: isStrictValidPan(pan) ? pan : "",
    sectionKey: $("tds-section")?.value || "194C_CO",
    grossAmountInr,
    deductionDate: $("tds-date")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
    invoiceRef: ($("tds-inv")?.value || "").trim(),
    status: "PENDING"
  });
  saveTdsEntries(list);
  if ($("tds-party")) $("tds-party").value = "";
  renderTdsTracker();
  flashAlert(`Recorded TDS entry for ${partyName}${!isStrictValidPan(pan) ? " (Sec 206AA 20% rate applied — PAN missing)" : ""}!`, "ok");
});
$("btn-tds-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  saveTdsEntries([
    { id: "tds_s1", partyName: "VRL Freight Carriers", deducteePan: "AAACV1234F", sectionKey: "194C_CO", grossAmountInr: 85000, deductionDate: today, invoiceRef: "FR-109", status: "PENDING" },
    { id: "tds_s2", partyName: "Mehta & Co Chartered Accountants", deducteePan: "ABCFM5678K", sectionKey: "194J_PROF", grossAmountInr: 45000, deductionDate: today, invoiceRef: "CA-22", status: "PENDING" },
    { id: "tds_s3", partyName: "Unregistered Repair Contractor", deducteePan: "", sectionKey: "194C_IND", grossAmountInr: 40000, deductionDate: today, invoiceRef: "REP-08", status: "PENDING" }
  ]);
  renderTdsTracker();
  flashAlert("Loaded 3 sample TDS entries (194C 2%, 194J 10% & Sec 206AA 20% missing PAN)!", "info");
});
$("btn-tds-csv")?.addEventListener("click", () => {
  if (!lastTdsEval) return;
  downloadCsvBlob(`FlowVerse-TDS-26Q-${getDefaultIstMonthStr()}.csv`, buildTdsForm26qCsv(lastTdsEval));
  flashAlert("Downloaded Form 26Q TDS Summary CSV!", "ok");
});

// ---- Phase 50C: Smart Quote-to-Invoice Conversion Hub ----
if ($("qti-valid") && !$("qti-valid").value) $("qti-valid").value = addCalendarDaysIso(new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10), 15);
function loadQuotesHub() {
  try { return JSON.parse(localStorage.getItem(QUOTES_HUB_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveQuotesHub(list) {
  try { localStorage.setItem(QUOTES_HUB_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}

function renderQuotesHub() {
  const listEl = $("qti-list");
  const kpiEl = $("qti-kpi-grid");
  const badge = $("qti-summary-badge");
  if (!listEl || !kpiEl) return;
  const ev = evaluateQuotesHub(loadQuotesHub());
  if (badge) badge.textContent = `${ev.openCount} Open · ${ev.conversionRatePct}% Won`;
  kpiEl.innerHTML = `
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Open Pipeline</div><strong style="color:#1D4ED8;">${formatInr(ev.openPipelineInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Converted Invoices</div><strong style="color:#15803d;">${formatInr(ev.convertedValueInr)}</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Win Rate</div><strong>${ev.conversionRatePct}%</strong> (${ev.convertedCount}/${ev.totalCount})</div>
  `;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No quotations saved yet. Create a quotation above or tap <strong>Sample Quotes</strong> to test 1-tap GST Invoice conversion.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.slice(0, 10).map((q) => {
    const waUrl = buildWhatsAppUrl(q.customerPhone, `Namaste ${q.customerName}, sharing Quotation *${q.quoteNo}* from *${customerProfile?.companyName || "Business"}* for ${q.itemSummary}: *${formatInr(q.grossInr)}* (incl. ${q.gstRate}% GST, valid till ${q.validUntil}). Reply YES to confirm!`);
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>${escapeHtml(q.quoteNo)}</strong> · ${escapeHtml(q.customerName)} <span class="badge ${q.status === "CONVERTED" ? "badge-active" : q.status === "EXPIRED" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(q.status)}</span>
      <div class="small-muted" style="font-size:11px;">${escapeHtml(q.itemSummary)} · <strong>${formatInr(q.grossInr)}</strong> · Valid till ${escapeHtml(q.validUntil)}${q.convertedInvoiceNo ? ` · Inv: <code>${escapeHtml(q.convertedInvoiceNo)}</code>` : ""}</div></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        ${q.status !== "CONVERTED" ? `<button type="button" class="btn btn-primary btn-sm" data-qti-conv="${escapeHtml(q.id)}">🧾 Convert to Invoice</button>` : ""}
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA</a>
      </div>
    </div>`;
  }).join("");
  listEl.querySelectorAll("[data-qti-conv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const qid = btn.getAttribute("data-qti-conv");
      const all = loadQuotesHub();
      const idx = all.findIndex((x) => x.id === qid);
      if (idx < 0) return;
      const conv = convertQuoteToTaxInvoice({
        quote: all[idx],
        sellerStateCode: customerProfile?.gstStateCode || "29",
        invoiceSeq: all.filter((x) => x.status === "CONVERTED").length + 1
      });
      all[idx] = conv.updatedQuote;
      saveQuotesHub(all);
      renderQuotesHub();
      printHtmlViaHiddenIframe(buildConvertedQuoteInvoiceHtml({
        companyName: customerProfile?.companyName || "My Business",
        sellerGstin: customerProfile?.gstin || "",
        invoice: conv.invoice
      }));
      flashAlert(`Converted ${conv.invoice.sourceQuoteNo} → Tax Invoice ${conv.invoice.invoiceNo} (${formatInr(conv.invoice.grandTotalInr)})!`, "ok");
    });
  });
}

$("btn-qti-add")?.addEventListener("click", () => {
  const customerName = ($("qti-customer")?.value || "").trim();
  const taxableInr = Math.max(1, Number($("qti-taxable")?.value || 0));
  if (!customerName) { flashAlert("Enter Customer Name for quotation.", "warn"); return; }
  const all = loadQuotesHub();
  all.unshift({
    id: `qt_${Date.now().toString(36)}`,
    quoteNo: `QT-${String(all.length + 101)}`,
    customerName,
    customerPhone: ($("qti-phone")?.value || "").trim(),
    customerGstin: ($("qti-gstin")?.value || "").trim().toUpperCase(),
    itemSummary: ($("qti-desc")?.value || "Goods / Services Supply").trim(),
    taxableInr,
    gstRate: Number($("qti-gst")?.value ?? 18),
    validUntil: $("qti-valid")?.value || addCalendarDaysIso(new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10), 15),
    status: "OPEN"
  });
  saveQuotesHub(all);
  if ($("qti-customer")) $("qti-customer").value = "";
  renderQuotesHub();
  flashAlert(`Saved quotation for ${customerName}!`, "ok");
});
$("btn-qti-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  saveQuotesHub([
    { id: "qt_s1", quoteNo: "QT-101", customerName: "Horizon Infra Pvt Ltd", customerPhone: "9876543210", customerGstin: "27AACCM5678K1Z2", itemSummary: "TMT Steel & Cement Supply", taxableInr: 120000, gstRate: 18, validUntil: addCalendarDaysIso(today, 10), status: "OPEN" },
    { id: "qt_s2", quoteNo: "QT-102", customerName: "Kaveri Retail Chain", customerPhone: "9876500001", customerGstin: "29AABCB1234F1Z5", itemSummary: "Monthly FMCG Assortment", taxableInr: 65000, gstRate: 12, validUntil: addCalendarDaysIso(today, 5), status: "OPEN" }
  ]);
  renderQuotesHub();
  flashAlert("Loaded 2 sample GST quotations — tap 'Convert to Invoice' to test 1-tap billing!", "info");
});

// ---- Phase 51A: Delivery Proof (POD) & Transport LR / Bilty Tracker ----
if ($("pod-eta") && !$("pod-eta").value) $("pod-eta").value = addCalendarDaysIso(new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10), 3);
function loadPodLrs() {
  try { return JSON.parse(localStorage.getItem(POD_LR_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function savePodLrs(list) {
  try { localStorage.setItem(POD_LR_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}

function renderPodLrList() {
  const listEl = $("pod-list");
  const kpiEl = $("pod-kpi-grid");
  const badge = $("pod-status-badge");
  if (!listEl || !kpiEl) return;
  const ev = evaluatePodLrDispatches(loadPodLrs());
  if (badge) {
    badge.className = ev.delayedCount > 0 || ev.shortDamageCount > 0 ? "badge badge-suspended" : "badge badge-active";
    badge.textContent = `${ev.inTransitCount} In Transit · ${ev.deliveredCount} PODs`;
  }
  kpiEl.innerHTML = `
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">In Transit</div><strong style="color:#1D4ED8;">${ev.inTransitCount}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Delayed / Issues</div><strong style="color:#dc2626;">${ev.delayedCount + ev.shortDamageCount}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">POD Delivered</div><strong style="color:#15803d;">${ev.deliveredCount}</strong></div>
  `;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No LR / Bilty dispatches logged yet. Add a shipment above or tap <strong>Sample Dispatches</strong>.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.slice(0, 10).map((d) => {
    const waUrl = buildWhatsAppUrl(d.customerPhone, buildPodWhatsAppNotice({ companyName: customerProfile?.companyName || "Business", dispatch: d }));
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${d.tone === "error" ? "#fecaca" : "#e2e8f0"};font-size:12px;">
      <div><strong>${escapeHtml(d.lrNumber)}</strong> · ${escapeHtml(d.customerName)} <span class="badge ${d.tone === "ok" ? "badge-active" : d.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(d.badge)}</span>
      <div class="small-muted" style="font-size:11px;">${escapeHtml(d.transporterName)} ${d.vehicleNo ? `(${escapeHtml(d.vehicleNo)})` : ""} · ${d.packagesCount} pkg · Inv: ${escapeHtml(d.invoiceNo || "—")} · ETA: ${escapeHtml(d.expectedDeliveryDate)}</div></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        ${d.status === "IN_TRANSIT" ? `<button type="button" class="btn btn-primary btn-sm" data-pod-act="DELIVERED" data-pod-id="${escapeHtml(d.id)}">✔ Confirm POD</button>` : ""}
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA LR</a>
      </div>
    </div>`;
  }).join("");
  listEl.querySelectorAll("[data-pod-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-pod-id");
      const act = btn.getAttribute("data-pod-act");
      const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
      savePodLrs(loadPodLrs().map((x) => (x.id === id ? { ...x, status: act, podReceivedAt: today } : x)));
      renderPodLrList();
      flashAlert(`Updated shipment POD status to ${act}!`, "ok");
    });
  });
}

$("btn-pod-add")?.addEventListener("click", () => {
  const lrNumber = ($("pod-lr")?.value || "").trim().toUpperCase();
  const customerName = ($("pod-cust")?.value || "").trim();
  if (!lrNumber || !customerName) { flashAlert("Enter LR/Bilty Number and Consignee Name.", "warn"); return; }
  const all = loadPodLrs();
  all.unshift({
    id: `lr_${Date.now().toString(36)}`,
    lrNumber,
    invoiceNo: ($("pod-inv")?.value || "").trim(),
    customerName,
    customerPhone: ($("pod-phone")?.value || "").trim(),
    transporterName: ($("pod-trans")?.value || "Transporter").trim(),
    vehicleNo: ($("pod-veh")?.value || "").trim().toUpperCase(),
    packagesCount: Math.max(1, Number($("pod-pkgs")?.value || 1)),
    expectedDeliveryDate: $("pod-eta")?.value || addCalendarDaysIso(new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10), 3),
    status: "IN_TRANSIT"
  });
  savePodLrs(all);
  if ($("pod-lr")) $("pod-lr").value = "";
  renderPodLrList();
  flashAlert(`Logged LR ${lrNumber} for ${customerName}!`, "ok");
});
$("btn-pod-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  savePodLrs([
    { id: "lr_s1", lrNumber: "LR-26-8841", invoiceNo: "INV-902", customerName: "Shree Ganesh Mart", customerPhone: "9876543210", transporterName: "VRL Logistics", vehicleNo: "KA01AB1234", packagesCount: 8, expectedDeliveryDate: addCalendarDaysIso(today, -2), status: "IN_TRANSIT" },
    { id: "lr_s2", lrNumber: "LR-26-8855", invoiceNo: "INV-910", customerName: "Metro Retail Hub", customerPhone: "9876500001", transporterName: "TCI Express", vehicleNo: "MH12CD5678", packagesCount: 4, expectedDeliveryDate: addCalendarDaysIso(today, 2), status: "IN_TRANSIT" },
    { id: "lr_s3", lrNumber: "LR-26-8810", invoiceNo: "INV-890", customerName: "Kaveri Superstore", customerPhone: "9876500002", transporterName: "SafeExpress", vehicleNo: "KA05EF9012", packagesCount: 12, expectedDeliveryDate: addCalendarDaysIso(today, -4), status: "DELIVERED", podReceiverName: "Store Manager" }
  ]);
  renderPodLrList();
  flashAlert("Loaded 3 sample LR/POD shipments (1 Delayed, 1 In-Transit, 1 Delivered)!", "info");
});

// ---- Phase 51B: Warranty, Serial / IMEI & Service Ticket Tracker ----
if ($("ws-pdate") && !$("ws-pdate").value) $("ws-pdate").value = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
function loadWarrantyItems() {
  try { return JSON.parse(localStorage.getItem(WARRANTY_SERIAL_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveWarrantyItems(list) {
  try { localStorage.setItem(WARRANTY_SERIAL_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 200))); } catch {}
}

function renderWarrantySerialList() {
  const listEl = $("ws-list");
  const kpiEl = $("ws-kpi-grid");
  const badge = $("ws-status-badge");
  if (!listEl || !kpiEl) return;
  const ev = evaluateWarrantySerialRegistry(loadWarrantyItems());
  if (badge) badge.textContent = `${ev.activeWarrantyCount} Active · ${ev.openTicketsCount} Open RMA`;
  kpiEl.innerHTML = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Active Warranty</div><strong style="color:#15803d;">${ev.activeWarrantyCount}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Expiring ≤30d</div><strong style="color:#c2410c;">${ev.expiring30dCount}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Open RMA Tickets</div><strong style="color:#dc2626;">${ev.openTicketsCount}</strong></div>
  `;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No serialized items registered yet. Enter a Serial/IMEI above or tap <strong>Sample Units</strong>.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.slice(0, 10).map((it) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>${escapeHtml(it.productName)}</strong> · <code>${escapeHtml(it.serialOrImei)}</code> <span class="badge ${it.tone === "ok" ? "badge-active" : it.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(it.label)}</span> ${it.ticketStatus === "OPEN_RMA" ? '<span class="badge badge-suspended" style="font-size:10px;">OPEN RMA</span>' : ""}
      <div class="small-muted" style="font-size:11px;">${escapeHtml(it.customerName)} · Exp: ${escapeHtml(it.warrantyExpiryDate)}</div></div>
      <div style="display:flex;gap:5px;">
        <button type="button" class="btn btn-outline btn-sm" data-ws-rma="${escapeHtml(it.id)}">${it.ticketStatus === "OPEN_RMA" ? "✔ Resolve RMA" : "🛠️ Log RMA"}</button>
      </div>
    </div>
  `).join("");
  listEl.querySelectorAll("[data-ws-rma]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-ws-rma");
      saveWarrantyItems(loadWarrantyItems().map((x) => (x.id === id ? { ...x, ticketStatus: x.ticketStatus === "OPEN_RMA" ? "RESOLVED" : "OPEN_RMA" } : x)));
      renderWarrantySerialList();
      flashAlert("Updated Warranty Service / RMA Ticket status!", "ok");
    });
  });
}

$("btn-ws-add")?.addEventListener("click", () => {
  const serialOrImei = ($("ws-serial")?.value || "").trim().toUpperCase();
  const productName = ($("ws-product")?.value || "").trim();
  if (!serialOrImei || !productName) { flashAlert("Enter Serial/IMEI and Product Name.", "warn"); return; }
  const all = loadWarrantyItems();
  all.unshift({
    id: `ws_${Date.now().toString(36)}`,
    serialOrImei,
    productName,
    customerName: ($("ws-customer")?.value || "Customer").trim(),
    customerPhone: ($("ws-phone")?.value || "").trim(),
    purchaseDate: $("ws-pdate")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
    warrantyMonths: Math.max(1, Number($("ws-months")?.value || 12)),
    ticketStatus: "NONE"
  });
  saveWarrantyItems(all);
  if ($("ws-serial")) $("ws-serial").value = "";
  renderWarrantySerialList();
  flashAlert(`Registered ${productName} (${serialOrImei}) under warranty tracker!`, "ok");
});
$("btn-ws-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  saveWarrantyItems([
    { id: "ws_s1", serialOrImei: "SN-INV-9901", productName: "Luminous 2kVA Inverter", customerName: "Rajesh Verma", purchaseDate: addCalendarDaysIso(today, -350), warrantyMonths: 12, ticketStatus: "OPEN_RMA" },
    { id: "ws_s2", serialOrImei: "IMEI-358912004", productName: "Thermal Barcode Printer", customerName: "Kaveri Mart", purchaseDate: addCalendarDaysIso(today, -60), warrantyMonths: 12, ticketStatus: "NONE" }
  ]);
  renderWarrantySerialList();
  flashAlert("Loaded 2 sample serialized warranty units!", "info");
});

// ---- Phase 51C: Smart Customer Payment Promise (PTP) Collection Calendar ----
if ($("ptp-date") && !$("ptp-date").value) $("ptp-date").value = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
function loadPtpList() {
  try { return JSON.parse(localStorage.getItem(PTP_CALENDAR_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function savePtpList(list) {
  try { localStorage.setItem(PTP_CALENDAR_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 200))); } catch {}
}

function renderPtpCalendar() {
  const listEl = $("ptp-list");
  const kpiEl = $("ptp-kpi-grid");
  const badge = $("ptp-status-badge");
  if (!listEl || !kpiEl) return;
  const lang = $("ptp-lang")?.value || "en";
  const ev = evaluatePaymentPromises(loadPtpList());
  if (badge) {
    badge.className = ev.brokenCount > 0 ? "badge badge-suspended" : ev.dueTodayCount > 0 ? "badge badge-trial" : "badge badge-active";
    badge.textContent = `${ev.brokenCount} Broken · ${ev.dueTodayCount} Today`;
  }
  kpiEl.innerHTML = `
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Broken Promises</div><strong style="color:#dc2626;">${formatInr(ev.brokenPromiseInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Promised Today</div><strong style="color:#c2410c;">${formatInr(ev.dueTodayInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Kept / Collected</div><strong style="color:#15803d;">${formatInr(ev.keptInr)}</strong></div>
  `;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No payment promises logged yet. Log a buyer\'s promised date above or tap <strong>Sample Promises</strong>.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.slice(0, 10).map((p) => {
    const waUrl = buildWhatsAppUrl(p.customerPhone, buildPtpWhatsAppText({ companyName: customerProfile?.companyName || "Business", entry: p, lang }));
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fff;border:1px solid ${p.tone === "error" ? "#fecaca" : "#e2e8f0"};font-size:12px;">
      <div><strong>${escapeHtml(p.customerName)}</strong> · <strong>${formatInr(p.promisedAmountInr)}</strong> <span class="badge ${p.tone === "ok" ? "badge-active" : p.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(p.label)}</span>
      <div class="small-muted" style="font-size:11px;">Date: ${escapeHtml(p.promisedDate)}${p.invoiceRef ? ` · Ref: ${escapeHtml(p.invoiceRef)}` : ""}</div></div>
      <div style="display:flex;gap:5px;">
        ${p.stage !== "KEPT" ? `<button type="button" class="btn btn-outline btn-sm" data-ptp-kept="${escapeHtml(p.id)}">✔ Kept</button>` : ""}
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA</a>
      </div>
    </div>`;
  }).join("");
  listEl.querySelectorAll("[data-ptp-kept]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-ptp-kept");
      savePtpList(loadPtpList().map((x) => (x.id === id ? { ...x, status: "KEPT" } : x)));
      renderPtpCalendar();
      flashAlert("Marked payment promise as KEPT!", "ok");
    });
  });
}

$("btn-ptp-add")?.addEventListener("click", () => {
  const customerName = ($("ptp-customer")?.value || "").trim();
  const amt = Math.max(1, Number($("ptp-amount")?.value || 0));
  if (!customerName) { flashAlert("Enter Customer Name.", "warn"); return; }
  const all = loadPtpList();
  all.unshift({
    id: `ptp_${Date.now().toString(36)}`,
    customerName,
    customerPhone: ($("ptp-phone")?.value || "").trim(),
    promisedAmountInr: amt,
    promisedDate: $("ptp-date")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
    invoiceRef: ($("ptp-ref")?.value || "").trim(),
    status: "OPEN"
  });
  savePtpList(all);
  if ($("ptp-customer")) $("ptp-customer").value = "";
  renderPtpCalendar();
  flashAlert(`Logged payment promise from ${customerName}!`, "ok");
});
$("btn-ptp-sample")?.addEventListener("click", () => {
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  savePtpList([
    { id: "ptp_s1", customerName: "Ramesh Kirana", customerPhone: "9876543210", promisedAmountInr: 18500, promisedDate: addCalendarDaysIso(today, -3), invoiceRef: "INV-504", status: "OPEN" },
    { id: "ptp_s2", customerName: "Apex Hardware", customerPhone: "9876500001", promisedAmountInr: 42000, promisedDate: today, invoiceRef: "INV-518", status: "OPEN" },
    { id: "ptp_s3", customerName: "Metro Stores", customerPhone: "9876500002", promisedAmountInr: 25000, promisedDate: addCalendarDaysIso(today, 4), invoiceRef: "INV-529", status: "OPEN" }
  ]);
  renderPtpCalendar();
  flashAlert("Loaded 3 sample Payment Promises (Broken, Today & Upcoming)!", "info");
});
$("ptp-lang")?.addEventListener("change", renderPtpCalendar);

// ---- Phase 52A: Bank Loan, OD / CC Limit & EMI Amortization Planner ----
let lastLoanPlan = null;
function runLoanEmiCalculation() {
  const kpiEl = $("loan-kpi-grid");
  const prevEl = $("loan-schedule-preview");
  const badge = $("loan-status-badge");
  const csvBtn = $("btn-loan-csv");
  if (!kpiEl || !prevEl) return;
  const plan = computeLoanEmiSchedule({
    loanName: ($("loan-name")?.value || "Business Term Loan").trim(),
    principalInr: $("loan-principal")?.value || 0,
    annualRatePct: $("loan-rate")?.value || 0,
    tenureMonths: $("loan-tenure")?.value || 12,
    odLimitInr: $("loan-od-limit")?.value || 0,
    odUtilizedInr: $("loan-od-used")?.value || 0
  });
  lastLoanPlan = plan;
  if (csvBtn) csvBtn.classList.toggle("hidden", !plan.schedule.length);
  if (badge) {
    badge.className = plan.odStatus === "HIGH_UTILIZATION_ALERT" ? "badge badge-suspended" : "badge badge-active";
    badge.textContent = `EMI: ${formatInr(plan.emiInr)}/mo · OD ${plan.odUtilizationPct}%`;
  }
  kpiEl.innerHTML = `
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Monthly EMI</div><strong style="color:#1D4ED8;">${formatInr(plan.emiInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Total Interest</div><strong style="color:#c2410c;">${formatInr(plan.totalInterestInr)}</strong></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Total Repayment</div><strong>${formatInr(plan.totalPaymentInr)}</strong></div>
    <div style="background:${plan.odStatus === "HIGH_UTILIZATION_ALERT" ? "#fef2f2" : "#f0fdf4"};border:1px solid #cbd5e1;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">OD/CC Headroom</div><strong>${formatInr(plan.odAvailableInr)}</strong> (${plan.odUtilizationPct}%)</div>
  `;
  prevEl.innerHTML = plan.schedule.slice(0, 4).map((r) => `
    <div style="display:flex;justify-content:space-between;padding:5px 9px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:11.5px;">
      <span><strong>Month ${r.monthNo}</strong> · Principal ${formatInr(r.principalInr)} · Interest ${formatInr(r.interestInr)}</span>
      <strong>Bal: ${formatInr(r.closingBalanceInr)}</strong>
    </div>
  `).join("") + (plan.schedule.length > 4 ? `<div class="small-muted" style="font-size:11px;">Showing first 4 of ${plan.schedule.length} months — tap <strong>Download Schedule CSV</strong> for full amortization table.</div>` : "");
}
$("btn-loan-calc")?.addEventListener("click", runLoanEmiCalculation);
$("btn-loan-csv")?.addEventListener("click", () => {
  if (!lastLoanPlan) return;
  downloadCsvBlob(`FlowVerse-Loan-Schedule-${getDefaultIstMonthStr()}.csv`, buildLoanScheduleCsv(lastLoanPlan));
  flashAlert("Downloaded Loan Amortization Schedule CSV!", "ok");
});

// ---- Phase 52B: Annual GST Reconciliation (GSTR-1 vs GSTR-3B & GSTR-9) ----
let lastAnnualGst = null;
function renderAnnualGstRecon(recon) {
  lastAnnualGst = recon;
  const kpiEl = $("agst-kpi-grid");
  const listEl = $("agst-rows-list");
  const badge = $("agst-status-badge");
  const csvBtn = $("btn-agst-csv");
  if (!kpiEl || !listEl) return;
  if (csvBtn) csvBtn.classList.toggle("hidden", !recon.rows.length);
  if (badge) {
    badge.className = recon.mismatchMonths > 0 ? "badge badge-suspended" : "badge badge-active";
    badge.textContent = recon.mismatchMonths > 0 ? `${recon.mismatchMonths} Month Mismatch(es)` : "GSTR-9 Ready ✔";
  }
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Annual GSTR-1</div><strong>${formatInr(recon.totalGstr1TaxInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Annual GSTR-3B</div><strong style="color:#1D4ED8;">${formatInr(recon.totalGstr3bTaxInr)}</strong></div>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Short Paid (DRC-03)</div><strong style="color:#dc2626;">${formatInr(recon.totalShortPaidInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Annual ITC Claimed</div><strong style="color:#15803d;">${formatInr(recon.totalItcClaimedInr)}</strong></div>
  `;
  listEl.innerHTML = recon.rows.map((r) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid ${r.tone === "error" ? "#fecaca" : r.tone === "warn" ? "#fed7aa" : "#bbf7d0"};font-size:12px;">
      <span><strong>${escapeHtml(r.monthLabel)}</strong> · G1: ${formatInr(r.gstr1TaxInr)} vs 3B: ${formatInr(r.gstr3bTaxInr)} · Diff: <strong>${formatInr(r.varianceInr)}</strong></span>
      <span class="badge ${r.tone === "ok" ? "badge-active" : r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.status)}</span>
    </div>
  `).join("");
}
$("btn-agst-run")?.addEventListener("click", () => {
  const rows = parseAnnualGstReconText($("agst-csv-input")?.value || "");
  if (!rows.length) { flashAlert("Paste monthly GSTR-1 vs 3B rows or tap 'Load Sample FY Data'.", "warn"); return; }
  renderAnnualGstRecon(reconcileAnnualGstr1Vs3b({ monthlyRows: rows }));
  flashAlert(`Reconciled ${rows.length} month(s) for GSTR-9 readiness!`, "ok");
});
$("btn-agst-sample")?.addEventListener("click", () => {
  if ($("agst-csv-input")) {
    $("agst-csv-input").value = [
      "Month, GSTR1_Tax, GSTR3B_Tax, ITC_Claimed",
      "Apr-26, 48500, 48500, 32000",
      "May-26, 54200, 51000, 34500",
      "Jun-26, 61000, 61000, 39000",
      "Jul-26, 47000, 49500, 29800"
    ].join("\n");
  }
  $("btn-agst-run")?.click();
});
$("btn-agst-csv")?.addEventListener("click", () => {
  if (!lastAnnualGst) return;
  downloadCsvBlob(`FlowVerse-Annual-GSTR1-vs-3B-${getDefaultIstMonthStr()}.csv`, buildAnnualGstReconCsv(lastAnnualGst));
  flashAlert("Downloaded Annual GSTR-1 vs 3B Reconciliation CSV!", "ok");
});

// ---- Phase 52C: Smart Margin, Discount & Break-Even Pricing Simulator ----
function runMarginBreakEvenSim() {
  const kpiEl = $("mbe-kpi-grid");
  const tiersEl = $("mbe-tiers-box");
  const badge = $("mbe-status-badge");
  if (!kpiEl || !tiersEl) return;
  const sim = computeMarginBreakEvenSimulation({
    itemName: ($("mbe-item")?.value || "Product SKU").trim(),
    unitCostInr: $("mbe-cost")?.value || 0,
    listPriceInr: $("mbe-list")?.value || 0,
    tradeDiscountPct: $("mbe-td")?.value || 0,
    cashDiscountPct: $("mbe-cd")?.value || 0,
    fixedMonthlyOverheadInr: $("mbe-fixed")?.value || 0,
    targetMonthlyProfitInr: $("mbe-target-profit")?.value || 0
  });
  if (badge) {
    badge.className = sim.profitableUnit ? "badge badge-active" : "badge badge-suspended";
    badge.textContent = sim.profitableUnit ? `Margin ${sim.grossMarginPct}% · Max Disc ${sim.maxTotalDiscountPct}%` : "LOSS PER UNIT!";
  }
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Net Realized Price</div><strong>${formatInr(sim.netRealizedPriceInr)}</strong></div>
    <div style="background:${sim.profitableUnit ? "#f0fdf4" : "#fef2f2"};border:1px solid #cbd5e1;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Contribution / Unit</div><strong style="color:${sim.profitableUnit ? "#15803d" : "#dc2626"};">${formatInr(sim.contributionPerUnitInr)} (${sim.grossMarginPct}%)</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Break-Even Units</div><strong style="color:#1D4ED8;">${sim.breakEvenUnits} u</strong> (${formatInr(sim.breakEvenRevenueInr)})</div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Target Profit Units</div><strong style="color:#c2410c;">${sim.targetProfitUnits} u</strong></div>
  `;
  tiersEl.innerHTML = sim.discountTiers.map((t) => `
    <div style="display:flex;justify-content:space-between;padding:5px 9px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:11.5px;">
      <span><strong>${t.discountPct}% Off</strong> → Sell ${formatInr(t.sellingPriceInr)} · Margin <strong>${t.marginPct}%</strong> (${formatInr(t.contributionInr)}/u)</span>
      <span>Break-Even: <strong>${t.breakEvenUnits || "—"} u</strong></span>
    </div>
  `).join("");
}
$("btn-mbe-run")?.addEventListener("click", runMarginBreakEvenSim);

renderFixedAssetRegister();
renderTdsTracker();
renderQuotesHub();
renderPodLrList();
renderWarrantySerialList();
renderPtpCalendar();
runLoanEmiCalculation();
runMarginBreakEvenSim();

// ===== v51.0 APP-SCOPED 1-TAP GATING + PHASE 53, 54 & 55 CONTROLLERS =====
function refreshAppScopedToolGating() {
  const SHORT_OWNER_LABELS = {
    accounts: "AccountsFlow",
    stock: "StockFlow",
    distribution: "Distribution",
    retail: "Retail POS",
    crm: "CRMSFlow",
    hrms: "HRMSFlow",
    build: "BuildFlow",
    restaurant: "Restaurant",
    suite: "Suite"
  };
  const hub = $("fv-utility-groups-hub");
  if (!hub) return;
  const enabled = customerProfile?.enabledApps || [];
  const admin = false;
  hub.querySelectorAll(".fv-util-chip[data-open-panel]").forEach((chip) => {
    const pid = chip.getAttribute("data-open-panel") || "";
    const ent = evaluateToolEntitlement(pid, enabled, admin);
    const ownerId = ent.tool?.ownerApp || "suite";
    chip.setAttribute("data-owner-app", ownerId);
    const locked = Boolean(currentUser && customerProfile && !ent.allowed);
    chip.classList.toggle("is-locked", locked);
    let tag = chip.querySelector(".fv-chip-app-tag");
    if (!tag) {
      tag = document.createElement("span");
      tag.className = "fv-chip-app-tag";
      chip.appendChild(tag);
    }
    const lbl = SHORT_OWNER_LABELS[ownerId] || ownerId;
    tag.textContent = locked ? `🔒 ${lbl}` : lbl;
  });
}

$("btn-fv-tool-lock-upgrade")?.addEventListener("click", () => {
  switchCustomerTab("plans");
});

document.querySelectorAll("#fv-app-tool-filter-bar [data-filter-app]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const sel = btn.getAttribute("data-filter-app") || "all";
    document.querySelectorAll("#fv-app-tool-filter-bar [data-filter-app]").forEach((b) => b.classList.toggle("is-active", b === btn));
    const hub = $("fv-utility-groups-hub");
    if (!hub) return;
    hub.querySelectorAll(".fv-util-group").forEach((grp) => {
      let visibleInGroup = 0;
      grp.querySelectorAll(".fv-util-chip[data-open-panel]").forEach((chip) => {
        const pid = chip.getAttribute("data-open-panel") || "";
        const reg = FLOWVERSE_TOOL_REGISTRY.find((t) => t.panelId === pid);
        const match = sel === "all" || (reg && (reg.ownerApp === sel || (Array.isArray(reg.requiredApps) && reg.requiredApps.includes(sel))));
        chip.style.display = match ? "" : "none";
        if (match) visibleInGroup += 1;
      });
      grp.style.display = visibleInGroup > 0 ? "" : "none";
      if (sel !== "all" && visibleInGroup > 0) {
        grp.classList.add("is-open");
        const hdr = grp.querySelector(".fv-util-group-btn");
        if (hdr) hdr.setAttribute("aria-expanded", "true");
      }
    });
  });
});

let accountsEnginePromise = null;
function loadAccountsEngineLazy() {
  if (!accountsEnginePromise) accountsEnginePromise = import("/accounts/accounts-engine.js");
  return accountsEnginePromise;
}

let lastHubCashflow = null;
async function runHubCashflowRunway90d() {
  const kpiEl = $("cf90-kpi-grid");
  const advEl = $("cf90-advice");
  const badge = $("cf90-badge");
  const csvBtn = $("btn-cf90-csv");
  if (!kpiEl) return;
  try {
    const ae = await loadAccountsEngineLazy();
    const plan = ae.computeCashflowRunway90d({
      openingCashInr: $("cf90-open")?.value || 0,
      receivablesDue30dInr: $("cf90-recv")?.value || 0,
      payablesDue30dInr: $("cf90-pay")?.value || 0,
      monthlyExpectedSalesInr: $("cf90-sales")?.value || 0,
      monthlyFixedOpexInr: $("cf90-opex")?.value || 0,
      monthlyEmiInr: $("cf90-emi")?.value || 0
    });
    lastHubCashflow = plan;
    if (csvBtn) csvBtn.classList.remove("hidden");
    if (badge) {
      badge.className = plan.tone === "error" ? "badge badge-suspended" : plan.tone === "warn" ? "badge badge-trial" : "badge badge-active";
      badge.textContent = plan.selfSustaining ? "Self-Sustaining ✔" : `Runway: ${plan.runwayMonths} mo`;
    }
    kpiEl.innerHTML = `
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Day 30 Cash</div><strong style="color:#1D4ED8;">${formatInr(plan.cashDay30Inr)}</strong></div>
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Day 60 Cash</div><strong>${formatInr(plan.cashDay60Inr)}</strong></div>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;"><div class="small-muted" style="font-size:10.5px;">Day 90 Cash</div><strong style="color:#15803d;">${formatInr(plan.cashDay90Inr)}</strong></div>
    `;
    if (advEl) advEl.textContent = plan.advice;
  } catch {}
}
$("btn-cf90-run")?.addEventListener("click", () => runHubCashflowRunway90d());
$("btn-cf90-csv")?.addEventListener("click", async () => {
  if (!lastHubCashflow) await runHubCashflowRunway90d();
  const ae = await loadAccountsEngineLazy();
  if (lastHubCashflow) downloadCsvBlob(`AccountsFlow-Runway-${getDefaultIstMonthStr()}.csv`, ae.buildCashflowRunwayCsv(lastHubCashflow));
});

async function renderHubStatutoryPreview() {
  const el = $("stat-hub-preview");
  if (!el) return;
  try {
    const ae = await loadAccountsEngineLazy();
    const cal = ae.buildStatutoryComplianceCalendar({ monthStr: getDefaultIstMonthStr() });
    el.innerHTML = cal.items.slice(0, 5).map((it) => `
      <div style="display:flex;justify-content:space-between;padding:6px 9px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(it.title)}</strong> (${escapeHtml(it.law)})</span>
        <span>Due <strong>${escapeHtml(it.dueDate)}</strong></span>
      </div>
    `).join("");
  } catch {}
}

let lastRfqRes = null;
$("btn-rfq-run")?.addEventListener("click", () => {
  const lines = ($("rfq-quotes-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const quotes = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 2 && c[0].toLowerCase() !== "vendor").map((c) => ({
    vendorName: c[0], unitRateInr: Number(c[1] || 0), freightInr: Number(c[2] || 0), gstRate: Number(c[3] ?? 18), leadDays: Number(c[4] ?? 3), creditDays: Number(c[5] ?? 0)
  }));
  if (!quotes.length) { flashAlert("Paste vendor quotes or tap 'Sample 3 Quotes'.", "warn"); return; }
  const res = computeVendorRfqComparison({ itemName: $("rfq-item")?.value || "Item", qty: $("rfq-qty")?.value || 1, quotes });
  lastRfqRes = res;
  if ($("btn-rfq-csv")) $("btn-rfq-csv").classList.remove("hidden");
  if ($("rfq-status-badge")) { $("rfq-status-badge").className = "badge badge-active"; $("rfq-status-badge").textContent = `L1: ${res.recommendedVendor} · Save ${formatInr(res.savingsVsHighestInr)}`; }
  if ($("rfq-list")) {
    $("rfq-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid ${r.rank === "L1" ? "#bbf7d0" : "#e2e8f0"};font-size:12px;">
        <span><span class="badge ${r.rank === "L1" ? "badge-active" : "badge-trial"}" style="font-size:10px;">${r.rank}</span> <strong>${escapeHtml(r.vendorName)}</strong> · Rate ${formatInr(r.unitRateInr)} + Freight ${formatInr(r.freightInr)} · ${r.leadDays}d lead · ${r.creditDays}d credit</span>
        <strong>${formatInr(r.landedTotalInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-rfq-sample")?.addEventListener("click", () => {
  if ($("rfq-quotes-input")) {
    $("rfq-quotes-input").value = "Bharat Cement Depot, 375, 4500, 28, 2, 15\nDeccan Infra Supply, 368, 7200, 28, 4, 30\nSri Sai Traders, 382, 2000, 28, 1, 7";
  }
  $("btn-rfq-run")?.click();
});
$("btn-rfq-csv")?.addEventListener("click", () => {
  if (lastRfqRes) downloadCsvBlob(`FlowVerse-Vendor-RFQ-${getDefaultIstMonthStr()}.csv`, buildVendorRfqCsv(lastRfqRes));
});

let lastSrRes = null;
$("btn-sr-run")?.addEventListener("click", () => {
  const lines = ($("sr-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const returns = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 2).map((c) => ({ reason: c[0], amountInr: Number(c[1] || 0) }));
  if (!returns.length) { flashAlert("Paste return lines or tap 'Sample Returns'.", "warn"); return; }
  const res = analyzeSalesReturnReasons({ grossSalesInr: $("sr-gross-sales")?.value || 0, returns });
  lastSrRes = res;
  if ($("btn-sr-csv")) $("btn-sr-csv").classList.remove("hidden");
  if ($("sr-status-badge")) { $("sr-status-badge").className = res.alertTone === "error" ? "badge badge-suspended" : "badge badge-active"; $("sr-status-badge").textContent = `Return Rate: ${res.returnRatePct}% · Top: ${res.topReason}`; }
  if ($("sr-kpi-grid")) {
    $("sr-kpi-grid").innerHTML = `
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Total Returns</div><strong style="color:#dc2626;">${formatInr(res.totalReturnInr)}</strong></div>
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Return Rate</div><strong>${res.returnRatePct}%</strong></div>
    `;
  }
  if ($("sr-list")) {
    $("sr-list").innerHTML = res.breakdown.map((b) => `
      <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(b.reason)}</strong> (${b.count} credit note${b.count === 1 ? "" : "s"} · ${b.sharePct}%)</span>
        <strong>${formatInr(b.amountInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-sr-sample")?.addEventListener("click", () => {
  if ($("sr-lines-input")) $("sr-lines-input").value = "EXPIRY, 14500\nTRANSIT_DAMAGE, 9200\nEXPIRY, 6800\nRATE_DIFF, 3100";
  $("btn-sr-run")?.click();
});
$("btn-sr-csv")?.addEventListener("click", () => {
  if (lastSrRes) downloadCsvBlob(`FlowVerse-Sales-Returns-${getDefaultIstMonthStr()}.csv`, buildSalesReturnsCsv(lastSrRes));
});

let lastSexpRes = null;
function loadStaffClaims() {
  try { return JSON.parse(localStorage.getItem(STAFF_EXPENSE_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveStaffClaims(list) {
  try { localStorage.setItem(STAFF_EXPENSE_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}
function renderStaffExpenseDesk() {
  const listEl = $("sexp-list");
  const badge = $("sexp-status-badge");
  const csvBtn = $("btn-sexp-csv");
  if (!listEl) return;
  const res = evaluateStaffExpenseClaims(loadStaffClaims());
  lastSexpRes = res;
  if (csvBtn) csvBtn.classList.toggle("hidden", !res.rows.length);
  if (badge) badge.textContent = `${res.claimCount} Claims · Pending ${formatInr(res.totalPendingInr)}`;
  if (!res.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No staff TA/DA claims yet. Log a claim above or tap <strong>Sample Claims</strong>.</div>';
    return;
  }
  listEl.innerHTML = res.rows.slice(0, 10).map((r) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid ${r.overDaCap ? "#fed7aa" : "#e2e8f0"};font-size:12px;">
      <div><strong>${escapeHtml(r.staffName)}</strong> · ${r.travelKm} km (TA ${formatInr(r.taInr)}) + DA ${formatInr(r.daInr)} ${r.overDaCap ? '<span class="badge badge-suspended" style="font-size:10px;">Over DA Cap</span>' : ""} <span class="badge ${r.status === "APPROVED" ? "badge-active" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.status)}</span></div>
      <div style="display:flex;gap:5px;align-items:center;"><strong>${formatInr(r.totalClaimInr)}</strong>${r.status === "PENDING" ? `<button type="button" class="btn btn-outline btn-sm" data-sexp-app="${escapeHtml(r.id)}">✔ Approve</button>` : ""}</div>
    </div>
  `).join("");
  listEl.querySelectorAll("[data-sexp-app]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-sexp-app");
      saveStaffClaims(loadStaffClaims().map((x) => (x.id === id ? { ...x, status: "APPROVED" } : x)));
      renderStaffExpenseDesk();
      flashAlert("Approved Staff TA/DA Claim!", "ok");
    });
  });
}
$("btn-sexp-add")?.addEventListener("click", () => {
  const staffName = ($("sexp-staff")?.value || "").trim();
  if (!staffName) { flashAlert("Enter Staff Name.", "warn"); return; }
  const list = loadStaffClaims();
  list.unshift({
    id: `exp_${Date.now().toString(36)}`,
    staffName,
    travelKm: Number($("sexp-km")?.value || 0),
    daAmountInr: Number($("sexp-da")?.value || 0),
    lodgingOtherInr: Number($("sexp-other")?.value || 0),
    status: "PENDING"
  });
  saveStaffClaims(list);
  if ($("sexp-staff")) $("sexp-staff").value = "";
  renderStaffExpenseDesk();
  flashAlert(`Logged TA/DA claim for ${staffName}!`, "ok");
});
$("btn-sexp-sample")?.addEventListener("click", () => {
  saveStaffClaims([
    { id: "exp_s1", staffName: "Arjun Kumar (FOS)", travelKm: 85, daAmountInr: 450, lodgingOtherInr: 0, status: "PENDING" },
    { id: "exp_s2", staffName: "Neha Singh (Area Mgr)", travelKm: 140, daAmountInr: 750, lodgingOtherInr: 1200, status: "PENDING" }
  ]);
  renderStaffExpenseDesk();
});
$("btn-sexp-csv")?.addEventListener("click", () => {
  if (lastSexpRes) downloadCsvBlob(`FlowVerse-Staff-TADA-${getDefaultIstMonthStr()}.csv`, buildStaffExpenseCsv(lastSexpRes));
});

let lastGoptRes = null;
$("btn-gopt-run")?.addEventListener("click", () => {
  const lines = ($("gopt-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "sku").map((c) => ({
    sku: c[0], itemName: c[1], godown: c[2], stockQty: Number(c[3] || 0), minQty: Number(c[4] || 0)
  }));
  if (!rows.length) { flashAlert("Paste godown stock rows or tap 'Sample 3-Godown Stock'.", "warn"); return; }
  const res = optimizeMultiGodownTransfers(rows);
  lastGoptRes = res;
  if ($("btn-gopt-csv")) $("btn-gopt-csv").classList.remove("hidden");
  if ($("gopt-status-badge")) { $("gopt-status-badge").className = "badge badge-active"; $("gopt-status-badge").textContent = `${res.internalTransferCount} Transfers · ${res.externalPoCount} POs`; }
  if ($("gopt-list")) {
    $("gopt-list").innerHTML = [
      ...res.transfers.map((t) => `<div style="padding:7px 10px;border-radius:9px;background:#eff6ff;border:1px solid #bfdbfe;font-size:12px;">🔄 <strong>Transfer ${t.transferQty}</strong> × ${escapeHtml(t.itemName)} (<code>${escapeHtml(t.sku)}</code>): <strong>${escapeHtml(t.fromGodown)} → ${escapeHtml(t.toGodown)}</strong></div>`),
      ...res.externalReorders.map((p) => `<div style="padding:7px 10px;border-radius:9px;background:#fff7ed;border:1px solid #fed7aa;font-size:12px;">📦 <strong>Supplier PO ${p.poQtyNeeded}</strong> × ${escapeHtml(p.itemName)} (<code>${escapeHtml(p.sku)}</code>) for <strong>${escapeHtml(p.godown)}</strong></div>`)
    ].join("") || '<div class="small-muted" style="font-size:12px;">All godowns are above minimum stock levels!</div>';
  }
});
$("btn-gopt-sample")?.addEventListener("click", () => {
  if ($("gopt-lines-input")) {
    $("gopt-lines-input").value = "OIL1L, Sunflower Oil 1L, Hub-BLR, 160, 60\nOIL1L, Sunflower Oil 1L, Mysuru-Dep, 20, 80\nOIL1L, Sunflower Oil 1L, Mangalore-Dep, 10, 70";
  }
  $("btn-gopt-run")?.click();
});
$("btn-gopt-csv")?.addEventListener("click", () => {
  if (lastGoptRes) downloadCsvBlob(`FlowVerse-Godown-Optimizer-${getDefaultIstMonthStr()}.csv`, buildGodownOptimizerCsv(lastGoptRes));
});

let lastRfmRes = null;
$("btn-rfm-run")?.addEventListener("click", () => {
  const lines = ($("rfm-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const custs = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 3 && c[0].toLowerCase() !== "customer").map((c) => ({
    customerName: c[0], phone: c[1] || "", totalRevenueInr: Number(c[2] || 0), orderCount: Number(c[3] || 1), lastOrderDate: c[4] || ""
  }));
  if (!custs.length) { flashAlert("Paste customer rows or tap 'Sample Customers'.", "warn"); return; }
  const res = computeCustomerAbcRfm(custs);
  lastRfmRes = res;
  if ($("btn-rfm-csv")) $("btn-rfm-csv").classList.remove("hidden");
  if ($("rfm-status-badge")) { $("rfm-status-badge").className = "badge badge-active"; $("rfm-status-badge").textContent = `A:${res.tierACount} · B:${res.tierBCount} · C:${res.tierCCount} · Risk:${res.atRiskCount}`; }
  if ($("rfm-list")) {
    $("rfm-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><span class="badge ${r.abcTier === "A" ? "badge-active" : "badge-trial"}" style="font-size:10px;">Tier ${r.abcTier}</span> <strong>${escapeHtml(r.customerName)}</strong> · <span class="badge ${r.rfmSegment.includes("RISK") || r.rfmSegment === "DORMANT" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.rfmSegment)}</span> (${r.sharePct}% rev · ${r.recencyDays}d ago)</span>
        <strong>${formatInr(r.totalRevenueInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-rfm-sample")?.addEventListener("click", () => {
  const t = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  if ($("rfm-lines-input")) {
    $("rfm-lines-input").value = `Metro Supermart, 9876543210, 420000, 14, ${addCalendarDaysIso(t, -5)}\nKaveri Wholesale, 9876500001, 210000, 8, ${addCalendarDaysIso(t, -55)}\nSurya Kirana, 9876500002, 75000, 5, ${addCalendarDaysIso(t, -12)}\nOld Town Traders, 9876500003, 25000, 1, ${addCalendarDaysIso(t, -80)}`;
  }
  $("btn-rfm-run")?.click();
});
$("btn-rfm-csv")?.addEventListener("click", () => {
  if (lastRfmRes) downloadCsvBlob(`FlowVerse-Customer-ABC-RFM-${getDefaultIstMonthStr()}.csv`, buildCustomerAbcRfmCsv(lastRfmRes));
});

refreshAppScopedToolGating();
renderStaffExpenseDesk();

// ===== v52.0 PHASE 57 & 58 INTERACTIVE CONTROLLERS =====
// ---- Phase 57A: Barcode / QR Shelf-Label Sheet Generator ----
$("btn-bsl-sample")?.addEventListener("click", () => {
  if ($("bsl-lines-input")) {
    $("bsl-lines-input").value = "SKU, ItemName, MRP, Batch, Expiry, Copies\nALM250, Almond Cookies 250g, 249, B2612, 2027-06, 3\nOIL1L, Sunflower Oil 1L, 165, O2611, 2027-08, 3";
  }
  if ($("bsl-summary")) $("bsl-summary").textContent = "Loaded 2 SKUs (6 shelf labels ready) — tap Print Label Sheet.";
});
$("btn-bsl-print")?.addEventListener("click", () => {
  const labels = parseShelfLabelLinesText($("bsl-lines-input")?.value || "");
  if (!labels.length) { flashAlert("Enter label lines or tap 'Sample Labels' first.", "warn"); return; }
  printHtmlViaHiddenIframe(buildBarcodeShelfLabelsHtml({
    companyName: customerProfile?.companyName || "FlowVerse Business",
    format: $("bsl-format")?.value || "A4",
    labels
  }));
});
$("btn-bsl-csv")?.addEventListener("click", () => {
  const labels = parseShelfLabelLinesText($("bsl-lines-input")?.value || "");
  if (!labels.length) { flashAlert("Enter label lines first.", "warn"); return; }
  downloadCsvBlob(`FlowVerse-Shelf-Labels-${getDefaultIstMonthStr()}.csv`, buildShelfLabelsCsv(labels));
});

// ---- Phase 57B: Subcontractor RA-Bill Retention & Mob-Advance Ledger ----
let lastRaRes = null;
function loadRaBills() {
  try { return JSON.parse(localStorage.getItem(RA_RETENTION_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveRaBills(list) {
  try { localStorage.setItem(RA_RETENTION_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}
function renderRaRetentionLedger() {
  const listEl = $("ra-list");
  const kpiEl = $("ra-kpi-grid");
  const badge = $("ra-status-badge");
  const csvBtn = $("btn-ra-csv");
  if (!listEl || !kpiEl) return;
  const res = evaluateSubcontractorRaBillLedger(loadRaBills());
  lastRaRes = res;
  if (csvBtn) csvBtn.classList.toggle("hidden", !res.rows.length);
  if (badge) badge.textContent = `${res.billCount} RA Bills · Held ${formatInr(res.totalRetentionHeldInr)}`;
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Gross Certified</div><strong>${formatInr(res.totalGrossCertifiedInr)}</strong></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Retention Held</div><strong style="color:#c2410c;">${formatInr(res.totalRetentionHeldInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Net Payable</div><strong style="color:#1D4ED8;">${formatInr(res.totalNetPayableInr)}</strong></div>
  `;
  if (!res.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No subcontractor RA bills logged yet. Certify a bill above or tap <strong>Sample RA Bills</strong>.</div>';
    return;
  }
  listEl.innerHTML = res.rows.slice(0, 10).map((r) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>${escapeHtml(r.raBillNo)}</strong> · ${escapeHtml(r.contractorName)} (${escapeHtml(r.projectName)})<div class="small-muted" style="font-size:11px;">Gross ${formatInr(r.grossCertifiedInr)} − Ret ${formatInr(r.retentionInr)} − Mob ${formatInr(r.mobRecoveryInr)} − TDS ${formatInr(r.tdsInr)}</div></div>
      <strong>Net ${formatInr(r.netPayableInr)}</strong>
    </div>
  `).join("");
}
$("btn-ra-add")?.addEventListener("click", () => {
  const contractorName = ($("ra-contractor")?.value || "").trim();
  const grossCertifiedInr = Math.max(1, Number($("ra-gross")?.value || 0));
  if (!contractorName) { flashAlert("Enter Subcontractor Name.", "warn"); return; }
  const list = loadRaBills();
  list.unshift({
    id: `ra_${Date.now().toString(36)}`,
    raBillNo: `RA-${String(list.length + 1).padStart(2, "0")}`,
    projectName: ($("ra-project")?.value || "Main Site").trim(),
    contractorName,
    grossCertifiedInr,
    retentionPct: Number($("ra-ret-pct")?.value ?? 5),
    mobAdvanceRecoveryPct: Number($("ra-mob-pct")?.value ?? 10),
    tdsRatePct: Number($("ra-tds-pct")?.value ?? 2),
    gstRatePct: 18
  });
  saveRaBills(list);
  if ($("ra-contractor")) $("ra-contractor").value = "";
  renderRaRetentionLedger();
  flashAlert(`Certified RA Bill for ${contractorName}!`, "ok");
});
$("btn-ra-sample")?.addEventListener("click", () => {
  saveRaBills([
    { id: "ra_s1", raBillNo: "RA-01", projectName: "Tower A — Phase 2", contractorName: "Sri Balaji Civil Works", grossCertifiedInr: 600000, retentionPct: 5, mobAdvanceRecoveryPct: 10, tdsRatePct: 2, gstRatePct: 18 },
    { id: "ra_s2", raBillNo: "RA-02", projectName: "Tower B — MEP", contractorName: "Deccan Electricals", grossCertifiedInr: 350000, retentionPct: 5, mobAdvanceRecoveryPct: 0, tdsRatePct: 1, gstRatePct: 18 }
  ]);
  renderRaRetentionLedger();
});
$("btn-ra-csv")?.addEventListener("click", () => {
  if (lastRaRes) downloadCsvBlob(`BuildFlow-RA-Retention-${getDefaultIstMonthStr()}.csv`, buildRaBillRetentionCsv(lastRaRes));
});

// ---- Phase 57C: Scrap / By-Product Recovery Valuation ----
let lastScrRes = null;
function loadScrapLots() {
  try { return JSON.parse(localStorage.getItem(SCRAP_RECOVERY_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveScrapLots(list) {
  try { localStorage.setItem(SCRAP_RECOVERY_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}
function renderScrapRecoveryList() {
  const listEl = $("scr-list");
  const badge = $("scr-status-badge");
  const csvBtn = $("btn-scr-csv");
  if (!listEl) return;
  const res = evaluateScrapRecoveryValuation(loadScrapLots());
  lastScrRes = res;
  if (csvBtn) csvBtn.classList.toggle("hidden", !res.rows.length);
  if (badge) badge.textContent = `${res.entryCount} Lots · Credit ${formatInr(res.totalNetCogsCreditInr)}`;
  if (!res.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No scrap recovery lots logged yet. Add a lot above or tap <strong>Sample Scrap Lots</strong>.</div>';
    return;
  }
  listEl.innerHTML = res.rows.slice(0, 10).map((r) => `
    <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <span><strong>${escapeHtml(r.scrapMaterial)}</strong> · ${r.qty} ${escapeHtml(r.unit)} @ ${formatInr(r.rateInr)} (GST ${r.gstRate}%)</span>
      <strong style="color:#15803d;">+${formatInr(r.netCogsCreditInr)}</strong>
    </div>
  `).join("");
}
$("btn-scr-add")?.addEventListener("click", () => {
  const scrapMaterial = ($("scr-mat")?.value || "").trim();
  if (!scrapMaterial) { flashAlert("Enter Scrap Material name.", "warn"); return; }
  const list = loadScrapLots();
  list.unshift({ id: `scr_${Date.now().toString(36)}`, scrapMaterial, qty: Number($("scr-qty")?.value || 0), unit: "KG", rateInr: Number($("scr-rate")?.value || 0), handlingCostInr: Number($("scr-handle")?.value || 0), gstRate: 18 });
  saveScrapLots(list);
  if ($("scr-mat")) $("scr-mat").value = "";
  renderScrapRecoveryList();
});
$("btn-scr-sample")?.addEventListener("click", () => {
  saveScrapLots([
    { id: "sc1", scrapMaterial: "TMT Steel Offcuts", sourceBatch: "Site-A", qty: 420, unit: "KG", rateInr: 45, handlingCostInr: 500, gstRate: 18 },
    { id: "sc2", scrapMaterial: "Corrugated Carton Scrap", sourceBatch: "Godown-1", qty: 260, unit: "KG", rateInr: 14, handlingCostInr: 200, gstRate: 5 }
  ]);
  renderScrapRecoveryList();
});
$("btn-scr-csv")?.addEventListener("click", () => {
  if (lastScrRes) downloadCsvBlob(`StockFlow-Scrap-Recovery-${getDefaultIstMonthStr()}.csv`, buildScrapRecoveryCsv(lastScrRes));
});

// ---- Phase 58A: Beat-Route Outlet Coverage & Strike-Rate Scorecard ----
let lastBeatRes = null;
$("btn-beat-run")?.addEventListener("click", () => {
  const lines = ($("beat-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const beats = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "beatname").map((c) => ({
    beatName: c[0], fosName: c[1], scheduledOutlets: Number(c[2]), visitedOutlets: Number(c[3]), productiveOutlets: Number(c[4]), orderValueInr: Number(c[5])
  }));
  if (!beats.length) { flashAlert("Paste beat data or tap 'Sample 3 Beats'.", "warn"); return; }
  const res = evaluateBeatCoverageScorecard(beats);
  lastBeatRes = res;
  if ($("btn-beat-csv")) $("btn-beat-csv").classList.remove("hidden");
  if ($("beat-status-badge")) { $("beat-status-badge").className = "badge badge-active"; $("beat-status-badge").textContent = `Cov ${res.overallCoveragePct}% · Strike ${res.overallStrikeRatePct}%`; }
  if ($("beat-list")) {
    $("beat-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.beatName)}</strong> (${escapeHtml(r.fosName)}) · Cov ${r.coveragePct}% · Strike ${r.strikeRatePct}% <span class="badge ${r.grade === "EXCELLENT" ? "badge-active" : r.grade === "NEEDS_COACHING" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.grade)}</span></span>
        <strong>${formatInr(r.orderValueInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-beat-sample")?.addEventListener("click", () => {
  if ($("beat-lines-input")) $("beat-lines-input").value = "Jayanagar South, Arjun, 30, 28, 22, 165000\nWhitefield East, Kiran, 25, 21, 13, 98000\nPeenya Industrial, Vikram, 20, 12, 5, 42000";
  $("btn-beat-run")?.click();
});
$("btn-beat-csv")?.addEventListener("click", () => {
  if (lastBeatRes) downloadCsvBlob(`DistributionFlow-Beat-Scorecard-${getDefaultIstMonthStr()}.csv`, buildBeatScorecardCsv(lastBeatRes));
});

// ---- Phase 58B: Festive Combo / Scheme ROI Evaluator ----
function runSchemeRoiEvaluator() {
  const kpiEl = $("sch-kpi-grid");
  const badge = $("sch-status-badge");
  if (!kpiEl) return;
  const res = evaluateFestiveSchemeRoi({
    baseUnitCostInr: $("sch-cost")?.value || 0,
    baseSellingPriceInr: $("sch-price")?.value || 0,
    baselineMonthlyUnits: $("sch-base-u")?.value || 1,
    schemeDiscountPct: $("sch-disc")?.value || 0,
    freeUnitsPer100: $("sch-free")?.value || 0,
    expectedVolumeLiftPct: $("sch-lift")?.value || 0
  });
  if (badge) {
    badge.className = res.verdict === "GO_PROFITABLE" ? "badge badge-active" : res.verdict === "BREAK_EVEN" ? "badge badge-trial" : "badge badge-suspended";
    badge.textContent = `${res.verdict} · ROI ${res.schemeRoiPct}%`;
  }
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Baseline Profit</div><strong>${formatInr(res.baselineProfitInr)}</strong></div>
    <div style="background:${res.incrementalProfitInr >= 0 ? "#f0fdf4" : "#fef2f2"};border:1px solid #cbd5e1;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Incremental Profit</div><strong>${formatInr(res.incrementalProfitInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Break-Even Lift Needed</div><strong>${res.breakEvenLiftPct !== null ? `${res.breakEvenLiftPct}%` : "N/A"}</strong></div>
  `;
}
$("btn-sch-run")?.addEventListener("click", runSchemeRoiEvaluator);

// ---- Phase 58C: Multi-Channel AMC / Renewal Auto-Follow-Up Queue ----
let lastRenqRes = null;
$("btn-renq-run")?.addEventListener("click", () => {
  const lines = ($("renq-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "customer").map((c) => ({
    customerName: c[0], phone: c[1], email: c[2], planTitle: c[3], renewalDate: c[4], annualValueInr: Number(c[5])
  }));
  if (!items.length) { flashAlert("Paste renewal lines or tap 'Sample Renewals'.", "warn"); return; }
  const res = evaluateAmcRenewalQueue(items);
  lastRenqRes = res;
  if ($("btn-renq-csv")) $("btn-renq-csv").classList.remove("hidden");
  if ($("renq-status-badge")) { $("renq-status-badge").className = res.urgentCount > 0 ? "badge badge-suspended" : "badge badge-active"; $("renq-status-badge").textContent = `${res.urgentCount} Urgent · 30d ${formatInr(res.dueWithin30dInr)}`; }
  if ($("renq-list")) {
    $("renq-list").innerHTML = res.rows.map((r) => {
      const wa = buildWhatsAppUrl(r.phone, buildAmcRenewalFollowUpText({ companyName: customerProfile?.companyName || "Business", item: r }));
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid ${r.tone === "error" ? "#fecaca" : "#e2e8f0"};font-size:12px;">
        <div><strong>${escapeHtml(r.customerName)}</strong> · ${escapeHtml(r.planTitle)} <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.bucket)}</span><div class="small-muted" style="font-size:11px;">${escapeHtml(r.cadence)} · <strong>${formatInr(r.annualValueInr)}</strong></div></div>
        <a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA Nudge</a>
      </div>`;
    }).join("");
  }
});
$("btn-renq-sample")?.addEventListener("click", () => {
  const t = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  if ($("renq-lines-input")) {
    $("renq-lines-input").value = `Apex Logistics, 9876543210, ops@apex.in, Annual Fleet AMC, ${addCalendarDaysIso(t, -5)}, 48000\nKaveri Hospitals, 9876500001, admin@kaveri.in, UPS Maintenance AMC, ${addCalendarDaysIso(t, 4)}, 32000\nMetro Mart, 9876500002, it@metro.in, POS Support Retainer, ${addCalendarDaysIso(t, 18)}, 18000`;
  }
  $("btn-renq-run")?.click();
});
$("btn-renq-csv")?.addEventListener("click", () => {
  if (lastRenqRes) downloadCsvBlob(`CRMSFlow-Renewal-Queue-${getDefaultIstMonthStr()}.csv`, buildAmcRenewalQueueCsv(lastRenqRes));
});

renderRaRetentionLedger();
renderScrapRecoveryList();
runSchemeRoiEvaluator();

// ===== v53.0 PHASE 60 & 61 INTERACTIVE CONTROLLERS =====
// ---- Phase 60A: Recipe Cost & Food-Cost % Variance ----
let lastRecRes = null;
$("btn-rec-run")?.addEventListener("click", () => {
  const lines = ($("rec-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const ingredients = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 4 && c[0].toLowerCase() !== "ingredient").map((c) => ({
    name: c[0], qty: Number(c[1] || 0), unit: c[2] || "KG", rateInr: Number(c[3] || 0)
  }));
  if (!ingredients.length) { flashAlert("Enter recipe ingredients or tap 'Sample Recipe'.", "warn"); return; }
  const res = evaluateRecipeFoodCostVariance({
    dishName: $("rec-dish")?.value || "Dish",
    sellingPriceInr: $("rec-sp")?.value || 0,
    servingsPerBatch: $("rec-serv")?.value || 1,
    actualFoodSpendInr: $("rec-actual")?.value || 0,
    ingredients
  });
  lastRecRes = res;
  if ($("btn-rec-csv")) $("btn-rec-csv").classList.remove("hidden");
  if ($("rec-status-badge")) { $("rec-status-badge").className = res.status === "ON_TARGET" ? "badge badge-active" : "badge badge-suspended"; $("rec-status-badge").textContent = `Actual ${res.actualFoodCostPct}% (${res.status})`; }
  if ($("rec-kpi-grid")) {
    $("rec-kpi-grid").innerHTML = `
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Theoretical / Plate</div><strong>${formatInr(res.theoreticalPlateCostInr)} (${res.theoreticalFoodCostPct}%)</strong></div>
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Actual / Plate</div><strong>${formatInr(res.actualPlateCostInr)} (${res.actualFoodCostPct}%)</strong></div>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Gross Margin / Plate</div><strong style="color:#15803d;">${formatInr(res.grossMarginPerPlateInr)}</strong></div>
    `;
  }
});
$("btn-rec-sample")?.addEventListener("click", () => {
  if ($("rec-lines-input")) $("rec-lines-input").value = "Paneer, 1.5, KG, 380\nCurd & Cream, 0.8, KG, 140\nCapsicum & Onion, 1.2, KG, 75\nSpices & Oil, 0.5, KG, 260";
  $("btn-rec-run")?.click();
});
$("btn-rec-csv")?.addEventListener("click", () => {
  if (lastRecRes) downloadCsvBlob(`RestaurantFlow-Recipe-Cost-${getDefaultIstMonthStr()}.csv`, buildRecipeCostCsv(lastRecRes));
});

// ---- Phase 60B: Site Equipment Hire & Fuel-Log Costing ----
let lastEqfRes = null;
function loadEquipFuelLogs() {
  try { return JSON.parse(localStorage.getItem(EQUIP_FUEL_KEY_PREFIX + (activeWorkspaceUid || "local")) || "[]"); } catch { return []; }
}
function saveEquipFuelLogs(list) {
  try { localStorage.setItem(EQUIP_FUEL_KEY_PREFIX + (activeWorkspaceUid || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
}
function renderEquipFuelLogs() {
  const listEl = $("eqf-list");
  const badge = $("eqf-status-badge");
  const csvBtn = $("btn-eqf-csv");
  if (!listEl) return;
  const res = evaluateSiteEquipmentFuelCosting(loadEquipFuelLogs());
  lastEqfRes = res;
  if (csvBtn) csvBtn.classList.toggle("hidden", !res.rows.length);
  if (badge) badge.textContent = `${res.logCount} Logs · ${formatInr(res.totalCombinedInr)} (${formatInr(res.avgBurnPerHourInr)}/hr)`;
  if (!res.rows.length) {
    listEl.innerHTML = '<div class="small-muted" style="font-size:12px;">No machinery/fuel logs yet. Add equipment hours above or tap <strong>Sample Site Logs</strong>.</div>';
    return;
  }
  listEl.innerHTML = res.rows.slice(0, 10).map((r) => `
    <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
      <span><strong>${escapeHtml(r.equipmentName)}</strong> · ${r.hoursWorked}h hire (${formatInr(r.hireCostInr)}) + ${r.dieselLiters}L diesel (${formatInr(r.fuelCostInr)})</span>
      <strong>${formatInr(r.totalCostInr)} (${formatInr(r.costPerHourInr)}/h)</strong>
    </div>
  `).join("");
}
$("btn-eqf-add")?.addEventListener("click", () => {
  const equipmentName = ($("eqf-name")?.value || "").trim();
  if (!equipmentName) { flashAlert("Enter Equipment Name.", "warn"); return; }
  const list = loadEquipFuelLogs();
  list.unshift({ id: `eq_${Date.now().toString(36)}`, siteName: "Main Site", equipmentName, hoursWorked: Number($("eqf-hrs")?.value || 1), hourlyHireRateInr: Number($("eqf-rate")?.value || 0), dieselLiters: Number($("eqf-diesel")?.value || 0), dieselRateInr: 92 });
  saveEquipFuelLogs(list);
  if ($("eqf-name")) $("eqf-name").value = "";
  renderEquipFuelLogs();
});
$("btn-eqf-sample")?.addEventListener("click", () => {
  saveEquipFuelLogs([
    { id: "eq1", siteName: "Tower A", equipmentName: "JCB 3DX Backhoe", hoursWorked: 8, hourlyHireRateInr: 1100, dieselLiters: 42, dieselRateInr: 92 },
    { id: "eq2", siteName: "Tower B", equipmentName: "Concrete Transit Mixer", hoursWorked: 6, hourlyHireRateInr: 1450, dieselLiters: 30, dieselRateInr: 92 }
  ]);
  renderEquipFuelLogs();
});
$("btn-eqf-csv")?.addEventListener("click", () => {
  if (lastEqfRes) downloadCsvBlob(`BuildFlow-Equipment-Fuel-${getDefaultIstMonthStr()}.csv`, buildEquipmentFuelCsv(lastEqfRes));
});

// ---- Phase 60C: Dead-Stock / Slow-Moving Inventory Liquidation Planner ----
let lastDslRes = null;
$("btn-dsl-run")?.addEventListener("click", () => {
  const lines = ($("dsl-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "sku").map((c) => ({
    sku: c[0], itemName: c[1], qty: Number(c[2] || 0), unitCostInr: Number(c[3] || 0), lastSaleDate: c[4]
  }));
  if (!items.length) { flashAlert("Paste inventory aging lines or tap 'Sample Aging Stock'.", "warn"); return; }
  const res = evaluateDeadStockLiquidationPlan(items);
  lastDslRes = res;
  if ($("btn-dsl-csv")) $("btn-dsl-csv").classList.remove("hidden");
  if ($("dsl-status-badge")) { $("dsl-status-badge").className = res.deadStockValueInr > 0 ? "badge badge-suspended" : "badge badge-active"; $("dsl-status-badge").textContent = `Blocked ${formatInr(res.totalBlockedCapitalInr)} · Recover ${formatInr(res.projectedCashRecoveryInr)}`; }
  if ($("dsl-list")) {
    $("dsl-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><code>${escapeHtml(r.sku)}</code> <strong>${escapeHtml(r.itemName)}</strong> <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.bucket)} (${r.idleDays}d)</span></span>
        <span>${formatInr(r.stockValueInr)} → <strong>${r.suggestedDiscPct}% Off (${formatInr(r.projectedRecoveryInr)})</strong></span>
      </div>
    `).join("");
  }
});
$("btn-dsl-sample")?.addEventListener("click", () => {
  const t = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  if ($("dsl-lines-input")) $("dsl-lines-input").value = `OLD-01, Winter Jacket XL, 40, 650, ${addCalendarDaysIso(t, -210)}\nSLW-02, Ceramic Lamp Set, 25, 480, ${addCalendarDaysIso(t, -135)}\nMOV-03, Cotton Bedsheet, 30, 520, ${addCalendarDaysIso(t, -75)}`;
  $("btn-dsl-run")?.click();
});
$("btn-dsl-csv")?.addEventListener("click", () => {
  if (lastDslRes) downloadCsvBlob(`StockFlow-Dead-Stock-${getDefaultIstMonthStr()}.csv`, buildDeadStockCsv(lastDslRes));
});

// ---- Phase 61A: Employee Gratuity, Bonus & Leave-Encashment Liability Estimator ----
let lastGratRes = null;
$("btn-grat-run")?.addEventListener("click", () => {
  const lines = ($("grat-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const staff = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 4 && c[0].toLowerCase() !== "staffname").map((c) => ({
    staffName: c[0], basicDaMonthlyInr: Number(c[1] || 0), yearsOfService: Number(c[2] || 0), unusedLeaveDays: Number(c[3] || 0)
  }));
  if (!staff.length) { flashAlert("Paste staff roster or tap 'Sample Staff'.", "warn"); return; }
  const res = computeEmployeeGratuityBonusLiability(staff);
  lastGratRes = res;
  if ($("btn-grat-csv")) $("btn-grat-csv").classList.remove("hidden");
  if ($("grat-status-badge")) { $("grat-status-badge").className = "badge badge-active"; $("grat-status-badge").textContent = `Total Liability: ${formatInr(res.grandTotalLiabilityInr)}`; }
  if ($("grat-list")) {
    $("grat-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.staffName)}</strong> (${r.completedYears} yrs) · Gratuity ${formatInr(r.gratuityInr)} · Bonus ${formatInr(r.annualBonusInr)} · Leave ${formatInr(r.leaveEncashInr)}</span>
        <strong>${formatInr(r.totalStaffLiabilityInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-grat-sample")?.addEventListener("click", () => {
  if ($("grat-lines-input")) $("grat-lines-input").value = "Ramesh Rao, 26000, 6.6, 18\nPriya Nair, 32000, 5.2, 12\nVikram Das, 18000, 3.4, 8";
  $("btn-grat-run")?.click();
});
$("btn-grat-csv")?.addEventListener("click", () => {
  if (lastGratRes) downloadCsvBlob(`HRMSFlow-Gratuity-Bonus-${getDefaultIstMonthStr()}.csv`, buildGratuityBonusCsv(lastGratRes));
});

// ---- Phase 61B: Lead-Source CAC & Conversion-Channel ROI Scorecard ----
let lastCacRes = null;
$("btn-cac-run")?.addEventListener("click", () => {
  const lines = ($("cac-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const channels = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "channel").map((c) => ({
    channelName: c[0], spendInr: Number(c[1] || 0), leadsCount: Number(c[2] || 0), wonDeals: Number(c[3] || 0), revenueInr: Number(c[4] || 0)
  }));
  if (!channels.length) { flashAlert("Paste channel rows or tap 'Sample Channels'.", "warn"); return; }
  const res = evaluateLeadSourceCacRoi(channels);
  lastCacRes = res;
  if ($("btn-cac-csv")) $("btn-cac-csv").classList.remove("hidden");
  if ($("cac-status-badge")) { $("cac-status-badge").className = "badge badge-active"; $("cac-status-badge").textContent = `Best: ${res.bestChannel} · Blended CAC ${formatInr(res.blendedCacInr)}`; }
  if ($("cac-list")) {
    $("cac-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.channelName)}</strong> · Conv ${r.convPct}% · CPL ${formatInr(r.cplInr)} · CAC ${formatInr(r.cacInr)}</span>
        <strong style="color:#15803d;">ROAS ${r.roas}x (${r.roiPct}% ROI)</strong>
      </div>
    `).join("");
  }
});
$("btn-cac-sample")?.addEventListener("click", () => {
  if ($("cac-lines-input")) $("cac-lines-input").value = "WhatsApp Referrals, 4000, 45, 16, 360000\nIndiaMART B2B, 25000, 120, 18, 420000\nMeta Lead Ads, 30000, 210, 9, 135000";
  $("btn-cac-run")?.click();
});
$("btn-cac-csv")?.addEventListener("click", () => {
  if (lastCacRes) downloadCsvBlob(`CRMSFlow-Channel-CAC-ROI-${getDefaultIstMonthStr()}.csv`, buildLeadCacRoiCsv(lastCacRes));
});

// ---- Phase 61C: Van-Load Dispatch Weight / Cube Utilization Planner ----
let lastVanRes = null;
$("btn-van-run")?.addEventListener("click", () => {
  const lines = ($("van-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const stops = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 4 && c[0].toLowerCase() !== "outletname").map((c) => ({
    outletName: c[0], cartons: Number(c[1] || 1), weightKg: Number(c[2] || 0), volumeCft: Number(c[3] || 0)
  }));
  if (!stops.length) { flashAlert("Paste dispatch stops or tap 'Sample Dispatch Load'.", "warn"); return; }
  const res = computeVanLoadUtilization({ vehicleId: $("van-vehicle")?.value || "BOLERO_PU", stops });
  lastVanRes = res;
  if ($("btn-van-csv")) $("btn-van-csv").classList.remove("hidden");
  if ($("van-kpi-grid")) {
    $("van-kpi-grid").innerHTML = `
      <div style="background:${res.overloaded ? "#fef2f2" : "#f0fdf4"};border:1px solid #cbd5e1;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Load Status</div><strong style="color:${res.overloaded ? "#dc2626" : "#15803d"};">${escapeHtml(res.status)}</strong></div>
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Weight Fill</div><strong>${res.totalWeightKg} kg (${res.weightFillPct}%)</strong></div>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Cube Fill</div><strong style="color:#1D4ED8;">${res.totalVolumeCft} CFT (${res.volumeFillPct}%)</strong></div>
    `;
  }
});
$("btn-van-sample")?.addEventListener("click", () => {
  if ($("van-lines-input")) $("van-lines-input").value = "Metro Supermart, 28, 420, 62\nKaveri Wholesale, 35, 510, 74\nSri Laxmi Stores, 22, 340, 48";
  $("btn-van-run")?.click();
});
$("btn-van-csv")?.addEventListener("click", () => {
  if (lastVanRes) downloadCsvBlob(`DistributionFlow-Van-Load-${getDefaultIstMonthStr()}.csv`, buildVanLoadCsv(lastVanRes));
});

renderEquipFuelLogs();

// ===== v54.0 PHASE 63 & 64 INTERACTIVE CONTROLLERS =====
// ---- Phase 63A: Stock-Count Shrinkage & Pilferage Variance Auditor ----
let lastShkRes = null;
$("btn-shk-run")?.addEventListener("click", () => {
  const lines = ($("shk-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "sku").map((c) => ({
    sku: c[0], itemName: c[1], bookQty: Number(c[2] || 0), physicalQty: Number(c[3] || 0), unitCostInr: Number(c[4] || 0)
  }));
  if (!items.length) { flashAlert("Paste count lines or tap 'Sample Count'.", "warn"); return; }
  const res = auditStockShrinkageVariance(items);
  lastShkRes = res;
  if ($("btn-shk-csv")) $("btn-shk-csv").classList.remove("hidden");
  if ($("shk-status-badge")) { $("shk-status-badge").className = res.auditVerdict === "PILFERAGE_AUDIT_REQUIRED" ? "badge badge-suspended" : "badge badge-active"; $("shk-status-badge").textContent = `Shrinkage ${res.overallShrinkagePct}% (${formatInr(res.totalShrinkageLossInr)})`; }
  if ($("shk-list")) {
    $("shk-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><code>${escapeHtml(r.sku)}</code> <strong>${escapeHtml(r.itemName)}</strong> (Book ${r.bookQty} vs Phys ${r.physicalQty}) <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span></span>
        <strong>${formatInr(r.varianceValueInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-shk-sample")?.addEventListener("click", () => {
  if ($("shk-lines-input")) $("shk-lines-input").value = "OIL1L, Sunflower Oil 1L, 120, 112, 145\nCAS500, Cashew W320 500g, 60, 56, 480\nATT10, Chakki Atta 10kg, 80, 80, 390";
  $("btn-shk-run")?.click();
});
$("btn-shk-csv")?.addEventListener("click", () => {
  if (lastShkRes) downloadCsvBlob(`StockFlow-Shrinkage-Audit-${getDefaultIstMonthStr()}.csv`, buildStockShrinkageCsv(lastShkRes));
});

// ---- Phase 63B: Construction BOQ Steel/Cement Material-Reconciliation ----
let lastBoqrRes = null;
$("btn-boqr-run")?.addEventListener("click", () => {
  const lines = ($("boqr-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const mats = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "material").map((c) => ({
    materialName: c[0], unit: c[1], theoreticalBoqQty: Number(c[2] || 0), allowableWastagePct: Number(c[3] || 3), actualIssuedQty: Number(c[4] || 0), unitRateInr: Number(c[5] || 0)
  }));
  if (!mats.length) { flashAlert("Paste BOQ material lines or tap 'Sample Site Materials'.", "warn"); return; }
  const res = reconcileConstructionBoqMaterials(mats);
  lastBoqrRes = res;
  if ($("btn-boqr-csv")) $("btn-boqr-csv").classList.remove("hidden");
  if ($("boqr-status-badge")) { $("boqr-status-badge").className = res.excessCount > 0 ? "badge badge-suspended" : "badge badge-active"; $("boqr-status-badge").textContent = `Overrun: ${formatInr(res.totalOverrunCostInr)} (${res.excessCount} Alert)`; }
  if ($("boqr-list")) {
    $("boqr-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.materialName)}</strong> (Max ${r.allowedMaxQty} vs Issued ${r.actualIssuedQty} ${escapeHtml(r.unit)}) <span class="badge ${r.tone === "error" ? "badge-suspended" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span></span>
        <strong>Overrun ${formatInr(r.overrunCostInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-boqr-sample")?.addEventListener("click", () => {
  if ($("boqr-lines-input")) $("boqr-lines-input").value = "TMT Steel Fe550, MT, 25, 3, 27.2, 62000\nOPC 53 Cement, BAG, 800, 2, 812, 385\nRiver Sand, CFT, 2500, 5, 2720, 65";
  $("btn-boqr-run")?.click();
});
$("btn-boqr-csv")?.addEventListener("click", () => {
  if (lastBoqrRes) downloadCsvBlob(`BuildFlow-BOQ-Material-Recon-${getDefaultIstMonthStr()}.csv`, buildBoqMaterialReconCsv(lastBoqrRes));
});

// ---- Phase 63C: Restaurant Table-Turnover & Peak-Hour Menu Engineering Matrix ----
let lastMemRes = null;
$("btn-mem-run")?.addEventListener("click", () => {
  const lines = ($("mem-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const dishes = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 4 && c[0].toLowerCase() !== "dishname").map((c) => ({
    dishName: c[0], unitsSold: Number(c[1] || 0), menuPriceInr: Number(c[2] || 0), foodCostInr: Number(c[3] || 0)
  }));
  if (!dishes.length) { flashAlert("Paste dish rows or tap 'Sample Menu'.", "warn"); return; }
  const res = evaluateMenuEngineeringMatrix({ totalSeats: $("mem-seats")?.value || 40, peakHoursCount: $("mem-hrs")?.value || 4, dishes });
  lastMemRes = res;
  if ($("btn-mem-csv")) $("btn-mem-csv").classList.remove("hidden");
  if ($("mem-status-badge")) { $("mem-status-badge").className = "badge badge-active"; $("mem-status-badge").textContent = `Turnover ${res.seatTurnoverRate}x · RevPASH ${formatInr(res.revPashInr)}`; }
  if ($("mem-list")) {
    $("mem-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><span class="badge ${r.quadrant === "STAR" ? "badge-active" : r.quadrant === "DOG" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.quadrant)}</span> <strong>${escapeHtml(r.dishName)}</strong> (${r.unitsSold} sold · ${r.mixPct}%)</span>
        <strong>Margin ${formatInr(r.unitMarginInr)}/u</strong>
      </div>
    `).join("");
  }
});
$("btn-mem-sample")?.addEventListener("click", () => {
  if ($("mem-lines-input")) $("mem-lines-input").value = "Paneer Butter Masala, 85, 340, 105\nMasala Dosa, 120, 140, 48\nTruffle Mushroom Pasta, 18, 460, 145\nPlain Soup, 14, 150, 72";
  $("btn-mem-run")?.click();
});
$("btn-mem-csv")?.addEventListener("click", () => {
  if (lastMemRes) downloadCsvBlob(`RestaurantFlow-Menu-Matrix-${getDefaultIstMonthStr()}.csv`, buildMenuEngineeringCsv(lastMemRes));
});

// ---- Phase 64A: Employee FnF Settlement & Experience Letter Generator ----
if ($("fnf-lwd") && !$("fnf-lwd").value) $("fnf-lwd").value = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
let lastFnfRes = null;
function runEmployeeFnfCalc() {
  const kpiEl = $("fnf-kpi-grid");
  const badge = $("fnf-status-badge");
  if (!kpiEl) return;
  const res = computeEmployeeFnfSettlement({
    companyName: customerProfile?.companyName || "My Business",
    employeeName: ($("fnf-name")?.value || "Employee").trim(),
    designation: ($("fnf-desig")?.value || "Executive").trim(),
    joiningDate: $("fnf-join")?.value || "2020-06-01",
    lastWorkingDate: $("fnf-lwd")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
    monthlyGrossInr: $("fnf-gross")?.value || 0,
    workedDaysInFinalMonth: $("fnf-days")?.value || 0,
    unusedLeaveDays: $("fnf-leave")?.value || 0,
    noticeShortfallDays: $("fnf-notice")?.value || 0
  });
  lastFnfRes = res;
  if (badge) badge.textContent = `Net FnF: ${formatInr(res.netFnfPayableInr)} (${res.completedYears} yrs)`;
  kpiEl.innerHTML = `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Pro-Rata Salary</div><strong>${formatInr(res.proRataSalaryInr)}</strong></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Gratuity + Leave</div><strong style="color:#1D4ED8;">${formatInr(res.gratuityInr + res.leaveEncashmentInr)}</strong></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Net FnF Payable</div><strong style="color:#15803d;">${formatInr(res.netFnfPayableInr)}</strong></div>
  `;
}
$("btn-fnf-calc")?.addEventListener("click", () => { runEmployeeFnfCalc(); flashAlert("Calculated Employee FnF Settlement!", "ok"); });
$("btn-fnf-print")?.addEventListener("click", () => {
  if (!lastFnfRes) runEmployeeFnfCalc();
  printHtmlViaHiddenIframe(buildFnfAndExperienceLetterHtml(lastFnfRes));
});

// ---- Phase 64B: Sales-Pipeline Revenue Forecast (Weighted Stage Probability) ----
let lastWpfRes = null;
$("btn-wpf-run")?.addEventListener("click", () => {
  const lines = ($("wpf-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const deals = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 4 && c[0].toLowerCase() !== "dealname").map((c) => ({
    dealName: c[0], ownerName: c[1], stage: c[2], dealValueInr: Number(c[3] || 0)
  }));
  if (!deals.length) { flashAlert("Paste pipeline deals or tap 'Sample Pipeline'.", "warn"); return; }
  const res = computeWeightedPipelineForecast({ monthlyTargetInr: $("wpf-target")?.value || 0, deals });
  lastWpfRes = res;
  if ($("btn-wpf-csv")) $("btn-wpf-csv").classList.remove("hidden");
  if ($("wpf-status-badge")) { $("wpf-status-badge").className = res.forecastHealth === "ON_TRACK_TO_BEAT" ? "badge badge-active" : "badge badge-trial"; $("wpf-status-badge").textContent = `Weighted ${formatInr(res.totalWeightedInr)} (${res.targetCoveragePct}%)`; }
  if ($("wpf-list")) {
    $("wpf-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.dealName)}</strong> (${escapeHtml(r.ownerName)}) · <span class="badge badge-trial" style="font-size:10px;">${escapeHtml(r.stage)} ${r.probabilityPct}%</span></span>
        <strong>${formatInr(r.weightedValueInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-wpf-sample")?.addEventListener("click", () => {
  if ($("wpf-lines-input")) $("wpf-lines-input").value = "Metro Chain ERP, Arjun, COMMIT, 240000\nKaveri Infra Deal, Neha, NEGOTIATION, 320000\nApex Retail Rollout, Kiran, PROPOSAL, 180000\nNew Lead Co, Arjun, QUALIFIED, 120000";
  $("btn-wpf-run")?.click();
});
$("btn-wpf-csv")?.addEventListener("click", () => {
  if (lastWpfRes) downloadCsvBlob(`CRMSFlow-Weighted-Forecast-${getDefaultIstMonthStr()}.csv`, buildPipelineForecastCsv(lastWpfRes));
});

// ---- Phase 64C: Distributor Secondary-Sales & Retailer Stock-In-Trade (SIT) Tracker ----
let lastSitRes = null;
$("btn-sit-run")?.addEventListener("click", () => {
  const lines = ($("sit-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rets = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "retailer").map((c) => ({
    retailerName: c[0], beatName: c[1], openingSitInr: Number(c[2] || 0), primaryPurchaseInr: Number(c[3] || 0), secondarySalesInr: Number(c[4] || 0)
  }));
  if (!rets.length) { flashAlert("Paste retailer SIT rows or tap 'Sample Retailers'.", "warn"); return; }
  const res = evaluateSecondarySalesSit(rets, 30);
  lastSitRes = res;
  if ($("btn-sit-csv")) $("btn-sit-csv").classList.remove("hidden");
  if ($("sit-status-badge")) { $("sit-status-badge").className = res.stockoutRiskCount > 0 ? "badge badge-suspended" : "badge badge-active"; $("sit-status-badge").textContent = `Sec/Pri ${res.secondaryToPrimaryPct}% · Closing SIT ${formatInr(res.totalClosingSitInr)}`; }
  if ($("sit-list")) {
    $("sit-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.retailerName)}</strong> (${escapeHtml(r.beatName)}) · DOS: <strong>${r.dosDays}d</strong> <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.health)}</span></span>
        <strong>SIT ${formatInr(r.closingSitInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-sit-sample")?.addEventListener("click", () => {
  if ($("sit-lines-input")) $("sit-lines-input").value = "Kaveri Supermart, South, 80000, 140000, 195000\nMetro Mart, East, 120000, 200000, 110000\nSri Laxmi Kirana, West, 60000, 90000, 105000";
  $("btn-sit-run")?.click();
});
$("btn-sit-csv")?.addEventListener("click", () => {
  if (lastSitRes) downloadCsvBlob(`DistributionFlow-Secondary-SIT-${getDefaultIstMonthStr()}.csv`, buildSecondarySitCsv(lastSitRes));
});

runEmployeeFnfCalc();

// ===== v55.0 PHASE 66 & 67 INTERACTIVE CONTROLLERS =====
// ---- Phase 66A: MOQ & EOQ Purchase Planner ----
let lastEoqRes = null;
$("btn-eoq-run")?.addEventListener("click", () => {
  const lines = ($("eoq-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 7 && c[0].toLowerCase() !== "sku").map((c) => ({
    sku: c[0], itemName: c[1], annualDemandQty: Number(c[2] || 0), unitCostInr: Number(c[3] || 1), moqQty: Number(c[4] || 1), leadTimeDays: Number(c[5] || 5), currentStockQty: Number(c[6] || 0)
  }));
  if (!items.length) { flashAlert("Paste SKU lines or tap 'Sample SKUs'.", "warn"); return; }
  const res = computeMoqEoqPurchasePlan(items);
  lastEoqRes = res;
  if ($("btn-eoq-csv")) $("btn-eoq-csv").classList.remove("hidden");
  if ($("eoq-status-badge")) { $("eoq-status-badge").className = res.reorderNowCount > 0 ? "badge badge-trial" : "badge badge-active"; $("eoq-status-badge").textContent = `${res.reorderNowCount} To Order · ${formatInr(res.totalOrderValueInr)}`; }
  if ($("eoq-list")) {
    $("eoq-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><code>${escapeHtml(r.sku)}</code> <strong>${escapeHtml(r.itemName)}</strong> (EOQ ${r.eoqQty} · MOQ ${r.moqQty} · ROP ${r.reorderPointQty}) <span class="badge ${r.needsReorder ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span></span>
        <strong>Order ${r.recommendedOrderQty} (${formatInr(r.orderValueInr)})</strong>
      </div>
    `).join("");
  }
});
$("btn-eoq-sample")?.addEventListener("click", () => {
  if ($("eoq-lines-input")) $("eoq-lines-input").value = "OIL1L, Sunflower Oil 1L, 7300, 140, 200, 5, 110\nRICE25, Sona Masoori 25kg, 2400, 1250, 150, 7, 45\nSALT1, Iodized Salt 1kg, 10000, 22, 500, 4, 480";
  $("btn-eoq-run")?.click();
});
$("btn-eoq-csv")?.addEventListener("click", () => {
  if (lastEoqRes) downloadCsvBlob(`StockFlow-MOQ-EOQ-Plan-${getDefaultIstMonthStr()}.csv`, buildMoqEoqCsv(lastEoqRes));
});

// ---- Phase 66B: Construction Site-Progress S-Curve & Milestone Billing Tracker ----
let lastScvRes = null;
$("btn-scv-run")?.addEventListener("click", () => {
  const lines = ($("scv-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const milestones = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "stage").map((c) => ({
    stageName: c[0], weightPct: Number(c[1] || 0), plannedPct: Number(c[2] || 0), actualPct: Number(c[3] || 0), billedInr: Number(c[4] || 0)
  }));
  if (!milestones.length) { flashAlert("Paste milestone rows or tap 'Sample Project'.", "warn"); return; }
  const res = evaluateConstructionSCurveMilestones({ contractValueInr: $("scv-contract")?.value || 0, milestones });
  lastScvRes = res;
  if ($("btn-scv-csv")) $("btn-scv-csv").classList.remove("hidden");
  if ($("scv-status-badge")) { $("scv-status-badge").className = res.scheduleHealth === "DELAY_ALERT" ? "badge badge-suspended" : "badge badge-active"; $("scv-status-badge").textContent = `SPI ${res.schedulePerformanceIndex} · Unbilled ${formatInr(res.totalUnbilledReadyInr)}`; }
  if ($("scv-list")) {
    $("scv-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.stageName)}</strong> (Plan ${r.plannedPct}% vs Act ${r.actualPct}%) <span class="badge ${r.status === "BEHIND_SCHEDULE" ? "badge-suspended" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span></span>
        <strong>Unbilled ${formatInr(r.unbilledEligibleInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-scv-sample")?.addEventListener("click", () => {
  if ($("scv-lines-input")) $("scv-lines-input").value = "Foundation, 20, 100, 100, 2000000\nSuperstructure, 40, 80, 75, 2400000\nMEP & Finishing, 40, 25, 15, 400000";
  $("btn-scv-run")?.click();
});
$("btn-scv-csv")?.addEventListener("click", () => {
  if (lastScvRes) downloadCsvBlob(`BuildFlow-SCurve-Milestones-${getDefaultIstMonthStr()}.csv`, buildSCurveMilestonesCsv(lastScvRes));
});

// ---- Phase 66C: Kitchen Prep-List & Par-Level Daily Indent Generator ----
let lastKpiRes = null;
$("btn-kpi-run")?.addEventListener("click", () => {
  const lines = ($("kpi-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const ingredients = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "ingredient").map((c) => ({
    name: c[0], unit: c[1], qtyPerCover: Number(c[2] || 0), closingStockQty: Number(c[3] || 0), unitRateInr: Number(c[4] || 0)
  }));
  if (!ingredients.length) { flashAlert("Paste kitchen ingredients or tap 'Sample Kitchen Par'.", "warn"); return; }
  const res = buildKitchenPrepDailyIndent({ expectedCovers: $("kpi-covers")?.value || 100, parBufferPct: $("kpi-buf")?.value ?? 15, ingredients });
  lastKpiRes = res;
  if ($("btn-kpi-csv")) $("btn-kpi-csv").classList.remove("hidden");
  if ($("kpi-status-badge")) { $("kpi-status-badge").className = "badge badge-active"; $("kpi-status-badge").textContent = `${res.itemsToOrderCount} To Indent · ${formatInr(res.totalIndentCostInr)}`; }
  if ($("kpi-list")) {
    $("kpi-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.name)}</strong> (Par ${r.parTargetQty} − Stock ${r.closingStockQty} ${escapeHtml(r.unit)})</span>
        <strong>Indent ${r.indentQty} ${escapeHtml(r.unit)} (${formatInr(r.indentCostInr)})</strong>
      </div>
    `).join("");
  }
});
$("btn-kpi-sample")?.addEventListener("click", () => {
  if ($("kpi-lines-input")) $("kpi-lines-input").value = "Paneer, KG, 0.08, 4.5, 380\nBasmati Rice, KG, 0.12, 10, 110\nCooking Oil, L, 0.04, 12, 145";
  $("btn-kpi-run")?.click();
});
$("btn-kpi-csv")?.addEventListener("click", () => {
  if (lastKpiRes) downloadCsvBlob(`RestaurantFlow-Kitchen-Indent-${getDefaultIstMonthStr()}.csv`, buildKitchenPrepIndentCsv(lastKpiRes));
});

// ---- Phase 67A: Shift-Roster Overtime & Night-Allowance Calculator ----
let lastSotRes = null;
$("btn-sot-run")?.addEventListener("click", () => {
  const lines = ($("sot-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const employees = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "staffname").map((c) => ({
    staffName: c[0], monthlyBasicInr: Number(c[1] || 0), otHours: Number(c[2] || 0), nightShifts: Number(c[3] || 0), holidayDutyDays: Number(c[4] || 0)
  }));
  if (!employees.length) { flashAlert("Paste roster lines or tap 'Sample Roster'.", "warn"); return; }
  const res = computeShiftOvertimeAllowance({ employees });
  lastSotRes = res;
  if ($("btn-sot-csv")) $("btn-sot-csv").classList.remove("hidden");
  if ($("sot-status-badge")) { $("sot-status-badge").className = "badge badge-active"; $("sot-status-badge").textContent = `Extra Payout: ${formatInr(res.grandExtraPayoutInr)}`; }
  if ($("sot-list")) {
    $("sot-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.staffName)}</strong> · OT ${r.otHours}h (${formatInr(r.otPayInr)}) · Night ${r.nightShifts} (${formatInr(r.nightAllowanceInr)})</span>
        <strong>${formatInr(r.totalExtraPayInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-sot-sample")?.addEventListener("click", () => {
  if ($("sot-lines-input")) $("sot-lines-input").value = "Manoj Yadav, 20800, 14, 6, 1\nDeepak Verma, 26000, 8, 10, 0";
  $("btn-sot-run")?.click();
});
$("btn-sot-csv")?.addEventListener("click", () => {
  if (lastSotRes) downloadCsvBlob(`HRMSFlow-Shift-OT-Allowance-${getDefaultIstMonthStr()}.csv`, buildShiftOvertimeCsv(lastSotRes));
});

// ---- Phase 67B: Customer Support SLA & Ticket-Escalation Aging Desk ----
let lastSlaRes = null;
$("btn-sla-run")?.addEventListener("click", () => {
  const lines = ($("sla-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tickets = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "ticketno").map((c) => ({
    ticketNo: c[0], customerName: c[1], priority: c[2], elapsedHours: Number(c[3] || 0), firstResponded: c[4] === "1" || c[4].toLowerCase() === "true", status: c[5]
  }));
  if (!tickets.length) { flashAlert("Paste ticket rows or tap 'Sample Tickets'.", "warn"); return; }
  const res = evaluateSupportSlaAging(tickets);
  lastSlaRes = res;
  if ($("btn-sla-csv")) $("btn-sla-csv").classList.remove("hidden");
  if ($("sla-status-badge")) { $("sla-status-badge").className = res.breachedCount > 0 ? "badge badge-suspended" : "badge badge-active"; $("sla-status-badge").textContent = `SLA ${res.slaCompliancePct}% · ${res.breachedCount} Breached`; }
  if ($("sla-list")) {
    $("sla-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><code>${escapeHtml(r.ticketNo)}</code> <strong>${escapeHtml(r.customerName)}</strong> (${escapeHtml(r.priority)} · ${r.elapsedHours}h/${r.targetResolutionHrs}h)</span>
        <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.slaState)}</span>
      </div>
    `).join("");
  }
});
$("btn-sla-sample")?.addEventListener("click", () => {
  if ($("sla-lines-input")) $("sla-lines-input").value = "TK-101, Apex Retail, CRITICAL, 9.5, 1, OPEN\nTK-102, Metro Mart, HIGH, 20, 1, OPEN\nTK-103, Kaveri Store, MEDIUM, 12, 1, OPEN\nTK-104, Surya Foods, HIGH, 14, 1, RESOLVED";
  $("btn-sla-run")?.click();
});
$("btn-sla-csv")?.addEventListener("click", () => {
  if (lastSlaRes) downloadCsvBlob(`CRMSFlow-Support-SLA-${getDefaultIstMonthStr()}.csv`, buildSupportSlaCsv(lastSlaRes));
});

// ---- Phase 67C: Retailer Credit-Score & Auto-Limit Recommender ----
let lastRcsRes = null;
$("btn-rcs-run")?.addEventListener("click", () => {
  const lines = ($("rcs-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const retailers = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "retailer").map((c) => ({
    retailerName: c[0], monthlyTurnoverInr: Number(c[1] || 0), onTimePaymentPct: Number(c[2] || 80), avgPaymentDays: Number(c[3] || 30), bouncedCheques12m: Number(c[4] || 0), currentLimitInr: Number(c[5] || 0)
  }));
  if (!retailers.length) { flashAlert("Paste retailer rows or tap 'Sample Retailers'.", "warn"); return; }
  const res = computeRetailerCreditScore(retailers);
  lastRcsRes = res;
  if ($("btn-rcs-csv")) $("btn-rcs-csv").classList.remove("hidden");
  if ($("rcs-status-badge")) { $("rcs-status-badge").className = "badge badge-active"; $("rcs-status-badge").textContent = `${res.primeCount} Prime · ${res.codOnlyCount} COD-Only`; }
  if ($("rcs-list")) {
    $("rcs-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.retailerName)}</strong> · Score <strong>${r.creditScore}/100</strong> <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "ok" ? "badge-active" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.riskTier)}</span></span>
        <strong>Rec Limit: ${formatInr(r.recommendedLimitInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-rcs-sample")?.addEventListener("click", () => {
  if ($("rcs-lines-input")) $("rcs-lines-input").value = "Kaveri Supermart, 250000, 96, 18, 0, 200000\nMetro Mart, 180000, 82, 28, 1, 150000\nOld Bazaar Traders, 120000, 45, 58, 3, 100000";
  $("btn-rcs-run")?.click();
});
$("btn-rcs-csv")?.addEventListener("click", () => {
  if (lastRcsRes) downloadCsvBlob(`DistributionFlow-Credit-Scores-${getDefaultIstMonthStr()}.csv`, buildRetailerCreditScoreCsv(lastRcsRes));
});
