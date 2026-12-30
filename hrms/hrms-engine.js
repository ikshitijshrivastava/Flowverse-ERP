// HRMSFlow — Commercial-Grade Indian HRMS Pure Engine (v33.0.0)
// Zero-DOM, Node.js-testable, zero external dependencies.
// Covers: Rounding/Dates/FY, RBAC, Employee Codes, Attendance/Shifts/OT, Leave/Overlap/Encashment,
//         Configurable Indian Payroll & FnF Settlement, Configurable Legal Compliance Register
//         (4 Labour Codes + Central/State Acts + DPDP 2023), Editable Policy & Letter Templates,
//         Formula-Safe CSV Import/Export, Multi-Sheet Excel (.xls) Export, FlowVerse 5-App Link Mapper.

export const HRMS_VERSION = "61.0.0";
export const HRMS_SHORT_VERSION = "v61.0";

export function round2(v) {
  const n = Number(v || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round4(v) {
  const n = Number(v || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

export function roundRupee(v) {
  return Math.round(Number(v || 0));
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatInr(amount) {
  const n = Number(amount || 0);
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : ""}₹${formatted}`;
}

export function todayIsoIst(nowMs = Date.now()) {
  const ist = new Date(nowMs + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function currentMonthIsoIst(nowMs = Date.now()) {
  return todayIsoIst(nowMs).slice(0, 7);
}

export function currentTimeHmIst(nowMs = Date.now()) {
  const ist = new Date(nowMs + 330 * 60 * 1000);
  return ist.toISOString().slice(11, 16);
}

export function getIndianFy(dateStr = todayIsoIst()) {
  const y = Number(String(dateStr).slice(0, 4)) || 2026;
  const m = Number(String(dateStr).slice(5, 7)) || 4;
  return m >= 4 ? `FY ${y}-${String((y + 1) % 100).padStart(2, "0")}` : `FY ${y - 1}-${String(y % 100).padStart(2, "0")}`;
}

export function normalizeCode(raw, fallback = "HR") {
  const s = String(raw || fallback).trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return s || fallback;
}

export function buildDeterministicHrKey(prefix, raw) {
  const clean = normalizeCode(raw, "REC").toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 44);
  return `${prefix}_${clean || "x"}`;
}

export function generateEmployeeCode({ prefix = "EMP", branchCode = "HO", seq = 1, pad = 4 } = {}) {
  const p = normalizeCode(prefix, "EMP");
  const b = normalizeCode(branchCode, "HO").slice(0, 6);
  const n = Math.max(1, Math.floor(Number(seq || 1)));
  return `${p}-${b}-${String(n).padStart(pad, "0")}`;
}

export function daysInMonth(monthStr) {
  const [y, m] = String(monthStr || currentMonthIsoIst()).split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return 30;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function dateDiffDaysInclusive(fromDate, toDate) {
  const a = Date.parse(`${fromDate}T00:00:00Z`);
  const b = Date.parse(`${toDate}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.floor((b - a) / 86400000) + 1;
}

export function rangesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA <= endB && startB <= endA;
}

export function hmToMinutes(hm) {
  const m = String(hm || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export function maskSensitiveValue(val, visibleTail = 4) {
  const s = String(val || "").trim();
  if (!s) return "—";
  if (s.length <= visibleTail) return "*".repeat(Math.max(0, s.length - 1)) + s.slice(-1);
  return `${"*".repeat(Math.min(8, s.length - visibleTail))}${s.slice(-visibleTail)}`;
}

// ==============================================================================
// 1. RBAC PERMISSION MATRIX (HRMSFlow)
//    Roles align with FlowVerse WORKSPACE_STAFF_ROLES!
// ==============================================================================
export const HRMS_ROLE_MATRIX = Object.freeze({
  workspace_owner: {
    label: "Business Owner (Full HR & Payroll)",
    readOnly: false,
    manageSetup: true,
    manageEmployees: true,
    viewSensitivePii: true,
    manageRecruitment: true,
    manageAttendance: true,
    approveAttendance: true,
    approveLeave: true,
    runPayroll: true,
    approvePayroll: true,
    approveExpense: true,
    managePerformance: true,
    manageAssets: true,
    approveExit: true,
    manageCompliance: true,
    manageBackups: true,
    manageIntegrations: true,
    selfService: true
  },
  hr_admin: {
    label: "HR Admin / People Ops",
    readOnly: false,
    manageSetup: true,
    manageEmployees: true,
    viewSensitivePii: true,
    manageRecruitment: true,
    manageAttendance: true,
    approveAttendance: true,
    approveLeave: true,
    runPayroll: true,
    approvePayroll: false, // Maker-checker: Owner or Manager approves final payroll!
    approveExpense: true,
    managePerformance: true,
    manageAssets: true,
    approveExit: true,
    manageCompliance: true,
    manageBackups: true,
    manageIntegrations: false,
    selfService: true
  },
  manager: {
    label: "Branch / Ops Manager",
    readOnly: false,
    manageSetup: false,
    manageEmployees: true,
    viewSensitivePii: false,
    manageRecruitment: true,
    manageAttendance: true,
    approveAttendance: true,
    approveLeave: true,
    runPayroll: true,
    approvePayroll: true,
    approveExpense: true,
    managePerformance: true,
    manageAssets: true,
    approveExit: true,
    manageCompliance: false,
    manageBackups: false,
    manageIntegrations: false,
    selfService: true
  },
  ca_auditor: {
    label: "CA / Auditor (Read-Only Compliance)",
    readOnly: true,
    manageSetup: false,
    manageEmployees: false,
    viewSensitivePii: false,
    manageRecruitment: false,
    manageAttendance: false,
    approveAttendance: false,
    approveLeave: false,
    runPayroll: false,
    approvePayroll: false,
    approveExpense: false,
    managePerformance: false,
    manageAssets: false,
    approveExit: false,
    manageCompliance: false,
    manageBackups: false,
    manageIntegrations: false,
    selfService: false
  },
  employee: {
    label: "Employee (Self-Service Only)",
    readOnly: false,
    manageSetup: false,
    manageEmployees: false,
    viewSensitivePii: false,
    manageRecruitment: false,
    manageAttendance: false,
    approveAttendance: false,
    approveLeave: false,
    runPayroll: false,
    approvePayroll: false,
    approveExpense: false,
    managePerformance: false,
    manageAssets: false,
    approveExit: false,
    manageCompliance: false,
    manageBackups: false,
    manageIntegrations: false,
    selfService: true
  }
});

export function hasHrmsPermission(role, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const r = String(role || "employee").toLowerCase();
  const cap = HRMS_ROLE_MATRIX[r] || HRMS_ROLE_MATRIX.employee;
  return Boolean(cap[permKey]);
}

export function isHrManagerRole(role, isAdmin = false) {
  if (isAdmin) return true;
  const r = String(role || "").toLowerCase();
  return r === "workspace_owner" || r === "hr_admin" || r === "manager";
}

// ==============================================================================
// 2. ATTENDANCE, SHIFT, LATE, EARLY & OVERTIME CALCULATOR
// ==============================================================================
export function computeAttendanceMetrics({
  checkIn = "",
  checkOut = "",
  shiftStart = "09:30",
  shiftEnd = "18:30",
  graceInMin = 15,
  graceOutMin = 10,
  breakMin = 30,
  halfDayThresholdMin = 240,
  fullDayThresholdMin = 450,
  isHoliday = false,
  isWeeklyOff = false
}) {
  if (isHoliday) {
    return { status: "HOLIDAY", workedMin: 0, workedHours: 0, lateMin: 0, earlyOutMin: 0, overtimeMin: 0 };
  }
  if (isWeeklyOff && !checkIn && !checkOut) {
    return { status: "WEEKLY_OFF", workedMin: 0, workedHours: 0, lateMin: 0, earlyOutMin: 0, overtimeMin: 0 };
  }
  const inM = hmToMinutes(checkIn);
  const outM = hmToMinutes(checkOut);
  const sStart = hmToMinutes(shiftStart);
  const sEnd = hmToMinutes(shiftEnd);
  if (inM === null) {
    return { status: "ABSENT", workedMin: 0, workedHours: 0, lateMin: 0, earlyOutMin: 0, overtimeMin: 0 };
  }
  if (outM === null) {
    const lateOnly = sStart !== null ? Math.max(0, inM - (sStart + Number(graceInMin || 0))) : 0;
    return { status: "PRESENT_INCOMPLETE", workedMin: 0, workedHours: 0, lateMin: lateOnly, earlyOutMin: 0, overtimeMin: 0 };
  }
  // Support overnight shifts (e.g., 22:00 -> 06:00)
  let rawDuration = outM - inM;
  if (rawDuration < 0) rawDuration += 1440;
  const shiftDuration = sStart !== null && sEnd !== null ? (sEnd >= sStart ? sEnd - sStart : sEnd + 1440 - sStart) : 540;
  const workedMin = Math.max(0, rawDuration - Math.max(0, Number(breakMin || 0)));
  const workedHours = round2(workedMin / 60);

  const lateMin = sStart !== null ? Math.max(0, inM - (sStart + Math.max(0, Number(graceInMin || 0)))) : 0;
  let adjustedOut = outM;
  let adjustedShiftEnd = sEnd;
  if (sStart !== null && sEnd !== null && sEnd < sStart) {
    adjustedShiftEnd = sEnd + 1440;
    if (outM < sStart) adjustedOut = outM + 1440;
  }
  const earlyOutMin = adjustedShiftEnd !== null ? Math.max(0, adjustedShiftEnd - Math.max(0, Number(graceOutMin || 0)) - adjustedOut) : 0;
  const expectedNetMin = Math.max(0, shiftDuration - Math.max(0, Number(breakMin || 0)));
  const overtimeMin = isWeeklyOff ? workedMin : Math.max(0, workedMin - expectedNetMin);

  let status = "PRESENT";
  if (workedMin < Number(halfDayThresholdMin || 240)) status = "ABSENT";
  else if (workedMin < Number(fullDayThresholdMin || 450)) status = "HALF_DAY";
  if (isWeeklyOff && workedMin > 0) status = "WEEKLY_OFF_WORKED";

  return { status, workedMin, workedHours, lateMin, earlyOutMin, overtimeMin };
}

// ==============================================================================
// 3. LEAVE VALIDATION, BALANCE & ENCASHMENT ENGINE
// ==============================================================================
export function countChargeableLeaveDays({ fromDate, toDate, holidayDates = [], weeklyOffDays = [0], isHalfDay = false }) {
  if (!fromDate || !toDate || toDate < fromDate) return 0;
  if (isHalfDay && fromDate === toDate) return 0.5;
  const holSet = new Set(holidayDates || []);
  const offSet = new Set((weeklyOffDays || [0]).map(Number));
  let count = 0;
  let cur = Date.parse(`${fromDate}T00:00:00Z`);
  const end = Date.parse(`${toDate}T00:00:00Z`);
  if (!Number.isFinite(cur) || !Number.isFinite(end)) return 0;
  while (cur <= end) {
    const dt = new Date(cur);
    const iso = dt.toISOString().slice(0, 10);
    if (!holSet.has(iso) && !offSet.has(dt.getUTCDay())) count += 1;
    cur += 86400000;
  }
  return count;
}

export function validateLeaveApplication({
  employeeId,
  leaveType,
  fromDate,
  toDate,
  isHalfDay = false,
  existingLeaves = [],
  holidayDates = [],
  weeklyOffDays = [0],
  availableBalance = 0,
  allowNegativeBalance = false
}) {
  if (!employeeId || !leaveType || !fromDate || !toDate) {
    return { valid: false, error: "Employee, leave type, start date and end date are required." };
  }
  if (toDate < fromDate) {
    return { valid: false, error: "End date cannot be earlier than start date." };
  }
  if (isHalfDay && fromDate !== toDate) {
    return { valid: false, error: "Half-day leave must be on a single date." };
  }
  const days = countChargeableLeaveDays({ fromDate, toDate, holidayDates, weeklyOffDays, isHalfDay });
  if (days <= 0) {
    return { valid: false, error: "Selected dates fall entirely on holidays or weekly offs." };
  }
  const overlap = (existingLeaves || []).find(
    (lv) =>
      lv.employeeId === employeeId &&
      ["PENDING", "APPROVED"].includes(String(lv.status || "").toUpperCase()) &&
      rangesOverlap(fromDate, toDate, lv.fromDate, lv.toDate)
  );
  if (overlap) {
    return { valid: false, error: `Dates overlap with an existing ${overlap.status} leave (${overlap.fromDate} to ${overlap.toDate}).` };
  }
  if (!allowNegativeBalance && days > Number(availableBalance || 0)) {
    return { valid: false, error: `Insufficient leave balance: requested ${days} day(s), available ${availableBalance} day(s).` };
  }
  return { valid: true, days, error: "" };
}

export function computeLeaveEncashment({ days = 0, monthlyBaseForEncashment = 0, divisorDays = 30 }) {
  const d = Math.max(0, Number(days || 0));
  const base = Math.max(0, Number(monthlyBaseForEncashment || 0));
  const div = Math.max(1, Number(divisorDays || 30));
  return round2((base / div) * d);
}

// ==============================================================================
// 4. CONFIGURABLE INDIAN PAYROLL, STATUTORY & FNF ENGINE
//    IMPORTANT: NO statutory rates are silently enforced as hardcoded law!
//    Caller passes `complianceConfig` sourced from editable Firestore rules
//    (defaults below are disabled/zero or clearly flagged template fields).
// ==============================================================================
export function computeProgressiveSlabs(annualTaxableIncome, slabs = []) {
  const inc = Math.max(0, Number(annualTaxableIncome || 0));
  if (!Array.isArray(slabs) || slabs.length === 0) return 0;
  let tax = 0;
  for (const s of slabs) {
    const low = Number(s.min ?? 0);
    const high = s.max === null || s.max === undefined || s.max === "" ? Infinity : Number(s.max);
    const ratePct = Number(s.ratePct ?? 0);
    if (inc <= low || ratePct <= 0) continue;
    const taxableSlice = Math.min(inc, high) - low;
    if (taxableSlice > 0) tax += taxableSlice * (ratePct / 100);
  }
  return round2(tax);
}

export function lookupProfessionalTax({ grossMonthly = 0, state = "", gender = "ANY", month = 1, ptSlabs = [] }) {
  if (!Array.isArray(ptSlabs) || ptSlabs.length === 0) return 0;
  const st = String(state || "").trim().toUpperCase();
  const g = String(gender || "ANY").trim().toUpperCase();
  const matched = ptSlabs.find((s) => {
    const sState = String(s.state || "").trim().toUpperCase();
    if (sState && sState !== st) return false;
    const sGen = String(s.gender || "ANY").trim().toUpperCase();
    if (sGen !== "ANY" && sGen !== g) return false;
    const min = Number(s.minGross ?? 0);
    const max = s.maxGross === null || s.maxGross === undefined || s.maxGross === "" ? Infinity : Number(s.maxGross);
    return grossMonthly >= min && grossMonthly <= max;
  });
  if (!matched) return 0;
  const mList = Array.isArray(matched.specialMonthNumbers) ? matched.specialMonthNumbers.map(Number) : [];
  if (mList.includes(Number(month)) && matched.specialMonthTaxInr !== undefined) {
    return round2(Number(matched.specialMonthTaxInr || 0));
  }
  return round2(Number(matched.monthlyTaxInr || 0));
}

export function computeEmployeePayrollLine({
  employee,
  salaryStructure,
  monthStr,
  totalCalendarDays,
  payableDays,
  overtimeHours = 0,
  bonusAmount = 0,
  advanceRecovery = 0,
  otherDeduction = 0,
  complianceConfig = {}
}) {
  const payBasis = String(employee?.payType || salaryStructure?.payType || "MONTHLY").toUpperCase();
  const calDays = Math.max(1, Number(totalCalendarDays || daysInMonth(monthStr)));
  const paidDays = Math.max(0, Math.min(calDays, Number(payableDays ?? calDays)));
  const proration = payBasis === "DAILY" ? 1 : paidDays / calDays;

  let basic = 0;
  let hra = 0;
  let conveyance = 0;
  let specialAllowance = 0;
  let otherAllowance = 0;

  if (payBasis === "DAILY") {
    const dailyRate = Math.max(0, Number(salaryStructure?.dailyRate ?? employee?.dailyRate ?? 0));
    basic = round2(dailyRate * paidDays);
  } else {
    basic = round2(Number(salaryStructure?.basic ?? employee?.monthlyBasic ?? 0) * proration);
    hra = round2(Number(salaryStructure?.hra ?? 0) * proration);
    conveyance = round2(Number(salaryStructure?.conveyance ?? 0) * proration);
    specialAllowance = round2(Number(salaryStructure?.specialAllowance ?? 0) * proration);
    otherAllowance = round2(Number(salaryStructure?.otherAllowance ?? 0) * proration);
  }

  // Overtime (only calculated when rule multiplier is configured > 0!)
  const otRule = complianceConfig.overtime || {};
  const otMultiplier = Number(otRule.multiplier || 0);
  const stdHoursPerDay = Math.max(1, Number(otRule.standardHoursPerDay || 8));
  const otHourlyBase = payBasis === "DAILY"
    ? Number(salaryStructure?.dailyRate ?? employee?.dailyRate ?? 0) / stdHoursPerDay
    : (Number(salaryStructure?.basic ?? employee?.monthlyBasic ?? 0) / calDays) / stdHoursPerDay;
  const overtimePay = otRule.enabled && otMultiplier > 0 && Number(overtimeHours || 0) > 0
    ? round2(otHourlyBase * otMultiplier * Number(overtimeHours))
    : 0;

  const bonusPay = round2(Math.max(0, Number(bonusAmount || 0)));
  const earnings = { basic, hra, conveyance, specialAllowance, otherAllowance, overtimePay, bonusPay };
  const grossEarnings = round2(Object.values(earnings).reduce((s, x) => s + x, 0));

  // Employee & Employer PF (100% configurable — disabled unless employer enables with CA-verified rates!)
  const pf = complianceConfig.epf || {};
  let empPf = 0;
  let erPf = 0;
  if (pf.enabled && employee?.pfApplicable !== false) {
    const pfBaseRaw = pf.wageBase === "GROSS_LESS_HRA"
      ? Math.max(0, grossEarnings - hra)
      : basic;
    const ceiling = Number(pf.wageCeilingInr || 0);
    const applyCeiling = pf.capAtCeiling !== false && ceiling > 0;
    const pfWage = applyCeiling ? Math.min(pfBaseRaw, ceiling) : pfBaseRaw;
    empPf = round2(pfWage * (Math.max(0, Number(pf.employeeRatePct || 0)) / 100));
    erPf = round2(pfWage * (Math.max(0, Number(pf.employerRatePct || 0)) / 100));
  }

  // Employee & Employer ESI (100% configurable!)
  const esi = complianceConfig.esi || {};
  let empEsi = 0;
  let erEsi = 0;
  if (esi.enabled && employee?.esiApplicable !== false) {
    const maxGross = Number(esi.grossCeilingInr || 0);
    const eligible = maxGross <= 0 || grossEarnings <= maxGross;
    if (eligible) {
      empEsi = round2(grossEarnings * (Math.max(0, Number(esi.employeeRatePct || 0)) / 100));
      erEsi = round2(grossEarnings * (Math.max(0, Number(esi.employerRatePct || 0)) / 100));
    }
  }

  // Professional Tax (State slab lookup — 100% configurable!)
  const ptCfg = complianceConfig.professionalTax || {};
  const monthNum = Number(String(monthStr || currentMonthIsoIst()).slice(5, 7)) || 1;
  const professionalTax = ptCfg.enabled && employee?.ptApplicable !== false
    ? lookupProfessionalTax({
        grossMonthly: grossEarnings,
        state: employee?.workState || ptCfg.defaultState || "",
        gender: employee?.gender || "ANY",
        month: monthNum,
        ptSlabs: ptCfg.slabs || []
      })
    : 0;

  // TDS projection (100% configurable annualized slabs + standard deduction + cess!)
  const tdsCfg = complianceConfig.tds || {};
  let tdsMonthly = 0;
  if (tdsCfg.enabled && employee?.tdsApplicable !== false) {
    const manualTds = Number(employee?.monthlyTdsOverrideInr ?? -1);
    if (manualTds >= 0) {
      tdsMonthly = round2(manualTds);
    } else {
      const annualGross = grossEarnings * 12;
      const stdDed = Math.max(0, Number(tdsCfg.standardDeductionInr || 0));
      const declDed = Math.max(0, Number(employee?.annualTaxDeclarationInr || 0));
      const taxable = Math.max(0, annualGross - stdDed - declDed);
      const rebateLimit = Number(tdsCfg.rebateThresholdInr || 0);
      let annualTax = rebateLimit > 0 && taxable <= rebateLimit ? 0 : computeProgressiveSlabs(taxable, tdsCfg.slabs || []);
      const cessPct = Math.max(0, Number(tdsCfg.cessPct || 0));
      annualTax = round2(annualTax * (1 + cessPct / 100));
      tdsMonthly = round2(annualTax / 12);
    }
  }

  // Employer Gratuity Provision (100% configurable formula!)
  const gratCfg = complianceConfig.gratuity || {};
  const erGratuityProvision = gratCfg.enabled && gratCfg.provisionPct > 0
    ? round2(basic * (Number(gratCfg.provisionPct) / 100))
    : 0;

  const advRec = round2(Math.max(0, Number(advanceRecovery || 0)));
  const othDed = round2(Math.max(0, Number(otherDeduction || 0)));

  const deductions = { empPf, empEsi, professionalTax, tdsMonthly, advanceRecovery: advRec, otherDeduction: othDed };
  const totalDeductions = round2(Object.values(deductions).reduce((s, x) => s + x, 0));
  const rawNetPay = round2(grossEarnings - totalDeductions);
  const netPayNegativeBlocked = rawNetPay < 0;
  const netPay = Math.max(0, roundRupee(rawNetPay));
  const roundingDiff = round2(netPay - rawNetPay);
  const employerContributions = { erPf, erEsi, erGratuityProvision };
  const totalEmployerContrib = round2(erPf + erEsi + erGratuityProvision);
  const ctcMonthly = round2(grossEarnings + totalEmployerContrib);

  const warnings = [];
  if (netPayNegativeBlocked) {
    warnings.push(`Deductions (${formatInr(totalDeductions)}) exceed gross earnings (${formatInr(grossEarnings)}). Adjust advance/recovery.`);
  }
  if ((pf.enabled && pf.verificationStatus !== "VERIFIED") || (esi.enabled && esi.verificationStatus !== "VERIFIED") || (ptCfg.enabled && ptCfg.verificationStatus !== "VERIFIED") || (tdsCfg.enabled && tdsCfg.verificationStatus !== "VERIFIED")) {
    warnings.push("One or more statutory rules are not marked VERIFIED by your CA/CS. Verify active notifications before filing.");
  }

  return {
    employeeId: employee?.id || "",
    empCode: employee?.empCode || "",
    employeeName: employee?.name || "",
    department: employee?.department || "",
    branch: employee?.branch || "",
    payBasis,
    monthStr,
    calendarDays: calDays,
    payableDays: paidDays,
    lopDays: round2(calDays - paidDays),
    overtimeHours: round2(Number(overtimeHours || 0)),
    earnings,
    grossEarnings,
    deductions,
    totalDeductions,
    rawNetPay,
    netPay,
    roundingDiff,
    netPayNegativeBlocked,
    employerContributions,
    totalEmployerContrib,
    ctcMonthly,
    warnings
  };
}

export function computeFullAndFinalSettlement({
  unpaidDays = 0,
  monthlyGross = 0,
  monthlyBasic = 0,
  divisorDays = 30,
  encashableLeaveDays = 0,
  bonusDue = 0,
  yearsOfService = 0,
  gratuityRule = { enabled: false, minYears: 5, numeratorDays: 15, denominatorDays: 26 },
  noticeShortfallDays = 0,
  assetRecoveryAmount = 0,
  pendingAdvance = 0,
  otherRecovery = 0
}) {
  const div = Math.max(1, Number(divisorDays || 30));
  const unpaidSalary = round2((Math.max(0, Number(monthlyGross || 0)) / div) * Math.max(0, Number(unpaidDays || 0)));
  const leaveEncashment = computeLeaveEncashment({
    days: encashableLeaveDays,
    monthlyBaseForEncashment: monthlyBasic,
    divisorDays: div
  });
  let gratuityAmount = 0;
  if (gratuityRule?.enabled && Number(yearsOfService || 0) >= Number(gratuityRule.minYears ?? 5)) {
    const roundedYrs = Math.floor(Number(yearsOfService || 0));
    const num = Math.max(1, Number(gratuityRule.numeratorDays || 15));
    const den = Math.max(1, Number(gratuityRule.denominatorDays || 26));
    gratuityAmount = round2((Math.max(0, Number(monthlyBasic || 0)) * num * roundedYrs) / den);
    if (gratuityRule.capInr && Number(gratuityRule.capInr) > 0) {
      gratuityAmount = Math.min(gratuityAmount, Number(gratuityRule.capInr));
    }
  }
  const bonusPayable = round2(Math.max(0, Number(bonusDue || 0)));
  const totalPayable = round2(unpaidSalary + leaveEncashment + gratuityAmount + bonusPayable);

  const noticeRecovery = round2((Math.max(0, Number(monthlyGross || 0)) / div) * Math.max(0, Number(noticeShortfallDays || 0)));
  const totalRecoveries = round2(
    noticeRecovery +
    Math.max(0, Number(assetRecoveryAmount || 0)) +
    Math.max(0, Number(pendingAdvance || 0)) +
    Math.max(0, Number(otherRecovery || 0))
  );
  const netSettlement = round2(totalPayable - totalRecoveries);

  return {
    unpaidSalary,
    leaveEncashment,
    gratuityAmount,
    bonusPayable,
    totalPayable,
    noticeRecovery,
    assetRecoveryAmount: round2(Math.max(0, Number(assetRecoveryAmount || 0))),
    pendingAdvance: round2(Math.max(0, Number(pendingAdvance || 0))),
    otherRecovery: round2(Math.max(0, Number(otherRecovery || 0))),
    totalRecoveries,
    netSettlement,
    settlementDirection: netSettlement >= 0 ? "EMPLOYER_PAYS_EMPLOYEE" : "EMPLOYEE_PAYS_EMPLOYER"
  };
}

// ==============================================================================
// 5. DEFAULT INDIAN LEGAL COMPLIANCE REGISTER TEMPLATES (15 ACTS / CODES)
//    NO INVENTED STATUTORY RATES: Numeric rule fields start empty/disabled with
//    verificationStatus: "VERIFY_WITH_CA" so the employer/CA enters active notified
//    values with official citation & effective date before running live payroll!
// ==============================================================================
export const DEFAULT_COMPLIANCE_REGISTER = Object.freeze([
  {
    id: "code_on_wages_2019",
    legislation: "Code on Wages, 2019 (incl. Central/State Rules)",
    jurisdiction: "Central & State",
    category: "WAGES",
    eligibility: "Configure based on establishment type & notified commencement rules",
    calculationRuleSummary: "Uniform wage definition (50% rule check if notified), timely payment & authorized deductions ceiling — configure active rule values after CA check.",
    effectiveDate: "",
    sourceNotification: "Enter Gazette Notification No. / Date",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 7,
    professionalWarning: "Verify current commencement status and state-specific rules with your labour law advisor / CA."
  },
  {
    id: "code_social_security_2020",
    legislation: "Code on Social Security, 2020",
    jurisdiction: "Central & State",
    category: "SOCIAL_SECURITY",
    eligibility: "Configure headcount thresholds per notified provisions (EPF/ESI/Gratuity/Maternity)",
    calculationRuleSummary: "Consolidates EPF, ESI, Gratuity, Maternity & Employees' Compensation frameworks — configure notified rates in Payroll Compliance Settings.",
    effectiveDate: "",
    sourceNotification: "Enter Gazette Notification No. / Date",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 15,
    professionalWarning: "Verify applicable notified chapters and transitional rules before relying on consolidated code thresholds."
  },
  {
    id: "ir_code_2020",
    legislation: "Industrial Relations Code, 2020",
    jurisdiction: "Central & State",
    category: "RELATIONS",
    eligibility: "Establishments meeting notified worker thresholds (standing orders / retrenchment / grievance committee)",
    calculationRuleSummary: "Covers trade unions, standing orders, notice periods, layoff/retrenchment compensation & dispute resolution.",
    effectiveDate: "",
    sourceNotification: "Enter Gazette Notification No. / Date",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "ANNUAL",
    dueDayOfMonth: 31,
    professionalWarning: "Confirm standing-order and notice-period obligations with your legal advisor for your worker count and state."
  },
  {
    id: "oshwc_code_2020",
    legislation: "Occupational Safety, Health and Working Conditions Code, 2020",
    jurisdiction: "Central & State",
    category: "SAFETY_HOURS",
    eligibility: "Establishments meeting notified worker count (factories, mines, contract labour, shops where notified)",
    calculationRuleSummary: "Covers working hours, health/safety registers, welfare facilities, appointment letters & annual returns.",
    effectiveDate: "",
    sourceNotification: "Enter Gazette Notification No. / Date",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "QUARTERLY",
    dueDayOfMonth: 15,
    professionalWarning: "Check sector-specific rules (factory vs commercial establishment vs construction site) with your advisor."
  },
  {
    id: "minimum_wages",
    legislation: "Minimum Wages (Central / State Schedules)",
    jurisdiction: "State-Specific",
    category: "WAGES",
    eligibility: "Scheduled employments by skill category (Unskilled / Semi-Skilled / Skilled / Highly Skilled) & zone",
    calculationRuleSummary: "Enter current Basic + VDA notification for your state, zone and worker category; HRMSFlow flags payroll lines below configured floor.",
    effectiveDate: "",
    sourceNotification: "Enter State Labour Dept VDA Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "HALF_YEARLY",
    dueDayOfMonth: 1,
    professionalWarning: "Minimum wage VDA typically revises semi-annually (e.g., Apr & Oct) — verify latest state Gazette."
  },
  {
    id: "epf",
    legislation: "EPF & Miscellaneous Provisions (EPFO)",
    jurisdiction: "Central",
    category: "SOCIAL_SECURITY",
    eligibility: "Establishments meeting EPFO headcount threshold or voluntary coverage",
    calculationRuleSummary: "Configure Employee %, Employer %, wage ceiling & cap rule in Compliance Settings (never hardcoded).",
    effectiveDate: "",
    sourceNotification: "Enter EPFO Circular / Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 15,
    professionalWarning: "Verify EPS split, EDLI, admin charges & international worker rules with your PF consultant."
  },
  {
    id: "esi",
    legislation: "ESI Act / ESIC Social Security",
    jurisdiction: "Central (Notified Areas)",
    category: "SOCIAL_SECURITY",
    eligibility: "Establishments in ESIC-notified areas meeting headcount & wage ceiling thresholds",
    calculationRuleSummary: "Configure Employee %, Employer % & gross eligibility ceiling in Compliance Settings.",
    effectiveDate: "",
    sourceNotification: "Enter ESIC Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 15,
    professionalWarning: "Check contribution-period continuation rules and state applicability before disabling ESI mid-cycle."
  },
  {
    id: "gratuity",
    legislation: "Payment of Gratuity Provisions",
    jurisdiction: "Central / State",
    category: "TERMINAL_BENEFITS",
    eligibility: "Employees meeting continuous service threshold (configurable in FnF rules)",
    calculationRuleSummary: "Configurable numerator days, denominator days, minimum years & statutory ceiling cap.",
    effectiveDate: "",
    sourceNotification: "Enter Active Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "ANNUAL",
    dueDayOfMonth: 31,
    professionalWarning: "Confirm fixed-term employment eligibility, tax exemption cap & actuarial valuation needs with CA."
  },
  {
    id: "bonus",
    legislation: "Payment of Bonus Provisions",
    jurisdiction: "Central / State",
    category: "WAGES",
    eligibility: "Eligible employees in covered establishments within notified wage thresholds",
    calculationRuleSummary: "Manual/configurable Bonus calculation line & annual accrual tracking.",
    effectiveDate: "",
    sourceNotification: "Enter Active Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "ANNUAL",
    dueDayOfMonth: 30,
    professionalWarning: "Verify allocable surplus, min/max % & calculation wage ceiling with your CA each financial year."
  },
  {
    id: "maternity_benefit",
    legislation: "Maternity Benefit Provisions",
    jurisdiction: "Central / State",
    category: "LEAVE_BENEFITS",
    eligibility: "Eligible women employees completing notified working days in preceding 12 months",
    calculationRuleSummary: "Configure paid maternity leave category, creche reminders & WFH policy in Leave Policies.",
    effectiveDate: "",
    sourceNotification: "Enter Active Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "ANNUAL",
    dueDayOfMonth: 31,
    professionalWarning: "Confirm duration for first/subsequent children, adoption/commissioning & creche headcount threshold."
  },
  {
    id: "working_hours_ot",
    legislation: "Working Hours, Overtime & Leave Registers",
    jurisdiction: "Central & State",
    category: "SAFETY_HOURS",
    eligibility: "All covered employees/workers based on shift & establishment category",
    calculationRuleSummary: "Configure shift length, break, grace minutes, weekly off & OT multiplier in Payroll/Shift Settings.",
    effectiveDate: "",
    sourceNotification: "Enter State Shops/Factory Rule Citation",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 5,
    professionalWarning: "Verify quarterly overtime hour caps, women night-shift consent & safety conditions under state rules."
  },
  {
    id: "shops_establishments",
    legislation: "State Shops & Commercial Establishments Act",
    jurisdiction: "State-Specific",
    category: "STATE_REGISTRATION",
    eligibility: "Commercial offices, retail shops, warehouses, restaurants & IT/service MSMEs",
    calculationRuleSummary: "Tracks registration validity, renewal reminders, holiday lists & statutory leave rules per branch state.",
    effectiveDate: "",
    sourceNotification: "Enter State Registration Certificate & Act Citation",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "ANNUAL",
    dueDayOfMonth: 31,
    professionalWarning: "Each Indian state prescribes its own registration, national/festival holiday & earned-leave rules."
  },
  {
    id: "professional_tax",
    legislation: "State Professional Tax (PT)",
    jurisdiction: "State-Specific",
    category: "TAX",
    eligibility: "Salaried employees in PT-levying states (some states have gender/month-specific slabs)",
    calculationRuleSummary: "Configure state-wise gross salary slabs, gender rules & special month tax (e.g., Feb/Mar) in Payroll Rules.",
    effectiveDate: "",
    sourceNotification: "Enter State PT Schedule Notification",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 20,
    professionalWarning: "Not all Indian states levy Professional Tax; verify PTRC/PTEC registration & due dates for every branch state."
  },
  {
    id: "income_tax_tds",
    legislation: "Income-tax TDS on Salary (Form 24Q / Form 16)",
    jurisdiction: "Central (CBDT)",
    category: "TAX",
    eligibility: "Employees exceeding applicable annual taxable income slabs under chosen tax regime",
    calculationRuleSummary: "Configure Old/New regime annual slabs, standard deduction, rebate threshold, cess % — or override monthly TDS per employee.",
    effectiveDate: "",
    sourceNotification: "Enter Applicable Finance Act / CBDT Circular",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "MONTHLY",
    dueDayOfMonth: 7,
    professionalWarning: "Verify annual Union Budget slab changes, surcharge, regime opt-in & Form 24Q filing deadlines with your CA."
  },
  {
    id: "dpdp_2023",
    legislation: "Digital Personal Data Protection Act, 2023 (Employee PII)",
    jurisdiction: "Central",
    category: "DATA_PRIVACY",
    eligibility: "All Indian employers processing digital employee personal data",
    calculationRuleSummary: "Separates sensitive PII (PAN/Bank/UAN/ESIC) in restricted subcollection; masks UI values; provides DPDP Employee Notice template & audit trail.",
    effectiveDate: "",
    sourceNotification: "Enter DPDP Rules Notification No. / Date",
    lastVerifiedDate: "",
    nextReviewDate: "",
    verificationStatus: "VERIFY_WITH_CA",
    reminderFrequency: "ANNUAL",
    dueDayOfMonth: 31,
    professionalWarning: "Review consent/legitimate-use employment basis, retention schedules & breach notification obligations with legal counsel."
  }
]);

export function createBlankComplianceConfig() {
  return {
    epf: { enabled: false, employeeRatePct: 0, employerRatePct: 0, wageCeilingInr: 0, capAtCeiling: true, wageBase: "BASIC", verificationStatus: "VERIFY_WITH_CA" },
    esi: { enabled: false, employeeRatePct: 0, employerRatePct: 0, grossCeilingInr: 0, verificationStatus: "VERIFY_WITH_CA" },
    overtime: { enabled: false, multiplier: 0, standardHoursPerDay: 8, verificationStatus: "VERIFY_WITH_CA" },
    professionalTax: { enabled: false, defaultState: "", slabs: [], verificationStatus: "VERIFY_WITH_CA" },
    tds: { enabled: false, standardDeductionInr: 0, rebateThresholdInr: 0, cessPct: 0, slabs: [], verificationStatus: "VERIFY_WITH_CA" },
    gratuity: { enabled: false, minYears: 5, numeratorDays: 15, denominatorDays: 26, capInr: 0, provisionPct: 0, verificationStatus: "VERIFY_WITH_CA" },
    updatedAtIso: todayIsoIst()
  };
}

// ==============================================================================
// 6. EDITABLE HR POLICY & LETTER TEMPLATES (XSS-Safe Print-Ready HTML)
// ==============================================================================
export const DEFAULT_POLICY_TEMPLATES = Object.freeze([
  {
    id: "pol_leave",
    title: "Leave & Holiday Policy",
    category: "LEAVE",
    body: "Employees are eligible for leave types configured under the company's Leave Policy (e.g., Casual Leave, Sick Leave, Earned/Privilege Leave, and statutory leaves as applicable). Leave requests should be submitted via HRMSFlow Employee Self-Service before taking planned leave. National & festival holidays follow the branch state calendar."
  },
  {
    id: "pol_attendance",
    title: "Attendance, Shift & Overtime Policy",
    category: "ATTENDANCE",
    body: "Employees must mark daily check-in and check-out on HRMSFlow (web or mobile). Grace periods apply as configured per shift. Missed punches require an Attendance Correction Request approved by the reporting manager. Overtime requires prior manager approval and follows state working-hour rules."
  },
  {
    id: "pol_code_of_conduct",
    title: "Workplace Conduct & Anti-Harassment Policy",
    category: "CONDUCT",
    body: "We are committed to a respectful, safe, harassment-free workplace. Employees must comply with company asset care, confidentiality, attendance discipline, and applicable POSH Internal Committee / grievance mechanisms. Please contact HR Admin for complaints or guidance."
  },
  {
    id: "pol_dpdp_privacy",
    title: "DPDP Employee Personal Data Notice",
    category: "PRIVACY",
    body: "Your personal, employment, bank, and statutory identification details are processed solely for employment administration, payroll, statutory filings, benefits, and workplace security. Sensitive fields are access-restricted and masked in routine screens. Contact HR Admin to review, correct, or request records of your personal data as permitted by law."
  }
]);

export function renderLetterHtml({ letterType, company, employee, extra = {} }) {
  const coName = escapeHtml(company?.name || "Your Organization");
  const coAddr = escapeHtml([company?.city, company?.state].filter(Boolean).join(", "));
  const coGstin = company?.gstin ? `GSTIN: ${escapeHtml(company.gstin)}` : "";
  const empName = escapeHtml(employee?.name || "Employee Name");
  const empCode = escapeHtml(employee?.empCode || "");
  const desig = escapeHtml(employee?.designation || "Team Member");
  const dept = escapeHtml(employee?.department || "");
  const branch = escapeHtml(employee?.branch || "");
  const doj = escapeHtml(employee?.dateOfJoining || todayIsoIst());
  const issueDate = escapeHtml(extra.issueDate || todayIsoIst());
  const ctc = formatInr(extra.ctcMonthly || employee?.monthlyGross || 0);

  let title = "Official HR Letter";
  let bodyHtml = "";
  if (letterType === "OFFER") {
    title = "Offer of Employment";
    bodyHtml = `<p>Dear <strong>${empName}</strong>,</p>
      <p>We are pleased to offer you the position of <strong>${desig}</strong>${dept ? ` in the <strong>${dept}</strong> department` : ""}${branch ? ` at our <strong>${branch}</strong> location` : ""} with <strong>${coName}</strong>.</p>
      <p>Your proposed monthly gross remuneration is <strong>${ctc}</strong> (subject to applicable statutory deductions as configured and notified). Expected joining date: <strong>${doj}</strong>.</p>
      <p>${escapeHtml(extra.customNote || "Please confirm acceptance by replying with a signed copy and standard onboarding documents.")}</p>`;
  } else if (letterType === "APPOINTMENT") {
    title = "Appointment Letter";
    bodyHtml = `<p>Dear <strong>${empName}</strong> (${empCode}),</p>
      <p>Following your acceptance, we confirm your appointment as <strong>${desig}</strong> effective <strong>${doj}</strong>${dept ? `, Department: <strong>${dept}</strong>` : ""}${branch ? `, Location: <strong>${branch}</strong>` : ""}.</p>
      <p>Your monthly gross compensation structure is <strong>${ctc}</strong>. Notice period: <strong>${escapeHtml(String(extra.noticeDays || employee?.noticePeriodDays || 30))} days</strong>. You agree to follow company policies, working hours, confidentiality, and asset-care rules.</p>
      <p>${escapeHtml(extra.customNote || "We look forward to a productive association.")}</p>`;
  } else if (letterType === "CONFIRMATION") {
    title = "Confirmation of Employment";
    bodyHtml = `<p>Dear <strong>${empName}</strong> (${empCode}),</p>
      <p>We are pleased to confirm your employment with <strong>${coName}</strong> as <strong>${desig}</strong> effective <strong>${issueDate}</strong>. All other terms of your appointment letter remain unchanged.</p>`;
  } else if (letterType === "PROMOTION") {
    title = "Promotion & Role Revision Letter";
    bodyHtml = `<p>Dear <strong>${empName}</strong> (${empCode}),</p>
      <p>In recognition of your contribution, we are pleased to promote you to <strong>${escapeHtml(extra.newDesignation || desig)}</strong> effective <strong>${issueDate}</strong>, with revised monthly gross remuneration of <strong>${ctc}</strong>.</p>`;
  } else if (letterType === "TRANSFER") {
    title = "Branch / Department Transfer Order";
    bodyHtml = `<p>Dear <strong>${empName}</strong> (${empCode}),</p>
      <p>This is to inform you that you are transferred to <strong>${escapeHtml(extra.newBranch || branch)}</strong>${extra.newDepartment ? ` (${escapeHtml(extra.newDepartment)})` : ""} effective <strong>${issueDate}</strong>. Please complete handover formalities prior to reporting.</p>`;
  } else if (letterType === "RELIEVING") {
    title = "Relieving Letter";
    bodyHtml = `<p>Dear <strong>${empName}</strong> (${empCode}),</p>
      <p>With reference to your resignation, you are relieved from your duties as <strong>${desig}</strong> with <strong>${coName}</strong> effective close of business on <strong>${escapeHtml(extra.lastWorkingDay || issueDate)}</strong>. We wish you success in future endeavours.</p>`;
  } else if (letterType === "EXPERIENCE") {
    title = "Experience Certificate";
    bodyHtml = `<p><strong>TO WHOMSOEVER IT MAY CONCERN</strong></p>
      <p>This is to certify that <strong>${empName}</strong> (${empCode}) was employed with <strong>${coName}</strong> as <strong>${desig}</strong>${dept ? ` in ${dept}` : ""} from <strong>${doj}</strong> to <strong>${escapeHtml(extra.lastWorkingDay || issueDate)}</strong>.</p>
      <p>${escapeHtml(extra.customNote || "During the tenure, conduct and performance were satisfactory. We wish all the best for the future.")}</p>`;
  }

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title} — ${empName}</title>
    <style>body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;max-width:760px;margin:28px auto;padding:24px;color:#0f172a;line-height:1.6;}
    .hdr{border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:22px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;}
    .co{font-size:20px;font-weight:900;color:#0B1120;}.meta{font-size:12px;color:#475569;}.title{text-align:center;font-size:18px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;margin:18px 0 22px;color:#1D4ED8;}
    .sig{margin-top:46px;display:flex;justify-content:space-between;font-size:13px;}.note{margin-top:26px;font-size:11px;color:#64748b;border-top:1px solid #cbd5e1;padding-top:8px;}
    @media print{button{display:none;}body{margin:0;padding:12px;}}</style></head><body>
    <div style="text-align:right;margin-bottom:12px;"><button onclick="window.print()" style="padding:8px 14px;background:#2563EB;color:#fff;border:0;border-radius:8px;font-weight:700;cursor:pointer;">🖨 Print / Save PDF</button></div>
    <div class="hdr"><div><div class="co">${coName}</div><div class="meta">${coAddr}${coGstin ? ` · ${coGstin}` : ""}</div></div><div class="meta">Date: <strong>${issueDate}</strong><br/>Ref: ${empCode || "HR"}</div></div>
    <div class="title">${title}</div>${bodyHtml}
    <div class="sig"><div>For <strong>${coName}</strong><br/><br/><br/>Authorized Signatory</div><div style="text-align:right;">Accepted &amp; Received<br/><br/><br/><strong>${empName}</strong></div></div>
    <div class="note">Generated by FlowVerse-ERP HRMSFlow (${HRMS_SHORT_VERSION}). Review statutory clauses with your legal advisor where applicable.</div>
    </body></html>`;
}

export function renderPayslipHtml({ company, line, bankMasked = "", uanMasked = "", esicMasked = "" }) {
  const earnRows = [
    ["Basic Salary", line.earnings.basic],
    ["HRA", line.earnings.hra],
    ["Conveyance", line.earnings.conveyance],
    ["Special Allowance", line.earnings.specialAllowance],
    ["Other Allowance", line.earnings.otherAllowance],
    ["Overtime Pay", line.earnings.overtimePay],
    ["Bonus / Incentive", line.earnings.bonusPay]
  ].filter(([, v]) => Number(v) > 0);
  const dedRows = [
    ["Employee PF", line.deductions.empPf],
    ["Employee ESI", line.deductions.empEsi],
    ["Professional Tax", line.deductions.professionalTax],
    ["Income Tax TDS", line.deductions.tdsMonthly],
    ["Advance / Loan Recovery", line.deductions.advanceRecovery],
    ["Other Deduction", line.deductions.otherDeduction]
  ].filter(([, v]) => Number(v) > 0);
  const maxLen = Math.max(earnRows.length, dedRows.length, 1);
  let rowsHtml = "";
  for (let i = 0; i < maxLen; i++) {
    const e = earnRows[i];
    const d = dedRows[i];
    rowsHtml += `<tr><td>${e ? escapeHtml(e[0]) : ""}</td><td class="r">${e ? formatInr(e[1]) : ""}</td><td>${d ? escapeHtml(d[0]) : ""}</td><td class="r">${d ? formatInr(d[1]) : ""}</td></tr>`;
  }
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Payslip ${escapeHtml(line.empCode)} ${escapeHtml(line.monthStr)}</title>
    <style>body{font-family:system-ui,-apple-system,sans-serif;max-width:800px;margin:20px auto;padding:18px;color:#0f172a;font-size:13px;}
    h2{margin:0;color:#0B1120;}.sub{color:#475569;font-size:12px;margin:4px 0 14px;}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin-bottom:14px;}
    table{width:100%;border-collapse:collapse;}th,td{border:1px solid #cbd5e1;padding:7px 9px;text-align:left;}th{background:#0B1120;color:#fff;}
    .r{text-align:right;font-variant-numeric:tabular-nums;}.tot{background:#eff6ff;font-weight:800;}.net{margin-top:14px;padding:12px 14px;background:#ecfdf5;border:1px solid #10b981;border-radius:8px;font-size:16px;font-weight:900;display:flex;justify-content:space-between;}
    @media print{button{display:none;}}</style></head><body>
    <div style="text-align:right;margin-bottom:10px;"><button onclick="window.print()" style="padding:7px 14px;background:#2563EB;color:#fff;border:0;border-radius:8px;font-weight:700;cursor:pointer;">🖨 Print / Save PDF</button></div>
    <h2>${escapeHtml(company?.name || "Organization")} — Salary Payslip</h2>
    <div class="sub">Month: <strong>${escapeHtml(line.monthStr)}</strong> · ${escapeHtml([company?.city, company?.state].filter(Boolean).join(", "))}</div>
    <div class="grid">
      <div><strong>Employee:</strong> ${escapeHtml(line.employeeName)} (${escapeHtml(line.empCode)})</div>
      <div><strong>Department / Branch:</strong> ${escapeHtml(line.department || "—")} / ${escapeHtml(line.branch || "—")}</div>
      <div><strong>Payable / Calendar Days:</strong> ${line.payableDays} / ${line.calendarDays} (LOP: ${line.lopDays})</div>
      <div><strong>Bank / UAN / ESIC:</strong> ${escapeHtml(bankMasked || "—")} · ${escapeHtml(uanMasked || "—")} · ${escapeHtml(esicMasked || "—")}</div>
    </div>
    <table><thead><tr><th>Earnings</th><th class="r">Amount</th><th>Deductions</th><th class="r">Amount</th></tr></thead>
    <tbody>${rowsHtml}<tr class="tot"><td>Gross Earnings</td><td class="r">${formatInr(line.grossEarnings)}</td><td>Total Deductions</td><td class="r">${formatInr(line.totalDeductions)}</td></tr></tbody></table>
    <div class="net"><span>Net Pay (Rounded)</span><span>${formatInr(line.netPay)}</span></div>
    <p style="font-size:11px;color:#64748b;margin-top:10px;">Employer Contributions (CTC): PF ${formatInr(line.employerContributions.erPf)} · ESI ${formatInr(line.employerContributions.erEsi)} · Gratuity Prov. ${formatInr(line.employerContributions.erGratuityProvision)} · Monthly CTC: ${formatInr(line.ctcMonthly)}. Computer-generated via FlowVerse-ERP HRMSFlow (${HRMS_SHORT_VERSION}).</p>
    </body></html>`;
}

// ==============================================================================
// 7. SAFE CSV (RFC-4180 + FORMULA INJECTION PROTECTION) & EXCEL (.XLS) EXPORTERS
// ==============================================================================
export function sanitizeCsvCell(val) {
  let s = String(val ?? "");
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function rowsToCsv(headers = [], rows = []) {
  const lines = [headers.map(sanitizeCsvCell).join(",")];
  for (const r of rows) {
    lines.push(headers.map((_, idx) => sanitizeCsvCell(r[idx])).join(","));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export function parseCsvText(text = "") {
  const src = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const nxt = src[i + 1];
    if (inQ) {
      if (ch === '"' && nxt === '"') { cell += '"'; i += 1; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && nxt === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  if (!rows.length) return { headers: [], records: [] };
  const headers = rows[0].map((h) => String(h || "").trim());
  const records = rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = vals[idx] ?? ""; });
    return obj;
  });
  return { headers, records };
}

export function buildExcelSpreadsheetMl(sheets = []) {
  const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeVal = (v) => {
    if (typeof v === "number" && Number.isFinite(v)) {
      return `<Data ss:Type="Number">${v}</Data>`;
    }
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `<Data ss:Type="String">${esc(s)}</Data>`;
  };
  const wsXml = (sheets || [])
    .map((sh) => {
      const name = esc(String(sh.name || "Sheet").slice(0, 31).replace(/[\\/?*[\]:]/g, "-"));
      const hRow = `<Row>${(sh.headers || []).map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${esc(h)}</Data></Cell>`).join("")}</Row>`;
      const dRows = (sh.rows || []).map((r) => `<Row>${r.map((c) => `<Cell>${safeVal(c)}</Cell>`).join("")}</Row>`).join("");
      return `<Worksheet ss:Name="${name}"><Table>${hRow}${dRows}</Table></Worksheet>`;
    })
    .join("");
  return `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles><Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0B1120" ss:Pattern="Solid"/></Style></Styles>` +
    `${wsXml}</Workbook>`;
}

// ==============================================================================
// 8. OPTIONAL FLOWVERSE 5-APP NON-DESTRUCTIVE INTEGRATION MAPPER
//    Maps HRMSFlow employee/branch/department references WITHOUT duplicating records
//    or overwriting authoritative records in other FlowVerse modules.
// ==============================================================================
export const FLOWVERSE_HRMS_LINKS = Object.freeze([
  { appId: "distribution", name: "DistributionFlow-ERP", linkScope: "Sales team & field-rep hierarchy mapping", authoritativeSource: "HRMSFlow (Employee), DMS (Beats & Orders)" },
  { appId: "retail", name: "RetailFlow POS", linkScope: "Store cashier roster & attendance linkage", authoritativeSource: "HRMSFlow (Attendance/Leave), RetailFlow (POS Bills)" },
  { appId: "restaurant", name: "RestaurantFlow", linkScope: "Restaurant staff, shifts & role sync reference", authoritativeSource: "HRMSFlow (Shifts/Pay), RestaurantFlow (KDS/Bills)" },
  { appId: "stock", name: "StockFlow-ERP", linkScope: "Warehouse incharge & permission reference", authoritativeSource: "HRMSFlow (HR Master), StockFlow (Warehouses/Ledger)" },
  { appId: "build", name: "BuildFlow-ERP", linkScope: "Project/site engineers & labour attendance link", authoritativeSource: "HRMSFlow (Staff/Wages), BuildFlow (Projects/DPR/RA)" }
]);

export function mapEmployeesToLinkedModulePreview(employees = [], targetAppId = "") {
  const roleHintMap = {
    distribution: ["sales", "field", "territory", "asm", "distributor", "order"],
    retail: ["cashier", "store", "retail", "pos", "counter", "billing"],
    restaurant: ["steward", "waiter", "chef", "kitchen", "restaurant", "cafe", "bar"],
    stock: ["warehouse", "storekeeper", "inventory", "dispatch", "godown", "stock"],
    build: ["site", "project", "civil", "engineer", "mason", "labour", "contractor", "supervisor"]
  };
  const hints = roleHintMap[String(targetAppId || "").toLowerCase()] || [];
  return (employees || [])
    .filter((e) => String(e.status || "ACTIVE").toUpperCase() === "ACTIVE")
    .map((e) => {
      const hay = `${e.department || ""} ${e.designation || ""} ${e.linkedApp || ""}`.toLowerCase();
      const matched = e.linkedApp === targetAppId || hints.some((h) => hay.includes(h));
      return {
        empId: e.id,
        empCode: e.empCode,
        name: e.name,
        branch: e.branch || "",
        department: e.department || "",
        designation: e.designation || "",
        linkedApp: e.linkedApp || "",
        suggestedForTarget: matched
      };
    })
    .filter((x) => x.suggestedForTarget);
}

// ==============================================================================
// 9. DASHBOARD & ANALYTICS SUMMARY ENGINE
// ==============================================================================
export function computeHrDashboardStats({ employees = [], attendance = [], leaves = [], payrollRuns = [], exits = [], vacancies = [], expenses = [] }) {
  const activeEmps = employees.filter((e) => String(e.status || "ACTIVE").toUpperCase() === "ACTIVE");
  const separatedEmps = employees.filter((e) => ["RESIGNED", "TERMINATED", "SEPARATED"].includes(String(e.status || "").toUpperCase()));
  const totalEver = Math.max(1, activeEmps.length + separatedEmps.length);
  const attritionPct = round2((separatedEmps.length / totalEver) * 100);
  const today = todayIsoIst();
  const todayAtt = attendance.filter((a) => a.dateStr === today);
  const presentToday = todayAtt.filter((a) => ["PRESENT", "PRESENT_INCOMPLETE", "HALF_DAY", "WEEKLY_OFF_WORKED"].includes(a.status)).length;
  const absentToday = Math.max(0, activeEmps.length - presentToday);
  const absenteeismPct = activeEmps.length > 0 ? round2((absentToday / activeEmps.length) * 100) : 0;

  const pendingLeaves = leaves.filter((l) => l.status === "PENDING").length;
  const pendingExpenses = expenses.filter((x) => x.status === "PENDING").length;
  const pendingExits = exits.filter((x) => x.status === "OPEN").length;
  const openVacancies = vacancies.filter((v) => v.status === "OPEN").length;

  const leaveLiabilityInr = round2(
    activeEmps.reduce((sum, e) => {
      const bal = Number(e.leaveBalance?.EL ?? e.leaveBalance?.PL ?? 0);
      const daily = Number(e.monthlyBasic || e.monthlyGross || 0) / 30;
      return sum + Math.max(0, bal) * daily;
    }, 0)
  );

  const latestRun = [...payrollRuns].sort((a, b) => String(b.monthStr || "").localeCompare(String(a.monthStr || "")))[0] || null;
  const deptCounts = {};
  const deptCost = {};
  for (const e of activeEmps) {
    const d = e.department || "Unassigned";
    deptCounts[d] = (deptCounts[d] || 0) + 1;
    deptCost[d] = round2((deptCost[d] || 0) + Number(e.monthlyGross || 0));
  }

  return {
    activeCount: activeEmps.length,
    separatedCount: separatedEmps.length,
    attritionPct,
    presentToday,
    absentToday,
    absenteeismPct,
    pendingLeaves,
    pendingExpenses,
    pendingExits,
    openVacancies,
    leaveLiabilityInr,
    latestPayrollMonth: latestRun?.monthStr || "—",
    latestPayrollNet: round2(latestRun?.totalNetPay || 0),
    latestPayrollCtc: round2(latestRun?.totalCtc || 0),
    deptCounts,
    deptCost
  };
}
