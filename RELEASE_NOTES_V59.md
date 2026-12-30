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
