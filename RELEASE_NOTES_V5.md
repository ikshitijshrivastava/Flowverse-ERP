# FlowVerse ERP Master v5.0.0 — Business Utility, Security & Separate Vendor Command Console

## 1. Strictly Isolated Separate Vendor Console (`https://flowverse-erp.pages.dev/vendor/`)
- Zero vendor UI or admin code in the customer-facing root portal (`/`).
- Dedicated `/vendor/` executive command center with 6 modules:
  1. **Overview & KPIs**: Active MRR, customer breakdown, expiring-soon alerts, module adoption, and immediate attention queue.
  2. **Customer Allocation & Access Control**: Allocate any 1 or combination of the 5 modules, one-tap commercial plan preset apply, quotas (Users, Branches, Storage MB, GSTINs), release channel (`STABLE`/`PILOT`), instant trial/1-year/suspend buttons.
  3. **Commercial Propositions & Plan Designer + Quote Builder**: Design reusable MSME plans & bundles, one-click seed of 7 starter plans, auto-GST INR proposal generator with WhatsApp copy & Print/PDF export.
  4. **Updates, Upgrades & Release Control Hub**: Live global & per-module `LIVE` / `PILOT_ONLY` / `MAINTENANCE` gates, customer announcement banners, What's New release notes, one-tap Soft Refresh upgrade broadcaster, and incoming customer upgrade/ticket queues.
  5. **Vendor Team RBAC & Zero-Cost Backup**: Manage `super_admin`, `vendor_commercial`, `vendor_ops`, and `vendor_support` roles + one-click JSON & CSV exports.
  6. **Tamper-Proof Audit Trail**: Append-only `flowverse_audit_logs` enforced in `firestore.rules`.

## 2. Business-Ready Customer Workspace (`https://flowverse-erp.pages.dev/`)
- **My Apps Hub**: Clean split of active modules vs. available add-ons, renewal countdown warnings, quota pills, last-opened timestamps, and English/Hinglish toggle.
- **Self-Service Business Profile & Safety**: Edit GSTIN/PAN/contact details safely (Firestore rules strictly block privilege escalation), copy WhatsApp support diagnostics, clear cache, and send password resets.
- **Plans, Upgrades & Support**: Browse public commercial propositions, submit upgrade requests & support tickets, view vendor replies, and inspect live platform health.
- **Reliability & Security**: Offline workspace snapshot cache, real-time online/offline indicator, cross-tab logout broadcast, and v5 `flowverse-guard.js` enforcing maintenance gates, pilot rollouts, and soft refresh upgrade banners across all 5 modules.
