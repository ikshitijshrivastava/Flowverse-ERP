# FlowVerse-ERP Master v26.0.0 — Commercial-Grade Native StockFlow-ERP

## All 12 Mandatory Commercial Inventory Requirements Delivered
1. **Purchase & Sales Transactions (`stock/stock.js` + `stock/stock-engine.js`)**: GST-compliant Purchase (GRN) and Sales (Dispatch) inside Firestore `runTransaction`, deterministic duplicate-proof IDs (`buildDeterministicTxnId`), negative-stock prohibition, auto COGS & gross margin.
2. **Multi-Warehouse Stock Management**: Unlimited warehouses/godowns (`sf_orgs/{orgId}/warehouses`), per-warehouse stock matrix, and warehouse-filtered ledgers.
3. **Stock Transfers & Physical Reconciliation**: Single-transaction Source-OUT + Destination-IN transfers and Physical Stock Count variance reconciliation.
4. **Batch, Expiry & Serial Tracking**: Per-item tracking (`NONE`, `BATCH_EXPIRY`, `SERIAL`), expired-batch sale block, Expiry Radar (30 days), and duplicate/missing serial rejection.
5. **Damages, Returns, Claims & Controlled Reversals**: Dedicated Damage/Scrap, Sales Return (Credit Note), Purchase Return (Debit Note), Claim, Manual Adjustment, and 1-click **Controlled Reversal** (`↩️ Reverse`, zero deletions!).
6. **Immutable Stock Ledger & Integrity Verifier**: Append-only `stock_ledger` (`allow update, delete: if false`) with 1-click full balance replay verification (`verifyStockLedgerIntegrity`).
7. **Supplier & Customer Outstanding Balances (AR/AP)**: Live AR/AP tracking + idempotent UTR-keyed Receipt/Payout recording (`party_ledger`).
8. **Inventory Valuation & Profitability**: Weighted Average Cost (WAC) & FIFO layer valuation, item-wise margin & valuation reports.
9. **Import/Export & SHA-256 Backup/Restore (`stock/integrations.js`)**: RFC-4180 CSV bulk item import, Stock/Ledger/AR-AP/Valuation CSV exports, SHA-256 verified JSON backup & preview-first idempotent restore.
10. **TallyPrime & SAP S/4HANA Integration**: Native TallyPrime XML Import Envelope (Items + Vouchers) and SAP MARA/MARD + MIGO Goods Movement CSVs (101/102/122/261/311/551/601/651/701).
11. **DistributionFlow & RetailFlow Integration**: Sync Shared Hub Masters & idempotently pull B2B Dispatches (`dist_*`) and Retail POS Sales (`ret_*`).
12. **BuildFlow Material Consumption Integration**: Atomic `BUILDFLOW_ISSUE` deducting StockFlow warehouse inventory and mirroring consumption directly into `bf_orgs/{orgId}/material_issues`.
13. **Actual Live Firestore Integration Testing (`scripts/test-stockflow-firestore.mjs`)**: Runs automatically in GitHub Actions against `flowverse-erp` Firestore inside an isolated `qa_stockflow_smoke` test org, verifying live writes, duplicate rejection, optimistic concurrency conflicts, ledger reconciliation & BuildFlow mirror, then cleaning up automatically.


## v26.1.0 Hotfix — Reserved Firestore ID Fix & Secret Hygiene
- **Fixed Live Firestore Integration Test Failure (`scripts/test-stockflow-firestore.mjs`)**: Renamed `TEST_ORG` from the double-underscore reserved format (which matched Firestore's reserved document ID regex and caused HTTP 400 INVALID_ARGUMENT) to `qa_stockflow_smoke`, added full HTTP status + error body diagnostics on every assertion, and locked a permanent anti-regression gate into `scripts/verify-flowverse.mjs`.
- **Guarded Empty Item/Warehouse Submit (`stock/stock.js`)**: Added explicit validation on `#sf-form-txn` when no items/warehouses exist yet.
- **Removed Duplicate API Key Literal (`scripts/assemble.mjs`)**: Reads `VITE_FIREBASE_API_KEY` dynamically from `console/firebase-config.js` (single source of truth, cleaner GitHub Secret Scanning).

## v26.2.0 Edge Cache, Bundle Integrity & StockFlow Polish
1. **Fixed Cloudflare Pages `/distribution/` `bundle=404` Cache Skew (`scripts/assemble.mjs` + `scripts/verify-flowverse.mjs`)**:
   - Added `Cache-Control: no-cache, no-store, must-revalidate` for `/distribution`, `/distribution/`, `/distribution/index.html`, `/retail`, `/retail/`, `/retail/index.html`, `/build`, `/build/`, `/build/index.html`, `/stock`, and `/restaurant` in `_headers`, plus `Cache-Control: public, max-age=31536000, immutable` for hashed `/distribution/assets/*` & `/retail/assets/*`.
   - Added build-time disk verification checking that every `<script src="/.../assets/*">` and `<link href="/.../assets/*">` referenced by `distribution/index.html` and `retail/index.html` exists and is non-empty before publish.
   - Added a permanent regression gate in `scripts/verify-flowverse.mjs` so missing module `no-cache` headers can never recur.
2. **Hardened Step 6 Live Edge QA (`scripts/verify-live-flowverse.mjs`)**:
   - Added a 3-second post-manifest Anycast settle delay + 4-attempt HTML & bundle retry with exact bundle URL logging, plus HTTP 200 verification for `/stock/stock-engine.js` & `/stock/integrations.js`.
3. **StockFlow & Inspector Polish (`scripts/inspect-child-repos.mjs` + `stock/stock.js`)**:
   - Detected native `Flowverse-ERP/stock/` cleanly in `inspect-child-repos.mjs` (`native-commercial-esm`, `native-v26.2`).
   - Auto-provisions parent `sf_orgs/{orgId}` on direct bookmark first-boot and restores AR/AP balances accurately when reversing `SALES_RETURN`, `PURCHASE_RETURN`, or `CLAIM` transactions.
