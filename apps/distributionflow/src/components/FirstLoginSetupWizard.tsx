import React from 'react';
import {
  ArrowRight, Building2, CheckCircle2, FileText, Package, Sparkles, Upload, Users, X
} from 'lucide-react';
import { SetupWizardProgress, SetupWizardStepId } from '../lib/setupWizardEngine';

interface Props {
  isOpen: boolean;
  companyName: string;
  progress: SetupWizardProgress;
  onActionStep: (stepId: SetupWizardStepId) => void;
  onClose: () => void;
}

const STEP_ICONS: Record<SetupWizardStepId, React.ComponentType<{ className?: string }>> = {
  company_gstin: Building2,
  first_warehouse: Package,
  first_products: Upload,
  first_retailer: Users,
  first_invoice: FileText
};

export const FirstLoginSetupWizard: React.FC<Props> = ({
  isOpen,
  companyName,
  progress,
  onActionStep,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-slate-950/70 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="First-Login Distributor Setup Wizard"
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-5 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-indigo-700">
              <Sparkles className="h-5 w-5" />
              <span className="text-[11px] font-bold uppercase tracking-wider">First-Login Setup Wizard</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Welcome, {companyName} — Ready in 5 Simple Steps
            </h2>
            <p className="text-slate-500">
              Complete each step below to start billing GST invoices. Progress ticks update automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Setup Wizard"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Visual Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between font-semibold">
            <span className="text-slate-700">
              {progress.completedCount} of {progress.totalCount} Steps Completed
            </span>
            <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-indigo-700">
              {progress.percentComplete}% Done
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progress.percentComplete}%` }}
            />
          </div>
        </div>

        {/* 5 Guided Steps with Progress Ticks */}
        <div className="space-y-2.5">
          {progress.steps.map((step) => {
            const StepIcon = STEP_ICONS[step.id];
            const isNext = progress.nextStep?.id === step.id;
            return (
              <div
                key={step.id}
                data-testid={`wizard-step-${step.id}`}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                  step.completed
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : isNext
                      ? 'border-indigo-300 bg-indigo-50/40 shadow-sm'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${
                      step.completed
                        ? 'bg-emerald-600 text-white'
                        : isNext
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {step.completed ? (
                      <CheckCircle2 className="h-5 w-5" aria-label="Completed" />
                    ) : (
                      <span>{step.stepNumber}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <StepIcon className={`h-3.5 w-3.5 shrink-0 ${step.completed ? 'text-emerald-700' : 'text-indigo-600'}`} />
                      <p className={`font-bold ${step.completed ? 'text-emerald-900 line-through' : 'text-slate-900'}`}>
                        {step.title}
                      </p>
                      {step.completed && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          ✓ Done
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">{step.description}</p>
                  </div>
                </div>

                {!step.completed && (
                  <button
                    type="button"
                    onClick={() => onActionStep(step.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 font-semibold transition ${
                      isNext
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {step.actionLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {progress.isComplete ? (
            <p className="font-semibold text-emerald-700">
              All 5 setup steps are complete! Your distribution ERP is ready for daily operations.
            </p>
          ) : (
            <p className="text-[11px] text-slate-500">
              You can reopen this Setup Wizard anytime from your Dashboard.
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-200"
          >
            {progress.isComplete ? 'Start Using ERP' : 'Hide for Now'}
          </button>
        </div>
      </div>
    </div>
  );
};
