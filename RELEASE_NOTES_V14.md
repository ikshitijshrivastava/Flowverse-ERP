# FlowVerse ERP Master v14.0.0 — Phase 2 & Phase 3: Zero-Training MSME UX + 3-Tier Enterprise Flexibility

## Delivered in v14.0.0
1. **Zero-Training 3-Minute Unified Setup Wizard (`/` → `🪄 3-Min Setup`)**:
   - Auto-prompts new Business Owners on first login (with Finish Later) and lets owners update defaults anytime.
   - **Smart Indian GSTIN Auto-Detect**: typing a 15-character GSTIN automatically fills the **State Name** (all 37 Indian GST states/UTs), **State Code**, and **10-character PAN**.
   - Auto-detects current Indian Financial Year (`2026-27`), Invoice Prefix, Business UPI ID, Authorized Signatory, and Invoice Footer—synced across all 5 modules via `window.FlowVerseBridge.businessSetup`.
2. **1-Tap Safe Practice Sandbox (`console/practice-sandbox.js`)**:
   - **Zero Firestore writes** (100% isolated in `fv_practice_sandbox_v14`, enforced by `verify-flowverse.mjs`).
   - 4 hands-on Indian MSME simulators: (1) Auto CGST/SGST vs IGST GST Billing + WhatsApp Bill, (2) Party Khata & UPI Receipt + WhatsApp Reminder, (3) Stock Inward GRN & Low-Stock Alerts, (4) Enterprise Maker-Checker & Period Lock Policy Tester + Practice Audit Log.
3. **Action-First "Today's 4 Tasks" Home Screen**:
   - Dynamically adapts to enabled modules, staff role (`workspace_owner`, `cashier`, `billing_operator`, `site_engineer`, `ca_auditor`), active working mode, and **EN / Hinglish** toggle.
   - Includes a built-in **1-Tap WhatsApp Payment Reminder Composer** pre-filled with the business's name and UPI ID.
4. **3-Tier Progressive Flexibility Switcher (`🟢 SIMPLE` → `🔵 GROWTH` → `🟣 ENTERPRISE`)**:
   - Instant one-tap switching logged to the immutable MCA Rule 3(1) audit trail.
   - Growth & Enterprise modes reveal the **Enterprise Governance Control Strip** (Maker-Checker threshold, Books Period Lock date, 2026 ₹5 Cr / ₹10 Cr 30-day e-Invoice IRP compliance indicator, and non-disableable MCA Edit Log), propagated to every mounted module via `window.FlowVerseBridge` and shown in `/vendor/`.
