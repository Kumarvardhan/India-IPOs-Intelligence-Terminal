import React from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Landmark,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import {
  IpoRecord,
  formatDateDdMmYyyy,
  computeListingDayExitStrategy,
} from '../lib/indianMarketMath.ts';

interface IpoTimelineScheduleCardProps {
  ipo: IpoRecord;
}

export const IpoTimelineScheduleCard: React.FC<IpoTimelineScheduleCardProps> = ({ ipo }) => {
  const listingExit = computeListingDayExitStrategy(ipo);

  const milestones = [
    {
      step: '01. SEBI / SEDI Registered',
      date: formatDateDdMmYyyy(ipo.sebiRegisteredDate),
      subtext: `Approval: ${formatDateDdMmYyyy(ipo.sebiApprovalDate)}`,
      status: 'completed' as const,
    },
    {
      step: '02. RHP & BENPOS Cutoff',
      date: ipo.datesConfirmed
        ? formatDateDdMmYyyy(ipo.rhpFilingDate)
        : `Est. ${formatDateDdMmYyyy(ipo.rhpFilingDate)}`,
      subtext:
        ipo.shareholderQuotaPct > 0
          ? `${ipo.shareholderQuotaPct}% Parent Quota Record Date`
          : 'ROC Prospectus Filing',
      status: ipo.datesConfirmed ? ('completed' as const) : ('estimated' as const),
    },
    {
      step: '03. IPO Opening Date (Day 1)',
      date: ipo.datesConfirmed
        ? formatDateDdMmYyyy(ipo.openDate)
        : `TBA (${formatDateDdMmYyyy(ipo.openDate)} Est.)`,
      subtext: ipo.datesConfirmed
        ? 'Bidding Opens 10:00 AM IST'
        : formatDateDdMmYyyy(ipo.expectedOpenWindow),
      status: ipo.datesConfirmed ? ('confirmed' as const) : ('estimated' as const),
    },
    {
      step: '04. IPO Closing Date (Day 3)',
      date: ipo.datesConfirmed
        ? formatDateDdMmYyyy(ipo.closeDate)
        : `TBA (${formatDateDdMmYyyy(ipo.closeDate)} Est.)`,
      subtext: 'Bid Cutoff 4:50 PM · UPI 5:00 PM',
      status: ipo.datesConfirmed ? ('confirmed' as const) : ('estimated' as const),
    },
    {
      step: '05. Basis of Allotment (T+1)',
      date: ipo.datesConfirmed
        ? formatDateDdMmYyyy(ipo.allotmentDate)
        : `Est. ${formatDateDdMmYyyy(ipo.allotmentDate)}`,
      subtext: `Registrar: ${ipo.registrar}`,
      status: ipo.datesConfirmed ? ('confirmed' as const) : ('estimated' as const),
    },
    {
      step: '06. Fund Release / Bank Debit',
      date: ipo.datesConfirmed
        ? formatDateDdMmYyyy(ipo.fundReleaseDebitDate)
        : `Est. ${formatDateDdMmYyyy(ipo.fundReleaseDebitDate)}`,
      subtext: `ASBA Unblock / Debit · Demat: ${formatDateDdMmYyyy(ipo.dematCreditDate)}`,
      status: ipo.datesConfirmed ? ('confirmed' as const) : ('estimated' as const),
    },
    {
      step: '07. Exchange Listing (T+3)',
      date: ipo.datesConfirmed
        ? formatDateDdMmYyyy(ipo.listingDate)
        : `TBA (${formatDateDdMmYyyy(ipo.listingDate)} Est.)`,
      subtext: `${ipo.exchange} · 9:00 AM Pre-Open`,
      status: ipo.datesConfirmed ? ('confirmed' as const) : ('estimated' as const),
    },
  ];

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 text-emerald-400 shrink-0" />
          <div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-400">
                SEBI T+3 PRIMARY MARKET SCHEDULE & ASBA CASH-FLOW TIMELINE (DD-MM-YYYY)
              </span>
              <span className="text-slate-600">·</span>
              {ipo.datesConfirmed ? (
                <span className="flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> OFFICIAL RHP DATES CONFIRMED
                </span>
              ) : (
                <span className="flex items-center gap-1 font-semibold text-amber-400">
                  <AlertCircle className="h-3.5 w-3.5" /> RHP DATES TBA · SHOWING EXPECTED WINDOW
                </span>
              )}
            </div>
            <h3 className="mt-1 text-base font-semibold text-white">
              {ipo.companyName} ({ipo.symbol}) — Full Lifecycle & Fund Unblock/Debit Schedule
            </h3>
          </div>
        </div>

        <div className="text-right font-mono text-xs">
          <p className="text-slate-400">SEBI / SEDI DRHP Registered Date</p>
          <p className="mt-0.5 font-semibold text-white tabular-nums">
            {formatDateDdMmYyyy(ipo.sebiRegisteredDate)} · {formatDateDdMmYyyy(ipo.sebiApprovalDate)}
          </p>
        </div>
      </div>

      {/* Expected Open Window Banner when Official Dates are Not Yet Announced */}
      {!ipo.datesConfirmed && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/40 bg-amber-950/20 p-3.5 text-xs">
          <div className="flex items-center gap-2.5 text-amber-300">
            <Clock className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Official Open/Close Dates Not Yet Released in RHP:</strong> Based on SEBI/SEDI
              Registration Date (
              <span className="font-mono">{formatDateDdMmYyyy(ipo.sebiRegisteredDate)}</span>) and
              current stage (<span className="font-mono">{ipo.stage}</span>), the IPO Opening Date is{' '}
              <strong className="text-white underline decoration-amber-400 underline-offset-4">
                {formatDateDdMmYyyy(ipo.expectedOpenWindow)}
              </strong>
              .
            </span>
          </div>
          <span className="font-mono text-slate-300 tabular-nums">
            Projected T+3 Listing: {formatDateDdMmYyyy(ipo.listingDate)}
          </span>
        </div>
      )}

      {/* 7-Step Lifecycle & Cash-Flow Grid */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {milestones.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-md border p-3 flex flex-col justify-between ${
              m.status === 'estimated'
                ? 'border-amber-500/30 bg-amber-950/10'
                : 'border-slate-800 bg-slate-950/70'
            }`}
          >
            <div>
              <p className="text-[11px] font-medium text-slate-400">{m.step}</p>
              <p
                className={`mt-1.5 font-mono text-xs font-bold tabular-nums ${
                  m.status === 'estimated' ? 'text-amber-300' : 'text-white'
                }`}
              >
                {m.date}
              </p>
            </div>
            <p className="mt-2 text-[11px] text-slate-400 leading-snug">{m.subtext}</p>
          </div>
        ))}
      </div>

      {/* Explicit Fund Release / ASBA Debit, Demat Credit & Listing Day Capital-Protection Strategy */}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3 text-xs">
        <div className="flex items-start gap-2.5 rounded-md border border-slate-800 bg-slate-950/60 p-3">
          <CreditCard className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-200">
              Fund Debit & Demat Share Credit (If Allotted on {formatDateDdMmYyyy(ipo.allotmentDate)}):
            </p>
            <p className="mt-0.5 text-slate-400">
              Blocked UPI/ASBA funds are permanently debited on{' '}
              <span className="font-mono text-white">
                {formatDateDdMmYyyy(ipo.fundReleaseDebitDate)}
              </span>{' '}
              and allotted equity shares are credited to your NSDL/CDSL Demat account on{' '}
              <span className="font-mono text-emerald-400">
                {formatDateDdMmYyyy(ipo.dematCreditDate)}
              </span>{' '}
              ahead of Listing Day (
              <span className="font-mono text-white">{formatDateDdMmYyyy(ipo.listingDate)}</span>).
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-md border border-slate-800 bg-slate-950/60 p-3">
          <Landmark className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-200">
              Fund Release / UPI Mandate Revocation (If Not Allotted):
            </p>
            <p className="mt-0.5 text-slate-400">
              Sponsor bank & Registrar ({ipo.registrar}) initiate automatic ASBA/UPI lien release on{' '}
              <span className="font-mono text-sky-300 font-semibold">
                {formatDateDdMmYyyy(ipo.fundReleaseDebitDate)}
              </span>
              , restoring full deployable bank balance for upcoming primary market issues.
            </p>
          </div>
        </div>

        <div
          className={`flex items-start gap-2.5 rounded-md border p-3 ${
            listingExit.tone === 'profit'
              ? 'border-emerald-500/40 bg-emerald-950/20'
              : listingExit.tone === 'caution'
              ? 'border-amber-500/40 bg-amber-950/20'
              : 'border-rose-500/40 bg-rose-950/20'
          }`}
        >
          <ShieldCheck
            className={`h-4 w-4 shrink-0 mt-0.5 ${
              listingExit.tone === 'profit'
                ? 'text-emerald-400'
                : listingExit.tone === 'caution'
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          />
          <div>
            <p className="font-semibold text-white">
              Selling on Listing Day Strategy ({formatDateDdMmYyyy(ipo.listingDate)}):
            </p>
            <p
              className={`mt-0.5 font-mono font-bold tabular-nums ${
                listingExit.expectedProfitLossPerLotInr >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {listingExit.verdictBadge} · Expected{' '}
              {listingExit.expectedProfitLossPerLotInr >= 0 ? 'Profit' : 'Loss'}:{' '}
              {listingExit.expectedProfitLossPerLotInr >= 0 ? '+' : '-'}₹
              {Math.abs(listingExit.expectedProfitLossPerLotInr).toLocaleString('en-IN')} / lot (
              {listingExit.expectedReturnPct >= 0 ? '+' : ''}
              {listingExit.expectedReturnPct}%)
            </p>
            <p className="mt-0.5 text-slate-300 leading-snug">{listingExit.rationale}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
