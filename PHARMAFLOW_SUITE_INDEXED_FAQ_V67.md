# FlowVerse Pharma Suite (`v67.0` — All 4 Phases Complete: Retail + Stockist + B2B Marketplace + GS1/Chain/Offline) — Complete Indexed FAQ: `PharmaRetailFlow-ERP` (9th App) & `PharmaDistFlow-ERP` (10th App)

**9th App (Pharma Retail):** `https://pharmaretailflow-erp.pages.dev` & `/pharma/` *(Logo: Medical Cross & Orange Core Pulse — Locked)*
**10th App (Pharma Stockist / Distributor):** `https://pharmadistflow-erp.pages.dev` & `/pharmadist/` *(Logo: Pharma Supply Network & Cross Hub — Locked)*
**Infrastructure Cost:** ₹0 (GitHub Free · Firebase Spark Free · Cloudflare Pages Free — Zero Credit Card Required).

---

## Quick Index (Jump by Section)

| Section | Topic | Question IDs |
|---|---|---|
| **Section 1** | 10-App FlowVerse Suite & Dual Pharma Pair Overview | `Q1.1 – Q1.4` |
| **Section 2** | `PharmaRetailFlow-ERP` (9th App) — Chemist Counter POS & Compliance | `Q2.1 – Q2.5` |
| **Section 3** | `PharmaDistFlow-ERP` (10th App) — Stockist Wholesale, PTS/PTR & Rule 65(5) | `Q3.1 – Q3.6` |
| **Section 4** | Indian Pharmacy Law (2026 GST 2.0, Form 20/21/20B/21B/20F, H1, Cold-Chain) | `Q4.1 – Q4.4` |
| **Section 5** | Vendor Console Commercial Plans & Next Phase 3 B2B Marketplace (`v66.0`) | `Q5.1 – Q5.4` |

---

## Section 1 — 10-App Suite & Dual Pharma Pair Overview

### Q1.1: Why are Pharma Retail and Pharma Distribution two sibling apps instead of merged into RetailFlow/DistributionFlow?
Indian pharmaceutical trade carries strict legal duties under the **Drugs & Cosmetics Rules 1945** (Form 20/21 retail licenses, Form 20B/21B wholesale licenses, Schedule H1/X 3-year registers, 2°C–8°C cold-chain logs, and DPCO MRP locks) that do not apply to Kirana/FMCG shops. Dedicated sibling apps — **`PharmaRetailFlow-ERP`** and **`PharmaDistFlow-ERP`** — keep every screen 100% clutter-free for chemists and stockists, load in `< 1s` on Android phones and Lenovo Tab P12, and share one single FlowVerse login.

### Q1.2: Can a chemist or stockist use just ONE app independently without buying the rest of the suite?
**Yes.** A chemist can run **`PharmaRetailFlow-ERP`** solo (`₹1,199/mo`), a stockist can run **`PharmaDistFlow-ERP`** solo (`₹1,799/mo`, includes AccountsFlow CA Books), OR a pharma chain / distributor group can bundle any combination up to **FlowVerse All-10 Enterprise (`₹7,499/mo`)**.

### Q1.3: Does it work on a single Android handset as well as multi-till counters or multi-warehouse stockists?
**Yes.** Both apps use `44px` thumb-friendly controls, sticky scrollable tabs, zero horizontal overflow on `360px` phones and `800px` tablets, and zero-popup hidden-iframe printing.

### Q1.4: How do the two apps connect with `AccountsFlow-ERP`?
`AccountsFlow-ERP`'s **`↻ Pull Live Data`** button reads authorized `ph_orgs/*/bills`, `ph_orgs/*/purchases`, `ph_dist_orgs/*/invoices`, and `ph_dist_orgs/*/purchases` automatically (zero extra setup) to pre-fill 90-Day Cashflow Runway, GSTR-3B Rule 88A, ITC-Hold Blocker, and Form 3CD Clause 44 / Form No. 26 tax audit tables.

---

## Section 2 — `PharmaRetailFlow-ERP` (9th App — Chemist Retail POS)

### Q2.1: How does Strip-to-Loose Tablet billing work?
Pick **Sell As → Loose Tablets / Units**, enter `4` tablets from a 15-tab strip — the app computes exact per-tablet MRP, back-calculates GST 2.0 (`0%/5%/18%`), and deducts exactly `4` units from the earliest non-expired FEFO batch.

