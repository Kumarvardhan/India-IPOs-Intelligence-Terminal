import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import {
  getAllIpos,
  upsertExtractedIpo,
  refreshLiveExchangeSubscriptions,
  syncLiveGrowwDematFeed,
  getOrCreateUser,
  getFamilyMembersByUser,
  addFamilyMemberForUser,
  deleteFamilyMemberForUser,
  getApplicationsByUser,
  createBiddingApplicationForUser,
  updateApplicationMandateOrAllotment,
} from './src/db/repository.ts';
import {
  extractDrhpDocumentWithGemini,
  generateCustomAnalystThesis,
  syncLiveParentQuoteWithSearchGrounding,
  chatWithBoursePulseAssistant,
} from './src/lib/geminiEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Support large base64 DRHP/RHP PDF payloads
  app.use(express.json({ limit: '35mb' }));

  // Public IPO Intelligence Endpoints (with fallback resilience)
  app.get('/api/ipos', async (_req, res) => {
    try {
      const ipos = await getAllIpos();
      res.json({ ipos });
    } catch (error: any) {
      console.error('Error in GET /api/ipos:', error);
      res.status(500).json({ error: error.message || 'Failed to load IPOs' });
    }
  });

  const handleNseDematSync = async (_req: express.Request, res: express.Response) => {
    try {
      const syncResult = await syncLiveGrowwDematFeed();
      res.json(syncResult);
    } catch (error: any) {
      console.error('Error in POST /api/ipos/sync-nse-demat:', error);
      res.status(500).json({ error: error.message || 'Failed to sync NSE Demat IPO feed' });
    }
  };

  app.post('/api/ipos/sync-nse-demat', handleNseDematSync);
  app.post('/api/ipos/sync-groww', handleNseDematSync);

  app.post('/api/ipos/:id/refresh-live', async (req, res) => {
    try {
      const ipoId = Number(req.params.id);
      const result = await refreshLiveExchangeSubscriptions(ipoId);
      res.json(result);
    } catch (error: any) {
      console.error('Error in POST /api/ipos/:id/refresh-live:', error);
      res.status(500).json({ error: error.message || 'Failed to refresh live subscription feed' });
    }
  });

  function formatApiErrorMessage(err: any, fallback: string): string {
    const raw = err?.message || String(err || '');
    if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.includes('quota')) {
      return 'Gemini API free-tier rate limit reached. You can select a billing-enabled API key in Settings > Secrets for higher quota.';
    }
    if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
      return 'Please check your Gemini API key in Settings > Secrets.';
    }
    return raw || fallback;
  }

  app.post('/api/ipos/:id/sync-parent-quote', async (req, res) => {
    try {
      const ipoId = Number(req.params.id);
      const all = await getAllIpos();
      const target = all.find((i) => i.id === ipoId);
      if (!target || !target.parentCompanyName) {
        return res.status(404).json({ error: 'Parent company not found for this IPO' });
      }
      const liveQuote = await syncLiveParentQuoteWithSearchGrounding(target);
      const updatedRecord = {
        ...target,
        parentCompanyName: liveQuote.parentCompanyName,
        parentTicker: liveQuote.parentTicker,
        parentCurrentPrice: liveQuote.parentCurrentPrice,
        extraction: {
          ...target.extraction,
          listedParentDetails: {
            ...target.extraction.listedParentDetails,
            parentName: liveQuote.parentCompanyName,
            parentTicker: liveQuote.parentTicker,
            shareholderReservationInfo: liveQuote.corporateActionNote,
          },
        },
      };
      const saved = await upsertExtractedIpo(updatedRecord);
      res.json({ ipo: saved, sources: liveQuote.sources, note: liveQuote.corporateActionNote });
    } catch (error: any) {
      console.error('Error in POST /api/ipos/:id/sync-parent-quote:', error);
      res.status(500).json({
        error: formatApiErrorMessage(error, 'Failed to sync live NSE parent quote'),
      });
    }
  });

  app.post('/api/drhp/extract', async (req, res) => {
    try {
      const { pdfBase64, rawProspectusText, fileName } = req.body;
      if (!pdfBase64 && !rawProspectusText) {
        return res.status(400).json({ error: 'Please provide a DRHP/RHP PDF file or prospectus text.' });
      }
      const extracted = await extractDrhpDocumentWithGemini({
        pdfBase64,
        rawProspectusText,
        fileName,
      });
      const saved = await upsertExtractedIpo(extracted);
      res.json({ ipo: saved });
    } catch (error: any) {
      console.error('Error in POST /api/drhp/extract:', error);
      res.status(500).json({
        error: formatApiErrorMessage(error, 'Failed to extract DRHP/RHP via Gemini API.'),
      });
    }
  });

  app.post('/api/ipos/:id/regenerate-verdict', async (req, res) => {
    try {
      const ipoId = Number(req.params.id);
      const all = await getAllIpos();
      const target = all.find((i) => i.id === ipoId);
      if (!target) {
        return res.status(404).json({ error: 'IPO not found' });
      }
      const newReport = await generateCustomAnalystThesis(target);
      const updatedRecord = {
        ...target,
        verdict: newReport.recommendation,
        strategyHorizon: newReport.strategyHorizon,
        extraction: {
          ...target.extraction,
          analystReport: newReport,
        },
      };
      const saved = await upsertExtractedIpo(updatedRecord);
      res.json({ ipo: saved });
    } catch (error: any) {
      console.error('Error in POST /api/ipos/:id/regenerate-verdict:', error);
      res.status(500).json({
        error: formatApiErrorMessage(error, 'Failed to generate AI Analyst Report.'),
      });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const { messages } = req.body;
      if (!Array.isArray(messages)) {
        return res.status(400).json({ error: 'messages array is required' });
      }
      const allIpos = await getAllIpos();
      const result = await chatWithBoursePulseAssistant({
        messages,
        ipos: allIpos,
      });
      res.json(result);
    } catch (error: any) {
      console.error('Error in POST /api/chat:', error);
      res.status(500).json({
        error: formatApiErrorMessage(error, 'Failed to process chat message.'),
      });
    }
  });

  // Authenticated User & Household Multi-PAN Endpoints
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'investor@boursepulse.in';
      const name = req.user!.name || email.split('@')[0];
      const userRecord = await getOrCreateUser(uid, email, name);
      res.json({ user: userRecord });
    } catch (error: any) {
      console.error('Error in POST /api/auth/sync:', error);
      res.status(500).json({ error: error.message || 'Failed to sync user profile' });
    }
  });

  app.get('/api/family-members', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await getFamilyMembersByUser(req.user!.uid);
      res.json({ familyMembers: rows });
    } catch (error: any) {
      console.error('Error in GET /api/family-members:', error);
      res.status(500).json({ error: error.message || 'Failed to load family PAN profiles' });
    }
  });

  app.post('/api/family-members', requireAuth, async (req: AuthRequest, res) => {
    try {
      const {
        memberName,
        relationship,
        maskedPan,
        encryptedPanPayload,
        dematClientId,
        upiId,
        holdsParentShares,
      } = req.body;
      const created = await addFamilyMemberForUser({
        userUid: req.user!.uid,
        memberName,
        relationship,
        maskedPan,
        encryptedPanPayload,
        dematClientId,
        upiId,
        holdsParentShares: Array.isArray(holdsParentShares) ? holdsParentShares : [],
      });
      res.json({ familyMember: created });
    } catch (error: any) {
      console.error('Error in POST /api/family-members:', error);
      res.status(500).json({ error: error.message || 'Failed to add family PAN profile' });
    }
  });

  app.delete('/api/family-members/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await deleteFamilyMemberForUser(req.user!.uid, Number(req.params.id));
      res.json(result);
    } catch (error: any) {
      console.error('Error in DELETE /api/family-members/:id:', error);
      res.status(500).json({ error: error.message || 'Failed to remove family PAN profile' });
    }
  });

  app.get('/api/applications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await getApplicationsByUser(req.user!.uid);
      res.json({ applications: rows });
    } catch (error: any) {
      console.error('Error in GET /api/applications:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch household applications' });
    }
  });

  app.post('/api/applications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { ipoId, familyMemberId, category, lotsApplied, bidAmountInr, upiMandateStatus, applicationNumber } =
        req.body;
      const created = await createBiddingApplicationForUser({
        userUid: req.user!.uid,
        ipoId: Number(ipoId),
        familyMemberId: Number(familyMemberId),
        category,
        lotsApplied: Number(lotsApplied),
        bidAmountInr: Number(bidAmountInr),
        upiMandateStatus: upiMandateStatus || 'Pending Approval',
        applicationNumber: applicationNumber || `NSE${Math.floor(10000000 + Math.random() * 89999999)}`,
      });
      res.json({ application: created });
    } catch (error: any) {
      console.error('Error in POST /api/applications:', error);
      res.status(500).json({ error: error.message || 'Failed to log IPO bid application' });
    }
  });

  app.patch('/api/applications/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { upiMandateStatus, allotmentStatus } = req.body;
      const updated = await updateApplicationMandateOrAllotment({
        userUid: req.user!.uid,
        applicationId: Number(req.params.id),
        upiMandateStatus,
        allotmentStatus,
      });
      res.json({ application: updated });
    } catch (error: any) {
      console.error('Error in PATCH /api/applications/:id:', error);
      res.status(500).json({ error: error.message || 'Failed to update application status' });
    }
  });

  // Bind port 3000 immediately so container startup probes never time out while Vite warms up
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`India IPOs Intelligence Terminal running on http://0.0.0.0:${PORT}`);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

startServer();
