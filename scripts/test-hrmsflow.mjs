#!/usr/bin/env node
/**
 * HRMSFlow Automated Unit, Payroll, Compliance, Security & Import/Export Test Suite (v33.0.0)
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const ROOT = process.cwd();
const hr = await import(new URL("../hrms/hrms-engine.js", import.meta.url));

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✔ [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✖ [FAIL] ${name}: ${err.message}`);
  }
}

console.log("=== HRMSFlow v33.0 Automated Calculation, Compliance & RBAC Test Suite ===");

await test("Employee code generation & deterministic keys prevent duplicates", () => {
  assert.equal(hr.generateEmployeeCode({ prefix: "EMP", branchCode: "BLR", seq: 7 }), "EMP-BLR-0007");
  assert.equal(hr.buildDeterministicHrKey("emp", "Rohan Kulkarni"), hr.buildDeterministicHrKey("emp", "  rohan  kulkarni "));
});

await test("PII masking protects Bank A/C, PAN & UAN in routine views", () => {
  assert.equal(hr.maskSensitiveValue("123456789012", 4), "********9012");
  assert.equal(hr.maskSensitiveValue("ABCDE1234F", 4), "******234F");
  assert.equal(hr.maskSensitiveValue(""), "—");
});

await test("Attendance handles day shift, grace minutes, late arrival, early exit & overtime", () => {
  const m = hr.computeAttendanceMetrics({ checkIn: "10:00", checkOut: "19:30", shiftStart: "09:30", shiftEnd: "18:30", graceInMin: 15, graceOutMin: 10, breakMin: 30 });
  assert.equal(m.status, "PRESENT");
  assert.equal(m.lateMin, 15); // 10:00 - (09:30 + 15) = 15m
  assert.equal(m.earlyOutMin, 0);
  assert.equal(m.workedMin, 540);
  assert.equal(m.overtimeMin, 30); // 540 - (540-30) = 30m
});

await test("Attendance handles overnight shift (22:00 -> 06:00) cleanly", () => {
  const m = hr.computeAttendanceMetrics({ checkIn: "22:00", checkOut: "06:00", shiftStart: "22:00", shiftEnd: "06:00", graceInMin: 10, breakMin: 30 });
  assert.equal(m.status, "PRESENT");
  assert.equal(m.workedMin, 450);
  assert.equal(m.lateMin, 0);
});

await test("Attendance recognizes holidays & half-day threshold", () => {
  assert.equal(hr.computeAttendanceMetrics({ checkIn: "", checkOut: "", isHoliday: true }).status, "HOLIDAY");
  assert.equal(hr.computeAttendanceMetrics({ checkIn: "09:30", checkOut: "14:30", breakMin: 0 }).status, "HALF_DAY");
});

await test("Leave validation rejects overlapping dates, insufficient balance & holiday-only ranges", () => {
  const overlap = hr.validateLeaveApplication({
    employeeId: "e1", leaveType: "CL", fromDate: "2026-12-28", toDate: "2026-12-30",
    existingLeaves: [{ employeeId: "e1", status: "APPROVED", fromDate: "2026-12-29", toDate: "2026-12-31" }],
    availableBalance: 10
  });
  assert.equal(overlap.valid, false);
  const lowBal = hr.validateLeaveApplication({
    employeeId: "e1", leaveType: "CL", fromDate: "2026-12-28", toDate: "2026-12-30", availableBalance: 1
  });
  assert.equal(lowBal.valid, false);
  const holOnly = hr.validateLeaveApplication({
    employeeId: "e1", leaveType: "CL", fromDate: "2027-01-26", toDate: "2027-01-26", holidayDates: ["2027-01-26"], availableBalance: 5
  });
  assert.equal(holOnly.valid, false);
});

await test("Leave encashment uses configurable divisor cleanly", () => {
  assert.equal(hr.computeLeaveEncashment({ days: 10, monthlyBaseForEncashment: 30000, divisorDays: 30 }), 10000);
  assert.equal(hr.computeLeaveEncashment({ days: 5, monthlyBaseForEncashment: 26000, divisorDays: 26 }), 5000);
});

await test("Payroll reconciliation exact invariant with configurable PF, ESI, PT, TDS & OT", () => {
  const line = hr.computeEmployeePayrollLine({
    employee: { id: "e1", empCode: "EMP-1", name: "Test Staff", workState: "Karnataka", payType: "MONTHLY" },
    salaryStructure: { basic: 20000, hra: 8000, specialAllowance: 2000 },
    monthStr: "2026-12", totalCalendarDays: 31, payableDays: 31, overtimeHours: 2, advanceRecovery: 500,
    complianceConfig: {
      epf: { enabled: true, employeeRatePct: 12, employerRatePct: 12, wageCeilingInr: 15000, capAtCeiling: true, wageBase: "BASIC", verificationStatus: "VERIFIED" },
      esi: { enabled: false },
      overtime: { enabled: true, multiplier: 2, standardHoursPerDay: 8 },
      professionalTax: { enabled: true, defaultState: "Karnataka", verificationStatus: "VERIFIED", slabs: [{ state: "Karnataka", minGross: 25000, maxGross: null, monthlyTaxInr: 200, gender: "ANY" }] },
      tds: { enabled: true, standardDeductionInr: 75000, rebateThresholdInr: 0, cessPct: 4, verificationStatus: "VERIFIED", slabs: [{ min: 0, max: 300000, ratePct: 0 }, { min: 300000, max: null, ratePct: 10 }] },
      gratuity: { enabled: true, provisionPct: 4.81 }
    }
  });
  assert.equal(line.deductions.empPf, 1800);
  assert.equal(line.employerContributions.erPf, 1800);
  assert.equal(line.deductions.professionalTax, 200);
  assert.equal(line.rawNetPay, hr.round2(line.grossEarnings - line.totalDeductions));
  assert.equal(line.ctcMonthly, hr.round2(line.grossEarnings + line.totalEmployerContrib));
  assert.equal(line.netPayNegativeBlocked, false);
});

await test("Payroll blocks negative net pay when deductions exceed gross earnings", () => {
  const line = hr.computeEmployeePayrollLine({
    employee: { id: "e2", empCode: "EMP-2", name: "Test Adv", payType: "MONTHLY" },
    salaryStructure: { basic: 10000 },
    monthStr: "2026-12", totalCalendarDays: 30, payableDays: 30, advanceRecovery: 15000,
    complianceConfig: hr.createBlankComplianceConfig()
  });
  assert.equal(line.netPayNegativeBlocked, true);
  assert.equal(line.netPay, 0);
});

await test("Daily wage payroll calculates strictly on payable days without proration division", () => {
  const line = hr.computeEmployeePayrollLine({
    employee: { id: "e3", empCode: "EMP-3", name: "Daily Worker", payType: "DAILY", dailyRate: 600 },
    salaryStructure: { payType: "DAILY", dailyRate: 600 },
    monthStr: "2026-12", totalCalendarDays: 31, payableDays: 20,
    complianceConfig: hr.createBlankComplianceConfig()
  });
  assert.equal(line.earnings.basic, 12000);
  assert.equal(line.netPay, 12000);
});

await test("Blank compliance config has ZERO invented active statutory rates (all VERIFY_WITH_CA)", () => {
  const cfg = hr.createBlankComplianceConfig();
  assert.equal(cfg.epf.enabled, false);
  assert.equal(cfg.esi.enabled, false);
  assert.equal(cfg.professionalTax.enabled, false);
  assert.equal(cfg.tds.enabled, false);
  assert.equal(cfg.gratuity.enabled, false);
  assert.equal(hr.DEFAULT_COMPLIANCE_REGISTER.length, 15);
  assert.ok(hr.DEFAULT_COMPLIANCE_REGISTER.every((r) => r.verificationStatus === "VERIFY_WITH_CA"));
});

await test("Full & Final Settlement computes payable, gratuity eligibility & recoveries accurately", () => {
  const fnf = hr.computeFullAndFinalSettlement({
    unpaidDays: 10, monthlyGross: 30000, monthlyBasic: 26000, divisorDays: 30,
    encashableLeaveDays: 6, bonusDue: 2000, yearsOfService: 5,
    gratuityRule: { enabled: true, minYears: 5, numeratorDays: 15, denominatorDays: 26 },
    noticeShortfallDays: 5, assetRecoveryAmount: 1000, pendingAdvance: 2000
  });
  assert.equal(fnf.unpaidSalary, 10000);
  assert.equal(fnf.gratuityAmount, 75000); // 26000 * 15 * 5 / 26
  assert.equal(fnf.totalRecoveries, 8000); // 5000 notice + 1000 asset + 2000 advance
  assert.equal(fnf.netSettlement, hr.round2(fnf.totalPayable - fnf.totalRecoveries));
});

await test("CSV export neutralizes Excel formula injection & parses RFC-4180 round-trip", () => {
  const csv = hr.rowsToCsv(["Name", "Note"], [["=CMD()", "Hello, \"World\""]]);
  assert.ok(csv.includes("'=CMD()"));
  const parsed = hr.parseCsvText(csv);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].Note, 'Hello, "World"');
});

await test("Excel SpreadsheetML XML & XSS-safe Letter/Payslip rendering", () => {
  const xls = hr.buildExcelSpreadsheetMl([{ name: "Payroll", headers: ["Name", "Net"], rows: [["<script>x</script>", 25000]] }]);
  assert.ok(xls.includes("&lt;script&gt;") && !xls.includes("<script>x</script>"));
  const letter = hr.renderLetterHtml({ letterType: "APPOINTMENT", company: { name: "Acme <India>" }, employee: { name: "<b>Eve</b>", empCode: "EMP-1" } });
  assert.ok(letter.includes("&lt;b&gt;Eve&lt;/b&gt;") && !letter.includes("<b>Eve</b>"));
});

await test("RBAC matrix enforces strict owner, HR maker-checker, employee & CA read-only boundaries", () => {
  assert.equal(hr.hasHrmsPermission("workspace_owner", "approvePayroll"), true);
  assert.equal(hr.hasHrmsPermission("hr_admin", "runPayroll"), true);
  assert.equal(hr.hasHrmsPermission("hr_admin", "approvePayroll"), false);
  assert.equal(hr.hasHrmsPermission("employee", "manageEmployees"), false);
  assert.equal(hr.hasHrmsPermission("employee", "selfService"), true);
  assert.equal(hr.hasHrmsPermission("ca_auditor", "manageCompliance"), false);
  assert.equal(hr.hasHrmsPermission("ca_auditor", "viewSensitivePii"), false);
});

await test("FlowVerse 5-app non-destructive mapper links roles cleanly without duplicating employees", () => {
  const res = hr.mapEmployeesToLinkedModulePreview([
    { id: "e1", empCode: "E1", name: "Rep", department: "Sales", designation: "Field Sales", status: "ACTIVE" },
    { id: "e2", empCode: "E2", name: "Cash", department: "Store", designation: "Cashier", status: "ACTIVE" },
    { id: "e3", empCode: "E3", name: "Old", department: "Sales", designation: "Field Sales", status: "SEPARATED" }
  ], "distribution");
  assert.equal(res.length, 1);
  assert.equal(res[0].empId, "e1");
});

await test("firestore.rules enforces hr_orgs isolation, sensitive PII protection & immutable payroll_runs", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /hr_orgs/{orgId}"));
  assert.ok(rules.includes("match /employee_sensitive/{empId}"));
  assert.ok(rules.includes("match /payroll_runs/{runId}"));
  assert.ok(rules.includes("function isHrMgr(orgId)"));
  assert.ok(rules.includes("function isHrApprover(orgId)"));
  assert.ok(rules.includes("'hrms'"));
  assert.ok(rules.includes("'hr_admin'"));
});

console.log(`\nHRMSFlow Unit Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
