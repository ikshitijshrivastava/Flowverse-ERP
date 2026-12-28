import React from 'react';
import { AlertTriangle, CheckCircle2, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { APP_VERSION_INFO, buildPrivacySafeDiagnostics } from '../lib/appVersion';
import { buildShareableErrorLogText, recordAppError } from '../lib/errorLogEngine';
import { attemptAutoChunkRecovery, clearStaleCachesAndReload, isDynamicChunkLoadError } from '../lib/chunkErrorRecovery';
import type { AppLanguage } from '../types/domain';

function loadSavedLanguageLight(): AppLanguage {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'en';
    const raw = window.localStorage.getItem('distflow_ui_lang_v19');
    if (raw === 'en' || raw === 'hi' || raw === 'hinglish' || raw === 'kn' || raw === 'ta') return raw;
    return 'en';
  } catch {
    return 'en';
  }
}

interface Props {
  children: React.ReactNode;
  onReload?: () => void;
  onCopyDiagnostics?: (payload: string) => void;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  copied: boolean;
}

export class GlobalErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      copied: false
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    recordAppError({
      source: 'REACT_BOUNDARY',
      message: error?.message || 'Unexpected render error',
      stack: error?.stack || info?.componentStack || undefined
    });
    if (isDynamicChunkLoadError(error) && !this.props.onReload && typeof navigator !== 'undefined' && !/jsdom/i.test(navigator.userAgent || '')) {
      attemptAutoChunkRecovery();
    }
  }

  handleReload = (): void => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    if (typeof window !== 'undefined') {
      if (isDynamicChunkLoadError(this.state.errorMessage)) {
        clearStaleCachesAndReload();
      } else {
        window.location.reload();
      }
    }
  };

  handleCopyDiagnostics = (): void => {
    const lang = loadSavedLanguageLight();
    const baseDiag = buildPrivacySafeDiagnostics({
      planId: 'DEMO',
      planStatus: 'RECOVERY',
      enabledModules: [],
      lockedModules: [],
      offlineQueueSize: 0,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      lang
    });
    const logText = buildShareableErrorLogText(5);
    const fullPayload = `${baseDiag}\n\n${logText}`;
    if (this.props.onCopyDiagnostics) {
      this.props.onCopyDiagnostics(fullPayload);
    } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(fullPayload).catch(() => {});
    }
    this.setState({ copied: true });
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.setState({ copied: false }), 3000);
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = loadSavedLanguageLight();
    const isHi = lang === 'hinglish' || lang === 'hi';

    return (
      <div
        role="alert"
        data-testid="global-error-boundary-screen"
        className="flex min-h-screen items-center justify-center bg-slate-100 p-4 safe-area-top safe-area-bottom"
      >
        <div className="w-full max-w-md rounded-2xl border-2 border-amber-300 bg-white p-6 shadow-xl space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-extrabold text-slate-900">
              {isHi
                ? 'कुछ गड़बड़ हो गई – आपका काम सुरक्षित है'
                : 'Something went wrong – your work is saved'}
            </h1>
            <p className="text-xs leading-relaxed text-slate-600">
              {isHi
                ? 'चिंता न करें। आपके सेव किए गए bills, drafts और stock डेटा सुरक्षित हैं। नीचे Reload बटन दबाकर फिर से शुरू करें।'
                : 'Do not worry. Your saved bills, drafts, and stock data are safe on this device and in the cloud. Tap Reload below to continue.'}
            </p>
            <p className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              {APP_VERSION_INFO.fullLabel}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              data-testid="error-boundary-reload-btn"
              onClick={this.handleReload}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{isHi ? 'ऐप Reload करें' : 'Reload'}</span>
            </button>

            <button
              type="button"
              data-testid="error-boundary-copy-diag-btn"
              onClick={this.handleCopyDiagnostics}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-5 py-3 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              {this.state.copied ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>{isHi ? 'Diagnostics कॉपी हो गया' : 'Diagnostics Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>{isHi ? 'Diagnostics कॉपी करें (निजी डेटा नहीं)' : 'Copy diagnostics'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
