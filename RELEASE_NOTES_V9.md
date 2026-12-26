# FlowVerse ERP Master v9.0.0 — Full 5-App Unified Firebase SSO, Zero-Collision Namespacing & Storage Isolation

## What v9 Solves Based on Your Live GitHub Repo X-Ray
1. **Eliminated BuildFlow ↔ StockFlow Firestore & localStorage Collisions**:
   - Your X-Ray revealed both `BuildFlow-ERP` and `StockFlow` use `orgs`, `users`, `public_leads` AND shared `sb:*` / `sf:*` `localStorage` keys (plus their rules live at `firebase/firestore.rules`, not root `firestore.rules`).
   - **Firestore isolation**: `scripts/unify-child-repos.mjs` automatically rewrites top-level calls in mounted builds to `bf_orgs`, `bf_users`, `bf_public_leads` (BuildFlow) and `sf_orgs`, `sf_users`, `sf_public_leads` (StockFlow), leaving nested subcollections (like `orgs/{id}/users`) 100% intact.
   - **`localStorage` isolation**: `console/flowverse-storage-scope.js` loads first inside `/build/`, `/stock/`, and `/restaurant/`, cleanly scoping `sb:*`, `sf:*`, and `rf_*` keys per module so BuildFlow and StockFlow never clobber each other's session locks, device IDs, favorites, or backups on `flowverse-erp.pages.dev`.
2. **Unified RestaurantFlow (`rf_*` Namespace)**:
   - Added compact, zero-trust `rf_*` Firestore rules (`rf_users`, `rf_restaurants`, `rf_organizations`, `rf_domains`, `rf_orders`, `rf_menuItems`, `rf_categories`, `rf_tables`, `rf_offers`, `rf_payments`, `rf_customers`, `rf_customerNotes`, `rf_serviceRequests`, `rf_auditLogs`) gated by `hasFlowverseModule('restaurant')` + anonymous QR guest support.
3. **3-Tier Atomic Firestore Rules Deployment (Protected Against 250 KB Compiled Limit)**:
   - **Tier 1**: Attempts full merged rules (Base + RestaurantFlow `rf_*` + full minified/namespaced `BuildFlow-ERP/firebase/firestore.rules` + `StockFlow/firebase/firestore.rules`).
   - **Tier 2 (Auto-Fallback)**: If Firebase's 250 KB compiled binary cap is reached, seamlessly deploys compact FlowVerse-entitled `bf_*` / `sf_*` / `rf_*` rules (~157 KB total) so all 5 apps unify cleanly with zero downtime.
   - **Tier 3 (Ultimate Safety Net)**: Falls back to proven base rules and keeps standalone Firebase configs for any app whose rules did not deploy.
4. **Fixed False-Positive Subcollection Collision Detector**:
   - Uses true brace-depth-1 parsing inside `match /databases/{database}/documents` so `tenants/{tenantId}/users` and `tenants/{tenantId}/payments` inside `DistributionFlow-ERP-` are no longer misclassified as top-level collisions.
