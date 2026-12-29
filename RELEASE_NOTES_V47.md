# FlowVerse-ERP Master v47.0.0 — "1-Tap E-Invoice IRN JSON Generator (NIC Schema), Multi-Warehouse Stock Transfer Slip & Smart Customer Feedback / NPS WhatsApp Loop"

## What's New in `v47.0.0` (Phase 47 — Neatly Grouped Inside Clutter-Free Utility Hub)
1. **1-Tap E-Invoice IRN JSON Generator — NIC Schema v1.1 (`#panel-einvoice-irn-hub`, inside *GST Filing, Accounting XML & Export*):**
   - Validates Seller/Buyer 15-char GSTINs, 6-digit PINs, max-16-char invoice numbers, and NIC's **30-day IRP reporting rule** for `₹10 Cr+` AATO.
   - Supports `B2B`, `SEZWP`, `SEZWOP`, `EXPWP`, and `EXPWOP` with automatic intra-state (CGST+SGST) vs inter-state (IGST) calculation and exports standards-compliant **NIC IRP JSON (`Version: "1.1"`)** ready for direct free upload to `einvoice1.gst.gov.in`.
2. **Multi-Warehouse Stock Transfer Slip (`#panel-warehouse-transfer-slip`, inside *Inventory FEFO Expiry, Reorder & Staff*):**
   - Logs origin-to-destination godown transfers with SKU/Batch, Qty, Value, Vehicle & Driver, distinguishes Intra-State CGST Rule 55 vs Inter-State Sec 25(4) compliance, checks the `₹50,000` E-Way threshold, prints a clean **Transfer Slip PDF**, sends a 1-tap **WhatsApp Godown Dispatch**, tracks `IN_TRANSIT → RECEIVED`, and broadcasts `STOCK_TRANSFER_DISPATCHED` live across apps.
3. **Smart Customer Feedback / NPS WhatsApp Loop (`#panel-customer-nps-loop`, inside *Loyalty, Broadcasts, App Install & Setup*):**
   - Sends 1-tap English or Devanagari Hinglish WhatsApp 0–10 rating asks, calculates live **Net Promoter Score (`%Promoters − %Detractors`)**, and auto-generates tailored follow-ups (**Promoters 9–10 → Google Review Ask**, **Detractors 0–6 → Priority Owner Recovery WhatsApp**).
4. **Zero Rules & `_headers` Bloat + Expanded QA:** `firestore.rules` unchanged (`160,304` B), `_headers` unchanged (`82` blocks / `92` rules `< 100` CF cap), Customer Console QA expanded to **`44/44`**, Playwright expanded to **`32/32`** (`E2E-32` verifying all 25 grouped tools with `0` open groups by default and `0px` overflow).
