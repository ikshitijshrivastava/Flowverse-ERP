# FlowVerse-ERP Master v30.0.0 — End-to-End Integration Audit, Official Brand Unification & Free Emulator + Playwright QA

## Confirmed Audit Defects Fixed
1. **Single-Module Subscriber Lockout (`firestore.rules`)**: Added `hasInventoryModule()` so customers subscribed to ONLY RetailFlow, DistributionFlow, or BuildFlow (and Retail-only cashiers) can access their own tenant's shared `sf_orgs/{orgId}` inventory engine while maintaining strict cross-tenant isolation.
2. **32 Unguarded Async Button/Form Handlers (`dms.js`, `pos.js`, `build.js`, `stock.js`)**: Added explicit error catching & clear user-facing toasts across `withDfButton`, `withRtButton`, `withBfButton`, `withSfButton`, and inline toggle/delete buttons.
3. **StockFlow ↔ DistributionFlow/RetailFlow Sync (`stock/stock.js`)**: Migrated `sf-btn-sync-dist-retail` from legacy `tenants/{orgId}` to native `df_orgs/{orgId}/secondary_orders` and `rt_orgs/{orgId}/bills`.
4. **Common Hub Shared Masters Sync Across All 5 Apps**: Added 1-tap **📚 Hub Sync** buttons to DistributionFlow, RetailFlow, and BuildFlow.
5. **5-App Pre-Provisioning (`console/provisioning-engine.js`)**: Provisioned `df_orgs`, `rt_orgs`, and shared `sf_orgs` alongside `bf_orgs` and `rf_restaurants`.

## Official Uploaded Brand Identity Applied Across All 7 Apps
- Embedded resolution-independent vector assets matching the uploaded logo (`/brand-logo.svg`, `/brand-mark.svg`, `/icon.svg`) in Royal Blue `#2563EB`, Vivid Purple `#7C3AED`, Vibrant Orange `#F97316`, and Deep Slate Navy `#1E293B` with the exact tagline across all 7 apps, Legal, 404, PWA, and FlowVerse Guard.

## Free Automated QA Pipelines (`.github/workflows/flowverse-qa-suite.yml`)
- **Job 1 (`tests/emulator-rules.test.mjs`)**: Real Firebase Firestore Emulator security & cross-tenant rules verification (12 allow/deny scenarios).
- **Job 2 (`tests/e2e-playwright.spec.mjs`)**: Real Playwright Headless Chromium multi-viewport E2E tests across Desktop (`1440×900`), Lenovo Tab P12 (`1280×800` & `800×1280`), and Android Mobile (`390×844`).

## v30.1.0 QA Runner & Peer-Dependency Hotfix
- **Fixed Job 1 (`npm ERESOLVE`)**: Aligned `@firebase/rules-unit-testing@3.0.4` with its exact peer dependency `firebase@10.14.1` inside `.github/workflows/flowverse-qa-suite.yml`.
- **Fixed Job 2 (`Playwright does not support chromium on ubuntu26.04-x64`)**: Pinned both QA jobs to `runs-on: ubuntu-24.04` LTS and upgraded to `playwright@latest` with `npx playwright install --with-deps chromium`.
- **Permanent Regression Gates (`scripts/verify-flowverse.mjs`)**: Blocks `ubuntu-latest` in `flowverse-qa-suite.yml` and blocks `firebase@11` + `@firebase/rules-unit-testing@3.0.4` peer mismatches permanently.

## v30.2.0 Firestore Emulator Catch-All Isolation & Playwright Selector Fixes
1. **Fixed Catch-All `{subPath=**}` Overriding Immutable & Protected Subcollections (`firestore.rules`)**: Excluded `audit_logs`, `stock_ledger`, `party_ledger`, `transactions`, `site_ledger`, `payment_ledger`, `material_issues`, `dms_ledger`, `collection_ledger`, `primary_orders`, `secondary_orders`, `claims`, `day_closes`, `bills`, `purchases`, `returns`, `public_info`, `qr_tokens`, `public_menu`, `kots`, `refunds`, `qr_orders`, `counters`, and `running_orders` from `/{subPath=**}` write rules so immutable ledgers and `public_info` QR token protection can never be bypassed by a broader wildcard matcher.
2. **Fixed `qrOrderingEnabled` Null-Safety in `qr_orders` Rule (`firestore.rules`)**: Added `'qrOrderingEnabled' in ...data` guard before checking `== true`.
3. **Refined Emulator & Playwright E2E Assertions (`tests/emulator-rules.test.mjs`, `tests/e2e-playwright.spec.mjs`)**: Verified `salesRepA` scheme restriction, `caA` read-only enforcement, and explicit `scrollIntoViewIfNeeded()` + `#form-login` wait in Playwright.

## v30.3.0 Firestore Path-Matcher & 1000-Expression Limit Fix
- Replaced `subPath.matches(...)` (which failed because `subPath` in Firestore `/{subPath=**}` is a Path object, not a string, and added expression depth) with explicit mutable collection matchers (`mutCol in [...]`) and `.data.get(field, default)` in `firestore.rules`.
- Hardened Playwright tab visibility & click handling in `tests/e2e-playwright.spec.mjs`.

## v30.4.0 Playwright Sign-In Tab Selector Fix
- Fixed non-existent `#tab-login` selector in `tests/e2e-playwright.spec.mjs` to use `#tab-signin` (matching `console/index.html`).

## v30.5.0 Playwright Selector Alignment
- Fixed `#tab-signin` and `#btn-modal-forgot-pw` locators in `tests/e2e-playwright.spec.mjs` to match `console/index.html` IDs.

## v30.6.0 Manager-Only Trade Schemes & Promotions Rule Fix
- Removed `'schemes'` from `df_orgs/{orgId}/{mutCol}/{docId}` so `sales_rep` can no longer bypass `match /schemes/{schemeId}` (`isDfManager`).
- Removed `'promotions'` from `rt_orgs/{orgId}/{mutCol}/{docId}` so `cashier` can no longer bypass `match /promotions/{promoId}` (`isRtManager`).
- Includes all `v30.5` Playwright selector fixes (`#tab-signin`, `#btn-modal-forgot-pw`).

## v30.7.0 Visible Sign-In Forgot-Password Selector Fix
- Fixed `E2E-01` in `tests/e2e-playwright.spec.mjs`: replaced hidden modal button `#btn-modal-forgot-pw` with `#btn-reset-pw` (inside visible `#form-signin`), and added explicit `waitFor` on `#form-signin` and `#btn-reset-pw`.
- Preserves all `v30.6` Firestore rules fixes (`schemes` and `promotions` strictly Manager/Owner-only so `EMU-05` passes).

## v30.8.0 Clean Export
- Fresh version-bumped archive confirming `tests/e2e-playwright.spec.mjs` uses `#tab-signin`, `#form-signin`, and `#btn-reset-pw` (no `#btn-modal-forgot-pw` or `#tab-login`) and preserving all `v30.6` Firestore Emulator security fixes (12/12 PASS).
