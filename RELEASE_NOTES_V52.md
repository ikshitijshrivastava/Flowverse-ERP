# FlowVerse-ERP Master v52.0.0 — 8-App Suite Commercials, AccountsFlow in All Suite Plans & Phases 56–58

## 8-App Suite Commercials & Vendor Console Upgrade
1. **AccountsFlow-ERP Commercial Rate-Card & 1-Tap Controls in Vendor Console (`#v-accountsflow-commercials-card`):**
   - Added standalone **AccountsFlow-ERP MSME Starter** (`₹899/mo · ₹8,990/yr`, 1 GSTIN, 5 users) alongside **AccountsFlow-ERP CA & Statutory Pro** (`₹1,499/mo · ₹14,990/yr`, 5 GSTINs, 15 users), SAC `998314`, 18% GST.
   - Included **AccountsFlow-ERP (`"accounts"`)** in **every multi-app suite plan**: `Distribution + Retail B2B Combo`, `BuildFlow Contractor Suite`, new **`FlowVerse 5-App MSME Growth Suite`** (`₹3,499/mo`), and **`FlowVerse All-8 Enterprise Suite`** (`₹5,999/mo`).
   - Added 1-tap **`📘 Seed AccountsFlow & 8-App Suite Plans`** and **`📄 Pre-Fill AccountsFlow Pro Proposal`** inside Vendor Console, upgraded **`Select All 8`** allocation button, and rolled out **8-App Suite** terminology across Customer Console, Vendor Console, Live QA (`verify-live-flowverse.mjs`), Playwright `E2E-07`, and `assemble-flowverse.yml`.

## Phases 56, 57 & 58 (9 New App-Scoped 1-Tap Capabilities — 58 Tools Total)
- **Phase 56 (`AccountsFlow-ERP` — `/accounts/` Tab 6 + Hub):**
  1. **1-Tap CA Audit Working-Paper Binder (`#panel-ca-audit-binder`):** Validates Trial Balance Debit = Credit balance, flags Suspense / GST / TDS scrutiny items, prints CA Binder & exports CSV.
  2. **Automated Bank Cheque-Printing & Payment Advice Generator (`#panel-cheque-payment-advice`):** Converts INR to Indian Rupees in words (Crore / Lakh / Thousand / Paise), prints A/C Payee cheque + Payment Advice & shares WhatsApp remittance confirmation.
  3. **Smart MSME Udyam / 43B(h) Vendor Declaration Tracker (`#panel-msme-udyam-tracker`):** Validates `UDYAM-XX-00-0000000`, isolates Micro/Small vendors subject to Sec 43B(h) (15d/45d limit) from Medium/Non-MSME, calculates disallowance exposure & exports CSV.
- **Phase 57 (`StockFlow-ERP` & `BuildFlow-ERP`):**
  4. **1-Tap Barcode / QR Shelf-Label Sheet Generator (`#panel-barcode-shelf-labels`):** Vector barcode labels with SKU, MRP, Batch & Expiry in A4 (3-col) or Thermal 50×25mm formats + CSV.
  5. **Automated Subcontractor RA-Bill Retention & Mobilization-Advance Ledger (`#panel-ra-bill-retention`):** Computes Gross Certified RA Bill, Retention %, Mob-Advance recovery, TDS 194C, GST & Net Payable + Retention CSV.
  6. **Smart Scrap / By-Product Recovery Valuation Tracker (`#panel-scrap-recovery-tracker`):** Tracks scrap weight, market rate, scrap GST & Net COGS credit + CSV.
- **Phase 58 (`DistributionFlow-ERP`, `RetailFlow POS` & `CRMSFlow`):**
  7. **1-Tap Beat-Route Outlet Coverage & Strike-Rate Scorecard (`#panel-beat-coverage-scorecard`):** Scores Scheduled vs Visited vs Productive outlets, Coverage %, Strike Rate %, Avg Bill Value & FOS grades + CSV.
  8. **Automated Festive Combo / Scheme ROI Evaluator (`#panel-scheme-roi-evaluator`):** Models % discount + free-goods schemes vs baseline profit, incremental profit, break-even volume lift % & Go/No-Go verdict.
  9. **Smart Multi-Channel AMC / Renewal Auto-Follow-Up Queue (`#panel-amc-renewal-queue`):** Ranks Lapsed, T-0, T-7, T-15 & T-30 renewals with WhatsApp/Email nudges & Queue CSV.

## Patch `v52.1.0` — Fix `/accounts/` Boot-Order TDZ Crash (`E2E-07`) + 4 Hardening Fixes
1. **Root Cause Fix for `E2E-07` (`Cannot access 'lastChequeAdv' before initialization` in `accounts/accounts.js`):**
   - `applyBridge({ workspaceUid: "local" })` ran synchronously at line 375 before `let lastCaBinder`, `let lastChequeAdv`, and `let lastMsmeEval` were declared below it in Tab 6.
   - Moved all module-level state declarations to the top of `accounts/accounts.js`, relocated the single `applyBridge()` boot block strictly to the very bottom of the file, and removed duplicate trailing `renderChequeAdvice()`/`renderMsmeTracker()` calls.
2. **Clean Company Name on Printed Cheques & CA Audit Binders (`accounts/accounts.js`):** Tracked `activeCompanyName` cleanly in `applyBridge()` instead of scraping `af-org-title` (which appended `" — AccountsFlow-ERP"` onto printed bank cheques and doubled `"AccountsFlow-ERP"` on the CA Binder).
3. **Vendor Quote Pre-Fill Works Before Firestore Plan Seeding (`vendor/vendor.js`):** Updated `computeCurrentQuote()` and `btn-v-prefill-accountsflow-quote` to fall back to `DEFAULT_COMMERCIAL_PLANS` when `accountsflow-pro` has not yet been seeded into Firestore.
4. **Live App-Scoped Tool Gating on Real-Time Profile Changes (`console/app.js`):** Called `refreshAppScopedToolGating()` from `renderAppsView()` and scoped `SHORT_OWNER_LABELS` locally inside the function (zero top-level TDZ dependency).
5. **Permanent Boot-Order TDZ Meta-Gate & Stricter Playwright Assertions (`scripts/verify-flowverse.mjs`, `tests/e2e-playwright.spec.mjs`):** Added a static gate blocking any top-level `let`/`const` declared after `applyBridge()` in `accounts/accounts.js`, added `/accounts/` version parity to `E2E-39`, and enforced `0` `pageerror` + live rupee-words check on `/accounts/` in `E2E-42`.
