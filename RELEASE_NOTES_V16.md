# FlowVerse ERP Master v16.0.0 — Phase 6 Complete: Commercial Automation, Trials, GST Invoicing & Show-Me-How Guides

## Complete 6-Phase Commercial SaaS Platform Delivered
1. **Hands-Free Cross-Repo Auto-Assembly (`.github/workflows/assemble-flowverse.yml`)**:
   - Added nightly automated sync (`cron: '30 21 * * *'` = 03:00 AM IST daily, 100% free on public repos) AND instant `repository_dispatch` (`types: [child-repo-updated]`) so updates pushed to `DistributionFlow-ERP-`, `BuildFlow-ERP`, `StockFlow`, or `RestaurantFlow-` automatically assemble, verify, and publish `flowverse-erp.pages.dev` without manual intervention.
2. **Zero-Abuse Self-Service 14-Day Guided Trial (`/` + `firestore.rules`)**:
   - Newly registered `PENDING` Business Owners can activate a 1-time 14-day guided trial for any 1 of the 5 modules in one tap (no credit card required).
   - Server-clock enforced in `firestore.rules` (`trialExpiresAt <= request.time + duration.value(15, 'd')`, `enabledApps.size() == 1`, `trialClaimed != true`) and verified in both `flowverse-guard.js` and `console/app.js` via `isSubscriptionExpired()`.
3. **Commercial GST Subscription Invoicing & 15/7/1-Day Renewal Radar (`/vendor/` → `🧾 Billing & Renewals` + `vendor/vendor-billing.js`)**:
   - **Renewal Radar**: Automatically buckets expiring subscriptions into **Expired**, **Urgent (≤1d)**, **Due Soon (2–7d)**, and **Upcoming (8–15d)** with 1-tap **💬 WhatsApp Renewal Reminders** (with your UPI ID) and **+30d / +1 Yr Quick Renew**.
   - **GST Tax Invoices (SAC 998314)**: Immutable `flowverse_invoices` register (`allow delete: if false`) with automatic CGST+SGST vs IGST calculation, Paid/Cancelled tracking, Print/PDF Tax Invoice, WhatsApp Invoice Copy, **GSTR-1 B2B Sales CSV Export**, and Customer Portal invoice access (`/` → `💼 Plans & Upgrades`) for ITC filing.
4. **In-App Bilingual "Show Me How" Micro-Guides (`console/show-me-how.js`)**:
   - 10 visual 20-second step cards in **English & Hinglish** covering Billing, WhatsApp Khata, Shared Masters, Team/CA Invites, 3-Min Setup, Enterprise Governance, MCA Audit Pack, Local Backups, App Switching, and GST Invoices — accessible from the top bar of `/` and the floating `⚡ FlowVerse` pill inside all 5 modules.
