# FlowVerse-ERP Master v31.0.0 — Official FV Brand Logo & Theme Across Every Screen

## Brand & Theme Unification Across All 7 Apps, Browser Tabs & Overlays
- **FV Monogram & Banner Assets**: Built dedicated `FV` monogram mark (`/brand-mark.svg`), dark-card & white-card app/browser-tab icons (`/brand-icon-dark.svg`, `/brand-icon-light.svg`, `/icon.svg`), and dark/light horizontal banners (`/brand-logo.svg`, `/brand-logo-dark.svg`, `/brand-logo-light.svg`) featuring Royal Blue (`#1D4ED8` / `#2563EB`), Vivid Purple (`#7C3AED` / `#8B5CF6`), Vibrant Orange (`#F97316`), and Deep Midnight Navy (`#0B1120`) with the exact tagline *"Multi-Function, Multi-Industry, Single Login, Simple, Powerful And Reliable Solution"*.
- **All Screens Crosschecked**: Customer Console (`/`), Vendor Command Console (`/vendor/`), DistributionFlow (`/distribution/`), RetailFlow POS (`/retail/`), BuildFlow-ERP (`/build/`), StockFlow-ERP (`/stock/`), RestaurantFlow (`/restaurant/` & `/restaurant/qr-menu.html`), `/legal.html`, `/404.html`, `manifest.webmanifest`, and `flowverse-guard.js`.

## v31.1.0 Live Edge QA & Playwright Brand Logo Reference Fix
- Updated `scripts/verify-live-flowverse.mjs` (line 86) from `brand-logo.svg` to `brand-logo-light.svg` to match `console/index.html` (fixes Step 6 `title=false`).
- Updated `tests/e2e-playwright.spec.mjs` (line 79) from `img[src="/brand-logo.svg"]` to `img[src="/brand-logo-light.svg"]` so `E2E-01` finds both rendered brand SVGs.

## v31.2.0 Clean Re-Package
- Fresh version-bumped archive confirming `tests/e2e-playwright.spec.mjs` and `scripts/verify-live-flowverse.mjs` both reference `brand-logo-light.svg` (matching `console/index.html`).
- Updated Playwright suite banner to `FlowVerse v31.2` so GitHub Actions logs immediately confirm the latest build is running.
