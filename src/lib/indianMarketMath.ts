export interface PeerMetric {
  name: string;
  ticker: string;
  peRatio: number;
  ronwPct: number;
  ebitdaMarginPct: number;
  marketCapCr: string;
}

export interface HistoricalYearFinancials {
  fy: string;
  revenueCr: number;
  ebitdaCr: number;
  ebitdaMarginPct: number;
  patCr: number;
  ronwPct: number;
  debtToEquity: number;
}

export interface IpoFinancials {
  pePostIssue: number;
  industryPeerAvgPe: number;
  patCagr3YrPct: number;
  latestEbitdaMarginPct: number;
  latestRonwPct: number;
  latestDebtToEquity: number;
  history: HistoricalYearFinancials[];
  peers: PeerMetric[];
}

export interface GmpVerificationMeta {
  exactGmpInr: number;
  gmpLowInr?: number | null;
  gmpHighInr?: number | null;
  gmpUpdatedAt?: string | null;
  fireRating?: number | null;
  source: string;
  secondaryGmpInr?: number | null;
  verified: boolean;
}

export interface IpoExtraction {
  listedParentDetails: {
    hasListedParent: boolean;
    parentName: string | null;
    parentTicker: string | null;
    shareholderReservationInfo: string;
    totalSubscription?: number;
  };
  gmpVerification?: GmpVerificationMeta;
  objectsOfTheIssue: Array<{
    purpose: string;
    amountCr: number;
    pctOfFreshIssue: number;
  }>;
  promoterLitigationAndRisks: Array<{
    severity: 'High' | 'Medium' | 'Low';
    category: string;
    summary: string;
    involvedAmountCr?: string;
  }>;
  anchorBook: {
    totalAnchorCr: string;
    marqueeInvestors: string[];
    lockIn50Pct30DayDate: string;
    lockIn50Pct90DayDate: string;
    sharesLockedCr: number;
  };
  analystReport: {
    oneMinuteRead: {
      theGood: string[];
      theBad: string[];
      theVerdict: string;
    };
    recommendation: 'APPLY' | 'AVOID' | 'APPLY WITH CAUTION';
    strategyHorizon:
      | 'Listing Gains Only (Sell on Day 1 via Pre-Open)'
      | 'Short-Term Hold (1–3 Months)'
      | 'Long-Term Compounder (1+ Years)';
    skepticalThesis: string;
  };
}

export interface IpoRecord {
  id: number;
  symbol: string;
  companyName: string;
  segment: 'Mainboard' | 'SME';
  exchange: 'NSE & BSE' | 'NSE Emerge' | 'BSE SME';
  stage: 'DRHP Filed' | 'SEBI Approved' | 'Upcoming' | 'Open' | 'Allotment' | 'Listed';
  priceBandLow: number;
  priceBandHigh: number;
  lotSize: number;
  minInvestmentInr: number;
  issueSizeCr: string;
  freshIssuePct: number;
  ofsPct: number;
  sebiRegisteredDate: string; // Date DRHP was registered with SEBI / SEDI
  sebiApprovalDate: string; // Date SEBI issued Final Observation / Approval (or Expected)
  datesConfirmed: boolean; // True if official RHP Open/Close/Listing dates are announced; False if expected/estimated
  expectedOpenWindow: string; // Displayed when official open/close dates are not yet available
  rhpFilingDate: string;
  openDate: string;
  closeDate: string;
  allotmentDate: string;
  fundReleaseDebitDate: string; // Date ASBA funds are unblocked (non-allottees) or debited (allottees)
  dematCreditDate: string; // Date allotted shares are credited to NSDL/CDSL Demat
  listingDate: string;
  registrar: 'Link Intime' | 'KFintech' | 'Bigshare' | 'Skyline';
  parentCompanyName: string | null;
  parentTicker: string | null;
  parentCurrentPrice: number | null;
  shareholderQuotaPct: number;
  gmpInr: number;
  gmpTrend: 'Expanding' | 'Stable' | 'Collapsing';
  gmpHistory: number[];
  qibSub: number;
  bNiiSub: number;
  sNiiSub: number;
  retailSub: number;
  shQuotaSub: number;
  totalSub?: number;
  compositeScore: number;
  verdict: 'APPLY' | 'AVOID' | 'APPLY WITH CAUTION';
  strategyHorizon:
    | 'Listing Gains Only (Sell on Day 1 via Pre-Open)'
    | 'Short-Term Hold (1–3 Months)'
    | 'Long-Term Compounder (1+ Years)';
  financials: IpoFinancials;
  extraction: IpoExtraction;
}

/**
 * Computes the overall consolidated NSE/BSE Total Subscription multiple.
 * Prefers the exact exchange TOTAL subscription synced from Groww/NSE/BSE when present,
 * otherwise computes the SEBI quota-weighted total across QIB (50%), bNII (10%), sNII (5%), and Retail (35%).
 */
export function computeTotalSubscription(
  ipo: Pick<IpoRecord, 'qibSub' | 'bNiiSub' | 'sNiiSub' | 'retailSub' | 'extraction'> & {
    totalSub?: number;
  }
): number {
  if (typeof ipo.totalSub === 'number' && !isNaN(ipo.totalSub) && ipo.totalSub > 0) {
    return Number(ipo.totalSub.toFixed(2));
  }
  const storedTotal = ipo.extraction?.listedParentDetails?.totalSubscription;
  if (typeof storedTotal === 'number' && !isNaN(storedTotal) && storedTotal > 0) {
    return Number(storedTotal.toFixed(2));
  }
  if (ipo.qibSub === 0 && ipo.bNiiSub === 0 && ipo.sNiiSub === 0 && ipo.retailSub === 0) {
    return 0;
  }
  const weighted =
    ipo.qibSub * 0.5 + ipo.bNiiSub * 0.1 + ipo.sNiiSub * 0.05 + ipo.retailSub * 0.35;
  return Number(weighted.toFixed(2));
}

