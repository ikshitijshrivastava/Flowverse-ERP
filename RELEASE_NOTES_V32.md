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
