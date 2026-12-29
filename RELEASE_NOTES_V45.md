# FlowVerse-ERP Master v45.0.0 — "1-Tap UPI Payment Reconciliation (Bank CSV Auto-Match), Customer Loyalty Wallet & WhatsApp Broadcast Campaigns"

## What's New in `v45.0.0` (Phase 45)
1. **1-Tap UPI Payment Reconciliation — Bank CSV Auto-Match (`#panel-upi-bank-recon`):**
   - Zero-CDN offline Bank Statement CSV parser (HDFC, SBI, ICICI, Axis, Kotak, Paytm/PhonePe) that skips metadata preamble lines, ignores debits, and extracts 12-digit NPCI UPI UTRs automatically.
   - Matches bank credits against live DistributionFlow, RetailFlow & StockFlow UPI receipts in 2 passes (`EXACT_UTR_MATCH`, `AMOUNT_DATE_MATCH` within ±5d/₹1), flags `UTR_AMOUNT_MISMATCH` (short-pays), `UNMATCHED_BANK_CREDIT`, and `UNSETTLED_LEDGER_UPI`, with 1-tap **`💬 WA Verify`** and **CA Bank Recon CSV** export.
2. **Customer Loyalty Wallet (`#panel-loyalty-wallet`):**
   - Tracks repeat customer points across **Bronze / Silver (500+) / Gold (2,000+) / Platinum VIP (5,000+)** tiers with automatic earn multipliers, enforces safe bill redemption caps (`<= 20%` of bill value), and shares 1-tap **English / हिंदी WhatsApp Wallet Passes**.
3. **DPDP-Safe WhatsApp Broadcast Campaigns (`#panel-wa-broadcast`):**
   - 5 ready-to-use Hindi & English MSME templates (`{{name}}`, `{{company}}`, `{{offer}}`, `{{points}}`), audience segmentation (`All Opted-In`, `VIP Loyalty 500+`, `Overdue Customers`), strict India **DPDP Rules 2025** opt-out & phone deduplication filter, and 1-tap personalized WhatsApp send queue with sent-state tracking (100% free — zero paid API).
4. **Zero Rules & `_headers` Bloat + Expanded QA:** `firestore.rules` unchanged (`160,304` B), `_headers` unchanged (`82` blocks / `92` rules `< 100` CF cap), Customer Console QA expanded to **`38/38`**, Playwright expanded to **`30/30`** (`E2E-30`).
