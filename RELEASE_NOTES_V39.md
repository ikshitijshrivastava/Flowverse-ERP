# FlowVerse-ERP Master v39.0.0 — "Automated GST Billing Follow-Ups, Smart Trial Expiry Nudges & Multi-Branch Dashboard Rollup"

## What's New in `v39.0.0` (Phase 39)
1. **Automated GST Billing Follow-Up Radar (`vendor/vendor-billing.js` + `console/firebase-config.js`):**
   - Classifies every unpaid or partially paid GST subscription invoice into automatic aging buckets (`Due Soon`, `T+1–7d Gentle Reminder`, `T+8–15d Second Follow-Up`, `T+15d+ Urgent Escalation`) with live Total Receivables, Overdue, and Urgent KPIs.
   - Adds 1-tap **`💬 Send WA Follow-Up`** buttons in the Radar and on every unpaid/partial invoice row (pre-filled with Invoice No, SAC `998314`, CGST+SGST / IGST tax breakup, Balance Due, and GSTR-2B ITC note), plus matching due/overdue badges inside Customer Console's invoice list.
2. **Smart Trial Expiry Nudges (`console/index.html`, `console/app.js`, `vendor/vendor.js`):**
   - Graduated non-intrusive nudges at `7 days`, `3 days`, `1 day`, and `Expired` (plus `<= 14d` paid renewal reminders) — stays completely hidden for healthy workspaces.
   - Displays a visual trial progress bar, auto-matched ATO plan + price, and 1-tap **`Activate / Lock In Plan →`** button on Customer Console Home, plus 1-tap **`💬 Smart Trial Nudge`** WhatsApp buttons in Vendor Console's Pilot Analytics Renewal Queue.
3. **Multi-Branch & 7-App Live Dashboard Rollup (`#panel-multi-branch-rollup`):**
   - Consolidated Owner view on Customer Console Home showing Branches Used vs Quota, Active Suite Apps (`/7`), Shared Masters (`Parties · Items`), Live Active Devices, Spark/Quota Health status pill, and per-branch GSTIN + active app SVG cards (scales seamlessly from 1-shop Micro `<₹10L` to 25-branch `₹10Cr+` enterprises).
4. **Zero Rules Bloat & Expanded QA:** `firestore.rules` unchanged (`24/24` Emulator tests intact); added 2 Customer unit tests + Vendor unit test `#11` + Playwright **`E2E-24`** (`24` Emulator + `24` Playwright browser tests).
