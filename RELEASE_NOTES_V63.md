# FlowVerse-ERP Master v63.0.0 — Approved Brand Identity, Individual v61 App Favicons & Universal `[FV › App Logo › 3-Color Name]` Sequence

Implemented directly from your approved `v63.0` Brand Identity sheet across the entire suite, all 8 individual apps, all login pages, and every browser tab:

1. **Crisp Individual v61 App Favicons on Every Browser Tab (Permanent Cache-Buster):**
   - Each of the 8 individual apps ships its own edge-to-edge cropped **v61 individual app icon** across **all 4 formats Chrome/Android checks**: `favicon-<app>-v63.svg`, `favicon-<app>-48.png`, `favicon-<app>-32.png`, and `favicon-<app>.ico` (and copied directly to `/favicon.ico` on every standalone domain!).
   - Updated both static HTML injection (`scripts/assemble.mjs` & `scripts/assemble-standalone.mjs`) and dynamic runtime favicon enforcement (`console/flowverse-guard.js`).
2. **Enlarged FV Favicon on FlowVerse-ERP Browser Tab:**
   - Scaled the official **FV** mark from 41% height to **82% height** in `brand-icon-light.svg`, `brand-icon-dark.svg`, `favicon-fv-v63.svg`, `favicon-fv-{32,48}.png`, and `console/favicon.ico` so it reads boldly at 16×16.
3. **Exact Sequence & 3-Color Wordmarks Everywhere (With `›` Separator Arrow):**
   - Sequence: **`[FV Logo]` › `[v61 App Logo]` `<Blue Prefix><Purple Flow><Orange -ERP Pill>`**.
   - **Orange `-ERP` pill follows the Pages domain name strictly:**
     - **With Orange `-ERP` pill:** `DistributionFlow-ERP`, `RetailFlow-ERP` *(switched from POS to ERP)*, `BuildFlow-ERP`, `StockFlow-ERP`, `RestaurantFlow-ERP`, `AccountsFlow-ERP`.
     - **NO Orange `-ERP` pill:** `HRMSFlow`, `CRMSFlow` (Blue prefix + Purple `Flow` cleanly matching `hrmsflow.pages.dev` & `crmsflow.pages.dev`).
4. **Upgraded Login Pages Across All 8 Apps:**
   - Standalone & subpath FlowVerse Guard login cards + DistributionFlow/RetailFlow `LoginScreen.tsx` + BuildFlow/StockFlow/RestaurantFlow login cards all display the **`[FV] › [v61 App Logo]`** hero pair, **`Sign In to [FV] › [v61 App Logo] <3-Color Name>`** heading, and matching submit button.
