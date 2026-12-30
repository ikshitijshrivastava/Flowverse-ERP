// FlowVerse-ERP Lazy-Loaded Non-Accounting 1-Tap Tool Controllers (v66.1.0 — Track T1)
// Loaded strictly on demand via dynamic `import("/tools/hub-controllers-lazy.js")` when a user opens a tool panel!
import {
  FLOWVERSE_APPS,
  getFvPrefixedAppNameHtml,
  getFlowVerseFullAppLockupHtml,
  FLOWVERSE_TOOL_REGISTRY,
  STAFF_EXPENSE_KEY_PREFIX,
  RA_RETENTION_KEY_PREFIX,
  SCRAP_RECOVERY_KEY_PREFIX,
  EQUIP_FUEL_KEY_PREFIX,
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
  buildRetailerCreditScoreCsv
} from "/firebase-config.js";
import {
  auditRetailCashierShiftTill,
  buildCashierTillCsv,
  reconcileAggregatorPayouts,
  buildAggregatorReconCsv,
  traceBatchRecallImpact,
  buildBatchRecallWhatsAppNotice,
  buildBatchRecallCsv,
  computeBbsSteelWeight,
  buildBbsSteelCsv,
  evaluatePrincipalClaimsLedger,
  buildPrincipalClaimsCsv,
  computeEmployeeLoanRecoverySchedule,
  buildEmployeeLoanScheduleCsv,
  evaluateCustomerWinBackPlaybook,
  buildWinBackWhatsAppText,
  buildWinBackCsv,
  evaluateRetailCategoryGmroi,
  buildCategoryGmroiCsv,
  simulateTerritoryQuotaIncentive,
  buildTerritoryIncentiveCsv,
  evaluateConstructionDlpCalendar,
  buildDlpCalendarCsv,
  computeBanquetCateringEvent,
  buildBanquetEventCsv,
  buildOfferLetterCtcAndProbation,
  buildOfferLetterPrintableHtml,
  computeImportLandedCostAllocation,
  buildImportLandedCostCsv,
  searchGlobalFlowverseCommands,
  buildExecutiveBriefingPreset,
  buildGuidedDemoTourPack
} from "/tools/ops-engines.js";

let initialized = false;
let lazyHandlers = {};

