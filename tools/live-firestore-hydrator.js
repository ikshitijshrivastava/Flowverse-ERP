// FlowVerse-ERP Live Firestore Read-Only Hydration Engine (v67.0.0 — Track T3)
// Reads ONLY already-authorized workspace collections (ZERO writes, ZERO new Firestore rules!).
export const LIVE_HYDRATOR_VERSION = "67.0.0";

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function mapLiveWorkspaceDataToTools({
  invoices = [],
  purchases = [],
  stockItems = [],
  stockTxns = [],
  employees = [],
  payrollRuns = [],
  crmLeads = [],
  crmTickets = [],
  restaurantBills = []
} = {}) {
  let totalSalesInr = 0;
  let totalCollectedInr = 0;
  let totalOverdueRecvInr = 0;
  let outIgstInr = 0;
  let outCgstInr = 0;
  let outSgstInr = 0;

  for (const inv of [...(Array.isArray(invoices) ? invoices : []), ...(Array.isArray(restaurantBills) ? restaurantBills : [])]) {
    const gt = Math.max(0, r2(inv?.grandTotal ?? inv?.totalAmount ?? inv?.totalInr ?? 0));
    const paid = Math.max(0, r2(inv?.amountPaid ?? (String(inv?.status || "").toUpperCase() === "PAID" ? gt : 0)));
    const due = Math.max(0, r2(inv?.balanceDue ?? Math.max(0, gt - paid)));
    totalSalesInr = r2(totalSalesInr + gt);
    totalCollectedInr = r2(totalCollectedInr + paid);
    if (due > 0) totalOverdueRecvInr = r2(totalOverdueRecvInr + due);

    const igst = Math.max(0, r2(inv?.igst ?? inv?.igstInr ?? 0));
    const cgst = Math.max(0, r2(inv?.cgst ?? inv?.cgstInr ?? 0));
    const sgst = Math.max(0, r2(inv?.sgst ?? inv?.sgstInr ?? 0));
    if (igst + cgst + sgst > 0) {
      outIgstInr = r2(outIgstInr + igst);
      outCgstInr = r2(outCgstInr + cgst);
      outSgstInr = r2(outSgstInr + sgst);
    } else if (Number(inv?.gstAmount || inv?.taxTotal || 0) > 0) {
      const half = r2(Number(inv.gstAmount || inv.taxTotal) / 2);
      outCgstInr = r2(outCgstInr + half);
      outSgstInr = r2(outSgstInr + half);
    }
  }

  let totalPurchasesInr = 0;
  let totalUnpaidPayablesInr = 0;
  let itcIgstInr = 0;
  let itcCgstInr = 0;
  let itcSgstInr = 0;
  const itcHoldLines = [];
  const clause44Lines = [];

  for (const p of Array.isArray(purchases) ? purchases : []) {
    const gt = Math.max(0, r2(p?.grandTotal ?? p?.totalAmount ?? p?.amountInr ?? 0));
    const pPaid = Math.max(0, r2(p?.amountPaid ?? p?.paidAmount ?? (String(p?.status || "").toUpperCase() === "PAID" ? gt : 0)));
    const pDue = Math.max(0, r2(p?.balanceDue ?? Math.max(0, gt - pPaid)));
    if (pDue > 0) totalUnpaidPayablesInr = r2(totalUnpaidPayablesInr + pDue);
    const gst = Math.max(0, r2(p?.gstAmount ?? p?.taxTotal ?? r2((p?.igst || 0) + (p?.cgst || 0) + (p?.sgst || 0))));
    const taxable = Math.max(0, r2(p?.taxableValue ?? Math.max(0, gt - gst)));
    totalPurchasesInr = r2(totalPurchasesInr + gt);
    const igst = Math.max(0, r2(p?.igst ?? 0));
    const cgst = Math.max(0, r2(p?.cgst ?? (igst === 0 ? gst / 2 : 0)));
    const sgst = Math.max(0, r2(p?.sgst ?? (igst === 0 ? gst / 2 : 0)));
    itcIgstInr = r2(itcIgstInr + igst);
    itcCgstInr = r2(itcCgstInr + cgst);
    itcSgstInr = r2(itcSgstInr + sgst);

    const vName = String(p?.supplierName || p?.vendorName || "Supplier").replace(/,/g, " ").trim();
    const invNo = String(p?.invoiceNo || p?.billNo || p?.id || "BILL").replace(/,/g, "").trim();
    const matched2b = p?.gstr2bMatched === true ? gst : 0;
    if (taxable > 0 && itcHoldLines.length < 15) {
      itcHoldLines.push(`${vName}, ${String(p?.phone || "").replace(/\D/g, "").slice(-10)}, ${invNo}, ${taxable}, ${gst}, ${matched2b}`);
    }
    if (gt > 0 && clause44Lines.length < 15) {
      const regType = p?.supplierGstin || p?.gstin ? "REGISTERED" : "UNREGISTERED";
      clause44Lines.push(`Purchases — ${vName}, ${gt}, ${regType}`);
    }
  }

  let totalPayrollOutflowInr = 0;
  for (const run of Array.isArray(payrollRuns) ? payrollRuns : []) {
    totalPayrollOutflowInr = r2(totalPayrollOutflowInr + Math.max(0, r2(run?.totalNetPayInr ?? run?.totalGrossInr ?? 0)));
  }
  if (totalPayrollOutflowInr > 0) {
    clause44Lines.push(`Employee Payroll & Benefits, ${totalPayrollOutflowInr}, EXEMPT`);
  }

  let lowStockCount = 0;
  const eoqLines = [];
  for (const item of Array.isArray(stockItems) ? stockItems : []) {
    const cur = Math.max(0, Number(item?.currentStock ?? item?.qty ?? item?.stockQty ?? 0));
    const reorder = Math.max(0, Number(item?.reorderLevel ?? item?.minStock ?? 10));
    if (cur <= reorder) lowStockCount += 1;
    if (eoqLines.length < 15) {
      const sku = String(item?.sku || item?.code || item?.id || "SKU").replace(/,/g, "").trim();
      const nm = String(item?.name || item?.itemName || sku).replace(/,/g, " ").trim();
      const cost = Math.max(1, r2(item?.purchasePrice ?? item?.costPrice ?? item?.mrp ?? 100));
      eoqLines.push(`${sku}, ${nm}, ${Math.max(365, reorder * 36)}, ${cost}, ${Math.max(10, reorder)}, 5, ${cur}`);
    }
  }

  const gratuityLines = [];
  for (const emp of Array.isArray(employees) ? employees : []) {
    if (gratuityLines.length >= 15) break;
    const nm = String(emp?.name || emp?.fullName || "Staff").replace(/,/g, " ").trim();
    const basic = Math.max(5000, r2(emp?.basicSalary ?? emp?.basicDa ?? (Number(emp?.monthlySalary || 20000) * 0.5)));
    gratuityLines.push(`${nm}, ${basic}, ${Number(emp?.yearsOfService ?? 5)}, ${Number(emp?.leaveBalance ?? 10)}`);
  }

  const pipelineLines = [];
  for (const ld of Array.isArray(crmLeads) ? crmLeads : []) {
    if (pipelineLines.length >= 15) break;
    const nm = String(ld?.companyName || ld?.title || ld?.name || "Deal").replace(/,/g, " ").trim();
    const owner = String(ld?.ownerName || ld?.assignedTo || "Sales Rep").replace(/,/g, " ").trim();
    const stg = String(ld?.stage || "QUALIFIED").toUpperCase();
    const val = Math.max(0, r2(ld?.dealValueInr ?? ld?.valueInr ?? ld?.expectedValue ?? 25000));
    pipelineLines.push(`${nm}, ${owner}, ${stg}, ${val}`);
  }

  const slaLines = [];
  let openTicketsCount = 0;
  for (const tk of Array.isArray(crmTickets) ? crmTickets : []) {
    const st = String(tk?.status || "OPEN").toUpperCase();
    if (st !== "RESOLVED" && st !== "CLOSED") openTicketsCount += 1;
    if (slaLines.length < 15) {
      const no = String(tk?.ticketNo || tk?.id || `TK-${slaLines.length + 1}`).replace(/,/g, "");
      const cust = String(tk?.customerName || "Customer").replace(/,/g, " ").trim();
      const prio = String(tk?.priority || "MEDIUM").toUpperCase();
      slaLines.push(`${no}, ${cust}, ${prio}, ${Number(tk?.elapsedHours ?? 4)}, 1, ${st}`);
    }
  }

  const totalDocsPulled =
    (invoices?.length || 0) + (purchases?.length || 0) + (stockItems?.length || 0) +
    (stockTxns?.length || 0) + (employees?.length || 0) + (payrollRuns?.length || 0) +
    (crmLeads?.length || 0) + (crmTickets?.length || 0) + (restaurantBills?.length || 0);

  return {
    totalDocsPulled,
    counts: {
      invoices: (invoices?.length || 0) + (restaurantBills?.length || 0),
      purchases: purchases?.length || 0,
      stockItems: stockItems?.length || 0,
      employees: employees?.length || 0,
      crmLeads: crmLeads?.length || 0,
      crmTickets: crmTickets?.length || 0
    },
    accounts: {
      monthlyInflowInr: totalSalesInr,
      monthlyOutflowInr: r2(totalPurchasesInr + totalPayrollOutflowInr),
      monthlyPayrollOutflowInr: totalPayrollOutflowInr,
      unpaidPayablesInr: totalUnpaidPayablesInr,
      overdueReceivablesInr: totalOverdueRecvInr,
      outIgstInr,
      outCgstInr,
      outSgstInr,
      itcIgstInr,
      itcCgstInr,
      itcSgstInr,
      itcHoldText: itcHoldLines.join("\n"),
      clause44Text: clause44Lines.join("\n")
    },
    hub: {
      todaySalesInr: totalSalesInr,
      cashUpiCollectedInr: totalCollectedInr,
      overdueReceivablesInr: totalOverdueRecvInr,
      pendingGstTdsInr: Math.max(0, r2((outIgstInr + outCgstInr + outSgstInr) - (itcIgstInr + itcCgstInr + itcSgstInr))),
      lowStockSkuCount: lowStockCount,
      openSupportTickets: openTicketsCount,
      eoqText: eoqLines.join("\n"),
      gratuityText: gratuityLines.join("\n"),
      pipelineText: pipelineLines.join("\n"),
      slaText: slaLines.join("\n")
    }
  };
}

