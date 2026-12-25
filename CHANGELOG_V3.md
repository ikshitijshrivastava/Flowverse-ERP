# FlowVerse ERP Master v3 — Single-ZIP Auto-Workflow Sync + Full Hardening

## New in v3
- **Single-ZIP Auto-Workflow Sync (`WORKFLOW_SYNC_PAT`)**: Upload ONE ZIP to `Flowverse-ERP` to automatically update `.github/workflows/*.yml`, `console/*`, `scripts/*`, and `firestore.rules` together—never manually edit YAML in GitHub Web UI again.
- **Workflow Safety Validator (`scripts/validate-workflow-sync.mjs`)**: Validates every staged workflow YAML before committing so a broken or truncated workflow can never brick CI/CD.
- **actions/checkout@v6 Credential Isolation Fix**: Sets `persist-credentials: false` on `actions/checkout@v6` so `GITHUB_TOKEN`'s `$RUNNER_TEMP` extraheader never overrides `WORKFLOW_SYNC_PAT` during workflow sync pushes.
- **Workflow-Only ZIP & Fallback Safety**: Gracefully handles ZIPs containing only `.github/workflows/*` (unzip exit code 11) and safely rolls back `.github/workflows` with `git reset --soft HEAD~1` if `WORKFLOW_SYNC_PAT` is missing or expired.

## All v2 Hardening Included
- Shared `[DEFAULT]` Firebase Auth session in `console/flowverse-guard.js` (true SSO across all 5 apps)
- Atomic Super Admin bootstrap (`existsAfter()` rule in `firestore.rules`)
- Strict `ACTIVE`/`TRIAL` entitlement allowlist (zero URL bypasses)
- Signup race-condition fix, double-tap submit locks, Vendor Console KPI counters
- Fail-closed `scripts/assemble.mjs` + `scripts/verify-flowverse.mjs` pre-deploy gate
- Native Node 24 (`actions/checkout@v6`, `actions/setup-node@v6`) + `firebase-tools@16.0.1`
