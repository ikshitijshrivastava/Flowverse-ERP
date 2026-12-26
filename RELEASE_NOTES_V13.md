# FlowVerse ERP Master v13.0.0 — Phase 1: Strict Multi-Tenant Isolation, Hub Staff & MCA Audit Trail

## Delivered in Phase 1 (`v13.0.0`)
1. **Strict Per-Tenant Firestore Isolation Across All 5 Modules (`firestore.rules`)**:
   - Closed cross-tenant `bf_users`, `sf_users`, and `rf_users` read/write exposure (strictly `request.auth.uid == uid || isFlowverseAdmin()`).
   - Enforced per-org ownership & membership rules (`isBfOrgMember`, `isSfOrgMember`, `isRfRestaurantMember`, `isRfScopedDocAllowed`) with ZERO trust on user-writable profile docs so Company B can never access or inject into Company A's workspace.
   - Kept AST compact (~166 KB source, grouped flat `rf_*` collections) to stay safely under Firebase's 256 KB source and 250 KB compiled binary limits.
2. **Quota-Enforced Hub Staff & Role Management (`/` → `👥 Team & MCA Audit`)**:
   - Business Owners invite staff (Manager, Billing Operator, Cashier, Storekeeper, Site Engineer, or **CA / Auditor Read-Only**) via cryptographically-validated `FV-XXXX-XXXX` invite codes + 1-tap WhatsApp invite share.
   - Enforces `quotas.maxUsers` set by the Vendor Console, allows per-staff module restrictions (enforced in BOTH `flowverse-guard.js` AND `firestore.rules`), and supports instant 1-tap revocation across all 5 apps.
3. **CA / Auditor Read-Only Compliance Mode (`ca_auditor`)**:
   - Firestore rules (`!isEffectiveStaffReadOnly()`) strictly block writes across all modules while allowing full read + statutory export access; `flowverse-guard.js` shows a clear Read-Only compliance banner inside mounted apps.
4. **MCA Rule 3(1) & Rule 11(g) Non-Disableable Immutable Audit Trail (`flowverse_workspace_audit_logs`)**:
   - Strictly `allow update, delete: if false` (even for Super Admin). Automatically logs business profile edits (with before/after field diffs), staff invites/joins/role changes/revocations, password updates, and CA Audit Pack exports—with 1-tap JSON & CSV archival download.