export function initLazyHubTools(ctx) {
  if (initialized) return lazyHandlers;
  initialized = true;
  const {
    $,
    getWorkspaceUid,
    getCustomerProfile,
    formatInr,
    escapeHtml,
    flashAlert,
    downloadCsvBlob,
    printHtmlViaHiddenIframe,
    getDefaultIstMonthStr,
    addCalendarDaysIso,
    buildWhatsAppUrl
  } = ctx;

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
    try { return JSON.parse(localStorage.getItem(STAFF_EXPENSE_KEY_PREFIX + (getWorkspaceUid() || "local")) || "[]"); } catch { return []; }
  }
  function saveStaffClaims(list) {
    try { localStorage.setItem(STAFF_EXPENSE_KEY_PREFIX + (getWorkspaceUid() || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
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
      companyName: getCustomerProfile()?.companyName || "FlowVerse Business",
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
    try { return JSON.parse(localStorage.getItem(RA_RETENTION_KEY_PREFIX + (getWorkspaceUid() || "local")) || "[]"); } catch { return []; }
  }
  function saveRaBills(list) {
    try { localStorage.setItem(RA_RETENTION_KEY_PREFIX + (getWorkspaceUid() || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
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
    try { return JSON.parse(localStorage.getItem(SCRAP_RECOVERY_KEY_PREFIX + (getWorkspaceUid() || "local")) || "[]"); } catch { return []; }
  }
  function saveScrapLots(list) {
    try { localStorage.setItem(SCRAP_RECOVERY_KEY_PREFIX + (getWorkspaceUid() || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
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
        const wa = buildWhatsAppUrl(r.phone, buildAmcRenewalFollowUpText({ companyName: getCustomerProfile()?.companyName || "Business", item: r }));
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
    try { return JSON.parse(localStorage.getItem(EQUIP_FUEL_KEY_PREFIX + (getWorkspaceUid() || "local")) || "[]"); } catch { return []; }
  }
  function saveEquipFuelLogs(list) {
    try { localStorage.setItem(EQUIP_FUEL_KEY_PREFIX + (getWorkspaceUid() || "local"), JSON.stringify(list.slice(0, 150))); } catch {}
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
      companyName: getCustomerProfile()?.companyName || "My Business",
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

  // ===== v56.0 PHASE 69 & 70 INTERACTIVE CONTROLLERS (POWERED BY /tools/ops-engines.js) =====
  // ---- Phase 69A: Retail Cashier Shift-Handover & Blind Till-Variance Auditor ----
  let lastTillRes = null;
  function runCashierTillAudit() {
    const res = auditRetailCashierShiftTill({
      cashierName: ($("till-cashier")?.value || "Cashier").trim(),
      openingFloatInr: $("till-open")?.value || 0,
      posCashSalesInr: $("till-sales")?.value || 0,
      posCashRefundsInr: $("till-refunds")?.value || 0,
      posUpiCardExpectedInr: $("till-exp-upi")?.value || 0,
      actualUpiCardSlipsInr: $("till-act-upi")?.value || 0,
      denominations: {
        500: $("till-n500")?.value || 0,
        200: $("till-n200")?.value || 0,
        100: $("till-n100")?.value || 0,
        50: $("till-n50")?.value || 0,
        coinsInr: $("till-coins")?.value || 0
      }
    });
    lastTillRes = res;
    if ($("btn-till-csv")) $("btn-till-csv").classList.remove("hidden");
    if ($("till-status-badge")) {
      $("till-status-badge").className = res.tone === "error" ? "badge badge-suspended" : res.tone === "warn" ? "badge badge-trial" : "badge badge-active";
      $("till-status-badge").textContent = `${res.status} · Var ${formatInr(res.cashVarianceInr)}`;
    }
    if ($("till-kpi-grid")) {
      $("till-kpi-grid").innerHTML = `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Expected Cash</div><strong>${formatInr(res.expectedCashInDrawerInr)}</strong></div>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Physical Counted</div><strong style="color:#1D4ED8;">${formatInr(res.physicalCashCountedInr)}</strong></div>
        <div style="background:${res.cashVarianceInr < 0 ? "#fef2f2" : "#f0fdf4"};border:1px solid #cbd5e1;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Cash Variance</div><strong>${formatInr(res.cashVarianceInr)}</strong></div>
      `;
    }
  }
  $("btn-till-run")?.addEventListener("click", runCashierTillAudit);
  $("btn-till-csv")?.addEventListener("click", () => {
    if (lastTillRes) downloadCsvBlob(`RetailFlow-Shift-Till-${getDefaultIstMonthStr()}.csv`, buildCashierTillCsv(lastTillRes));
  });

  // ---- Phase 69B: Swiggy / Zomato Aggregator Payout & Commission Reconciler ----
  let lastAggRes = null;
  $("btn-agg-run")?.addEventListener("click", () => {
    const lines = ($("agg-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const batches = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "platform").map((c) => ({
      platform: c[0], grossOrderValueInr: Number(c[1] || 0), restaurantDiscountInr: Number(c[2] || 0), commissionPct: Number(c[3] || 22), adSpendInr: Number(c[4] || 0), bankCreditedInr: Number(c[5] || 0)
    }));
    if (!batches.length) { flashAlert("Paste aggregator rows or tap 'Sample Payouts'.", "warn"); return; }
    const res = reconcileAggregatorPayouts(batches);
    lastAggRes = res;
    if ($("btn-agg-csv")) $("btn-agg-csv").classList.remove("hidden");
    if ($("agg-status-badge")) {
      $("agg-status-badge").className = res.totalShortSettlementInr > 0 ? "badge badge-suspended" : "badge badge-active";
      $("agg-status-badge").textContent = `Take Rate ${res.blendedTakeRatePct}% · Short ${formatInr(res.totalShortSettlementInr)}`;
    }
    if ($("agg-list")) {
      $("agg-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><strong>${escapeHtml(r.platform)}</strong> · Exp ${formatInr(r.expectedPayoutInr)} vs Bank ${formatInr(r.bankCreditedInr)} (${r.effectiveTakeRatePct}% take)</span>
          <span class="badge ${r.tone === "error" ? "badge-suspended" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span>
        </div>
      `).join("");
    }
  });
  $("btn-agg-sample")?.addEventListener("click", () => {
    if ($("agg-lines-input")) $("agg-lines-input").value = "Swiggy, 185000, 15000, 22, 6500, 112000\nZomato, 210000, 18000, 23, 8000, 129500";
    $("btn-agg-run")?.click();
  });
  $("btn-agg-csv")?.addEventListener("click", () => {
    if (lastAggRes) downloadCsvBlob(`RestaurantFlow-Aggregator-Recon-${getDefaultIstMonthStr()}.csv`, buildAggregatorReconCsv(lastAggRes));
  });

  // ---- Phase 69C: Batch-Recall & Lot-Traceability Impact Finder ----
  let lastBrcRes = null;
  $("btn-brc-run")?.addEventListener("click", () => {
    const targetBatchNo = ($("brc-batch-no")?.value || "").trim().toUpperCase();
    const lines = ($("brc-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const movements = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "direction").map((c) => ({
      direction: c[0], batchNo: c[1], sku: c[2], partyName: c[3], phone: c[4], docNo: c[5], qty: Number(c[6] || 0)
    }));
    if (!movements.length) { flashAlert("Paste batch movements or tap 'Sample Recall'.", "warn"); return; }
    const res = traceBatchRecallImpact({ targetBatchNo, movements });
    lastBrcRes = res;
    if ($("btn-brc-csv")) $("btn-brc-csv").classList.remove("hidden");
    if ($("brc-status-badge")) {
      $("brc-status-badge").className = res.recallSeverity === "URGENT_MARKET_RECALL" ? "badge badge-suspended" : "badge badge-active";
      $("brc-status-badge").textContent = `${res.recallSeverity} · Market ${res.netExposedInMarketQty} / Godown ${res.quarantineInGodownQty}`;
    }
    if ($("brc-list")) {
      $("brc-list").innerHTML = res.affectedBuyers.map((b) => {
        const wa = buildWhatsAppUrl(b.phone, buildBatchRecallWhatsAppNotice({ companyName: getCustomerProfile()?.companyName || "Business", batchNo: res.targetBatchNo, buyer: b }));
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #fecaca;font-size:12px;">
          <span><strong>${escapeHtml(b.customerName)}</strong> · Inv <code>${escapeHtml(b.invoiceNo)}</code> · Qty <strong>${b.qty}</strong></span>
          <a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA Recall</a>
        </div>`;
      }).join("") || '<div class="small-muted" style="font-size:12px;">0 market buyers impacted — entire batch contained in godown.</div>';
    }
  });
  $("btn-brc-sample")?.addEventListener("click", () => {
    if ($("brc-batch-no")) $("brc-batch-no").value = "B2611-A";
    if ($("brc-lines-input")) $("brc-lines-input").value = "IN, B2611-A, MILK500, Dairy Plant Co, , GRN-44, 500\nOUT, B2611-A, MILK500, Kaveri Supermart, 9876543210, INV-801, 180\nOUT, B2611-A, MILK500, Metro Mart, 9876500001, INV-804, 140";
    $("btn-brc-run")?.click();
  });
  $("btn-brc-csv")?.addEventListener("click", () => {
    if (lastBrcRes) downloadCsvBlob(`StockFlow-Batch-Recall-${getDefaultIstMonthStr()}.csv`, buildBatchRecallCsv(lastBrcRes));
  });

  // ---- Phase 70A: Construction Bar-Bending Schedule (BBS) Steel Weight Estimator ----
  let lastBbsRes = null;
  $("btn-bbs-run")?.addEventListener("click", () => {
    const lines = ($("bbs-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const bars = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "barmark").map((c) => ({
      barMark: c[0], element: c[1], diameterMm: Number(c[2] || 12), cuttingLengthM: Number(c[3] || 1), barsPerMember: Number(c[4] || 1), memberCount: Number(c[5] || 1)
    }));
    if (!bars.length) { flashAlert("Paste BBS lines or tap 'Sample BBS'.", "warn"); return; }
    const res = computeBbsSteelWeight({ wastagePct: $("bbs-waste")?.value ?? 3, steelRatePerMtInr: $("bbs-rate")?.value ?? 62000, bars });
    lastBbsRes = res;
    if ($("btn-bbs-csv")) $("btn-bbs-csv").classList.remove("hidden");
    if ($("bbs-status-badge")) {
      $("bbs-status-badge").className = "badge badge-active";
      $("bbs-status-badge").textContent = `${res.grossMt} MT · Est ${formatInr(res.estimatedCostInr)}`;
    }
    if ($("bbs-list")) {
      $("bbs-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><code>${escapeHtml(r.barMark)}</code> <strong>${escapeHtml(r.element)}</strong> · Ø${r.diameterMm}mm × ${r.totalLengthM}m (${r.unitWeightKgPerM} kg/m)</span>
          <strong>${r.weightKg} kg</strong>
        </div>
      `).join("");
    }
  });
  $("btn-bbs-sample")?.addEventListener("click", () => {
    if ($("bbs-lines-input")) $("bbs-lines-input").value = "B1, Roof Beam, 16, 6.4, 4, 12\nC1, Column Main, 20, 4.2, 8, 16\nS1, Slab Mesh, 10, 5.5, 24, 6";
    $("btn-bbs-run")?.click();
  });
  $("btn-bbs-csv")?.addEventListener("click", () => {
    if (lastBbsRes) downloadCsvBlob(`BuildFlow-BBS-Steel-${getDefaultIstMonthStr()}.csv`, buildBbsSteelCsv(lastBbsRes));
  });

  // ---- Phase 70B: Distributor Principal Claims & Damage-Reimbursement Ledger ----
  let lastPclRes = null;
  $("btn-pcl-run")?.addEventListener("click", () => {
    const lines = ($("pcl-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const claims = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "claimno").map((c) => ({
      claimNo: c[0], principalName: c[1], claimType: c[2], claimedAmountInr: Number(c[3] || 0), creditNoteReceivedInr: Number(c[4] || 0), ageDays: Number(c[5] || 0)
    }));
    if (!claims.length) { flashAlert("Paste claim rows or tap 'Sample Claims'.", "warn"); return; }
    const res = evaluatePrincipalClaimsLedger(claims);
    lastPclRes = res;
    if ($("btn-pcl-csv")) $("btn-pcl-csv").classList.remove("hidden");
    if ($("pcl-status-badge")) {
      $("pcl-status-badge").className = res.overdue45dCount > 0 ? "badge badge-suspended" : "badge badge-active";
      $("pcl-status-badge").textContent = `Pending ${formatInr(res.totalPendingInr)} (${res.recoveryPct}% Rec)`;
    }
    if ($("pcl-list")) {
      $("pcl-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><code>${escapeHtml(r.claimNo)}</code> <strong>${escapeHtml(r.principalName)}</strong> (${escapeHtml(r.claimType)} · ${r.ageDays}d) <span class="badge ${r.tone === "error" ? "badge-suspended" : r.tone === "warn" ? "badge-trial" : "badge-active"}" style="font-size:10px;">${escapeHtml(r.status)}</span></span>
          <strong>Pend ${formatInr(r.pendingRecoveryInr)}</strong>
        </div>
      `).join("");
    }
  });
  $("btn-pcl-sample")?.addEventListener("click", () => {
    if ($("pcl-lines-input")) $("pcl-lines-input").value = "CLM-201, HUL Foods, SCHEME, 84000, 0, 52\nCLM-202, ITC FMCG, DAMAGE, 32000, 12000, 28\nCLM-203, Britannia, EXPIRY, 19500, 19500, 15";
    $("btn-pcl-run")?.click();
  });
  $("btn-pcl-csv")?.addEventListener("click", () => {
    if (lastPclRes) downloadCsvBlob(`DistributionFlow-Principal-Claims-${getDefaultIstMonthStr()}.csv`, buildPrincipalClaimsCsv(lastPclRes));
  });

  // ---- Phase 70C: Employee Loan / Salary-Advance EMI Recovery Schedule ----
  let lastElnRes = null;
  function runEmployeeLoanSchedule() {
    const res = computeEmployeeLoanRecoverySchedule({
      employeeName: ($("eln-staff")?.value || "Employee").trim(),
      loanType: $("eln-type")?.value || "Salary Advance",
      principalInr: $("eln-principal")?.value || 0,
      annualInterestPct: $("eln-rate")?.value || 0,
      tenureMonths: $("eln-months")?.value || 6,
      monthlyGrossSalaryInr: $("eln-salary")?.value || 30000
    });
    lastElnRes = res;
    if ($("btn-eln-csv")) $("btn-eln-csv").classList.remove("hidden");
    if ($("eln-status-badge")) {
      $("eln-status-badge").className = res.exceeds40PctCap ? "badge badge-suspended" : "badge badge-active";
      $("eln-status-badge").textContent = `EMI ${formatInr(res.monthlyDeductionInr)}/mo (${res.salaryDeductionPct}% of salary)`;
    }
    if ($("eln-list")) {
      $("eln-list").innerHTML = res.schedule.slice(0, 6).map((s) => `
        <div style="display:flex;justify-content:space-between;padding:5px 9px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:11.5px;">
          <span><strong>Month ${s.installmentNo}</strong> · Deduct ${formatInr(s.deductionInr)} (Prin ${formatInr(s.principalInr)} + Int ${formatInr(s.interestInr)})</span>
          <strong>Bal ${formatInr(s.closingBalanceInr)}</strong>
        </div>
      `).join("");
    }
  }
  $("btn-eln-run")?.addEventListener("click", runEmployeeLoanSchedule);
  $("btn-eln-csv")?.addEventListener("click", () => {
    if (lastElnRes) downloadCsvBlob(`HRMSFlow-Employee-Loan-${getDefaultIstMonthStr()}.csv`, buildEmployeeLoanScheduleCsv(lastElnRes));
  });


  // ===== v57.0 PHASE 72 & 73 INTERACTIVE CONTROLLERS (LAZY-LOADED!) =====
  // ---- Phase 72A: Customer Win-Back & Dormant-Account Reactivation Playbook ----
  let lastWbRes = null;
  $("btn-wb-run")?.addEventListener("click", () => {
    const lines = ($("wb-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const accs = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "customer").map((c) => ({
      customerName: c[0], phone: c[1], daysSinceLastOrder: Number(c[2] || 0), avgOrderValueInr: Number(c[3] || 0), historicalAnnualInr: Number(c[4] || 0)
    }));
    if (!accs.length) { flashAlert("Paste dormant accounts or tap 'Sample Dormant'.", "warn"); return; }
    const res = evaluateCustomerWinBackPlaybook(accs);
    lastWbRes = res;
    if ($("btn-wb-csv")) $("btn-wb-csv").classList.remove("hidden");
    if ($("wb-status-badge")) { $("wb-status-badge").className = "badge badge-active"; $("wb-status-badge").textContent = `${res.dormantCount} Dormant · Est Recover ${formatInr(res.projectedRecoveryInr)}`; }
    if ($("wb-list")) {
      $("wb-list").innerHTML = res.rows.map((r) => {
        const wa = buildWhatsAppUrl(r.phone, buildWinBackWhatsAppText({ companyName: getCustomerProfile()?.companyName || "Business", row: r }));
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><strong>${escapeHtml(r.customerName)}</strong> (${r.daysSinceLastOrder}d idle) <span class="badge ${r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${r.offerDiscPct}% OFF · ${escapeHtml(r.tier)}</span></span>
          <a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA Win-Back</a>
        </div>`;
      }).join("");
    }
  });
  $("btn-wb-sample")?.addEventListener("click", () => {
    if ($("wb-lines-input")) $("wb-lines-input").value = "Deccan Mart, 9876543210, 210, 42000, 320000\nSurya Stores, 9876500001, 115, 25000, 180000\nKaveri Traders, 9876500002, 72, 18000, 120000";
    $("btn-wb-run")?.click();
  });
  $("btn-wb-csv")?.addEventListener("click", () => {
    if (lastWbRes) downloadCsvBlob(`CRMSFlow-WinBack-Playbook-${getDefaultIstMonthStr()}.csv`, buildWinBackCsv(lastWbRes));
  });

  // ---- Phase 72B: Retail Category GMROI & Shelf-Productivity Analyzer ----
  let lastGmrRes = null;
  $("btn-gmr-run")?.addEventListener("click", () => {
    const lines = ($("gmr-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const cats = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "category").map((c) => ({
      categoryName: c[0], annualSalesInr: Number(c[1] || 0), annualCogsInr: Number(c[2] || 0), avgInventoryCostInr: Number(c[3] || 1), shelfSqFt: Number(c[4] || 1)
    }));
    if (!cats.length) { flashAlert("Paste category lines or tap 'Sample Categories'.", "warn"); return; }
    const res = evaluateRetailCategoryGmroi(cats);
    lastGmrRes = res;
    if ($("btn-gmr-csv")) $("btn-gmr-csv").classList.remove("hidden");
    if ($("gmr-status-badge")) { $("gmr-status-badge").className = "badge badge-active"; $("gmr-status-badge").textContent = `Blended GMROI ${res.blendedGmroi}x · ${formatInr(res.blendedSalesPerSqFt)}/sqft`; }
    if ($("gmr-list")) {
      $("gmr-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><strong>${escapeHtml(r.categoryName)}</strong> · GM ${r.grossMarginPct}% · ${formatInr(r.salesPerSqFt)}/sqft <span class="badge ${r.tone === "ok" ? "badge-active" : r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.action)}</span></span>
          <strong>GMROI ${r.gmroi}x</strong>
        </div>
      `).join("");
    }
  });
  $("btn-gmr-sample")?.addEventListener("click", () => {
    if ($("gmr-lines-input")) $("gmr-lines-input").value = "Snacks & Namkeen, 1800000, 1260000, 140000, 40\nPersonal Care, 1200000, 840000, 180000, 35\nSlow Kitchenware, 500000, 380000, 150000, 50";
    $("btn-gmr-run")?.click();
  });
  $("btn-gmr-csv")?.addEventListener("click", () => {
    if (lastGmrRes) downloadCsvBlob(`RetailFlow-Category-GMROI-${getDefaultIstMonthStr()}.csv`, buildCategoryGmroiCsv(lastGmrRes));
  });

  // ---- Phase 72C: Territory Quota Attainment & Tiered Incentive Simulator ----
  let lastTqiRes = null;
  $("btn-tqi-run")?.addEventListener("click", () => {
    const lines = ($("tqi-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const reps = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 4 && c[0].toLowerCase() !== "rep").map((c) => ({
      repName: c[0], territory: c[1], quotaInr: Number(c[2] || 1), actualSalesInr: Number(c[3] || 0)
    }));
    if (!reps.length) { flashAlert("Paste rep quota rows or tap 'Sample Team'.", "warn"); return; }
    const res = simulateTerritoryQuotaIncentive(reps);
    lastTqiRes = res;
    if ($("btn-tqi-csv")) $("btn-tqi-csv").classList.remove("hidden");
    if ($("tqi-status-badge")) { $("tqi-status-badge").className = "badge badge-active"; $("tqi-status-badge").textContent = `Attain ${res.overallAttainmentPct}% · Payout ${formatInr(res.totalIncentivePayoutInr)}`; }
    if ($("tqi-list")) {
      $("tqi-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><strong>${escapeHtml(r.repName)}</strong> (${escapeHtml(r.territory)}) · <strong>${r.attainmentPct}%</strong> <span class="badge ${r.tone === "ok" ? "badge-active" : r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${r.ratePct}% Slab</span></span>
          <strong>${formatInr(r.incentiveInr)}</strong>
        </div>
      `).join("");
    }
  });
  $("btn-tqi-sample")?.addEventListener("click", () => {
    if ($("tqi-lines-input")) $("tqi-lines-input").value = "Arjun Rao, Bengaluru South, 1000000, 1280000\nNeha Nair, Mysuru Zone, 800000, 840000\nVikram Shah, Hubli Belt, 700000, 520000";
    $("btn-tqi-run")?.click();
  });
  $("btn-tqi-csv")?.addEventListener("click", () => {
    if (lastTqiRes) downloadCsvBlob(`DistributionFlow-Territory-Incentives-${getDefaultIstMonthStr()}.csv`, buildTerritoryIncentiveCsv(lastTqiRes));
  });

  // ---- Phase 73A: Construction Defect-Liability-Period (DLP) & Retention Release Calendar ----
  let lastDlpRes = null;
  $("btn-dlp-run")?.addEventListener("click", () => {
    const lines = ($("dlp-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const projs = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 7 && c[0].toLowerCase() !== "project").map((c) => ({
      projectName: c[0], clientName: c[1], completionDate: c[2], dlpMonths: Number(c[3] || 12), retentionHeldInr: Number(c[4] || 0), bgHeldInr: Number(c[5] || 0), openSnagsCount: Number(c[6] || 0)
    }));
    if (!projs.length) { flashAlert("Paste project DLP rows or tap 'Sample DLP Projects'.", "warn"); return; }
    const res = evaluateConstructionDlpCalendar(projs);
    lastDlpRes = res;
    if ($("btn-dlp-csv")) $("btn-dlp-csv").classList.remove("hidden");
    if ($("dlp-status-badge")) { $("dlp-status-badge").className = "badge badge-active"; $("dlp-status-badge").textContent = `Release Ready: ${formatInr(res.releaseReadyInr)}`; }
    if ($("dlp-list")) {
      $("dlp-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><strong>${escapeHtml(r.projectName)}</strong> (End ${escapeHtml(r.dlpEndDate)} · Snags: ${r.openSnagsCount}) <span class="badge ${r.tone === "ok" ? "badge-active" : r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.stage)}</span></span>
          <strong>${formatInr(r.retentionHeldInr + r.bgHeldInr)}</strong>
        </div>
      `).join("");
    }
  });
  $("btn-dlp-sample")?.addEventListener("click", () => {
    if ($("dlp-lines-input")) $("dlp-lines-input").value = "Tower A Handover, Prestige Infra, 2025-11-15, 12, 480000, 250000, 0\nMall Fitout, Orion Retail, 2025-12-01, 12, 320000, 0, 3\nTech Park Block B, Embassy Group, 2026-01-20, 12, 650000, 300000, 0";
    $("btn-dlp-run")?.click();
  });
  $("btn-dlp-csv")?.addEventListener("click", () => {
    if (lastDlpRes) downloadCsvBlob(`BuildFlow-DLP-Calendar-${getDefaultIstMonthStr()}.csv`, buildDlpCalendarCsv(lastDlpRes));
  });

  // ---- Phase 73B: Banquet / Catering Event Costing & Advance Deposit Tracker ----
  let lastBnqRes = null;
  function runBanquetCosting() {
    const ev = computeBanquetCateringEvent({
      eventName: ($("bnq-name")?.value || "Banquet Event").trim(),
      guestCount: $("bnq-pax")?.value || 100,
      quotedRatePerPaxInr: $("bnq-qrate")?.value || 0,
      foodCostPerPaxInr: $("bnq-fcost")?.value || 0,
      decorVenueOverheadInr: $("bnq-decor")?.value || 0,
      staffServiceCostInr: $("bnq-staff")?.value || 0,
      gstRatePct: $("bnq-gst")?.value ?? 5,
      advanceReceivedInr: $("bnq-adv")?.value || 0
    });
    lastBnqRes = ev;
    if ($("btn-bnq-csv")) $("btn-bnq-csv").classList.remove("hidden");
    if ($("bnq-status-badge")) { $("bnq-status-badge").className = ev.depositStatus === "DEPOSIT_SECURED" ? "badge badge-active" : "badge badge-trial"; $("bnq-status-badge").textContent = `Margin ${ev.profitMarginPct}% · Bal ${formatInr(ev.balanceDueInr)}`; }
    if ($("bnq-kpi-grid")) {
      $("bnq-kpi-grid").innerHTML = `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Total Bill (incl. GST)</div><strong>${formatInr(ev.grandTotalBillableInr)}</strong></div>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Net Event Profit</div><strong style="color:#15803d;">${formatInr(ev.netProfitInr)} (${ev.profitMarginPct}%)</strong></div>
        <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Balance Due</div><strong style="color:#c2410c;">${formatInr(ev.balanceDueInr)}</strong></div>
      `;
    }
  }
  $("btn-bnq-run")?.addEventListener("click", runBanquetCosting);
  $("btn-bnq-csv")?.addEventListener("click", () => {
    if (lastBnqRes) downloadCsvBlob(`RestaurantFlow-Banquet-${getDefaultIstMonthStr()}.csv`, buildBanquetEventCsv(lastBnqRes));
  });

  // ---- Phase 73C: Recruitment Offer-Letter, CTC Breakup & Probation Tracker ----
  let lastOffRes = null;
  function runOfferLetterCalc() {
    const off = buildOfferLetterCtcAndProbation({
      companyName: getCustomerProfile()?.companyName || "My Business",
      candidateName: ($("off-cand")?.value || "Candidate").trim(),
      designation: ($("off-desig")?.value || "Executive").trim(),
      annualCtcInr: $("off-ctc")?.value || 600000,
      joiningDate: $("off-join")?.value || "2027-01-15",
      probationMonths: $("off-prob")?.value || 6
    });
    lastOffRes = off;
    if ($("off-status-badge")) $("off-status-badge").textContent = `In-Hand ~${formatInr(off.estMonthlyInHandInr)}/mo · Confirm ${off.probationEndDate}`;
    if ($("off-kpi-grid")) {
      $("off-kpi-grid").innerHTML = `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Monthly Gross</div><strong>${formatInr(off.monthlyGrossInr)}</strong></div>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Est. Monthly In-Hand</div><strong style="color:#15803d;">${formatInr(off.estMonthlyInHandInr)}</strong></div>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:7px 10px;"><div class="small-muted" style="font-size:10.5px;">Probation Ends</div><strong style="color:#1D4ED8;">${escapeHtml(off.probationEndDate)}</strong></div>
      `;
    }
  }
  $("btn-off-calc")?.addEventListener("click", runOfferLetterCalc);
  $("btn-off-print")?.addEventListener("click", () => {
    if (!lastOffRes) runOfferLetterCalc();
    printHtmlViaHiddenIframe(buildOfferLetterPrintableHtml(lastOffRes));
  });


  // ===== v58.0 PHASE 75C & PHASE 76 INTERACTIVE CONTROLLERS (LAZY-LOADED!) =====
  // ---- Phase 75C: Import Landed-Cost Allocator (Customs / BCD / SWS / Freight / CHA) ----
  let lastImpRes = null;
  $("btn-imp-run")?.addEventListener("click", () => {
    const lines = ($("imp-lines-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const items = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "sku").map((c) => ({
      sku: c[0], itemName: c[1], qty: Number(c[2] || 1), fobUnitForeign: Number(c[3] || 0), bcdRatePct: Number(c[4] ?? 10), igstRatePct: Number(c[5] ?? 18)
    }));
    if (!items.length) { flashAlert("Paste import SKU lines or tap 'Sample Shipment'.", "warn"); return; }
    const res = computeImportLandedCostAllocation({
      exchangeRateInr: $("imp-fx")?.value || 84.5,
      freightForeignOrInr: $("imp-freight")?.value || 0,
      insuranceInr: $("imp-ins")?.value || 0,
      chaClearingInr: $("imp-cha")?.value || 0,
      items
    });
    lastImpRes = res;
    if ($("btn-imp-csv")) $("btn-imp-csv").classList.remove("hidden");
    if ($("imp-status-badge")) { $("imp-status-badge").className = "badge badge-active"; $("imp-status-badge").textContent = `Landed ${formatInr(res.totalLandedCostExclIgstInr)} · IGST ITC ${formatInr(res.totalImportIgstInr)}`; }
    if ($("imp-list")) {
      $("imp-list").innerHTML = res.rows.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><code>${escapeHtml(r.sku)}</code> <strong>${escapeHtml(r.itemName)}</strong> (${r.qty} u · BCD+SWS ${formatInr(r.bcdInr + r.swsInr)})</span>
          <strong>${formatInr(r.landedUnitCostInr)} / u</strong>
        </div>
      `).join("");
    }
  });
  $("btn-imp-sample")?.addEventListener("click", () => {
    if ($("imp-lines-input")) $("imp-lines-input").value = "MTR-01, Servo Motor 2kW, 50, 120, 7.5, 18\nSNS-02, Laser Sensor, 100, 35, 10, 18";
    $("btn-imp-run")?.click();
  });
  $("btn-imp-csv")?.addEventListener("click", () => {
    if (lastImpRes) downloadCsvBlob(`StockFlow-Import-Landed-Cost-${getDefaultIstMonthStr()}.csv`, buildImportLandedCostCsv(lastImpRes));
  });

  // ---- Phase 76A: Unified Cross-App Global Command Search (EN / हिंदी across All 8 Apps & 109 Tools) ----
  function runGlobalCommandSearch() {
    const q = ($("gcs-query")?.value || "").trim();
    const res = searchGlobalFlowverseCommands({
      query: q,
      apps: FLOWVERSE_APPS,
      tools: FLOWVERSE_TOOL_REGISTRY,
      enabledApps: getCustomerProfile()?.enabledApps || []
    });
    if ($("gcs-badge")) $("gcs-badge").textContent = `${res.appMatchCount} Apps · ${res.toolMatchCount} Tools`;
    if ($("gcs-results")) {
      const appHtml = res.apps.slice(0, 4).map((a) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:9px;background:#eff6ff;border:1px solid #bfdbfe;font-size:12px;">
          <span><strong>${getFlowVerseFullAppLockupHtml(a.id, { iconSize: 16, fontSize: 13 })}</strong> — ${escapeHtml(a.subtitle)}</span>
          <a href="${escapeHtml(a.href)}" class="btn btn-primary btn-sm" style="text-decoration:none;">Open ↗</a>
        </div>
      `).join("");
      const toolHtml = res.tools.slice(0, 10).map((t) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <span><strong>${escapeHtml(t.title)}</strong> <span class="badge badge-trial" style="font-size:10px;">${escapeHtml(t.ownerApp)}</span></span>
          <button type="button" class="btn btn-outline btn-sm" data-gcs-open="${escapeHtml(t.id)}">${t.unlocked ? "Open →" : "🔒 Plans"}</button>
        </div>
      `).join("");
      $("gcs-results").innerHTML = (appHtml + toolHtml) || '<div class="small-muted" style="font-size:12px;">No matching apps or tools — try "GST", "जीएसटी", "steel", "गल्ला", "payroll", or "cashflow".</div>';
      $("gcs-results").querySelectorAll("[data-gcs-open]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pid = btn.getAttribute("data-gcs-open");
          const chip = document.querySelector(`.fv-util-chip[data-open-panel="${pid}"]`);
          if (chip) {
            const grp = chip.closest(".fv-util-group");
            if (grp) grp.classList.add("is-open");
            chip.click();
          }
        });
      });
    }
  }
  $("gcs-query")?.addEventListener("input", runGlobalCommandSearch);
  $("btn-gcs-run")?.addEventListener("click", runGlobalCommandSearch);

  // ---- Phase 76B: Role-Specific Executive Briefing Presets ----
  function renderExecBriefing() {
    const preset = buildExecutiveBriefingPreset({
      presetKey: $("ebp-preset")?.value || "OWNER_9PM",
      companyName: getCustomerProfile()?.companyName || "My Business",
      todaySalesInr: $("ebp-sales")?.value || 0,
      cashUpiCollectedInr: $("ebp-coll")?.value || 0,
      overdueReceivablesInr: $("ebp-overdue")?.value || 0,
      pendingGstTdsInr: $("ebp-tax")?.value || 0,
      lowStockSkuCount: $("ebp-lowsku")?.value || 0,
      openSupportTickets: $("ebp-tickets")?.value || 0
    });
    if ($("ebp-output")) {
      $("ebp-output").innerHTML = `<strong>${escapeHtml(preset.title)}</strong> <span class="small-muted">(${escapeHtml(preset.audience)})</span><ul style="margin:6px 0 0 18px;padding:0;">${preset.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`;
    }
    if ($("btn-ebp-wa")) $("btn-ebp-wa").href = `https://wa.me/?text=${encodeURIComponent(preset.whatsappText)}`;
  }
  $("btn-ebp-run")?.addEventListener("click", renderExecBriefing);
  $("ebp-preset")?.addEventListener("change", renderExecBriefing);

  // ---- Phase 76C: One-Tap Guided Demo Sandbox Tour Pack ----
  function renderGuidedDemoTour() {
    const pack = buildGuidedDemoTourPack({ selectedAppId: $("gdt-app-sel")?.value || "all" });
    if ($("gdt-badge")) $("gdt-badge").textContent = `${pack.trackCount} Apps · ~${pack.totalMinutes} Min Tour`;
    if ($("gdt-list")) {
      $("gdt-list").innerHTML = pack.tracks.map((tr) => `
        <div style="padding:8px 10px;border-radius:9px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
            <strong>${getFlowVerseFullAppLockupHtml(tr.appId, { iconSize: 17, fontSize: 13.5 })}</strong>
            <a href="${escapeHtml(tr.path)}" class="btn btn-outline btn-sm" style="text-decoration:none;">Launch (~${tr.minutes}m) ↗</a>
          </div>
          <ol style="margin:0 0 0 18px;padding:0;color:#475569;">${tr.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
        </div>
      `).join("");
    }
  }
  $("gdt-app-sel")?.addEventListener("change", renderGuidedDemoTour);
  $("btn-gdt-run")?.addEventListener("click", renderGuidedDemoTour);

  lazyHandlers = {
    onPanelOpened: (pid) => {
      if (pid === "panel-staff-expense-tada") renderStaffExpenseDesk();
      else if (pid === "panel-ra-bill-retention") renderRaRetentionLedger();
      else if (pid === "panel-scrap-recovery-tracker") renderScrapRecoveryList();
      else if (pid === "panel-scheme-roi-evaluator") runSchemeRoiEvaluator();
      else if (pid === "panel-site-equip-fuel") renderEquipFuelLogs();
      else if (pid === "panel-employee-fnf-letter") runEmployeeFnfCalc();
      else if (pid === "panel-cashier-till-audit") runCashierTillAudit();
      else if (pid === "panel-employee-loan-emi") runEmployeeLoanSchedule();
      else if (pid === "panel-banquet-catering-cost") runBanquetCosting();
      else if (pid === "panel-offer-letter-ctc") runOfferLetterCalc();
      else if (pid === "panel-global-command-search") runGlobalCommandSearch();
      else if (pid === "panel-exec-briefing-presets") renderExecBriefing();
      else if (pid === "panel-guided-demo-tour") renderGuidedDemoTour();
    }
  };
  return lazyHandlers;
}
