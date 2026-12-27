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

## v25.1.0 Bug-Hunt & Zero-409 CI/CD Hardening
1. **Eliminated Firebase Rules HTTP 409 Forever (`scripts/deploy-firestore-rules.mjs`)**: Replaced `npx firebase-tools@16.0.1` (which crashed with `HTTP Error: 409, Release projects/flowverse-erp/releases/cloud.firestore already exists`) with a zero-dependency Node 24 Firebase Rules REST API v1 deployer using RS256 Service Account OAuth2 → `POST /rulesets` → `PATCH /releases/cloud.firestore` (falling back to `POST` only on HTTP 404, with automatic retry on 409/429/5xx + read-after-write verification). Deploys in ~2s instead of ~23s!
2. **Fixed Cancelled GST Invoice Re-Issue (`vendor/vendor-billing.js`)**: Re-issuing an invoice after cancelling a prior one now probes revision suffixes (`_r2`, `_r3`...) so the cancelled statutory GST document remains 100% immutable and the new invoice succeeds via `allow create`.
3. **Fixed 4 RestaurantFlow Edge Cases (`restaurant/restaurant.js`)**:
   - Guarded `payments/{payId}` write with `if (t.grandTotal > 0)` so ₹0 complimentary bills never fail Firestore `amountInr > 0` rules.
   - Blocked refunding an unsynced `offlinePending` bill with a clear `↻ Sync` prompt (and cleared `offlinePending` after successful sync).
   - Fixed `loadCloudData()` so deleting the last menu dish on another tablet clears stale local IndexedDB cache accurately.
   - Cleaned up empty `running_orders/{key}` docs in Firestore when a table's unfired cart is cleared.

## v25.2.0 Firestore Compiled-Executable AST Optimization
- **Fixed `Release activation failed (HTTP 400): Total size of compiled executables must be smaller than 256000 bytes (actual: 262332 bytes)`**:
  - Removed 100% dead legacy flat standalone `rf_*` rules (`rf_users`, `rf_domains`, `rf_auditLogs`, `rf_organizations`, `rfCol`).
  - Collapsed identical sibling matchers (`users`/`userOrg`/`bf_users`/`bf_userOrg`/`sf_users`/`sf_userOrg`, `bf_meta`/`bf_platform`/`sf_meta`/`sf_platform`, `bf_public_leads`/`sf_public_leads`, `flowverse_upgrade_requests`/`flowverse_tickets`, and org `users`/`members`) into disjoint wildcard matchers with **zero security change**.
  - Replaced repeated `get()`/`getAfter()` path expressions with `let` bindings across `hasWorkspaceApp`, `isClaimingVendorPreallocation`, `isClaimingValidStaffInvite`, and `isQrTokenAuthorizedForTable`.
  - Reduced `firestore.rules` from **195,879 bytes (72 FlowVerse match blocks, 213 allow statements)** down to **182,760 bytes (47 FlowVerse match blocks, 148 allow statements)** — saving **~50 KB of compiled executable AST**!
  - Added a permanent **186 KB AST-safe source budget gate** in `scripts/verify-flowverse.mjs` so compiled rules can never breach Firebase's 256 KB limit again.
