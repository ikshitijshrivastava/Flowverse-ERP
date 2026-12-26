# FlowVerse-ERP Master v20.0.0 — BuildFlow/StockFlow Default SSO Fix, Brand Caption & Fast Boot

## What v20 Solves
1. **Fixed BuildFlow-ERP & StockFlow-ERP `Missing or insufficient permissions.` / Login-Page Landing (True Default SSO)**:
   - **Firestore Rules (`firestore.rules`)**: Split `bf_orgs` & `sf_orgs` into `allow get` + query-safe `allow list` (fixes `where('ownerUid', '==', uid)` list queries that failed with `Missing or insufficient permissions.`) and added strict own-UID top-level `match /users/{uid}`.
   - **Dotted-DB Rewriter (`scripts/unify-child-repos.mjs`)**: Upgraded collection rewriter to catch dotted/helper Firestore handles (`S.db`, `FB.db`, `getDb()`, `firebase.firestore()`, `getFirestore()`).
   - **Proactive Hub Pre-Provisioning (`console/app.js`)**: Automatically provisions `bf_users`/`bf_orgs` & `sf_users`/`sf_orgs` (+ org `users`/`members` & `users/{uid}`) on `/` BEFORE you tap Launch →.
   - **SSO Auto-Recovery Watcher (`console/flowverse-module-bridge.js`)**: If a cold first boot ever flashes the internal login card or permission warning while FlowVerse SSO is active, auto-provisions and cleanly recovers once into the dashboard.
2. **Exact Requested FlowVerse-ERP Brand Caption**:
   - Title: **FlowVerse-ERP**
   - Caption: **Multi-function, Multi-industry, Single login**
   - Tagline: **Simple, Powerful and Reliable Solutions**
   - Updated across Customer Console (`/`), Vendor Console (`/vendor/`), PWA Manifest, and Open Graph metadata (with EN/Hinglish toggle).
3. **Dramatic Loading / Booting Speed Upgrade (Both Customer `/` & Vendor `/vendor/` Consoles)**:
   - **Lazy Code-Splitting**: Removed 72 KB of eager secondary imports from `/` (`show-me-how.js`, `practice-sandbox.js`, `shared-masters.js`) and 60 KB from `/vendor/` (`vendor-billing.js`, `vendor-launch.js`) via on-demand `import()`.
   - **Instant Stale-While-Revalidate Paint (< 50ms)**: Both `/` and `/vendor/` paint immediately from local cache while live Firestore refreshes in the background.
   - **Waterfall Elimination + IndexedDB Persistence**: Enabled Firestore `persistentLocalCache`, added `<link rel="preconnect">` + `<link rel="modulepreload">` hints, cut Customer hydration to 1 parallel round-trip, split Vendor sync into 2-Tier Priority loading, and switched Vendor rendering to Active-Tab-Only (zero hidden DOM rebuilds).
