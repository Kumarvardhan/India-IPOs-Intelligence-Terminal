import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  TrendingUp,
  Clock,
  Lock,
  AlertTriangle,
  Sliders,
} from 'lucide-react';
import {
  IpoRecord,
  formatDateDdMmYyyy,
  formatGmpInr,
  formatInrPrice,
} from '../lib/indianMarketMath.ts';

interface PostListingPlaybookProps {
  selectedIpo: IpoRecord;
  allIpos: IpoRecord[];
  referenceDateYmd: string;
  onOpenSmeShield: (ipo: IpoRecord) => void;
}

export const PostListingPlaybook: React.FC<PostListingPlaybookProps> = ({
  selectedIpo,
  allIpos,
  referenceDateYmd,
  onOpenSmeShield,
}) => {
  const defaultOpenPrice = Number((selectedIpo.priceBandHigh + selectedIpo.gmpInr).toFixed(2));
  const [equilibriumOpen, setEquilibriumOpen] = useState<number>(defaultOpenPrice);
  const [intradayPeak, setIntradayPeak] = useState<number>(
    Number((defaultOpenPrice * 1.08).toFixed(2))
  );
  const [trailingStopPct, setTrailingStopPct] = useState<number>(4.0);
  const [preOpenSellPct, setPreOpenSellPct] = useState<number>(50);

  useEffect(() => {
    const nextOpen = Number((selectedIpo.priceBandHigh + selectedIpo.gmpInr).toFixed(2));
    setEquilibriumOpen(nextOpen);
    setIntradayPeak(Number((nextOpen * 1.08).toFixed(2)));
  }, [selectedIpo]);

  const stopLossTriggerPrice = Number((intradayPeak * (1 - trailingStopPct / 100)).toFixed(2));
  const preOpenShares = Math.round((selectedIpo.lotSize * preOpenSellPct) / 100);
  const trailingShares = selectedIpo.lotSize - preOpenShares;

  const preOpenProfitInr = Math.round(
    preOpenShares * (equilibriumOpen - selectedIpo.priceBandHigh)
  );
  const trailingProfitInr = Math.round(
    trailingShares * (stopLossTriggerPrice - selectedIpo.priceBandHigh)
  );
  const totalProtectedGainInr = preOpenProfitInr + trailingProfitInr;
  const effectiveExitPrice = Number(
    (
      (preOpenShares * equilibriumOpen + trailingShares * stopLossTriggerPrice) /
      Math.max(1, selectedIpo.lotSize)
    ).toFixed(2)
  );
  const effectiveReturnPct = Number(
    (((effectiveExitPrice - selectedIpo.priceBandHigh) / selectedIpo.priceBandHigh) * 100).toFixed(1)
  );

  const calcDaysUntil = (targetYmd: string) => {
    const [ry, rm, rd] = referenceDateYmd.split('-').map(Number);
    const [ty, tm, td] = targetYmd.split('-').map(Number);
    const ref = new Date(ry, rm - 1, rd);
    const tgt = new Date(ty, tm - 1, td);
    return Math.round((tgt.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6">
      {/* 1. Listing Day 1 Playbook: 9:00 AM - 9:45 AM Call Auction + Trailing Stop-Loss Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 6 Cols: 9:00 AM - 10:00 AM Call Auction Chronological Walkthrough */}
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-400" />
              <div>
                <p className="text-xs text-slate-400">
                  NSE / BSE Special Pre-Open Session Protocol · {selectedIpo.symbol}
                </p>
                <h3 className="text-base font-semibold text-white">
                  Listing Day 1 Morning Execution Playbook (09:00 – 10:00 IST)
                </h3>
              </div>
            </div>
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              Listing: {formatDateDdMmYyyy(selectedIpo.listingDate)}
            </span>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            {[
              {
                window: '09:00 – 09:35 IST',
                phase: 'Phase 1: Initial Order Entry & Noise Filtering',
                action:
                  'Do NOT react to artificial early equilibrium ticks between 9:00–9:30 AM. Operators often place spoof limit orders that get cancelled before 9:44 AM.',
              },
              {
                window: '09:35 – 09:44 IST',
                phase: 'Phase 2: True Institutional Equilibrium Discovery Window',
                action: `Watch the Indicative Equilibrium Price (IEP) stabilize. For ${selectedIpo.symbol} (Issue ${formatInrPrice(selectedIpo.priceBandHigh)}, Verified GMP ${formatGmpInr(selectedIpo.gmpInr)}), if IEP ≥ ${formatInrPrice(equilibriumOpen)}, place a Limit Sell order slightly below IEP (e.g., ${formatInrPrice(Number((equilibriumOpen * 0.985).toFixed(2)))}) for ${preOpenSellPct}% of your lot to guarantee fill at the exact 9:45 AM matching price.`,
              },
              {
                window: '09:45 – 09:55 IST',
                phase: 'Phase 3: Call Auction Order Matching & Freeze',
                action:
                  'Order entry/modification locks at 09:45:00 IST sharp. Exchanges compute the single Equilibrium Open Price that maximizes matched share volume.',
              },
              {
                window: '10:00 IST Onwards',
                phase: 'Phase 4: Continuous Trading & Dynamic Trailing Stop-Loss',
                action: `Immediately attach a ${trailingStopPct}% Trailing Stop-Loss (SL-M / GTT) at ₹${stopLossTriggerPrice} on your remaining ${trailingShares} shares to capture institutional momentum without surrendering Day 1 listing gains.`,
              },
            ].map((step, idx) => (
              <div
                key={idx}
                className="rounded-md border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{step.phase}</span>
                  <span className="font-mono text-emerald-400 tabular-nums">{step.window}</span>
                </div>
                <p className="mt-1.5 text-slate-300 leading-relaxed">{step.action}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right 6 Cols: Dynamic Trailing Stop-Loss & Pre-Open Exit Calculator */}
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald-400" />
                <div>
                  <p className="text-xs text-slate-400">
                    Position Sizing & Gain Protection Engine · {selectedIpo.symbol}
                  </p>
                  <h3 className="text-base font-semibold text-white">
                    Dynamic Trailing Stop-Loss & Pre-Open Split Calculator
                  </h3>
                </div>
              </div>
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                1 Lot = {selectedIpo.lotSize} Shares
              </span>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">9:45 AM Equilibrium Open (₹)</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      ₹{equilibriumOpen}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.round(selectedIpo.priceBandHigh * 0.8)}
                    max={Math.round(selectedIpo.priceBandHigh * 2.2)}
                    value={equilibriumOpen}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setEquilibriumOpen(val);
                      if (intradayPeak < val) setIntradayPeak(val);
                    }}
                    className="mt-2 w-full accent-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Post-10 AM Intraday High (₹)</span>
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">
                      ₹{intradayPeak}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={equilibriumOpen}
                    max={Math.round(selectedIpo.priceBandHigh * 2.5)}
                    value={intradayPeak}
                    onChange={(e) => setIntradayPeak(Number(e.target.value))}
                    className="mt-2 w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Pre-Open Call Auction Exit %</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {preOpenSellPct}% ({preOpenShares} sh)
                    </span>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {[0, 25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setPreOpenSellPct(pct)}
                        className={`flex-1 rounded-xs py-1 font-mono text-xs transition-colors ${
                          preOpenSellPct === pct
                            ? 'bg-emerald-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Trailing Stop-Loss Buffer %</span>
                    <span className="font-mono font-semibold text-amber-300 tabular-nums">
                      -{trailingStopPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {[2.5, 4.0, 5.0, 7.5, 10.0].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setTrailingStopPct(pct)}
                        className={`flex-1 rounded-xs py-1 font-mono text-xs transition-colors ${
                          trailingStopPct === pct
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Output Summary */}
              <div className="grid grid-cols-3 gap-3 rounded-md border border-slate-800 bg-slate-950/90 p-4 font-mono tabular-nums">
                <div>
                  <p className="font-sans text-xs text-slate-400">Trailing SL Trigger</p>
                  <p className="mt-1 text-lg font-bold text-amber-400">
                    ₹{stopLossTriggerPrice}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    For {trailingShares} remaining sh
                  </p>
                </div>
                <div>
                  <p className="font-sans text-xs text-slate-400">Blended Exit Price</p>
                  <p className="mt-1 text-lg font-bold text-white">₹{effectiveExitPrice}</p>
                  <p className="text-[11px] text-emerald-400">+{effectiveReturnPct}% vs Issue</p>
                </div>
                <div>
                  <p className="font-sans text-xs text-slate-400">Locked Profit / Lot</p>
                  <p
                    className={`mt-1 text-lg font-bold ${
                      totalProtectedGainInr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {totalProtectedGainInr >= 0 ? '+' : ''}₹
                    {totalProtectedGainInr.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Cost: ₹{selectedIpo.minInvestmentInr.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
            <span>Issue Price: ₹{selectedIpo.priceBandHigh}</span>
            <button
              type="button"
              onClick={() => {
                const smeIpo = allIpos.find((i) => i.segment === 'SME') || selectedIpo;
                onOpenSmeShield(smeIpo);
              }}
              className="flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-medium"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Inspect BSE SME / NSE Emerge Risk Shield</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Anchor Investor 30-Day (50%) & 90-Day (50%) Lock-In Expiry Radar */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-amber-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-400">
                SEBI ICDR Anchor Lock-In Surveillance · Institutional Supply Overhang Radar
              </p>
              <h3 className="text-base font-semibold text-white">
                30-Day (50% Unlock) & 90-Day (Remaining 50% Unlock) Anchor Expiry Schedule
              </h3>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            Reference Date: {formatDateDdMmYyyy(referenceDateYmd)}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 font-medium">Issuer / Stage</th>
                <th className="py-2.5 font-medium">Total Anchor Book</th>
                <th className="py-2.5 font-medium">Marquee Anchor Institutions</th>
                <th className="py-2.5 font-medium">30-Day Lock-In Expiry (50% Shares)</th>
                <th className="py-2.5 font-medium">90-Day Lock-In Expiry (50% Shares)</th>
                <th className="py-2.5 text-right font-medium">Supply Overhang Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {allIpos.map((item) => {
                const days30 = calcDaysUntil(item.extraction.anchorBook.lockIn50Pct30DayDate);
                const days90 = calcDaysUntil(item.extraction.anchorBook.lockIn50Pct90DayDate);
                const halfSharesCr = (item.extraction.anchorBook.sharesLockedCr / 2).toFixed(2);
                const isImminent30 = days30 >= 0 && days30 <= 10;

                return (
                  <tr key={item.id} className="hover:bg-slate-800/40">
                    <td className="py-3">
                      <p className="font-semibold text-white">{item.companyName}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {item.symbol} · {item.stage}
                      </p>
                    </td>
                    <td className="py-3 font-mono tabular-nums">
                      <p className="font-semibold text-slate-200">
                        ₹{item.extraction.anchorBook.totalAnchorCr} Cr
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.extraction.anchorBook.sharesLockedCr} Cr Shares Total
                      </p>
                    </td>
                    <td className="py-3 text-slate-300 max-w-xs">
                      {item.extraction.anchorBook.marqueeInvestors.slice(0, 3).join(' · ')}
                    </td>
                    <td className="py-3 font-mono tabular-nums">
                      <p
                        className={`font-semibold ${
                          isImminent30 ? 'text-rose-400' : 'text-slate-200'
                        }`}
                      >
                        {formatDateDdMmYyyy(item.extraction.anchorBook.lockIn50Pct30DayDate)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {days30 >= 0 ? `In ${days30}d` : `Unlocked ${Math.abs(days30)}d ago`} ·{' '}
                        {halfSharesCr} Cr sh
                      </p>
                    </td>
                    <td className="py-3 font-mono tabular-nums">
                      <p className="text-slate-200">
                        {formatDateDdMmYyyy(item.extraction.anchorBook.lockIn50Pct90DayDate)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        In {days90}d · {halfSharesCr} Cr sh
                      </p>
                    </td>
                    <td className="py-3 text-right font-mono">
                      {isImminent30 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          HIGH OVERHANG ({days30}d)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <TrendingUp className="h-3.5 w-3.5" />
                          Locked ({days30}d)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
