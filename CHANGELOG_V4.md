# FlowVerse ERP Master v4 — Workflow Line 214 Fix & Hardened YAML+Bash Validator

## Fixed in v4
1. **Fixed `.github/workflows/assemble-flowverse.yml` Line 214 YAML Syntax Error**: Replaced escape-prone `printf '...\n'` with clean `echo '{"firestore":{"rules":"firestore.rules"}}' > firebase.json` so no stray newline can ever break YAML block indentation.
2. **Upgraded `scripts/validate-workflow-sync.mjs` (Permanent Guard)**: Now checks every YAML `run: |` block scalar for broken indentation AND runs `bash -n` on every extracted shell block before committing any workflow file from a ZIP.
3. **Improved `WORKFLOW_SYNC_PAT` Failure Diagnostics**: Captures and token-sanitizes git push errors instead of hiding them, making future troubleshooting instant.
4. **Verified Byte-for-Byte Consistency**: Every `run: |` block passes `bash -n` with 0 errors and 0 YAML indentation defects.
