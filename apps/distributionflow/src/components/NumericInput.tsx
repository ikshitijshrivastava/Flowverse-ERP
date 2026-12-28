import React, { useEffect, useState } from 'react';
import { parseSanitizedNumber, sanitizeNumericString } from '../lib/numericInputUtils';

interface Props {
  value: number;
  onChange: (nextValue: number) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  allowNegative?: boolean;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Tablet- & Android-friendly numeric input that prevents leading-zero bugs (e.g. "0499")
 * and strips odd/invalid characters cleanly while keeping the numeric keypad active.
 */
export const NumericInput: React.FC<Props> = ({
  value,
  onChange,
  min,
  max,
  allowDecimal = false,
  allowNegative = false,
  placeholder,
  className = '',
  disabled = false,
  ariaLabel
}) => {
  const effectiveMin = typeof min === 'number' ? min : (allowNegative ? -999999999 : 0);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = sanitizeNumericString(e.target.value, allowDecimal, allowNegative);
    setDraft(clean);
    if (clean === '' || clean === '-' || clean === '0.' || clean === '-0.') {
      onChange(allowNegative ? 0 : effectiveMin);
      return;
    }
    const parsed = Number(clean);
    if (!Number.isNaN(parsed)) {
      const clamped = typeof max === 'number' ? Math.min(max, parsed) : parsed;
      onChange(clamped);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    if (value === 0) {
      setDraft('');
    } else {
      e.target.select();
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const fallback = allowNegative && (draft === '' || draft === '-') ? 0 : effectiveMin;
    const finalNum = draft === '' || draft === '-' ? fallback : parseSanitizedNumber(draft, effectiveMin, max);
    onChange(finalNum);
    setDraft(String(finalNum));
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={draft}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      className={className}
    />
  );
};
