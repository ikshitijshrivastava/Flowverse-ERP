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