// Official NSE/BSE Trading Holidays (2026)
export const NSE_BSE_HOLIDAYS_2026: Record<string, string> = {
  '2026-01-26': 'Republic Day',
  '2026-03-03': 'Holi',
  '2026-03-26': 'Shri Ram Navami',
  '2026-03-31': 'Shri Mahavir Jayanti',
  '2026-04-03': 'Good Friday',
  '2026-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '2026-05-01': 'Maharashtra Day',
  '2026-08-15': 'Independence Day',
  '2026-09-14': 'Ganesh Chaturthi',
  '2026-10-02': 'Mahatma Gandhi Jayanti',
  '2026-10-20': 'Dussehra',
  '2026-11-09': 'Diwali-Balipratipada (NSE/BSE Closed)',
  '2026-11-24': 'Gurunanak Jayanti (NSE/BSE Closed)',
  '2026-12-25': 'Christmas',
};

export interface ShareholderCutoffAnalysis {
  rhpFilingDate: string;
  mustBuyBeforeDate: string;
  settlementDate: string;
  isEligibleNow: boolean;
  daysDifference: number;
  hoursUntilCutoff: number;
  skippedNonTradingDays: Array<{ date: string; reason: string }>;
  explanation: string;
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats any YYYY-MM-DD date string (or embedded YYYY-MM-DD dates inside a string)
 * into Indian standard DD-MM-YYYY format.
 */
export function formatDateDdMmYyyy(input: string | null | undefined): string {
  if (!input) return 'TBA';
  return String(input).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3-$2-$1');
}

export type IpoSortMode = 'closing-first' | 'close-asc' | 'open-asc' | 'score-desc';

/**
 * Sorts IPOs according to their close date and open date so that the IPOs
 * closing first are displayed at the top.
 *
 * - 'closing-first' (Default): Places currently Open IPOs at the top sorted by
 *   earliest closeDate -> earliest openDate, followed by Upcoming/Pipeline IPOs
 *   sorted by earliest closeDate -> earliest openDate, followed by already-closed
 *   (Allotment / Listed) IPOs sorted by earliest closeDate -> earliest openDate.
 * - 'close-asc': Pure chronological sort by closeDate ASC -> openDate ASC across all stages.
 * - 'open-asc': Pure chronological sort by openDate ASC -> closeDate ASC across all stages.
 * - 'score-desc': Sort by compositeScore DESC -> closeDate ASC.
 */
export function sortIposByOpenCloseDate<
  T extends Pick<
    IpoRecord,
    'stage' | 'openDate' | 'closeDate' | 'compositeScore' | 'symbol'
  > = IpoRecord
>(list: T[], mode: IpoSortMode = 'closing-first'): T[] {
  const stageBucket = (stage: IpoRecord['stage']): number => {
    if (stage === 'Open') return 0; // Active issues closing soonest always on top
    if (stage === 'Upcoming' || stage === 'SEBI Approved' || stage === 'DRHP Filed') return 1;
    if (stage === 'Allotment') return 2; // Recently closed awaiting allotment
    return 3; // Already listed
  };

  return [...list].sort((a, b) => {
    if (mode === 'score-desc') {
      if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore;
      const closeCmp = (a.closeDate || '9999-12-31').localeCompare(b.closeDate || '9999-12-31');
      if (closeCmp !== 0) return closeCmp;
      return (a.openDate || '9999-12-31').localeCompare(b.openDate || '9999-12-31');
    }

    if (mode === 'open-asc') {
      const openCmp = (a.openDate || '9999-12-31').localeCompare(b.openDate || '9999-12-31');
      if (openCmp !== 0) return openCmp;
      const closeCmp = (a.closeDate || '9999-12-31').localeCompare(b.closeDate || '9999-12-31');
      if (closeCmp !== 0) return closeCmp;
      return b.compositeScore - a.compositeScore;
    }

    if (mode === 'closing-first') {
      const bucketDiff = stageBucket(a.stage) - stageBucket(b.stage);
      if (bucketDiff !== 0) return bucketDiff;
    }

    // Primary sort: Close Date ascending (closing first displayed on top)
    const closeCmp = (a.closeDate || '9999-12-31').localeCompare(b.closeDate || '9999-12-31');
    if (closeCmp !== 0) return closeCmp;

    // Secondary sort: Open Date ascending (opened first displayed on top)
    const openCmp = (a.openDate || '9999-12-31').localeCompare(b.openDate || '9999-12-31');
    if (openCmp !== 0) return openCmp;

    // Tie-breaker: higher quantitative score, then symbol
    if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore;
    return a.symbol.localeCompare(b.symbol);
  });
}

export function formatGmpInr(gmp: number, includePlus = true): string {
  const abs = Math.abs(gmp);
  const formatted = Number.isInteger(abs)
    ? abs.toLocaleString('en-IN')
    : abs.toFixed(2).replace(/0$/, '');
  if (gmp > 0) return `${includePlus ? '+' : ''}₹${formatted}`;
  if (gmp < 0) return `-₹${formatted}`;
  return '₹0';
}

export function formatInrPrice(price: number): string {
  if (Number.isInteger(price)) return `₹${price.toLocaleString('en-IN')}`;
  return `₹${price.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface ListingDayStrategyAnalysis {
  isBestToSellDay1: boolean;
  verdictBadge: string;
  actionTiming: string;
  expectedListingPriceInr: number;
  expectedProfitLossPerShareInr: number;
  expectedProfitLossPerLotInr: number;
  minBidShares: number;
  expectedProfitLossMinBidInr: number;
  expectedReturnPct: number;
  capitalProtectionStopLossInr: number;
  minimumProtectedProfitPerLotInr: number;
  rationale: string;
  tone: 'profit' | 'caution' | 'loss';
}

/**
 * Computes a capital-protection Listing Day 1 exit strategy aimed at zero principal loss,
 * using exact verified GMP (including fractional ₹ values) and exact lot/min-bid sizes.
 */
export function computeListingDayExitStrategy(ipo: IpoRecord): ListingDayStrategyAnalysis {
  const expectedListingPriceInr = Number((ipo.priceBandHigh + ipo.gmpInr).toFixed(2));
  const expectedProfitLossPerShareInr = Number(ipo.gmpInr.toFixed(2));
  const expectedProfitLossPerLotInr = Math.round(ipo.gmpInr * ipo.lotSize);
  const derivedMinShares =
    ipo.priceBandHigh > 0
      ? Math.max(ipo.lotSize, Math.round(ipo.minInvestmentInr / ipo.priceBandHigh))
      : ipo.lotSize;
  const minBidShares =
    ipo.segment === 'SME' && derivedMinShares > ipo.lotSize ? derivedMinShares : ipo.lotSize;
  const expectedProfitLossMinBidInr = Math.round(ipo.gmpInr * minBidShares);

  const expectedReturnPct = Number(
    ((ipo.gmpInr / Math.max(1, ipo.priceBandHigh)) * 100).toFixed(2)
  );

  // 1. Strong verified GMP (>= 15%): High probability listing gain
  if (ipo.gmpInr > 0 && expectedReturnPct >= 15) {
    const capitalProtectionStopLossInr = Number(
      (ipo.priceBandHigh + ipo.gmpInr * 0.75).toFixed(2)
    );
    const minimumProtectedProfitPerLotInr = Math.round(
      (capitalProtectionStopLossInr - ipo.priceBandHigh) * ipo.lotSize
    );

    return {
      isBestToSellDay1: true,
      verdictBadge: 'STRONG GAIN · BOOK ON LISTING DAY',
      actionTiming: `Sell @ 9:45 AM Open (Trail SL ${formatInrPrice(capitalProtectionStopLossInr)})`,
      expectedListingPriceInr,
      expectedProfitLossPerShareInr,
      expectedProfitLossPerLotInr,
      minBidShares,
      expectedProfitLossMinBidInr,
      expectedReturnPct,
      capitalProtectionStopLossInr,
      minimumProtectedProfitPerLotInr,
      rationale:
        'Strong verified GMP (+15%+). Book 50%–100% at 9:45 AM Call Auction open and lock a trailing stop-loss protecting 75% of listing gains with 0% principal risk.',
      tone: 'profit',
    };
  }

  // 2. Moderate verified GMP (7% to <15%)
  if (ipo.gmpInr > 0 && expectedReturnPct >= 7) {
    const capitalProtectionStopLossInr = Number(
      (ipo.priceBandHigh + ipo.gmpInr * 0.5).toFixed(2)
    );
    const minimumProtectedProfitPerLotInr = Math.round(
      (capitalProtectionStopLossInr - ipo.priceBandHigh) * ipo.lotSize
    );

    return {
      isBestToSellDay1: true,
      verdictBadge: 'MODERATE GAIN · SELL @ 9:45 AM OPEN',
      actionTiming: `Book 100% @ Open (SL ${formatInrPrice(capitalProtectionStopLossInr)})`,
      expectedListingPriceInr,
      expectedProfitLossPerShareInr,
      expectedProfitLossPerLotInr,
      minBidShares,
      expectedProfitLossMinBidInr,
      expectedReturnPct,
      capitalProtectionStopLossInr,
      minimumProtectedProfitPerLotInr,
      rationale:
        'Moderate verified listing premium. Exit at 9:45 AM Call Auction open or keep a strict stop-loss above issue price to safeguard listing gains.',
      tone: 'profit',
    };
  }

  // 3. Thin GMP buffer (> 0% and < 7%)
  if (ipo.gmpInr > 0) {
    return {
      isBestToSellDay1: true,
      verdictBadge: 'THIN BUFFER (<7%) · ISSUE-PRICE SL',
      actionTiming: `Exit 100% @ 9:45 AM · Hard SL ${formatInrPrice(ipo.priceBandHigh)}`,
      expectedListingPriceInr,
      expectedProfitLossPerShareInr,
      expectedProfitLossPerLotInr,
      minBidShares,
      expectedProfitLossMinBidInr,
      expectedReturnPct,
      capitalProtectionStopLossInr: ipo.priceBandHigh,
      minimumProtectedProfitPerLotInr: 0,
      rationale:
        'Thin grey market buffer (<7%) can evaporate on weak market open. Exit 100% at 9:45 AM Call Auction with a strict Issue-Price Stop-Loss to prevent capital loss.',
      tone: 'caution',
    };
  }

  // 4. Flat / ₹0 GMP
  if (ipo.gmpInr === 0) {
    const isPreOpenStage =
      ipo.stage === 'DRHP Filed' || ipo.stage === 'SEBI Approved' || ipo.stage === 'Upcoming';
    const isVerifiedZero = Boolean(ipo.extraction.gmpVerification?.verified);
    return {
      isBestToSellDay1: true,
      verdictBadge: isPreOpenStage
        ? 'GMP NOT ACTIVE YET (₹0) · WATCH QIB'
        : isVerifiedZero
        ? 'FLAT LISTING (₹0 GMP) · CAPITAL RISK'
        : 'GMP QUOTE UNAVAILABLE · WATCH QIB',
      actionTiming: isPreOpenStage
        ? 'Await Price Band & Day-2 QIB Book'
        : `Avoid Listing Bid · Hard SL ${formatInrPrice(ipo.priceBandHigh)}`,
      expectedListingPriceInr: ipo.priceBandHigh,
      expectedProfitLossPerShareInr: 0,
      expectedProfitLossPerLotInr: 0,
      minBidShares,
      expectedProfitLossMinBidInr: 0,
      expectedReturnPct: 0,
      capitalProtectionStopLossInr: ipo.priceBandHigh,
      minimumProtectedProfitPerLotInr: 0,
      rationale: isPreOpenStage
        ? 'No active grey market trades reported yet. Wait for confirmed RHP & institutional QIB bidding before taking a listing-gain position.'
        : isVerifiedZero
        ? 'Verified ₹0 Grey Market Premium signals flat/par debut with high risk of slipping below issue price. Avoid applying for listing gains; exit immediately if allotted.'
        : 'No verified grey market quote is currently published for this issue. Use QIB/Retail demand and a strict Issue-Price Stop-Loss on Listing Day.',
      tone: 'caution',
    };
  }

  // 5. Negative GMP (Discount listing risk)
  return {
    isBestToSellDay1: true,
    verdictBadge: 'DISCOUNT RISK · EXIT 9:00 AM PRE-OPEN',
    actionTiming: 'Avoid Bid · Sell Pre-Open if Allotted',
    expectedListingPriceInr,
    expectedProfitLossPerShareInr,
    expectedProfitLossPerLotInr,
    minBidShares,
    expectedProfitLossMinBidInr,
    expectedReturnPct,
    capitalProtectionStopLossInr: Math.max(1, expectedListingPriceInr),
    minimumProtectedProfitPerLotInr: expectedProfitLossPerLotInr,
    rationale:
      'Negative verified GMP indicates expected below-issue listing. Avoid applying; if allotted, exit in 9:00 AM Pre-Open to cap downside.',
    tone: 'loss',
  };
}

function parseYmd(ymd: string): Date {
  const clean = ymd.replace(/[^0-9-]/g, '').slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
    return new Date(2026, 10, 10, 15, 30, 0);
  }
  return new Date(parts[0], parts[1] - 1, parts[2], 15, 30, 0);
}

export function isTradingDay(ymd: string): { trading: boolean; reason?: string } {
  const dt = parseYmd(ymd);
  const dow = dt.getDay();
  if (dow === 0) return { trading: false, reason: 'Sunday (Weekend)' };
  if (dow === 6) return { trading: false, reason: 'Saturday (Weekend)' };
  if (NSE_BSE_HOLIDAYS_2026[ymd]) {
    return { trading: false, reason: NSE_BSE_HOLIDAYS_2026[ymd] };
  }
  return { trading: true };
}

/**
 * Calculates the exact 'Must-Buy-Before Date' for purchasing >= 1 share of the listed parent company:
 * RHP Filing Date minus 1 trading day (accounting for Indian T+1 rolling settlement, exchange holidays, and weekends)
 * so shares settle in CDSL/NSDL Demat before the BENPOS cutoff.
 */
export function calculateShareholderQuotaCutoff(
  rhpFilingDate: string,
  referenceDateYmd: string = '2026-12-03'
): ShareholderCutoffAnalysis {
  const skippedNonTradingDays: Array<{ date: string; reason: string }> = [];
  const cursor = parseYmd(rhpFilingDate);

  let settlementCursor = new Date(cursor.getTime());
  while (true) {
    const ymd = formatYmd(settlementCursor);
    const check = isTradingDay(ymd);
    if (check.trading) break;
    skippedNonTradingDays.push({ date: formatDateDdMmYyyy(ymd), reason: check.reason || 'Holiday' });
    settlementCursor.setDate(settlementCursor.getDate() - 1);
  }
  const settlementDate = formatYmd(settlementCursor);

  const buyCursor = new Date(settlementCursor.getTime());
  buyCursor.setDate(buyCursor.getDate() - 1);

  while (true) {
    const ymd = formatYmd(buyCursor);
    const check = isTradingDay(ymd);
    if (check.trading) break;
    skippedNonTradingDays.push({ date: formatDateDdMmYyyy(ymd), reason: check.reason || 'Holiday' });
    buyCursor.setDate(buyCursor.getDate() - 1);
  }

  const mustBuyBeforeDate = formatYmd(buyCursor);
  const refDate = parseYmd(referenceDateYmd);
  const diffMs = buyCursor.getTime() - refDate.getTime();
  const daysDifference = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const isEligibleNow = referenceDateYmd <= mustBuyBeforeDate;
  const hoursUntilCutoff = Math.max(0, Math.round(diffMs / (1000 * 60 * 60)) + 16);

  return {
    rhpFilingDate,
    mustBuyBeforeDate,
    settlementDate,
    isEligibleNow,
    daysDifference,
    hoursUntilCutoff,
    skippedNonTradingDays,
    explanation: isEligibleNow
      ? `Execute purchase on NSE/BSE on or before ${formatDateDdMmYyyy(mustBuyBeforeDate)} (3:30 PM IST). Under T+1 rolling settlement, shares credit to your Demat on ${formatDateDdMmYyyy(settlementDate)} prior to Registrar BENPOS snapshot.`
      : `T+1 settlement window closed on ${formatDateDdMmYyyy(mustBuyBeforeDate)} (3:30 PM IST). Any parent shares bought today will settle after the ${formatDateDdMmYyyy(rhpFilingDate)} RHP BENPOS cutoff and WILL NOT qualify for Shareholder Quota.`,
  };
}

export interface ScoreBreakdown {
  totalScore: number;
  valuationScore: number; // Max 25
  qualityScore: number; // Max 25
  structureScore: number; // Max 20
  institutionalScore: number; // Max 15
  gmpScore: number; // Max 15
}

export function computeQuantitativeScore(ipo: {
  priceBandHigh: number;
  freshIssuePct: number;
  gmpInr: number;
  gmpTrend: 'Expanding' | 'Stable' | 'Collapsing';
  qibSub: number;
  financials: IpoFinancials;
}): ScoreBreakdown {
  const latestHistory = ipo.financials.history?.[ipo.financials.history.length - 1];
  const isLossMaking =
    (latestHistory !== undefined && latestHistory.patCr <= 0) ||
    ipo.financials.pePostIssue <= 0;

  // 1. Valuation vs Listed Peers (Max 25)
  const peRatio = ipo.financials.pePostIssue;
  const peerPe = ipo.financials.industryPeerAvgPe;
  let valuationScore = 14;
  if (isLossMaking) {
    valuationScore = 8; // Loss-making companies carry negative P/E valuation risk
  } else {
    const discountPct = peerPe > 0 ? ((peerPe - peRatio) / peerPe) * 100 : 0;
    if (discountPct >= 25) valuationScore = 24;
    else if (discountPct >= 10) valuationScore = 20;
    else if (discountPct >= 0) valuationScore = 16;
    else if (discountPct >= -15) valuationScore = 11;
    else valuationScore = 6;
  }

  // 2. Financial Quality (Max 25: PAT CAGR 10, RoNW 8, D/E 7)
  let qualityScore = 0;
  if (isLossMaking) {
    qualityScore += 3; // Revenue scale without bottom-line profitability
  } else if (ipo.financials.patCagr3YrPct >= 30) {
    qualityScore += 10;
  } else if (ipo.financials.patCagr3YrPct >= 18) {
    qualityScore += 7;
  } else if (ipo.financials.patCagr3YrPct >= 5) {
    qualityScore += 5;
  } else {
    qualityScore += 3;
  }

  if (ipo.financials.latestRonwPct >= 20) qualityScore += 8;
  else if (ipo.financials.latestRonwPct >= 14) qualityScore += 6;
  else if (ipo.financials.latestRonwPct >= 6) qualityScore += 4;
  else qualityScore += 1;

  if (ipo.financials.latestDebtToEquity <= 0.3) qualityScore += 7;
  else if (ipo.financials.latestDebtToEquity <= 0.8) qualityScore += 5;
  else if (ipo.financials.latestDebtToEquity <= 1.5) qualityScore += 3;
  else qualityScore += 1;

  // 3. Issue Structure (Max 20: Fresh Issue % vs OFS %)
  let structureScore = Math.round((ipo.freshIssuePct / 100) * 18);
  if (ipo.freshIssuePct >= 75) structureScore = Math.min(20, structureScore + 2);

  // 4. Institutional & QIB Demand Conviction (Max 15)
  let institutionalScore = 4;
  if (ipo.qibSub >= 50) institutionalScore = 15;
  else if (ipo.qibSub >= 20) institutionalScore = 13;
  else if (ipo.qibSub >= 5) institutionalScore = 11;
  else if (ipo.qibSub >= 1) institutionalScore = 8;
  else if (ipo.qibSub >= 0.25) institutionalScore = 6;
  else institutionalScore = 4;

  // 5. Verified GMP & Stability (Max 15)
  const gmpPct = ipo.priceBandHigh > 0 ? (ipo.gmpInr / ipo.priceBandHigh) * 100 : 0;
  let gmpScore = 0;
  if (gmpPct >= 35) gmpScore = 13;
  else if (gmpPct >= 18) gmpScore = 11;
  else if (gmpPct >= 10) gmpScore = 9;
  else if (gmpPct >= 4) gmpScore = 6;
  else if (gmpPct > 0) gmpScore = 3;
  else gmpScore = 1;

  if (ipo.gmpInr > 0 && ipo.gmpTrend === 'Expanding') gmpScore = Math.min(15, gmpScore + 2);
  else if (ipo.gmpInr > 0 && ipo.gmpTrend === 'Stable') gmpScore = Math.min(15, gmpScore + 1);
  else if (ipo.gmpTrend === 'Collapsing') gmpScore = Math.max(0, gmpScore - 3);

  const totalScore = Math.min(
    100,
    Math.max(0, valuationScore + qualityScore + structureScore + institutionalScore + gmpScore)
  );

  return {
    totalScore,
    valuationScore,
    qualityScore,
    structureScore,
    institutionalScore,
    gmpScore,
  };
}

/**
 * Derives an accurate, disciplined institutional Verdict and Strategy Horizon directly
 * from the 5-pillar score, verified GMP %, QIB demand, profitability, and segment.
 */
export function deriveAccurateVerdictAndHorizon(params: {
  compositeScore: number;
  gmpInr: number;
  priceBandHigh: number;
  qibSub: number;
  totalSub: number;
  segment: IpoRecord['segment'];
  stage: IpoRecord['stage'];
  financials: IpoFinancials;
}): {
  verdict: IpoRecord['verdict'];
  strategyHorizon: IpoRecord['strategyHorizon'];
} {
  const {
    compositeScore,
    gmpInr,
    priceBandHigh,
    qibSub,
    totalSub,
    segment,
    stage,
    financials,
  } = params;
  const gmpPct = priceBandHigh > 0 ? (gmpInr / priceBandHigh) * 100 : 0;
  const latestHistory = financials.history?.[financials.history.length - 1];
  const isLossMaking =
    (latestHistory !== undefined && latestHistory.patCr <= 0) || financials.pePostIssue <= 0;

  let verdict: IpoRecord['verdict'];

  if (gmpInr < 0) {
    verdict = 'AVOID';
  } else if (segment === 'SME') {
    // SME issues require stricter buffer because of 2-lot minimum & illiquidity
    if (compositeScore >= 72 && gmpPct >= 15) {
      verdict = 'APPLY';
    } else if (compositeScore >= 58 && gmpPct >= 5) {
      verdict = 'APPLY WITH CAUTION';
    } else {
      verdict = 'AVOID';
    }
  } else if (gmpPct >= 18 && (compositeScore >= 62 || totalSub >= 1.5)) {
    // High verified listing premium (>=18% GMP)
    verdict = isLossMaking ? 'APPLY WITH CAUTION' : 'APPLY';
    if (gmpPct >= 30 && totalSub >= 2) verdict = 'APPLY';
  } else if (compositeScore >= 74 && (gmpPct >= 8 || qibSub >= 5)) {
    verdict = 'APPLY';
  } else if (compositeScore >= 58 && (gmpPct >= 2 || qibSub >= 1 || stage === 'Upcoming' || stage === 'SEBI Approved' || stage === 'DRHP Filed')) {
    verdict = 'APPLY WITH CAUTION';
  } else if (gmpPct < 2 && totalSub < 2 && (stage === 'Open' || stage === 'Allotment' || stage === 'Listed')) {
    verdict = 'AVOID';
  } else {
    verdict = compositeScore >= 60 ? 'APPLY WITH CAUTION' : 'AVOID';
  }

  let strategyHorizon: IpoRecord['strategyHorizon'];
  if (segment === 'SME' || isLossMaking || verdict === 'AVOID') {
    strategyHorizon = 'Listing Gains Only (Sell on Day 1 via Pre-Open)';
  } else if (compositeScore >= 82 && financials.latestRonwPct >= 18 && gmpPct >= 15) {
    strategyHorizon = 'Long-Term Compounder (1+ Years)';
  } else if (compositeScore >= 72 && gmpPct >= 10) {
    strategyHorizon = 'Short-Term Hold (1–3 Months)';
  } else {
    strategyHorizon = 'Listing Gains Only (Sell on Day 1 via Pre-Open)';
  }

  return { verdict, strategyHorizon };
}

export interface HoldingPeriodRecommendation {
  holdType: 'HOLD_LONG_TERM' | 'HOLD_SHORT_TERM' | 'SELL_ON_LISTING';
  canHold: boolean;
  actionLabel: string;
  timePeriod: string;
  reason: string;
  tone: 'long' | 'short' | 'sell';
}

/**
 * Evaluates whether an IPO is genuinely suitable to hold (Long-Term 1-3 Years or
 * Short-Term 1-3 / 3-6 Months) based on profitability, RoNW, PAT CAGR, P/E vs peers,
 * Fresh vs OFS structure, segment liquidity, and verified GMP stability — or whether
 * it is NOT best to hold and safer to Sell on Listing Date when post-listing growth
 * or fall cannot be reliably estimated.
 */
export function computeHoldingPeriodRecommendation(
  ipo: IpoRecord
): HoldingPeriodRecommendation {
  const gmpPct = ipo.priceBandHigh > 0 ? (ipo.gmpInr / ipo.priceBandHigh) * 100 : 0;
  const latestHistory = ipo.financials.history?.[ipo.financials.history.length - 1];
  const isLossMaking =
    (latestHistory !== undefined && latestHistory.patCr <= 0) || ipo.financials.pePostIssue <= 0;
  const hasPeerDiscount =
    ipo.financials.pePostIssue > 0 &&
    ipo.financials.industryPeerAvgPe > 0 &&
    ipo.financials.pePostIssue <= ipo.financials.industryPeerAvgPe * 1.05;
  const isExpensiveValuation =
    ipo.financials.pePostIssue > 0 &&
    ipo.financials.industryPeerAvgPe > 0 &&
    ipo.financials.pePostIssue > ipo.financials.industryPeerAvgPe * 1.25;
  const hasStrongFinancials =
    !isLossMaking &&
    ipo.financials.latestRonwPct >= 15 &&
    ipo.financials.patCagr3YrPct >= 18 &&
    ipo.financials.latestDebtToEquity <= 1.0;
  const hasPredictableGrowth =
    !isLossMaking &&
    ipo.financials.history.length >= 2 &&
    ipo.financials.latestRonwPct >= 10 &&
    ipo.financials.patCagr3YrPct >= 8;
  const isHighOfs = ipo.ofsPct >= 65;
  const isWeakOrUncertainGmp = ipo.gmpInr <= 0 || ipo.gmpTrend === 'Collapsing';

  // 1. AVOID verdict or negative GMP -> Never hold
  if (ipo.verdict === 'AVOID' || ipo.gmpInr < 0) {
    return {
      holdType: 'SELL_ON_LISTING',
      canHold: false,
      actionLabel: 'Do Not Hold · Sell on Listing Date',
      timePeriod: 'Listing Day Only (Exit at 9:45 AM Open)',
      reason:
        ipo.gmpInr < 0
          ? 'Negative GMP signals listing downside; exit immediately on Listing Date if allotted.'
          : isLossMaking
          ? 'Loss-making financials make post-listing direction unpredictable — sell on Listing Date.'
          : 'Weak demand & low conviction; post-listing growth/fall cannot be estimated — sell on Listing Date.',
      tone: 'sell',
    };
  }

  // 2. SME segment -> Liquidity & circuit risk make holding unsafe for retail
  if (ipo.segment === 'SME') {
    return {
      holdType: 'SELL_ON_LISTING',
      canHold: false,
      actionLabel: 'Not Best to Hold · Sell on Listing Date',
      timePeriod: 'Listing Day Only (Book Gains on Debut)',
      reason:
        'SME low liquidity & 5% circuit traps make post-listing direction unpredictable — exit on Listing Date.',
      tone: 'sell',
    };
  }

  // 3. Loss-making issuer -> Cannot reliably model post-listing earnings trajectory
  if (isLossMaking) {
    return {
      holdType: 'SELL_ON_LISTING',
      canHold: false,
      actionLabel: 'Not Best to Hold · Sell on Listing Date',
      timePeriod: 'Listing Day Only (Exit at 9:45 AM Open)',
      reason:
        'Loss-making bottom line makes post-listing growth or fall hard to estimate — best to sell on Listing Date.',
      tone: 'sell',
    };
  }

  // 4. Long-Term Compounder (1–3 Years)
  if (
    ipo.compositeScore >= 78 &&
    hasStrongFinancials &&
    hasPeerDiscount &&
    ipo.freshIssuePct >= 40 &&
    !isWeakOrUncertainGmp
  ) {
    return {
      holdType: 'HOLD_LONG_TERM',
      canHold: true,
      actionLabel: 'Best to Hold: Long-Term (1–3 Years)',
      timePeriod: '1–3 Years',
      reason: `Profitable compounder (RoNW ${ipo.financials.latestRonwPct}%, PAT CAGR ${ipo.financials.patCagr3YrPct}%) priced fairly vs peers.`,
      tone: 'long',
    };
  }

  // 5. Short-Term Hold (3–6 Months)
  if (
    ipo.compositeScore >= 70 &&
    hasPredictableGrowth &&
    !isExpensiveValuation &&
    !isWeakOrUncertainGmp &&
    (gmpPct >= 10 || ipo.qibSub >= 5)
  ) {
    return {
      holdType: 'HOLD_SHORT_TERM',
      canHold: true,
      actionLabel: 'Best to Hold: Short-Term (3–6 Months)',
      timePeriod: '3–6 Months',
      reason: `Profitable earnings visibility (RoNW ${ipo.financials.latestRonwPct}%); hold 3–6M across post-listing results with SL at issue price.`,
      tone: 'short',
    };
  }

  // 6. Short-Term Momentum Hold (1–3 Months)
  if (
    ipo.compositeScore >= 64 &&
    !isExpensiveValuation &&
    ipo.gmpTrend !== 'Collapsing' &&
    (gmpPct >= 15 || ipo.qibSub >= 10)
  ) {
    return {
      holdType: 'HOLD_SHORT_TERM',
      canHold: true,
      actionLabel: 'Best to Hold: Short-Term (1–3 Months)',
      timePeriod: '1–3 Months',
      reason: `Profitable with strong listing cushion (+${gmpPct.toFixed(1)}% GMP); hold 1–3M with strict stop-loss at listing open.`,
      tone: 'short',
    };
  }

  // 7. Uncertain post-listing growth/fall -> Sell on Listing Date
  let reason =
    'Post-listing growth or fall cannot be reliably estimated — best to sell on Listing Date to lock gains.';
  if (isExpensiveValuation) {
    reason = `Stretched P/E (${ipo.financials.pePostIssue}x vs ${ipo.financials.industryPeerAvgPe}x peers); post-listing trend uncertain — sell on Listing Date.`;
  } else if (isHighOfs) {
    reason = `Heavy OFS (${ipo.ofsPct}%) supply overhang; post-listing direction cannot be reliably estimated — sell on Listing Date.`;
  } else if (gmpPct < 5) {
    reason = `Thin GMP buffer (+${gmpPct.toFixed(1)}%) & unclear post-listing momentum — best to sell on Listing Date.`;
  }

  return {
    holdType: 'SELL_ON_LISTING',
    canHold: false,
    actionLabel: 'Not Best to Hold · Sell on Listing Date',
    timePeriod: 'Listing Day Only (Exit on Debut)',
    reason,
    tone: 'sell',
  };
}

export interface CategoryOddsResult {
  capitalDeployableInr: number;
  familyPansAvailable: number;
  hasParentShareQualification: boolean;
  retailSinglePanProbPct: number;
  retailMultiPanProbPct: number;
  sNiiSingleBidProbPct: number;
  shareholderQuotaProbPct: number;
  dualBidSinglePanProbPct: number;
  retailLotsUsed: number;
  sNiiMinLotsRequired: number;
  sNiiMinAmountInr: number;
  expectedGainRetailMultiPanInr: number;
  expectedGainSNiiInr: number;
  optimalStrategyTitle: string;
  optimalStrategyExplanation: string;
  recommendedCategory:
    | 'Multi-PAN Retail + Shareholder Dual Bid'
    | 'Multi-PAN Retail Lottery'
    | 'sNII (Small HNI) Block Bid';
}

export function calculateOptimalBiddingOdds(params: {
  capitalInr: number;
  familyPans: number;
  hasParentShare: boolean;
  ipo: IpoRecord;
}): CategoryOddsResult {
  const { capitalInr, familyPans, hasParentShare, ipo } = params;
  const lotCost = ipo.priceBandHigh * ipo.lotSize;
  const gmpPerLot = ipo.gmpInr * ipo.lotSize;

  const retailAppSub = Math.max(1, ipo.retailSub * 0.88);
  const pRetailSingle = Math.min(1, 1 / retailAppSub);

  const affordableRetailLots = Math.max(1, Math.floor(capitalInr / lotCost));
  const retailLotsUsed = Math.min(familyPans, affordableRetailLots);
  const pRetailMulti = 1 - Math.pow(1 - pRetailSingle, retailLotsUsed);

  const sNiiMinLotsRequired = Math.ceil(200001 / lotCost);
  const sNiiMinAmountInr = sNiiMinLotsRequired * lotCost;
  const sNiiAppSub = Math.max(1, ipo.sNiiSub * 0.78);
  const pSNiiSingle = capitalInr >= sNiiMinAmountInr ? Math.min(1, 1 / sNiiAppSub) : 0;

  const hasShQuota = ipo.shareholderQuotaPct > 0 && hasParentShare;
  const shAppSub = hasShQuota ? Math.max(1, ipo.shQuotaSub * 0.85) : 999;
  const pShSingle = hasShQuota ? Math.min(1, 1 / shAppSub) : 0;

  const pDualSingle = hasShQuota ? 1 - (1 - pRetailSingle) * (1 - pShSingle) : pRetailSingle;

  const expectedGainRetailMultiPanInr = Math.round(
    retailLotsUsed * pRetailSingle * gmpPerLot +
      (hasShQuota
        ? Math.min(
            familyPans,
            Math.floor(Math.max(0, capitalInr - retailLotsUsed * lotCost) / lotCost)
          ) *
          pShSingle *
          gmpPerLot
        : 0)
  );
  const expectedGainSNiiInr = Math.round(pSNiiSingle * (sNiiMinLotsRequired * gmpPerLot));

  let recommendedCategory: CategoryOddsResult['recommendedCategory'] = 'Multi-PAN Retail Lottery';
  let optimalStrategyTitle = '';
  let optimalStrategyExplanation = '';

  if (hasShQuota && pDualSingle > pSNiiSingle) {
    recommendedCategory = 'Multi-PAN Retail + Shareholder Dual Bid';
    optimalStrategyTitle = `Deploy Dual Bids (Retail + Shareholder Quota) across ${retailLotsUsed} PAN(s)`;
    optimalStrategyExplanation = `Holding 1 share of ${ipo.parentCompanyName} unlocks dual-application eligibility. Submitting 1 Retail lot (${(
      pRetailSingle * 100
    ).toFixed(1)}% odds) + 1 Shareholder Quota lot (${(pShSingle * 100).toFixed(
      1
    )}% odds) per PAN yields a ${(pDualSingle * 100).toFixed(
      1
    )}% combined probability per PAN — outperforming sNII (${(pSNiiSingle * 100).toFixed(1)}%).`;
  } else if (pSNiiSingle > pRetailMulti && capitalInr >= sNiiMinAmountInr) {
    recommendedCategory = 'sNII (Small HNI) Block Bid';
    optimalStrategyTitle = `Deploy ₹${sNiiMinAmountInr.toLocaleString('en-IN')} (${sNiiMinLotsRequired} Lots) in sNII Category`;
    optimalStrategyExplanation = `Because Retail is heavily oversubscribed (${ipo.retailSub.toFixed(
      2
    )}x) relative to sNII (${ipo.sNiiSub.toFixed(
      2
    )}x), a single minimum sNII application of ${sNiiMinLotsRequired} lots carries a ${(
      pSNiiSingle * 100
    ).toFixed(1)}% allotment probability for ₹${(
      sNiiMinLotsRequired * gmpPerLot
    ).toLocaleString('en-IN')} expected listing pop.`;
  } else {
    recommendedCategory = 'Multi-PAN Retail Lottery';
    optimalStrategyTitle = `Split Capital into 1 Minimum Lot (₹${lotCost.toLocaleString(
      'en-IN'
    )}) across ${retailLotsUsed} Family PAN(s)`;
    optimalStrategyExplanation = `Under SEBI lottery rules, applying for >1 lot in a single Retail PAN when oversubscribed (${ipo.retailSub.toFixed(
      2
    )}x) gives 0% extra allotment probability. Distributing 1 lot each across ${retailLotsUsed} family PANs raises household probability of >=1 lot to ${(
      pRetailMulti * 100
    ).toFixed(1)}% vs ${(pSNiiSingle * 100).toFixed(1)}% in sNII.`;
  }

  return {
    capitalDeployableInr: capitalInr,
    familyPansAvailable: familyPans,
    hasParentShareQualification: hasShQuota,
    retailSinglePanProbPct: Number((pRetailSingle * 100).toFixed(1)),
    retailMultiPanProbPct: Number((pRetailMulti * 100).toFixed(1)),
    sNiiSingleBidProbPct: Number((pSNiiSingle * 100).toFixed(1)),
    shareholderQuotaProbPct: Number((pShSingle * 100).toFixed(1)),
    dualBidSinglePanProbPct: Number((pDualSingle * 100).toFixed(1)),
    retailLotsUsed,
    sNiiMinLotsRequired,
    sNiiMinAmountInr,
    expectedGainRetailMultiPanInr,
    expectedGainSNiiInr,
    optimalStrategyTitle,
    optimalStrategyExplanation,
    recommendedCategory,
  };
}
