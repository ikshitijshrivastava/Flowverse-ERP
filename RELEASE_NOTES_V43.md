# FlowVerse-ERP Master v43.0.0 — "1-Tap TallyPrime & Busy Direct XML Pack, Automated Credit-Limit Hold Alerts & Offline Cashbook Day-End Sync"

## Phase 43 Commercial Features
1. **1-Tap TallyPrime & Busy Direct XML Pack (`console/tally-busy-xml.js` + `#panel-tally-busy-xml`):**
   - Consolidates monthly sales across all active apps and exports standards-compliant **TallyPrime XML (`<ENVELOPE><TALLYREQUEST>Import Data`)** (with GST Sales, Output CGST/SGST/IGST & Sundry Debtor ledgers) and **Busy Accounting XML (`<BusyVouchers>`)** in 1 tap.
2. **Automated Credit-Limit Hold Alerts (`#panel-credit-limit-holds`):**
   - Evaluates party receivables vs credit limits (`HOLD >= 100%`, `NEAR_LIMIT 80%–99%`) across DistributionFlow, StockFlow & Shared Masters, broadcasts `CREDIT_LIMIT_HOLD` to all open apps, and offers 1-tap **WhatsApp Credit Hold Notices**.
3. **Offline Cashbook Day-End Sync (`#panel-cashbook-dayend`):**
   - Works 100% offline to reconcile Opening Float, Cash Sales, Cash Receipts, Cash Expenses, UPI/Bank, and Physical Cash Counted — computes instant Cash Variance (`TALLIED / SHORT / EXCESS`), auto-syncs queued closings when online, and builds a 1-tap **WhatsApp Day-End Cashbook Report**.

## All 6 Reported Bugs & UX Enhancements Fixed
1. **Voice Command Root Cause Fixed (`Permissions-Policy: microphone=(self)` + Explicit Mic Permission Request):** Changed `_headers` from `microphone=()` (which was hard-blocking the mic on `flowverse-erp.pages.dev`) to `microphone=(self)` and added **`🔓 Allow Mic`** (`requestMicrophonePermission()` via `getUserMedia`) + live **`#voice-perm-badge`** inside the Voice modal.
2. **Collapsible Top Card Across Console, Vendor, HRMS & CRM:** Added 1-tap **`▾ Menu / Tools`** collapse buttons (`#btn-toggle-topbar`, `#v-btn-toggle-topbar`, `#hr-btn-toggle-topbar`, `#cr-btn-toggle-topbar`) auto-collapsed on phones (`<= 768px`) so the top bar takes ~54px instead of half the screen.
3. **Fixed HRMS & CRM Frozen Screen on Mobile:** Replaced `overflow-x: hidden` on `html, body` with `overflow-x: clip` (fixing Android Chrome's dual-scroll lock), removed global non-passive `touchmove` `preventDefault()` listeners in favor of native CSS `overscroll-behavior-y: contain`, removed double-sticky header conflicts, and rendered active tabs immediately before cloud reads complete.
4. **Mobile Phone Screen Alignment & Zero Pill Overlap:** Moved `🔗 Hub Sync` pill to `bottom: 14px; right: 14px` (zero overlap with FlowVerse-ERP pill), compacted `#fv-app-path-bar` into a single slim row, hid redundant identity sub-bar on phones, updated HRMS/CRM version chips to `v43.0`, and verified `0px` overflow at `360px` & `390px`.
5. **Draggable Floating FlowVerse Button:** Made both `#flowverse-switcher-pill` (across all 7 apps) and `#v-floating-fv-btn` (Vendor Console) touch/pointer draggable anywhere on screen with viewport clamping and persistent `localStorage` coordinates.
6. **Expanded QA:** **`32/32`** Customer Console unit tests, **`11/11`** Vendor QA tests, **`24/24`** Firestore Emulator tests, and **`28/28`** Playwright multi-viewport tests (`E2E-28` covering `360px`, `390px`, `800px`, `1280px` + `/hrms/` & `/crm/`).
