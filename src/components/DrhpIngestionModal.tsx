import React, { useState } from 'react';
import { FileText, Upload, Sparkles, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { IpoRecord } from '../lib/indianMarketMath.ts';

interface DrhpIngestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExtracted: (newIpo: IpoRecord) => void;
}

const SAMPLE_DRHP_PRESETS = [
  {
    label: 'Ather Energy Ltd (Mainboard DRHP — Hero MotoCorp Parent)',
    text: `ISSUER: Ather Energy Limited (Symbol: ATHER) | Segment: Mainboard | Exchange: NSE & BSE | Stage: Upcoming
ISSUE STRUCTURE: Total Issue ₹3,100.00 Cr — Fresh Issue 85% (₹2,635 Cr) + OFS 15% (₹465 Cr).
PRICE BAND: ₹304 to ₹320 per share | Lot Size: 46 shares (Min Investment ₹14,720).
SEBI / SEDI REGISTRATION & TIMELINE: SEBI Registered Date: 2026-08-09 | SEBI Observation Approved: 2026-10-29 | Dates Confirmed: false | Expected Open Window: Expected: Nov 18 – Nov 24, 2026 (Post-RHP Roadshow)
DATES: RHP Filing Date: 2026-11-11 | Open Date: 2026-11-18 | Close Date: 2026-11-20 | Allotment: 2026-11-23 | Fund Release / Debit Date: 2026-11-24 | Demat Credit: 2026-11-24 | Listing: 2026-11-25.
REGISTRAR: Link Intime.
LISTED PARENT / PROMOTER ENTITY: Hero MotoCorp Limited (Ticker: NSE: HEROMOTOCO · BSE: 500182, Current Price: ₹5,193) holds 37.2% stake. Shareholder Reservation Portion: 10% reserved for eligible Hero MotoCorp shareholders on RHP filing BENPOS cutoff.
OBJECTS OF THE ISSUE:
1. ₹927 Cr (35% of Fresh Issue) for establishment of Electric Two-Wheeler Factory Phase-III in Chhatrapati Sambhajinagar, Maharashtra.
2. ₹750 Cr (28% of Fresh Issue) for R&D in LFP battery pack thermal management and AtherStack OS software.
3. ₹300 Cr (11% of Fresh Issue) for repayment of working capital debt.
HISTORICAL FINANCIALS:
- FY24: Revenue ₹1,753.8 Cr, EBITDA -₹684.0 Cr (-39.0%), PAT -₹1,059.7 Cr, RoNW -64.2%, Debt/Equity 0.85x
- FY25: Revenue ₹2,380.4 Cr, EBITDA -₹210.5 Cr (-8.8%), PAT -₹390.2 Cr, RoNW -22.1%, Debt/Equity 0.54x
- FY26: Revenue ₹3,640.0 Cr, EBITDA ₹298.5 Cr (8.2%), PAT ₹142.0 Cr, RoNW 14.8%, Debt/Equity 0.31x
Post-Issue P/E: 68.4x vs Listed Peer Avg P/E: 82.0x (Peers: Ola Electric 112x, TVS Motor 58x, Bajaj Auto 34x).
LITIGATION & RISKS:
- High: PM E-DRIVE subsidy phasing and dependency on imported lithium-ion cells from China/Korea.
- Medium: Intense family-scooter pricing competition from TVS iQube and Bajaj Chetak.
GMP: ₹58 (Expanding).`,
  },
  {
    label: 'NSDL (National Securities Depository Ltd — RHP Approved)',
    text: `ISSUER: National Securities Depository Limited (Symbol: NSDL) | Segment: Mainboard | Exchange: NSE & BSE | Stage: Upcoming
ISSUE STRUCTURE: Total Issue ₹3,000.00 Cr — Fresh Issue 0% + OFS 100% (IDBI Bank, NSE, SBI offloading shares to comply with SEBI ownership norms).
PRICE BAND: ₹780 to ₹820 per share | Lot Size: 18 shares (Min Investment ₹14,760).
SEBI / SEDI REGISTRATION & TIMELINE: SEBI Registered Date: 2026-07-07 | SEBI Observation Approved: 2026-10-01 | Dates Confirmed: true | Expected Open Window: Confirmed RHP Schedule (Opens Nov 11, 2026)
DATES: RHP Filing Date: 2026-11-06 | Open Date: 2026-11-11 | Close Date: 2026-11-13 | Allotment: 2026-11-16 | Fund Release / Debit Date: 2026-11-17 | Demat Credit: 2026-11-17 | Listing: 2026-11-18.
REGISTRAR: Link Intime.
LISTED PARENT: None (Institutional shareholders IDBI Bank & SBI, no retail shareholder quota).
HISTORICAL FINANCIALS:
- FY24: Revenue ₹1,268.2 Cr, EBITDA ₹382.0 Cr (30.1%), PAT ₹275.4 Cr, RoNW 16.4%, Debt/Equity 0.0x
- FY25: Revenue ₹1,485.0 Cr, EBITDA ₹490.1 Cr (33.0%), PAT ₹352.8 Cr, RoNW 18.2%, Debt/Equity 0.0x
- FY26: Revenue ₹1,790.5 Cr, EBITDA ₹644.6 Cr (36.0%), PAT ₹468.0 Cr, RoNW 20.6%, Debt/Equity 0.0x
Post-Issue P/E: 34.8x vs Listed Peer CDSL (NSE: CDSL) P/E: 56.4x (CDSL RoNW 28.4%, EBITDA Margin 58.2%, Market Cap ₹36,800 Cr).
LITIGATION & RISKS:
- Low: 100% OFS structure is regulatory-mandated under SEBI Depository Regulations (15% cap on bank shareholding).
- Medium: Retail demat incremental market share trails CDSL, though NSDL dominates institutional/FPI custody value (86% share).
GMP: ₹210 (Expanding).`,
  },
];

