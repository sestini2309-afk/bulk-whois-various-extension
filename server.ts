import 'dotenv/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { generateBrandReport, getAiProvidersStatus } from './server/aiService.ts';
import {
  addPartner,
  authenticatePartner,
  clearSessionCookie,
  completeInitialAdminSetup,
  deletePartner,
  getPartnerFromRequest,
  hasConfiguredAdmin,
  isPortalLocked,
  listPartners,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  updatePartnerPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { generateExcelBuffer } from './server/excelExporter.ts';
import { scanManager } from './server/scanManager.ts';
import { loadServerSettings, updateServerSettings } from './server/settings.ts';
import { ensureIanaBootstrap, getAllIanaTlds, getEngineStatus } from './server/whoisEngine.ts';
import type { ProtocolMode, RateLimitProfile, TldCategoryId } from './src/shared/types.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());

  // Pre-caricamento non bloccante del bootstrap IANA RDAP/TLD all'avvio
  void ensureIanaBootstrap();

  // ==========================================================================
  // AUTH & GESTIONE PARTNER
  // ==========================================================================
  app.get('/api/auth/me', (req, res) => {
    const partner = getPartnerFromRequest(req);
    const portalLockEnabled = isPortalLocked();
    if (!partner) {
      res.status(401).json({
        authenticated: false,
        portalLockEnabled,
        hasAdmin: hasConfiguredAdmin(),
      });
      return;
    }
    res.json({
      authenticated: true,
      portalLockEnabled,
      hasAdmin: hasConfiguredAdmin(),
      partner,
    });
  });

  app.post('/api/auth/setup', requireAuth, requireAdmin, (req, res) => {
    const { name, company, email, password, enableLock } = req.body ?? {};
    const outcome = completeInitialAdminSetup({
      name: String(name || ''),
      company: String(company || ''),
      email: String(email || ''),
      password: String(password || ''),
      enableLock: enableLock !== false,
    });
    if (!outcome.ok) {
      res.status(400).json({ error: outcome.error });
      return;
    }
    setSessionCookie(res, outcome.partner.id, req);
    res.json({
      ok: true,
      partner: outcome.partner,
      portalLockEnabled: isPortalLocked(),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Inserire email e password.' });
      return;
    }
    const partner = authenticatePartner(email, password);
    if (!partner) {
      res.status(401).json({ error: 'Credenziali non valide. Accesso consentito esclusivamente ai partner registrati.' });
      return;
    }
    setSessionCookie(res, partner.id, req);
    res.json({ authenticated: true, portalLockEnabled: isPortalLocked(), partner });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(res, req);
    res.json({ ok: true, portalLockEnabled: isPortalLocked() });
  });

  app.get('/api/partners', requireAuth, requireAdmin, (_req, res) => {
    res.json({ partners: listPartners() });
  });

  app.post('/api/partners', requireAuth, requireAdmin, (req, res) => {
    const { name, company, email, password, role } = req.body ?? {};
    const outcome = addPartner({
      name: String(name || ''),
      company: String(company || ''),
      email: String(email || ''),
      password: String(password || ''),
      role: role === 'admin' ? 'admin' : 'partner',
    });
    if (!outcome.ok) {
      res.status(400).json({ error: outcome.error });
      return;
    }
    res.status(201).json({ partner: outcome.partner });
  });

  app.delete('/api/partners/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const outcome = deletePartner(String(req.params.id), req.partner!.id);
    if (!outcome.ok) {
      res.status(400).json({ error: outcome.error });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/partners/:id/password', requireAuth, (req: AuthenticatedRequest, res) => {
    const targetId = String(req.params.id);
    if (req.partner!.role !== 'admin' && req.partner!.id !== targetId) {
      res.status(403).json({ error: 'Non autorizzato a modificare questa password.' });
      return;
    }
    const outcome = updatePartnerPassword(targetId, String(req.body?.password || ''));
    if (!outcome.ok) {
      res.status(400).json({ error: outcome.error });
      return;
    }
    res.json({ ok: true });
  });

  // ==========================================================================
  // SISTEMA, IMPOSTAZIONI POST-INSTALLAZIONE, IANA TLD & PROVIDER AI
  // ==========================================================================
  app.get('/api/system/status', requireAuth, async (_req, res) => {
    await ensureIanaBootstrap();
    const engine = getEngineStatus();
    const aiProviders = await getAiProvidersStatus();
    const settings = loadServerSettings();
    res.json({
      ...engine,
      portalLockEnabled: isPortalLocked(),
      hasAdmin: hasConfiguredAdmin(),
      serverSettings: {
        omnirouteBaseUrl: settings.omnirouteBaseUrl,
        omnirouteDefaultModel: settings.omnirouteDefaultModel,
        whoisCliPath: settings.whoisCliPath,
      },
      aiProviders,
    });
  });

  app.patch('/api/system/settings', requireAuth, requireAdmin, async (req, res) => {
    const body = req.body ?? {};
    if (body.portalLockEnabled === true && !hasConfiguredAdmin()) {
      res.status(400).json({
        error: 'Crea prima un account Amministratore con email e password prima di attivare il blocco login.',
      });
      return;
    }
    const next = updateServerSettings({
      portalLockEnabled:
        typeof body.portalLockEnabled === 'boolean' ? body.portalLockEnabled : undefined,
      omnirouteBaseUrl:
        typeof body.omnirouteBaseUrl === 'string' ? body.omnirouteBaseUrl : undefined,
      omnirouteDefaultModel:
        typeof body.omnirouteDefaultModel === 'string' ? body.omnirouteDefaultModel : undefined,
      whoisCliPath:
        typeof body.whoisCliPath === 'string' ? body.whoisCliPath : undefined,
    });
    const engine = getEngineStatus();
    const aiProviders = await getAiProvidersStatus();
    res.json({
      ok: true,
      ...engine,
      portalLockEnabled: isPortalLocked(),
      hasAdmin: hasConfiguredAdmin(),
      serverSettings: {
        omnirouteBaseUrl: next.omnirouteBaseUrl,
        omnirouteDefaultModel: next.omnirouteDefaultModel,
        whoisCliPath: next.whoisCliPath,
      },
      aiProviders,
    });
  });

  app.get('/api/tlds/iana', requireAuth, async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const all = await getAllIanaTlds();
    const filtered = q ? all.filter((t) => t.includes(q)) : all;
    res.json({
      total: all.length,
      tlds: filtered.slice(0, 250),
    });
  });

  // ==========================================================================
  // SCANSIONI WHOIS / RDAP, LIVE MONITOR SSE, MODIFICA & EXPORT EXCEL
  // ==========================================================================
  app.get('/api/scans', requireAuth, (_req, res) => {
    res.json({ scans: scanManager.listSummaries() });
  });

  app.post('/api/scans', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const brandName = String(body.brandName || '').trim();
      const keywords: string[] = Array.isArray(body.keywords)
        ? body.keywords.map(String)
        : typeof body.keyword === 'string'
          ? [body.keyword]
          : [];
      const tlds: string[] = Array.isArray(body.tlds) ? body.tlds.map(String) : [];
      const categories: TldCategoryId[] = Array.isArray(body.categories) ? body.categories : [];
      const protocolMode: ProtocolMode =
        body.protocolMode === 'double_verify' ||
        body.protocolMode === 'rdap_only' ||
        body.protocolMode === 'whois_only'
          ? body.protocolMode
          : 'hybrid';
      const rateProfile: RateLimitProfile =
        body.rateProfile === 'prudent' || body.rateProfile === 'fast'
          ? body.rateProfile
          : 'balanced';

      const job = await scanManager.createScan({
        brandName,
        keywords,
        tlds,
        categories,
        protocolMode,
        rateProfile,
        bypassCache: Boolean(body.bypassCache),
        partner: req.partner!,
      });

      res.status(201).json({ job });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Errore avvio scansione.' });
    }
  });

  app.get('/api/scans/:id', requireAuth, (req, res) => {
    const job = scanManager.getJob(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    res.json({ job });
  });

  app.delete('/api/scans/:id', requireAuth, (req, res) => {
    const deleted = scanManager.deleteJob(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/scans/:id/stream', requireAuth, (req, res) => {
    const ok = scanManager.subscribe(String(req.params.id), res);
    if (!ok) {
      res.status(404).json({ error: 'Audit non trovato.' });
    }
  });

  app.post('/api/scans/:id/pause', requireAuth, (req, res) => {
    const job = scanManager.pauseScan(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    res.json({ job });
  });

  app.post('/api/scans/:id/resume', requireAuth, (req, res) => {
    const job = scanManager.resumeScan(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    res.json({ job });
  });

  app.post('/api/scans/:id/cancel', requireAuth, (req, res) => {
    const job = scanManager.cancelScan(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    res.json({ job });
  });

  app.patch('/api/scans/:id/results/:domain', requireAuth, (req, res) => {
    const updated = scanManager.updateDomainResult(
      String(req.params.id),
      decodeURIComponent(String(req.params.domain)),
      req.body ?? {}
    );
    if (!updated) {
      res.status(404).json({ error: 'Risultato dominio non trovato.' });
      return;
    }
    res.json({ result: updated });
  });

  app.post('/api/scans/:id/recheck', requireAuth, async (req, res) => {
    try {
      const domain = String(req.body?.domain || '').trim().toLowerCase();
      const protocolMode = req.body?.protocolMode as ProtocolMode | undefined;
      const updated = await scanManager.recheckSingleDomain(String(req.params.id), domain, protocolMode);
      if (!updated) {
        res.status(404).json({ error: 'Dominio non trovato in questo audit.' });
        return;
      }
      res.json({ result: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Errore durante la nuova verifica.' });
    }
  });

  app.get('/api/scans/:id/export.xlsx', requireAuth, async (req, res) => {
    const job = scanManager.getJob(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    try {
      const buffer = await generateExcelBuffer(job);
      const safeSlug = job.brandName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'audit';
      const dateStamp = new Date().toISOString().slice(0, 10);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="whois-${safeSlug}-${dateStamp}.xlsx"`
      );
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Errore generazione Excel.' });
    }
  });

  // ==========================================================================
  // REPORT AI SUL BRAND (OMNIROUTE + GEMINI)
  // ==========================================================================
  app.post('/api/scans/:id/ai-report', requireAuth, async (req, res) => {
    const job = scanManager.getJob(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Audit non trovato.' });
      return;
    }
    if (job.results.length === 0) {
      res.status(400).json({ error: 'Attendi almeno alcuni risultati prima di generare il report AI.' });
      return;
    }

    try {
      const report = await generateBrandReport({
        job,
        provider: req.body?.provider || 'auto',
        model: req.body?.model,
        clientContext: req.body?.clientContext,
      });
      scanManager.saveAiReport(job.id, report);
      res.json({ report });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Errore durante la generazione del report AI.',
      });
    }
  });

  app.patch('/api/scans/:id/ai-report', requireAuth, (req, res) => {
    const job = scanManager.getJob(String(req.params.id));
    if (!job || !job.aiReport) {
      res.status(404).json({ error: 'Report AI non trovato.' });
      return;
    }
    const body = req.body ?? {};
    const updatedReport = {
      ...job.aiReport,
      executiveSummary:
        typeof body.executiveSummary === 'string' ? body.executiveSummary : job.aiReport.executiveSummary,
      riskAssessment:
        typeof body.riskAssessment === 'string' ? body.riskAssessment : job.aiReport.riskAssessment,
      occupiedAnalysis:
        typeof body.occupiedAnalysis === 'string' ? body.occupiedAnalysis : job.aiReport.occupiedAnalysis,
      manualReviewGuidance:
        typeof body.manualReviewGuidance === 'string'
          ? body.manualReviewGuidance
          : job.aiReport.manualReviewGuidance,
      newGtldStrategy:
        typeof body.newGtldStrategy === 'string' ? body.newGtldStrategy : job.aiReport.newGtldStrategy,
      operatorCommentary:
        typeof body.operatorCommentary === 'string'
          ? body.operatorCommentary
          : job.aiReport.operatorCommentary,
    };
    scanManager.saveAiReport(job.id, updatedReport);
    res.json({ report: updatedReport });
  });

  // ==========================================================================
  // FRONTEND VITE (DEV) / DIST (PROD)
  // ==========================================================================
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Meridiana WHOIS] Server pronto su http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Meridiana WHOIS] Errore fatale avvio server:', err);
  process.exit(1);
});
