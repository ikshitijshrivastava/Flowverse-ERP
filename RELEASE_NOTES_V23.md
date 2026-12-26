# FlowVerse-ERP Master v23.0.0 — Commercial-Launch Customer Console Hardening

## All 11 Commercial-Launch Requirements Delivered
1. **Reliable Registration, Hydration & Provisioning (`console/provisioning-engine.js`)**: Pending registration draft recovery (`fv_pending_reg_v23`), atomic `flowverse_customers` + `flowverse_workspaces` creation, and network-safe hydration (transient Firestore read errors can never overwrite an active customer doc).
2. **Zero Duplicates Across Users, Orgs, Invites, Requests & Masters**: Deterministic UID-keyed org/membership writes (`{ merge: true }`), duplicate OPEN upgrade-request guard, duplicate staff invite/email guard, and duplicate Branch/Party/Item validation in `shared-masters.js`.
3. **Server-Authoritative Roles & Permissions (`firestore.rules`)**: Added `expectedModuleRole()` and `isAuthoritativeUserLinkWrite()` across `users`, `userOrg`, `bf_users`, `bf_userOrg`, `sf_users`, `sf_userOrg`; blocked linked staff from creating duplicate `flowverse_customers` docs.
4. **Strict Subscription & Module Activation Validation**: Database-level `isSubscriptionActive(c)` (enforcing server-clock `trialExpiresAt` AND `lockedModules`) mirrored by client-side `evaluateModuleAccess()` on every Launch click.
5. **Recoverable Provisioning (`#prov-recovery-card`)**: Tracks per-step provisioning health and exposes 1-tap **Repair Provisioning (No Duplicates)** without creating duplicate records.
6. **Enhanced Simple / Growth / Enterprise Modes**: Dynamic body mode classes, simplified Micro-MSME labels in Simple Mode, new Growth Readiness Strip in Growth Mode, and full Corporate Governance Strip in Enterprise Mode.
7. **Zero-Training Onboarding (`#onboarding-checklist-card`)**: Interactive 4-step launch progress tracker (EN + Hinglish) with direct action links.
8. **Accurate Feedback on Every Action**: Unified `withButtonFeedback()` lock + floating viewport Toast Stack (`#fv-toast-stack`) so feedback is always visible on scrolled mobile/tablet screens.
9. **SHA-256 Backup, Preview-First Idempotent Restore & 6-Point Self-Diagnostics (`console/backup-restore.js`)**: Lazy-loaded WebCrypto SHA-256 backup, dry-run preview restore with quota checks & zero duplicates, and live 6-point self-diagnostics runner.
10. **Lenovo Tab P12 & Mobile Polish (`console/styles.css`)**: 44px touch targets (`pointer: coarse`), dedicated portrait (`720–1080px`) and landscape (`1081–1360px`) tablet grid breakpoints, scroll-snap tabs, and clean wrapping.
11. **Automated QA Test Suite (`scripts/test-customer-console.mjs`)**: Executed automatically on every CI run inside `verify-flowverse.mjs`.

## v23.1.0 Hotfixes & Pre-Deploy QA Hardening
- Updated `scripts/verify-flowverse.mjs` so v20/v22 SSO provisioning & `userOrgCol` gates check the refactored `console/provisioning-engine.js` alongside `console/app.js` and `console/flowverse-module-bridge.js`.
- Moved pure `evaluateModuleAccess()` into `console/firebase-config.js` (re-exported from `console/provisioning-engine.js`) and fixed the fragile regex truncation bug in `scripts/test-customer-console.mjs` so Node 24 imports and tests `evaluateModuleAccess()` directly.
- Added `workspaceUid` to `flowverse-module-bridge.js` `userOrgPayload`, triggered child-org sync on Mode Switch and 3-Minute Setup save, cleared `preProvPromise` + pending registration draft on sign-out, and added live HTTP 200 verification for `/provisioning-engine.js` and `/backup-restore.js`.
