// 2027 federal figures (IRS Rev. Proc. 2026-35). The projection starts in 2027 and grows them with inflation.
const FEDERAL_BRACKETS_MFJ = [
  { upTo: 25600, rate: 0.10 },
  { upTo: 104050, rate: 0.12 },
  { upTo: 218250, rate: 0.22 },
  { upTo: 416650, rate: 0.24 },
  { upTo: 529100, rate: 0.32 },
  { upTo: 793650, rate: 0.35 },
  { upTo: Infinity, rate: 0.37 }
];
// 2027 brackets for a surviving spouse filing Single.
const FEDERAL_BRACKETS_SINGLE = [
  { upTo: 12800, rate: 0.10 },
  { upTo: 52025, rate: 0.12 },
  { upTo: 109125, rate: 0.22 },
  { upTo: 208325, rate: 0.24 },
  { upTo: 264550, rate: 0.32 },
  { upTo: 661375, rate: 0.35 },
  { upTo: Infinity, rate: 0.37 }
];
// 2027 long-term capital gains brackets
const LTCG_BRACKETS_MFJ = [
  { upTo: 102100, rate: 0.00 },
  { upTo: 633600, rate: 0.15 },
  { upTo: Infinity, rate: 0.20 }
];
const LTCG_BRACKETS_SINGLE = [
  { upTo: 51050, rate: 0.00 },
  { upTo: 563200, rate: 0.15 },
  { upTo: Infinity, rate: 0.20 }
];
// Age 65+: the extra standard deduction (per spouse) and the temporary $6,000 senior deduction
// (2025-2028, reduced by 6% of income over $150,000 joint / $75,000 single, not indexed).
const AGE65_EXTRA_2027 = { mfj: 1700, single: 2100 };
const SENIOR_DEDUCTION = { amount: 6000, lastYear: 2028, mfjStart: 150000, singleStart: 75000, rate: 0.06 };
function age65Deductions(people65, filingStatus, inflationFactor, calendarYear, magi) {
  if (people65 <= 0) return 0;
  const single = filingStatus === 'single';
  let total = people65 * AGE65_EXTRA_2027[single ? 'single' : 'mfj'] * inflationFactor;
  if (calendarYear <= SENIOR_DEDUCTION.lastYear) {
    const over = Math.max(0, magi - (single ? SENIOR_DEDUCTION.singleStart : SENIOR_DEDUCTION.mfjStart));
    total += people65 * Math.max(0, SENIOR_DEDUCTION.amount - SENIOR_DEDUCTION.rate * over);
  }
  return total;
}
// TSP employee contribution limit for 2027 by age at year end (catch-up from 50, higher at 60-63).
function tspEmployeeLimit(age) {
  return 25500 + (age >= 60 && age <= 63 ? 11750 : age >= 50 ? 8500 : 0);
}
// Brackets for money stacked on top of guaranteed income, with Idaho added above stateFrom. Positions are
// "taxable income after the deduction", so they can be negative: that is unused deduction, taxed at 0.
function withStateTax(brackets, stateFrom, stateRate) {
  const out = [{ upTo: 0, rate: 0 }];
  let lower = 0;
  for (const b of brackets) {
    if (stateFrom > lower && stateFrom < b.upTo) { out.push({ upTo: stateFrom, rate: b.rate }); lower = stateFrom; }
    out.push({ upTo: b.upTo, rate: b.rate + (lower >= stateFrom ? stateRate : 0) });
    lower = b.upTo;
  }
  return out;
}
function stateTaxOnIncrement(base, amount, stateFrom, stateRate) {
  return Math.max(0, base + Math.max(0, amount) - Math.max(base, stateFrom)) * Math.max(0, stateRate);
}
function inflationIndexedBrackets(brackets, factor) {
  return brackets.map(b => ({ upTo: Number.isFinite(b.upTo) ? b.upTo * factor : Infinity, rate: b.rate }));
}
// ---------- Social Security taxation: IRS provisional-income method ----------
// Tiered 0% / 50% / 85% taxable share (IRS quick worksheet). The $32k/$44k MFJ thresholds are fixed in
// law since 1993 and deliberately not inflated. "Other income" is known guaranteed income only; this
// year's TSP/brokerage withdrawals aren't known yet at this point, same as the rest of this estimate.
function taxableSocialSecurity(ssBenefits, otherTaxableIncome, filingStatus = 'mfj') {
  const ss = Math.max(0, ssBenefits);
  if (ss <= 0) return 0;
  const other = Math.max(0, otherTaxableIncome);
  const provisionalIncome = other + 0.5 * ss;
  const lowerThreshold = filingStatus === 'single' ? 25000 : 32000;
  const upperThreshold = filingStatus === 'single' ? 34000 : 44000;
  const lowerTierMaximum = filingStatus === 'single' ? 4500 : 6000;
  if (provisionalIncome <= lowerThreshold) return 0;
  if (provisionalIncome <= upperThreshold) return Math.min(0.5 * ss, 0.5 * (provisionalIncome - lowerThreshold));
  return Math.min(0.85 * ss, 0.85 * (provisionalIncome - upperThreshold) + Math.min(lowerTierMaximum, 0.5 * ss));
}
function marginalRateFromBrackets(taxableIncome, brackets) {
  const income = Math.max(0, taxableIncome);
  for (const b of brackets) { if (income <= b.upTo) return b.rate; }
  return brackets[brackets.length-1].rate;
}
// Progressive tax actually owed on a given taxable income, summed bracket-by-bracket (not just the marginal rate).
function taxOwedFromBrackets(taxableIncome, brackets) {
  const income = Math.max(0, taxableIncome);
  let tax = 0, lower = 0;
  for (const b of brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, b.upTo) - lower) * b.rate;
    lower = b.upTo;
  }
  return tax;
}
const IDAHO_ZERO_BAND_MFJ = 9622;
const IDAHO_ZERO_BAND_SINGLE = 4811;
function idahoTaxOwed(taxableIncome, rate, inflationFactor = 1, filingStatus = 'mfj') {
  const zeroBand = filingStatus === 'single' ? IDAHO_ZERO_BAND_SINGLE : IDAHO_ZERO_BAND_MFJ;
  return Math.max(0, Math.max(0, taxableIncome) - zeroBand * inflationFactor) * Math.max(0, rate);
}

