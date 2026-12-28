# FlowVerse-ERP Master v40.0.0 — "Voice-First Quick Actions, 1-Tap GST Filing Pack & Customer Self-Service Renewal Portal"

## What's New in `v40.0.0` (Phase 40)
1. **1-Tap Consolidated Monthly GST Filing Pack (`console/gst-filing-pack.js` + `#panel-gst-filing-pack`):**
   - Zero-CDN pure-JS PKZIP builder (IEEE CRC-32 + STORE) works offline on Lenovo Tab P12 & phones.
   - Consolidates monthly outward GST sales across active apps (`DistributionFlow`, `RetailFlow POS`, `StockFlow`, `BuildFlow`, `RestaurantFlow`) plus inward FlowVerse subscription ITC (`flowverse_invoices`) into one downloadable `FlowVerse-GST-Filing-Pack-YYYY-MM.zip` containing `GSTR1_B2B`, `GSTR1_B2CS`, `GSTR1_HSN`, `GSTR3B_Summary`, `IMS_2026_Checklist`, and bilingual English + Hindi `README_CA_FILING_NOTES.txt`.
2. **Devanagari Hinglish Voice-First Quick Actions (`console/flowverse-voice-actions.js` + `#modal-voice-actions`):**
   - Web Speech API (`hi-IN` & `en-IN`) + typed command box + 12 1-tap Devanagari Hinglish shortcut chips (`रिटेल बिलिंग खोलो`, `गोदाम / स्टॉक खोलो`, `तनख़्वाह / HRMS`, `जीएसटी पैक डाउनलोड`, `प्लान रिन्यू / UPI`, etc.).
   - Accessible via **`🎤 बोलें / Voice`** in Customer Console's breadcrumb bar and **`🎤 बोलें`** inside all 7 apps (`#fv-app-path-bar`).
3. **Customer Self-Service UPI QR Renewal Portal (`#panel-self-renewal-portal` + `console/qr-svg.js`):**
   - Live Monthly / Annual (2 months free) GST calculator + zero-CDN inline SVG UPI QR code (`upi://pay?...`) + Android 1-tap **`📲 Pay via UPI App`** deep link.
   - Customers enter their 12-digit UPI UTR reference and submit a `SELF_RENEWAL_UPI` request directly into `flowverse_upgrade_requests` (zero `firestore.rules` changes), plus a 1-tap **`💬 Send UTR on WhatsApp`** confirmation button.
4. **Expanded Automated QA:** Added 3 new Customer Console unit suites (`21/21` Customer QA) and Playwright **`E2E-25`** (`24` Emulator + `25` Playwright browser tests).
