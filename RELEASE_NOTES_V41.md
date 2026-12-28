# FlowVerse-ERP Master v41.0.0 — "1-Tap CA Filing Share Link, Scheduled Backup Reminders & Smart Cross-App Low-Stock Alerts"

## What's New in `v41.0.0` (Phase 41)
1. **1-Tap CA Filing Share Link (`#btn-ca-share-gst-link` + `#ca-gst-share-box`):**
   - Generates (or reuses) a strictly Read-Only `ca_auditor` invite in `flowverse_staff_invites` and creates a 1-tap monthly handoff URL (`https://flowverse-erp.pages.dev/?invite=<CODE>&ca_gst=<YYYY-MM>`).
   - Includes **Copy CA Link** and **Share to CA on WhatsApp** (with GSTIN, ATO e-Invoice flags, month, and Read-Only security assurance). When the CA opens the link, Customer Console automatically pre-fills that filing month and highlights the 1-tap GST ZIP download.
2. **Scheduled 7-Day Local Safety Backup Reminders (`#scheduled-backup-nudge-card`):**
   - Pure deterministic reminder engine (`evaluateScheduledBackupReminder`) distinguishes `NEVER_BACKED_UP`, `FRESH` (`<7d`), `DUE_7_DAYS` (`7–13d`), `OVERDUE_14_PLUS` (`>=14d`), and `SNOOZED` (`24h` snooze).
   - Surfaces a 1-tap **`⬇ Backup Now (2s)`** button directly on Customer Console Home (triggers verified SHA-256 JSON backup without navigating away) and **`⏰ Remind Tomorrow`** snooze — auto-hiding completely once fresh.
3. **Smart Cross-App Low-Stock & Reorder Alerts (`#panel-low-stock-alerts` + `console/flowverse-module-bridge.js`):**
   - Scans StockFlow-ERP (`sf_orgs/{wsUid}/items` + `stockBalances`) and Shared Hub Masters for SKUs at or below `minStock`, classifying `OUT_OF_STOCK`, `CRITICAL_LOW`, and `REORDER_DUE` with automatic `suggestedReorderQty`.
   - Maps impacted downstream apps (`DistributionFlow-ERP`, `RetailFlow POS`, `BuildFlow-ERP`, and optionally `RestaurantFlow`), provides a 1-tap **`💬 WA Supplier Reorder`** list, broadcasts `LOW_STOCK_ALERT` over the live real-time sync bus, and surfaces active low-stock alerts right inside **`🔗 Hub Sync`** across all connected apps.
4. **Zero Rules & `_headers` Bloat + Expanded QA:** `firestore.rules` unchanged (`160,304` B, `24/24` Emulator tests), `_headers` unchanged (`80` blocks / `90` rules `< 100` Cloudflare cap), Customer Console QA expanded to **`24/24`**, Playwright expanded to **`26/26`** (`E2E-26`).
