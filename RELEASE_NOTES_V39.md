# FlowVerse-ERP Master v39.0.0 — "Automated GST Billing Follow-Ups, Smart Trial Expiry Nudges & Multi-Branch Dashboard Rollup"

## What's New in `v39.0.0` (Phase 39)
1. **Automated GST Billing Follow-Up Radar (`vendor/vendor-billing.js` + `console/firebase-config.js`):**
   - Classifies every unpaid or partially paid GST subscription invoice into automatic aging buckets (`Due Soon`, `T+1–7d Gentle Reminder`, `T+8–15d Second Follow-Up`, `T+15d+ Urgent Escalation`) with live Total Receivables, Overdue, and Urgent KPIs.
   - Adds 1-tap **`💬 Send WA Follow-Up`** buttons in the Radar and on every unpaid/partial invoice row (pre-filled with Invoice No, SAC `998314`, CGST+SGST / IGST tax breakup, Balance Due, and GSTR-2B ITC note), plus matching due/overdue badges inside Customer Console's invoice list.
2. **Smart Trial Expiry Nudges (`console/index.html`, `console/app.js`, `vendor/vendor.js`):**
   - Graduated non-intrusive nudges at `7 days`, `3 days`, `1 day`, and `Expired` (plus `<= 14d` paid renewal reminders) — stays completely hidden for healthy workspaces.
   - Displays a visual trial progress bar, auto-matched ATO plan + price, and 1-tap **`Activate / Lock In Plan →`** button on Customer Console Home, plus 1-tap **`💬 Smart Trial Nudge`** WhatsApp buttons in Vendor Console's Pilot Analytics Renewal Queue.
3. **Multi-Branch & 7-App Live Dashboard Rollup (`#panel-multi-branch-rollup`):**
   - Consolidated Owner view on Customer Console Home showing Branches Used vs Quota, Active Suite Apps (`/7`), Shared Masters (`Parties · Items`), Live Active Devices, Spark/Quota Health status pill, and per-branch GSTIN + active app SVG cards (scales seamlessly from 1-shop Micro `<₹10L` to 25-branch `₹10Cr+` enterprises).
4. **Zero Rules Bloat & Expanded QA:** `firestore.rules` unchanged (`24/24` Emulator tests intact); added 2 Customer unit tests + Vendor unit test `#11` + Playwright **`E2E-24`** (`24` Emulator + `24` Playwright browser tests).

## Patch `v39.1.0` — Pure Calendar Due-Date Fix, Time-Bomb Removal & Proactive Audit Fixes
1. **`console/firebase-config.js` (Fixes CI Vendor QA Test `#11` `0 !== 1` & Production Overdue Aging):** Added pure UTC calendar helper `addCalendarDaysIso(baseIso, days)` (never clamps to `Date.now()`). Updated `classifyGstBillingFollowUp()` and `buildAtoQuotePayload()` to use `addCalendarDaysIso` while keeping `addDaysToBaseIsoIst()` strictly for forward subscription renewals.
2. **`console/firebase-config.js` + `scripts/test-vendor-console.mjs` (Fixes Tomorrow's CI Time-Bomb):** Routed 2-arg `addDaysIsoIst(baseIso, days)` through `addCalendarDaysIso()` and tested guaranteed past dates (`2025-02-20 + 14 = 2025-03-06`, `2025-01-10 + 14 = 2025-01-24`) so CI never breaks on future calendar days.
3. **`console/firebase-config.js` (Pro-Rata Unpaid GST):** Fixed `buildGstBillingFollowUpSummary()` so `totalTaxInReceivablesInr` calculates the pro-rata unpaid GST share on `PARTIALLY_PAID` invoices instead of 100% of original tax.
4. **`console/app.js` (Rendered Customer Invoice Aging Pill):** Wired `fuMeta.cadenceLabel` + Balance Due pill directly beside `<span class="status-badge ${cls}">` inside `#customer-invoices-list`.
5. **`vendor/vendor-billing.js` (Persist Explicit `dueDate`):** Newly issued GST subscription invoices now store `dueDate: addCalendarDaysIso(invoiceDate, 7)` directly on Firestore docs.
6. **`scripts/verify-flowverse.mjs`:** Added permanent anti-regression assertions blocking `addDaysToBaseIsoIst(invDate, ...)` and verifying `addCalendarDaysIso`, `fuMeta.cadenceLabel`, and explicit invoice `dueDate`.

## Patch `v39.2.0` — Fix `verify-flowverse.mjs` TDZ Crash (`vbV39`) & Scope-Aware TDZ Audit
1. **`scripts/verify-flowverse.mjs` (Fixes `ReferenceError: Cannot access 'vbV39' before initialization` at line 472):** Refactored the entire v35–v39 anti-regression section so all 15 `const` file-reader declarations (`e2eSrc` through `vbV39`) sit cleanly at the top of the block before any assertion references them, with uniform indentation and zero Temporal Dead Zone risk.
2. **Permanent Pre-Delivery TDZ & Duplicate-Declaration Gate:** Audited all **65** FlowVerse JS/MJS files with a scope-aware Temporal Dead Zone & duplicate-declaration scanner — confirmed **0 TDZ errors** and **0 duplicate `const`/`let` declarations** across the entire codebase.
