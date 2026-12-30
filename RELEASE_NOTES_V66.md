# FlowVerse-ERP Master v66.0.0 — Phase 3 Launch: Live Multi-Distributor ↔ Multi-Retailer Pharma B2B Marketplace (`ph_b2b`)

Connects **`PharmaRetailFlow-ERP` (9th App)** and **`PharmaDistFlow-ERP` (10th App)** through a zero-cost, statutory-grade Indian Pharma B2B Marketplace built directly inside both apps:

1. **Shared Deterministic Engine (`/pharma-b2b/pharma-b2b-engine.js`):** Mounted on main suite (`dist_site/pharma-b2b/`) and both standalone Cloudflare Pages sites (`pharmaretailflow-erp.pages.dev` & `pharmadistflow-erp.pages.dev`).
2. **Retailer Tab 6 (`🌐 B2B Stockist Market` in `/pharma/`):** Mutual Form 20/21 ↔ Form 20B/21B DL KYC verification, Multi-Stockist Brand/Salt Price & Expiry Comparator (auto-badging **🏆 Best Rate** & **📅 Longest Expiry** after `10+1`/`10+2` schemes & GST 2.0), Unified Multi-Stockist Split-Cart PO checkout, **1-Tap Auto-GRN into FEFO shelves (zero manual typing, duplicate-blocked)**, and Shared Multi-Stockist B2B Ledger CSV.
3. **Stockist Tab 6 (`🌐 B2B Chemist Orders` in `/pharmadist/`):** Live incoming chemist POs with verified Form 20/21 DL badge, **1-Tap FEFO Dispatch** (with 2–8°C Cold-Chain Box & E-Way flags), **CBIC Circular 72/46/2018 & CGST Sec 34 (30-Nov Cutoff) Expired Return Route Advisor**, and Shared B2B Receivables Ledger CSV.
4. **Compact Zero-Trust Security (`ph_b2b/{col}/{docId}`):** Only **+1 match block** (`138 / 150` matches, `501 / 520` allows, `164.6 KB < 168 KB`), verified by **`EMU-27`** (`27/27` Emulator tests), **15th Node QA Suite (`scripts/test-pharma-b2b.mjs` — 16 tests)**, and **`E2E-54`** (`54/54` Playwright tests).

## Patch `v66.1.0` — Firestore Even-Segment Path Fix (`EMU-27`) & Permanent Meta-Gate
1. **CRITICAL Emulator Fix (`firestore.rules`, `tests/emulator-rules.test.mjs`, `scripts/test-pharma-b2b.mjs`):** Replaced odd 3-segment path `/ph_b2b/{col}/{docId}` with valid 4-segment even Firestore path **`/ph_b2b/hub/{col}/{docId}`** (still strictly **1 match block**, `138 / 150` matches), resolving `EMU-27`'s `Document references must have an even number of segments` error and adding a positive read assertion (`getDoc`) for connected participants.
2. **Permanent Even-Segment Meta-Gate (`scripts/verify-flowverse.mjs`):** Automatically rejects any odd-segment `doc(...)` call in `tests/emulator-rules.test.mjs` or odd `ph_b2b` match path before CI/deploy.
3. **CI Report Polish (`scripts/unify-child-repos.mjs`):** Updated stale `FlowVerse v27 — 5-App Unified Firebase & Rules Report` banner to **`FlowVerse v66.1 — 10-App Unified Firebase & Rules Report`**.
