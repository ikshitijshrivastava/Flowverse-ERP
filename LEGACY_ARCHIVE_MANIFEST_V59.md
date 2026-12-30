# FlowVerse-ERP v59.0 — Track T6 Legacy Cleanup & Archive Manifest

## 1. Retired Dead Prototype UI Files (14 Files · 638,790 Bytes Reclaimed)
These prototype UI shells were superseded by the embedded commercial apps (`apps/buildflow`, `apps/stockflow`, `apps/restaurantflow`, and Vite `apps/distributionflow`) and are now permanently removed from the active repository:
- `build/index.html`, `build/build.js`, `build/build.css`
- `stock/index.html`, `stock/stock.js`, `stock/stock.css`
- `distribution/index.html`, `distribution/dms.js`, `distribution/dms.css`
- `retail/index.html`, `retail/pos.js`, `retail/pos.css`
- `restaurant/index.html`, `restaurant/restaurant.js`

## 2. Retained Active Companion Engines & Public QR-Menu Assets (14 Files)
Retained cleanly because they power live `/restaurant/qr-menu.html`, thermal printing, and automated Node unit test suites:
- `stock/stock-engine.js`, `stock/integrations.js`
- `build/build-engine.js`
- `distribution/dms-engine.js`, `distribution/dms-integrations.js`
- `retail/retail-engine.js`, `retail/barcode-scanner.js`
- `restaurant/gst-engine.js`, `restaurant/offline-sync.js`, `restaurant/qr-menu.html`, `restaurant/qr-menu.js`, `restaurant/qr-svg.js`, `restaurant/thermal-print.js`, `restaurant/restaurant.css`
