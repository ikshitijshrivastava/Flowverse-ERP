# CRMSFlow — Backup, Portability & Instant Rollback

## 1. Checksum-Verified Backups & DPDP Data Portability
- **Full Tenant Backup:** **CRMSFlow → DPDP, Sync & Backup → ⬇ Download Full CRM Backup** (`CRMSFLOW_BACKUP_V34` with SHA-256 checksum). Restore verifies integrity and merges safely without wiping immutable `audit_logs`, `consent_logs`, or `comm_logs`.
- **Single-Customer DPDP Export & Redaction:** Every customer row provides 1-tap **DPDP Export** (customer profile + communications + quotations + tickets JSON) and Manager/Owner-only **Redact** (anonymizes personal fields while preserving immutable audit/GST references).

## 2. Instant Rollback (< 60 Seconds)
- **Cloudflare Pages (`flowverse-erp.pages.dev` or `crmsflow.pages.dev`):** Open **Deployments → `...` → Rollback to this deployment**.
- **Repository & Rules:** Re-upload `flowverse-erp-master-v33.0.zip` to GitHub `main`. Existing `cr_orgs` records stay safely intact.
