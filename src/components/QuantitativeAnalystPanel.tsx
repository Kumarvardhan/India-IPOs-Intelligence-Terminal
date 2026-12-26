import React, { useState } from 'react';
import {
  RefreshCw,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Scale,
  Building2,
} from 'lucide-react';
import {
  IpoRecord,
  computeQuantitativeScore,
  computeTotalSubscription,
  computeHoldingPeriodRecommendation,
  formatGmpInr,
  formatInrPrice,
} from '../lib/indianMarketMath.ts';

interface QuantitativeAnalystPanelProps {
  ipo: IpoRecord;
  onIpoUpdated: (updated: IpoRecord) => void;
}

export const QuantitativeAnalystPanel: React.FC<QuantitativeAnalystPanelProps> = ({
  ipo,
  onIpoUpdated,
}) => {
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);
  const [isRegeneratingVerdict, setIsRegeneratingVerdict] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [exchangeSyncMessage, setExchangeSyncMessage] = useState<string | null>(null);

  const scoreBreakdown = computeQuantitativeScore({
    priceBandHigh: ipo.priceBandHigh,
    freshIssuePct: ipo.freshIssuePct,
    gmpInr: ipo.gmpInr,
    gmpTrend: ipo.gmpTrend,
    qibSub: ipo.qibSub,
    financials: ipo.financials,
  });

  const gmpPct =
    ipo.priceBandHigh > 0 ? ((ipo.gmpInr / ipo.priceBandHigh) * 100).toFixed(2) : '0.00';
  const estListingPrice = Number((ipo.priceBandHigh + ipo.gmpInr).toFixed(2));
  const estProfitPerLot = Math.round(ipo.gmpInr * ipo.lotSize);
  const gmpMeta = ipo.extraction.gmpVerification;
  const holdingRec = computeHoldingPeriodRecommendation(ipo);

  const handleRefreshExchangeFeed = async () => {
    setIsRefreshingFeed(true);
    setStatusError(null);
    try {
      const res = await fetch(`/api/ipos/${ipo.id}/refresh-live`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync NSE/BSE feed');
      onIpoUpdated(data.ipo);
      if (data.exchangeSyncMeta?.message) {
        setExchangeSyncMessage(data.exchangeSyncMeta.message);
      }
    } catch (err: any) {
      setStatusError(err.message);
    } finally {
      setIsRefreshingFeed(false);
    }
  };

  const handleRegenerateAnalystVerdict = async () => {
    setIsRegeneratingVerdict(true);
    setStatusError(null);
    try {
      const res = await fetch(`/api/ipos/${ipo.id}/regenerate-verdict`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run analyst evaluation');
      onIpoUpdated(data.ipo);
    } catch (err: any) {
      setStatusError(err.message);
    } finally {
      setIsRegeneratingVerdict(false);
    }
  };

  // Render 7-Day GMP Sparkline SVG
  const renderSparkline = (history: number[], trend: IpoRecord['gmpTrend']) => {
    const min = Math.min(...history, 0);
    const max = Math.max(...history, 10);
    const range = Math.max(1, max - min);
    const width = 180;
    const height = 44;

    const points = history
      .map((val, idx) => {
        const x = (idx / Math.max(1, history.length - 1)) * (width - 12) + 6;
        const y = height - 6 - ((val - min) / range) * (height - 12);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const strokeColor =
      trend === 'Expanding' ? '#10b981' : trend === 'Collapsing' ? '#f43f5e' : '#f59e0b';

    return (
      <svg width={width} height={height} className="overflow-visible">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {history.map((val, idx) => {
          const x = (idx / Math.max(1, history.length - 1)) * (width - 12) + 6;
          const y = height - 6 - ((val - min) / range) * (height - 12);
          return (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r={idx === history.length - 1 ? 3.5 : 2}
              fill={strokeColor}
            />
          );
        })}
      </svg>
    );
  };

  const totalSub = computeTotalSubscription(ipo);

  const subscriptionRows = [
    { label: 'QIB (Qualified Institutional)', value: ipo.qibSub, maxBar: 60, isTotal: false },
    { label: 'bNII (Big HNI > ₹10 Lakh)', value: ipo.bNiiSub, maxBar: 60, isTotal: false },
    { label: 'sNII (Small HNI ₹2L – ₹10L)', value: ipo.sNiiSub, maxBar: 60, isTotal: false },
    { label: 'Retail Individual (RII ≤ ₹2L)', value: ipo.retailSub, maxBar: 30, isTotal: false },
    ...(ipo.shareholderQuotaPct > 0
      ? [
          {
            label: `Shareholder Quota (${ipo.shareholderQuotaPct}%)`,
            value: ipo.shQuotaSub,
            maxBar: 25,
            isTotal: false,
          },
        ]
      : []),
    {
      label: 'Total Subscription (Overall NSE & BSE Consolidated)',
      value: totalSub,
      maxBar: 60,
      isTotal: true,
    },
  ];

  return (
    <div className="space-y-6">
      {statusError && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-300">
          {statusError}
        </div>
      )}

      {/* Top Row: Quantitative 0-100 Score + AI Analyst Verdict + Live GMP Sparkline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 5 Cols: Deterministic 0-100 Score & 5 Pillars */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400">
                  Deterministic Quantitative Model · 5-Pillar Composite
                </p>
                <h3 className="mt-1 text-base font-semibold text-white">
                  Primary Market Quality & Valuation Score
                </h3>
              </div>
              <div className="text-right font-mono">
                <span
                  className={`text-3xl font-bold tabular-nums ${
                    ipo.compositeScore >= 75
                      ? 'text-emerald-400'
                      : ipo.compositeScore >= 60
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {ipo.compositeScore}
                </span>
                <span className="text-sm text-slate-500">/100</span>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {[
                {
                  name: '1. Valuation vs Listed Peers (P/E Discount)',
                  score: scoreBreakdown.valuationScore,
                  max: 25,
                  detail:
                    ipo.financials.pePostIssue > 0
                      ? `${ipo.financials.pePostIssue}x vs ${ipo.financials.industryPeerAvgPe}x Peer Avg`
                      : `Loss-Making (N/M P/E) vs ${ipo.financials.industryPeerAvgPe}x Peer Avg`,
                },
                {
                  name: '2. Financial Quality (PAT CAGR, RoNW, D/E)',
                  score: scoreBreakdown.qualityScore,
                  max: 25,
                  detail: `RoNW ${ipo.financials.latestRonwPct}% · D/E ${ipo.financials.latestDebtToEquity}x`,
                },
                {
                  name: '3. Issue Structure (Fresh Issue vs OFS)',
                  score: scoreBreakdown.structureScore,
                  max: 20,
                  detail: `${ipo.freshIssuePct}% Fresh · ${ipo.ofsPct}% OFS`,
                },
                {
                  name: '4. Institutional & Anchor Book Conviction',
                  score: scoreBreakdown.institutionalScore,
                  max: 15,
                  detail: `Anchor ₹${ipo.extraction.anchorBook.totalAnchorCr} Cr · QIB ${ipo.qibSub}x`,
                },
                {
                  name: '5. Grey Market Premium & 7D Stability',
                  score: scoreBreakdown.gmpScore,
                  max: 15,
                  detail: `+${gmpPct}% Pop · ${ipo.gmpTrend}`,
                },
              ].map((pillar, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>{pillar.name}</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {pillar.score}/{pillar.max} pts
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-xs bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-200"
                      style={{ width: `${(pillar.score / pillar.max) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">{pillar.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 border-t border-slate-800 pt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Issue Size: ₹{ipo.issueSizeCr} Cr</span>
            <span>·</span>
            <span>Lot: {ipo.lotSize} Shares (₹{ipo.minInvestmentInr.toLocaleString('en-IN')})</span>
          </div>
        </div>

        {/* Right 7 Cols: Skeptical Institutional Equity Analyst Report ("One-Minute Read") */}
        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400">
                  Skeptical Institutional Equity Research · One-Minute Read
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono text-base font-bold ${
                      ipo.verdict === 'APPLY'
                        ? 'text-emerald-400'
                        : ipo.verdict === 'APPLY WITH CAUTION'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    VERDICT: {ipo.verdict}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      holdingRec.tone === 'long'
                        ? 'text-emerald-300'
                        : holdingRec.tone === 'short'
                        ? 'text-sky-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {holdingRec.actionLabel}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                  Holding Guidance ({holdingRec.timePeriod}): {holdingRec.reason}
                </p>
              </div>

              <button
                type="button"
                onClick={handleRegenerateAnalystVerdict}
                disabled={isRegeneratingVerdict}
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {isRegeneratingVerdict ? 'Re-Evaluating...' : 'Re-Run Analyst Thesis'}
                </span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>The Good (Bullish Catalysts)</span>
                </p>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-300 leading-relaxed">
                  {ipo.extraction.analystReport.oneMinuteRead.theGood.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-emerald-400 shrink-0">+</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-400">
                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>The Bad (Red Flags & Overhangs)</span>
                </p>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-300 leading-relaxed">
                  {ipo.extraction.analystReport.oneMinuteRead.theBad.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-rose-400 shrink-0">-</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 rounded-md border border-slate-800 bg-slate-950/80 p-3.5 text-xs">
              <p className="font-semibold text-white">
                Executive Verdict & Allocation Thesis:
              </p>
              <p className="mt-1 text-slate-300 leading-relaxed">
                {ipo.extraction.analystReport.oneMinuteRead.theVerdict}
              </p>
              <p className="mt-2 text-slate-400 italic">
                “{ipo.extraction.analystReport.skepticalThesis}”
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Second Row: Live GMP 7-Day Sparkline + Real-Time Subscription Multiples */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* GMP Engine (5 cols) */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-400">
                Unlisted Grey Market Tracker · 7-Day Stability
              </p>
              <h3 className="mt-1 text-base font-semibold text-white">
                Live GMP & Implied Listing Discovery
              </h3>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-xs">
              {ipo.gmpTrend === 'Expanding' && (
                <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                  <TrendingUp className="h-3.5 w-3.5" /> Expanding
                </span>
              )}
              {ipo.gmpTrend === 'Stable' && (
                <span className="flex items-center gap-1 text-amber-400 font-semibold">
                  <Minus className="h-3.5 w-3.5" /> Stable
                </span>
              )}
              {ipo.gmpTrend === 'Collapsing' && (
                <span className="flex items-center gap-1 text-rose-400 font-semibold">
                  <TrendingDown className="h-3.5 w-3.5" /> Collapsing
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">Current Verified GMP / Share</p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-white tabular-nums">
                {formatGmpInr(ipo.gmpInr)}{' '}
                <span
                  className={`text-sm font-medium ${
                    ipo.gmpInr > 0
                      ? 'text-emerald-400'
                      : ipo.gmpInr === 0
                      ? 'text-amber-300'
                      : 'text-rose-400'
                  }`}
                >
                  ({ipo.gmpInr > 0 ? '+' : ''}
                  {gmpPct}%)
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
                Est. Listing: {formatInrPrice(estListingPrice)} · Lot Gain:{' '}
                {estProfitPerLot >= 0 ? '+' : '-'}₹{Math.abs(estProfitPerLot).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex flex-col items-end">
              {renderSparkline(ipo.gmpHistory, ipo.gmpTrend)}
              <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                Trail: {ipo.gmpHistory.map((v) => `₹${v}`).join(' → ')}
              </p>
            </div>
          </div>

          {gmpMeta && (
            <div className="mt-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] font-mono text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span className="text-emerald-400">
                Source: {gmpMeta.source}
                {gmpMeta.gmpUpdatedAt ? ` (${gmpMeta.gmpUpdatedAt})` : ''}
              </span>
              {gmpMeta.gmpLowInr !== null &&
                gmpMeta.gmpLowInr !== undefined &&
                gmpMeta.gmpHighInr !== null &&
                gmpMeta.gmpHighInr !== undefined && (
                  <span className="text-slate-400">
                    Range: ₹{gmpMeta.gmpLowInr} ↓ / ₹{gmpMeta.gmpHighInr} ↑
                    {gmpMeta.secondaryGmpInr !== null && gmpMeta.secondaryGmpInr !== undefined
                      ? ` · IPOWatch ₹${gmpMeta.secondaryGmpInr}`
                      : ''}
                  </span>
                )}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs">
            <div>
              <p className="text-slate-400">Issue Structure Ratio</p>
              <p className="mt-1 font-mono font-semibold text-white tabular-nums">
                {ipo.freshIssuePct}% Fresh · {ipo.ofsPct}% OFS
              </p>
            </div>
            <div>
              <p className="text-slate-400">Registrar on Record</p>
              <p className="mt-1 font-mono font-semibold text-white">
                {ipo.registrar}
              </p>
            </div>
          </div>
        </div>

        {/* Live Subscription Multiples across QIB, bNII, sNII, Retail (7 cols) */}
        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-400">
                NSE & BSE Consolidated Bid Book · Real-Time Demand
              </p>
              <h3 className="mt-1 text-base font-semibold text-white">
                Category-Wise Subscription Multiples
              </h3>
            </div>
            <button
              type="button"
              onClick={handleRefreshExchangeFeed}
              disabled={isRefreshingFeed}
              className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingFeed ? 'animate-spin' : ''}`} />
              <span>{isRefreshingFeed ? 'Syncing NSE Demat...' : 'Sync Exchange Book'}</span>
            </button>
          </div>

          {exchangeSyncMessage && (
            <div className="mt-3 rounded-md border border-emerald-500/30 bg-emerald-950/25 px-3 py-2 text-[11px] font-mono text-emerald-300">
              {exchangeSyncMessage}
            </div>
          )}

          <div className="mt-4 space-y-3.5">
            {subscriptionRows.map((row, idx) => {
              const pct = Math.min(100, (row.value / row.maxBar) * 100);
              return (
                <div
                  key={idx}
                  className={
                    row.isTotal
                      ? 'mt-3 border-t border-slate-800 pt-3.5 space-y-1.5 rounded-md bg-slate-950/60 px-3 py-2.5'
                      : 'space-y-1'
                  }
                >
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={
                        row.isTotal
                          ? 'text-emerald-400 font-semibold tracking-tight'
                          : 'text-slate-300 font-medium'
                      }
                    >
                      {row.label}
                    </span>
                    <span
                      className={`font-mono tabular-nums ${
                        row.isTotal
                          ? 'text-sm font-bold text-emerald-400'
                          : 'font-semibold text-white'
                      }`}
                    >
                      {row.value.toFixed(2)}x
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-xs bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        row.isTotal
                          ? 'bg-emerald-400'
                          : row.value >= 10
                          ? 'bg-emerald-500'
                          : row.value >= 1
                          ? 'bg-sky-500'
                          : 'bg-slate-600'
                      }`}
                      style={{ width: `${Math.max(3, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Third Row: 3-Year Historical Financials Table + Listed Peer Valuation Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3-Year Restated Financials (6 cols) */}
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <p className="text-xs text-slate-400">DRHP Restated Consolidated Statement</p>
              <h3 className="mt-0.5 text-base font-semibold text-white">
                3-Year Historical Financials (₹ Cr)
              </h3>
            </div>
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              3Y PAT CAGR: {ipo.financials.patCagr3YrPct}%
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 font-medium">Fiscal Year</th>
                  <th className="py-2 text-right font-medium">Revenue (₹ Cr)</th>
                  <th className="py-2 text-right font-medium">EBITDA (%)</th>
                  <th className="py-2 text-right font-medium">PAT (₹ Cr)</th>
                  <th className="py-2 text-right font-medium">RoNW (%)</th>
                  <th className="py-2 text-right font-medium">D/E</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {ipo.financials.history.map((yr) => (
                  <tr key={yr.fy} className="hover:bg-slate-800/40">
                    <td className="py-2.5 font-semibold text-white">{yr.fy}</td>
                    <td className="py-2.5 text-right text-slate-200">
                      {yr.revenueCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 text-right text-slate-200">
                      {yr.ebitdaMarginPct.toFixed(1)}%
                    </td>
                    <td
                      className={`py-2.5 text-right font-medium ${
                        yr.patCr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {yr.patCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 text-right text-slate-200">
                      {yr.ronwPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 text-right text-slate-300">
                      {yr.debtToEquity.toFixed(2)}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Listed Peer Comparison Valuation Table (6 cols) */}
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <p className="text-xs text-slate-400">Relative Benchmarking vs Listed Sector Peers</p>
              <h3 className="mt-0.5 text-base font-semibold text-white">
                Peer Comparison Valuation Matrix
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-300 tabular-nums">
              {ipo.symbol} P/E:{' '}
              {ipo.financials.pePostIssue > 0 ? `${ipo.financials.pePostIssue}x` : 'N/M (Loss)'} vs
              Peer Avg: {ipo.financials.industryPeerAvgPe}x
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 font-medium">Entity / Ticker</th>
                  <th className="py-2 text-right font-medium">P/E Multiple</th>
                  <th className="py-2 text-right font-medium">RoNW (%)</th>
                  <th className="py-2 text-right font-medium">EBITDA (%)</th>
                  <th className="py-2 text-right font-medium">M-Cap (₹ Cr)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                <tr className="bg-emerald-950/20">
                  <td className="py-2.5 font-sans font-semibold text-emerald-300">
                    {ipo.companyName} ({ipo.symbol} · IPO)
                  </td>
                  <td className="py-2.5 text-right font-semibold text-emerald-300">
                    {ipo.financials.pePostIssue > 0 ? `${ipo.financials.pePostIssue}x` : 'N/M'}
                  </td>
                  <td className="py-2.5 text-right text-emerald-300">
                    {ipo.financials.latestRonwPct}%
                  </td>
                  <td className="py-2.5 text-right text-emerald-300">
                    {ipo.financials.latestEbitdaMarginPct}%
                  </td>
                  <td className="py-2.5 text-right text-emerald-300">Issue ₹{ipo.issueSizeCr}</td>
                </tr>
                {ipo.financials.peers.map((peer, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/40">
                    <td className="py-2.5 font-sans text-slate-200">
                      {peer.name} <span className="font-mono text-slate-400">({peer.ticker})</span>
                    </td>
                    <td className="py-2.5 text-right text-slate-200">{peer.peRatio}x</td>
                    <td className="py-2.5 text-right text-slate-200">{peer.ronwPct}%</td>
                    <td className="py-2.5 text-right text-slate-200">{peer.ebitdaMarginPct}%</td>
                    <td className="py-2.5 text-right text-slate-300">₹{peer.marketCapCr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Fourth Row: Objects of the Issue + Promoter Litigation & Risk Disclosures */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Building2 className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-xs text-slate-400">DRHP Utilization of Net Proceeds</p>
              <h3 className="text-base font-semibold text-white">
                Objects of the Issue ({ipo.freshIssuePct}% Fresh Issue · {ipo.ofsPct}% OFS)
              </h3>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {ipo.extraction.objectsOfTheIssue.map((obj, idx) => (
              <div
                key={idx}
                className="rounded-md border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-slate-200 font-medium leading-relaxed">{obj.purpose}</p>
                  <span className="font-mono font-semibold text-emerald-400 whitespace-nowrap shrink-0 tabular-nums">
                    ₹{obj.amountCr.toLocaleString('en-IN')} Cr ({obj.pctOfFreshIssue}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Scale className="h-4 w-4 text-amber-400" />
            <div>
              <p className="text-xs text-slate-400">Section II: Risk Factors & Legal Proceedings</p>
              <h3 className="text-base font-semibold text-white">
                Promoter Litigation, Contingent Liabilities & Key Risks
              </h3>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {ipo.extraction.promoterLitigationAndRisks.map((risk, idx) => (
              <div
                key={idx}
                className="rounded-md border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <AlertTriangle
                      className={`h-3.5 w-3.5 shrink-0 ${
                        risk.severity === 'High'
                          ? 'text-rose-400'
                          : risk.severity === 'Medium'
                          ? 'text-amber-400'
                          : 'text-slate-400'
                      }`}
                    />
                    {risk.category}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    Severity: {risk.severity}
                    {risk.involvedAmountCr ? ` · ₹${risk.involvedAmountCr} Cr` : ''}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-300 leading-relaxed">{risk.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
