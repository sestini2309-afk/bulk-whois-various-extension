import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';
import { inferCategoryForTld } from '../src/shared/tlds.ts';
import type {
  AiBrandReport,
  DomainCheckResult,
  DomainStatus,
  PartnerUser,
  ProtocolMode,
  RateLimitProfile,
  RegistrationPriority,
  ScanJob,
  ScanJobSummary,
  ServerLogEntry,
  ServerLogLevel,
  TldCategoryId,
} from '../src/shared/types.ts';
import {
  checkDomainHybrid,
  ensureIanaBootstrap,
  RateLimitError,
  resolveRateLimitHost,
} from './whoisEngine.ts';

interface RateProfileConfig {
  maxConcurrency: number;
  perHostDelayMs: number;
  maxRetries: number;
  baseBackoffMs: number;
}

const RATE_PROFILES: Record<RateLimitProfile, RateProfileConfig> = {
  prudent: {
    maxConcurrency: 2,
    perHostDelayMs: 2200,
    maxRetries: 2,
    baseBackoffMs: 6000,
  },
  balanced: {
    maxConcurrency: 4,
    perHostDelayMs: 1200,
    maxRetries: 2,
    baseBackoffMs: 4500,
  },
  fast: {
    maxConcurrency: 6,
    perHostDelayMs: 650,
    maxRetries: 1,
    baseBackoffMs: 3000,
  },
};

interface QueuedTask {
  keyword: string;
  tld: string;
  domain: string;
  category: TldCategoryId;
  host: string;
  attempts: number;
  notBefore: number;
}

interface HostRateState {
  nextAllowedAt: number;
  cooldownUntil: number;
  throttleHits: number;
  inFlight: boolean;
}

interface ActiveJobRuntime {
  job: ScanJob;
  queue: QueuedTask[];
  hostStates: Map<string, HostRateState>;
  subscribers: Set<Response>;
  inFlightCount: number;
  timer: NodeJS.Timeout | null;
}

const SCANS_DIR = path.resolve(process.cwd(), 'data', 'scans');
const MAX_LOGS_PER_JOB = 1200;

function ensureScansDir(): void {
  if (!fs.existsSync(SCANS_DIR)) {
    fs.mkdirSync(SCANS_DIR, { recursive: true });
  }
}

class ScanManager {
  private runtimes = new Map<string, ActiveJobRuntime>();
  private cache = new Map<string, { result: DomainCheckResult; cachedAt: number }>();

  constructor() {
    this.loadPersistedScans();
  }

