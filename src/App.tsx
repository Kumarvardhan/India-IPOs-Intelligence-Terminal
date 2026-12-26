import React, { useState, useEffect, useMemo } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Search,
  FilePlus2,
  ShieldAlert,
  Calendar,
  LogIn,
  LogOut,
  Scale,
  ArrowUpRight,
  ArrowLeft,
  ArrowUpDown,
  RefreshCw,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import {
  IpoRecord,
  IpoSortMode,
  calculateShareholderQuotaCutoff,
  formatDateDdMmYyyy,
  formatGmpInr,
  formatInrPrice,
  computeListingDayExitStrategy,
  computeHoldingPeriodRecommendation,
  sortIposByOpenCloseDate,
} from './lib/indianMarketMath.ts';
import { INITIAL_IPOS } from './db/seedData.ts';
import {
  FamilyPanProfile,
  HouseholdApplication,
  DEFAULT_LOCAL_FAMILY_PROFILES,
  DEFAULT_LOCAL_APPLICATIONS,
} from './lib/panCrypto.ts';
import { SmeRiskShieldModal } from './components/SmeRiskShieldModal.tsx';
import { DrhpIngestionModal } from './components/DrhpIngestionModal.tsx';
import {
  ShareholderArbitrageCard,
  ExchangeHolidayLegend,
} from './components/ShareholderArbitrageCard.tsx';
import { IpoTimelineScheduleCard } from './components/IpoTimelineScheduleCard.tsx';
import { QuantitativeAnalystPanel } from './components/QuantitativeAnalystPanel.tsx';
import { BiddingOptimizationSuite } from './components/BiddingOptimizationSuite.tsx';
import { PostListingPlaybook } from './components/PostListingPlaybook.tsx';
import { IpoStockChatAssistant } from './components/IpoStockChatAssistant.tsx';

type ActiveModuleTab =
  | 'radar'
  | 'arbitrage'
  | 'analyst'
  | 'bidding'
  | 'postlisting';

const LIFECYCLE_STAGES = [
  'All',
  'DRHP Filed',
  'SEBI Approved',
  'Upcoming',
  'Open',
  'Allotment',
  'Listed',
] as const;

