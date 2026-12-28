# HRMSFlow v33.0.0 — Independent Engineering QA & Commercial Readiness Report

## Honest Commercial Readiness Verdict: **NOT YET CERTIFIED FOR UNSUPERVISED PAYROLL**
Local static, syntax, AST, DOM, and pure-engine checks pass (`100%` of locally executable checks), and full GitHub Actions pipelines are wired for Emulator, Playwright, and live Firestore deployment. **Live CI execution, real CA/CS statutory rate entry, and physical device spot-checks remain `NOT TESTED` until executed on your GitHub/Cloudflare/Lenovo Tab P12 environment.**

## Remaining Honest Limitations to Note
1. **Statutory Rates Require CA/CS Verification**: By design, HRMSFlow does NOT invent or lock hardcoded Indian PF/ESI/PT/TDS/Gratuity/Bonus/Minimum-Wage rates. Employers must configure and verify active notified rates in **Legal Compliance** before locking live payroll.
2. **Employee Directory Salary Visibility**: While Bank A/C, IFSC, PAN & UAN/ESIC are strictly isolated inside `employee_sensitive/{empId}`, `hr_orgs/{orgId}/employees/{empId}` is currently readable by org members for directory lookup; moving salary fields to a restricted `employee_compensation` subcollection is the recommended next hardening phase if employees share direct Firestore access.
3. **Standalone Email Auth Redirect on `hrmsflow.pages.dev`**: Currently redirects unauthenticated visitors through the unified `flowverse-erp` Firebase Auth login guard (`flowverse-guard.js`). Ensure `hrmsflow.pages.dev` is added to **Firebase Authorized Domains**.
4. **No Paid Server-Side PDF/Email Cron**: PDFs render cleanly via browser **Print / Save PDF** (`@media print`), Excel exports via native `.xls` SpreadsheetML, and statutory reminders display in-app (zero paid Cloud Functions or paid SMS/WhatsApp APIs).
