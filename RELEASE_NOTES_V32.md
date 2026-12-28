# FlowVerse-ERP Master v32.0.0 — Easy Daily Mode, Hinglish Toggle & Mobile/Tablet Checkout Bar

## Enhancements Included in Build 1 (`v32.0`)
1. **Simple Mode / Full Mode Toggle (`console/flowverse-ux-helper.js`)**: Every ERP app now has a 1-tap `⚙️ Full Mode` / `✨ Simple Mode` button in the top bar. Switching to Simple Mode hides advanced compliance tabs (Tally/SAP, Valuation, Audit, Settings) so daily staff only see the 3–4 everyday screens they need.
2. **EN / Hinglish Toggle Across All 5 ERP Apps**: Added a 1-tap `🌐 EN` / `🌐 Hinglish` button in all 5 ERP modules so non-technical staff can read everyday tab names in plain Hinglish without training.
3. **Sticky Bottom Checkout Bar on Phones & Lenovo Tab P12 Portrait (`< 900px`)**: In RetailFlow POS, adding items to the cart now shows a floating bottom bar (`🛒 X item(s) · ₹Total` + `Checkout & Pay ↓`) that jumps straight to the Settle button without manual scrolling.
4. **Laptop Counter Keyboard Shortcuts in RetailFlow POS**: `F2` focuses the barcode scan box, `F4` selects Cash, and `F8` settles the bill.

## Build 2 (`v32.1.0`) — App Sync Matrix, Auto Hub Sync & RestaurantFlow → StockFlow
1. **App Sync Settings Card (`console/index.html`, `console/app.js`, `console/flowverse-guard.js`)**: Business owners can now toggle Auto Hub Masters Sync, DistributionFlow↔StockFlow, RetailFlow↔StockFlow, BuildFlow↔StockFlow, and optional RestaurantFlow→StockFlow deduction from one clean card in the Customer Console.
2. **Automatic Hub Masters Sync (`console/flowverse-ux-helper.js`)**: When enabled, DistributionFlow, RetailFlow, and BuildFlow automatically pull newly added Shared Masters (Parties, Branches, Items) when opened—no manual button click required.
3. **Optional RestaurantFlow → StockFlow Deduction (`restaurant/restaurant.js`, `firestore.rules`)**: When enabled in App Sync Settings, settling a restaurant bill automatically deducts matching packaged/menu items from StockFlow without ever slowing down or blocking table billing.

## Build 3 (`v32.2.0`) — Offline Billing & Order Queue (RetailFlow POS & DistributionFlow)
1. **Zero-CDN Offline Queue Engine (`console/flowverse-offline-queue.js`)**: Stores bills and field orders safely on the device when internet drops and displays a live `📶 Offline Saved: N` / `🔄 Sync Offline (N)` pill in the top bar.
2. **RetailFlow POS Offline Checkout (`retail/pos.js`)**: Cashiers can keep billing and printing 58mm/80mm receipts even when mobile data drops; queued bills auto-sync to Firestore and deduct StockFlow inventory idempotently (zero duplicates) as soon as internet returns.
3. **DistributionFlow Offline Order Booking (`distribution/dms.js`)**: Field salesmen can keep booking retailer orders on weak-signal routes; queued orders auto-sync to `df_orgs/{orgId}/secondary_orders` when online.

## Build 4 (`v32.3.0`) — Full E2E QA Expansion & Commercial Sign-Off
- Expanded **Playwright Multi-Viewport E2E** from 8 to **11 checks** (`E2E-09` Simple/Hinglish toggles, `E2E-10` Offline Queue dedup & pill, `E2E-11` App Sync Matrix controls).
- Expanded **Firebase Firestore Emulator Security Suite** from 12 to **14 checks** (`EMU-13` RestaurantFlow→StockFlow isolation, `EMU-14` App Sync Settings owner/auditor security).
- Added `COMMERCIAL_SIGNOFF_V32.md` with the final 3-minute Lenovo Tab P12 launch spot-check.

## Build 5 (`v32.4.0`) — Non-Overlapping Centered FV Logo, One-Word FlowVerse-ERP, Full User Identity & Version Display
1. **Centered Non-Overlapping `FV` Monogram (`brand-mark.svg`, `icon.svg`, `brand-icon-dark.svg`, `brand-icon-light.svg`, `brand-logo*.svg`)**: Rebuilt all 7 `FV` polygons with explicit non-skewed coordinates and verified via Separating Axis Theorem (SAT) that all 21 polygon pairs have zero overlap (minimum `F↔V` gap `8.50` units) and exact horizontal/vertical centering inside every square icon and banner badge.
2. **One-Word `FlowVerse-ERP` (Zero Space) Everywhere**: Removed flex gap and margin before `-ERP` in headers (`console/styles.css`, `vendor/vendor.css`, `vendor/index.html`), used calibrated `textLength` abutment in all banner SVGs, updated `console/legal.html` (replacing `⚡` with the centered `FV` square), and replaced remaining `FlowVerse ERP` occurrences across UI, billing, launch, config, assembly, and workflow files.
3. **Full Login Person Name & Full Email ID on Every Page**: Removed the `160px` truncation on `#topbar-user-pill` in Customer Console, added `#v-user-pill` in Vendor Command Console, and mounted `#fv-logged-in-bar` across all 5 native ERP apps via `console/flowverse-guard.js` displaying full Name + full Email ID + Role + Short Version (public guest QR menu excluded).
4. **Short Version at Customer Login & Detailed Version in Vendor Page**: Added `#auth-version-short` (`v32.4`) on Customer Console login & footer, plus `#v-version-header-pill` and the detailed `#v-version-detail-card` (full version, build date, channel, manifest schema, project/region, rules tier, QA suites, and all 7 module versions) on the Vendor Command Console Overview.