export const DrhpIngestionModal: React.FC<DrhpIngestionModalProps> = ({
  isOpen,
  onClose,
  onExtracted,
}) => {
  const [rawText, setRawText] = useState(SAMPLE_DRHP_PRESETS[0].text);
  const [pdfBase64, setPdfBase64] = useState<string | undefined>(undefined);
  const [pdfFileName, setPdfFileName] = useState<string>('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stepLabel, setStepLabel] = useState<string>('');

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setPdfBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleRunExtraction = async () => {
    setIsExtracting(true);
    setErrorMsg(null);
    setStepLabel('Parsing DRHP/RHP sections, Capital Structure & 3Y Restated Financials via Gemini...');

    try {
      const response = await fetch('/api/drhp/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdfBase64,
          rawProspectusText: rawText,
          fileName: pdfFileName || 'DRHP_Prospectus.pdf',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to parse DRHP document');
      }
      onExtracted(data.ipo);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Extraction failed');
    } finally {
      setIsExtracting(false);
      setStepLabel('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl rounded-lg border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-mono text-emerald-400">
              AUTOMATED PROSPECTUS INGESTION PIPELINE
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-white">
              Parse 400+ Page SEBI DRHP / RHP PDF into Structured Intelligence
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Upload Native PDF */}
          <div className="rounded-md border border-dashed border-slate-700 bg-slate-950/60 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-200">
                    Upload SEBI DRHP / RHP PDF Document (Native Multimodal Parsing)
                  </p>
                  <p className="text-xs text-slate-400">
                    Extracts Capital Structure, Listed Parent BENPOS Quota, Objects of Issue, Litigation & 3Y Restated P&L
                  </p>
                </div>
              </div>
              <label className="cursor-pointer rounded-md border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2">
                <Upload className="h-3.5 w-3.5" />
                <span>{pdfFileName ? 'Replace PDF' : 'Choose PDF File'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
            {pdfFileName && (
              <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400 font-mono">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Attached PDF ready for ingestion: {pdfFileName}</span>
              </div>
            )}
          </div>

          {/* Preset selector */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="text-xs font-medium text-slate-300">
                Or Load Verified SEBI DRHP/RHP Prospectus Extract Preset:
              </label>
              <div className="flex items-center gap-2">
                {SAMPLE_DRHP_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRawText(preset.text)}
                    className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    Preset {idx + 1}: {preset.label.split(' (')[0]}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste DRHP summary, Capital Structure table, Objects of Issue, or Restated Financial numbers..."
              className="w-full rounded-md border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-emerald-500 focus:outline-hidden leading-relaxed"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isExtracting && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-950/20 p-3.5 text-xs text-emerald-300 font-mono">
              {stepLabel}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-800 pt-4">
            <p className="text-xs text-slate-400">
              Extracted JSON is automatically scored (0–100) and persisted to Cloud SQL PostgreSQL.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isExtracting}
                className="rounded-md border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunExtraction}
                disabled={isExtracting}
                className="flex items-center gap-2 rounded-md bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isExtracting ? 'Extracting & Scoring...' : 'Run Gemini DRHP Extraction'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