### Q2.2: Can staff accidentally sell expired stock or bill above printed MRP?
**No.** Expired batches are hard-blocked (`BLOCKED EXPIRED BATCH`), and any rate above printed MRP is refused by the DPCO 2013 ceiling guard (`DPCO MRP VIOLATION`).

### Q2.3: How does Schedule H1 & Schedule X compliance work?
Schedule H1 drugs require **Prescriber Doctor Name + Patient Name** and auto-write into an immutable **3-Year Schedule H1 Register** (1-tap Drug Inspector CSV). Schedule X drugs remain locked unless **Form 20F** is enabled.

### Q2.4: How do `10 + 1 Free` stockist purchases enter retail stock?
Tab 2 computes GST only on the 10 billed strips, adds all 11 strips into FEFO inventory, calculates true landed cost per strip + real margin %, and rejects any supplier batch with ≤ 30 days shelf life.

### Q2.5: How does the Same-Salt Substitute Finder stay compliant?
It finds alternate brands with identical chemical salt in stock and displays the **Rule 65(11A)** caution reminding staff never to substitute Schedule H/H1/X drugs without prescribing doctor consent.

---

## Section 3 — `PharmaDistFlow-ERP` (10th App — Pharma Stockist & Wholesale ERP)

### Q3.1: How does the Rule 65(5) Retail Chemist Drug License Gate work?
Under Drugs & Cosmetics Rules 1945 **Rule 65(5)**, a pharma wholesaler can legally sell medicines ONLY to a licensed chemist holding a valid **Form 20 / Form 21** Drug License. `PharmaDistFlow-ERP` checks every chemist's Form 20/21 DL number and validity date automatically — if missing or expired, billing is hard-blocked (`RULE 65(5) DL BLOCK` / `EXPIRED DL BLOCK`).

### Q3.2: How does Principal / Pharma Company Inward Purchase (PTS → PTR) work?
In **Tab 2 (Company Inward)**, enter PTS (Price to Stockist), PTR (Price to Retailer), MRP, billed strips + company bonus strips (e.g., `100 + 10 Free`), and GST 2.0 rate. The app rejects any company lot with **≤ 60 days** remaining shelf life, calculates your effective PTS after bonus strips, shows your true **Stockist Margin %**, and books GST ITC.

### Q3.3: Does Wholesale B2B Billing support both Intra-State (CGST+SGST) and Inter-State (IGST)?
**Yes.** Intra-state chemists automatically split GST 2.0 into `CGST + SGST`; inter-state chemists automatically apply `IGST`. Both Trade Discount % and Cash Discount % are supported alongside `10+1` / `20+2` free schemes.

### Q3.4: When do E-Way Bill, Credit Limit, and Cold-Chain alerts trigger?
- **E-Way Bill (`CGST Rule 138`):** Auto-flagged whenever wholesale invoice value exceeds **₹50,000**.
- **Chemist Credit Limit:** Warns immediately if `Existing Outstanding + New Invoice > Approved Credit Limit`.
- **Cold-Chain (`Rule 65(17)`):** Auto-flags insulated `2°C–8°C` gel-pack box requirement on Insulin/Vaccine invoices and rolls up the total box count into **Tab 4 (Route Dispatch Manifest)**.

### Q3.5: How are Chemist Near-Expiry / Breakage Return Claims settled?
In **Tab 5 (Expiry Claims)**, enter the chemist's returned batch, expiry date, quantity, and PTR. `PharmaDistFlow-ERP` enforces the 180-day post-expiry return policy window, computes exact taxable + GST 2.0 reversal, and generates the approved **Stockist Credit Note** (`APPROVE_CREDIT_NOTE` vs `REJECT_BEYOND_180D_WINDOW`).

### Q3.6: How do I share my live stockist rate & scheme sheet with chemists today?
In **Tab 3 (Warehouse FEFO & B2B Catalog)**, tap **⬇ Export B2B Price Sheet CSV** (PTS/PTR/MRP, Schemes, Batch, Expiry, Cold-Chain flag). In **Phase 3 (`v66.0`)**, this exact catalog publishes live into the shared **`ph_b2b` Multi-Distributor ↔ Multi-Retailer Marketplace**!

---

## Section 4 — Indian Pharmacy Law (2026 Active Rules)

