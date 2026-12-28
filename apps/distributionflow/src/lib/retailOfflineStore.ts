import type {
  RetailBill,
  RetailCreditNote,
  RetailHeldBill,
  RetailMissedSale,
  RetailPinCredential,
  RetailShift,
  RetailTill
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';
import { createRetailPinCredential, getOrCreateLocalDeviceFingerprint, registerRetailTill } from './retailPinAuth';

export interface RetailLocalState {
  tills: RetailTill[];
  activeTillId: string;
  shifts: RetailShift[];
  credentials: RetailPinCredential[];
  bills: RetailBill[];
  heldBills: RetailHeldBill[];
  creditNotes: RetailCreditNote[];
  missedSales: RetailMissedSale[];
  lastSyncedAt?: string;
}

const STORE_PREFIX = 'distflow_retail_pos_store_v52_';

export function buildDefaultRetailLocalState(outletId: string, actorName: string): RetailLocalState {
  const fp = getOrCreateLocalDeviceFingerprint();
  const defaultTill = registerRetailTill({
    id: 'till-01',
    outletId: outletId || 'shop-main-01',
    name: 'Counter Till 1',
    deviceFingerprint: fp,
    seriesPrefix: 'RF-T1',
    registeredBy: actorName || 'Owner'
  });
  const ownerPin = createRetailPinCredential({
    uid: 'rf-owner-pin',
    displayName: `${actorName || 'Shop Owner'} (Owner)`,
    role: 'retail_owner',
    pin: '1234',
    allowedTillIds: ['*']
  });
  const cashierPin = createRetailPinCredential({
    uid: 'rf-cashier-pin',
    displayName: 'Counter Cashier',
    role: 'retail_cashier',
    pin: '1111',
    allowedTillIds: [defaultTill.id]
  });

  const creds: RetailPinCredential[] = [];
  if (ownerPin.ok) creds.push(ownerPin.credential);
  if (cashierPin.ok) creds.push(cashierPin.credential);

  const openShift: RetailShift = {
    id: `shift-${Date.now()}`,
    outletId: defaultTill.outletId,
    tillId: defaultTill.id,
    cashierUid: creds[0]?.uid ?? 'rf-owner-pin',
    cashierName: creds[0]?.displayName ?? 'Owner',
    openedAt: getIstDateTimeIso(),
    openingFloatINR: 2000,
    cashSalesINR: 0,
    upiSalesINR: 0,
    cardSalesINR: 0,
    creditSalesINR: 0,
    returnsINR: 0,
    billsCount: 0,
    status: 'OPEN'
  };

  return {
    tills: [defaultTill],
    activeTillId: defaultTill.id,
    shifts: [openShift],
    credentials: creds,
    bills: [],
    heldBills: [],
    creditNotes: [],
    missedSales: []
  };
}

export function loadRetailLocalState(tenantId: string, outletId: string, actorName: string): RetailLocalState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${STORE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RetailLocalState>;
        if (Array.isArray(parsed.tills) && parsed.tills.length > 0) {
          return {
            tills: parsed.tills,
            activeTillId: parsed.activeTillId || parsed.tills[0].id,
            shifts: Array.isArray(parsed.shifts) ? parsed.shifts : [],
            credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
            bills: Array.isArray(parsed.bills) ? parsed.bills : [],
            heldBills: Array.isArray(parsed.heldBills) ? parsed.heldBills : [],
            creditNotes: Array.isArray(parsed.creditNotes) ? parsed.creditNotes : [],
            missedSales: Array.isArray(parsed.missedSales) ? parsed.missedSales : [],
            lastSyncedAt: parsed.lastSyncedAt
          };
        }
      }
    }
  } catch {
    // fallback to clean default
  }
  return buildDefaultRetailLocalState(outletId, actorName);
}

