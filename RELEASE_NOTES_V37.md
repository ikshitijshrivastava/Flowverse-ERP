# FlowVerse-ERP Master v37.0.0 — "Right-Sized by Turnover, Auto-Matched to Your Business"

## What's New in `v37.0.0` (Phase 37 — ATO Business Size Bifurcation & Automated Plan Suggestions)
- **7 Exact ATO (Annual Turnover) Business Size Categories (`ATO_BUSINESS_CATEGORIES`):**
  1. `Less than ₹10L` (`ATO_LT_10L` — Nano / Starter)
  2. `> ₹10L to < ₹25L` (`ATO_10L_25L` — Micro Shop)
  3. `> ₹25L to < ₹50L` (`ATO_25L_50L` — Growing Micro)
  4. `> ₹50L to < ₹1 Cr` (`ATO_50L_1CR` — Established Micro)
  5. `> ₹1 Cr to < ₹5 Cr` (`ATO_1CR_5CR` — Small Enterprise)
  6. `> ₹5 Cr to < ₹10 Cr` (`ATO_5CR_10CR` — Medium Enterprise · Mandatory e-Invoice)
  7. `> ₹10 Cr and Above` (`ATO_10CR_PLUS` — Large / Multi-Branch · e-Invoice + 30-Day IRP)
- **Automated Plan Suggestion Engine (`recommendPlansForBusiness`):** Scores all commercial plans by ATO slab fit, business category/vertical, recommended user/branch/GSTIN quotas, and existing active modules — surfacing the #1 best-fit plan with clear reasons and optional add-ons.
- **Wired Everywhere:** Live 7-slab selector + instant auto-suggested plan banner on Customer Console Home, Business Registration (`#signup-ato`), 3-Minute Setup Wizard (`#wiz-turnover`), ranked Plans Catalog (`#plans-auto-suggest-card` + `#plans-ato-switcher`), and Vendor Command Console customer cards.
- **100% Backward Compatible:** Legacy customer records (`UNDER_1_5CR`, `CR_1_5_TO_5`, `CR_5_TO_10`, `ABOVE_10CR`) normalize automatically via `normalizeAtoCategoryKey()`, with zero changes to `firestore.rules`.
- **Expanded Automated QA:** Added 2 new ATO + Plan Suggestion unit suites in `scripts/test-customer-console.mjs` and `E2E-22` in `tests/e2e-playwright.spec.mjs` (`24` Emulator + `22` Playwright tests).
