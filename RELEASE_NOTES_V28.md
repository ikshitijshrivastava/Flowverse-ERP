# FlowVerse-ERP Master v28.0.0 — Commercial-Grade Native DistributionFlow-ERP (DMS)

## All 14 Mandatory FMCG Distribution Management Requirements Delivered
1. **Principal Company & Distributor Management (`df_orgs/{orgId}/principals`)**: Principal GSTIN, Brand/Division, Distributor Margin %, and live Principal AP balances.
2. **Primary & Secondary Sales (`primary_orders`, `secondary_orders`)**: Full Principal → Distributor (PO → Atomic GRN) and Distributor → Retailer (Order Booking → Atomic GST Fulfilment & Invoice) lifecycle.
3. **Distributor PO & Sales Orders**: Deterministic duplicate-proof IDs (`buildDeterministicDmsKey`), zero deletions, and Manager-only controlled reversals.
4. **Salesman Beat Planning & Route Management (`beats`, `beat_visits`)**: Monday–Saturday route schedules, assigned salesmen, retailer mapping, and daily store call logging (Productive vs Non-Productive).
5. **Retailer Onboarding & Outstanding AR (`retailers`)**: Channel segmentation, beat assignment, GSTIN validation, credit limit enforcement (with Manager override), and live AR tracking.
6. **Order Booking & Atomic Fulfilment**: Single Firestore `runTransaction` deducting `billedQty + freeQty` from StockFlow (`sf_orgs`), writing StockFlow `stock_ledger` & `transactions`, crediting Retailer AR, and recording immutable `dms_ledger`.
7. **Sales Returns, Expiry & Principal Claims (`claims`)**: Saleable returns restock StockFlow; Expired/Damaged returns stay strictly isolated from saleable stock and auto-create Principal Claims (`OPEN → SUBMITTED → SETTLED` crediting Principal AP).
8. **Schemes, Discounts & Incentives (`schemes`)**: Buy-X-Get-Y Free Goods, Slab % Discounts, Flat ₹ Discounts, plus strict role-based extra discount caps (`sales_rep` max 2%, blocking unauthorized discounts!).
9. **Collections & Payment Reconciliation (`collection_ledger`)**: Invoice-specific or on-account collections with duplicate-UTR blocking and overpayment prevention.
10. **Distributor Inventory & Replenishment**: Live StockFlow inventory view, Days-of-Cover calculation, and 1-tap Replenishment PO creation.
11. **Principal Company Executive Dashboard**: Primary vs Secondary sales, Distributor Stock Value, Scheme Spend, Pending Claims, Retailer Coverage %, and Principal-wise scorecards.
12. **Salesman Performance & Target Tracking (`salesman_targets`)**: Monthly sales targets, attainment %, beat strike rate %, Lines-Per-Call (LPC), and automatic 80%/100% slab incentive calculation.
13. **SAP & Tally Integration Readiness (`distribution/dms-integrations.js`)**: Genuine TallyPrime DMS XML (Sundry Creditors/Debtors, Purchase, Sales, Receipts) + SAP S/4HANA `KNA1` (Retailers), `VBRK/VBRP` (Billing & Free Qty), and `MIGO` (`101`/`601`) CSVs + SHA-256 JSON Backup.
14. **StockFlow Inventory Synchronization & Live End-to-End CI Testing (`scripts/test-distributionflow-firestore.mjs`)**: Runs actual Principal → Distributor → StockFlow → Retailer transactions against live `flowverse-erp` Firestore in GitHub Actions!
