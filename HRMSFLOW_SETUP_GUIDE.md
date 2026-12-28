# HRMSFlow — Simple Setup Guide (Lenovo Tab P12, Zero Coding, Free Tools)

## 1. Upload to Existing FlowVerse-ERP GitHub Repository
1. Open your **`Flowverse-ERP`** repository on GitHub (`main` branch).
2. Tap **Add file** → **Upload files**, upload **`flowverse-erp-master-v33.0.zip`**, and tap **Commit changes**.
3. Open **Actions** and wait for these workflows to finish green:
   - **`Assemble & Publish FlowVerse-ERP`** (publishes `/hrms/` at `https://flowverse-erp.pages.dev/hrms/` AND deploys updated Firestore rules to `flowverse-erp` automatically!)
   - **`FlowVerse Automated QA Suite`** (runs **18** Firestore Emulator security tests + **16** Playwright Chromium browser tests)
   - **`Build & Publish Standalone HRMSFlow (hrmsflow.pages.dev)`** (publishes `hrmsflow-live` branch for `hrmsflow.pages.dev`)

## 2. Connect Standalone `https://hrmsflow.pages.dev` on Cloudflare Pages (Free, No Credit Card)
1. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select **`Flowverse-ERP`**.
3. Configure:
   - **Project name:** `hrmsflow` (gives you `https://hrmsflow.pages.dev`)
   - **Production branch:** `hrmsflow-live`
   - **Framework preset:** `None`
   - **Build command:** *(leave blank)*
   - **Build output directory:** `/` *(root of `hrmsflow-live`)*
4. Tap **Save and Deploy**.
5. Open **Firebase Console → `flowverse-erp` → Authentication → Settings → Authorized domains → Add domain**, and add:
   `hrmsflow.pages.dev`

## 3. First-Time Business Owner Setup (2 Minutes)
1. Sign in at `https://flowverse-erp.pages.dev/` (or `https://hrmsflow.pages.dev/`).
2. Start a **14-day HRMSFlow Trial** (or activate **HRMSFlow MSME Starter / Commercial Pro** inside `/vendor/`).
3. Launch **HRMSFlow** — the **Quick 2-Minute Setup** wizard opens automatically. Enter Company Name, Primary State, Establishment Type & Employee Code Prefix.
4. Before running your first live payroll, open **Legal Compliance** (switch to **Growth** or **Enterprise** mode), enter your CA/CS-verified PF, ESI, PT, TDS, OT & Gratuity values with Gazette notification citations, and mark verified rules.
