# FlowVerse-ERP Master v53.0.0 — Full 8-App Suite Rectification (Auto-Upgrading Stale Firestore Plans) + Phases 59, 60 & 61

## Complete 8-App Suite Rectification (Fixes Stale "All-7" Plans Shown in Vendor & Customer Consoles)
1. **Automatic Legacy Firestore Plan Upgrader (`normalizeSuitePlanLabel`, `normalizePlanFor8AppSuite`, `mergeAndUpgradeSuitePlans`):**
   - Automatically rectifies stale Firestore `flowverse_plans` documents (such as `FlowVerse All-7 Enterprise Suite` missing `accounts`, or `BuildFlow Contractor Suite` missing `accounts`) on read in BOTH Vendor Console and Customer Console.
   - When Super Admin or Commercial Head opens Vendor Command Console, upgraded 8-App Suite plans (plus `accountsflow-starter`, `accountsflow-pro`, and `flowverse-growth-suite`) automatically sync back to Firestore once with an MCA audit log (`PLANS_AUTO_UPGRADED_8APP`).
2. **Global Static Copy Cleanup Across All Portals:** Rectified every remaining `"Seed 7 MSME"`, `"All-7"`, `"all 5 ERP modules"`, and `"6-App Sync"` label across Vendor Console, Customer Console, Shared Masters, Show-Me-How Guides, Legal/DPDP, and CRMSFlow to **All 8 Apps / 8-App Suite**, and added **`🍽️ RestaurantFlow`** to the App Filter Bar so all 8 apps are filterable.

## Phases 59, 60 & 61 (9 New App-Scoped 1-Tap Capabilities — 67 Tools Total)
- **Phase 59 (`AccountsFlow-ERP` — `/accounts/` Tab 7 + Hub):**
  1. **1-Tap GSTR-3B Auto-Liability & ITC Set-Off Optimizer (CGST Rule 88A):** Exhausts IGST ITC first across IGST → CGST → SGST, enforces no CGST↔SGST cross-utilization, outputs PMT-06 net cash payable & closing ITC balances + CSV.
  2. **Automated Advance-Tax & Self-Assessment Tax Estimator (Sec 208 / 234B):** Computes Q1 (15%), Q2 (45%), Q3 (75%), Q4 (100%) cumulative tax installments net of TDS/TCS credits + CSV.
  3. **Smart Bank-Guarantee / Letter-of-Credit (BG/LC) Expiry & Margin Register:** Tracks active exposure, FD margin money blocked, `EXPIRING_30D` renewals & `EXPIRED_RELEASE_FD` margin recovery + CSV.
- **Phase 60 (`RestaurantFlow`, `BuildFlow-ERP` & `StockFlow-ERP`):**
  4. **1-Tap Kitchen / Production Recipe Cost & Food-Cost % Variance Analyzer**
  5. **Automated Site Equipment / Machinery Hire & Fuel-Log Costing**
  6. **Smart Dead-Stock / Slow-Moving Inventory Liquidation Planner**
- **Phase 61 (`HRMSFlow`, `CRMSFlow` & `DistributionFlow-ERP`):**
  7. **1-Tap Employee Gratuity, Bonus & Leave-Encashment Liability Estimator (15/26 Statutory Formula)**
  8. **Automated Lead-Source CAC & Conversion-Channel ROI Scorecard**
  9. **Smart Van-Load Dispatch Weight / Cube Utilization Planner (Tata Ace / Bolero / 14ft / 19ft)**
