// 2027 台灣薪資實領、勞退自提 6% 節稅＆勞基法第 24 條加班費純前端計算核心
// 說明：勞健保投保級距與費率皆開放使用者依最新政府公告自由微調；加班費倍率為勞基法第 24 條法定常數。

export const TAX_BRACKETS = [
  { rate: 5, label: '5%（綜合所得淨額 59 萬以下）' },
  { rate: 12, label: '12%（59 萬 ～ 133 萬）' },
  { rate: 20, label: '20%（133 萬 ～ 266 萬）' },
  { rate: 30, label: '30%（266 萬 ～ 498 萬）' },
  { rate: 40, label: '40%（498 萬以上）' }
];

function nonNeg(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * 計算每月薪資實領、勞健保自付額、勞退自提 6% 節稅效益
 * 預設參考台灣現行法定公式：
 * - 普通事故 + 就業保險合計約 12.5%，受僱勞工負擔 20%（實務費率可微調，勞保最高投保級距 45,800）
 * - 全民健保費率 5.17%，受僱勞工負擔 30%，眷屬最多計 3 口（超過 3 口免計）
 * - 伙食津貼免稅額每月最高 NT$3,000；勞退自提上限 6%（月提繳工資上限 150,000）全額免計入當年度薪資所得課稅
 */
export function calculateMonthlySalary({
  monthlySalary = 55000,
  mealAllowance = 3000,
  laborInsured = 45800,
  healthInsured = 57800,
  laborRatePct = 12.5,
  healthRatePct = 5.17,
  dependents = 0,
  selfPensionPct = 6,
  pensionTier = 57800,
  marginalTaxPct = 12
} = {}) {
  const gross = nonNeg(monthlySalary);
  const mealTaxFree = Math.min(nonNeg(mealAllowance), 3000, gross);

  // 勞保普通事故+就保：勞工負擔 20%（實務投保上限 45,800，但允許使用者自填）
  const laborBase = nonNeg(laborInsured);
  const laborEmployee = Math.round(laborBase * (nonNeg(laborRatePct) / 100) * 0.2);

  // 健保：本人 + 最多 3 口眷屬，勞工負擔 30%
  const healthBase = nonNeg(healthInsured);
  const billedDeps = Math.min(Math.floor(nonNeg(dependents)), 3);
  const healthEmployee = Math.round(healthBase * (nonNeg(healthRatePct) / 100) * 0.3 * (1 + billedDeps));

  // 勞退：提繳級距上限 150,000；雇主法定提撥 6%，個人自提 0%–6%
  const pensionBase = Math.min(nonNeg(pensionTier), 150000);
  const safeSelfPct = Math.min(Math.max(nonNeg(selfPensionPct), 0), 6);
  const employerPension = Math.round(pensionBase * 0.06);
  const selfPensionMonthly = Math.round(pensionBase * (safeSelfPct / 100));

  const netMonthlyTakeHome = Math.max(gross - laborEmployee - healthEmployee - selfPensionMonthly, 0);
  const annualSelfPension = selfPensionMonthly * 12;
  const taxRate = Math.min(nonNeg(marginalTaxPct), 40) / 100;
  const annualTaxSaved = Math.round(annualSelfPension * taxRate);

  // 每月應稅薪資（扣除 3,000 免稅伙食與勞退自提）
  const monthlyTaxableSalary = Math.max(gross - mealTaxFree - selfPensionMonthly, 0);

  return {
    gross: Math.round(gross),
    mealTaxFree: Math.round(mealTaxFree),
    laborEmployee,
    healthEmployee,
    employerPension,
    selfPensionMonthly,
    netMonthlyTakeHome: Math.round(netMonthlyTakeHome),
    monthlyTaxableSalary: Math.round(monthlyTaxableSalary),
    annualNetTakeHome: Math.round(netMonthlyTakeHome * 12),
    annualEmployerPension: employerPension * 12,
    annualSelfPension,
    annualTaxSaved,
    effectiveMonthlyValue: Math.round(netMonthlyTakeHome + employerPension + selfPensionMonthly + annualTaxSaved / 12)
  };
}

/**
 * 依台灣《勞動基準法》第 24 條計算加班費（月薪制平日每小時工資額 = 月薪 / 240）
 * - 平日延長工時：前 2 小時 × 4/3，第 3 小時起 × 5/3
 * - 休息日出勤：前 2 小時 × 4/3，第 3–8 小時 × 5/3，第 9 小時起 × 8/3
 * - 國定假日／例假（8 小時以內）：加發 1 日工資（月薪 / 30），超過 8 小時依平日延長倍率計
 */
export function calculateOvertimePay({
  monthlySalary = 55000,
  dayType = 'weekday',
  hours = 3
} = {}) {
  const gross = nonNeg(monthlySalary);
  const hrs = Math.min(nonNeg(hours), 12);
  const hourlyBase = gross / 240;

  let totalPay = 0;
  const breakdown = [];

  if (dayType === 'weekday') {
    const h1 = Math.min(hrs, 2);
    const h2 = Math.max(hrs - 2, 0);
    const p1 = hourlyBase * (4 / 3) * h1;
    const p2 = hourlyBase * (5 / 3) * h2;
    totalPay = p1 + p2;
    if (h1 > 0) breakdown.push({ label: `前 ${h1} 小時（× 4/3 ≈ 1.333 倍）`, pay: Math.round(p1) });
    if (h2 > 0) breakdown.push({ label: `第 3 小時起 ${h2} 小時（× 5/3 ≈ 1.667 倍）`, pay: Math.round(p2) });
  } else if (dayType === 'restday') {
    const h1 = Math.min(hrs, 2);
    const h2 = Math.min(Math.max(hrs - 2, 0), 6);
    const h3 = Math.max(hrs - 8, 0);
    const p1 = hourlyBase * (4 / 3) * h1;
    const p2 = hourlyBase * (5 / 3) * h2;
    const p3 = hourlyBase * (8 / 3) * h3;
    totalPay = p1 + p2 + p3;
    if (h1 > 0) breakdown.push({ label: `第 1–2 小時共 ${h1} 小時（× 4/3 倍）`, pay: Math.round(p1) });
    if (h2 > 0) breakdown.push({ label: `第 3–8 小時共 ${h2} 小時（× 5/3 倍）`, pay: Math.round(p2) });
    if (h3 > 0) breakdown.push({ label: `第 9 小時起共 ${h3} 小時（× 8/3 倍）`, pay: Math.round(p3) });
  } else if (dayType === 'holiday') {
    // 國定假日出勤 8 小時以內依法加給 1 日工資（月薪 / 30）
    const baseDayPay = hrs > 0 ? gross / 30 : 0;
    const extraHrs = Math.max(hrs - 8, 0);
    const h1 = Math.min(extraHrs, 2);
    const h2 = Math.max(extraHrs - 2, 0);
    const p1 = hourlyBase * (4 / 3) * h1;
    const p2 = hourlyBase * (5 / 3) * h2;
    totalPay = baseDayPay + p1 + p2;
    if (hrs > 0) breakdown.push({ label: '8 小時以內加發 1 日工資（月薪 ÷ 30）', pay: Math.round(baseDayPay) });
    if (h1 > 0) breakdown.push({ label: `超過 8 小時前 ${h1} 小時（× 4/3 倍）`, pay: Math.round(p1) });
    if (h2 > 0) breakdown.push({ label: `超過 10 小時後 ${h2} 小時（× 5/3 倍）`, pay: Math.round(p2) });
  }

  return {
    hourlyBase: Math.round((hourlyBase + Number.EPSILON) * 100) / 100,
    hours: hrs,
    totalPay: Math.round(totalPay),
    breakdown
  };
}

export function formatTwd(n) {
  return `NT$ ${Math.round(nonNeg(n)).toLocaleString('en-US')}`;
}
