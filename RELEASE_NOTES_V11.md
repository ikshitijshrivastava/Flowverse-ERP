# FlowVerse ERP Master v11.0.0 — Zero-Error, Zero-Warning All-5-App `UNIFIED_SSO_LIVE`

## All 5 Defects Found & Permanently Fixed in v11
1. **Fixed `/build/` and `/stock/` False-Positive Atomic Abort (`scripts/unify-child-repos.mjs` + `scripts/verify-live-flowverse.mjs`)**:
   - In v10, `configRewrites=1` succeeded for both `BuildFlow-ERP` and `StockFlow-ERP`, but naive `body.includes(oldPid)` aborted because non-config text/URLs or dev files still mentioned `buildflow-erp-2caa6` / `stockflow-d27fe`.
   - v11 now rewrites standalone Firebase hostnames & console links too, and verifies **active `projectId: "<oldPid>"` config bindings** (both pre-write and in Step 6 Live Edge QA) — turning `/build/` and `/stock/` green `UNIFIED_SSO_LIVE` alongside `/distribution/`, `/retail/`, and `/restaurant/`.
2. **Stopped Leaking Internal Child Repo Files Into `dist_site/` (`scripts/assemble.mjs`)**:
   - Excluded `firebase/`, `rules/`, `build.js`, `MANIFEST.sha256`, `.nojekyll`, and `*.example` / `*.sha256` from static mounts so child security rules and build scripts are never published publicly.
3. **Eliminated Tier-1 Compilation Warning Noise (`firestore.rules` + `.github/workflows/assemble-flowverse.yml`)**:
   - Built compact, zero-trust FlowVerse-entitled `bf_*` (BuildFlow) and `sf_*` (StockFlow) rules directly into the single deterministic `firestore.rules` (~157.5 KB total, well below Firebase's 256 KB source and 250 KB compiled limits) for 0 warnings and faster CI/CD.
4. **Hardened `localStorage.clear()` Isolation (`console/flowverse-storage-scope.js`)**:
   - Wrapped `Storage.prototype.clear` so clearing local data in `/build/`, `/stock/`, or `/restaurant/` only clears that module's own namespaced keys and never wipes another module or FlowVerse session state.
5. **Blocked Anonymous Guest Leakage Into Customer/Vendor Consoles (`console/app.js`, `vendor/vendor.js`, `console/flowverse-guard.js`)**:
   - Explicitly ignores `user.isAnonymous` sessions on `/` and `/vendor/` so RestaurantFlow QR guests can never auto-create empty `PENDING` customer documents in `flowverse_customers`.
