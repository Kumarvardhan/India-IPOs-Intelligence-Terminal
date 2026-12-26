import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const ipos = pgTable('ipos', {
  id: serial('id').primaryKey(),
  symbol: text('symbol').notNull().unique(),
  companyName: text('company_name').notNull(),
  segment: text('segment').notNull(), // 'Mainboard' | 'SME'
  exchange: text('exchange').notNull(), // 'NSE & BSE' | 'NSE Emerge' | 'BSE SME'
  stage: text('stage').notNull(), // 'DRHP Filed' | 'SEBI Approved' | 'Upcoming' | 'Open' | 'Allotment' | 'Listed'
  priceBandLow: integer('price_band_low').notNull(),
  priceBandHigh: integer('price_band_high').notNull(),
  lotSize: integer('lot_size').notNull(),
  minInvestmentInr: integer('min_investment_inr').notNull(),
  issueSizeCr: text('issue_size_cr').notNull(),
  freshIssuePct: integer('fresh_issue_pct').notNull(),
  ofsPct: integer('ofs_pct').notNull(),
  sebiRegisteredDate: text('sebi_registered_date').notNull().default('2026-07-15'),
  sebiApprovalDate: text('sebi_approval_date').notNull().default('2026-10-10'),
  datesConfirmed: integer('dates_confirmed').notNull().default(1), // 1 = Confirmed RHP dates, 0 = TBA (Expected window shown)
  expectedOpenWindow: text('expected_open_window').notNull().default('Confirmed via RHP'),
  rhpFilingDate: text('rhp_filing_date').notNull(),
  openDate: text('open_date').notNull(),
  closeDate: text('close_date').notNull(),
  allotmentDate: text('allotment_date').notNull(),
  fundReleaseDebitDate: text('fund_release_debit_date').notNull().default('2026-11-09'),
  dematCreditDate: text('demat_credit_date').notNull().default('2026-11-09'),
  listingDate: text('listing_date').notNull(),
  registrar: text('registrar').notNull(), // 'Link Intime' | 'KFintech' | 'Bigshare' | 'Skyline'
  parentCompanyName: text('parent_company_name'),
  parentTicker: text('parent_ticker'),
  parentCurrentPrice: integer('parent_current_price'),
  shareholderQuotaPct: integer('shareholder_quota_pct').notNull(),
  gmpInr: integer('gmp_inr').notNull(),
  gmpTrend: text('gmp_trend').notNull(), // 'Expanding' | 'Stable' | 'Collapsing'
  gmpHistoryJson: text('gmp_history_json').notNull(),
  qibSub: text('qib_sub').notNull(),
  bNiiSub: text('b_nii_sub').notNull(),
  sNiiSub: text('s_nii_sub').notNull(),
  retailSub: text('retail_sub').notNull(),
  shQuotaSub: text('sh_quota_sub').notNull(),
  compositeScore: integer('composite_score').notNull(),
  verdict: text('verdict').notNull(), // 'APPLY' | 'AVOID' | 'APPLY WITH CAUTION'
  strategyHorizon: text('strategy_horizon').notNull(),
  financialsJson: text('financials_json').notNull(),
  extractionJson: text('extraction_json').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const familyMembers = pgTable('family_members', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  memberName: text('member_name').notNull(),
  relationship: text('relationship').notNull(),
  maskedPan: text('masked_pan').notNull(),
  encryptedPanPayload: text('encrypted_pan_payload').notNull(),
  dematClientId: text('demat_client_id').notNull(),
  upiId: text('upi_id').notNull(),
  holdsParentSharesJson: text('holds_parent_shares_json').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const biddingApplications = pgTable('bidding_applications', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  ipoId: integer('ipo_id')
    .references(() => ipos.id)
    .notNull(),
  familyMemberId: integer('family_member_id')
    .references(() => familyMembers.id)
    .notNull(),
  category: text('category').notNull(), // 'Retail' | 'Shareholder' | 'sNII' | 'bNII'
  lotsApplied: integer('lots_applied').notNull(),
  bidAmountInr: integer('bid_amount_inr').notNull(),
  upiMandateStatus: text('upi_mandate_status').notNull(), // 'Pending Approval' | 'Approved & Blocked' | 'Revoked / Unblocked'
  allotmentStatus: text('allotment_status').notNull(), // 'Awaiting Registrar' | 'Allotted (1 Lot)' | 'Not Allotted (Refund Initiated)'
  applicationNumber: text('application_number').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const iposRelations = relations(ipos, ({ many }) => ({
  applications: many(biddingApplications),
}));

export const familyMembersRelations = relations(familyMembers, ({ many }) => ({
  applications: many(biddingApplications),
}));

export const biddingApplicationsRelations = relations(biddingApplications, ({ one }) => ({
  ipo: one(ipos, {
    fields: [biddingApplications.ipoId],
    references: [ipos.id],
  }),
  familyMember: one(familyMembers, {
    fields: [biddingApplications.familyMemberId],
    references: [familyMembers.id],
  }),
}));
