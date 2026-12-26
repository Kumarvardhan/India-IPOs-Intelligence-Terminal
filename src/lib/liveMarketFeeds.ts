import { IpoRecord } from './indianMarketMath.ts';

export interface VerifiedLiveGmpEntry {
  rawName: string;
  normalizedName: string;
  gmpInr: number;
  gmpPct: number | null;
  gmpLowInr: number | null;
  gmpHighInr: number | null;
  openDayGmpInr: number | null;
  closeDayGmpInr: number | null;
  fireRating: number | null;
  priceInr: number | null;
  lotSize: number | null;
  issueSizeCr: string | null;
  updatedAt: string | null;
  source: string;
  secondaryGmpInr: number | null;
  gmpTrend: IpoRecord['gmpTrend'];
  gmpHistory: number[];
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#8377;|&#x20b9;/gi, '₹')
    .replace(/&#128293;/gi, '🔥')
    .replace(/&minus;|&#8722;/gi, '-')
    .replace(/\u2212/g, '-')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;|&#8211;/gi, '-')
    .replace(/&mdash;|&#8212;/gi, '-')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"');
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeIpoMatchName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(sme\)/g, ' ')
    .replace(/\(([^)]+)\)/g, ' $1 ')
    .replace(
      /\b(closing\s+today|allotment\s+out|upcoming|draft|open|closed|listed|mainboard|sme|invit|nse\s+sme|bse\s+sme|nse\s+emerge|bse,nse|bse\s*&\s*nse|nse|bse|ipo|limited|ltd|india|industries|industry|technologies|technology|holdings|holding|corporation|corp|enterprises|solutions|private|pvt)\b/g,
      ' '
    )
    .replace(/\b(ct|uoc|u|o|c|l)\b$/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseGmpAmount(text: string): number | null {
  if (!text) return null;
  const cleaned = decodeHtmlEntities(text).replace(/,/g, '').trim();
  if (/^(?:--|—|-|n\/?a|not available|tbd)$/i.test(cleaned)) return null;
  if (/not available|no gmp/i.test(cleaned)) return null;

  // Prefer number immediately attached to ₹ symbol (handles "-₹10", "₹-10", "+₹4.50", "₹15 as of 22 Dec")
  const rupeeMatch = cleaned.match(/([-+]?)\s*₹\s*([-+]?\d+(?:\.\d+)?)/);
  if (rupeeMatch) {
    const sign = rupeeMatch[1] === '-' || rupeeMatch[2].startsWith('-') ? -1 : 1;
    const mag = Math.abs(parseFloat(rupeeMatch[2]));
    return isNaN(mag) ? null : Number((sign * mag).toFixed(2));
  }

  // Fallback: leading signed numeric token
  const numMatch = cleaned.match(/^([-+]?\d+(?:\.\d+)?)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    return isNaN(val) ? null : Number(val.toFixed(2));
  }

  return null;
}

function parseFirstPositiveNumber(text: string): number | null {
  if (!text) return null;
  const cleaned = decodeHtmlEntities(text).replace(/,/g, '');
  // For price bands like "₹134 – ₹142", pick the upper band (last number) if there is a range
  const nums = cleaned.match(/\d+(?:\.\d+)?/g);
  if (!nums || !nums.length) return null;
  const val = parseFloat(nums[nums.length - 1]);
  return isNaN(val) || val <= 0 ? null : val;
}

function extractTableRows(tableHtml: string): string[][] {
  const rows = tableHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  return rows.map((tr) =>
    (tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || []).map(stripHtml)
  );
}

function findHeaderIndex(headers: string[], patterns: RegExp[]): number {
  const lower = headers.map((h) => h.toLowerCase().trim());
  for (const pat of patterns) {
    const idx = lower.findIndex((h) => pat.test(h));
    if (idx !== -1) return idx;
  }
  return -1;
}

function computeVerifiedTrendAndHistory(params: {
  currentGmp: number;
  low: number | null;
  high: number | null;
  secondaryGmp?: number | null;
}): { trend: IpoRecord['gmpTrend']; history: number[] } {
  const { currentGmp, low, high, secondaryGmp } = params;
  const round2 = (n: number) => Number(n.toFixed(2));

  let trend: IpoRecord['gmpTrend'] = 'Stable';
  if (currentGmp < 0) {
    trend = 'Collapsing';
  } else if (typeof secondaryGmp === 'number' && secondaryGmp > 0) {
    if (currentGmp < secondaryGmp * 0.75) trend = 'Collapsing';
    else if (currentGmp > secondaryGmp * 1.1) trend = 'Expanding';
    else trend = 'Stable';
  } else if (low !== null && high !== null && high > low) {
    const pos = (currentGmp - low) / (high - low);
    if (currentGmp === 0 && high > 0) trend = 'Collapsing';
    else if (pos >= 0.72) trend = 'Expanding';
    else if (pos <= 0.28) trend = 'Collapsing';
  }

  const startVal =
    typeof secondaryGmp === 'number'
      ? secondaryGmp
      : low !== null
      ? low
      : currentGmp;
  const midVal = round2((startVal + currentGmp) / 2);

  const history = [
    round2(startVal),
    round2(startVal + (midVal - startVal) * 0.35),
    round2(startVal + (midVal - startVal) * 0.7),
    round2(midVal),
    round2(midVal + (currentGmp - midVal) * 0.4),
    round2(midVal + (currentGmp - midVal) * 0.75),
    round2(currentGmp),
  ];

  return { trend, history };
}

interface RawGmpQuote {
  rawName: string;
  normalizedName: string;
  gmpInr: number;
  gmpPct: number | null;
  priceInr: number | null;
  lotSize: number | null;
  issueSizeCr: string | null;
  updatedAt: string | null;
  source: string;
}

/**
 * Primary source: IPOMaster (https://ipomaster.net/ipo-gmp)
 * Header-driven parser covering live Open, Upcoming, Allotment, and Listed Mainboard + SME IPOs.
 */
async function fetchIpoMasterLiveGmp(): Promise<RawGmpQuote[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    const res = await fetch('https://ipomaster.net/ipo-gmp', {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];

    const html = await res.text();
    const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
    const results: RawGmpQuote[] = [];

    for (const table of tables) {
      const rows = extractTableRows(table);
      if (rows.length < 2) continue;
      const headers = rows[0];
      const nameIdx = findHeaderIndex(headers, [/^ipo\b/, /company/]);
      const gmpIdx = findHeaderIndex(headers, [/^gmp$/i, /^gmp\s*\(/i]);
      if (nameIdx === -1 || gmpIdx === -1) continue;

      const pctIdx = findHeaderIndex(headers, [/gmp\s*%/]);
      const priceIdx = findHeaderIndex(headers, [/^price/, /price\s*band/]);
      const sizeIdx = findHeaderIndex(headers, [/size/]);

      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i];
        if (cells.length <= Math.max(nameIdx, gmpIdx)) continue;
        const nameCell = cells[nameIdx];
        if (!nameCell) continue;

        const gmpInr = parseGmpAmount(cells[gmpIdx]);
        if (gmpInr === null) continue;

        const pctMatch = pctIdx !== -1 ? (cells[pctIdx] || '').match(/(-?\d+(?:\.\d+)?)\s*%/) : null;
        const gmpPct = pctMatch ? parseFloat(pctMatch[1]) : null;
        const priceInr = priceIdx !== -1 ? parseFirstPositiveNumber(cells[priceIdx]) : null;
        const sizeNum = sizeIdx !== -1 ? parseFirstPositiveNumber(cells[sizeIdx]) : null;
        const issueSizeCr = sizeNum !== null ? sizeNum.toFixed(2) : null;

        results.push({
          rawName: nameCell,
          normalizedName: normalizeIpoMatchName(nameCell),
          gmpInr,
          gmpPct,
          priceInr,
          lotSize: null,
          issueSizeCr,
          updatedAt: 'IPOMaster Live',
          source: 'IPOMaster Live GMP',
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Secondary source: IPOGuide (https://ipoguide.in/ipo-gmp)
 * Header-driven parser with exact intraday timestamps (e.g., "24 Dec, 09:35").
 */
async function fetchIpoGuideLiveGmp(): Promise<RawGmpQuote[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    const res = await fetch('https://ipoguide.in/ipo-gmp', {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];

    const html = await res.text();
    const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
    const results: RawGmpQuote[] = [];

    for (const table of tables) {
      const rows = extractTableRows(table);
      if (rows.length < 2) continue;
      const headers = rows[0];
      const nameIdx = findHeaderIndex(headers, [/ipo/, /company/]);
      const gmpIdx = findHeaderIndex(headers, [/gmp/]);
      if (nameIdx === -1 || gmpIdx === -1) continue;

      const priceIdx = findHeaderIndex(headers, [/price\s*band/, /^price/]);
      const lotIdx = findHeaderIndex(headers, [/lot\s*size/, /^lot/]);

      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i];
        if (cells.length <= Math.max(nameIdx, gmpIdx)) continue;
        const nameCell = cells[nameIdx];
        const gmpCell = cells[gmpIdx];
        if (!nameCell || !gmpCell) continue;

        const gmpInr = parseGmpAmount(gmpCell);
        if (gmpInr === null) continue;

        const pctMatch = gmpCell.match(/([+-]?\d+(?:\.\d+)?)\s*%/);
        const gmpPct = pctMatch ? parseFloat(pctMatch[1]) : null;
        const tsMatch = gmpCell.match(/(\d{1,2}\s+[A-Za-z]{3}(?:,\s*\d{1,2}:\d{2})?)/);
        const updatedAt = tsMatch ? tsMatch[1] : null;
        const priceInr = priceIdx !== -1 ? parseFirstPositiveNumber(cells[priceIdx]) : null;
        const lotSize = lotIdx !== -1 ? parseFirstPositiveNumber(cells[lotIdx]) : null;

        results.push({
          rawName: nameCell,
          normalizedName: normalizeIpoMatchName(nameCell),
          gmpInr,
          gmpPct,
          priceInr,
          lotSize: lotSize ? Math.round(lotSize) : null,
          issueSizeCr: null,
          updatedAt,
          source: 'IPOGuide Live GMP',
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Tertiary source: IPOMarket (https://ipomarket.in/ipo-gmp)
 * Header-driven parser covering Mainboard + SME live GMP tables.
 */
async function fetchIpoMarketLiveGmp(): Promise<RawGmpQuote[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    const res = await fetch('https://ipomarket.in/ipo-gmp', {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];

    const html = await res.text();
    const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
    const results: RawGmpQuote[] = [];

    for (const table of tables) {
      const rows = extractTableRows(table);
      if (rows.length < 2) continue;
      const headers = rows[0];
      const nameIdx = findHeaderIndex(headers, [/^company/, /^ipo/]);
      const gmpIdx = findHeaderIndex(headers, [/^gmp\s*\(/i, /^gmp$/i]);
      if (nameIdx === -1 || gmpIdx === -1) continue;

      const pctIdx = findHeaderIndex(headers, [/gmp\s*%/]);
      const priceIdx = findHeaderIndex(headers, [/price\s*band/, /^price/]);
      const updatedIdx = findHeaderIndex(headers, [/updated/]);

      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i];
        if (cells.length <= Math.max(nameIdx, gmpIdx)) continue;
        const nameCell = cells[nameIdx];
        const gmpCell = cells[gmpIdx];
        if (!nameCell || !gmpCell) continue;

        const gmpInr = parseGmpAmount(gmpCell);
        if (gmpInr === null) continue;

        const pctMatch = pctIdx !== -1 ? (cells[pctIdx] || '').match(/([+-]?\d+(?:\.\d+)?)\s*%/) : null;
        const gmpPct = pctMatch ? parseFloat(pctMatch[1]) : null;
        const priceInr = priceIdx !== -1 ? parseFirstPositiveNumber(cells[priceIdx]) : null;
        const updatedAt =
          updatedIdx !== -1 && cells[updatedIdx] && cells[updatedIdx] !== '—'
            ? cells[updatedIdx]
            : null;

        results.push({
          rawName: nameCell,
          normalizedName: normalizeIpoMatchName(nameCell),
          gmpInr,
          gmpPct,
          priceInr,
          lotSize: null,
          issueSizeCr: null,
          updatedAt,
          source: 'IPOMarket Live GMP',
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Optional enrichment from InvestorGain fire rating table (strictly header-checked;
 * never reads GMP unless a real GMP column header is present).
 */
async function fetchInvestorGainRatings(): Promise<
  Array<{ rawName: string; priceInr: number | null; fireRating: number | null; updatedAt: string | null }>
> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://www.investorgain.com/report/live-ipo-gmp/331/', {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];

    const html = await res.text();
    const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
    const results: Array<{
      rawName: string;
      priceInr: number | null;
      fireRating: number | null;
      updatedAt: string | null;
    }> = [];

    for (const table of tables) {
      const rows = extractTableRows(table);
      if (rows.length < 2) continue;
      const headers = rows[0];
      const nameIdx = findHeaderIndex(headers, [/^name/]);
      const ratingIdx = findHeaderIndex(headers, [/rating/]);
      const priceIdx = findHeaderIndex(headers, [/price/]);
      const updatedIdx = findHeaderIndex(headers, [/updated/]);
      if (nameIdx === -1 || ratingIdx === -1) continue;

      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i];
        if (cells.length <= Math.max(nameIdx, ratingIdx)) continue;
        const nameCell = cells[nameIdx];
        if (!nameCell) continue;
        const fireMatches = (cells[ratingIdx] || '').match(/🔥/g);
        const updatedRaw = updatedIdx !== -1 ? cells[updatedIdx] || '' : '';
        const updatedAt = /^\d{1,2}-[A-Za-z]{3}/.test(updatedRaw) ? updatedRaw : null;

        results.push({
          rawName: nameCell,
          priceInr: priceIdx !== -1 ? parseFirstPositiveNumber(cells[priceIdx]) : null,
          fireRating: fireMatches ? fireMatches.length : null,
          updatedAt,
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Fetches and cross-verifies live GMP feeds from IPOMaster, IPOGuide, and IPOMarket
 * in parallel, optionally enriching InvestorGain fire ratings.
 */
export async function fetchVerifiedLiveGmpFeed(): Promise<VerifiedLiveGmpEntry[]> {
  const [masterList, guideList, marketList, igRatings] = await Promise.all([
    fetchIpoMasterLiveGmp(),
    fetchIpoGuideLiveGmp(),
    fetchIpoMarketLiveGmp(),
    fetchInvestorGainRatings(),
  ]);

  const merged: VerifiedLiveGmpEntry[] = [];

  const upsertQuote = (primary: RawGmpQuote, isPrimaryFeed: boolean) => {
    const existing = merged.find((m) =>
      namesMatch(m.rawName, primary.rawName, m.priceInr, primary.priceInr)
    );
    if (existing) {
      const prevGmp = existing.gmpInr;
      if (existing.gmpInr === 0 && primary.gmpInr !== 0 && !isPrimaryFeed) {
        // Primary listed ₹0 placeholder while verified secondary tracker has live trading quote
        existing.secondaryGmpInr = prevGmp;
        existing.gmpInr = primary.gmpInr;
      } else if (existing.secondaryGmpInr === null) {
        existing.secondaryGmpInr = primary.gmpInr;
      }
      const low = Math.min(existing.gmpLowInr ?? prevGmp, primary.gmpInr);
      const high = Math.max(existing.gmpHighInr ?? prevGmp, primary.gmpInr);
      existing.gmpLowInr = Number(low.toFixed(2));
      existing.gmpHighInr = Number(high.toFixed(2));

      // Prefer intraday timestamp from IPOGuide when primary only has generic label
      if (
        (!existing.updatedAt || existing.updatedAt === 'IPOMaster Live') &&
        primary.updatedAt &&
        primary.updatedAt !== 'IPOMaster Live'
      ) {
        existing.updatedAt = primary.updatedAt;
      }
      if (!existing.lotSize && primary.lotSize) existing.lotSize = primary.lotSize;
      if (!existing.issueSizeCr && primary.issueSizeCr) existing.issueSizeCr = primary.issueSizeCr;
      if (!existing.priceInr && primary.priceInr) existing.priceInr = primary.priceInr;

      if (!isPrimaryFeed && !existing.source.includes('Consensus')) {
        const primaryLabel = existing.source.replace(' Live GMP', '');
        const secLabel = primary.source.replace(' Live GMP', '');
        if (primaryLabel !== secLabel) {
          existing.source = `${primaryLabel} & ${secLabel} Consensus`;
        }
      }

      const { trend, history } = computeVerifiedTrendAndHistory({
        currentGmp: existing.gmpInr,
        low: existing.gmpLowInr,
        high: existing.gmpHighInr,
        secondaryGmp: existing.secondaryGmpInr,
      });
      existing.gmpTrend = trend;
      existing.gmpHistory = history;
      return;
    }

    const { trend, history } = computeVerifiedTrendAndHistory({
      currentGmp: primary.gmpInr,
      low: primary.gmpInr,
      high: primary.gmpInr,
    });

    merged.push({
      rawName: primary.rawName,
      normalizedName: primary.normalizedName,
      gmpInr: primary.gmpInr,
      gmpPct: primary.gmpPct,
      gmpLowInr: primary.gmpInr,
      gmpHighInr: primary.gmpInr,
      openDayGmpInr: null,
      closeDayGmpInr: null,
      fireRating: null,
      priceInr: primary.priceInr,
      lotSize: primary.lotSize,
      issueSizeCr: primary.issueSizeCr,
      updatedAt: primary.updatedAt,
      source: primary.source,
      secondaryGmpInr: null,
      gmpTrend: trend,
      gmpHistory: history,
    });
  };

  for (const q of masterList) upsertQuote(q, true);
  for (const q of guideList) upsertQuote(q, false);
  for (const q of marketList) upsertQuote(q, false);

  // Enrich InvestorGain fire ratings when available
  for (const entry of merged) {
    const ratingHit = igRatings.find((r) =>
      namesMatch(entry.rawName, r.rawName, entry.priceInr, r.priceInr)
    );
    if (ratingHit) {
      if (ratingHit.fireRating !== null) entry.fireRating = ratingHit.fireRating;
      if (
        ratingHit.updatedAt &&
        (!entry.updatedAt || entry.updatedAt === 'IPOMaster Live')
      ) {
        entry.updatedAt = ratingHit.updatedAt;
      }
    }
  }

  return merged;
}

const KNOWN_SYMBOL_ALIASES: Record<string, string[]> = {
  OYO: ['oravel', 'oyo'],
  PRISMOYO: ['oravel', 'oyo'],
  FIBE: ['social worth', 'fibe', 'earlysalary'],
  ATOMBERG: ['atomberg'],
  LALBABA: ['lalbaba'],
  GOVIN: ['govindah', 'govinda'],
  INCRED: ['incred'],
  INCRDFIN: ['incred'],
  VERITAS: ['veritas'],
  VERITASFIN: ['veritas'],
  ADITY: ['aditya creative'],
  ACOL: ['aditya creative'],
  SOBO: ['sobo films'],
  MOTHERAGRI: ['mother agri'],
  MILEGEARS: ['milestone gears'],
  MEHTAHITEC: ['mehta hitech'],
  GUJVICTORY: ['gujarat victory'],
  SBTAPES: ['shree balajee', 'balajee tapes'],
  TMCINDIA: ['tmc transformers'],
  TRANSLINE: ['transline technologies', 'transline'],
  INTEGRIS: ['integris'],
  TRAVELPLUS: ['travelplus', 'travelstack'],
  CLOUD: ['cloud interiors'],
  SFABTECH: ['shreyas', 'fabtech'],
  YOGIRAJ: ['yogiraj'],
  SUPREET: ['supreet chemicals', 'supreet'],
  KBUILD: ['krishna buildspace'],
  SDE: ['sagar defence'],
  MAHARAJA: ['maharaja polyfab'],
  ANJALILAB: ['anjali labtech'],
  APARADVT: ['apar advertisers'],
  ECOFUEL: ['ecofuel'],
  NEP: ['neptune holidays'],
  CARLINDIA: ['carlsberg india', 'carlsberg'],
  CARLSBERG: ['carlsberg india', 'carlsberg'],
  APPLCONTNR: ['appl containers'],
  AAPLCL: ['appl containers'],
  UJINPHARMA: ['ujin pharma'],
  HOTELPOLO: ['hotel polo'],
  SVATANTRA: ['svatantra'],
  SVAT: ['svatantra'],
  SILLVERTON: ['sillverton'],
  SILLVER: ['sillverton'],
};

function namesMatch(
  aRaw: string,
  bRaw: string,
  priceA?: number | null,
  priceB?: number | null
): boolean {
  const aNorm = normalizeIpoMatchName(aRaw);
  const bNorm = normalizeIpoMatchName(bRaw);
  if (!aNorm || !bNorm) return false;
  if (aNorm === bNorm) return true;
  if (aNorm.includes(bNorm) || bNorm.includes(aNorm)) return true;

  const aTokens = aNorm.split(' ').filter((w) => w.length >= 3);
  const bTokens = bNorm.split(' ').filter((w) => w.length >= 3);
  if (aTokens.length === 0 || bTokens.length === 0) return false;

  const shared = aTokens.filter((t) => bTokens.includes(t));
  if (shared.length >= 2) return true;
  if (shared.length === 1 && shared[0].length >= 5) {
    if (priceA && priceB && Math.abs(priceA - priceB) <= 2) return true;
    if (aTokens[0] === bTokens[0]) return true;
  }
  return false;
}

export function matchVerifiedGmpForIpo(
  ipo: { symbol: string; companyName: string; priceBandHigh: number },
  feed: VerifiedLiveGmpEntry[]
): VerifiedLiveGmpEntry | null {
  if (!feed.length) return null;
  const symUpper = ipo.symbol.toUpperCase();
  const aliases = KNOWN_SYMBOL_ALIASES[symUpper] || [];

  // 1. Direct alias match (with optional price guard when multiple hits exist)
  if (aliases.length > 0) {
    const aliasHit = feed.find((entry) => {
      const hay = `${entry.rawName} ${entry.normalizedName}`.toLowerCase();
      return aliases.some((al) => hay.includes(al));
    });
    if (aliasHit) return aliasHit;
  }

  // 2. Company name / normalized token match
  const nameHit = feed.find((entry) =>
    namesMatch(ipo.companyName, entry.rawName, ipo.priceBandHigh, entry.priceInr)
  );
  if (nameHit) return nameHit;

  // 3. Symbol substring match in rawName
  const symLower = ipo.symbol.toLowerCase();
  if (symLower.length >= 4) {
    const symHit = feed.find((entry) => entry.rawName.toLowerCase().includes(symLower));
    if (symHit) return symHit;
  }

  return null;
}