export async function fetchLiveWorkspaceSnapshot({ db, getDocs, collection, query, limit, workspaceUid }) {
  const wsUid = String(workspaceUid || "").trim();
  if (!db || !wsUid || wsUid === "local") {
    return mapLiveWorkspaceDataToTools({});
  }
  const safeRead = async (...segments) => {
    try {
      const snap = await getDocs(query(collection(db, ...segments), limit(150)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  };
  const [invoices, pharmaBills, pharmaDistInvoices, purchaseInvoices, retailPurchases, pharmaPurchases, pharmaDistPurchases, stockItems, stockTxns, employees, payrollRuns, crmLeads, crmTickets, restaurantBills] = await Promise.all([
    safeRead("tenants", wsUid, "invoices"),
    safeRead("ph_orgs", wsUid, "bills"),
    safeRead("ph_dist_orgs", wsUid, "invoices"),
    safeRead("tenants", wsUid, "purchase_invoices"),
    safeRead("rt_orgs", wsUid, "purchases"),
    safeRead("ph_orgs", wsUid, "purchases"),
    safeRead("ph_dist_orgs", wsUid, "purchases"),
    safeRead("sf_orgs", wsUid, "items"),
    safeRead("sf_orgs", wsUid, "transactions"),
    safeRead("hr_orgs", wsUid, "employees"),
    safeRead("hr_orgs", wsUid, "payroll_runs"),
    safeRead("cr_orgs", wsUid, "leads"),
    safeRead("cr_orgs", wsUid, "tickets"),
    safeRead("rf_restaurants", wsUid, "bills")
  ]);
  const allInvoices = [...invoices, ...pharmaBills, ...pharmaDistInvoices];
  const purchases = [...purchaseInvoices, ...retailPurchases, ...pharmaPurchases, ...pharmaDistPurchases];
  return mapLiveWorkspaceDataToTools({
    invoices: allInvoices, purchases, stockItems, stockTxns, employees, payrollRuns, crmLeads, crmTickets, restaurantBills
  });
}
