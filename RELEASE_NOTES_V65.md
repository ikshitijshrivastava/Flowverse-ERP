# FlowVerse-ERP Master v65.0.0 — 10-App Suite Milestone: `PharmaRetailFlow-ERP` (9th) + `PharmaDistFlow-ERP` (10th App — Phase 2)

Expands FlowVerse-ERP into a complete **10-App Unified Indian MSME & Healthcare Suite** with zero paid APIs and zero credit card required:

1. **9th App Renamed to `PharmaRetailFlow-ERP` (`/pharma/` & `pharmaretailflow-erp.pages.dev`):** Locked approved Option 1 Medical Cross logo + backward-compatible `/pharma/` & `ph_orgs` data.
2. **10th App Launched — `PharmaDistFlow-ERP` (`/pharmadist/` & `pharmadistflow-erp.pages.dev`):** Locked approved Option 1 Supply Network & Cross Hub logo across SVG + 32/48/192/512 PNG + ICO.
   - **Rule 65(5) Hard Chemist DL Gate:** Blocks wholesale supply if a chemist's Form 20/21 Drug License is missing or expired.
   - **Principal Company Inward (`PTS → PTR`):** Handles `100+10` bonus schemes, calculates true Stockist Margin %, books GST 2.0 ITC, and rejects `<= 60d` short-expiry company lots.
   - **Wholesale B2B GST 2.0 Billing:** Intra-state `CGST+SGST` & Inter-state `IGST` (`0%/5%/18%`), `10+1` free schemes, Trade/Cash discounts, DPCO MRP lock, E-Way Bill (`> ₹50k`), Credit Limit alerts & Cold-Chain 2–8°C box flags.
   - **Route Dispatch Manifest & Expiry Return Credit Notes:** Groups deliveries by Beat with cold-box & E-Way counts; evaluates 180-day chemist expiry return claims into exact GST Credit Notes.
3. **Full 10-App Suite, Security & QA Integration:** Added `ph_dist_orgs/{orgId}` in `firestore.rules` (`137/150` matches), Vendor `#v-pharmadist-commercials-card` + `Select All 10`, standalone `deploy-pharmadist.yml` (`pharmadist-live`), 14th Node QA suite (`scripts/test-pharmadist.mjs` — 16 tests), `EMU-26`, `E2E-53`, and `PHARMAFLOW_SUITE_INDEXED_FAQ_V65.md`.
