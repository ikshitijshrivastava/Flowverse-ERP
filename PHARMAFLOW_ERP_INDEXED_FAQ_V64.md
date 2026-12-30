# PharmaFlow-ERP (9th App in FlowVerse-ERP Suite) — Complete Indexed FAQ & Plain-Language Guide (`v64.0`)

**Standalone URL:** `https://pharmaflow-erp.pages.dev`
**Unified Suite URL:** `https://flowverse-erp.pages.dev/pharma/`
**Target Users:** Single-phone Neighbourhood Chemists, Independent Medical Stores, Hospital Pharmacies & Multi-Till Pharmacy Chains across India.
**Infrastructure Cost:** ₹0 (GitHub Free · Firebase Spark Free · Cloudflare Pages Free — Zero Credit Card Required).

---

## Quick Index (Jump by Section)

| Section | Topic | Question IDs |
|---|---|---|
| **Section 1** | Getting Started, Devices & No-Training Simplicity | `Q1.1 – Q1.4` |
| **Section 2** | Smart Sales Billing (Strip/Loose, FEFO, MRP Lock, WhatsApp) | `Q2.1 – Q2.5` |
| **Section 3** | Intelligent Stockist Purchase Entry (10+1 Schemes & Expiry Guard) | `Q3.1 – Q3.3` |
| **Section 4** | Indian Pharmacy Law (2026 GST 2.0, Rule 65, Schedule H1/X & Cold-Chain) | `Q4.1 – Q4.6` |
| **Section 5** | Integration With the Other 8 FlowVerse-ERP Apps & Vendor Console | `Q5.1 – Q5.4` |
| **Section 6** | Multi-Phase Roadmap (Phases 1, 2 & 3) & Free Deployment on Lenovo Tab P12 | `Q6.1 – Q6.3` |

---

## Section 1 — Getting Started, Devices & No-Training Simplicity

### Q1.1: Can a very small chemist shop run PharmaFlow-ERP on just one Android phone without a laptop?
**Yes.** PharmaFlow-ERP is designed **handset-first**. Every button and field has `44px` minimum touch targets, zero horizontal scrolling on 360px phones, and a 5-tab layout that works with one thumb. You can search medicines, deduct FEFO batches, print a Rule 65(4) Cash Memo via Bluetooth/Wi-Fi printer, or share the bill directly on WhatsApp from a single phone.

### Q1.2: Does it also scale to large multi-till counters or a chain of medical stores?
**Yes.** Switch tills anytime from the top bar (`📱 Handset / Till 1`, `🖥️ Counter Till 2`, `🌙 Night Counter`), track separate day-close summaries, and upgrade to **PharmaFlow-ERP Multi-Till & Chain Pro** (up to 10 branches, 30 staff users, 5 GSTINs) or **FlowVerse All-9 Enterprise** (up to 30 branches, 120 users, 12 GSTINs).

### Q1.3: Does my pharmacy staff need computer training to start billing?
**No.** The app comes pre-loaded with realistic Indian medicines (Dolo 650, Crocin 650, Azee 500, Augmentin 625, Pan 40, Lantus Insulin, Life-Saving Oncology Vial, Sanitizer) so staff can practice immediately. In daily billing, they just type a brand or salt name, pick Strip or Loose Tablets, and tap **Complete Bill** — the software picks the right batch, computes GST 2.0 automatically, and prompts for Doctor/Patient names only when the law requires it.

### Q1.4: Can a pharmacy buy and use PharmaFlow-ERP completely on its own without the other 8 FlowVerse apps?
**Yes.** PharmaFlow-ERP works 100% independently at `https://pharmaflow-erp.pages.dev` (Starter plan `₹1,199/mo`) OR combined with any subset of the other 8 FlowVerse apps (such as `AccountsFlow-ERP` for CA/GST filing, `StockFlow-ERP` for a central warehouse, `HRMSFlow` for pharmacist payroll, or `CRMSFlow` for patient campaigns) under one single login.

