# FlowVerse-ERP v59.0 — Commercial Pilot Go-Live & Chartered Accountant (CA) Statutory Sign-Off

**Suite Edition:** FlowVerse-ERP 8-App Unified SaaS Suite (`v59.0.0`)
**Infrastructure Tier:** 100% Zero-Cost Free Tier (GitHub Actions · Firebase Spark · Cloudflare Pages — Zero Credit Card)

---

## 1. Production Custom Domain Cutover Checklist (`flowverse-domain.config.json`)
1. Purchase or pick your production domain (e.g., `erp.yourcompany.in`) and manage DNS in Cloudflare (Free DNS plan).
2. In **Cloudflare Dashboard → Workers & Pages → `flowverse-erp` → Custom domains**, click **Set up a custom domain** and bind your domain (Cloudflare provisions free SSL automatically).
3. In **Firebase Console → `flowverse-erp` → Authentication → Settings → Authorized domains**, add your custom domain so Google/Email SSO works seamlessly.
4. Set `"customDomain": "https://erp.yourcompany.in"` and `"supportPhone"` inside `flowverse-domain.config.json` and commit — `scripts/assemble.mjs` will automatically update `sitemap.xml`, `robots.txt`, legal notices, and Vendor proposals.

## 2. Optional Standalone `AccountsFlow-ERP` Domain Setup (`accountsflow-erp.pages.dev` — Track T5)
1. After `v59.0` finishes publishing, verify branch **`accountsflow-live`** exists in `ikshitijshrivastava/Flowverse-ERP`.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select `ikshitijshrivastava/Flowverse-ERP`, set Production Branch = **`accountsflow-live`**, Build command = *(empty)*, Build output directory = `/`, and project name = **`accountsflow-erp`**.
3. Add `accountsflow-erp.pages.dev` to **Firebase Auth → Authorized domains**. All future pushes auto-publish sequentially via `deploy-accountsflow.yml`!

## 3. Vendor Console Commercial Readiness Checklist
- [ ] Log in to **`/vendor/`** as Super Admin (`kshitij.ref@gmail.com`).
- [ ] Open **Billing & Renewals** → fill Legal Entity Name, GSTIN, Bank A/c, IFSC & UPI VPA (used on all customer Tax Invoices & Self-Renewal QR codes).
- [ ] Open **Commercial Plans & Quotes** → confirm all 8-App Suite plans (`AccountsFlow Starter ₹899`, `AccountsFlow Pro ₹1,499`, `Growth Suite ₹3,499`, `All-8 Enterprise ₹5,999`) are synced live.
- [ ] Open **Reports** → confirm **Phase 74 SaaS Cohort NRR/GRR**, **Partner/CA Commissions**, and **Live Dunning Queue** render cleanly.

## 4. Chartered Accountant (CA) Statutory Compliance Sign-Off Matrix

| # | Indian Statutory Requirement | FlowVerse-ERP Module & Engine | Verification Status | CA Sign-Off |
|---|---|---|---|---|
| 1 | **GSTR-1 (B2B, B2CL, B2CS, CDNR, Table 12 HSN 4/6-Digit)** | `AccountsFlow-ERP` Tab 10 + `gst-filing-pack.js` | Automated Unit + E2E Verified | `[ ] Approved` |
| 2 | **GSTR-2B Purchase Recon & Sec 16(2)(aa) ITC-Hold Blocker** | `AccountsFlow-ERP` Tab 9 + Console Hub | Automated Unit + E2E Verified | `[ ] Approved` |
| 3 | **GSTR-3B CGST Rule 88A ITC Set-Off (No CGST↔SGST Cross-Use)** | `AccountsFlow-ERP` Tab 7 | Automated Unit Verified | `[ ] Approved` |
| 4 | **RCM Self-Invoice (CGST Sec 31(3)(f) — GTA / Legal / Import)** | `AccountsFlow-ERP` Tab 8 | Automated Unit Verified | `[ ] Approved` |
| 5 | **TDS Challan 281, Sec 194Q vs 206C(1H) Priority & Sec 194H** | `AccountsFlow-ERP` Tabs 3 & 10 + Vendor Growth | Automated Unit Verified | `[ ] Approved` |
| 6 | **MSME Udyam & Income Tax Sec 43B(h) (Micro/Small 15d/45d)** | `AccountsFlow-ERP` Tab 6 | Automated Unit Verified | `[ ] Approved` |
| 7 | **Form 3CD Clause 44 Tax Audit Expense Breakup** | `AccountsFlow-ERP` Tab 12 | Automated Unit Verified | `[ ] Approved` |
| 8 | **AS 3 Indirect Cash-Flow, AS 11 Forex Revaluation & Bank CMA** | `AccountsFlow-ERP` Tab 11 | Automated Unit Verified | `[ ] Approved` |
| 9 | **MCA Rule 3(1) Immutable Audit Trail & Year-End Close Binder** | `firestore.rules` + `AccountsFlow-ERP` Tabs 5 & 6 | 24/24 Emulator Verified | `[ ] Approved` |
| 10 | **DPDP Act 2025 Consent, Data Export & Privacy Notice** | `console/legal.html` + CRMSFlow + Hub | Automated E2E Verified | `[ ] Approved` |

**Reviewed & Signed Off By (Chartered Accountant / Reviewer):** __________________________ &nbsp; **Membership No.:** ____________ &nbsp; **Date:** ____/____/202__
