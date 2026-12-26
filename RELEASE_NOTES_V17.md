# FlowVerse ERP Master v17.0.0 — RestaurantFlow Commercial Multi-Tenant Parity

## Replaced Single-HTML Prototype With Full Commercial Multi-Tenant RestaurantFlow
1. **Zero-Double-Login FlowVerseBridge Integration (`restaurant/index.html` + `restaurant/restaurant.js`)**:
   - Strictly tenant-isolated under `rf_restaurants/{workspaceUid}/*` (`public_info`, `public_menu`, `tables`, `kots`, `bills`, `qr_orders`, `audit_logs`).
   - Respects CA/Auditor Read-Only mode (`isReadOnly`), `workspaceMode` (`SIMPLE` / `GROWTH` / `ENTERPRISE`), Enterprise Maker-Checker discount approvals, and Period Lock dates automatically.
2. **Complete Daily Restaurant Operations (6 Commercial Workspaces)**:
   - **🪑 Floor & Incoming QR Inbox**: Live floor table statuses, running timers, Takeaway/Delivery quick counters, and 1-tap Accept & Fire KOT for incoming Table QR orders.
   - **🧾 Rapid POS & Indian GST Billing**: Veg/Non-Veg/Egg filters, cooking notes, 5% / 18% / 0% GST (SAC `996331`), packaging charges, Cash / Live Offline UPI QR / Card / Split payment.
   - **👨‍🍳 Live Kitchen Display System (KDS)**: Real-time 1-second SLA timers (`🟢 0–10m`, `🟡 10–20m`, `🔴 20+m` alert), kitchen station filters, `🔥 Start Cooking → ✅ Ready → 🍽️ Served`.
   - **🖨️ Thermal 58mm & 80mm Printer Engine (`restaurant/thermal-print.js`)**: GST receipts with UPI QR, Kitchen KOT tickets, Printable Table QR Tent Cards, and WhatsApp Bill Share.
   - **📋 Menu Studio & Pure Offline QR Engine (`restaurant/qr-svg.js`)**: OpenCV-verified ISO/IEC 18004 offline QR generator, 1-tap 86 Out-of-Stock toggle, ⚡ Seed 12 Indian Starter Dishes, 📚 Import From Shared Hub Masters, and 🔄 Security QR Token Rotation.
   - **📊 Day-Close, GSTR-1 CSV & Offline Sync Queue**: Instant localStorage persistence + auto-flushing offline sync queue, WhatsApp Day-Close summary, GSTR-1 CSV export, and MCA Rule 3(1) immutable audit log.
3. **Zero-SSO-Clobber Public Table QR Guest Menu (`restaurant/qr-menu.html` + `restaurant/qr-menu.js`)**:
   - Guests scan Table QR codes on their phone with zero login wall and **zero `signInAnonymously()` calls** (never logs out owners/staff testing QR links on their tablet!).
   - Firestore rules validate `qrToken`, `qrOrderingEnabled == true`, `status == 'NEW'`, and `1..40` items while keeping all kitchen/bill/revenue data strictly private to restaurant members.