---

## Section 2 — Smart Sales Billing (Strip/Loose, FEFO, MRP Lock, WhatsApp)

### Q2.1: How does Strip-to-Loose Tablet conversion work?
When a customer asks for **4 loose tablets** from a **15-tablet Dolo 650 strip (`₹33.00`)**, select **Sell As → Loose Tablets / Units** and enter `4`. PharmaFlow-ERP automatically divides the strip MRP by 15 (`₹2.20/tab`), calculates the exact `5%` GST 2.0 breakup, and deducts **exactly 4 units** from the earliest FEFO batch — never rounding away your stock accuracy.

### Q2.2: What is Auto-FEFO and how does it prevent selling expired medicines?
**FEFO (First-Expired, First-Out)** automatically picks the valid batch with the **earliest future expiry date** so older stock sells first. Any batch whose expiry date is today or in the past is **hard-blocked** — even if someone tries to force-bill it, the engine refuses checkout with `BLOCKED EXPIRED BATCH`.

### Q2.3: Can a cashier accidentally overcharge a customer above MRP?
**No.** PharmaFlow-ERP enforces an automatic **DPCO 2013 MRP Ceiling Guard** (`DPCO MRP VIOLATION` error) — selling rates can be discounted below MRP, never raised above printed MRP.

### Q2.4: How does the Same-Salt / Generic Substitute Finder work safely under Indian law?
Tap **🧬 Same-Salt Substitutes** to instantly see other brands in stock with the exact same chemical salt (e.g., *Paracetamol 650mg* → *Crocin Advance 650* when *Dolo 650* is out of stock). For **Schedule H / H1 / X** medicines, the screen automatically displays a **Drugs Rules 1945 Rule 65(11A)** compliance reminder warning the pharmacist not to substitute without the prescribing doctor's consent.

### Q2.5: How do I print a legal pharmacy bill or send it on WhatsApp?
Tap **🖨️ Print Rule 65(4) Cash Memo** to open a zero-popup print preview (works cleanly on Android Chrome & Lenovo Tab P12 without blank-tab popup failures) showing your Store Name, Address, Form 20/21 Drug License Nos., Registered Pharmacist Name & State Pharmacy Council Reg No., Batch No., Expiry Date, HSN, and GST 2.0 tax breakup. Tap **💬 WhatsApp Bill** to send the bill summary to the patient's mobile in 1 tap.

---

## Section 3 — Intelligent Stockist Purchase Entry (10+1 Schemes & Expiry Guard)

### Q3.1: How does PharmaFlow-ERP handle pharma `10 + 1 Free` stockist schemes?
In **Tab 2 (Stockist Purchase)**, enter `Billed Strips = 10`, `Free Strips = 1`, `PTR = ₹23.50`, `MRP = ₹33.00`, `GST = 5%`. PharmaFlow-ERP computes GST only on the 10 billed strips, adds all **11 strips (165 tablets)** into FEFO inventory, calculates your **true landed cost per strip** after the free strip, displays your **real retail margin %**, and books your exact GST Input Tax Credit (ITC).

### Q3.2: What if a stockist delivers near-expiry or expired medicines?
PharmaFlow-ERP automatically **rejects any stockist batch that is expired or has ≤ 30 days of remaining shelf life** (`REJECTED STOCKIST BATCH`), protecting your cash before the stock even enters your shelves.

### Q3.3: How do I track stock that needs to be returned to stockists before expiry?
Open **Tab 3 (FEFO Stock & Expiry Quarantine)**. Every batch is sorted automatically into 4 clear buckets: **Expired (Hard-Blocked)**, **0–30 Days Critical**, **31–90 Days Stockist Return Window**, and **Safe (>90 Days)**, along with total stock value at PTR.

---

## Section 4 — Indian Pharmacy Law (2026 GST 2.0, Rule 65, Schedule H1/X & Cold-Chain)

