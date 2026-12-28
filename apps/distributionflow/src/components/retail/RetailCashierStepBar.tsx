import React from 'react';
import { CreditCard, Receipt, ScanBarcode, ShoppingCart } from 'lucide-react';
import type { AppLanguage } from '../../types/domain';

interface Props {
  lang: AppLanguage;
  cartItemCount: number;
  hasCompletedReceipt: boolean;
}

export const RetailCashierStepBar: React.FC<Props> = ({
  lang,
  cartItemCount,
  hasCompletedReceipt
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const activeStep = hasCompletedReceipt ? 4 : cartItemCount > 0 ? 3 : 1;

  const steps = [
    { step: 1, en: '1. Scan / Search', hi: '1. स्कैन / खोजें', Icon: ScanBarcode },
    { step: 2, en: '2. Add Items', hi: '2. आइटम जोड़ें', Icon: ShoppingCart },
    { step: 3, en: '3. Payment', hi: '3. भुगतान', Icon: CreditCard },
    { step: 4, en: '4. Receipt', hi: '4. रसीद', Icon: Receipt }
  ] as const;

  return (
    <div
      data-testid="cashier-4step-bar"
      data-active-step={activeStep}
      className="grid grid-cols-4 gap-1 sm:gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-1.5 sm:p-2 text-[10px] sm:text-[11px]"
    >
      {steps.map(({ step, en, hi, Icon }) => {
        const done = step < activeStep || (step === 2 && cartItemCount > 0);
        const current = step === activeStep;
        return (
          <div
            key={step}
            data-testid={`cashier-step-${step}`}
            className={`flex items-center justify-center gap-1 rounded-lg px-1 py-1 sm:px-2 sm:py-1.5 text-center font-extrabold ${
              current
                ? 'bg-emerald-700 text-white shadow-sm'
                : done
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-white/80 text-slate-600'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isHi ? hi : en}</span>
          </div>
        );
      })}
    </div>
  );
};
