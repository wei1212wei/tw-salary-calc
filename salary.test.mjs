import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMonthlySalary, calculateOvertimePay, formatTwd } from './salary.js';

test('calculateMonthlySalary computes labor/health insurance, 6% pension, net take-home and annual tax saved', () => {
  const res = calculateMonthlySalary({
    monthlySalary: 60000,
    mealAllowance: 3000,
    laborInsured: 45800,
    healthInsured: 60800,
    laborRatePct: 12.5,
    healthRatePct: 5.17,
    dependents: 0,
    selfPensionPct: 6,
    pensionTier: 60800,
    marginalTaxPct: 12
  });

  // labor = round(45800 * 0.125 * 0.2) = 1145
  // health = round(60800 * 0.0517 * 0.3) = 943
  // selfPension = round(60800 * 0.06) = 3648
  // net = 60000 - 1145 - 943 - 3648 = 54264
  // annualSelfPension = 43776, taxSaved (12%) = round(5253.12) = 5253
  assert.equal(res.laborEmployee, 1145);
  assert.equal(res.healthEmployee, 943);
  assert.equal(res.selfPensionMonthly, 3648);
  assert.equal(res.employerPension, 3648);
  assert.equal(res.netMonthlyTakeHome, 54264);
  assert.equal(res.annualSelfPension, 43776);
  assert.equal(res.annualTaxSaved, 5253);
  assert.equal(formatTwd(res.netMonthlyTakeHome), 'NT$ 54,264');
});

test('health insurance caps billed dependents at 3 per Taiwan NHI rules', () => {
  const dep3 = calculateMonthlySalary({ healthInsured: 50000, healthRatePct: 5.17, dependents: 3 });
  const dep6 = calculateMonthlySalary({ healthInsured: 50000, healthRatePct: 5.17, dependents: 6 });
  assert.equal(dep3.healthEmployee, dep6.healthEmployee);
});

test('calculateOvertimePay accurately applies Taiwan Labor Standards Act Art. 24 multipliers', () => {
  // monthly = 48,000 -> hourlyBase = 200
  const wd = calculateOvertimePay({ monthlySalary: 48000, dayType: 'weekday', hours: 4 });
  // 2h * 200 * 4/3 = 533.33, 2h * 200 * 5/3 = 666.67 -> total = 1200
  assert.equal(wd.hourlyBase, 200);
  assert.equal(wd.totalPay, 1200);

  const rd = calculateOvertimePay({ monthlySalary: 48000, dayType: 'restday', hours: 10 });
  // 2h*4/3 (533.33) + 6h*5/3 (2000) + 2h*8/3 (1066.67) = 3600
  assert.equal(rd.totalPay, 3600);

  const hol = calculateOvertimePay({ monthlySalary: 48000, dayType: 'holiday', hours: 8 });
  // 48000 / 30 = 1600
  assert.equal(hol.totalPay, 1600);
});