## Build 6 (`v32.5.0`) — EMU-14 Rules Fix, App Sync Crash Fix & Full Hardening
1. **`firestore.rules` & `firestore-flowverse-only.rules` (`EMU-14`)**: Added `'syncSettings'` to `flowverse_customers/{uid}` owner self-update `affectedKeys().hasOnly([...])` with `syncSettings is map`, and placed the owner self-update branch first so normal owner saves short-circuit cleanly.
2. **`console/app.js` Crash Fix**: Replaced 7 undefined identifiers introduced in `v32.1` (`currentCustomer` → `customerProfile`, `isStaffReadOnly` → owner/role check, `flash()` → `flashAlert()`), persisted `saveOfflineSnapshot`, and added `SYNC_SETTINGS_UPDATED` audit logging.
3. **`console/flowverse-guard.js`**: Passed `syncSettings: data.syncSettings || {}` into `unlockAndMountSwitcher(...)` so `window.FlowVerseBridge.syncSettings` reflects live saved settings instead of remaining on defaults.
4. **`console/index.html` Honest Sync Toggles**: Marked the 3 core StockFlow connections (`distToStock`, `retailToStock`, `buildToStock`) as `checked disabled` (`Always-On · Core Shared Stock Engine`), keeping `autoHubSync` and `restaurantToStock` editable (Owner only).
5. **`console/flowverse-ux-helper.js`**: Fixed auto-hub sync cache key to use `masters.syncedAt` (matching `loadCachedHubMasters()`) instead of non-existent `masters.updatedAtMs`.
6. **Cleanup, Expanded QA & Anti-Regression Gates**: Removed duplicate `.fv-app-mark` CSS block in `console/styles.css`, seeded locked `flowverse_meta/bootstrap` and expanded `EMU-14` in `tests/emulator-rules.test.mjs`, tightened `E2E-11` toggle-state checks and updated `v32.5` banners in `tests/e2e-playwright.spec.mjs`, updated `COMMERCIAL_SIGNOFF_V32.md`, and added permanent regression checks in `scripts/verify-flowverse.mjs`.

## Build 7 (`v32.6.0`) — Hub Sync Non-Clobber, Role Guards, Cumulative Multi-Line POS & Restaurant→Stock Ledger
1. **`retail/pos.js` (`#rt-btn-sync-hub`, `#rt-btn-checkout`, `syncOfflineRetailBills`)**: Guarded Hub Sync to Owner/Manager (`can("manageItems")`) with live `getDoc()` checks so existing warehouse settings, SKU stock, and prices are never overwritten to `0`. Added cumulative `Map` tracking across multi-line same-SKU bills in both online checkout and offline sync (plus `isReadOnly`/`can("posBilling")` guards on offline sync).
2. **`distribution/dms.js` (`#df-btn-sync-hub`, `syncOfflineDmsOrders`) & `build/build.js` (`#bf-btn-sync-hub`)**: Added live `getDoc()` non-clobber checks so customized principal margins, retailer credit limits/channels, and contractor TDS%/retention% are never reset during Hub Sync, plus read-only/permission guards.
3. **`console/flowverse-ux-helper.js` (`setupAutoHubSync`)**: Restricted automatic Hub Sync to Owner, Manager, or Super Admin, skipped offline boots, and extended initial settle delay to `3500ms`.
4. **`restaurant/restaurant.js` (`RestaurantFlow → StockFlow-ERP`)**: Aggregated duplicate bill lines per StockFlow item, ran transactional deduction updating `warehouseStock`, `totalStockQty`, and `stockValueInr`, and wrote immutable idempotent `sl_rf_*` entries in `sf_orgs/{restId}/stock_ledger`.
5. **`firestore.rules`, `firestore-flowverse-only.rules` & QA Hardening**: Preserved all `v32.5` `EMU-14` fixes and added `syncSettings.size() <= 10` map cap; expanded `EMU-14` to verify oversized maps are denied; added permanent `v32.6` anti-regression gates in `scripts/verify-flowverse.mjs`.
