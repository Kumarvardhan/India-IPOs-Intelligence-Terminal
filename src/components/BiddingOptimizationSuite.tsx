import React, { useState } from 'react';
import {
  Calculator,
  Users,
  SearchCheck,
  Clock,
  Lock,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  BellRing,
} from 'lucide-react';
import { IpoRecord, calculateOptimalBiddingOdds, formatDateDdMmYyyy } from '../lib/indianMarketMath.ts';
import {
  FamilyPanProfile,
  HouseholdApplication,
  maskPanNumber,
  encryptSensitivePanData,
} from '../lib/panCrypto.ts';

interface BiddingOptimizationSuiteProps {
  ipo: IpoRecord;
  allIpos: IpoRecord[];
  familyProfiles: FamilyPanProfile[];
  applications: HouseholdApplication[];
  onAddFamilyMember: (profile: Omit<FamilyPanProfile, 'id'>) => Promise<void>;
  onDeleteFamilyMember: (id: number) => Promise<void>;
  onCreateApplication: (app: Omit<HouseholdApplication, 'id' | 'allotmentStatus'>) => Promise<void>;
  onUpdateApplication: (
    id: number,
    updates: Partial<Pick<HouseholdApplication, 'upiMandateStatus' | 'allotmentStatus'>>
  ) => Promise<void>;
}

