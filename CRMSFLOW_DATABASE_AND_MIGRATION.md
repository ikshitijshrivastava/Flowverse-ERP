# CRMSFlow — Database Structure & Zero-Downtime Migration (`flowverse-erp`)

All CRMSFlow records are strictly tenant-isolated under **`cr_orgs/{workspaceUid}`** on your existing **`flowverse-erp`** Firestore project — zero impact on `bf_orgs`, `sf_orgs`, `df_orgs`, `rt_orgs`, `rf_restaurants`, `hr_orgs`, or legacy `tenants/`.

| Collection Path | Purpose | Security Policy |
|---|---|---|
| `cr_orgs/{orgId}` | CRM settings (approval threshold, DPDP retention months, seller state code, integration flags) | Org members read; Owner/Manager write |
| `cr_orgs/{orgId}/customers` | Canonical B2B/B2C/Service customer master (`cust_gst_*` / `cust_ph_*` / `cust_em_*`), DPDP consent flags | Org members read; CRM ops create/update; **Owner/Manager delete only** |
| `cr_orgs/{orgId}/leads` | Quick leads, scoring, ageing, source, lost reasons, conversion links | Org members read; CRM ops create/update; Owner/Manager delete |
| `cr_orgs/{orgId}/opportunities` | Sales pipeline deals, stages, probabilities, expected close dates | Org members read; CRM ops create/update; Owner/Manager delete |
| `cr_orgs/{orgId}/tasks` | Follow-ups, visits, calls, recurring reminders & escalations | Org members read; CRM ops create/update; Owner/Manager delete |
| `cr_orgs/{orgId}/quotations` | GST quotations (CGST/SGST/IGST), revisions, PDF data, approvals | Org members read; Sales Rep creates/edits drafts (cannot self-approve); **Owner/Manager approves**; Support blocked |
| `cr_orgs/{orgId}/orders_ref` | Idempotent quotation-to-order handoff references (`crm_so_{quoteId}`) | Org members read; CRM ops create (idempotency-checked); **Owner/Manager update; delete blocked** |
| `cr_orgs/{orgId}/tickets` | Customer complaints, priority SLAs (4h/12h/24h/48h), escalations | Org members read; CRM ops & Support manage |
| `cr_orgs/{orgId}/campaigns`, `targets`, `territories`, `templates`, `stages` | Consent-filtered campaigns & sales team targets/commissions | Org members read; **Owner/Manager write only** |
| `cr_orgs/{orgId}/comm_logs`, `consent_logs`, `audit_logs` | Immutable communication, DPDP consent & audit trails | Org members read; non-RO ops create; **update/delete permanently blocked** |

## Zero-Downtime Migration
- Existing customer accounts need no schema migration; enabling `crm` in `enabledApps` activates CRMSFlow immediately.
- Existing leads/customers can be imported via RFC-4180 CSV templates (canonical customer IDs prevent duplicates automatically).
