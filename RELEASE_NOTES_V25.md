# FlowVerse-ERP Master v25.0.0 — RestaurantFlow Commercial-Launch Upgrade

## All 17 Mandatory Commercial Fixes Delivered (Zero Paid Cloud Functions)
1. **QR Token Secret Isolation**: Removed `qrToken` from `public_info/profile` (enforced in `firestore.rules`) and moved to non-listable per-table `qr_tokens/{token}` docs.
2. **Authoritative QR Validation**: Firestore Rules + POS Accept strictly verify per-table tokens, live `public_menu` existence, `available != false`, integer quantity (`1..20`), and authoritative menu prices.
3. **Duplicate & Manipulated Order Prevention**: Deterministic `buildDeterministicQrOrderId()` + transactional `qr_orders` Accept prevent duplicate guest submissions and concurrent double-accepts.
4–6. **IndexedDB Offline Storage, 4-State Sync Queue & Honest Feedback (`restaurant/offline-sync.js`)**: Explicit `SAVED_LOCAL`, `PENDING_SYNC`, `SYNCED`, and `FAILED` states with topbar pill + Sync Queue recovery drawer — never displays false success messages.
7–8. **Multi-User Running Orders & Duplicate-Proof Settlement**: Firestore `runTransaction` with deterministic `bill_${orderSessionId}` IDs and atomic `counters/sequences` prevents duplicate bills, duplicate KOT numbers, and multi-tablet collisions.
9–11. **GST Math, Split Reconciliation, Refunds & Genuine GSTN GSTR-1 Export (`restaurant/gst-engine.js`)**: Paise-accurate 5%/18%/0% GST, exact Split Cash+UPI+Card verification, verified full/partial Refunds, and strict GSTN B2CS/B2B/HSN validator (refuses invalid/unregistered GSTINs cleanly).
12. **Android-First Thermal Printing (`restaurant/thermal-print.js`)**: Hidden iframe print (zero popup blocker on Chrome Android / Lenovo Tab P12) + genuine ESC/POS 58mm/80mm binary RawBT Bluetooth intent.
13. **Menu Consistency**: Every Add/Edit/86/Delete updates `public_menu` + bumps `public_info/profile.menuVersion`; guest QR menu checks drift before submit.
14–15. **Restaurant RBAC & Immutable Audit**: Dedicated `steward` & `kitchen` roles added to Hub invites + `firestore.rules` (`isRfManager`, `isRfCashier`, `isRfFloor`, `isRfKitchen`) + strictly immutable `audit_logs`, `payments`, and `refunds`.
16–17. **Automated QA Suite (`scripts/test-restaurantflow.mjs`)**: Runs automatically in CI inside `verify-flowverse.mjs` covering all 17 requirements and all 14 buttons.
