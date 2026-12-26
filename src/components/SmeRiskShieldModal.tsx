import React from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { IpoRecord } from '../lib/indianMarketMath.ts';

interface SmeRiskShieldModalProps {
  ipo: IpoRecord | null;
  onAcknowledge: () => void;
  onCancel: () => void;
}

export const SmeRiskShieldModal: React.FC<SmeRiskShieldModalProps> = ({
  ipo,
  onAcknowledge,
  onCancel,
}) => {
  if (!ipo) return null;

  const twoLotRetailInr = ipo.minInvestmentInr * 2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-lg border border-amber-500/40 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-mono text-amber-400">
                SEBI SEGMENT RISK SHIELD · {ipo.exchange}
              </p>
              <h3 className="text-lg font-semibold text-white">
                SME Primary Market Risk Disclosure: {ipo.companyName}
              </h3>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
            aria-label="Close SME risk warning"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-300">
          <p className="leading-relaxed">
            You are inspecting <strong className="text-white">{ipo.symbol}</strong> listed on the{' '}
            <strong className="text-amber-300">{ipo.exchange}</strong> SME platform. Unlike Mainboard
            IPOs, SME issuances carry structural liquidity and microstructure risks that require
            explicit acknowledgment:
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs text-slate-400">Min Lot Commitment</p>
              <p className="mt-1 font-mono text-base font-semibold text-amber-300 tabular-nums">
                ₹{ipo.minInvestmentInr.toLocaleString('en-IN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                2-Lot Norm: ₹{twoLotRetailInr.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs text-slate-400">Secondary Trading Lot</p>
              <p className="mt-1 font-mono text-base font-semibold text-white tabular-nums">
                {ipo.lotSize} Shares Mandatory
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Cannot sell single shares</p>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs text-slate-400">Price Discovery Cap</p>
              <p className="mt-1 font-mono text-base font-semibold text-rose-400 tabular-nums">
                90% Pre-Open Cap
              </p>
              <p className="mt-0.5 text-xs text-slate-500">NSE SME control cap</p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-md border border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">Mandatory High Ticket Size & Lot-Only Exit:</strong>{' '}
                Even after listing, you can only buy or sell in exact multiples of{' '}
                <span className="font-mono">{ipo.lotSize}</span> shares. During 5% lower-circuit
                streaks, bid depth often vanishes completely.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">Grey Market Premium (GMP) Manipulation Risk:</strong>{' '}
                Because SME floats are small (₹{ipo.issueSizeCr} Cr), unorganized Kostak/Subject-to-Sauda
                grey market quotes (currently ₹{ipo.gmpInr}) can be artificially inflated by syndicates
                to lure retail oversubscription.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">DRHP Due Diligence:</strong> SME DRHPs are vetted by
                the exchange ({ipo.exchange}) rather than undergoing full SEBI Mainboard observation.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <button
            onClick={onCancel}
            className="rounded-md border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            Return to Mainboard Only
          </button>
          <button
            onClick={onAcknowledge}
            className="rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            Acknowledge SME Risks & Inspect {ipo.symbol}
          </button>
        </div>
      </div>
    </div>
  );
};
