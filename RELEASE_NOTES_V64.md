# FlowVerse-ERP Master v64.0.0 — PharmaFlow-ERP Phase 1 Launch (9th App in FlowVerse-ERP Suite)

Introduces **PharmaFlow-ERP** (`/pharma/` & standalone `https://pharmaflow-erp.pages.dev`), a full commercial-grade Indian Pharmaceutical Retail ERP engineered for both single-phone chemists and multi-till pharmacy chains on 100% free infrastructure.

## Highlights
- **India 2026 Statutory Compliance:** GST 2.0 (`0%` 36 life-saving drugs / `5%` allopathic, AYUSH & medical devices / `18%` sanitizers & cosmetics — old 12% slab removed), Drugs & Cosmetics Rules 1945 (Rule 65(4) Cash Memo with Form 20/21 DL & Pharmacist Reg No., immutable 3-year Schedule H1 & Schedule X Form 20F registers, Rule 65(11A) salt-substitute warning, Rule 65(17) 2°C–8°C Cold-Chain log), and DPCO 2013 MRP Ceiling Lock.
- **Intelligent Sales & Stockist Purchase:** Auto-FEFO batch picking, hard expired-medicine block, Strip-to-Loose tablet conversion, `10 + 1 Free` stockist landed-cost & margin calculator, and expiry quarantine buckets (`Expired`, `0–30d`, `31–90d`, `Safe`).
- **Full 9-App Suite & Vendor Console Integration:** Dedicated Vendor PharmaFlow-ERP Commercial Card (`₹1,199` Starter / `₹2,499` Chain Pro / `₹6,499` All-9 Enterprise), `Select All 9`, `ph_orgs/{orgId}` Firestore security rules (`133/150` matches), standalone `deploy-pharmaflow.yml` (`pharmaflow-live`), 13th Node QA suite (`scripts/test-pharmaflow.mjs` — 16 tests), `EMU-25`, `E2E-52`, and `PHARMAFLOW_ERP_INDEXED_FAQ_V64.md`.

## Patch `v64.1.0` — 4 QA & Emulator Root-Cause Fixes (Zero Repeat Defects)
1. **Customer Console QA Fix (`scripts/test-customer-console.mjs`):** Updated stale `FlowVerse All-8 Enterprise Suite` / `modules.length === 8` assertions to `FlowVerse All-9 Enterprise Suite` / `9` modules, and upgraded `normalizeSuitePlanLabel()` + `mergeAndUpgradeSuitePlans()` in `console/firebase-config.js` to rectify `All-[5678]` → `All-9` and auto-seed `pharmaflow-starter` & `pharmaflow-chain-pro`.
2. **Proactive Vendor Console QA Fix (`scripts/test-vendor-console.mjs`):** Updated `FLOWVERSE_APPS.map(a => a.id)` deepEqual assertion to include `"pharma"` (all 9 apps).
3. **Firebase Emulator `EMU-25` Fix (`tests/emulator-rules.test.mjs`):** Fixed silent no-op replacement by adding `"accounts"` and `"pharma"` directly to `ownerA.enabledApps` and `caA.allowedApps`, added `pharmacistA` staff context, and verified Owner/Pharmacist allowed + CA read-only + cross-tenant & Schedule H1 tamper denied.
4. **Pharmacy Plan Auto-Recommendation (`console/firebase-config.js`):** Added `pharmacy` / `chemist` / `medical` hints in `BUSINESS_TYPE_MODULE_HINTS` & `recommendPlansForBusiness()`.
