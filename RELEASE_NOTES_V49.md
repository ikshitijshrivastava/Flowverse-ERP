# FlowVerse-ERP Master v49.0.0 — "1-Tap Job-Work & Manufacturing BOM Costing Sheet, Automated PDC / Cheque Maturity Tracker & Multi-GSTIN Consolidated GSTR-1 Export"

## Phase 49 Commercial Features (Grouped Under 5 Collapsed Utility Headers — 31 Tools Total)
1. **1-Tap Job-Work & Manufacturing BOM Costing Sheet (`#panel-bom-jobwork-costing`, inside *Inventory FEFO Expiry, Reorder & Staff*):**
   - Offline CSV/JSON BOM parser supporting per-unit quantities, units, rates, and scrap/wastage percentages.
   - Computes batch raw-material requirements, scrap/wastage loss, job-work conversion charges, packaging, factory overhead %, unit production cost, target gross-margin Ex-GST selling price, markup %, and GST-inclusive selling price.
   - Includes a printable Costing & ITC-04 compliance sheet (`CGST Sec 143` 1-year input / 3-year capital goods guideline), sample BOM loader, and formula-safe CSV export.
2. **Automated PDC / Cheque Maturity Tracker (`#panel-pdc-cheque-tracker`, inside *Recurring AMC, Bank UPI & Credit Control*):**
   - Tracks both `RECEIVED` (inward) and `ISSUED` (outward) post-dated cheques with lifecycle actions (`PENDING` → `DEPOSITED` → `CLEARED` / `BOUNCED`).
   - Uses pure calendar math for `MATURING_TODAY`, `MATURING_3D`, `MATURING_7D`, `OVERDUE_DEPOSIT`, and `STALE_RISK` (>90 days) alerts, 1-tap WhatsApp maturity & dishonour notices, and formula-safe CSV register export.
3. **Multi-GSTIN Consolidated GSTR-1 Export (`#panel-multi-gstin-gstr1`, inside *GST Filing, Accounting XML & Export*):**
   - Consolidates outward B2B, B2CL (>₹1L inter-state unregistered), B2CS, and HSN summaries across multiple branch GSTINs for any `YYYY-MM` return period (`MMYYYY` GSTN `fp` format).
   - Flags invalid GSTIN rows and distinct-person inter-branch transfers under the same PAN (`CGST Sec 25(4)`), exporting both a group-consolidated summary CSV and a per-GSTIN GSTR-1 JSON bundle.

## Defect Fixed in `v49.0`
- **Voice Handler / Autoload Separation (`console/app.js`):** Removed stray v47/v48 render calls (`refreshEInvoiceIrnPreview`, `renderWarehouseTransferList`, `renderNpsDashboard`, `renderSalesCommissionRoster`, `renderHsnSacFinder`) that had accidentally landed inside `executeVoiceCommandText()`'s `UNIFIED_PNL` branch and moved them properly into `maybeAutoLoadPhase42()`.
- **Updated `E2E-33` Chip Count Assertion:** Updated `E2E-33` from exact `chipCount !== 28` to `chipCount < 28` so future phases extend the grouped utility hub without stale CI failures, while `E2E-37` verifies the current `31` tools and `0` open groups by default.
- **Expanded QA & Unchanged Limits:** `firestore.rules` untouched (`160,304` non-comment bytes, `148/150` matches, `517/520` allows); `_headers` untouched (`82` blocks / `92` rules `< 100` CF limit); Customer Console QA expanded to **`50`** tests; Playwright expanded to **`37`** multi-viewport tests (`E2E-37`).

