import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf-8')) as { version?: string };
const appVersion = pkg.version || '0.0.0';
const istNow = new Date(Date.now() + 330 * 60 * 1000);
const buildDate = `${istNow.getUTCFullYear()}-${String(istNow.getUTCMonth() + 1).padStart(2, '0')}-${String(istNow.getUTCDate()).padStart(2, '0')}`;
const rawSha = process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || '';
const buildId = (rawSha ? rawSha.slice(0, 7) : `b${buildDate.replace(/-/g, '').slice(2)}`).toLowerCase();
const isDemoOrPracticeBuild =
  process.env.VITE_DEMO_BUILD === 'true' ||
  process.env.VITE_PRACTICE_BUILD === 'true' ||
  process.env.NODE_ENV === 'test';
const rawProductMode = (process.env.VITE_PRODUCT_MODE || 'suite').trim().toLowerCase();
const productBuildMode: 'suite' | 'distributionflow' | 'retailflow' =
  rawProductMode === 'retailflow' || rawProductMode === 'distributionflow' ? rawProductMode : 'suite';
const isRetailFlowSite = productBuildMode === 'retailflow';
const isDistributionFlowOnlySite = productBuildMode === 'distributionflow';
const retailFlowPublicUrl = (process.env.VITE_RETAILFLOW_SITE_URL || 'https://retailflow-erp.pages.dev').replace(/\/+$/, '');

// Heavy or non-cashier lazy chunks excluded from RetailFlow cashier pre-cache (remain lazy on demand!)
const RETAILFLOW_PRECACHE_IGNORE_SUBSTRINGS = [
  'tesseract',
  'jspdf',
  'vendor-console',
  'zxing',
  'html2canvas',
  'jsQR',
  'purify',
  'firebase-firestore',
  'storageService',
  'storageVendorRetailService',
  'RetailPurchaseScanPanel',
  'RetailBankReconPanel',
  'RetailOffersLoyaltyPanel',
  'RetailOrderDeskPanel',
  'RetailHomeDeliveryPanel',
  'RetailPurchasesPanel',
  'RetailStockControlPanel',
  'RetailMultiOutletPanel',
  'RetailDistributorLinkPanel',
  'B2bConnectionsHub',
  'DistributorTradeCatalogPanel',
  'RetailerBuyFromDistributorPanel',
  'DistributorB2bOrdersPanel',
  'RetailerB2bOrdersPanel',
  'B2bInvoicingReconciliationPanel',
  'B2bClaimsAndBiPanel',
  'B2bDemoNetworkSandboxPanel',
  'B2bCloudSyncStatusBanner',
  'b2bConcurrencyControlEngine',
  'b2bLiveCommitGuard',
  'b2bDocumentsAndWhatsappEngine',
  'b2bKycOnboardingEngine',
  'B2bKycOnboardingModal',
  'B2bHistoricalRequestsPanel',
  'B2bTradeHubPanel',
  'b2bMarketplaceDocsEngine',
  'B2bMarketplaceDocsPanel',
  'b2bSparkAndVendorQuotaEngine',
  'VendorPanStorageBillingPanel',
  'vendorCommercialCommandEngine',
  'VendorCommercialCommandPanel',
  'b2bCheckoutBatchEngine',
  'B2bCheckoutBatchSummaryCard',
  'b2bWorkflowEnhancementsEngine',
  'B2bInvitesAndKycRepoPanel',
  'B2bBooksApprovalPanel',
  'b2bDemoNetworkEngine',
  'b2bDemoProductCatalogData',
  'storageB2bCommerceService',
  'RetailReportsPanel',
  'RetailHardeningPanel',
  'RetailUsabilityTestKitPanel',
  'RetailDemoDataPackPanel',
  'BarcodeScannerModal',
  'EInvoiceQrScannerModal',
  'demo-player.html'
];

