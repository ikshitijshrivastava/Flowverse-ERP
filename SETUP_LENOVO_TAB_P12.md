# FlowVerse ERP — Lenovo Tab P12 Setup Guide (Zero-PC, 100% Free)

## What Is Inside This Package
- `console/` — FlowVerse Consolidated Customer Launcher + Vendor Admin Console (pre-wired to `flowverse-erp` Firebase).
- `console/flowverse-guard.js` — Unified login & module-entitlement guard + floating App Switcher pill injected into all 5 apps.
- `scripts/assemble.mjs` — Automated multi-repo assembler (`DistributionFlow-ERP-`, `BuildFlow-ERP`, `StockFlow`, `RestaurantFlow-`).
- `.github/workflows/assemble-flowverse.yml` — Zero-secret GitHub Action that unzips updates, builds all modules, and publishes to the `live-site` branch.
- `firestore.rules` — Unified security rules covering BOTH FlowVerse Console AND DistributionFlow-ERP + RetailFlow-ERP.
- `firestore-flowverse-only.rules` — Lightweight ruleset if you want to test the Console first.

## Live URL Map on https://flowverse-erp.pages.dev
- `/` — FlowVerse Customer Launcher & Vendor Admin Console
- `/distribution/` — DistributionFlow-ERP (Full Suite)
- `/retail/` — RetailFlow POS (Cashier Mode)
- `/build/` — BuildFlow-ERP
- `/stock/` — StockFlow-ERP
- `/restaurant/` — RestaurantFlow
