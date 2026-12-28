# FlowVerse-ERP Master v38.0.0 — "1-Tap Live Quotes, WhatsApp Renewal & Pilot Analytics"

## Commercial Features Added (Phase 38)
- **1-Tap Automated ATO-to-Quote PDF/Print & WhatsApp (`vendor/vendor.js` + `console/firebase-config.js`):** Every customer card in Vendor Command Console now includes **`📄 ATO Quote PDF`** (Android-friendly hidden-iframe GST proposal SAC 998314 auto-matched to the customer's exact 7-tier ATO slab & business type) and **`💬 WA Quote`** (1-tap pre-filled WhatsApp proposal).
- **1-Tap WhatsApp Renewal & Trial Reminders:** Added **`💬 WA Renewal`** on every customer card and inside the Overview Renewal Queue, automatically calculating days remaining/overdue and GST renewal totals.
- **Pilot Conversion & Health Scorecard (`#v-pilot-analytics-card`):** Real-time Paid vs Trial conversion %, Setup Completion %, Renewals Due (≤14d), 7-Tier ATO customer distribution bars (`<10L` to `10Cr+`), and 1-tap WhatsApp renewal action list.

## UI/UX Enhancements Added (All 8 Requested Upgrades)
1. **Left Scrollable & Collapsible Sidebar:** Customer Console (`#c-sidebar`) and Vendor Console (`#v-sidebar`) top menus moved into an independently scrollable, collapsible left sidebar (with mobile slide-down menu toggle and 0px overflow).
2. **Collapsible Vendor Version Card:** `#v-version-detail-card` collapses cleanly by default with a 1-tap **`▸ Show Details / ▾ Hide Details`** toggle.
3. **Floating FlowVerse-ERP Button (Vendor → Customer):** Replaced the header Customer Portal link with a persistent branded floating **`FV FlowVerse-ERP ↗`** button (`#v-floating-fv-btn`).
4. **Devanagari Lipi for Hinglish:** Converted all Hinglish labels across all 7 apps (`console/flowverse-ux-helper.js`) into clean Devanagari script (e.g., `तनख़्वाह & FnF`, `हाज़िरी & शिफ़्ट`, `फ़ास्ट बिल & बारकोड`, `ग्राहक लिस्ट`).
5. **Path & Back Button on All Screens:** Added persistent breadcrumb path + Back button navigation in Customer Console (`#c-path-bar`), Vendor Console (`#v-path-bar`), and all 7 apps (`#fv-app-path-bar`).
6. **Touchscreen Accidental Refresh Safeguard:** Added `overscroll-behavior-y: contain` + touch downward-pull prevention at `scrollY === 0` across Console, Vendor, HRMS, CRM, and all 7 apps (`flowverse-brand-theme.css` + `flowverse-guard.js`).
7. **Dual-Brand Top Bar:** Every app header (`#fv-app-path-bar`, Vendor, HRMS, CRM) displays the standard **`FV FlowVerse-ERP`** logo & name alongside the secondary app's bespoke brand SVG logo & name.
8. **Unified Brand-Theme SVG Icons & Standard `FV` Mark:** Removed old electricity (`⚡`), green cart (`🛒`), and off-theme purple/green logos; replaced with bespoke Midnight Navy / Royal Blue / Vivid Purple / Vibrant Orange SVGs (`APP_BRAND_ICONS_SVG` + updated `retailflow-logo.svg`).

## Patch `v38.1.0` — Bug Fixes & Hardening (Run #107 + Proactive Audit)
1. **`console/firebase-config.js` (Fixes CI Run #107 `Invalid time value`):** Changed `buildAtoQuotePayload()` from `addDaysIsoIst(todayIso, validDays)` to `addDaysToBaseIsoIst(todayIso, validDays)` AND defensively hardened `addDaysIsoIst(daysOrBaseIso, maybeDays)` so both 1-arg and 2-arg calls work cleanly without ever producing `NaN`.
2. **`tests/e2e-playwright.spec.mjs` + `vendor/vendor.js` (Proactive Playwright `E2E-23` Race Fix):** Marked `#v-btn-toggle-version-card` with `data-fv-bound="1"` once `vendor/vendor.js` binds its listener, and updated `E2E-23` to wait for `[data-fv-bound="1"]` before testing collapse/expand.
3. **`console/app.js`, `console/flowverse-guard.js`, `vendor/vendor.js`, `vendor/vendor-reports.js` (Brand Icon Sweep):** Replaced all 12 remaining raw `a.icon` / `currentApp.icon` text renders with bespoke `getAppBrandIconHtml(id, size)` SVGs across locked app cards, guard overlay, health/staff chips, adoption bars, allocation toggles, and reports.
4. **`vendor/vendor.js` (`switchTab` Breadcrumb & Back Sync):** Moved `vendorTabHistory`, `updateVendorPathBar(tab)`, and mobile sidebar auto-close inside `switchTab(tab, fromBack)` so programmatic tab jumps (e.g., `Allocate →`) keep the path and Back button in sync.
5. **`vendor/index.html`:** Added `HRMSFlow` and `CRMSFlow` to `#v-cust-module` filter dropdown and updated subtitle from `5 modules` to `all 7 modules`.
6. **`scripts/verify-flowverse.mjs` + `scripts/test-vendor-console.mjs`:** Added permanent anti-regression assertions blocking `addDaysIsoIst(todayIso, ...)`, raw `a.icon` renders, and missing 7-app filter options, plus explicit ISO date tests for `addDaysIsoIst(14)` and `addDaysIsoIst("2026-12-28", 14)`.
