import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertOctagon,
  Calendar,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import {
  IpoRecord,
  calculateShareholderQuotaCutoff,
  NSE_BSE_HOLIDAYS_2026,
  formatDateDdMmYyyy,
} from '../lib/indianMarketMath.ts';

interface ShareholderArbitrageCardProps {
  ipo: IpoRecord;
  referenceDateYmd: string;
  onSelectIpo?: (ipo: IpoRecord) => void;
  onIpoUpdated?: (updated: IpoRecord) => void;
}

export const ShareholderArbitrageCard: React.FC<ShareholderArbitrageCardProps> = ({
  ipo,
  referenceDateYmd,
  onSelectIpo,
  onIpoUpdated,
}) => {
  const [isSyncingQuote, setIsSyncingQuote] = useState(false);
  const [groundedSources, setGroundedSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [syncError, setSyncError] = useState<string | null>(null);

  if (!ipo.parentCompanyName || !ipo.parentTicker || ipo.shareholderQuotaPct <= 0) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-400">
              Parent Entity Check · {ipo.symbol} · {ipo.exchange}
            </p>
            <h3 className="mt-1 text-base font-semibold text-slate-200">
              No Listed Parent Shareholder Quota Applicable
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {ipo.extraction.listedParentDetails.shareholderReservationInfo}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            0% Reserved
          </span>
        </div>
      </div>
    );
  }

  const cutoff = calculateShareholderQuotaCutoff(ipo.rhpFilingDate, referenceDateYmd);

  const handleSyncLiveParentQuote = async () => {
    setIsSyncingQuote(true);
    setSyncError(null);
    try {
      const res = await fetch(`/api/ipos/${ipo.id}/sync-parent-quote`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to verify live NSE quote');
      if (onIpoUpdated && data.ipo) {
        onIpoUpdated(data.ipo);
      }
      if (Array.isArray(data.sources)) {
        setGroundedSources(data.sources);
      }
    } catch (err: any) {
      setSyncError(err.message || 'Live quote verification failed');
    } finally {
      setIsSyncingQuote(false);
    }
  };

  return (
    <div
      className={`rounded-lg border p-5 transition-colors ${
        cutoff.isEligibleNow
          ? 'border-emerald-500/40 bg-emerald-950/15'
          : 'border-rose-500/40 bg-rose-950/15'
      }`}
    >
      {/* Top Status Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono">
            {cutoff.isEligibleNow ? (
              <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                BUY 1 SHARE NOW · T+1 ARBITRAGE WINDOW OPEN
              </span>
            ) : (
              <span className="flex items-center gap-1.5 font-semibold text-rose-400">
                <AlertOctagon className="h-4 w-4 shrink-0" />
                CUTOFF PASSED · DO NOT BUY PARENT SHARES FOR QUOTA
              </span>
            )}
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">{ipo.shareholderQuotaPct}% Shareholder Reservation</span>
          </div>
          <h3 className="mt-1.5 text-lg font-semibold text-white">
            {ipo.companyName} ({ipo.symbol})
          </h3>
          <p className="mt-1 text-xs text-slate-300">
            Listed Parent Entity:{' '}
            <strong className="text-white">{ipo.parentCompanyName}</strong> · Stock Code:{' '}
            <span className="font-mono font-semibold text-emerald-300">{ipo.parentTicker}</span> ·
            Live NSE CMP:{' '}
            <span className="font-mono font-semibold text-white tabular-nums">
              ₹{ipo.parentCurrentPrice?.toLocaleString('en-IN')}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-400 max-w-3xl leading-relaxed">
            {ipo.extraction.listedParentDetails.shareholderReservationInfo}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 font-mono">
          <div className="text-right">
            <p className="text-xs text-slate-400">Must-Buy-Before Date (T+1 Adjusted)</p>
            <p
              className={`mt-0.5 text-base font-bold tabular-nums ${
                cutoff.isEligibleNow ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {formatDateDdMmYyyy(cutoff.mustBuyBeforeDate)} · 15:30 IST
            </p>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {cutoff.isEligibleNow
                ? `Countdown: ${cutoff.daysDifference}d (${cutoff.hoursUntilCutoff}h remaining)`
                : `Expired ${Math.abs(cutoff.daysDifference)}d ago (RHP Filed: ${formatDateDdMmYyyy(cutoff.rhpFilingDate)})`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSyncLiveParentQuote}
            disabled={isSyncingQuote}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/90 px-3 py-1.5 font-sans text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-emerald-400 ${isSyncingQuote ? 'animate-spin' : ''}`} />
            <span>{isSyncingQuote ? 'Verifying NSE Live Quote...' : 'Verify Live NSE Ticker & CMP'}</span>
          </button>
        </div>
      </div>

      {syncError && (
        <div className="mt-3 rounded-md border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-300">
          {syncError}
        </div>
      )}

      {groundedSources.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
          <span className="font-mono text-emerald-400">Verified Live Market Sources:</span>
          {groundedSources.map((src, idx) => (
            <a
              key={idx}
              href={src.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-200 underline decoration-slate-600 hover:text-emerald-300"
            >
              <span>{src.title}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ))}
        </div>
      )}

      {/* T+1 Settlement Timeline & Holiday Step-Back Audit */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3.5">
          <p className="text-xs text-slate-400">Step 1: Execute Cash Market Buy</p>
          <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
            On/Before {formatDateDdMmYyyy(cutoff.mustBuyBeforeDate)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Buy ≥ 1 delivery share of <span className="font-mono text-slate-200">{ipo.parentTicker}</span>{' '}
            (₹{ipo.parentCurrentPrice?.toLocaleString('en-IN')}) in CNC/Delivery mode before 3:30 PM.
          </p>
        </div>

        <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3.5">
          <p className="text-xs text-slate-400">Step 2: Indian T+1 Demat Settlement</p>
          <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
            Settles on {formatDateDdMmYyyy(cutoff.settlementDate)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {cutoff.skippedNonTradingDays.length > 0 ? (
              <span>
                Skipped non-trading days:{' '}
                <span className="font-mono text-amber-300">
                  {cutoff.skippedNonTradingDays.map((d) => `${d.date} (${d.reason})`).join(', ')}
                </span>
              </span>
            ) : (
              'Standard T+1 rolling settlement directly credits CDSL/NSDL Demat account by 2:00 PM.'
            )}
          </p>
        </div>

        <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3.5">
          <p className="text-xs text-slate-400">Step 3: Registrar BENPOS Cutoff</p>
          <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
            RHP Date: {formatDateDdMmYyyy(cutoff.rhpFilingDate)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Registrar ({ipo.registrar}) snapshots NSDL/CDSL Beneficiary Position (BENPOS) at end of day.
          </p>
        </div>
      </div>

      {/* Actionable Legal Dual-Bidding Explanation or Cutoff Warning */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-md border border-slate-800/90 bg-slate-950/80 p-3.5 text-xs">
        {cutoff.isEligibleNow ? (
          <div className="space-y-1 text-slate-200">
            <p className="font-medium text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Legal Dual-Bidding Arbitrage (Doubles Allotment Probability Under Same PAN):
            </p>
            <p className="text-slate-300 leading-relaxed">
              Holding just 1 settled share of <span className="font-mono">{ipo.parentTicker}</span>{' '}
              (costing ₹{ipo.parentCurrentPrice?.toLocaleString('en-IN')}) legally entitles the same
              PAN to submit <strong>TWO non-conflicting applications</strong>: up to{' '}
              <span className="font-mono">₹2,00,000</span> in the <strong>Retail Quota</strong> PLUS
              up to <span className="font-mono">₹2,00,000</span> in the{' '}
              <strong>{ipo.shareholderQuotaPct}% Shareholder Quota</strong> without multiple-application
              rejection.
            </p>
          </div>
        ) : (
          <div className="space-y-1 text-slate-200">
            <p className="font-medium text-rose-400">
              WARNING: Do NOT Purchase {ipo.parentTicker} Shares Today for Quota Qualification
            </p>
            <p className="text-slate-300 leading-relaxed">
              {cutoff.explanation} Only investors who already bought{' '}
              <span className="font-mono">{ipo.parentTicker}</span> on or before{' '}
              <span className="font-mono font-semibold text-white">
                {formatDateDdMmYyyy(cutoff.mustBuyBeforeDate)}
              </span>{' '}
              may submit Shareholder Quota bids; otherwise your Shareholder bid will be summarily
              rejected by {ipo.registrar}.
            </p>
          </div>
        )}

        {onSelectIpo && (
          <button
            type="button"
            onClick={() => onSelectIpo(ipo)}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Full Prospectus Analysis</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

export const ExchangeHolidayLegend: React.FC = () => {
  const upcomingHolidays = Object.entries(NSE_BSE_HOLIDAYS_2026).slice(-6);
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
        <Calendar className="h-4 w-4 text-emerald-400" />
        <span>NSE / BSE T+1 Settlement Calendar Holidays Factored into BENPOS Cutoff Engine</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 text-xs">
        {upcomingHolidays.map(([date, name]) => (
          <div key={date} className="rounded-md border border-slate-800/80 bg-slate-950/60 p-2.5">
            <p className="font-mono font-semibold text-slate-200 tabular-nums">
              {formatDateDdMmYyyy(date)}
            </p>
            <p className="mt-0.5 text-slate-400 truncate" title={name}>
              {name}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
