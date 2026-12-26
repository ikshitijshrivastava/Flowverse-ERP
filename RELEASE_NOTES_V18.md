# FlowVerse ERP Master v18.0.0 — Commercial Launch Hardening & Custom Domain Rollout Pack

## Ready for Public Paid MSME Launch & Custom Branded Domain
1. **Zero Hardcoded `.pages.dev` Leaks (`console/firebase-config.js` + `flowverse-domain.config.json`)**:
   - All GST Tax Invoices, WhatsApp Quotes, Renewal Reminders, Show-Me-How Micro-Guides, Sitemap, and Vite build URLs dynamically use your active custom domain (via `/vendor/` → `🌐 Launch & Domain` and optional GitHub Variable `FLOWVERSE_CUSTOM_DOMAIN`) while working seamlessly on `flowverse-erp.pages.dev`.
2. **Dedicated `🌐 Launch & Domain` Center inside `/vendor/` (`vendor/vendor-launch.js`)**:
   - **12-Point Commercial Launch Readiness Scorecard (0–100%)** with 1-click live HTTP verification and Fix → jump links.
   - **Custom Domain Cutover Wizard**: Auto-generates exact Cloudflare Pages, DNS CNAME, Firebase Authorized Domain, and GitHub Variable steps for your custom domain + live SSL/propagation tester.
   - **Zero-PC Instant Rollback Runbook** (Cloudflare 10-second rollback, per-module Maintenance Lock, GitHub `backup/pre-...` restore) + downloadable **Commercial Launch Kit JSON**.
3. **Indian Legal, DPDP Act 2023 & Trust Portal (`console/legal.html`)**:
   - Full Terms of Service (Bengaluru jurisdiction), Privacy Policy (DPDP Act 2023 + Mumbai `asia-south1` residency), Billing/Refund/SLA Policy, and Security/MCA Rule 3(1) summary.
   - Added required Terms & Privacy consent checkbox on business registration (`termsAcceptedAt` & `termsVersion: "v18"` stored on signup) and legal footer across `/`.
4. **Installable Branded PWA & Search Engine Hardening (`icon.svg`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `_headers`)**:
   - Installable standalone FlowVerse ERP app icon on Android, iOS & Lenovo Tab P12 without root Service Worker conflicts.
   - `robots.txt` + `X-Robots-Tag: noindex, nofollow` strictly block `/vendor/*` and internal JSON audits from search engine indexing; added `Permissions-Policy` header and Open Graph WhatsApp share tags.