### Q4.1: What GST rates does PharmaFlow-ERP apply in 2026?
Following India's **GST 2.0 rationalization (56th GST Council, effective September 22, 2025)**, the old 12% medicine slab is gone. PharmaFlow-ERP enforces the exact active 2026 slabs:
- **0% (NIL):** 36 notified life-saving drugs (cancer/rare diseases), human blood/components, contraceptives, hearing aids, sanitary napkins.
- **5% (Merit Slab):** Almost all finished allopathic formulations (HSN `3004`/`3003`), AYUSH medicines, surgical dressings (`3005`), diagnostic kits (`3822`), medical devices/glucometers/syringes (`9018–9021`), and diapers (`9619`).
- **18% (Standard Slab):** Sanitizers & disinfectants (`3808`), cosmetics/toiletries, nicotine gum, and hospital furniture (`9402`).

### Q4.2: Does PharmaFlow-ERP support small pharmacies under the GST Composition Scheme?
**Yes.** In **Tab 5 (DL Setup)**, switch **GST Scheme** to **Composition Scheme (1% Flat, No ITC)**. Every invoice automatically prints **BILL OF SUPPLY / RULE 65(4) CASH MEMO** with `0%` tax charged to the customer while preserving full Drugs Act batch/expiry compliance.

### Q4.3: How does the Schedule H1 Register work for Drug Inspector audits?
Whenever any **Schedule H1** drug (such as *Azee 500* or *Augmentin 625*) is in the cart, PharmaFlow-ERP **requires Prescriber Doctor Name and Patient Name** before billing completes. Once billed, it automatically writes an immutable entry into **Tab 4 (Schedule H1 Register)** — exportable in 1 tap as a **3-Year Drug Inspector Audit CSV**. In Firestore (`ph_orgs/{orgId}/schedule_h1_register`), entries are strictly **append-only** (`allow update, delete: if false`).

### Q4.4: How does Schedule X (Form 20F) protection work?
Schedule X narcotics/psychotropics are **blocked by default** (`FORM 20F REQUIRED`) unless the store owner explicitly activates **Form 20F License** in Tab 5 and records both Doctor and Patient details.

### Q4.5: How does Cold-Chain 2°C–8°C compliance (Rule 65(17)) work?
Medicines flagged as **❄️ Cold-Chain** (like Insulin pens and vaccines) show an automatic **2°C–8°C gel-pack reminder** during counter billing, and **Tab 4** provides a dedicated **Fridge Temperature Log** that instantly flags any excursion below `2°C` or above `8°C`.

### Q4.6: How do Chronic Patient 30-Day Refill Reminders work?
In **Tab 5**, chronic patients (Diabetes, BP, Thyroid) appear with their next refill due date and a 1-tap **💬 WA Refill** button that pre-fills a polite refill reminder message on WhatsApp.

---

## Section 5 — Integration With the Other 8 FlowVerse-ERP Apps & Vendor Console

### Q5.1: How does PharmaFlow-ERP integrate with AccountsFlow-ERP and the Customer Console?
- **Single Login (SSO):** Logging into FlowVerse-ERP automatically unlocks `/pharma/` and `pharmaflow-erp.pages.dev` with zero second login.
- **Live Data Hydration:** `AccountsFlow-ERP`'s **`↻ Pull Live Data`** button automatically pulls authorized `ph_orgs/*/bills` and `ph_orgs/*/purchases` alongside your other apps for 90-Day Cashflow Runway, GSTR-3B Rule 88A, ITC-Hold Blocker, and Form 3CD Clause 44 / Form No. 26 tax audit tables.
- **Voice Commands (EN / हिंदी):** Say *"फार्मा"*, *"मेडिकल स्टोर"*, or *"open pharmaflow"* in Customer Console to jump straight into PharmaFlow-ERP.

