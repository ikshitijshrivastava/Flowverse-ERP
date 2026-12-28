# HRMSFlow — Backup, Portability & Instant Rollback

## 1. Checksum-Verified Backups (In-App)
- Open **HRMSFlow → Org Setup, Sync & Backup → ⬇ Download Full Backup (JSON)**.
- Saves all HR collections plus a SHA-256 checksum (`HRMSFLOW_BACKUP_V33`).
- Restore verifies the SHA-256 checksum before merging records safely without deleting immutable `audit_logs` or `payroll_runs`.

## 2. Instant Rollback (< 60 Seconds)
- **Frontend (`flowverse-erp.pages.dev` or `hrmsflow.pages.dev`):** Open **Cloudflare Dashboard → Workers & Pages → project → Deployments → `...` → Rollback to this deployment**.
- **Rules & Code:** Re-upload `flowverse-erp-master-v32.6.zip` (prior green release) to GitHub `main` and let `Assemble & Publish FlowVerse-ERP` redeploy automatically.
- All existing data inside `hr_orgs/{orgId}` stays untouched during rollback.