// Modules excluded at build-time from RetailFlow-only builds (DistributionFlow + Vendor Console)
const EXCLUDED_IN_RETAILFLOW_BUILD = [
  '/src/App',
  '/src/components/AppWorkspaceViews',
  '/src/components/GstBillingPanel',
  '/src/components/StepBillingWizard',
  '/src/components/SfaDeliveryPanel',
  '/src/components/FieldForceProductivityModules',
  '/src/components/PrincipalBiPanel',
  '/src/components/PrincipalClaimsModule',
  '/src/components/ProcurementCollectionsPanels',
  '/src/components/SalesOrderPortalPanel',
  '/src/components/SupplierPayablesPanel',
  '/src/components/SchemesAndTransferPanel',
  '/src/components/ErpIntegrationPanel',
  '/src/components/OwnerConsolePanel',
  '/src/components/VendorSuiteControlsPanel',
  '/src/components/VendorPlanDesignerPro',
  '/src/components/VendorReleaseControlsHub',
  '/src/components/VendorOrgModules',
  '/src/components/VendorHomeAndHealthView',
  '/src/components/VendorCommercialCommandPanel',
  '/src/components/VendorCustomer360Modal',
  '/src/components/VendorActionWizardsModal',
  '/src/components/VendorSupportAndFairUseTools',
  '/src/lib/vendorRedesignEngine',
  '/src/components/VendorTenantsDetailSection',
  '/src/components/VendorPlansAndQuotesSection',
  '/src/components/VendorLicensesAndBillingSection',
  '/src/components/VendorPlatformSettingsForm',
  '/src/components/VendorPilotDashboardPanel',
  '/src/lib/vendorSystemHealthEngine',
  '/src/components/VendorEnvironmentBanner',
  '/src/components/VendorSafeConfirmModal',
  '/src/components/VendorSystemHealthAndAuditPanel',
  '/src/components/VendorPilotOpsMonitorPanel',
  '/src/components/reports/ReportsHubPanel',
  '/src/components/reports/CustomReportBuilder'
];

// Modules excluded at build-time from DistributionFlow-only builds (RetailFlow POS)
const EXCLUDED_IN_DISTRIBUTIONFLOW_BUILD = [
  '/src/RetailFlowCashierApp',
  '/src/components/RetailFlowWorkspacePanel',
  '/src/components/retail/'
];