### Q4.1: What GST 2.0 slabs are enforced across both Pharma apps?
- **0% NIL:** 36 notified life-saving drugs, human blood, contraceptives, hearing aids, sanitary napkins.
- **5% Merit:** All finished allopathic & AYUSH formulations (`3004`/`3003`), surgicals (`3005`), diagnostic kits (`3822`), medical devices (`9018–9021`).
- **18% Standard:** Sanitizers & disinfectants (`3808`), cosmetics/toiletries, hospital furniture (`9402`). *(Obsolete 12% slab completely removed.)*

### Q4.2: What Drug License details print on invoices?
- **`PharmaRetailFlow-ERP`:** Rule 65(4) Cash Memo prints Form 20/21 Retail DL, Registered Pharmacist Name & State Council Reg No., Batch, Expiry, and GST 2.0 breakup.
- **`PharmaDistFlow-ERP`:** Rule 65(5) Wholesale Tax Invoice prints Stockist Form 20B/21B DL, Chemist Form 20/21 DL, GSTIN, Batch, Expiry, Free Qty, PTR, MRP, and E-Way status.

### Q4.3: How is tenant & regulatory data secured in Firestore?
`PharmaRetailFlow-ERP` (`ph_orgs/{orgId}`) and `PharmaDistFlow-ERP` (`ph_dist_orgs/{orgId}`) are strictly tenant-isolated and verified by automated Firebase Emulator tests **`EMU-25`** and **`EMU-26`**. Statutory registers (`schedule_h1_register`, `schedule_x_register`, `cold_chain_logs`, `dispatch_logs`, `invoices`, `bills`, `credit_notes`, `audit_logs`) are strictly **immutable** (`allow delete: if false`).

### Q4.4: Can a CA Auditor access both pharma apps safely?
**Yes.** Assigning the `ca_auditor` role gives read-only visibility across bills, purchases, and registers while strictly blocking any write/edit/delete (proven in `EMU-25` & `EMU-26`).

---

## Section 5 — Vendor Console, Free Setup on Lenovo Tab P12 & Phase 3 B2B Marketplace

### Q5.1: What plans are available in Vendor Command Console (`/vendor/`)?
- **PharmaRetailFlow-ERP Chemist Starter:** `₹1,199/mo` (`₹11,990/yr`)
- **PharmaRetailFlow-ERP Chain Pro:** `₹2,499/mo` (`₹24,990/yr` — includes AccountsFlow + StockFlow)
- **PharmaDistFlow-ERP Stockist Starter:** `₹1,799/mo` (`₹17,990/yr` — includes AccountsFlow)
- **PharmaDistFlow-ERP Super-Stockist & B2B Pro:** `₹3,499/mo` (`₹34,990/yr` — includes PharmaRetailFlow + AccountsFlow + StockFlow)
- **FlowVerse All-10 Enterprise Suite:** `₹7,499/mo` (`₹74,990/yr` — all 10 integrated apps)

### Q5.2: How do I launch `https://pharmadistflow-erp.pages.dev` & `https://pharmaretailflow-erp.pages.dev` for free?
1. Upload **`flowverse-erp-master-v65.0.zip`** to `ikshitijshrivastava/Flowverse-ERP` (`main` branch) and let GitHub Actions finish green (auto-publishes `pharmaflow-live` and `pharmadist-live`).
2. In **Cloudflare Pages (Free)** → Connect Git → bind **`pharmaretailflow-erp`** to branch **`pharmaflow-live`** and **`pharmadistflow-erp`** to branch **`pharmadist-live`** (empty build command, output `/`).
3. Add both domains to **Firebase Console → `flowverse-erp` → Authentication → Authorized domains**. Zero credit card!

