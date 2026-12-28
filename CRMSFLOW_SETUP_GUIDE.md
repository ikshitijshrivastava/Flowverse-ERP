# CRMSFlow — Simple Deployment Guide (Lenovo Tab P12, Free Tools, Zero Coding)

## 1. Upload to Existing FlowVerse-ERP GitHub Repository
1. Open **`Flowverse-ERP`** on GitHub (`main` branch).
2. Tap **Add file** → **Upload files**, upload **`flowverse-erp-master-v34.0.zip`**, and tap **Commit changes**.
3. Open **Actions** and confirm all workflows turn green:
   - **`Assemble & Publish FlowVerse-ERP`** (publishes `/crm/` at `https://flowverse-erp.pages.dev/crm/` and deploys updated Firestore rules to `flowverse-erp`)
   - **`FlowVerse Automated QA Suite`** (runs **22** Firestore Emulator security tests + **19** Playwright Chromium browser tests)
   - **`Build & Publish Standalone CRMSFlow (crmsflow.pages.dev)`** (publishes `crmsflow-live` branch for `https://crmsflow.pages.dev`)

## 2. Connect Standalone `https://crmsflow.pages.dev` on Cloudflare Pages (One-Time, Free)
1. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git → `Flowverse-ERP`**.
2. Enter:
   - **Project name:** `crmsflow` (`https://crmsflow.pages.dev`)
   - **Production branch:** `crmsflow-live`
   - **Framework preset:** `None`
   - **Build command:** *(leave blank)*
   - **Build output directory:** `/`
3. Tap **Save and Deploy**.
4. Open **Firebase Console → `flowverse-erp` → Authentication → Settings → Authorized domains → Add domain**, and add:
   `crmsflow.pages.dev`

## 3. Start Using CRMSFlow Immediately (No Setup Friction)
1. Sign in at `https://flowverse-erp.pages.dev/` (or `https://crmsflow.pages.dev/`), start a standalone **14-day CRMSFlow Trial** (or activate **CRMSFlow MSME Starter / Commercial Pro** in `/vendor/`), and launch **CRMSFlow**.
2. Tap **＋ Quick Lead** to add your first enquiry in under 1 minute, schedule a follow-up, drag deals on the **Sales Pipeline**, or generate a GST Quotation PDF.
