# FlowVerse-ERP v32.6.0 — Commercial Launch Sign-Off Checklist

## Automated Verification Suites (Free GitHub Actions)
1. **Assemble & Publish FlowVerse-ERP (`assemble-flowverse.yml`)**:
   - Static syntax, anti-regression checks, rules AST budget (`< 168 KB`), and 7 Node unit test suites
   - Live Firestore rules deployment + 4 live Firestore transaction integration suites (`StockFlow`, `BuildFlow+StockFlow`, `DistributionFlow+StockFlow`, `RetailFlow+StockFlow`)
   - Cloudflare Pages edge deployment + Step 6 Live Edge QA across all 7 portals
2. **FlowVerse Automated QA Suite (`flowverse-qa-suite.yml`)**:
   - **14/14 Real Firebase Firestore Emulator Security Tests (`EMU-01`–`EMU-14`)**: Cross-tenant isolation, single-module shared inventory, role escalation blocks, manager-only schemes/promotions, CA read-only enforcement, QR token secrecy & price verification, immutable ledgers, RestaurantFlow→StockFlow isolation, and App Sync Settings owner-map / non-map / oversized-map / CA / sales-rep enforcement.
   - **13/13 Real Playwright Chromium Browser E2E Tests (`E2E-01`–`E2E-13`)**: Brand logo rendering, auth tabs & forgot-password feedback, 0px horizontal overflow across Desktop (`1440×900`), Lenovo Tab P12 (`1280×800` & `800×1280`), and Android Mobile (`390×844`), all 5 ERP module guards, QR invalid-link & 404 fallback, Simple/Full Mode + EN/Hinglish toggles, Offline Queue dedup & pill, App Sync Matrix toggle states, Customer Login short version + one-word `FlowVerse-ERP`, and Vendor detailed version card + user identity chip.

## Final 3-Minute Manual Spot-Check on Lenovo Tab P12
1. Hard-refresh `https://flowverse-erp.pages.dev/` and confirm the centered `FV` square, one-word `FlowVerse-ERP`, `v32.6` badge, full name + email pill, and **🔄 App Sync Settings** card (toggle **Auto-Sync Shared Masters** or **RestaurantFlow → StockFlow** and tap **💾 Save Sync Settings**).
2. Open RetailFlow POS (`/retail/`), test **✨ Simple Mode** + **🌐 Hinglish**, scan 1 barcode with the tablet camera, and print 1 test 58mm receipt.
3. Turn on Airplane Mode briefly, settle 1 sample bill (confirm orange `📶 Offline Saved: 1` pill), turn Airplane Mode off, and confirm it auto-syncs cleanly.
