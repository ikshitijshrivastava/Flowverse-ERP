# FlowVerse-ERP Master v48.0.0 — "1-Tap Purchase Order (PO) to GRN Auto-Matcher, Smart Salesperson Commission & Incentive Calculator & Automated GST HSN/SAC Rate Finder"

## UI/UX Enhancements Shipped
1. **Vendor Console Independent Split Scrolling (`vendor/vendor.css`):** Locked `.v-shell` on tablets & desktops (`>= 769px`, including Lenovo Tab P12 portrait & landscape) to a split viewport where `#v-sidebar` (side menu) and `.v-main-col` (action area) scroll independently with `overscroll-behavior: contain` and `0px` horizontal overflow.
2. **Clean Aligned Top Header Button Grid (`console/styles.css` & `vendor/vendor.css`):** Fixed ragged button wrapping in the expanded header card — on phones & tablets (`<= 960px`), `● Online` and `EN / Hinglish` align side-by-side at uniform height, the user identity pill spans full width cleanly, all action buttons form a uniform 2-column grid, and `Sign Out` spans the bottom row cleanly with zero dead gaps.

## Phase 48 Commercial Features (Grouped Under 5 Collapsed Utility Headers — 28 Tools Total)
1. **1-Tap Purchase Order (PO) to GRN Auto-Matcher (`#panel-po-grn-matcher`, inside *Inventory FEFO Expiry, Reorder & Staff*):** Matches PO ordered lines against GRN received lines by SKU, classifies `EXACT_MATCH`, `SHORT_SUPPLY`, `EXCESS_DELIVERY`, `RATE_VARIANCE`, `NOT_RECEIVED`, and `UNORDERED_EXTRA`, computes Approved Payable vs Debit Note Amount, and generates 1-tap **WhatsApp Supplier Dispute Notices** + **CA GRN Recon CSV**.
2. **Smart Salesperson Commission & Incentive Calculator (`#panel-sales-commission`, inside *Recurring AMC, Bank UPI & Credit Control*):** Supports Collection-Linked (bad-debt safe) or Invoice-Linked payouts net of credit notes/returns, automatic target achievement slabs (`+1%` at `100%+`, `+2%` & `1.5x` bonus at `125%+`), 1-tap **English / हिंदी WhatsApp Rep Slips**, and **HRMS Payroll CSV** export.
3. **Automated GST HSN/SAC Rate Finder (`#panel-hsn-sac-finder`, inside *GST Filing, Accounting XML & Export*):** Offline searchable directory of 44+ high-frequency Indian MSME HSN/SAC codes (English, code, or Devanagari Hindi keywords), CGST/SGST/IGST & Cess splits, live ATO **4-digit vs 6-digit mandatory HSN rule** banner, and 1-tap Copy.
4. **Expanded QA:** **`47/47`** Customer Console unit tests, **`11/11`** Vendor QA tests, **`24/24`** Firestore Emulator tests, and **`33/33`** Playwright multi-viewport browser tests (`E2E-33` verifying all 28 grouped tools + Vendor independent split scrolling at `800px` & `1280px`).

## Patch `v48.1.0` — Complete 7-App Suite Boot, Unlock, Draggable Hub Sync & Brand Theme Unification
1. **Fixed DistributionFlow-ERP & RetailFlow POS Stuck `"Loading..."` + `permission-denied` Hub Sync:**
   - Avoided cross-SDK (Firebase v11 Guard vs v13 Vite) IndexedDB cache lock deadlocks on `flowverse-erp.pages.dev` (`apps/distributionflow/src/lib/firebase.ts`).
   - Added 3.5s Firestore timeout + `window.FlowVerseBridge` SSO fast-path in `AuthContext.tsx` so both apps load cleanly with zero hang or sign-out loops.
   - Fixed `flowverse-module-bridge.js` & `provisioning-engine.js` to check `getDoc()` before creating `tenants/{orgId}/users/{uid}` & `user_directory/{uid}`, eliminating `permission-denied` self-update errors permanently.
2. **Unlocked BuildFlow-ERP & StockFlow-ERP Menus + Fixed `undefined` Role:**
   - Mapped `workspace_owner` & `manager` to `"admin"` in legacy `bf_orgs`/`sf_orgs` provisioning and seeded full `modules` + `allowNewFeatures: true`.
   - Added `owner` to `ROLES`, `hasUserPerm`, and `roleDefaultScreen`, and wired `has(m)`/`cardOn(k)` to honor verified `window.FlowVerseBridge` entitlements immediately on first render.
3. **Draggable Floating `Hub Sync` Pill + Mobile Bottom-Nav Safe Clearance:**
   - Made `#fv-module-bridge-pill` touch/pointer draggable (`⠿` grip, `fv_float_pos_hub_sync_v481` persistence) and lifted both floating pills to `bottom: 68px` on phones (`<= 768px`) so bottom tab bars are never covered.
4. **Unified FlowVerse-ERP Brand Theme Across All 7 Apps:**
   - Replaced legacy green/plum/teal palettes in **BuildFlow-ERP**, **StockFlow-ERP**, **RestaurantFlow**, **RetailFlow POS**, **DistributionFlow-ERP**, **HRMSFlow**, and **Hub Sync** with official FlowVerse Navy `#0B1120`, Royal Blue `#1D4ED8`/`#2563EB`, Vivid Purple `#7C3AED`, and Vibrant Orange `#F97316`.
