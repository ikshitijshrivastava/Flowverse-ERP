# FlowVerse-ERP Master v59.0.0 — Complete Architecture & Go-Live Tracks (T3, T4, T5 & T6)

Completes every remaining technical, architectural, and commercial go-live track across the 8-App FlowVerse-ERP Suite:

1. **Track T3 — Live Firestore "↻ Pull Live Data" Hydration (`console/tools/live-firestore-hydrator.js`):**
   - Added 1-tap read-only **`↻ Pull Live Data`** buttons inside **`AccountsFlow-ERP`** (`#af-btn-pull-live`) and the **Customer Console Utility Hub** (`#btn-hub-pull-live-data`).
   - Lazily reads strictly already-authorized workspace collections (`tenants/*/invoices`, `tenants/*/purchases`, `sf_orgs/*/items`, `sf_orgs/*/transactions`, `hr_orgs/*/employees`, `hr_orgs/*/payroll_runs`, `cr_orgs/*/leads`, `cr_orgs/*/tickets`, `rf_restaurants/*/bills`) with **zero writes and zero new Firestore rules**, hydrating Runway, GSTR-3B Rule 88A, ITC-Hold Blocker, Form 3CD Clause 44, Executive Briefings, MOQ/EOQ, Gratuity, Pipeline Forecast & Support SLA Desk.
2. **Track T4 — `firestore.rules` Compaction:**
   - Consolidated repetitive root and tenant subcollection rules into 100%-semantically-identical allowlisted parameterized blocks (`matches`: `148 → 129 / 150`, `allows`: `517 → 471 / 520`), mirrored to `firestore-hrmsflow-rules.txt` & `firestore-crmsflow.rules`, and tightened the permanent `verify-flowverse.mjs` match-count gate to `<= 135`.
3. **Track T5 — Standalone `AccountsFlow-ERP` Domain (`accountsflow-erp.pages.dev`):**
   - Added `accounts/standalone-auth.js`, `scripts/assemble-accountsflow.mjs`, `--app accounts` in `scripts/assemble-standalone.mjs`, `.github/workflows/deploy-accountsflow.yml` (pushing cleanly to `accountsflow-live`), and wired `accounts` into `assemble-flowverse.yml` Step 7 & `verify-flowverse.mjs` (all 8 standalone publishers verified).
4. **Track T6 — Legacy Cleanup & Commercial Pilot Go-Live:**
   - Retired **14 dead unmounted legacy prototype UI files (`638,790 B` reclaimed)** while preserving all 14 active engine & public QR-menu assets; migrated static tests cleanly; upgraded `flowverse-domain.config.json` (`FLOWVERSE_DOMAIN_CONFIG_V59`); and shipped `LEGACY_ARCHIVE_MANIFEST_V59.md` + `COMMERCIAL_PILOT_GO_LIVE_SIGNOFF_V59.md` (full CA Statutory Sign-Off).

## Patch `v59.1.0` — 6 Deep-Audit Fixes (Zero Repeat Defects)
1. **CI Blocker Fix (`Track T6 Regression: retired dead legacy prototype ... must not reappear!`):** `unzip -o` overlays new files without deleting files retired from the ZIP. Added automatic pruning of all 14 retired legacy prototype files inside `backup_extract`, an idempotent pre-verify cleanup step in `.github/workflows/assemble-flowverse.yml` (commits deletions back to `main`), AND auto-pruning inside `scripts/verify-flowverse.mjs` so Run 1 never fails even without `WORKFLOW_SYNC_PAT`.
2. **Firebase SDK Version Mismatch Fix (`accounts/accounts.js`):** Aligned `pullLiveFirestoreIntoAccountsFlow()` from `firebasejs/11.6.1/` to `firebasejs/11.1.0/` so `getApps()[0]` shares the authenticated SSO session from `flowverse-guard.js` (prevents `permission-denied` on live pull) and added a permanent Firebase SDK single-version gate in `scripts/verify-flowverse.mjs`.
3. **Step 7 Standalone Dispatch Fix (`.github/workflows/assemble-flowverse.yml`):** Added `"accounts"` to `TARGETS` and incremental diff checks so `deploy-accountsflow.yml` actually dispatches after `live-site` verification.
4. **8-Workflow Verification Loop (`scripts/verify-flowverse.mjs`):** Added `deploy-accountsflow.yml` (`dist_accountsflow`, `accountsflow-live`) to the standalone workflow audit loop.
5. **Pure Boolean `firestore.rules` Compaction:** Replaced CEL ternary in `sf_orgs/{orgId}` with pure boolean `&&`/`||` across `firestore.rules`, `firestore-hrmsflow-rules.txt`, and `firestore-crmsflow.rules`.
6. **Standalone AccountsFlow PWA Icon Fallback & Auth Helper (`scripts/assemble-standalone.mjs`):** Added `icon-192.png` / `icon-512.png` fallback when `app-icon-accounts-*.png` is absent (zero 404 PWA icons) and injected `/accounts/standalone-auth.js`.
