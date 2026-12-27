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
