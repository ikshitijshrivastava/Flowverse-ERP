# FlowVerse-ERP v36.0 — Non-Coder Upload & Commercial Pilot Launch Guide (Lenovo Tab P12, Free Tools)

1. **Upload One ZIP to GitHub (`main`):** Open `ikshitijshrivastava/Flowverse-ERP` → **Add file** → **Upload files** → choose `flowverse-erp-master-v36.0.zip` → tap **Commit changes**.
2. **Wait for Actions (Automatic, Sequential):**
   - `Assemble & Publish FlowVerse-ERP` unpacks `v36.0`, syncs workflows, deploys updated Firestore rules (`active_sessions` + `sync_events`), builds all 7 real apps, verifies `flowverse-erp.pages.dev` (Step 6), and then dispatches the 7 standalone publishers sequentially (Step 7).
   - `FlowVerse Automated QA Suite` verifies **24/24** Firestore Emulator security tests and **21/21** Playwright browser tests.
3. **Run Your 3-Minute Pilot Check on Tablet + Phone:**
   - Sign in on your Lenovo Tab P12 → pick your **Business Size Preset** → check your **Commercial Pilot Readiness Score** reaches `80%+`.
   - Sign in on a second phone → open **Business Profile → Live Concurrent Devices** (or `🔗 Hub Sync → 👥 Live Devices` inside any app) to see both devices live in real time.
   - Add a Shared Party/Item in Console and watch open apps receive `⚡ Live Sync` immediately; test Airplane Mode on a phone to see **Offline Grace Mode** keep working without locking out.