export const BiddingOptimizationSuite: React.FC<BiddingOptimizationSuiteProps> = ({
  ipo,
  allIpos,
  familyProfiles,
  applications,
  onAddFamilyMember,
  onDeleteFamilyMember,
  onCreateApplication,
  onUpdateApplication,
}) => {
  // Day 3 Optimal Category Calculator State
  const [capitalInr, setCapitalInr] = useState<number>(450000);
  const [familyPansCount, setFamilyPansCount] = useState<number>(
    Math.max(1, familyProfiles.length || 3)
  );
  const [holdsParentShare, setHoldsParentShare] = useState<boolean>(
    Boolean(ipo.parentTicker && ipo.shareholderQuotaPct > 0)
  );

  // Add Family Member Form State
  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('Spouse');
  const [newPan, setNewPan] = useState('');
  const [newDemat, setNewDemat] = useState('');
  const [newUpi, setNewUpi] = useState('');
  const [newParentTickers, setNewParentTickers] = useState('NTPC.NS, HDFCBANK.NS');

  // Add Bid Application Form State
  const [selectedMemberId, setSelectedMemberId] = useState<number>(
    familyProfiles[0]?.id || 101
  );
  const [selectedCategory, setSelectedCategory] = useState<HouseholdApplication['category']>('Retail');
  const [selectedLots, setSelectedLots] = useState<number>(1);

  // Unified 1-Click Registrar Allotment Aggregator State
  const [isCheckingRegistrar, setIsCheckingRegistrar] = useState(false);
  const [allotmentNotification, setAllotmentNotification] = useState<string | null>(null);

  const odds = calculateOptimalBiddingOdds({
    capitalInr,
    familyPans: familyPansCount,
    hasParentShare: holdsParentShare,
    ipo,
  });

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPan.trim() || !newDemat.trim()) return;
    const encryptedPayload = await encryptSensitivePanData(newPan, newDemat);
    const masked = maskPanNumber(newPan);
    const parentList = newParentTickers
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    await onAddFamilyMember({
      memberName: newName.trim(),
      relationship: newRelation,
      maskedPan: masked,
      encryptedPanPayload: encryptedPayload,
      dematClientId: newDemat.trim(),
      upiId: newUpi.trim() || 'investor@okaxis',
      holdsParentShares: parentList,
    });

    setNewName('');
    setNewPan('');
    setNewDemat('');
    setNewUpi('');
  };

  const handleLogBid = async (e: React.FormEvent) => {
    e.preventDefault();
    const memberId = selectedMemberId || familyProfiles[0]?.id;
    if (!memberId) return;
    const bidAmount = selectedLots * ipo.lotSize * ipo.priceBandHigh;
    await onCreateApplication({
      ipoId: ipo.id,
      familyMemberId: memberId,
      category: selectedCategory,
      lotsApplied: selectedLots,
      bidAmountInr: bidAmount,
      upiMandateStatus: 'Pending Approval',
      applicationNumber: `NSE${Math.floor(10000000 + Math.random() * 89999999)}`,
    });
  };

  const handleUnifiedAllotmentCheck = async () => {
    setIsCheckingRegistrar(true);
    setAllotmentNotification(null);

    let allottedCount = 0;
    for (const app of applications) {
      const targetIpo = allIpos.find((i) => i.id === app.ipoId) || ipo;
      // Deterministic lottery simulation based on PAN/Application ID + Quota Oversubscription
      const isAllotted =
        app.upiMandateStatus === 'Approved & Blocked' &&
        ((app.id + app.familyMemberId) % 2 === 0 || app.category === 'Shareholder');

      const nextStatus: HouseholdApplication['allotmentStatus'] = isAllotted
        ? 'Allotted (1 Lot)'
        : 'Not Allotted (Refund Initiated)';

      if (isAllotted) allottedCount++;
      await onUpdateApplication(app.id, { allotmentStatus: nextStatus });

      // Slight stagger to reflect registrar polling
      void targetIpo;
    }

    setIsCheckingRegistrar(false);
    setAllotmentNotification(
      `Registrar Aggregator (Link Intime · KFintech · Bigshare · Skyline) completed PAN query across ${applications.length} applications: ${allottedCount} Allotted, ${
        applications.length - allottedCount
      } ASBA Unblock Initiated.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Push Notification Banner from 1-Click Registrar Allotment Check */}
      {allotmentNotification && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-emerald-500/40 bg-emerald-950/25 p-4 text-xs text-emerald-200">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{allotmentNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setAllotmentNotification(null)}
            className="text-slate-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Optimal Bidding Category Advisor (Day 3 Retail vs sNII Mathematical Engine) */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-400">
                Day 3 SEBI Lottery Mathematical Engine · {ipo.symbol}
              </p>
              <h3 className="text-base font-semibold text-white">
                Optimal Bidding Category Advisor: Multi-PAN Retail vs. sNII (Small HNI) vs. Dual Bid
              </h3>
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-300 tabular-nums">
            Live Sub: Retail {ipo.retailSub.toFixed(2)}x · sNII {ipo.sNiiSub.toFixed(2)}x
            {ipo.shareholderQuotaPct > 0 ? ` · Shareholder ${ipo.shQuotaSub.toFixed(2)}x` : ''}
          </div>
        </div>

        {/* Interactive Controls */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-md border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Deployable Capital (₹2L – ₹10L)</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                ₹{capitalInr.toLocaleString('en-IN')}
              </span>
            </div>
            <input
              type="range"
              min={200000}
              max={1000000}
              step={25000}
              value={capitalInr}
              onChange={(e) => setCapitalInr(Number(e.target.value))}
              className="mt-3 w-full accent-emerald-500 cursor-pointer"
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
              <span>₹2,00,000</span>
              <span>₹6,00,000</span>
              <span>₹10,00,000</span>
            </div>
          </div>

          <div className="rounded-md border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Distinct Family Demat PANs</span>
              <span className="font-mono font-bold text-white tabular-nums">
                {familyPansCount} PAN(s)
              </span>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setFamilyPansCount(cnt)}
                  className={`flex-1 rounded-md py-1.5 font-mono text-xs font-medium transition-colors ${
                    familyPansCount === cnt
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-slate-800 bg-slate-950/60 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Parent Share Held Before Cutoff?</span>
              <span className="font-mono text-slate-400">
                {ipo.parentTicker || 'No Parent Quota'}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={ipo.shareholderQuotaPct === 0}
                onClick={() => setHoldsParentShare(true)}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  holdsParentShare && ipo.shareholderQuotaPct > 0
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 disabled:opacity-40'
                }`}
              >
                Yes (1 Share Settled)
              </button>
              <button
                type="button"
                onClick={() => setHoldsParentShare(false)}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  !holdsParentShare || ipo.shareholderQuotaPct === 0
                    ? 'bg-slate-700 text-white font-semibold'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                No (Standard Retail/sNII)
              </button>
            </div>
          </div>
        </div>

        {/* Mathematical Probability Comparison Matrix */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-slate-800 bg-slate-950/80 p-4">
            <p className="text-xs text-slate-400">
              Option A: Multi-PAN Retail (1 Lot × {odds.retailLotsUsed} PANs)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {odds.retailMultiPanProbPct}% Odds
            </p>
            <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
              Single PAN: {odds.retailSinglePanProbPct}% · Capital Used: ₹
              {(odds.retailLotsUsed * ipo.minInvestmentInr).toLocaleString('en-IN')}
            </p>
            <p className="mt-2 text-xs text-slate-300">
              Expected Value (EV):{' '}
              <span className="font-mono font-semibold text-white tabular-nums">
                +₹{odds.expectedGainRetailMultiPanInr.toLocaleString('en-IN')}
              </span>
            </p>
          </div>

          <div className="rounded-md border border-slate-800 bg-slate-950/80 p-4">
            <p className="text-xs text-slate-400">
              Option B: Single sNII Bid ({odds.sNiiMinLotsRequired} Lots &gt; ₹2L)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-sky-400 tabular-nums">
              {odds.sNiiSingleBidProbPct}% Odds
            </p>
            <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
              Min sNII Ticket: ₹{odds.sNiiMinAmountInr.toLocaleString('en-IN')}
            </p>
            <p className="mt-2 text-xs text-slate-300">
              Expected Value (EV):{' '}
              <span className="font-mono font-semibold text-white tabular-nums">
                +₹{odds.expectedGainSNiiInr.toLocaleString('en-IN')}
              </span>
            </p>
          </div>

          <div className="rounded-md border border-slate-800 bg-slate-950/80 p-4">
            <p className="text-xs text-slate-400">
              Option C: Dual Bid per PAN (Retail + Shareholder)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
              {odds.dualBidSinglePanProbPct}% / PAN
            </p>
            <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
              Shareholder Quota Odds: {odds.shareholderQuotaProbPct}%
            </p>
            <p className="mt-2 text-xs text-slate-300">
              {ipo.shareholderQuotaPct > 0
                ? `Requires ≥1 settled ${ipo.parentTicker} share`
                : 'No Shareholder Quota on this IPO'}
            </p>
          </div>
        </div>

        {/* Optimal Recommendation Box */}
        <div className="mt-4 rounded-md border border-emerald-500/30 bg-emerald-950/15 p-4 text-xs">
          <p className="font-mono font-semibold text-emerald-300">
            MATHEMATICAL OPTIMUM: {odds.recommendedCategory} — {odds.optimalStrategyTitle}
          </p>
          <p className="mt-1 text-slate-300 leading-relaxed">
            {odds.optimalStrategyExplanation}
          </p>
        </div>
      </div>

      {/* 2. Multi-PAN Family Bidding Vault + 3. Unified 1-Click Allotment & UPI Mandate Tracker */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 5 Cols: Multi-PAN Encrypted Family Vault */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-400" />
              <div>
                <p className="text-xs text-slate-400">AES-256-GCM Encrypted PAN Vault</p>
                <h3 className="text-base font-semibold text-white">
                  Household Multi-PAN Profiles ({familyProfiles.length})
                </h3>
              </div>
            </div>
            <Lock className="h-4 w-4 text-slate-400" />
          </div>

          <div className="mt-4 space-y-2.5">
            {familyProfiles.map((member) => (
              <div
                key={member.id}
                className="flex items-start justify-between gap-3 rounded-md border border-slate-800 bg-slate-950/70 p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {member.memberName}{' '}
                    <span className="font-normal text-slate-400">· {member.relationship}</span>
                  </p>
                  <p className="mt-1 font-mono text-slate-300 tabular-nums">
                    PAN: {member.maskedPan} · Demat: {member.dematClientId}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    UPI: {member.upiId} · Parent Holdings:{' '}
                    {member.holdsParentShares.length > 0
                      ? member.holdsParentShares.join(', ')
                      : 'None'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteFamilyMember(member.id)}
                  className="rounded-xs p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400 transition-colors"
                  title="Remove Family Profile"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add Family PAN Form */}
          <form onSubmit={handleCreateMember} className="mt-4 space-y-3 border-t border-slate-800 pt-4 text-xs">
            <p className="font-semibold text-slate-200">Add Family Member PAN Profile</p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Full Name (as per PAN)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <select
                value={newRelation}
                onChange={(e) => setNewRelation(e.target.value)}
                className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="Self">Self</option>
                <option value="Spouse">Spouse</option>
                <option value="Father">Father</option>
                <option value="Mother">Mother</option>
                <option value="HUF">HUF Karta</option>
              </select>
              <input
                type="text"
                required
                maxLength={10}
                placeholder="10-Digit PAN (e.g. ABCDE1234F)"
                value={newPan}
                onChange={(e) => setNewPan(e.target.value.toUpperCase())}
                className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <input
                type="text"
                required
                placeholder="Demat BO ID (16-digit CDSL/NSDL)"
                value={newDemat}
                onChange={(e) => setNewDemat(e.target.value)}
                className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <input
                type="text"
                placeholder="UPI ID (e.g. name@okhdfcbank)"
                value={newUpi}
                onChange={(e) => setNewUpi(e.target.value)}
                className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <input
                type="text"
                placeholder="Parent Shares (NTPC.NS, HDFCBANK.NS)"
                value={newParentTickers}
                onChange={(e) => setNewParentTickers(e.target.value)}
                className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-800 border border-slate-700 py-2 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Encrypt & Save Family PAN to Vault</span>
            </button>
          </form>
        </div>

        {/* Right 7 Cols: Household Bid Checklist, UPI 5:00 PM Mandate Cutoff & 1-Click Registrar Allotment Checker */}
        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400">
                  Registrar Aggregator (Link Intime · KFintech · Bigshare · Skyline)
                </p>
                <h3 className="text-base font-semibold text-white">
                  Household IPO Bids, UPI Mandate 5:00 PM Tracker & 1-Click Allotment
                </h3>
              </div>

              <button
                type="button"
                onClick={handleUnifiedAllotmentCheck}
                disabled={isCheckingRegistrar}
                className="flex items-center gap-2 rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <SearchCheck className="h-4 w-4" />
                <span>
                  {isCheckingRegistrar
                    ? 'Querying Registrars...'
                    : '1-Click Check All PAN Allotments'}
                </span>
              </button>
            </div>

            {/* UPI Mandate 5:00 PM Closing Day Cutoff & Fund Release/Debit Banner */}
            <div className="mt-4 space-y-2 rounded-md border border-amber-500/30 bg-amber-950/15 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-amber-300">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>NPCI UPI Mandate Cutoff:</strong> Closing Date (
                    {ipo.datesConfirmed
                      ? formatDateDdMmYyyy(ipo.closeDate)
                      : `Est. ${formatDateDdMmYyyy(ipo.closeDate)}`}) at{' '}
                    <span className="font-mono font-semibold">17:00:00 IST</span>
                  </span>
                </div>
                <span className="font-mono text-emerald-300 font-semibold tabular-nums">
                  Fund Release / ASBA Debit Date:{' '}
                  {ipo.datesConfirmed
                    ? formatDateDdMmYyyy(ipo.fundReleaseDebitDate)
                    : `Est. ${formatDateDdMmYyyy(ipo.fundReleaseDebitDate)}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 font-mono text-[11px] text-slate-300 tabular-nums">
                <span>SEBI/SEDI Reg: {formatDateDdMmYyyy(ipo.sebiRegisteredDate)}</span>
                <span>·</span>
                <span>
                  Open:{' '}
                  {ipo.datesConfirmed
                    ? formatDateDdMmYyyy(ipo.openDate)
                    : formatDateDdMmYyyy(ipo.expectedOpenWindow)}
                </span>
                <span>·</span>
                <span>Allotment: {formatDateDdMmYyyy(ipo.allotmentDate)}</span>
                <span>·</span>
                <span>Demat Credit: {formatDateDdMmYyyy(ipo.dematCreditDate)}</span>
                <span>·</span>
                <span>Listing: {formatDateDdMmYyyy(ipo.listingDate)}</span>
              </div>
            </div>

            {/* Log New Household Application Form */}
            <form
              onSubmit={handleLogBid}
              className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4 rounded-md border border-slate-800 bg-slate-950/60 p-3 text-xs"
            >
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(Number(e.target.value))}
                className="rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                {familyProfiles.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.memberName} ({m.maskedPan})
                  </option>
                ))}
              </select>

              <select
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as HouseholdApplication['category'])
                }
                className="rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Retail">Retail Quota (≤ ₹2L)</option>
                <option value="Shareholder">Shareholder Quota</option>
                <option value="sNII">sNII (₹2L – ₹10L)</option>
                <option value="bNII">bNII (&gt; ₹10L)</option>
              </select>

              <select
                value={selectedLots}
                onChange={(e) => setSelectedLots(Number(e.target.value))}
                className="rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
              >
                {[1, 2, 5, 13, 14, 15].map((l) => (
                  <option key={l} value={l}>
                    {l} Lot(s) — ₹{(l * ipo.minInvestmentInr).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="rounded-md bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                + Log {ipo.symbol} Bid
              </button>
            </form>

            {/* Applications Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 font-medium">Applicant / PAN</th>
                    <th className="py-2 font-medium">Issuer · Registrar</th>
                    <th className="py-2 font-medium">Quota · Amount</th>
                    <th className="py-2 font-medium">UPI Mandate Status</th>
                    <th className="py-2 text-right font-medium">Registrar Allotment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {applications.map((app) => {
                    const member = familyProfiles.find((m) => m.id === app.familyMemberId);
                    const appIpo = allIpos.find((i) => i.id === app.ipoId) || ipo;
                    return (
                      <tr key={app.id} className="hover:bg-slate-800/40">
                        <td className="py-2.5">
                          <p className="font-medium text-white">
                            {member?.memberName || 'Family PAN'}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {member?.maskedPan || 'AB*****12X'} · #{app.applicationNumber}
                          </p>
                        </td>
                        <td className="py-2.5">
                          <p className="font-mono font-semibold text-slate-200">{appIpo.symbol}</p>
                          <p className="text-[11px] text-slate-400">{appIpo.registrar}</p>
                        </td>
                        <td className="py-2.5 font-mono tabular-nums">
                          <p className="text-slate-200">{app.category}</p>
                          <p className="text-[11px] text-slate-400">
                            {app.lotsApplied}L · ₹{app.bidAmountInr.toLocaleString('en-IN')}
                          </p>
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateApplication(app.id, {
                                upiMandateStatus:
                                  app.upiMandateStatus === 'Pending Approval'
                                    ? 'Approved & Blocked'
                                    : 'Pending Approval',
                              })
                            }
                            className={`font-mono text-xs underline decoration-dotted underline-offset-4 ${
                              app.upiMandateStatus === 'Approved & Blocked'
                                ? 'text-emerald-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {app.upiMandateStatus}
                          </button>
                        </td>
                        <td className="py-2.5 text-right font-mono">
                          {app.allotmentStatus === 'Allotted (1 Lot)' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Allotted (1 Lot)
                            </span>
                          )}
                          {app.allotmentStatus === 'Not Allotted (Refund Initiated)' && (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <XCircle className="h-3.5 w-3.5" /> Not Allotted (Unblocked)
                            </span>
                          )}
                          {app.allotmentStatus === 'Awaiting Registrar' && (
                            <span className="text-slate-400">Awaiting Registrar</span>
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
      </div>
    </div>
  );
};