export default function App() {
  const [ipos, setIpos] = useState<IpoRecord[]>(() =>
    sortIposByOpenCloseDate(
      INITIAL_IPOS.map((item, idx) => ({ ...item, id: idx + 1 })),
      'closing-first'
    )
  );
  const [selectedIpoId, setSelectedIpoId] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<ActiveModuleTab>('radar');

  // Filtering, Sorting & Search State
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [segmentFilter, setSegmentFilter] = useState<'All' | 'Mainboard' | 'SME'>('All');
  const [sortMode, setSortMode] = useState<IpoSortMode>('closing-first');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [referenceDateYmd, setReferenceDateYmd] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isSyncingNseDemat, setIsSyncingNseDemat] = useState<boolean>(false);
  const [nseDematSyncStatus, setNseDematSyncStatus] = useState<string>(
    'Synced with NSE Demat & Verified GMP Consensus (InvestorGain + IPOWatch)'
  );

  // Modals State
  const [isDrhpModalOpen, setIsDrhpModalOpen] = useState<boolean>(false);
  const [smeModalTarget, setSmeModalTarget] = useState<IpoRecord | null>(null);
  const [acknowledgedSmeSymbols, setAcknowledgedSmeSymbols] = useState<string[]>([
    'VRCL',
    'AJPACK',
    'SBTPL',
  ]);

  // Auth & Encrypted Multi-PAN Vault State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [familyProfiles, setFamilyProfiles] = useState<FamilyPanProfile[]>(() => {
    try {
      const saved = localStorage.getItem('bp_encrypted_family_pans_v1');
      return saved ? JSON.parse(saved) : DEFAULT_LOCAL_FAMILY_PROFILES;
    } catch {
      return DEFAULT_LOCAL_FAMILY_PROFILES;
    }
  });
  const [applications, setApplications] = useState<HouseholdApplication[]>(() => {
    try {
      const saved = localStorage.getItem('bp_household_applications_v1');
      return saved ? JSON.parse(saved) : DEFAULT_LOCAL_APPLICATIONS;
    } catch {
      return DEFAULT_LOCAL_APPLICATIONS;
    }
  });

  // Sync localStorage encrypted backup
  useEffect(() => {
    try {
      localStorage.setItem('bp_encrypted_family_pans_v1', JSON.stringify(familyProfiles));
    } catch {
      // Ignore quota errors
    }
  }, [familyProfiles]);

  useEffect(() => {
    try {
      localStorage.setItem('bp_household_applications_v1', JSON.stringify(applications));
    } catch {
      // Ignore quota errors
    }
  }, [applications]);

  const handleSyncNseDematFeed = async () => {
    setIsSyncingNseDemat(true);
    try {
      const res = await fetch('/api/ipos/sync-nse-demat', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.ipos) && data.ipos.length > 0) {
          const sorted = sortIposByOpenCloseDate<IpoRecord>(data.ipos, 'closing-first');
          setIpos(sorted);
          const openList = sorted.filter((i: IpoRecord) => i.stage === 'Open');
          setNseDematSyncStatus(
            `NSE Demat & Verified GMP Synced (${openList.length} Open IPOs: ${openList
              .map((i: IpoRecord) => i.symbol)
              .join(', ')})`
          );
        }
      }
    } catch {
      // Keep current state if offline
    } finally {
      setIsSyncingNseDemat(false);
    }
  };

  // Fetch IPOs from PostgreSQL on mount & auto-sync with live NSE Demat + Verified GMP feeds
  useEffect(() => {
    let active = true;
    fetch('/api/ipos')
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.ipos) && data.ipos.length > 0) {
          const sorted = sortIposByOpenCloseDate<IpoRecord>(data.ipos, 'closing-first');
          setIpos(sorted);
          const firstOpen = sorted.find((i: IpoRecord) => i.stage === 'Open') || sorted[0];
          setSelectedIpoId(firstOpen.id);
        }
        // Automatically sync live NSE Demat + verified GMP consensus in background
        fetch('/api/ipos/sync-nse-demat', { method: 'POST' })
          .then((r) => (r.ok ? r.json() : null))
          .then((syncData) => {
            if (active && syncData && Array.isArray(syncData.ipos) && syncData.ipos.length > 0) {
              const sortedSync = sortIposByOpenCloseDate<IpoRecord>(
                syncData.ipos,
                'closing-first'
              );
              setIpos(sortedSync);
              const firstOpenSync =
                sortedSync.find((i: IpoRecord) => i.stage === 'Open') || sortedSync[0];
              setSelectedIpoId(firstOpenSync.id);
              const openList = sortedSync.filter((i: IpoRecord) => i.stage === 'Open');
              setNseDematSyncStatus(
                `NSE Demat & Verified GMP Synced (${openList.length} Open IPOs: ${openList
                  .map((i: IpoRecord) => i.symbol)
                  .join(', ')})`
              );
            }
          })
          .catch(() => {});
      })
      .catch(() => {
        // Fallback to seeded IPOs if offline
      });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener + PostgreSQL user sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          setIdToken(token);
          await fetch('/api/auth/sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          });

          const [famRes, appRes] = await Promise.all([
            fetch('/api/family-members', {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch('/api/applications', {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);

          if (famRes.ok) {
            const famData = await famRes.json();
            if (Array.isArray(famData.familyMembers) && famData.familyMembers.length > 0) {
              setFamilyProfiles(
                famData.familyMembers.map((row: any) => ({
                  id: row.id,
                  memberName: row.memberName,
                  relationship: row.relationship,
                  maskedPan: row.maskedPan,
                  encryptedPanPayload: row.encryptedPanPayload,
                  dematClientId: row.dematClientId,
                  upiId: row.upiId,
                  holdsParentShares: JSON.parse(row.holdsParentSharesJson || '[]'),
                }))
              );
            }
          }

          if (appRes.ok) {
            const appData = await appRes.json();
            if (Array.isArray(appData.applications) && appData.applications.length > 0) {
              setApplications(appData.applications);
            }
          }
        } catch (err) {
          console.error('Auth sync error:', err);
        }
      } else {
        setIdToken(null);
      }
    });
    return () => unsub();
  }, []);

  const sortedAllIpos = useMemo(
    () => sortIposByOpenCloseDate(ipos, sortMode),
    [ipos, sortMode]
  );

  const selectedIpo = useMemo(
    () => sortedAllIpos.find((i) => i.id === selectedIpoId) || sortedAllIpos[0] || ipos[0],
    [sortedAllIpos, ipos, selectedIpoId]
  );

  const filteredIpos = useMemo(() => {
    const matching = ipos.filter((item) => {
      if (stageFilter !== 'All' && item.stage !== stageFilter) return false;
      if (segmentFilter !== 'All' && item.segment !== segmentFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchSymbol = item.symbol.toLowerCase().includes(q);
        const matchName = item.companyName.toLowerCase().includes(q);
        const matchParent = item.parentCompanyName?.toLowerCase().includes(q);
        if (!matchSymbol && !matchName && !matchParent) return false;
      }
      return true;
    });
    return sortIposByOpenCloseDate(matching, sortMode);
  }, [ipos, stageFilter, segmentFilter, searchQuery, sortMode]);

  const todayIstYmd = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, []);

  const [navHistory, setNavHistory] = useState<
    Array<{
      tab: ActiveModuleTab;
      ipoId: number;
      stageFilter: string;
      segmentFilter: 'All' | 'Mainboard' | 'SME';
    }>
  >([]);

  const pushNavSnapshot = () => {
    setNavHistory((prev) => [
      ...prev.slice(-19),
      {
        tab: activeTab,
        ipoId: selectedIpoId,
        stageFilter,
        segmentFilter,
      },
    ]);
  };

  const navigateToTab = (nextTab: ActiveModuleTab) => {
    if (nextTab === activeTab) return;
    pushNavSnapshot();
    setActiveTab(nextTab);
  };

  const canGoBack =
    navHistory.length > 0 ||
    activeTab !== 'radar' ||
    stageFilter !== 'All' ||
    segmentFilter !== 'All' ||
    searchQuery.trim() !== '';

  const handleGoBack = () => {
    if (navHistory.length > 0) {
      const previous = navHistory[navHistory.length - 1];
      setNavHistory((prev) => prev.slice(0, -1));
      setActiveTab(previous.tab);
      setSelectedIpoId(previous.ipoId);
      setStageFilter(previous.stageFilter);
      setSegmentFilter(previous.segmentFilter);
      return;
    }
    if (activeTab !== 'radar') {
      setActiveTab('radar');
      return;
    }
    if (stageFilter !== 'All' || segmentFilter !== 'All' || searchQuery.trim() !== '') {
      setStageFilter('All');
      setSegmentFilter('All');
      setSearchQuery('');
    }
  };

  const handleSelectIpoWithRiskCheck = (item: IpoRecord, targetTab?: ActiveModuleTab) => {
    if (item.segment === 'SME' && !acknowledgedSmeSymbols.includes(item.symbol)) {
      setSmeModalTarget(item);
      return;
    }
    if (item.id !== selectedIpoId || (targetTab && targetTab !== activeTab)) {
      pushNavSnapshot();
    }
    setSelectedIpoId(item.id);
    if (targetTab) setActiveTab(targetTab);
  };

  const handleIpoUpdated = (updated: IpoRecord) => {
    setIpos((prev) => {
      const exists = prev.some((i) => i.id === updated.id || i.symbol === updated.symbol);
      if (!exists) return [updated, ...prev];
      return prev.map((i) =>
        i.id === updated.id || i.symbol === updated.symbol ? updated : i
      );
    });
    setSelectedIpoId(updated.id);
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
    }
  };

  const handleAddFamilyMember = async (profile: Omit<FamilyPanProfile, 'id'>) => {
    if (idToken) {
      try {
        const res = await fetch('/api/family-members', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(profile),
        });
        if (res.ok) {
          const data = await res.json();
          const row = data.familyMember;
          setFamilyProfiles((prev) => [
            ...prev,
            {
              id: row.id,
              memberName: row.memberName,
              relationship: row.relationship,
              maskedPan: row.maskedPan,
              encryptedPanPayload: row.encryptedPanPayload,
              dematClientId: row.dematClientId,
              upiId: row.upiId,
              holdsParentShares: JSON.parse(row.holdsParentSharesJson || '[]'),
            },
          ]);
          return;
        }
      } catch {
        // Fallback to local state
      }
    }
    setFamilyProfiles((prev) => [...prev, { ...profile, id: Date.now() }]);
  };

  const handleDeleteFamilyMember = async (id: number) => {
    if (idToken) {
      try {
        await fetch(`/api/family-members/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      } catch {
        // Ignore
      }
    }
    setFamilyProfiles((prev) => prev.filter((m) => m.id !== id));
    setApplications((prev) => prev.filter((a) => a.familyMemberId !== id));
  };

  const handleCreateApplication = async (
    app: Omit<HouseholdApplication, 'id' | 'allotmentStatus'>
  ) => {
    if (idToken) {
      try {
        const res = await fetch('/api/applications', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(app),
        });
        if (res.ok) {
          const data = await res.json();
          setApplications((prev) => [...prev, data.application]);
          return;
        }
      } catch {
        // Fallback
      }
    }
    setApplications((prev) => [
      ...prev,
      { ...app, id: Date.now(), allotmentStatus: 'Awaiting Registrar' },
    ]);
  };

  const handleUpdateApplication = async (
    id: number,
    updates: Partial<Pick<HouseholdApplication, 'upiMandateStatus' | 'allotmentStatus'>>
  ) => {
    if (idToken) {
      try {
        await fetch(`/api/applications/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(updates),
        });
      } catch {
        // Ignore
      }
    }
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar Contract: Strictly 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 border-b border-slate-800 bg-slate-950 px-6 py-4">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            navigateToTab('radar');
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          India IPOs Intelligence Terminal
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          {[
            { id: 'radar', label: 'Issue Radar' },
            { id: 'arbitrage', label: 'Quota Arbitrage' },
            { id: 'analyst', label: 'Analyst Verdict' },
            { id: 'bidding', label: 'Bidding Suite' },
            { id: 'postlisting', label: 'Listing Playbook' },
          ].map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={(e) => {
                e.preventDefault();
                navigateToTab(link.id as ActiveModuleTab);
              }}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeTab === link.id
                  ? 'text-white underline decoration-emerald-400 decoration-2 underline-offset-8'
                  : 'hover:text-slate-100'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setIsDrhpModalOpen(true)}
            className="flex items-center gap-2 rounded-md bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Ingest DRHP PDF</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-6 space-y-6">
        {/* Workspace Control Bar: Back Navigation + Active Issuer Context + Reference Date Simulator + Cloud SQL Sync Auth */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGoBack}
              disabled={!canGoBack}
              title={
                canGoBack
                  ? 'Go back to previous view, IPO, or filter'
                  : 'Currently at home Issue Radar view'
              }
              className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 hover:border-emerald-500/50 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-400" />
              <span>Back</span>
            </button>

            <label className="text-xs font-medium text-slate-400">Active IPO Focus:</label>
            <select
              value={selectedIpo.id}
              onChange={(e) => {
                const found = ipos.find((i) => i.id === Number(e.target.value));
                if (found) handleSelectIpoWithRiskCheck(found);
              }}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-hidden"
            >
              {sortedAllIpos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.symbol} — {item.companyName} ({item.stage} · Closes{' '}
                  {formatDateDdMmYyyy(item.closeDate)})
                </option>
              ))}
            </select>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span>·</span>
              <span>
                Issue: ₹{selectedIpo.issueSizeCr} Cr ({selectedIpo.freshIssuePct}% Fresh /{' '}
                {selectedIpo.ofsPct}% OFS)
              </span>
              <span>·</span>
              <span>SEBI/SEDI Reg: {formatDateDdMmYyyy(selectedIpo.sebiRegisteredDate)}</span>
              <span>·</span>
              <span>
                Open:{' '}
                {selectedIpo.datesConfirmed
                  ? formatDateDdMmYyyy(selectedIpo.openDate)
                  : formatDateDdMmYyyy(selectedIpo.expectedOpenWindow)}
              </span>
              <span>·</span>
              <span className="text-emerald-400">
                GMP: {formatGmpInr(selectedIpo.gmpInr)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* T+1 Settlement Reference Date Control */}
            <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="text-slate-400">
                T+1 Clock ({formatDateDdMmYyyy(referenceDateYmd)}):
              </span>
              <input
                type="date"
                value={referenceDateYmd}
                onChange={(e) =>
                  setReferenceDateYmd(e.target.value || new Date().toISOString().slice(0, 10))
                }
                className="bg-transparent font-mono text-xs text-white focus:outline-hidden"
              />
            </div>

            {selectedIpo.segment === 'SME' && (
              <button
                type="button"
                onClick={() => setSmeModalTarget(selectedIpo)}
                className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/30 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-950/50 transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>SME Risk Shield</span>
              </button>
            )}

            {/* Cloud SQL / Firebase Auth Account Button */}
            {currentUser ? (
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-400" />
                <span>{currentUser.email?.split('@')[0]} (Synced)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 text-emerald-400" />
                <span>Sign In to Sync PAN Vault</span>
              </button>
            )}
          </div>
        </section>

        {/* Mobile Module Switcher */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-1">
          {[
            { id: 'radar', label: 'Radar' },
            { id: 'arbitrage', label: 'Arbitrage' },
            { id: 'analyst', label: 'Verdict' },
            { id: 'bidding', label: 'Bidding' },
            { id: 'postlisting', label: 'Listing' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigateToTab(t.id as ActiveModuleTab)}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Sub-Module Contextual Back Bar when viewing Quota Arbitrage, Analyst Verdict, Bidding Suite, or Listing Playbook */}
        {activeTab !== 'radar' && (
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-2.5">
            <button
              type="button"
              onClick={() => navigateToTab('radar')}
              className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-slate-800 hover:text-emerald-300 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Issue Radar (Main Screen)</span>
            </button>
            <span className="font-mono text-xs text-slate-400">
              Viewing {selectedIpo.symbol} ({selectedIpo.companyName})
            </span>
          </div>
        )}

        {/* VIEW 1: PRIMARY MARKET LIFECYCLE RADAR + ACTIVE IPO EXECUTIVE WORKSPACE */}
        {activeTab === 'radar' && (
          <div className="space-y-6">
            {/* Filter Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Interactive Lifecycle Stage Filter Tabs with Live Demat Counts */}
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
                {LIFECYCLE_STAGES.map((stage) => {
                  const count =
                    stage === 'All'
                      ? ipos.length
                      : ipos.filter((i) => i.stage === stage).length;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => {
                        if (stage !== stageFilter) pushNavSnapshot();
                        setStageFilter(stage);
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        stageFilter === stage
                          ? 'bg-slate-800 text-white shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {stage}{' '}
                      <span className="ml-1 font-mono text-[11px] text-emerald-400">
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Live NSE Demat Sync Button */}
                <button
                  type="button"
                  onClick={handleSyncNseDematFeed}
                  disabled={isSyncingNseDemat}
                  title={nseDematSyncStatus}
                  className="flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-950/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isSyncingNseDemat ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {isSyncingNseDemat
                      ? 'Syncing NSE Demat...'
                      : `NSE Demat (${ipos.filter((i) => i.stage === 'Open').length} Open IPOs)`}
                  </span>
                </button>

                {/* Segment Filter with Live Counts */}
                <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
                  {(['All', 'Mainboard', 'SME'] as const).map((seg) => {
                    const stageScoped =
                      stageFilter === 'All'
                        ? ipos
                        : ipos.filter((i) => i.stage === stageFilter);
                    const segCount =
                      seg === 'All'
                        ? stageScoped.length
                        : stageScoped.filter((i) => i.segment === seg).length;
                    return (
                      <button
                        key={seg}
                        type="button"
                        onClick={() => {
                          if (seg !== segmentFilter) pushNavSnapshot();
                          setSegmentFilter(seg);
                        }}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          segmentFilter === seg
                            ? 'bg-slate-800 text-white shadow-xs'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {seg}{' '}
                        <span className="ml-1 font-mono text-[11px] text-emerald-400">
                          ({segCount})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Sort by Close & Open Date Control */}
                <div className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs">
                  <ArrowUpDown className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="text-slate-400 whitespace-nowrap">Sort:</span>
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as IpoSortMode)}
                    className="bg-transparent font-medium text-xs text-white focus:outline-hidden cursor-pointer"
                  >
                    <option value="closing-first" className="bg-slate-900 text-white">
                      Closing First (Close → Open Date)
                    </option>
                    <option value="close-asc" className="bg-slate-900 text-white">
                      Close Date ↑ (All Stages Chronological)
                    </option>
                    <option value="open-asc" className="bg-slate-900 text-white">
                      Open Date ↑ (All Stages Chronological)
                    </option>
                    <option value="score-desc" className="bg-slate-900 text-white">
                      Quant Score ↓ (Highest First)
                    </option>
                  </select>
                </div>

                {/* Live Search Input */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter ticker, issuer, parent..."
                    className="rounded-md border border-slate-800 bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* High-Density Primary Market Lifecycle Ledger Table */}
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                      <th className="px-3.5 py-3 font-medium">Issuer · Segment · Stage</th>
                      <th className="px-3.5 py-3 font-medium min-w-[195px]">
                        Issue Structure (Fresh vs OFS)
                      </th>
                      <th className="px-3.5 py-3 font-medium">SEBI / SEDI Registered</th>
                      <th
                        onClick={() =>
                          setSortMode((prev) =>
                            prev === 'closing-first'
                              ? 'close-asc'
                              : prev === 'close-asc'
                              ? 'open-asc'
                              : 'closing-first'
                          )
                        }
                        title="Click to toggle Open/Close Date sort mode (Closing First on top)"
                        className="px-3.5 py-3 font-medium cursor-pointer select-none text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <span>Open – Close (DD-MM-YYYY)</span>
                          <ArrowUpDown className="h-3 w-3 shrink-0" />
                        </div>
                        <p className="font-mono text-[10px] font-normal text-emerald-400/80">
                          {sortMode === 'closing-first'
                            ? 'Sorted: Closing First ↑'
                            : sortMode === 'close-asc'
                            ? 'Sorted: Close Date ↑'
                            : sortMode === 'open-asc'
                            ? 'Sorted: Open Date ↑'
                            : 'Click to Sort by Close Date'}
                        </p>
                      </th>
                      <th className="px-3.5 py-3 font-medium">Fund Release/Debit · Listing</th>
                      <th className="px-3.5 py-3 text-right font-medium">Band · Lot Size</th>
                      <th className="px-3.5 py-3 font-medium">Parent Quota (T+1 Cutoff)</th>
                      <th className="px-3.5 py-3 text-right font-medium">GMP · Sub (QIB/Ret)</th>
                      <th className="px-3.5 py-3 font-medium">
                        Selling on Listing Day Strategy (Zero-Loss Focus)
                      </th>
                      <th className="px-3.5 py-3 text-right font-medium min-w-[270px]">
                        Score · Verdict · Hold / Exit
                      </th>
                      <th className="px-3.5 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredIpos.map((item) => {
                      const isSelected = item.id === selectedIpo.id;
                      const gmpPct = ((item.gmpInr / item.priceBandHigh) * 100).toFixed(1);
                      const cutoff =
                        item.parentTicker && item.shareholderQuotaPct > 0
                          ? calculateShareholderQuotaCutoff(item.rhpFilingDate, referenceDateYmd)
                          : null;
                      const listingStrategy = computeListingDayExitStrategy(item);
                      const holdingRec = computeHoldingPeriodRecommendation(item);
                      const numericIssueSize =
                        parseFloat(String(item.issueSizeCr).replace(/,/g, '')) || 0;
                      const freshIssueCr = ((numericIssueSize * item.freshIssuePct) / 100).toFixed(
                        2
                      );
                      const ofsIssueCr = ((numericIssueSize * item.ofsPct) / 100).toFixed(2);

                      return (
                        <tr
                          key={item.id}
                          onClick={() => handleSelectIpoWithRiskCheck(item)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-slate-800/60' : 'hover:bg-slate-800/30'
                          }`}
                        >
                          <td className="px-3.5 py-3">
                            <p className="font-semibold text-white">{item.companyName}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-300">
                              {item.symbol} · {item.segment} · {item.exchange} · {item.stage}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-emerald-400/90">
                              Size: ₹{item.issueSizeCr} Cr ({item.freshIssuePct}% Fresh /{' '}
                              {item.ofsPct}% OFS)
                            </p>
                          </td>
                          <td className="px-3.5 py-3 font-mono tabular-nums min-w-[205px]">
                            <p
                              className={`font-semibold ${
                                item.freshIssuePct >= 50 ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              Fresh: {item.freshIssuePct}% (₹{freshIssueCr} Cr)
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-300">
                              OFS: {item.ofsPct}% (₹{ofsIssueCr} Cr) · Total ₹{item.issueSizeCr} Cr
                            </p>
                            <div className="mt-1 grid grid-cols-10 gap-0.5 h-1.5 w-full">
                              {Array.from({ length: 10 }).map((_, segIdx) => {
                                const isFresh = (segIdx + 1) * 10 <= Math.round(item.freshIssuePct / 10) * 10;
                                return (
                                  <span
                                    key={segIdx}
                                    className={`rounded-xs ${
                                      isFresh ? 'bg-emerald-500' : 'bg-amber-500/80'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 font-mono tabular-nums">
                            <p className="text-slate-200 font-medium">
                              {formatDateDdMmYyyy(item.sebiRegisteredDate)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Card: {formatDateDdMmYyyy(item.sebiApprovalDate)}
                            </p>
                          </td>
                          <td className="px-3.5 py-3 font-mono tabular-nums">
                            {item.datesConfirmed ? (
                              <>
                                <p className="font-semibold text-white">
                                  {formatDateDdMmYyyy(item.openDate)} →{' '}
                                  {formatDateDdMmYyyy(item.closeDate)}
                                </p>
                                {item.stage === 'Open' && item.closeDate === todayIstYmd ? (
                                  <p className="mt-0.5 text-[11px] font-semibold text-amber-400">
                                    Closing today
                                  </p>
                                ) : item.stage === 'Open' ? (
                                  <p className="mt-0.5 text-[11px] text-emerald-400">
                                    Open · Closes {formatDateDdMmYyyy(item.closeDate)}
                                  </p>
                                ) : (
                                  <p className="mt-0.5 text-[11px] text-slate-400">
                                    {item.stage} ·{' '}
                                    {item.stage === 'Allotment' || item.stage === 'Listed'
                                      ? 'Closed'
                                      : 'Closes'}{' '}
                                    {formatDateDdMmYyyy(item.closeDate)}
                                  </p>
                                )}
                              </>
                            ) : (
                              <>
                                <p className="font-semibold text-amber-300">
                                  {formatDateDdMmYyyy(item.expectedOpenWindow)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  Est: {formatDateDdMmYyyy(item.openDate)} →{' '}
                                  {formatDateDdMmYyyy(item.closeDate)}
                                </p>
                              </>
                            )}
                          </td>
                          <td className="px-3.5 py-3 font-mono tabular-nums">
                            <p className="text-slate-200">
                              Release/Debit:{' '}
                              <span className="font-semibold text-sky-300">
                                {item.datesConfirmed
                                  ? formatDateDdMmYyyy(item.fundReleaseDebitDate)
                                  : `Est. ${formatDateDdMmYyyy(item.fundReleaseDebitDate)}`}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Allot: {formatDateDdMmYyyy(item.allotmentDate)} · List:{' '}
                              {formatDateDdMmYyyy(item.listingDate)}
                            </p>
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                            <p className="text-slate-200">
                              ₹{item.priceBandLow}–₹{item.priceBandHigh}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {item.lotSize} sh (₹{item.minInvestmentInr.toLocaleString('en-IN')})
                            </p>
                          </td>
                          <td className="px-3.5 py-3 font-mono">
                            {cutoff ? (
                              <div>
                                <p
                                  className={`font-semibold ${
                                    cutoff.isEligibleNow ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {cutoff.isEligibleNow
                                    ? `BUY 1 ${item.parentTicker} NOW`
                                    : 'CUTOFF PASSED'}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                                  Buy ≤ {formatDateDdMmYyyy(cutoff.mustBuyBeforeDate)} (
                                  {item.shareholderQuotaPct}%)
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-500">No Parent Quota</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                            <p
                              className={`font-semibold ${
                                item.gmpInr > 0
                                  ? 'text-emerald-400'
                                  : item.gmpInr === 0
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              {formatGmpInr(item.gmpInr)} ({gmpPct}%)
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              QIB {item.qibSub}x · Ret {item.retailSub}x
                            </p>
                            {item.extraction.gmpVerification?.verified && (
                              <p className="mt-0.5 text-[10px] text-emerald-400/80">
                                Verified{item.extraction.gmpVerification.gmpUpdatedAt
                                  ? ` · ${item.extraction.gmpVerification.gmpUpdatedAt}`
                                  : ''}
                              </p>
                            )}
                          </td>
                          <td className="px-3.5 py-3 font-mono tabular-nums">
                            <p
                              className={`font-bold ${
                                listingStrategy.tone === 'profit'
                                  ? 'text-emerald-400'
                                  : listingStrategy.tone === 'caution'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {listingStrategy.verdictBadge}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-semibold ${
                                listingStrategy.expectedProfitLossPerLotInr > 0
                                  ? 'text-slate-100'
                                  : listingStrategy.expectedProfitLossPerLotInr === 0
                                  ? 'text-amber-300'
                                  : 'text-rose-300'
                              }`}
                            >
                              {listingStrategy.expectedProfitLossPerLotInr > 0
                                ? `Exp. Profit: +₹${listingStrategy.expectedProfitLossPerLotInr.toLocaleString(
                                    'en-IN'
                                  )}/lot (+${listingStrategy.expectedReturnPct}%)`
                                : listingStrategy.expectedProfitLossPerLotInr === 0
                                ? `Exp. Listing: Flat ₹0/lot (0%)`
                                : `Exp. Loss: -₹${Math.abs(
                                    listingStrategy.expectedProfitLossPerLotInr
                                  ).toLocaleString('en-IN')}/lot (${
                                    listingStrategy.expectedReturnPct
                                  }%)`}
                            </p>
                            {item.segment === 'SME' &&
                              listingStrategy.minBidShares > item.lotSize &&
                              listingStrategy.expectedProfitLossMinBidInr !== 0 && (
                                <p className="mt-0.5 text-[10px] text-sky-300">
                                  SME Min 2-Lot ({listingStrategy.minBidShares} sh):{' '}
                                  {listingStrategy.expectedProfitLossMinBidInr > 0 ? '+' : '-'}₹
                                  {Math.abs(
                                    listingStrategy.expectedProfitLossMinBidInr
                                  ).toLocaleString('en-IN')}
                                </p>
                              )}
                            <p className="mt-0.5 font-sans text-[11px] text-slate-400">
                              Est. Open {formatInrPrice(listingStrategy.expectedListingPriceInr)} ·{' '}
                              {listingStrategy.actionTiming}
                            </p>
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono tabular-nums min-w-[270px]">
                            <p
                              className={`font-bold ${
                                item.verdict === 'APPLY'
                                  ? 'text-emerald-400'
                                  : item.verdict === 'APPLY WITH CAUTION'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {item.compositeScore}/100 · {item.verdict}
                            </p>
                            <p
                              className={`mt-1 text-[11px] font-semibold ${
                                holdingRec.tone === 'long'
                                  ? 'text-emerald-300'
                                  : holdingRec.tone === 'short'
                                  ? 'text-sky-300'
                                  : 'text-amber-300'
                              }`}
                            >
                              {holdingRec.actionLabel}
                            </p>
                            <p className="mt-0.5 font-sans text-[11px] text-slate-400 whitespace-normal leading-snug">
                              {holdingRec.reason}
                            </p>
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectIpoWithRiskCheck(item, 'analyst');
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
                            >
                              <span>Inspect</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Full 7-Step SEBI T+3 Schedule & ASBA Fund Release/Debit Card for Selected IPO */}
            <IpoTimelineScheduleCard ipo={selectedIpo} />

            {/* Contextual Shareholder Quota Arbitrage Card for Selected IPO */}
            <ShareholderArbitrageCard
              ipo={selectedIpo}
              referenceDateYmd={referenceDateYmd}
              onSelectIpo={(item) => handleSelectIpoWithRiskCheck(item, 'analyst')}
              onIpoUpdated={handleIpoUpdated}
            />

            {/* Full Quantitative & AI Analyst Panel for Selected IPO */}
            <QuantitativeAnalystPanel
              ipo={selectedIpo}
              onIpoUpdated={handleIpoUpdated}
            />
          </div>
        )}

        {/* VIEW 2: PARENT COMPANY & SHAREHOLDER QUOTA ARBITRAGE ENGINE (ALL ISSUERS) */}
        {activeTab === 'arbitrage' && (
          <div className="space-y-6">
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
              <p className="text-xs font-mono text-emerald-400">
                INDIAN T+1 ROLLING SETTLEMENT & BENPOS SNAPSHOT ENGINE
              </p>
              <h2 className="mt-1 text-xl font-bold text-white">
                Parent Company Shareholder Quota Arbitrage Radar (Retail + Shareholder Dual-Bid Matrix)
              </h2>
              <p className="mt-1.5 text-xs text-slate-300 max-w-4xl leading-relaxed">
                Under SEBI ICDR Regulations, subsidiaries of listed Indian parent companies can reserve up to 10% of the issue for parent shareholders. Because India operates on a strict T+1 rolling settlement cycle, you must purchase at least 1 share of the parent entity on or before{' '}
                <span className="font-mono text-white">RHP Filing Date minus 1 Trading Day</span> (skipping weekends and NSE/BSE holidays) so the share settles in your NSDL/CDSL Demat account before the Registrar takes the BENPOS snapshot.
              </p>
            </div>

            <ExchangeHolidayLegend />

            <div className="space-y-4">
              {ipos
                .filter((i) => i.parentCompanyName && i.shareholderQuotaPct > 0)
                .map((item) => (
                  <ShareholderArbitrageCard
                    key={item.id}
                    ipo={item}
                    referenceDateYmd={referenceDateYmd}
                    onSelectIpo={(target) => handleSelectIpoWithRiskCheck(target, 'analyst')}
                    onIpoUpdated={handleIpoUpdated}
                  />
                ))}
            </div>
          </div>
        )}

        {/* VIEW 3: QUANTITATIVE SCORING & AI ANALYST VERDICT */}
        {activeTab === 'analyst' && (
          <div className="space-y-6">
            <IpoTimelineScheduleCard ipo={selectedIpo} />
            <ShareholderArbitrageCard
              ipo={selectedIpo}
              referenceDateYmd={referenceDateYmd}
              onIpoUpdated={handleIpoUpdated}
            />
            <QuantitativeAnalystPanel
              ipo={selectedIpo}
              onIpoUpdated={handleIpoUpdated}
            />
          </div>
        )}

        {/* VIEW 4: BIDDING STRATEGY & ALLOTMENT OPTIMIZATION SUITE */}
        {activeTab === 'bidding' && (
          <div className="space-y-6">
            <IpoTimelineScheduleCard ipo={selectedIpo} />
            <BiddingOptimizationSuite
              ipo={selectedIpo}
              allIpos={ipos}
              familyProfiles={familyProfiles}
              applications={applications}
              onAddFamilyMember={handleAddFamilyMember}
              onDeleteFamilyMember={handleDeleteFamilyMember}
              onCreateApplication={handleCreateApplication}
              onUpdateApplication={handleUpdateApplication}
            />
          </div>
        )}

        {/* VIEW 5: POST-LISTING & RISK MANAGEMENT MODULES */}
        {activeTab === 'postlisting' && (
          <PostListingPlaybook
            selectedIpo={selectedIpo}
            allIpos={ipos}
            referenceDateYmd={referenceDateYmd}
            onOpenSmeShield={(smeIpo) => setSmeModalTarget(smeIpo)}
          />
        )}
      </main>

      {/* Prominent Regulatory Disclaimer Footer */}
      <footer className="mt-12 border-t border-slate-800 bg-slate-950 px-6 py-6">
        <div className="mx-auto max-w-[1440px] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-400">
          <div className="flex items-start gap-2.5 max-w-4xl">
            <Scale className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-slate-200">Mandatory Regulatory Disclaimer:</strong> India IPOs
              Intelligence Terminal is an algorithmic primary-market intelligence and mathematical
              execution utility. All 0–100 composite scores, verified Grey Market Premium (GMP)
              indicators, T+1 BENPOS cutoff calculations, lottery probability models, and AI Analyst
              verdicts (APPLY / AVOID / APPLY WITH CAUTION) are generated strictly for educational
              and informational purposes and{' '}
              <strong className="text-slate-200">
                do not constitute SEBI-registered investment advice
              </strong>
              . Consult a SEBI-registered investment adviser (RIA) and verify official RHP filings on
              SEBI/NSE/BSE before deploying capital.
            </p>
          </div>
          <p className="font-mono text-slate-500 whitespace-nowrap shrink-0">
            India IPOs Intelligence Terminal
          </p>
        </div>
      </footer>

      {/* DRHP / RHP Automated Extraction Modal */}
      <DrhpIngestionModal
        isOpen={isDrhpModalOpen}
        onClose={() => setIsDrhpModalOpen(false)}
        onExtracted={(newIpo) => {
          handleIpoUpdated(newIpo);
          setActiveTab('analyst');
        }}
      />

      {/* SME Segment Risk Shield Modal */}
      <SmeRiskShieldModal
        ipo={smeModalTarget}
        onCancel={() => setSmeModalTarget(null)}
        onAcknowledge={() => {
          if (smeModalTarget) {
            setAcknowledgedSmeSymbols((prev) => [...prev, smeModalTarget.symbol]);
            setSelectedIpoId(smeModalTarget.id);
            setSmeModalTarget(null);
          }
        }}
      />

      {/* Floating Bottom-Right IPO, Stock & App Support Chatbot */}
      <IpoStockChatAssistant />
    </div>
  );
}