export function saveRetailLocalState(tenantId: string, state: RetailLocalState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${STORE_PREFIX}${tenantId}`, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

export function countUnsyncedRetailRecords(state: RetailLocalState): {
  unsyncedBills: number;
  unsyncedCreditNotes: number;
  unsyncedMissedSales: number;
  totalUnsynced: number;
} {
  const unsyncedBills = state.bills.filter((b) => b.syncStatus !== 'SYNCED').length;
  const unsyncedCreditNotes = state.creditNotes.filter((c) => c.syncStatus !== 'SYNCED').length;
  const unsyncedMissedSales = state.missedSales.filter((m) => m.syncStatus !== 'SYNCED').length;
  return {
    unsyncedBills,
    unsyncedCreditNotes,
    unsyncedMissedSales,
    totalUnsynced: unsyncedBills + unsyncedCreditNotes + unsyncedMissedSales
  };
}

/**
 * Syncs pending device-first RetailFlow records to cloud Firestore using an injected writer
 * (keeping Firestore writes to ~3 per bill: 1 bill doc + 1 stock movement doc + 1 journal/till write,
 * idempotent via bill.idempotencyKey). Never blocks billing if offline or sync rejects!
 */
export async function syncPendingRetailRecords(input: {
  state: RetailLocalState;
  isOnline: boolean;
  writeRecord: (collectionName: string, docId: string, record: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
}): Promise<{ nextState: RetailLocalState; syncedCount: number; failedCount: number }> {
  if (!input.isOnline) {
    return { nextState: input.state, syncedCount: 0, failedCount: 0 };
  }

  let syncedCount = 0;
  let failedCount = 0;
  const nowIst = getIstDateTimeIso();

  const nextBills: RetailBill[] = [];
  for (const bill of input.state.bills) {
    if (bill.syncStatus === 'SYNCED') {
      nextBills.push(bill);
      continue;
    }
    const res = await input.writeRecord('retail_bills', bill.idempotencyKey, bill as unknown as Record<string, unknown>);
    if (res.ok) {
      syncedCount += 1;
      nextBills.push({ ...bill, syncStatus: 'SYNCED', syncedAt: nowIst, syncError: undefined });
    } else {
      failedCount += 1;
      nextBills.push({ ...bill, syncStatus: 'SYNC_ERROR', syncError: res.error || 'Sync failed' });
    }
  }

  const nextCreditNotes: RetailCreditNote[] = [];
  for (const cn of input.state.creditNotes) {
    if (cn.syncStatus === 'SYNCED') {
      nextCreditNotes.push(cn);
      continue;
    }
    const res = await input.writeRecord('retail_credit_notes', cn.id, cn as unknown as Record<string, unknown>);
    if (res.ok) {
      syncedCount += 1;
      nextCreditNotes.push({ ...cn, syncStatus: 'SYNCED' });
    } else {
      failedCount += 1;
      nextCreditNotes.push(cn);
    }
  }

  const nextMissed: RetailMissedSale[] = [];
  for (const ms of input.state.missedSales) {
    if (ms.syncStatus === 'SYNCED') {
      nextMissed.push(ms);
      continue;
    }
    const res = await input.writeRecord('retail_missed_sales', ms.id, ms as unknown as Record<string, unknown>);
    if (res.ok) {
      syncedCount += 1;
      nextMissed.push({ ...ms, syncStatus: 'SYNCED' });
    } else {
      failedCount += 1;
      nextMissed.push(ms);
    }
  }

  return {
    nextState: {
      ...input.state,
      bills: nextBills,
      creditNotes: nextCreditNotes,
      missedSales: nextMissed,
      lastSyncedAt: syncedCount > 0 ? nowIst : input.state.lastSyncedAt
    },
    syncedCount,
    failedCount
  };
}


// ===== PHASE 70: SHARED COUNTER -> KHATA CREDIT & SPLIT RECORD PERSISTENCE =====

const COUNTER_KHATA_PREFIX = 'distflow_retail_khata_v53_';

export function recordCounterCreditInLocalKhata(input: {
  tenantId: string;
  customerName: string;
  customerPhone?: string;
  billId: string;
  billNumber: string;
  billDate: string;
  amountINR: number;
  recordedBy: string;
}): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const key = `${COUNTER_KHATA_PREFIX}${input.tenantId}`;
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    const customers: Array<Record<string, unknown>> = Array.isArray(parsed.customers) ? parsed.customers : [];
    const openBillsByCustomer: Record<string, Array<Record<string, unknown>>> =
      parsed.openBillsByCustomer && typeof parsed.openBillsByCustomer === 'object' ? parsed.openBillsByCustomer : {};
    const ledgerEntries: Array<Record<string, unknown>> = Array.isArray(parsed.ledgerEntries) ? parsed.ledgerEntries : [];
    const payments: Array<Record<string, unknown>> = Array.isArray(parsed.payments) ? parsed.payments : [];

    const cleanPhone = (input.customerPhone || '').replace(/\D/g, '').slice(-10);
    const cleanName = input.customerName.trim();
    const existingIdx = customers.findIndex(
      (c) =>
        (cleanPhone && String(c.mobile || '').replace(/\D/g, '').slice(-10) === cleanPhone) ||
        String(c.name || '').toLowerCase() === cleanName.toLowerCase()
    );

    const nowIst = getIstDateTimeIso();
    let custId: string;
    if (existingIdx >= 0) {
      const prev = customers[existingIdx];
      custId = String(prev.id);
      const prevBal = Number(prev.currentBalanceINR || 0);
      customers[existingIdx] = {
        ...prev,
        currentBalanceINR: Math.round((prevBal + input.amountINR) * 100) / 100,
        oldestUnpaidDueDate: prev.oldestUnpaidDueDate || input.billDate
      };
    } else {
      custId = cleanPhone ? `kh-${cleanPhone}` : `kh-${Date.now()}`;
      customers.unshift({
        id: custId,
        mobile: cleanPhone || '0000000000',
        name: cleanName,
        accountType: 'STANDARD',
        creditLimitINR: 10000,
        currentBalanceINR: Math.round(input.amountINR * 100) / 100,
        unallocatedAdvanceINR: 0,
        oldestUnpaidDueDate: input.billDate,
        active: true,
        createdAt: nowIst
      });
    }

    const prevBills = openBillsByCustomer[custId] ?? [];
    openBillsByCustomer[custId] = [
      ...prevBills,
      {
        billId: input.billId,
        billNumber: input.billNumber,
        date: input.billDate,
        dueDate: input.billDate,
        originalAmountINR: input.amountINR,
        paidAmountINR: 0,
        balanceDueINR: input.amountINR,
        status: 'UNPAID'
      }
    ];
    ledgerEntries.unshift({
      id: `kle-${Date.now()}`,
      customerId: custId,
      date: input.billDate,
      type: 'CREDIT_BILL',
      amountINR: input.amountINR,
      balanceAfterINR: Number(customers.find((c) => String(c.id) === custId)?.currentBalanceINR || input.amountINR),
      referenceBillNumber: input.billNumber,
      note: `Counter Credit Bill ${input.billNumber}`,
      recordedBy: input.recordedBy,
      createdAt: nowIst
    });

    window.localStorage.setItem(
      key,
      JSON.stringify({ customers, openBillsByCustomer, ledgerEntries, payments })
    );
  } catch {
    // ignore storage quota errors
  }
}