## Patch `v49.1.0` — Strict GSTIN Guard (Fixes CI `0 !== 1`), E-Invoice Blank GSTIN Fix, POS `"00"` Fix & B2CL Grouping
1. **Root Cause Fix for CI Failure (`v49.0 Multi-GSTIN Consolidated GSTR-1 Export` → `0 !== 1`):**
   - `isValidGstin("")` returned `true` (designed for optional Business Profile inputs). Inside `buildMultiGstinConsolidatedGstr1()`, blank `buyerGstin` on `B2CL` (`MH/01`) and `B2CS` (`MH/02`) rows evaluated to `true`, misclassifying both walk-in invoices as `B2B` (`b2cl.length === 0 !== 1`).
   - Added **`isStrictValidGstin(gstin)`** (rejects empty strings strictly) and replaced every mandatory GSTIN check in `buildMultiGstinConsolidatedGstr1()`, `buildNicEInvoiceIrnPayload()`, and `console/app.js` (`btn-mgst-add-branch`).
2. **E-Invoice IRN Blank GSTIN Guard (`console/firebase-config.js`):** `buildNicEInvoiceIrnPayload()` now rejects blank `sellerGstin` and blank `buyerGstin` for `B2B` / `SEZWP` / `SEZWOP` e-Invoices instead of silently passing validation.
3. **Eliminated `"00"` Place-of-Supply Bug & Blank Rate Quirk (`firebase-config.js`, `gst-filing-pack.js`, `tally-busy-xml.js`):** Added `normalizeGstStateCode2()` (`01`–`97` only) so omitted JSON POS or non-digit CSV POS falls back cleanly to buyer/branch state code instead of `"00"`, and whitespace CSV/JSON `gstRate` defaults cleanly to `18` while preserving explicit `0%`.
4. **GSTN-Aligned B2CL Grouping & BOM CSV Slug:** Grouped `B2CL` invoices by `pos` in `perGstinPayloads` and derived sanitized `skuCode` slugs from `productName` inside `btn-bom-calc` so different products do not overwrite `FG-001`.
5. **Cleaned `verify-flowverse.mjs` & Expanded QA:** Removed redundant outer `if` in voice-branch check, added `v49.1` static gates banning blank-allowing `isValidGstin()` inside strict GST builders, expanded Customer Console QA to **`51`** tests, and Playwright to **`38`** tests (`E2E-38`).

## Patch `v49.2.0` — Dynamic SW/Version Parity in E2E & Pre-Deploy Gates (Fixes `E2E-36` CI Failure)
1. **Fixed `E2E-36` Playwright Failure (`tests/e2e-playwright.spec.mjs`):** `E2E-36` still hardcoded `swTxt.includes("flowverse-sw-v48.3.0")` after `console/sw.js` was bumped to `v49.0.0` / `v49.1.0`. Replaced hardcoded SW version checks in `E2E-36` and `E2E-38` with dynamic lookup against `FLOWVERSE_VERSION` from `/firebase-config.js`, changed `E2E-37` from exact `chipCount !== 31` to `chipCount < 31`, and added `E2E-39` verifying live cross-portal version parity (`console`, `vendor`, `hrms`, `crm`, `sw.js`).
2. **Permanent Meta-Gates (`scripts/verify-flowverse.mjs`):** Switched the SW version check to compare dynamically against `FLOWVERSE_VERSION`, added meta-gates rejecting hardcoded `flowverse-sw-vX.Y.Z` literals or exact `res.chipCount !== N` assertions inside `tests/e2e-playwright.spec.mjs`, and added static checks for `updateViaCache: "none"`, `parseGstinMetadata()` validator reuse, and console/vendor version parity.
3. **Android Chrome SW Freshness (`console/app.js`):** Added `updateViaCache: "none"` to `navigator.serviceWorker.register("/sw.js", ...)` so mobile/tablet browsers bypass stale HTTP cache checks for `/sw.js`.
4. **Deduplicated GSTIN Regex & Metadata Hygiene (`console/firebase-config.js`):** Reused `isStrictValidGstin(clean)` inside `parseGstinMetadata()`, updated `releaseDate` to `2026-12-29`, and updated `rulesBudgetNote` to `~160 KB non-comment (< 168 KB AST-safe budget)`.
