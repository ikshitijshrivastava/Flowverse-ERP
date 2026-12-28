# FlowVerse-ERP Master v33.0.0 — HRMSFlow Commercial Indian HRMS

## What’s New in `v33.0.0`
- **Complete 12-Module Indian HRMS (`hrms/`)**: Org Setup & Policies, Employee Management (masked PII subcollection + letters), Recruitment, Attendance/Shifts/OT (day & overnight + offline queue), Leave & Holidays (overlap/holiday/encashment engine), Attendance-Linked Payroll & FnF Settlement, Expenses, Performance & Training, Assets, Employee Self-Service (ESS), Exit Management, Reports & Excel/CSV/PDF Export, and Configurable 15-Act Indian Legal Compliance Register.
- **Zero Hardcoded Statutory Rates**: All PF, ESI, PT, TDS, OT, Gratuity & Labour Code provisions default to `VERIFY_WITH_CA` and are editable with effective date, source notification, verification date & review reminder.
- **Dual-Site Free Hosting**: Mounted inside FlowVerse-ERP at `/hrms/` **and** standalone `dist_hrmsflow/` pipeline for **`https://hrmsflow.pages.dev`** using the exact same `flowverse-erp` Firebase project & Auth.
- **Vendor Console & Standalone Subscription Support**: Added `HRMSFlow` to `FLOWVERSE_APPS`, `HRMSFlow MSME Starter` & `HRMSFlow Commercial Pro` standalone plans, `FlowVerse All-6 Enterprise Suite`, `hr_admin` & `employee` roles, and `self-trial-module`.
- **Automated QA Expansion**: Added `scripts/test-hrmsflow.mjs` (17 unit tests), `EMU-15`–`EMU-18` (18 total Emulator security tests), and `E2E-14`–`E2E-16` (16 total Playwright multi-viewport browser tests).
