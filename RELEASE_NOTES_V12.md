# FlowVerse ERP Master v12.0.0 — RestaurantFlow SSO Clobber Fix & Clear Customer Guidance

## Root-Cause Fix (Why RestaurantFlow Logged Out Super Admin & Customers)
- `RestaurantFlow` calls Firebase `signInAnonymously(auth)` on boot for dine-in guest mode. Once unified onto `flowverse-erp`, calling `signInAnonymously()` on the shared `[DEFAULT]` Firebase Auth instance **overwrote the logged-in Email/Password session** in IndexedDB, immediately causing `flowverse-guard.js` to block `/restaurant/` and `/` to fall back to the Sign-In screen.
- **Permanent Fix**:
  1. `console/flowverse-storage-scope.js` now exposes `window.__fvSafeSignInAnonymously(authObj, origFn)` which waits for `authStateReady()` and **refuses to downgrade** any active FlowVerse Email/Password session to anonymous.
  2. `scripts/unify-child-repos.mjs` automatically wraps `signInAnonymously(...)` calls inside mounted child builds with `window.__fvSafeSignInAnonymously(...)` without touching standalone child repositories.
  3. `verify-live-flowverse.mjs` confirms the anonymous-auth shield is live on `/restaurant/` after every deploy.

## Clear Step-by-Step Customer Guidelines Added Across All Screens
- **Blocked / Access Gate Cards (`console/flowverse-guard.js`)**: Replaced generic one-line blocks with clear status badges (`SIGN-IN REQUIRED`, `ACTIVATION PENDING`, `ADD-ON MODULE`, `PLAN EXPIRED`, `ACCOUNT SUSPENDED`, `SCHEDULED UPGRADE`), numbered 1-2-3 **What to do next / आगे क्या करें** instructions, and smart buttons (`Sign In & Open RestaurantFlow →` with `/?next=/restaurant/`, `View Plans & Request Access →` with `/?tab=plans`, `New Business? Register`).
- **Customer Portal Sign-In & Workspace (`console/index.html` + `console/app.js`)**:
  - Added a 3-step **How to Use FlowVerse ERP** guide card on the Sign-In / Registration page (with EN / Hinglish toggle).
  - Added a dynamic **Next Steps / Quick Usage Guide** card inside My Apps that adapts to `PENDING`, `ACTIVE`/`TRIAL`, and `EXPIRED`/`SUSPENDED` accounts.
  - Added automatic `?next=/<module>/` return routing after sign-in and `?tab=plans|profile|support` deep links.
