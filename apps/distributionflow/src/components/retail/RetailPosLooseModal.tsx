import React, { Suspense, lazy } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import type { AppLanguage, ProductSKU } from '../../types/domain';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';

const BarcodeScannerModal = lazy(() =>
  import('../BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);

interface Props {
  effectiveLang: AppLanguage;
  looseSku: ProductSKU | null;
  setLooseSku: (s: ProductSKU | null) => void;
  looseMode: 'WEIGHT' | 'RUPEES';
  setLooseMode: (m: 'WEIGHT' | 'RUPEES') => void;
  looseInput: string;
  setLooseInput: (v: string) => void;
  handleConfirmLooseAdd: () => void;
  showBarcodeModal: boolean;
  setShowBarcodeModal: (v: boolean) => void;
  handleBarcodeOrEnter: (code: string) => void;
}

export const RetailPosLooseModal: React.FC<Props> = ({
  effectiveLang,
  looseSku,
  setLooseSku,
  looseMode,
  setLooseMode,
  looseInput,
  setLooseInput,
  handleConfirmLooseAdd,
  showBarcodeModal,
  setShowBarcodeModal,
  handleBarcodeOrEnter
}) => (
  <>
      {/* Loose / Weighed Item Modal (Weight in grams OR ₹ Rupee Amount!) */}
      {looseSku && (
        <div role="dialog" aria-modal="true" data-testid="retail-loose-item-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              {looseSku.name} ({formatINR(looseSku.sellingPrice || looseSku.mrp)}/{looseSku.looseUnit ?? 'KG'})
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="loose-mode-WEIGHT"
                onClick={() => { setLooseMode('WEIGHT'); setLooseInput('500'); }}
                className={`min-h-[44px] rounded-xl border-2 text-xs font-extrabold ${looseMode === 'WEIGHT' ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-slate-200'}`}
              >
                {rText(effectiveLang, 'By Weight (grams)', 'वज़न से (ग्राम)')}
              </button>
              <button
                type="button"
                data-testid="loose-mode-RUPEES"
                onClick={() => { setLooseMode('RUPEES'); setLooseInput('50'); }}
                className={`min-h-[44px] rounded-xl border-2 text-xs font-extrabold ${looseMode === 'RUPEES' ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-slate-200'}`}
              >
                {rText(effectiveLang, 'By ₹ Amount', 'रुपये (₹) से')}
              </button>
            </div>
            <input
              type="number"
              data-testid="loose-value-input"
              value={looseInput}
              onChange={(e) => setLooseInput(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 py-2 font-mono text-lg font-bold"
            />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setLooseSku(null)} className="min-h-[48px] rounded-xl border border-slate-300 text-xs font-bold">
                {tUi(effectiveLang, 'ui_cancel_ea47')}
              </button>
              <button type="button" data-testid="loose-confirm-btn" onClick={handleConfirmLooseAdd} className="min-h-[48px] rounded-xl bg-emerald-600 text-xs font-extrabold text-white">
                {tUi(effectiveLang, 'ui_add_to_bill_9bbc')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showBarcodeModal && (
        <Suspense fallback={null}>
        <BarcodeScannerModal
          onDetected={(code) => {
            setShowBarcodeModal(false);
            handleBarcodeOrEnter(code);
          }}
          onClose={() => setShowBarcodeModal(false)}
        />
        </Suspense>
      )}
  </>
);