### Q5.2: What was added to the Vendor Command Console for PharmaFlow-ERP?
- A dedicated **💊 PharmaFlow-ERP (9th App) Commercial Rate Card** (`#v-pharmaflow-commercials-card`) showing **Chemist Starter (`₹1,199/mo`)**, **Multi-Till & Chain Pro (`₹2,499/mo`)**, and **FlowVerse All-9 Enterprise (`₹6,499/mo`)** with 1-tap Quote Generator buttons.
- **"Select All 9"** module checkboxes and **"Seed All 9-App Suite Plans"** auto-upgrade for existing customer workspaces.

### Q5.3: Is PharmaFlow-ERP's Firestore database securely isolated per pharmacy tenant?
**Yes.** PharmaFlow-ERP uses a dedicated `ph_orgs/{orgId}` hierarchy in `firestore.rules` (verified by automated Firebase Emulator test **`EMU-25`**): cross-tenant reads are denied, unentitled workspaces are blocked, and `schedule_h1_register`, `schedule_x_register`, `cold_chain_logs`, `audit_logs`, `bills`, and `purchases` cannot be deleted or tampered with.

### Q5.4: Does PharmaFlow-ERP follow the exact FlowVerse-ERP Brand Theme?
**Yes.** It uses the approved **`[FV Logo]` › `[PharmaFlow Logo]` `Pharma`(Blue)`Flow`(Purple)`-ERP`(White on skewed Orange pill)** lockup, plus its own edge-to-edge browser tab favicon (`favicon-pharma-v63.svg`, `32px/48px PNG`, and `/favicon.ico`).

---

## Section 6 — Multi-Phase Roadmap & Free Deployment on Lenovo Tab P12

### Q6.1: What is included in Phase 1 vs upcoming Phases 2 & 3?
- **Phase 1 (`v64.0` — Live Now):** Full Handset & Multi-Till Counter Billing (FEFO, Strip/Loose, DPCO MRP Lock, GST 2.0 0%/5%/18%, Rule 65(4) Print + WhatsApp), 10+1 Stockist Purchase with Expiry Guard, FEFO Expiry Quarantine Desk, Immutable Schedule H1/X & Cold-Chain 2–8°C Registers, Chronic Patient Refill Reminders, Drug License Setup, Full 9-App Suite & Vendor Console integration, Standalone `pharmaflow-erp.pages.dev` publisher, and 16 Automated QA tests + `EMU-25` + `E2E-52`.
- **Phase 2 (`v65.0` — Planned):** Camera Barcode / Indian Top-300 GS1-DataMatrix QR Batch+Expiry Scanner, Stockist CSV/PDF Purchase Bill Importer, Prescription Photo Attachment & Multi-Branch Chain Stock Transfers.
- **Phase 3 (`v66.0` — Planned):** Chronic Patient Subscription Plans, Automated Stockist Expired-Return Debit-Note Reconciliation, Offline IndexedDB Multi-Till Sync Queue & ABDM Digital Prescription Hooks.

### Q6.2: How do I publish `https://pharmaflow-erp.pages.dev` for free on my Lenovo Tab P12?
1. Upload **`flowverse-erp-master-v64.0.zip`** to `ikshitijshrivastava/Flowverse-ERP` (`main` branch) and wait for GitHub Actions to finish green (this automatically creates the **`pharmaflow-live`** branch).
2. Open **Cloudflare Dashboard (Free)** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick `Flowverse-ERP` → set Project Name = **`pharmaflow-erp`**, Production Branch = **`pharmaflow-live`**, Build Command = *(blank)*, Output Directory = `/`.
3. Open **Firebase Console** → `flowverse-erp` → **Authentication → Settings → Authorized domains** → add **`pharmaflow-erp.pages.dev`**. Done — ₹0 cost, zero credit card!

### Q6.3: How can I switch the PharmaFlow-ERP logo to Option B or Option C?
Just reply **"Switch PharmaFlow logo to Option B"** (or **Option C**) and I will update the SVG, browser tab favicons, and 192/512 PNG icons in one clean patch — or confirm **Option A** to keep the active Medical Cross & Orange Core Pulse icon!
