# FlowVerse-ERP Master v55.0.0 — Track T2 `_headers` Compaction (95 → 45 Directives) + Phases 65, 66 & 67 (85 App-Scoped 1-Tap Tools)

## Track T2 — Permanent Cloudflare `_headers` Compaction (`scripts/assemble.mjs`)
- Replaced 85 redundant per-file blocks (`95/100` rules) with **19 clean blocks / 45 total directives (`28 Key:Val + 17 ! Cache-Control` detaches)** using official Cloudflare Pages `/*` + trailing `*` splat + `! Cache-Control` detach syntax.
- Restores **55 free header lines** of permanent headroom ahead of Track T1 (lazy-splitting console bundles), while preserving `no-cache, no-store, must-revalidate` on `/`, `/sw.js`, `/vendor/`, all 8 app entrypoints, and `immutable` caching on `/distribution/assets/*` & `/retail/assets/*`.

## Phase 65 (`AccountsFlow-ERP` — `/accounts/` Tab 9 + Hub)
1. **1-Tap GSTR-2A/2B vs Books Vendor ITC-Hold Payment Blocker (`#panel-itc-hold-blocker`):** Splits supplier bills into Safe Release vs GST Held pending GSTR-2B reflection (Sec 16(2)(aa)), with 1-tap WhatsApp Hold Notices & CSV.
2. **Automated Branch-Wise Profitability & Cost-Center Allocation P&L (`#panel-branch-cost-center-pnl`):** Allocates shared HO overhead across branches by Revenue, Headcount or Equal split with exact residual balancing + CSV.
3. **Smart Capital-Account / Partner Drawings & Interest Ledger (`#panel-partner-capital-ledger`):** Enforces Income Tax Sec 40(b) 12% statutory cap on partner interest, tracks drawings & profit distribution + CSV.

## Phase 66 (`StockFlow-ERP`, `BuildFlow-ERP` & `RestaurantFlow`)
4. **1-Tap MOQ & Economic-Order-Quantity (EOQ) Purchase Planner (`#panel-moq-eoq-planner`):** Wilson EOQ, lead-time Reorder Point, Safety Stock & supplier MOQ floor + Purchase Plan CSV.
5. **Automated Construction Site-Progress S-Curve & Milestone Billing Tracker (`#panel-boq-scurve-billing`):** Planned vs Actual % completion, Schedule Performance Index (`SPI`) & Unbilled Earned Value ready to invoice + CSV.
6. **Smart Kitchen Prep-List & Par-Level Daily Indent Generator (`#panel-kitchen-prep-indent`):** Converts expected covers + par buffer % − closing stock into morning indent quantities & cost + CSV.

## Phase 67 (`HRMSFlow`, `CRMSFlow` & `DistributionFlow-ERP`)
7. **1-Tap Shift-Roster Overtime & Night-Allowance Calculator (`#panel-shift-ot-night-calc`):** 2× statutory OT (Basic/208), night-shift allowance & holiday double-duty pay + CSV.
8. **Automated Customer Support SLA & Ticket-Escalation Aging Desk (`#panel-support-sla-aging`):** Enforces CRITICAL/HIGH/MEDIUM/LOW SLA targets, flags breaches & escalations + CSV.
9. **Smart Retailer Credit-Score & Auto-Limit Recommender (`#panel-retailer-credit-score`):** 100-point credit rubric (`A_PRIME` / `B_STANDARD` / `C_WATCH` / `D_COD_ONLY`) & auto-limit delta recommendations + CSV.
