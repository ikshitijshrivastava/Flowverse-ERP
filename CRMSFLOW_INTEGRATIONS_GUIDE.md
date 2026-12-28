# CRMSFlow — Optional 6-App FlowVerse Integration Architecture

All integrations are opt-in and non-destructive. **CRMSFlow never duplicates employee masters or overwrites financial/inventory ledgers owned by another FlowVerse app.**

| Connected App | Direction & Data Linked | Authoritative Owner |
|---|---|---|
| **DistributionFlow-ERP** | Distributor leads, retailer profiles & idempotent sales-order handoff references (`orders_ref`) | DistributionFlow owns DMS orders, invoices & ledgers |
| **RetailFlow POS** | Canonical customer identity (`cust_ph_*`) & retail purchase/loyalty references | RetailFlow owns POS bills, receipts & khata |
| **BuildFlow-ERP** | Construction project enquiries, builder/contractor clients & project quotations | BuildFlow owns BOQ, DPR, RA bills & site stock |
| **RestaurantFlow** | Guest feedback, repeat diner profiles & catering/event enquiries | RestaurantFlow owns KOTs, bills & GST registers |
| **StockFlow-ERP** | Live product catalogue datalist, approved sale rates & stock availability check prior to order conversion | StockFlow owns stock quantities, batches & valuation |
| **HRMSFlow** | Active sales employee identities for assignment & target autocomplete | HRMSFlow owns employee masters, attendance & payroll |