  private loadPersistedScans(): void {
    ensureScansDir();
    try {
      const files = fs.readdirSync(SCANS_DIR).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        try {
          const raw = fs.readFileSync(path.join(SCANS_DIR, file), 'utf-8');
          const job = JSON.parse(raw) as ScanJob;
          if (!job?.id) continue;
          // Se il server era stato riavviato durante una scansione, marchiamola come annullata/interrotta
          if (job.state === 'running' || job.state === 'paused') {
            job.state = 'cancelled';
            job.completedAt = job.completedAt || new Date().toISOString();
          }
          this.runtimes.set(job.id, {
            job,
            queue: [],
            hostStates: new Map(),
            subscribers: new Set(),
            inFlightCount: 0,
            timer: null,
          });
        } catch {
          // ignora file corrotti
        }
      }
    } catch {
      // ignora
    }
  }

  private persistJob(job: ScanJob): void {
    try {
      ensureScansDir();
      const target = path.join(SCANS_DIR, `${job.id}.json`);
      fs.writeFileSync(target, JSON.stringify(job), 'utf-8');
    } catch {
      // non blocca l'esecuzione
    }
  }

  private recomputeCounts(job: ScanJob): void {
    const counts = {
      available: 0,
      registered: 0,
      manual_review: 0,
      reserved: 0,
    };
    for (const r of job.results) {
      counts[r.status] = (counts[r.status] || 0) + 1;
    }
    job.counts = counts;
    job.completedDomains = job.results.length;
    job.hasAiReport = Boolean(job.aiReport);
  }

  private updateActiveHostsSnapshot(runtime: ActiveJobRuntime): void {
    const queuedByHost = new Map<string, number>();
    for (const item of runtime.queue) {
      queuedByHost.set(item.host, (queuedByHost.get(item.host) || 0) + 1);
    }
    const hosts: ScanJob['activeHosts'] = [];
    const now = Date.now();
    for (const [host, state] of runtime.hostStates.entries()) {
      const queued = queuedByHost.get(host) || 0;
      if (queued > 0 || state.inFlight || state.cooldownUntil > now || state.throttleHits > 0) {
        hosts.push({
          host,
          queued,
          cooldownUntil: state.cooldownUntil > now ? state.cooldownUntil : undefined,
          throttleHits: state.throttleHits,
        });
      }
    }
    runtime.job.activeHosts = hosts.slice(0, 20);
  }

  private emitSse(runtime: ActiveJobRuntime, event: string, payload: unknown): void {
    const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of runtime.subscribers) {
      try {
        res.write(data);
      } catch {
        runtime.subscribers.delete(res);
      }
    }
  }

  private pushLog(
    runtime: ActiveJobRuntime,
    entry: {
      level: ServerLogLevel;
      domain?: string;
      protocol?: string;
      server?: string;
      latencyMs?: number;
      message: string;
    }
  ): void {
    const log: ServerLogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...entry,
    };
    runtime.job.logs.push(log);
    if (runtime.job.logs.length > MAX_LOGS_PER_JOB) {
      runtime.job.logs.splice(0, runtime.job.logs.length - MAX_LOGS_PER_JOB);
    }
    this.emitSse(runtime, 'log', log);
  }

  public listSummaries(): ScanJobSummary[] {
    return Array.from(this.runtimes.values())
      .map((rt) => {
        const j = rt.job;
        return {
          id: j.id,
          brandName: j.brandName,
          keywords: j.keywords,
          categories: j.categories,
          protocolMode: j.protocolMode,
          rateProfile: j.rateProfile,
          state: j.state,
          createdAt: j.createdAt,
          completedAt: j.completedAt,
          createdBy: j.createdBy,
          totalDomains: j.totalDomains,
          completedDomains: j.completedDomains,
          counts: j.counts,
          hasAiReport: Boolean(j.aiReport),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getJob(id: string): ScanJob | null {
    return this.runtimes.get(id)?.job ?? null;
  }

  public deleteJob(id: string): boolean {
    const rt = this.runtimes.get(id);
    if (!rt) return false;
    if (rt.timer) clearTimeout(rt.timer);
    rt.job.state = 'cancelled';
    for (const res of rt.subscribers) {
      try {
        res.end();
      } catch {
        // ignora
      }
    }
    this.runtimes.delete(id);
    try {
      const file = path.join(SCANS_DIR, `${id}.json`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {
      // ignora
    }
    return true;
  }

  public subscribe(id: string, res: Response): boolean {
    const runtime = this.runtimes.get(id);
    if (!runtime) return false;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    runtime.subscribers.add(res);
    // Invia snapshot iniziale dello stato
    this.emitSse(runtime, 'snapshot', {
      state: runtime.job.state,
      completedDomains: runtime.job.completedDomains,
      totalDomains: runtime.job.totalDomains,
      counts: runtime.job.counts,
      activeHosts: runtime.job.activeHosts,
    });

    const keepalive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepalive);
        runtime.subscribers.delete(res);
      }
    }, 20000);

    res.on('close', () => {
      clearInterval(keepalive);
      runtime.subscribers.delete(res);
    });

    return true;
  }

  public async createScan(params: {
    brandName: string;
    keywords: string[];
    tlds: string[];
    categories: TldCategoryId[];
    protocolMode: ProtocolMode;
    rateProfile: RateLimitProfile;
    bypassCache?: boolean;
    partner: PartnerUser;
  }): Promise<ScanJob> {
    await ensureIanaBootstrap();

    const cleanKeywords = Array.from(
      new Set(
        params.keywords
          .map((k) =>
            k
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, '')
              .replace(/^www\./, '')
              .replace(/\.[a-z0-9.-]+$/, '') // rimuove eventuale estensione accidentale
              .replace(/[^a-z0-9-]/g, '')
              .replace(/^-+|-+$/g, '')
          )
          .filter((k) => k.length > 0 && k.length <= 63)
      )
    );

    const cleanTlds = Array.from(
      new Set(
        params.tlds
          .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
          .filter((t) => /^[a-z0-9-]+(\.[a-z0-9-]+)?$/.test(t))
      )
    );

    if (cleanKeywords.length === 0) {
      throw new Error('Inserire almeno una keyword valida (lettere, numeri o trattini).');
    }
    if (cleanTlds.length === 0) {
      throw new Error('Selezionare almeno un’estensione TLD da verificare.');
    }

    const tasks: QueuedTask[] = [];
    for (const kw of cleanKeywords) {
      for (const tld of cleanTlds) {
        const host = resolveRateLimitHost(tld, params.protocolMode);
        tasks.push({
          keyword: kw,
          tld,
          domain: `${kw}.${tld}`,
          category: inferCategoryForTld(tld),
          host,
          attempts: 0,
          notBefore: 0,
        });
      }
    }

    // Interleaving per host: distribuisce le query in round-robin tra registry diversi
    // in modo da ridurre drasticamente il rischio di ban sui singoli WHOIS/RDAP server!
    const interleaved = this.interleaveTasksByHost(tasks);

    const job: ScanJob = {
      id: crypto.randomUUID(),
      brandName: params.brandName.trim() || cleanKeywords[0],
      keywords: cleanKeywords,
      tlds: cleanTlds,
      categories: params.categories,
      protocolMode: params.protocolMode,
      rateProfile: params.rateProfile,
      state: 'running',
      createdAt: new Date().toISOString(),
      createdBy: {
        id: params.partner.id,
        name: params.partner.name,
        company: params.partner.company,
        email: params.partner.email,
      },
      totalDomains: interleaved.length,
      completedDomains: 0,
      counts: {
        available: 0,
        registered: 0,
        manual_review: 0,
        reserved: 0,
      },
      hasAiReport: false,
      results: [],
      logs: [],
      activeHosts: [],
    };

    const runtime: ActiveJobRuntime = {
      job,
      queue: interleaved,
      hostStates: new Map(),
      subscribers: new Set(),
      inFlightCount: 0,
      timer: null,
    };

    this.runtimes.set(job.id, runtime);
    this.pushLog(runtime, {
      level: 'info',
      message: `Avviata verifica "${job.brandName}" su ${interleaved.length} domini (${cleanKeywords.length} keyword × ${cleanTlds.length} estensioni) · Modalità: ${job.protocolMode} · Profilo anti-ban: ${job.rateProfile}`,
    });
    this.persistJob(job);

    // Avvia lo scheduler asincrono
    this.scheduleNext(runtime, Boolean(params.bypassCache));
    return job;
  }

  private interleaveTasksByHost(tasks: QueuedTask[]): QueuedTask[] {
    const buckets = new Map<string, QueuedTask[]>();
    for (const task of tasks) {
      const list = buckets.get(task.host) || [];
      list.push(task);
      buckets.set(task.host, list);
    }
    const result: QueuedTask[] = [];
    let added = true;
    while (added) {
      added = false;
      for (const list of buckets.values()) {
        const next = list.shift();
        if (next) {
          result.push(next);
          added = true;
        }
      }
    }
    return result;
  }

  private scheduleNext(runtime: ActiveJobRuntime, bypassCache: boolean): void {
    if (runtime.timer) {
      clearTimeout(runtime.timer);
      runtime.timer = null;
    }

    if (runtime.job.state !== 'running') {
      return;
    }

    if (runtime.queue.length === 0 && runtime.inFlightCount === 0) {
      runtime.job.state = 'completed';
      runtime.job.completedAt = new Date().toISOString();
      this.updateActiveHostsSnapshot(runtime);
      this.pushLog(runtime, {
        level: 'success',
        message: `Scansione completata: ${runtime.job.counts.available} liberi, ${runtime.job.counts.registered} occupati, ${runtime.job.counts.manual_review} da verificare manualmente, ${runtime.job.counts.reserved} riservati.`,
      });
      this.persistJob(runtime.job);
      this.emitSse(runtime, 'status', {
        state: runtime.job.state,
        completedDomains: runtime.job.completedDomains,
        totalDomains: runtime.job.totalDomains,
        counts: runtime.job.counts,
        activeHosts: runtime.job.activeHosts,
      });
      return;
    }

    const config = RATE_PROFILES[runtime.job.rateProfile] || RATE_PROFILES.balanced;
    const now = Date.now();
    let earliestWaitMs = Infinity;

    while (runtime.inFlightCount < config.maxConcurrency && runtime.queue.length > 0) {
      let chosenIndex = -1;

      for (let i = 0; i < runtime.queue.length; i++) {
        const candidate = runtime.queue[i];
        const hostState = runtime.hostStates.get(candidate.host) || {
          nextAllowedAt: 0,
          cooldownUntil: 0,
          throttleHits: 0,
          inFlight: false,
        };
        runtime.hostStates.set(candidate.host, hostState);

        if (hostState.inFlight) continue;

        const readyAt = Math.max(candidate.notBefore, hostState.nextAllowedAt, hostState.cooldownUntil);
        if (readyAt <= now) {
          chosenIndex = i;
          break;
        } else {
          earliestWaitMs = Math.min(earliestWaitMs, readyAt - now);
        }
      }

      if (chosenIndex === -1) break;

      const [task] = runtime.queue.splice(chosenIndex, 1);
      const hostState = runtime.hostStates.get(task.host)!;
      hostState.inFlight = true;
      runtime.inFlightCount++;
      this.updateActiveHostsSnapshot(runtime);

      void this.executeTask(runtime, task, config, bypassCache);
    }

    if (runtime.queue.length > 0 && Number.isFinite(earliestWaitMs)) {
      runtime.timer = setTimeout(
        () => this.scheduleNext(runtime, bypassCache),
        Math.max(120, Math.min(earliestWaitMs + 40, 2000))
      );
    }
  }

  private async executeTask(
    runtime: ActiveJobRuntime,
    task: QueuedTask,
    config: RateProfileConfig,
    bypassCache: boolean
  ): Promise<void> {
    const hostState = runtime.hostStates.get(task.host)!;
    const cacheKey = `${task.domain}|${runtime.job.protocolMode}`;
    const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minuti

    try {
      // Controllo cache server-side per evitare query duplicate ravvicinate allo stesso registrar
      if (!bypassCache) {
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
          const cloned: DomainCheckResult = {
            ...cached.result,
            checkedAt: new Date().toISOString(),
            manuallyEdited: false,
            operatorNotes: '',
            includeInExport: true,
          };
          this.pushLog(runtime, {
            level: 'info',
            domain: task.domain,
            protocol: `${cloned.protocolUsed.toUpperCase()} (CACHE)`,
            server: cloned.registryServer,
            latencyMs: 0,
            message: `Esito in cache recente (${cloned.status}) per ${task.domain} — query risparmiata al registry.`,
          });
          this.recordResult(runtime, cloned);
          return;
        }
      }

      const result = await checkDomainHybrid({
        keyword: task.keyword,
        tld: task.tld,
        category: task.category,
        protocolMode: runtime.job.protocolMode,
        callbacks: {
          onLog: (entry) => this.pushLog(runtime, entry),
        },
      });

      this.cache.set(cacheKey, { result, cachedAt: Date.now() });
      this.recordResult(runtime, result);

      const level: ServerLogLevel =
        result.status === 'available'
          ? 'success'
          : result.status === 'manual_review'
            ? 'warn'
            : 'info';

      this.pushLog(runtime, {
        level,
        domain: result.domain,
        protocol: result.protocolUsed.toUpperCase(),
        server: result.registryServer,
        latencyMs: result.latencyMs,
        message: `${result.domain} → ${this.italianStatusLabel(result.status)} (${result.confidence})${
          result.registrar ? ` · Registrar: ${result.registrar}` : ''
        }${result.doubtReason ? ` · ${result.doubtReason}` : ''}`,
      });
    } catch (err) {
      if (err instanceof RateLimitError) {
        hostState.throttleHits++;
        const backoffMs =
          (err.retryAfterSec ? err.retryAfterSec * 1000 : config.baseBackoffMs * Math.pow(2, task.attempts)) +
          Math.floor(Math.random() * 1200);
        hostState.cooldownUntil = Date.now() + backoffMs;

        if (task.attempts < config.maxRetries && runtime.job.state === 'running') {
          task.attempts++;
          task.notBefore = hostState.cooldownUntil;
          runtime.queue.push(task);
          this.pushLog(runtime, {
            level: 'throttle',
            domain: task.domain,
            protocol: 'ANTI-BAN',
            server: err.host,
            message: `Rate limit su ${err.host}: cooldown ${Math.round(backoffMs / 1000)}s applicato, nuovo tentativo #${task.attempts} pianificato per ${task.domain}.`,
          });
        } else {
          const manualResult: DomainCheckResult = {
            domain: task.domain,
            keyword: task.keyword,
            tld: task.tld,
            category: task.category,
            status: 'manual_review',
            originalStatus: 'manual_review',
            confidence: 'low',
            protocolUsed: 'none',
            registryServer: err.host,
            nameservers: [],
            eppStatuses: [],
            doubtReason: `Rate limit persistente sul server ${err.host} dopo ${task.attempts + 1} tentativi: verificare manualmente.`,
            latencyMs: 0,
            checkedAt: new Date().toISOString(),
            rawWhois: err.message,
            manuallyEdited: false,
            operatorNotes: '',
            priority: 'nessuna',
            includeInExport: true,
          };
          this.pushLog(runtime, {
            level: 'error',
            domain: task.domain,
            protocol: 'ANTI-BAN',
            server: err.host,
            message: `Limite tentativi raggiunto su ${err.host} per ${task.domain} → marcato Da verificare manualmente.`,
          });
          this.recordResult(runtime, manualResult);
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Errore imprevisto';
        const fallbackResult: DomainCheckResult = {
          domain: task.domain,
          keyword: task.keyword,
          tld: task.tld,
          category: task.category,
          status: 'manual_review',
          originalStatus: 'manual_review',
          confidence: 'low',
          protocolUsed: 'none',
          registryServer: task.host,
          nameservers: [],
          eppStatuses: [],
          doubtReason: `Errore durante la verifica: ${msg}`,
          latencyMs: 0,
          checkedAt: new Date().toISOString(),
          manuallyEdited: false,
          operatorNotes: '',
          priority: 'nessuna',
          includeInExport: true,
        };
        this.pushLog(runtime, {
          level: 'error',
          domain: task.domain,
          server: task.host,
          message: `Errore imprevisto per ${task.domain}: ${msg} → marcato Da verificare.`,
        });
        this.recordResult(runtime, fallbackResult);
      }
    } finally {
      const jitter = Math.floor(config.perHostDelayMs * (0.8 + Math.random() * 0.4));
      // Se l'host ha già avuto rate-limit in questa sessione, aumentiamo permanentemente il suo spacing
      const penaltyMultiplier = 1 + Math.min(hostState.throttleHits, 4) * 0.5;
      hostState.nextAllowedAt = Date.now() + Math.round(jitter * penaltyMultiplier);
      hostState.inFlight = false;
      runtime.inFlightCount = Math.max(0, runtime.inFlightCount - 1);
      this.updateActiveHostsSnapshot(runtime);
      this.scheduleNext(runtime, bypassCache);
    }
  }

  private recordResult(runtime: ActiveJobRuntime, result: DomainCheckResult): void {
    const existingIdx = runtime.job.results.findIndex((r) => r.domain === result.domain);
    if (existingIdx >= 0) {
      runtime.job.results[existingIdx] = result;
    } else {
      runtime.job.results.push(result);
    }
    this.recomputeCounts(runtime.job);
    this.updateActiveHostsSnapshot(runtime);
    this.emitSse(runtime, 'result', {
      result,
      completedDomains: runtime.job.completedDomains,
      totalDomains: runtime.job.totalDomains,
      counts: runtime.job.counts,
      activeHosts: runtime.job.activeHosts,
    });
    // Salva su disco ogni 5 risultati o al termine per ridurre I/O
    if (runtime.job.results.length % 5 === 0 || runtime.job.results.length === runtime.job.totalDomains) {
      this.persistJob(runtime.job);
    }
  }

  public pauseScan(id: string): ScanJob | null {
    const runtime = this.runtimes.get(id);
    if (!runtime || runtime.job.state !== 'running') return runtime?.job ?? null;
    runtime.job.state = 'paused';
    if (runtime.timer) {
      clearTimeout(runtime.timer);
      runtime.timer = null;
    }
    this.pushLog(runtime, {
      level: 'warn',
      message: 'Scansione messa in pausa dall’operatore.',
    });
    this.persistJob(runtime.job);
    this.emitSse(runtime, 'status', {
      state: runtime.job.state,
      completedDomains: runtime.job.completedDomains,
      totalDomains: runtime.job.totalDomains,
      counts: runtime.job.counts,
      activeHosts: runtime.job.activeHosts,
    });
    return runtime.job;
  }

  public resumeScan(id: string): ScanJob | null {
    const runtime = this.runtimes.get(id);
    if (!runtime || runtime.job.state !== 'paused') return runtime?.job ?? null;
    runtime.job.state = 'running';
    this.pushLog(runtime, {
      level: 'info',
      message: `Scansione ripresa (${runtime.queue.length} domini rimanenti in coda).`,
    });
    this.emitSse(runtime, 'status', {
      state: runtime.job.state,
      completedDomains: runtime.job.completedDomains,
      totalDomains: runtime.job.totalDomains,
      counts: runtime.job.counts,
      activeHosts: runtime.job.activeHosts,
    });
    this.scheduleNext(runtime, false);
    return runtime.job;
  }

  public cancelScan(id: string): ScanJob | null {
    const runtime = this.runtimes.get(id);
    if (!runtime) return null;
    if (runtime.timer) {
      clearTimeout(runtime.timer);
      runtime.timer = null;
    }
    runtime.queue = [];
    runtime.job.state = 'cancelled';
    runtime.job.completedAt = new Date().toISOString();
    this.updateActiveHostsSnapshot(runtime);
    this.pushLog(runtime, {
      level: 'warn',
      message: 'Scansione interrotta manualmente dall’operatore.',
    });
    this.persistJob(runtime.job);
    this.emitSse(runtime, 'status', {
      state: runtime.job.state,
      completedDomains: runtime.job.completedDomains,
      totalDomains: runtime.job.totalDomains,
      counts: runtime.job.counts,
      activeHosts: runtime.job.activeHosts,
    });
    return runtime.job;
  }

  public updateDomainResult(
    jobId: string,
    domain: string,
    patch: Partial<{
      status: DomainStatus;
      registrar: string;
      registrantName: string;
      registrantOrg: string;
      registrantCountry: string;
      expiresAt: string;
      whoisOverride: string | null;
      operatorNotes: string;
      priority: RegistrationPriority;
      includeInExport: boolean;
      doubtReason: string;
    }>
  ): DomainCheckResult | null {
    const runtime = this.runtimes.get(jobId);
    if (!runtime) return null;
    const item = runtime.job.results.find((r) => r.domain === domain);
    if (!item) return null;

    if (patch.status) {
      item.status = patch.status;
      if (patch.status === 'available' && patch.whoisOverride === undefined) {
        item.whoisOverride = '';
      }
    }
    if (typeof patch.registrar === 'string') item.registrar = patch.registrar.trim() || undefined;
    if (typeof patch.expiresAt === 'string') item.expiresAt = patch.expiresAt.trim() || undefined;
    if (typeof patch.whoisOverride === 'string') {
      item.whoisOverride = patch.whoisOverride;
    } else if (patch.whoisOverride === null) {
      item.whoisOverride = undefined;
    }
    if (typeof patch.operatorNotes === 'string') item.operatorNotes = patch.operatorNotes;
    if (patch.priority) item.priority = patch.priority;
    if (typeof patch.includeInExport === 'boolean') item.includeInExport = patch.includeInExport;
    if (typeof patch.doubtReason === 'string') item.doubtReason = patch.doubtReason.trim() || undefined;

    if (
      typeof patch.registrantName === 'string' ||
      typeof patch.registrantOrg === 'string' ||
      typeof patch.registrantCountry === 'string'
    ) {
      item.registrant = {
        ...item.registrant,
        name: typeof patch.registrantName === 'string' ? patch.registrantName.trim() || undefined : item.registrant?.name,
        organization:
          typeof patch.registrantOrg === 'string' ? patch.registrantOrg.trim() || undefined : item.registrant?.organization,
        country:
          typeof patch.registrantCountry === 'string'
            ? patch.registrantCountry.trim().toUpperCase() || undefined
            : item.registrant?.country,
      };
    }

    item.manuallyEdited = true;
    this.recomputeCounts(runtime.job);
    this.persistJob(runtime.job);
    this.emitSse(runtime, 'result', {
      result: item,
      completedDomains: runtime.job.completedDomains,
      totalDomains: runtime.job.totalDomains,
      counts: runtime.job.counts,
      activeHosts: runtime.job.activeHosts,
    });
    return item;
  }

  public async recheckSingleDomain(
    jobId: string,
    domain: string,
    protocolMode?: ProtocolMode
  ): Promise<DomainCheckResult | null> {
    const runtime = this.runtimes.get(jobId);
    if (!runtime) return null;
    const existing = runtime.job.results.find((r) => r.domain === domain);
    if (!existing) return null;

    const mode = protocolMode || runtime.job.protocolMode;
    this.pushLog(runtime, {
      level: 'info',
      domain,
      protocol: mode.toUpperCase(),
      message: `Riesecuzione verifica manuale richiesta per ${domain} (modalità ${mode})...`,
    });

    const fresh = await checkDomainHybrid({
      keyword: existing.keyword,
      tld: existing.tld,
      category: existing.category,
      protocolMode: mode,
      callbacks: {
        onLog: (entry) => this.pushLog(runtime, entry),
      },
    });

    // Preserva note operatore e flag export esistenti
    fresh.operatorNotes = existing.operatorNotes;
    fresh.includeInExport = existing.includeInExport;
    fresh.priority = existing.priority;

    this.recordResult(runtime, fresh);
    this.persistJob(runtime.job);
    return fresh;
  }

  public saveAiReport(jobId: string, report: AiBrandReport): ScanJob | null {
    const runtime = this.runtimes.get(jobId);
    if (!runtime) return null;
    runtime.job.aiReport = report;
    runtime.job.hasAiReport = true;
    this.persistJob(runtime.job);
    return runtime.job;
  }

  private italianStatusLabel(status: DomainStatus): string {
    switch (status) {
      case 'available':
        return 'LIBERO';
      case 'registered':
        return 'OCCUPATO';
      case 'manual_review':
        return 'DA VERIFICARE';
      case 'reserved':
        return 'RISERVATO';
    }
  }
}

export const scanManager = new ScanManager();