### Q5.3: How does the LIVE Phase 3 Multi-Distributor ↔ Multi-Retailer Pharma B2B Marketplace (`v66.0`) work?
Both **`PharmaRetailFlow-ERP` (Tab 6: `🌐 B2B Stockist Market`)** and **`PharmaDistFlow-ERP` (Tab 6: `🌐 B2B Chemist Orders`)** are now connected through the shared **`ph_b2b` Marketplace Engine**:
1. **Mutual Drug License KYC Gate (Rule 65(5) & Rule 65(3)):** Automatically checks that BOTH the Retailer's Form 20/21 DL and the Stockist's Form 20B/21B DL are valid before any PO can be placed.
2. **Instant Multi-Stockist Brand / Salt Price Comparison:** Search *"Paracetamol 650mg"* or *"Dolo"* across all connected stockists — the app calculates true landed cost per strip after `10+1` / `10+2` free schemes, trade discount, and GST 2.0, and badges the **🏆 Best Rate** and **📅 Longest Expiry** automatically.
3. **1-Cart Multi-Stockist Split-PO Checkout:** Add items from 3 different stockists into 1 cart and tap **Place Split B2B POs** — each stockist gets their own idempotent PO (`PBO-...`) with automatic Intra-State (`CGST+SGST`) or Inter-State (`IGST`) tax and E-Way (`>₹50k`) flags.
4. **Stockist 1-Tap FEFO Dispatch → Chemist 1-Tap Auto-GRN (Zero Manual Re-Typing!):** The stockist clicks **✅ 1-Tap FEFO Dispatch** in `PharmaDistFlow-ERP` Tab 6 (attaching Batch, Expiry & 2–8°C Cold-Chain Box tags) → the chemist clicks **📥 1-Tap Auto-GRN** in `PharmaRetailFlow-ERP` Tab 6 to load all strips (`billed + free × packSize` units) directly onto FEFO shelves and book GST 2.0 ITC without typing a single batch number! Duplicate GRN is hard-blocked.
5. **CBIC Circular 72/46/2018 & Sec 34 (30-Nov) Return Advisor:** Built into `PharmaDistFlow-ERP` Tab 6 — enter original supply date & return date to instantly know whether to use **Route B (GST Credit Note with tax adjustment before 30 Nov)** or **Route A (Chemist Fresh Return Tax Invoice after 30 Nov)**!
6. **Shared Reconciled B2B Ledger:** Tracks Opening + Dispatched − Payments − Expiry Credit Notes across all connected stockists with credit utilization % and 1-tap CSV export.

### Q5.4: What is included in Phase 4 (`v67.0` — Now Live in Tab 7 of Both Apps)?
1. **📷 Browser-Native Camera GS1-DataMatrix & Indian Top-300 QR Scanner (₹0 Cost):** Uses Chrome Android's built-in `BarcodeDetector` + camera API (no paid vision APIs) to read Indian CDSCO Top-300 QR codes, GS1-DataMatrix `(01)(17)(10)(21)` strings (even converting GS1 day `00` to the exact last calendar day of the month!), URL QR codes, and EAN-13/SKU barcodes — automatically filling **Batch No. & Expiry Date** into Billing or Purchase and warning instantly if a scanned strip is expired.
2. **📎 Compressed Doctor Prescription Photo Attachment (Spark Free Safe):** Inside `PharmaRetailFlow-ERP` Tab 1 (`⚡ Fast Counter Billing`), tap **Attach Prescription Photo** to snap a Schedule H / H1 / X prescription straight from your phone camera. The app shrinks it client-side to a crisp `<= 120 KB` JPEG with an audit fingerprint hash (`RXH-...`) — zero Cloud Storage billing required.
3. **🏢 Multi-Branch Pharmacy Chain & Multi-Warehouse Stock Transfers (CGST Rule 55):** Move FEFO stock between branches (`Jayanagar Main` → `Indiranagar Branch`) or stockist depots (`Peenya Hub` → `South Depot`). Intra-GSTIN moves print a **₹0-tax CGST Rule 55 Delivery Challan**; Inter-GSTIN moves automatically apply **CGST Sec 25(4) Distinct-Person GST 2.0** + E-Way (`> ₹50,000`) & 2–8°C Cold-Chain tags, with duplicate-blocked 1-tap branch receipt.
4. **📶 Offline Multi-Till IndexedDB Sync Queue:** Every sale bill (retail) and wholesale invoice (stockist) is recorded in a browser-native **IndexedDB + localStorage** idempotent queue across tills (`TILL-1`, `TILL-2`, `WH-DESK-1`), so slow or dropped 4G never loses a single bill — tap **↻ Sync All Pending Now** when connectivity returns.
5. **↩️ 1-Tap Near-Expiry → Stockist Return Claim Bridge:** From `PharmaRetailFlow-ERP` Tab 7, tap **↩️ Send Near-Expiry to Stockist Claim** to package expired & 0–90d quarantine batches straight into `PharmaDistFlow-ERP` Tab 7 for Credit Note settlement!