// Spousal benefit is based on the worker's PIA (age-67 benefit). Claiming before FRA 67 cuts it by
// 25/36 of 1% per month for 36 months, then 5/12 of 1% per month. Waiting past FRA adds nothing.
function spousalEarlyClaimMultiplier(startAge, fraAge = 67) {
  const clampedStartAge = Math.max(62, Math.min(fraAge, +startAge || fraAge));
  const monthsEarly = Math.max(0, Math.round((fraAge - clampedStartAge) * 12));
  const first36 = Math.min(36, monthsEarly);
  const additional = Math.max(0, monthsEarly - 36);
  return Math.max(0, 1 - first36 * (0.25 / 36) - additional * (0.05 / 12));
}

function spousalMonthlyBenefit(inputs) {
  const workerPia = ssMonthlyAtAge(inputs, 67);
  return workerPia * Math.max(0, Math.min(0.5, inputs.spousalPct || 0))
    * spousalEarlyClaimMultiplier(inputs.spousalStartAge, 67);
}
function netReturnAfterFee(grossReturn, annualFee) {
  return Math.max(-0.999, (+grossReturn || 0) - Math.max(0, +annualFee || 0));
}
function taxOwedOnTaxablePortion(baseTaxableIncome, grossAmount, brackets, flatAddOnRate, taxablePct) {
  const taxableAmount = Math.max(0, grossAmount) * Math.max(0, Math.min(1, taxablePct));
  return taxOwedOnIncrement(baseTaxableIncome, taxableAmount, brackets, flatAddOnRate);
}
function solveGrossForNetTaxablePortion(baseTaxableIncome, netTarget, brackets, flatAddOnRate, taxablePct) {
  if (netTarget <= 0) return 0;
  let low = netTarget, high = Math.max(netTarget * 2, netTarget + 1);
  const netFromGross = gross => gross - taxOwedOnTaxablePortion(baseTaxableIncome, gross, brackets, flatAddOnRate, taxablePct);
  while (netFromGross(high) < netTarget && high < netTarget * 20 + 1) high *= 2;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (netFromGross(mid) >= netTarget) high = mid; else low = mid;
  }
  return high;
}
// Tax on an amount stacked on top of baseTaxableIncome, computed bracket by bracket (a single marginal
// rate would overstate it when the amount spans brackets). flatAddOnRate applies to every dollar:
// Idaho's flat rate and/or the 10% early-withdrawal penalty.
function taxOwedOnIncrement(baseTaxableIncome, grossAmount, brackets, flatAddOnRate) {
  if (grossAmount <= 0) return 0;
  // A negative base is unused deduction: taxOwedFromBrackets taxes nothing below zero.
  return (taxOwedFromBrackets(baseTaxableIncome + grossAmount, brackets) - taxOwedFromBrackets(baseTaxableIncome, brackets)) + flatAddOnRate * grossAmount;
}
// Inverse of taxOwedOnIncrement: the gross withdrawal that nets exactly netTarget after that tax.
function solveGrossForNet(baseTaxableIncome, netTarget, brackets, flatAddOnRate) {
  if (netTarget <= 0) return 0;
  let cursor = baseTaxableIncome;
  let remainingNet = netTarget;
  let gross = 0;
  const segments = brackets[0].upTo === 0 ? brackets : [{ upTo: 0, rate: 0 }, ...brackets];
  for (const b of segments) {
    if (cursor >= b.upTo) continue;
    const roomInSegment = b.upTo - cursor; // Infinity for the top, open-ended bracket
    const combinedRate = b.rate + flatAddOnRate;
    const netAvailableInSegment = roomInSegment * (1 - combinedRate);
    if (remainingNet <= netAvailableInSegment) {
      gross += remainingNet / (1 - combinedRate);
      remainingNet = 0;
      break;
    }
    gross += roomInSegment;
    remainingNet -= netAvailableInSegment;
    cursor = b.upTo;
  }
  return gross;
}

// ---------- Page navigation (hamburger drawer) ----------