function classifyOfflineCashierAsset(url: string): string {
  const low = url.toLowerCase();
  if (low.endsWith('.css')) return 'style';
  if (low.includes('worker') || low.includes('searchindex')) return 'worker';
  if (low.includes('dayclose')) return 'dayclose';
  if (low.includes('till') || low.includes('pin')) return 'till';
  if (low.includes('return')) return 'returns';
  if (low.includes('receipt')) return 'receipt';
  if (low.includes('sync') || low.includes('indexeddb') || low.includes('audit')) return 'sync';
  if (low.includes('i18n') || low.includes('retailflowconfig')) return 'i18n';
  if (low.includes('poscounter') || low.includes('workspace')) return 'counter';
  if (low.endsWith('.html') || low.includes('index-') || low.includes('cashierapp') || low.includes('react-core') || low.includes('boot-core')) return 'shell';
  return 'asset';
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILD_DATE__: JSON.stringify(buildDate),
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __APP_DEMO_BUILD__: JSON.stringify(isDemoOrPracticeBuild),
    __PRODUCT_BUILD_MODE__: JSON.stringify(productBuildMode)
  },
  build: {
    rollupOptions: {
      output: {
        // Phase 58, 61 & 62: Pin tiny boot-shared modules BEFORE vendor-console so Vite 8 / Rolldown never pulls
        // boot dependencies into vendor-console, and let dynamic import() split jspdf/tesseract/zxing/fflate naturally!
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/')
          ) {
            return 'react-core';
          }
          if (norm.includes('node_modules/lucide-react/')) {
            return 'ui-icons';
          }
          if (
            norm.includes('vite/preload-helper') ||
            norm.includes('vite/modulepreload-polyfill') ||
            norm.includes('commonjsHelpers') ||
            norm.endsWith('/package.json') ||
            norm.includes('/src/lib/appVersion.ts') ||
            norm.includes('/src/lib/istDate.ts') ||
            norm.includes('/src/lib/vendorUrlGuard.ts') ||
            norm.includes('/src/lib/errorLogEngine.ts') ||
            norm.includes('/src/lib/bootCacheEngine.ts') ||
            norm.includes('/src/lib/productBuildMode.ts') ||
            norm.includes('/src/lib/demoUrlLight.ts') ||
            norm.includes('/src/lib/swUpdateManager.ts')
          ) {
            return 'boot-core';
          }
          if (
            norm.includes('/src/lib/siteConfig.ts') ||
            norm.includes('/src/lib/entitlementsEngine.ts') ||
            norm.includes('/src/lib/saasEngine.ts') ||
            norm.includes('/src/lib/productCatalogue.ts') ||
            norm.includes('/src/lib/ownerConsoleEngine.ts') ||
            norm.includes('/src/lib/uiTextDictionary.ts')
          ) {
            return 'shared-core';
          }
          if (norm.includes('@firebase/firestore') || norm.includes('firebase/firestore')) {
            return 'firebase-firestore';
          }
          if (norm.includes('node_modules/firebase') || norm.includes('node_modules/@firebase')) {
            return 'firebase-auth';
          }
          if (
            norm.includes('/OwnerConsolePanel') ||
            norm.includes('/VendorOrgModules') ||
            norm.includes('/VendorPlanDesignerPro') ||
            norm.includes('/VendorReleaseControlsHub') ||
            norm.includes('/VendorDocumentPreviewModal') ||
            norm.includes('/vendorConsoleEngine') ||
            norm.includes('/vendorUpgradeEngine') ||
            norm.includes('/vendorSuiteEngine') ||
            norm.includes('/vendorCommercialCommandEngine') ||
            norm.includes('/VendorCommercialCommandPanel') ||
            norm.includes('/VendorSuite') ||
            norm.includes('/VendorHomeAndHealthView') ||
            norm.includes('/VendorCustomer360Modal') ||
            norm.includes('/VendorActionWizardsModal') ||
            norm.includes('/VendorSupportAndFairUseTools') ||
            norm.includes('/vendorRedesignEngine') ||
            norm.includes('/VendorTenantsDetailSection') ||
            norm.includes('/VendorPlansAndQuotesSection') ||
            norm.includes('/VendorLicensesAndBillingSection') ||
            norm.includes('/VendorPlatformSettingsForm') ||
            norm.includes('/VendorPilotDashboardPanel') ||
            norm.includes('/vendorSystemHealthEngine') ||
            norm.includes('/VendorEnvironmentBanner') ||
            norm.includes('/VendorSafeConfirmModal') ||
            norm.includes('/VendorSystemHealthAndAuditPanel') ||
            norm.includes('/VendorPilotOpsMonitorPanel')
          ) {
            return 'vendor-console';
          }
          return undefined;
        }
      }
    }
  },
  plugins: [
    react(),
    {
      name: 'product-mode-isolation',
      enforce: 'pre',
      resolveId(source, importer) {
        if (productBuildMode === 'suite' || process.env.NODE_ENV === 'test' || !importer) return null;
        if (!source.startsWith('.')) return null;
        const resolved = resolve(importer, '..', source).replace(/\\/g, '/');
        if (isRetailFlowSite && EXCLUDED_IN_RETAILFLOW_BUILD.some((p) => resolved.includes(p))) {
          return `\0excluded-product-stub:${resolved}`;
        }
        if (isDistributionFlowOnlySite && EXCLUDED_IN_DISTRIBUTIONFLOW_BUILD.some((p) => resolved.includes(p))) {
          return `\0excluded-product-stub:${resolved}`;
        }
        return null;
      },
      load(id) {
        if (!id.startsWith('\0excluded-product-stub:')) return null;
        return 'export default function ExcludedStub() { return null; }\nexport const RetailFlowWorkspacePanel = () => null;\nexport const RetailReportsPanel = () => null;\nexport const OwnerConsolePanel = () => null;\n';
      }
    },
    {
      name: 'product-site-branding-and-offline-manifest',
      transformIndexHtml(html) {
        if (!isRetailFlowSite) return html;
        return html
          .replace(/<title>.*?<\/title>/, '<title>RetailFlow-ERP — Fast Offline-First Indian Retail ERP</title>')
          .replace(/content="#0f172a"/g, 'content="#0B1120"')
          .replace(/href="\/pwa-192x192\.png"/g, 'href="/retailflow-192x192.png"')
          .replace(/href="\/apple-touch-icon\.png"/g, 'href="/retailflow-apple-touch-icon.png"');
      },
      closeBundle() {
        const distDir = resolve(import.meta.dirname, 'dist');
        if (!existsSync(distDir)) return;

        // 1. Cloudflare Pages SPA fallback & pay.html/shop.html hosting split
        if (isDistributionFlowOnlySite) {
          for (const fname of ['pay.html', 'shop.html']) {
            const p = resolve(distDir, fname);
            if (existsSync(p)) rmSync(p, { force: true });
          }
          writeFileSync(
            resolve(distDir, '_redirects'),
            `/pay.html ${retailFlowPublicUrl}/pay.html 301\n/shop.html ${retailFlowPublicUrl}/shop.html 301\n/* /index.html 200\n`,
            'utf-8'
          );
        } else {
          writeFileSync(resolve(distDir, '_redirects'), '/* /index.html 200\n', 'utf-8');
        }

        // 2. Phase 62: Emit dist/offline-cashier-manifest.json with every required cashier script, worker & style!
        const assetsDir = resolve(distDir, 'assets');
        const entries: Array<{ url: string; rawBytes: number; gzipBytes: number; category: string }> = [];
        const addFile = (relUrl: string, fullPath: string) => {
          if (!existsSync(fullPath)) return;
          const buf = readFileSync(fullPath);
          entries.push({
            url: relUrl,
            rawBytes: buf.length,
            gzipBytes: gzipSync(buf, { level: 9 }).length,
            category: classifyOfflineCashierAsset(relUrl)
          });
        };

        addFile('/index.html', resolve(distDir, 'index.html'));
        addFile('/manifest.webmanifest', resolve(distDir, 'manifest.webmanifest'));
        if (isRetailFlowSite) {
          addFile('/retailflow-192x192.png', resolve(distDir, 'retailflow-192x192.png'));
          addFile('/retailflow-512x512.png', resolve(distDir, 'retailflow-512x512.png'));
          addFile('/retailflow-logo.svg', resolve(distDir, 'retailflow-logo.svg'));
        }

        if (existsSync(assetsDir)) {
          for (const fname of readdirSync(assetsDir).sort()) {
            if (!fname.endsWith('.js') && !fname.endsWith('.css')) continue;
            const low = fname.toLowerCase();
            if (RETAILFLOW_PRECACHE_IGNORE_SUBSTRINGS.some((ig) => low.includes(ig.toLowerCase()))) continue;
            // In Suite/DistributionFlow mode, include core shell + cashier chunks; in RetailFlow mode, include all non-ignored cashier assets!
            const includeInCashierCache =
              isRetailFlowSite ||
              fname.endsWith('.css') ||
              fname.startsWith('index-') ||
              fname.startsWith('react-core-') ||
              fname.startsWith('ui-icons-') ||
              fname.startsWith('boot-core-') ||
              fname.startsWith('firebase-auth-') ||
              low.includes('retailflow') ||
              low.includes('retailpos') ||
              low.includes('retaildayclose') ||
              low.includes('retailtill') ||
              low.includes('retailatomic') ||
              low.includes('searchindex');
            if (includeInCashierCache) {
              addFile(`/assets/${fname}`, resolve(assetsDir, fname));
            }
          }
        }

        const totalRawBytes = entries.reduce((s, e) => s + e.rawBytes, 0);
        const totalGzipBytes = entries.reduce((s, e) => s + e.gzipBytes, 0);
        const manifest = {
          schema: 'RETAILFLOW_OFFLINE_MANIFEST_V62',
          appVersion,
          buildMode: productBuildMode,
          generatedAtIst: `${buildDate}T00:00:00+05:30`,
          assetCount: entries.length,
          totalRawBytes,
          totalGzipBytes,
          urls: entries.map((e) => e.url),
          assets: entries
        };
        writeFileSync(resolve(distDir, 'offline-cashier-manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
      }
    },
    VitePWA({
      registerType: 'prompt',
      includeAssets: isRetailFlowSite
        ? ['retailflow-192x192.png', 'retailflow-512x512.png', 'retailflow-apple-touch-icon.png', 'retailflow-logo.svg']
        : ['pwa-192x192.png', 'pwa-512x512.png', 'apple-touch-icon.png'],
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/demo-player\.html/i, /^\/pay\.html/i, /^\/shop\.html/i],
        globPatterns: isRetailFlowSite
          ? ['**/*.{html,css,js,ico,png,svg,webmanifest,json}']
          : ['**/*.{html,css,ico,png,svg,webmanifest}'],
        globIgnores: isRetailFlowSite
          ? RETAILFLOW_PRECACHE_IGNORE_SUBSTRINGS.map((s) => `**/*${s}*`)
          : ['**/tesseract*', '**/jspdf*', '**/vendor-console*', '**/zxing*', '**/html2canvas*'],
        runtimeCaching: [
          {
            urlPattern: ({ request }) =>
              request.destination === 'script' ||
              request.destination === 'style' ||
              request.destination === 'font' ||
              request.destination === 'image' ||
              request.destination === 'worker',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: isRetailFlowSite ? 'retailflow-assets-swr-v62' : 'distflow-assets-swr-v62',
              expiration: { maxEntries: 500, maxAgeSeconds: 365 * 24 * 60 * 60 }
            }
          }
        ]
      },
      manifest: isRetailFlowSite
        ? {
            id: '/retailflow-pos',
            name: 'RetailFlow-ERP',
            short_name: 'RetailFlow-ERP',
            description: 'Fast Offline-First Indian Retail POS, Billing, UPI QR & Shop Stock App',
            theme_color: '#0B1120',
            background_color: '#FFFFFF',
            display: 'standalone',
            orientation: 'any',
            start_url: '/?source=retailflow_pwa',
            scope: '/',
            share_target: {
              action: '/',
              method: 'GET',
              params: { title: 'sharedTitle', text: 'sharedText', url: 'sharedUrl' }
            },
            icons: [
              { src: '/retailflow-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
              { src: '/retailflow-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
            ]
          }
        : {
            id: '/distributionflow-erp',
            name: 'DistributionFlow-ERP',
            short_name: 'DistFlow-ERP',
            description: 'Commercial-Grade Indian Distribution Management ERP (GST, FEFO, SFA, Tally/SAP)',
            theme_color: '#0B1120',
            background_color: '#FFFFFF',
            display: 'standalone',
            orientation: 'any',
            start_url: '/?source=distflow_pwa',
            scope: '/',
            share_target: {
              action: '/',
              method: 'GET',
              params: { title: 'sharedTitle', text: 'sharedText', url: 'sharedUrl' }
            },
            icons: [
              { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
              { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
            ]
          }
    })
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    exclude: ['node_modules/**', 'dist/**', 'tests/**/*.emulator.test.ts']
  }
});
