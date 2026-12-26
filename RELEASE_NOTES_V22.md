# FlowVerse-ERP Master v22.0.0 — BuildFlow & StockFlow `userOrg` SSO Index Unification

## Root Cause Found From Live v21 Deep Repo X-Ray & Fixed Permanently
- Your `FLOWVERSE_DEEP_REPO_XRAY_V21` revealed that both `BuildFlow-ERP` and `StockFlow-ERP` use **`userOrg/{uid}`** (plus `meta` and `platform`) alongside `orgs` and `users` to resolve a signed-in user's organization on boot (`bf_userOrg`, `bf_meta`, `bf_platform` and `sf_userOrg`, `sf_meta`, `sf_platform`).
- **Fixes in v22**:
  1. **Proactive `bf_userOrg/{uid}` & `sf_userOrg/{uid}` Provisioning (`console/app.js` + `console/flowverse-module-bridge.js`)**: Automatically provisions `bf_userOrg/{uid}`, `sf_userOrg/{uid}`, and `userOrg/{uid}` (with `orgId`, `activeOrgId`, `defaultOrgId`, `orgName`, `role`, `active: true`, `orgIds`, and `orgs` map) BEFORE you tap Launch → AND inside the Deep Module Bridge.
  2. **Explicit Strict Rules Baked Into `firestore.rules`**: Added `bf_userOrg/{uid}`, `sf_userOrg/{uid}`, `userOrg/{uid}` (strict own-UID read/write) and `bf_meta`, `bf_platform`, `sf_meta`, `sf_platform` directly into base `firestore.rules` + `flowverse-unify.config.json`.
  3. **Clean Static Mounts (`scripts/assemble.mjs`)**: Excluded child `workers/` directories from `dist_site/build/` and `dist_site/stock/`.
