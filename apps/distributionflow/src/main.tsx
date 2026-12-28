import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from './context/AuthContext';
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary';
import { installGlobalErrorHandlers } from './lib/errorLogEngine';
import { installSwUpdateWatcher } from './lib/swUpdateManager';
import { installVitePreloadErrorGuard } from './lib/chunkErrorRecovery';
import { IS_RETAILFLOW_ONLY_BUILD } from './lib/productBuildMode';
import { loadBootShellSnapshot } from './lib/bootCacheEngine';
import './index.css';

installGlobalErrorHandlers();
installSwUpdateWatcher();
installVitePreloadErrorGuard();

const RootApp =
  typeof __PRODUCT_BUILD_MODE__ !== 'undefined' && __PRODUCT_BUILD_MODE__ === 'retailflow'
    ? lazy(() => import('./RetailFlowCashierApp'))
    : lazy(() => import('./App'));

const CachedBootShell: React.FC = () => {
  const snap = loadBootShellSnapshot();
  return (
    <div data-testid="instant-boot-shell" className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm space-y-1.5">
        <p className="text-sm font-extrabold text-slate-900">
          {snap?.companyName || (IS_RETAILFLOW_ONLY_BUILD ? 'RetailFlow POS' : 'DistributionFlow-ERP')}
        </p>
        <p className="text-xs font-medium text-slate-500">
          Opening {snap?.lastTab || (IS_RETAILFLOW_ONLY_BUILD ? 'Counter POS' : 'workspace')}...
        </p>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <AuthProvider>
        <Suspense fallback={<CachedBootShell />}>
          <RootApp />
        </Suspense>
      </AuthProvider>
    </GlobalErrorBoundary>
  </React.StrictMode>
);
