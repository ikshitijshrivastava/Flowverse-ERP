# FlowVerse ERP Master v7.0.0 — Complete 6-Step Software Build Plan

## Completing Steps 4, 5 & 6 Automatically in One Single-ZIP Upload

1. **Step 4 — Universal Subpath Compatibility, SSO Context Bridge & Child-Repo Audit**
   - `scripts/assemble.mjs` (v7): Auto-detects Vite vs Static HTML across all child repos, rewrites root-absolute local assets inside mounted apps, strips conflicting root Service Workers, generates a branded `404.html` fallback, and assigns a unique `buildId` to `flowverse-manifest.json`.
   - `console/flowverse-guard.js` (v7): Publishes read-only `window.FlowVerseBridge` SSO context (and `flowverse:ready` event) inside every unlocked module + adds a **⎋ Sign Out Everywhere** button right inside the floating FlowVerse switcher pill.
   - `scripts/inspect-child-repos.mjs`: Automatically audits all 4 child repositories (`DistributionFlow-ERP-`, `BuildFlow-ERP`, `StockFlow`, `RestaurantFlow-`) during every CI build—recording commit SHAs, build type, Firebase `projectId`, `firestore.rules` collections, and any collection collisions into `flowverse-integration-audit.json`.

2. **Step 5 — Zero-PC Automated CI/CD with Configurable Manual Controls**
   - `.github/workflows/assemble-flowverse.yml` (auto-synced via `WORKFLOW_SYNC_PAT`): Adds toggleable `workflow_dispatch` inputs (`deploy_firestore_rules`, `run_live_qa`) so you can re-assemble latest updates from any child repo with a single tap on your Lenovo Tab P12.

3. **Step 6 — Automated Live Edge QA + Interactive Vendor Go-Live Acceptance Suite**
   - `scripts/verify-live-flowverse.mjs`: Polls `https://flowverse-erp.pages.dev` after every push until Cloudflare Pages serves the new `buildId`, then verifies HTTP 200, security headers, zero vendor leakage on `/`, password controls on `/vendor/`, and guard injection + bundle asset reachability across all 5 modules—posting a full QA Scorecard into the GitHub Actions Summary.
   - New **✅ QA & Go-Live** tab in `/vendor/`: 6-Step Progress Board, 1-Click Live Browser Smoke Test runner, live 5-Module Subpath & Firebase Unification Audit viewer, and Firestore-persisted Step-6 Commercial Acceptance Checklist (`flowverse_platform/qa_signoff`) with downloadable Go-Live Acceptance Report.
