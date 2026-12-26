# FlowVerse ERP Master v15.0.0 — Phase 4 & Phase 5: Shared Hub Masters, Offline Health & Spark Telemetry

## Delivered in v15.0.0
1. **Unified Shared Business Masters (`/` → `📚 Shared Masters` + `console/shared-masters.js`)**:
   - Enter **Branches & Godowns** (bounded by `quotas.maxBranches` & `quotas.maxGstins` with Indian GSTIN auto-state fill), **Chart of Parties** (Customers/Suppliers with GSTIN, credit limits & payment terms), and **Shared Items / HSN / GST Rate Catalogue** (0/5/12/18/28% slabs, validated 4–8 digit HSN/SAC) once at the FlowVerse Hub.
   - Automatically cached in `localStorage` and exposed to all 5 mounted modules via `window.FlowVerseBridge.masters` and `window.FlowVerseBridge.getMasters()`.
   - Strictly tenant-isolated in `firestore.rules` (`masterCol in ['branches', 'parties', 'items']`), Read-Only for `ca_auditor` staff, with CSV exports and MCA Rule 3(1) audit logging.
2. **Offline Sync & Backup Health Dot Across All 5 Modules (`console/flowverse-guard.js` v15)**:
   - Live status dot right on the floating **⚡ FlowVerse** button (`🟢 Online · Synced & Safe`, `🟠 Online · Backup Due`, `🔴 Offline · Local Cache`) updating automatically on online/offline transitions.
   - Built-in **⬇ Download Local Safety Backup** button inside every module's switcher menu AND **⬇ Download Full Workspace Backup (JSON)** inside `/` → **Business Profile & Safety** (zero cloud cost, saves straight to your Lenovo Tab P12).
3. **Firebase Spark Quota & Usage Telemetry Dashboard (`/vendor/` → `📡 Spark Telemetry`)**:
   - Lightweight, 15-minute debounced telemetry (`flowverse_telemetry/{workspaceUid}`) tracks estimated daily reads/writes vs. Spark's free 50K/20K/1,024 MB limits with automatic **70% Watch** and **90% Critical** banners.
   - Includes a **Zero-Cost Spark Runway Estimator** and per-business quota/masters/backup health cards with instant filters (`Backup Overdue >7d`, `Near Quota ≥80%`).
