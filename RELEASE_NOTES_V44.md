# FlowVerse-ERP Master v44.0.0 — "Multi-Currency Export Invoicing, 1-Tap Staff Shift & Attendance WhatsApp Slip & Automated GSTR-2B Purchase Reconciliation"

## What's New in `v44.0.0` (Phase 44)
1. **Multi-Currency Export Invoicing (`#panel-export-invoicing`):**
   - Supports **8 international currencies** (`USD`, `EUR`, `GBP`, `AED`, `SGD`, `AUD`, `CAD`, `JPY`) with editable INR exchange rates and all 3 Indian Export GST modes (**Export Under LUT 0%**, **Export With IGST Payment**, **SEZ Under LUT 0%**).
   - Generates printable dual-currency (FX + INR) Commercial Export Tax Invoice PDFs (with LUT ARN, IEC, Port Code, Incoterms & statutory declaration) and 1-tap **WhatsApp Overseas Buyer** summaries.
2. **1-Tap Staff Shift & Attendance WhatsApp Slip (`#panel-staff-attendance-slip` + `hrms/hrms.js`):**
   - Aggregates monthly `hr_orgs/{wsUid}/attendance` and `employees` logs into payable days, present/half-day/leave/absent counts, overtime minutes, late minutes, and worked hours.
   - Generates 1-tap WhatsApp slips in **English** or **Devanagari Hinglish** (`हाज़िरी & शिफ़्ट स्लिप`) both from Customer Console Home and directly on every row inside **HRMSFlow → Attendance & Shifts**.
3. **Automated GSTR-2B Purchase Reconciliation (`#panel-gstr2b-recon`):**
   - Zero-CDN offline parser reads official **GSTN GSTR-2B JSON** (`data.docdata.b2b`) or **GSTR-2B CSV** exports and reconciles against StockFlow & DistributionFlow purchase books with smart invoice-number normalization (`INV-0045` ↔ `INV45`).
   - Classifies all 5 CA/IMS buckets (`EXACT_MATCH`, `VALUE_MISMATCH`, `MISSING_IN_2B`, `MISSING_IN_BOOKS`, `DUPLICATE_IN_BOOKS`), computes **Eligible ITC** vs **ITC At Risk**, offers 1-tap **`💬 WA Supplier`** GSTR-1 follow-ups, interactive **`🧪 Try Sample 2B Match`**, and 1-tap **CA Reconciliation CSV** export.
4. **Zero Rules & `_headers` Bloat + Expanded QA:** `firestore.rules` unchanged (`160,304` B), `_headers` unchanged (`82` blocks / `92` rules `< 100` Cloudflare cap), Customer Console QA expanded to **`35/35`**, Playwright expanded to **`29/29`** (`E2E-29`).
