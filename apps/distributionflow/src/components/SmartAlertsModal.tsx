import React from 'react';
import { Bell, X, AlertTriangle, Info, ArrowRight, CheckCircle2 } from 'lucide-react';
import { OperationalAlert } from '../lib/cashbookAndStockAuditEngine';
import { AppTabId } from '../lib/helpIndex';

interface Props {
  isOpen: boolean;
  alerts: OperationalAlert[];
  onClose: () => void;
  onJumpToTab: (tab: AppTabId) => void;
}

export const SmartAlertsModal: React.FC<Props> = ({
  isOpen, alerts, onClose, onJumpToTab
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/60 p-3 sm:p-5 print:hidden"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Smart Operational Alerts</h3>
              <p className="text-[11px] text-slate-500">{alerts.length} active exception(s) requiring attention</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close Alerts">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-emerald-700">
              <CheckCircle2 className="h-8 w-8 text-emerald-500" />
              <p className="font-semibold">All Operations Clear!</p>
              <p className="text-slate-500">Zero expiry, stockout, credit breach, or dispatch exceptions.</p>
            </div>
          ) : (
            alerts.map((al) => {
              const badgeCls =
                al.severity === 'CRITICAL'
                  ? 'border-rose-200 bg-rose-50/70'
                  : al.severity === 'WARNING'
                    ? 'border-amber-200 bg-amber-50/70'
                    : 'border-indigo-200 bg-indigo-50/50';
              return (
                <div key={al.id} className={`rounded-xl border p-3.5 text-xs space-y-2 ${badgeCls}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      {al.severity === 'INFO' ? (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      ) : (
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            al.severity === 'CRITICAL' ? 'text-rose-600' : 'text-amber-600'
                          }`}
                        />
                      )}
                      <div>
                        <p className="font-bold text-slate-900">{al.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">{al.detail}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                      {al.severity} • {al.category}
                    </span>
                    <button
                      onClick={() => {
                        onJumpToTab(al.targetTab);
                        onClose();
                      }}
                      className="flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      Resolve <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
