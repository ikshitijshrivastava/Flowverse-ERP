/**
 * Integer-paise financial arithmetic utilities for Indian INR ERP calculations.
 * Eliminates IEEE-754 binary floating-point drift (e.g., 0.1 + 0.2 = 0.30000000000000004).
 */
export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round((rupees + Number.EPSILON) * 100);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Math.round(paise) / 100;
}

export function roundMoney(rupees: number): number {
  return fromPaise(toPaise(rupees));
}

export function addMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) + toPaise(b));
}

export function subMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function mulMoney(amount: number, qty: number): number {
  return fromPaise(Math.round(toPaise(amount) * qty));
}

export function pctMoney(amount: number, percent: number): number {
  return fromPaise(Math.round((toPaise(amount) * percent) / 100));
}

export function sumMoney(values: number[]): number {
  let totalPaise = 0;
  for (const v of values) {
    totalPaise += toPaise(v);
  }
  return fromPaise(totalPaise);
}

export function reconcileBalanceDue(grandTotal: number, amountPaid: number): number {
  const duePaise = Math.max(0, toPaise(grandTotal) - toPaise(amountPaid));
  return fromPaise(duePaise);
}

export function isBalanceExact(grandTotal: number, amountPaid: number, balanceDue: number): boolean {
  const expectedPaise = Math.max(0, toPaise(grandTotal) - toPaise(amountPaid));
  return Math.abs(expectedPaise - toPaise(balanceDue)) === 0;
}
