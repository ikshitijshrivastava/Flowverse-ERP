import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface Props {
  term: string;
  explanation: string;
}

/**
 * Zero-training contextual explanation helper beside unfamiliar ERP/GST terms
 * (touch-friendly on Lenovo Tab P12 and Android phones).
 */
export const FieldHint: React.FC<Props> = ({ term, explanation }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-label={`Explain ${term}`}
        title={explanation}
        className="ml-1 inline-flex items-center justify-center rounded-full p-0.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 focus:outline-none"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-1.5 w-56 -translate-x-1/2 rounded-xl border border-slate-200 bg-slate-900 p-2.5 text-[11px] font-normal leading-relaxed text-white shadow-xl"
        >
          <strong className="block text-indigo-300">{term}</strong>
          {explanation}
        </span>
      )}
    </span>
  );
};
