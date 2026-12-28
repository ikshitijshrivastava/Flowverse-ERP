# HRMSFlow — Database Schema & Zero-Downtime Migration (`flowverse-erp`)

All data lives under **`hr_orgs/{workspaceUid}`** inside your existing **`flowverse-erp`** Firestore database — zero collision with `bf_orgs`, `sf_orgs`, `df_orgs`, `rt_orgs`, `rf_restaurants`, or legacy `tenants/`.

| Collection Path | Purpose | Access Policy |
|---|---|---|
| `hr_orgs/{orgId}` | Tenant settings, company profile, `complianceConfig` | Org members read; Owner/Manager/HR Admin write |
| `hr_orgs/{orgId}/branches` | Branch locations & state codes | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/departments` | Departments | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/designations` | Designations / titles | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/shifts` | Shift timings, grace minutes & break rules | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/holidays` | Branch/state holiday calendar | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/policies` | Editable HR & DPDP policy templates | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/compliance_rules` | 15-Act Indian Legal Compliance Register | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/employees` | Core employee directory, salary structure & leave balances | Org members read; HR Mgr create/delete; employee updates own `phone`/`emergencyContact`/`address` only |
| `hr_orgs/{orgId}/employee_sensitive` | Bank A/C, IFSC, PAN, UAN/ESIC (protected PII) | **HR Mgr OR matching `linkedEmail` only** |
| `hr_orgs/{orgId}/attendance` | Daily punches, late, early, OT, corrections | Org members read/punch; HR Mgr approves |
| `hr_orgs/{orgId}/leaves` | Leave applications & approvals | Org members create `PENDING`; HR Mgr approves |
| `hr_orgs/{orgId}/payroll_runs` | Monthly payroll registers | Org members read; **Owner/Manager create only; update/delete blocked (immutable)** |
| `hr_orgs/{orgId}/payroll_ledgers` | Immutable financial payroll ledger | Non-employee org members read; **Owner/Manager create only; immutable** |
| `hr_orgs/{orgId}/fnf_settlements` | Full & Final settlement records | Non-employee org members read; **Owner/Manager create only; immutable** |
| `hr_orgs/{orgId}/expenses` | Employee expense claims & payments | Org members create `PENDING`; HR Mgr approves/pays |
| `hr_orgs/{orgId}/vacancies`, `applicants` | Recruitment tracking | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/reviews`, `trainings` | Performance & skill records | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/assets` | Asset allocation & return history | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/exits` | Resignation & separation workflow | Org members create `OPEN`; HR Mgr completes |
| `hr_orgs/{orgId}/announcements` | Company announcements | Org members read; HR Mgr write |
| `hr_orgs/{orgId}/audit_logs` | Immutable HR audit trail | Non-employee read; non-RO create; **immutable** |

## Migration Strategy
- Zero changes to existing tenant data (`bf_orgs`, `sf_orgs`, `df_orgs`, `rt_orgs`, `rf_restaurants`).
- Existing `flowverse_customers` documents work seamlessly without migration; adding `hrms` to `enabledApps` activates HRMSFlow immediately.
- Optional CSV employee import accepts standard spreadsheets (`Name,Phone,Email,Branch,Department,Designation,DateOfJoining,PayType,BasicOrDailyRate,HRA,SpecialAllowance,WorkState`).
