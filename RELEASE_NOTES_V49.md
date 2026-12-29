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
