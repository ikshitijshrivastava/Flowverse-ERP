# FlowVerse-ERP Master v21.0.0 — StockFlow Blank Page Fix, BuildFlow SSO Fix & Hub Sync Pill Fix

## 5 Exact Root-Cause Defects Found & Permanently Fixed
1. **Fixed StockFlow Blank Page (`console/flowverse-guard.js` & `console/flowverse-module-bridge.js`)**:
   - In v20, enabling `persistentLocalCache` inside `flowverse-guard.js` and `flowverse-module-bridge.js` collided with StockFlow's own Firestore IndexedDB persistence on the shared `flowverse-erp` database, crashing boot into a blank page.
   - Reverted child-page helpers (`flowverse-guard.js` & `flowverse-module-bridge.js`) to clean in-memory `getFirestore()` while keeping `persistentLocalCache` on `/` and `/vendor/`.
2. **Fixed Missing `🔗 Hub Sync` Pill (`console/flowverse-guard.js`)**:
   - `unlockAndMountSwitcher()` previously fired `publishBridgeContext()` BEFORE calling `removeOverlaysAndWidgets()`, synchronously deleting `#fv-module-bridge-pill` right after it mounted!
   - Reordered to `removeOverlaysAndWidgets(false)` → `publishBridgeContext()` so `🔗 Hub Sync` always stays mounted beside `⚡ FlowVerse`.
3. **Fixed BuildFlow & StockFlow `Missing or insufficient permissions.` (`scripts/unify-child-repos.mjs` + `firestore.rules` + `.github/workflows/assemble-flowverse.yml`)**:
   - `unify-child-repos.mjs` now scans **every** top-level collection AND `collectionGroup` declared in `BuildFlow-ERP/firebase/firestore.rules` (50 KB) and `StockFlow/firebase/firestore.rules` (22 KB), dynamically extends their prefix maps, and compiles compact rules into `_flowverse_stage/firestore.unified.rules` deployed automatically in CI!
   - Also added self-scoped `collectionGroup` read rules for `members` & `users` plus strict tenant-isolated `orgs/{orgId}` fallback right in base `firestore.rules`.
4. **Prevented Regex JS Corruption Forever (`scripts/unify-child-repos.mjs`)**:
   - Tightened `rootOnlyRe` to single-line safe identifiers and added a mandatory **`vm.Script` + `node --check` build-time syntax verifier** on every rewritten `<script>` block & `.js` file so CI can never deploy a syntax-broken blank page.
5. **Added On-Tablet Runtime Diagnostics (`console/flowverse-module-bridge.js`)**:
   - Captures runtime errors & unhandled promise rejections and surfaces them cleanly inside `🔗 Hub Sync → 🏢 Org` for instant visibility on phone or Lenovo Tab P12.
