# FlowVerse-ERP v35.0 — Identical 7-App Unified & Standalone Deployment Guide (Lenovo Tab P12, Free Tools)

Every app inside **`https://flowverse-erp.pages.dev`** is now built from the **exact same source code** as its standalone website — zero UI changes, zero capability differences, unified FlowVerse-ERP brand theme, single `flowverse-erp` Firebase project, and seamless `🔗 Hub Sync` across any activated combination of apps.

## 1. Upload `flowverse-erp-master-v35.0.zip` to GitHub (`main`)
1. Open **`Flowverse-ERP`** on GitHub (`main` branch) → **Add file** → **Upload files**, upload **`flowverse-erp-master-v35.0.zip`**, and tap **Commit changes**.
2. Open **Actions** and wait for **`Assemble & Publish FlowVerse-ERP`** (which unpacks files, syncs all 9 workflows, deploys unified Firestore rules, builds all 7 real apps, and publishes `live-site`), **`FlowVerse Automated QA Suite`** (`23` Emulator + `20` Playwright tests), and the standalone publishers to finish green.

## 2. Connect All 7 Standalone Websites on Cloudflare Pages (Free, No Credit Card)
For each standalone website below, go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git → `Flowverse-ERP`**, set **Framework preset = None**, **Build command = (blank)**, **Build output directory = `/`**:

| App | Cloudflare Project Name | Standalone URL | Production Branch |
|---|---|---|---|
| **DistributionFlow-ERP** | `distributionflow-erp` | `https://distributionflow-erp.pages.dev` | `distributionflow-live` |
| **RetailFlow POS** | `retailflow-erp` | `https://retailflow-erp.pages.dev` | `retailflow-live` |
| **StockFlow-ERP** | `stockflow-erp` | `https://stockflow-erp.pages.dev` | `stockflow-live` |
| **BuildFlow-ERP** | `buildflow-erp` | `https://buildflow-erp.pages.dev` | `buildflow-live` |
| **RestaurantFlow** | `restaurantflow-erp` | `https://restaurantflow-erp.pages.dev` | `restaurantflow-live` |
| **HRMSFlow** | `hrmsflow` | `https://hrmsflow.pages.dev` | `hrmsflow-live` |
| **CRMSFlow** | `crmsflow` | `https://crmsflow.pages.dev` | `crmsflow-live` |

*(If a standalone workflow didn't trigger automatically on the first ZIP upload, open **Actions → select workflow → Run workflow → main** once to create its `*-live` branch.)*

## 3. Add All 7 Domains in Firebase Authentication (One-Time)
Open **Firebase Console → `flowverse-erp` → Authentication → Settings → Authorized domains → Add domain** and ensure all 8 domains are listed:
1. `flowverse-erp.pages.dev`
2. `distributionflow-erp.pages.dev`
3. `retailflow-erp.pages.dev`
4. `stockflow-erp.pages.dev`
5. `buildflow-erp.pages.dev`
6. `restaurantflow-erp.pages.dev`
7. `hrmsflow.pages.dev`
8. `crmsflow.pages.dev`
