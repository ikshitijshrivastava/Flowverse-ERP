# FlowVerse-ERP Master v42.0.0 — "1-Tap E-Way Bill & Rule 55 Challan Hub, Supplier Payment Aging & Smart WhatsApp Daily Owner Digest"

## Phase 42 Commercial Features
1. **1-Tap E-Way Bill & CGST Rule 55 Delivery Challan Hub (`#panel-eway-rule55-hub`):**
   - Covers Multi-Batch Project Supplies (`Rule 55(5)`), Returnable Tools/Machinery (`Rule 55(1)(c)`), Job Work (`Sec 143`), and Intra-State Branch Transfers.
   - Live ₹50,000 E-Way threshold detector + 1-tap **Print Rule 55 Challan PDF**, **NIC E-Way Bill JSON** export (`ewaybillgst.gov.in` schema), **WhatsApp Driver/Site Dispatch**, and **Open Returnable Challan Tracker**.
2. **Supplier Payment Aging & MSME Section 43B(h) Radar (`#panel-supplier-aging`):**
   - Pure calendar-day aging (`0–15d Current`, `16–30d Due Soon`, `31–45d Pay Now`, `45d+ MSME 43B(h) Critical`) across StockFlow & DistributionFlow purchases with 1-tap **WhatsApp Supplier Payment Updates**.
3. **Smart WhatsApp Daily 9 PM Owner Digest (`#panel-daily-owner-digest`):**
   - Consolidates Today's Sales (Cash/UPI/Credit), Overdue Receivables, Low-Stock SKUs, MSME 45d Payables, and Active Branches/Apps in **English** or **Devanagari Hinglish** with 1-tap WhatsApp send & Copy.

## All 5 Critical Fixes & UX Upgrades Included
1. **Fixed `distributionflow-erp.pages.dev` & `retailflow-erp.pages.dev` Independent Sites:** Deployed self-clearing pass-through `/sw.js` (`Cache-Control: no-cache, no-store`) to immediately purge stuck legacy Workbox caches; updated `RetailFlowCashierApp.tsx`, `siteConfig.ts`, `vite.config.ts`, `pay.html`, and `shop.html` from legacy emerald green to FlowVerse-ERP Midnight Navy / Royal Blue / White; replaced legacy PNG icons with high-res white-background brand PNGs; gave every standalone site its own dedicated `manifest.webmanifest`.
2. **White-Background Short FV Logo Default + New Home Screen App Icon:** Replaced the old purple lightning-bolt home-screen icon with crisp anti-aliased `192×192`, `512×512`, and `180×180` white-background **FV** PNGs + `brand-icon-light.svg` (and dark variant `brand-icon-dark.svg` / `getFvShortMarkHtml(size, "dark")` when placed on dark-theme surfaces).
3. **Save to Home Screen — Complete Suite Group OR Any Individual App:** Added `#panel-pwa-install-hub` (1-tap **Install FlowVerse-ERP Suite** group icon + per-app **Save `<App>` ↗** links) and a **`📲 Save <App> to Home Screen`** button inside the `FV` switcher menu on every standalone app.
4. **Fixed Android Chrome Voice Commands:** Removed `await` before `SpeechRecognition.start()` (preserving Android Chrome's synchronous user gesture), added full-buffer Android transcript deduplication (`normalizeAndroidVoiceTranscript`) + automatic `onend` interim-text recovery, live `onaudiostart`/`onspeechstart` feedback, and a 1-tap **`⌨️ कीबोर्ड माइक` (Gboard)** fallback.
5. **Expanded Automated QA:** **`28/28`** Customer Console unit tests, **`11/11`** Vendor QA tests, **`24/24`** Firestore Emulator security tests, and **`27/27`** Playwright multi-viewport browser tests (`E2E-27`).

## Patch `v42.1.0` — Fix `E2E-07` First-Load SW Reload Race, Cross-Origin SW Bypass & 9 PM Digest Cash/UPI Split
1. **`apps/distributionflow/src/lib/swUpdateManager.ts` (Fixes Playwright `E2E-07` & Production Mid-Boot Reload Flash):** Guarded `controllerchange` with `let hadController = Boolean(navigator.serviceWorker.controller);` so claiming a fresh uncontrolled tab on first visit NEVER forces `window.location.reload()` — only genuine SW version upgrades reload.
2. **`console/sw.js` (Cross-Origin Firebase Bypass):** Restricted the pass-through `fetch` handler strictly to `same-origin` GET requests (`reqUrl.origin !== self.location.origin` returns immediately) so Firestore WebChannel streams, Firebase Auth, and `gstatic.com` run natively with zero SW interception.
3. **`console/gst-filing-pack.js` (Fixes 9 PM Owner Digest Cash/UPI/Credit Split):** Added `paymentMode` extraction across all 4 app collectors (`DistributionFlow/RetailFlow`, `StockFlow`, `BuildFlow`, `RestaurantFlow`) so Cash and UPI sales are no longer misclassified as Credit in the Daily 9 PM Owner Digest.
4. **`apps/distributionflow/src/components/LoginScreen.tsx`:** Updated remaining primary login CTA button from legacy emerald/indigo to official FlowVerse Royal Blue (`bg-blue-600` / `bg-blue-700`).
5. **`tests/e2e-playwright.spec.mjs` + `scripts/verify-flowverse.mjs`:** Added clean `load` state wait in `E2E-07` plus permanent anti-regression gates verifying `hadController`, `self.location.origin`, and `paymentMode:`.