5. **Space-Saving Top Cards & Multi-Screen Polish (360px Phone · Lenovo Tab P12 · 1440px Laptop):**
   - Aligned HRMS & CRM `▴` collapse button right into `.hr-brand-row`/`.cr-brand-row` with compact 2-column mobile/tablet grids, 2-column tablet app grids, 3-column laptop app grids (`1280px` container), hover elevation, and focus-visible accessibility outlines (`E2E-34` -> `34/34` Playwright tests).

## Patch `v48.2.0` — Instant 0ms DistributionFlow/RetailFlow Boot, Complete Brand Card Re-Theme & Zero Floating Clutter
1. **Instant Frame-0 Boot for DistributionFlow & RetailFlow (`AuthContext.tsx` + `RetailFlowCashierApp.tsx`):**
   - Synchronously hydrates `user` & `companyName` at Frame 0 from `window.FlowVerseBridge` or cached FlowVerse entitlement (`fv_sso_active_uid_v12` + `fv_entitlement_cache_v36_<uid>`), eliminating the multi-second loading delay and running Firestore sync silently in the background.
   - RetailFlow on `/retail/` now opens **straight to Counter POS** instead of showing the redundant `SuiteHomePanel` switcher first.
   - Fixed the broken RetailFlow header logo (`<img src="${import.meta.env.BASE_URL}retailflow-logo.svg">`).
2. **Complete FlowVerse-ERP Brand Theme Across All DistributionFlow & RetailFlow Cards:**
   - Replaced all old emerald green, yellow, teal, and legacy indigo cards in `SuiteHomePanel.tsx`, `productCatalogue.ts`, `RoleHomeScreen.tsx`, `zeroTrainingUxEngine.ts`, `ZeroTrainingChromeHost.tsx`, and `App.tsx` with the cohesive FlowVerse-ERP palette (Midnight Navy `#0B1120`, Royal Blue `#2563EB`/`#1D4ED8`, Vivid Purple `#7C3AED`, Vibrant Orange `#F97316`, Crisp White cards).
3. **Eliminated Multiple Overlapping Floating Buttons:**
   - Docked **`🔗 Hub`** (`#fv-module-bridge-pill`) directly inside the top `#fv-app-path-bar` right next to `🎤 बोलें` (zero floating Hub Sync overlap!).
   - Slimmed the single floating **`FV Apps ⠿ ▴`** pill to a compact single-line draggable control.
   - Hid redundant floating `+ New Bill` and `+ Feedback` pills inside DistributionFlow when running under FlowVerse (mobile already has `Bill` right in the bottom nav bar).

## Patch `v48.3.0` — Pre-Deploy CI Gate Fix, Safe Provisioning, Cache Hygiene & Legacy Role Parity
1. **Fixed GitHub Actions Run #140 Failure (`scripts/verify-flowverse.mjs`):** Updated the stale `v43.0` gate that still required floating `"right:14px"` in `flowverse-module-bridge.js` after `v48.2` intentionally docked the `Hub` button inside `#fv-app-path-bar` (`attachHubToTopPathBar()`).
2. **Distinguished Transient Read Failures From Missing Docs (`flowverse-module-bridge.js` & `provisioning-engine.js`):** Added `safeGetDocStatus()` so network/timeout/permission errors never trigger forbidden `allow create` writes onto existing `tenants/{orgId}`, `tenants/{orgId}/users/{uid}`, `user_directory/{uid}`, `bf_users`, or `sf_users` docs. Wrapped tenant creation in its own `try/catch`.
3. **Honest Hub Sync Dot & Working `openDrawer(tab)` (`flowverse-module-bridge.js`):** `#fv-mb-dot` now starts amber (`#fbbf24`), turns green (`#10b981`) once either legacy or non-legacy sync completes, and turns red (`#ef4444`) on error. `openBridgeDrawer(tab)` now honors tab arguments.
4. **Logout Cache Cleanup, TTL Check & Exact Role Mapping (`console/app.js` & `AuthContext.tsx`):** Both portals now clear `fv_entitlement_cache_v36_<uid>` on sign-out. `readInstantFlowVerseBootstrap()` validates `cachedAtMs <= 24h` and `ACTIVE`/`TRIAL` status. Mapped `storekeeper` -> `warehouse_manager`, `delivery` -> `delivery_exec`, and `ca_auditor` -> `owner_accountant`.
5. **Legacy `owner` Role Parity (`apps/buildflow/index.html` & `apps/stockflow/index.html`):** Updated remaining `role==="admin"` checks (`isAdmin()`, `claimView`, Permissions column, admin counter, owner label, StockFlow default perm) to accept `"owner"` alongside `"admin"`.
6. **360px Mobile Path-Bar Fit & SW Version Sync (`flowverse-guard.js`, `flowverse-brand-theme.css`, `console/sw.js`):** Compacted `#fv-app-path-bar` on narrow phones (`<= 680px`) by hiding the redundant `"FlowVerse-ERP"` wordmark text next to the `FV` monogram and truncating long app names, keeping `← Back`, `FV`, app icon/name, `🔗 Hub`, and `🎤 बोलें` visible inside `360px`. Updated `FV_SW_VERSION` to `flowverse-sw-v48.3.0`.
