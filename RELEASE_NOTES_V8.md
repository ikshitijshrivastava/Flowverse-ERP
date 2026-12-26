# FlowVerse ERP Master v8.0.0 — Zero-ZIP Direct GitHub Unification & Deep Repo X-Ray

## Built for Zero Child-Repo ZIP Uploads
1. **Direct-from-GitHub Repo X-Ray (`scripts/unify-child-repos.mjs`)**: Automatically inspects `BuildFlow-ERP`, `StockFlow`, and `RestaurantFlow-` straight from GitHub Actions (`ikshitijshrivastava/*`) on every run—extracting build stack, Firebase SDK type (`compat`/`modular`), `projectId`, Auth methods, every Firestore collection used, child `firestore.rules` size, and exact collection collisions with `DistributionFlow-ERP-` + FlowVerse hub rules.
2. **Safe Atomic Zero-Collision Auto-Unifier (`flowverse-unify.config.json`)**:
   - Any child app with **zero collection collisions** and valid child rules fitting under Firebase's 256 KB ruleset cap automatically has its helper functions namespaced (`bf_`, `sf_`, `rf_`), catch-all stripped, rules compiled & deployed to `flowverse-erp`, and its mounted `firebaseConfig` rewritten to `flowverse-erp` (without ever modifying the standalone child repo!).
   - If a child app has collection collisions (e.g., shares `/tenants/`) or merged rules fail compilation, it automatically falls back to proven base rules and keeps that child app safely operational in `GUARDED_STANDALONE` mode with zero `PERMISSION_DENIED` downtime.
3. **One-Tap Repo X-Ray Viewer in `/vendor/` → `✅ QA & Go-Live`**:
   - Displays full GitHub X-Ray cards for `BuildFlow-ERP`, `StockFlow`, and `RestaurantFlow-` right on your Lenovo Tab P12.
   - Includes **📋 Copy Repo X-Ray Summary** and **⬇ Download X-Ray JSON** so you can paste the compact summary straight into chat whenever a colliding repo needs a surgical collection-prefix unification patch—zero ZIP downloads or uploads needed!
