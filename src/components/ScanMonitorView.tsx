import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileSearch,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import {
  formatClientWhoisText,
  getClientCategoryLabel,
  TLD_CATEGORIES,
} from '../shared/tlds.ts';
import type {
  DomainCheckResult,
  DomainStatus,
  ProtocolMode,
  ScanJob,
  TldCategoryId,
} from '../shared/types.ts';

interface ScanMonitorViewProps {
  job: ScanJob;
  onJobUpdated: (job: ScanJob) => void;
  onResultPatched: (result: DomainCheckResult) => void;
  onOpenAiReport: () => void;
}

const STATUS_META: Record<
  DomainStatus,
  { label: string; textClass: string; rowTint: string }
> = {
  available: {
    label: 'Libero',
    textClass: 'text-emerald-700',
    rowTint: '',
  },
  registered: {
    label: 'Occupato',
    textClass: 'text-red-700',
    rowTint: '',
  },
  manual_review: {
    label: 'Da verificare',
    textClass: 'text-amber-700',
    rowTint: 'bg-amber-50/45',
  },
  reserved: {
    label: 'Riservato',
    textClass: 'text-indigo-700',
    rowTint: 'bg-indigo-50/25',
  },
};

function protocolLabel(p: DomainCheckResult['protocolUsed']): string {
  switch (p) {
    case 'rdap':
      return 'RDAP';
    case 'whois_debian':
      return 'WHOIS Debian';
    case 'whois_tcp':
      return 'WHOIS TCP 43';
    case 'rdap+whois':
      return 'RDAP + WHOIS';
    case 'none':
      return 'N/D';
  }
}

export function ScanMonitorView({
  job,
  onJobUpdated,
  onResultPatched,
  onOpenAiReport,
}: ScanMonitorViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | DomainStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TldCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showConsole, setShowConsole] = useState(true);
  const [inspectedDomain, setInspectedDomain] = useState<string | null>(null);
  const [recheckingDomain, setRecheckingDomain] = useState<string | null>(null);
  const [savingDomain, setSavingDomain] = useState<string | null>(null);
  const [controlBusy, setControlBusy] = useState(false);

  const consoleEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (showConsole && job.state === 'running' && consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [job.logs.length, showConsole, job.state]);

  const progressPct =
    job.totalDomains > 0 ? Math.min(100, Math.round((job.completedDomains / job.totalDomains) * 100)) : 0;

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return job.results.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (q) {
        const whoisCol = formatClientWhoisText(r);
        const hay = `${r.domain} ${getClientCategoryLabel(r.category)} ${whoisCol} ${
          r.operatorNotes || ''
        } ${r.doubtReason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [job.results, statusFilter, categoryFilter, searchQuery]);

  const inspectedItem = useMemo(
    () => (inspectedDomain ? job.results.find((r) => r.domain === inspectedDomain) ?? null : null),
    [inspectedDomain, job.results]
  );

  const includedCount = useMemo(
    () => job.results.filter((r) => r.includeInExport).length,
    [job.results]
  );

  const pendingManualInExport = useMemo(
    () => job.results.filter((r) => r.includeInExport && r.status === 'manual_review').length,
    [job.results]
  );

  const handleControl = async (action: 'pause' | 'resume' | 'cancel') => {
    setControlBusy(true);
    try {
      const res = await fetch(`/api/scans/${job.id}/${action}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        onJobUpdated(data.job);
      }
    } finally {
      setControlBusy(false);
    }
  };

  const patchResult = async (domain: string, patch: Record<string, unknown>) => {
    setSavingDomain(domain);
    try {
      const res = await fetch(
        `/api/scans/${job.id}/results/${encodeURIComponent(domain)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(patch),
        }
      );
      if (res.ok) {
        const data = await res.json();
        onResultPatched(data.result);
      }
    } finally {
      setSavingDomain(null);
    }
  };

  const handleBulkExportToggle = async (include: boolean) => {
    for (const item of filteredResults) {
      if (item.includeInExport !== include) {
        await patchResult(item.domain, { includeInExport: include });
      }
    }
  };

  const handleRecheck = async (domain: string, mode?: ProtocolMode) => {
    setRecheckingDomain(domain);
    try {
      const res = await fetch(`/api/scans/${job.id}/recheck`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ domain, protocolMode: mode }),
      });
      if (res.ok) {
        const data = await res.json();
        onResultPatched(data.result);
      }
    } finally {
      setRecheckingDomain(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Audit & Avanzamento */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                {job.brandName}
              </h1>
              {job.state === 'running' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                  Scansione attiva
                </span>
              )}
              {job.state === 'paused' && (
                <span className="text-xs font-medium text-amber-700">In pausa</span>
              )}
              {job.state === 'completed' && (
                <span className="text-xs font-medium text-emerald-700">Completata</span>
              )}
              {job.state === 'cancelled' && (
                <span className="text-xs font-medium text-slate-500">Interrotta</span>
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono text-slate-700">{job.keywords.join(', ')}</span>
              <span aria-hidden="true">·</span>
              <span>Modalità {job.protocolMode}</span>
              <span aria-hidden="true">·</span>
              <span>Anti-ban {job.rateProfile}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {includedCount} righe nell’Excel cliente
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {job.state === 'running' && (
              <>
                <button
                  type="button"
                  disabled={controlBusy}
                  onClick={() => handleControl('pause')}
                  className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pausa</span>
                </button>
                <button
                  type="button"
                  disabled={controlBusy}
                  onClick={() => handleControl('cancel')}
                  className="h-9 px-3.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-medium text-red-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Interrompi</span>
                </button>
              </>
            )}

            {job.state === 'paused' && (
              <>
                <button
                  type="button"
                  disabled={controlBusy}
                  onClick={() => handleControl('resume')}
                  className="h-9 px-3.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Riprendi</span>
                </button>
                <button
                  type="button"
                  disabled={controlBusy}
                  onClick={() => handleControl('cancel')}
                  className="h-9 px-3.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-medium text-red-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Interrompi</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onOpenAiReport}
              className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-700" />
              <span>{job.hasAiReport ? 'Vedi Report AI' : 'Report AI (opzionale)'}</span>
            </button>

            <a
              href={`/api/scans/${job.id}/export.xlsx`}
              className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Esporta Excel Cliente (.xlsx)</span>
            </a>
          </div>
        </div>

        {/* Progress bar & Metriche tabulari */}
        <div className="space-y-3">
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                job.state === 'completed'
                  ? 'bg-emerald-600'
                  : job.state === 'paused'
                    ? 'bg-amber-500'
                    : 'bg-blue-700'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-1">
            <div>
              <div className="text-xs text-slate-500">Avanzamento</div>
              <div className="text-lg font-semibold font-mono text-slate-900 tabular-nums">
                {job.completedDomains} / {job.totalDomains}{' '}
                <span className="text-xs font-normal text-slate-500">({progressPct}%)</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Liberi</div>
              <div className="text-lg font-semibold font-mono text-emerald-700 tabular-nums">
                {job.counts.available}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Occupati</div>
              <div className="text-lg font-semibold font-mono text-red-700 tabular-nums">
                {job.counts.registered}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Da verificare</div>
              <div className="text-lg font-semibold font-mono text-amber-700 tabular-nums">
                {job.counts.manual_review}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Riservati</div>
              <div className="text-lg font-semibold font-mono text-indigo-700 tabular-nums">
                {job.counts.reserved}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Console Live Operazioni Server */}
      <div className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowConsole((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-900/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-200">
            <Terminal className="w-4 h-4 text-slate-400" />
            <span>Monitor live attività server</span>
            <span className="text-slate-400 font-mono tabular-nums">
              · {job.logs.length} eventi
            </span>
            {job.activeHosts.length > 0 && (
              <span className="text-slate-400 font-mono tabular-nums">
                · {job.activeHosts.length} registry in coda
              </span>
            )}
          </div>
          {showConsole ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showConsole && (
          <div className="border-t border-slate-800">
            {job.activeHosts.length > 0 && (
              <div className="px-4 py-2 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-300">
                <span className="text-slate-400">Code per host:</span>
                {job.activeHosts.slice(0, 8).map((h) => (
                  <span key={h.host} className="tabular-nums">
                    {h.host} ({h.queued}
                    {h.throttleHits > 0 ? `, backoff×${h.throttleHits}` : ''})
                  </span>
                ))}
              </div>
            )}

            <div className="h-48 overflow-y-auto thin-scrollbar p-3.5 font-mono text-[11px] leading-relaxed space-y-1">
              {job.logs.length === 0 ? (
                <div className="text-slate-500">In attesa degli eventi dal server...</div>
              ) : (
                job.logs.slice(-150).map((log) => {
                  const time = new Date(log.timestamp).toLocaleTimeString('it-IT', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });
                  const colorClass =
                    log.level === 'success'
                      ? 'text-emerald-400'
                      : log.level === 'warn'
                        ? 'text-amber-300'
                        : log.level === 'throttle'
                          ? 'text-orange-300'
                          : log.level === 'error'
                            ? 'text-red-400'
                            : 'text-slate-300';
                  return (
                    <div key={log.id} className="flex items-start gap-2.5">
                      <span className="text-slate-500 shrink-0 tabular-nums">{time}</span>
                      {log.protocol && (
                        <span className="text-sky-400 shrink-0 w-24 truncate">
                          [{log.protocol}]
                        </span>
                      )}
                      <span className={`${colorClass} break-all flex-1`}>{log.message}</span>
                      {typeof log.latencyMs === 'number' && log.latencyMs > 0 && (
                        <span className="text-slate-500 shrink-0 tabular-nums">
                          {log.latencyMs}ms
                        </span>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={consoleEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Avviso discreto se ci sono ancora domini "Da verificare" prima dell'invio al cliente */}
      {pendingManualInExport > 0 && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>{pendingManualInExport}</strong>{' '}
              {pendingManualInExport === 1
                ? 'dominio è ancora in stato "Da verificare"'
                : 'domini sono ancora in stato "Da verificare"'}{' '}
              ed è incluso nell’Excel: confermalo manualmente o deselezionalo prima di inviare il file al cliente.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('manual_review')}
            className="text-amber-900 font-semibold underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
          >
            Mostra solo da verificare
          </button>
        </div>
      )}

      {/* Anteprima & Editor 1:1 del Report Excel Cliente (Colonne A–E) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: `Tutti (${job.results.length})` },
                { id: 'available', label: `Liberi (${job.counts.available})` },
                { id: 'registered', label: `Occupati (${job.counts.registered})` },
                { id: 'manual_review', label: `Da verificare (${job.counts.manual_review})` },
                { id: 'reserved', label: `Riservati (${job.counts.reserved})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | TldCategoryId)}
              aria-label="Filtra per categoria"
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="all">Tutte le categorie</option>
              {TLD_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca dominio, WHOIS, note..."
                className="h-9 w-56 pl-8 pr-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 pl-1">
              <button
                type="button"
                onClick={() => handleBulkExportToggle(true)}
                className="hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
              >
                Includi filtrati
              </button>
              <span>/</span>
              <button
                type="button"
                onClick={() => handleBulkExportToggle(false)}
                className="hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
              >
                Escludi
              </button>
            </div>
          </div>
        </div>

        {/* Barra esplicativa schema colonne Excel cliente */}
        <div className="px-4 py-2 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Anteprima diretta dell’Excel per il cliente (Colonne A–E modificabili a monitor). Clicca{' '}
            <strong className="font-medium text-slate-700">Ispeziona</strong> per dettagli tecnici RDAP/WHOIS grezzi.
          </span>
          <span className="font-mono tabular-nums hidden sm:inline">
            A: Dominio · B: Categoria · C: Stato · D: WHOIS · E: Note
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-3 w-10 text-center" title="Includi nel file Excel">
                  XLS
                </th>
                <th className="py-2.5 px-3">A · Dominio</th>
                <th className="py-2.5 px-3">B · Categoria</th>
                <th className="py-2.5 px-3">C · Stato</th>
                <th className="py-2.5 px-3 min-w-[290px]">D · WHOIS (se occupato / anonimato)</th>
                <th className="py-2.5 px-3 min-w-[220px]">E · Note (per il cliente)</th>
                <th className="py-2.5 px-3 text-right">Verifica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    {job.results.length === 0
                      ? 'Elaborazione prime risposte dai registry in corso...'
                      : 'Nessun dominio corrisponde ai filtri attuali.'}
                  </td>
                </tr>
              ) : (
                filteredResults.map((r) => {
                  const meta = STATUS_META[r.status];
                  const whoisValue = formatClientWhoisText(r);
                  return (
                    <tr
                      key={r.domain}
                      className={`hover:bg-slate-50 transition-colors ${meta.rowTint} ${
                        !r.includeInExport ? 'opacity-50' : ''
                      }`}
                    >
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={r.includeInExport}
                          onChange={(e) => patchResult(r.domain, { includeInExport: e.target.checked })}
                          aria-label={`Includi ${r.domain} in Excel`}
                          className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                        />
                      </td>

                      {/* Col A: Dominio */}
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">{r.domain}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {protocolLabel(r.protocolUsed)}
                          {r.manuallyEdited ? ' · Modificato' : ''}
                        </div>
                      </td>

                      {/* Col B: Categoria */}
                      <td className="py-2 px-3 whitespace-nowrap text-slate-700 font-medium">
                        {getClientCategoryLabel(r.category)}
                      </td>

                      {/* Col C: Stato (editabile inline) */}
                      <td className="py-2 px-3 whitespace-nowrap">
                        <select
                          value={r.status}
                          onChange={(e) =>
                            patchResult(r.domain, { status: e.target.value as DomainStatus })
                          }
                          aria-label={`Stato per ${r.domain}`}
                          className={`h-7 px-2 rounded border border-slate-200 bg-white font-semibold text-xs focus:outline-none focus:border-blue-600 cursor-pointer ${meta.textClass}`}
                        >
                          <option value="available">Libero</option>
                          <option value="registered">Occupato</option>
                          <option value="manual_review">Da verificare</option>
                          <option value="reserved">Riservato</option>
                        </select>
                        {r.doubtReason && r.status === 'manual_review' && (
                          <div
                            className="text-[11px] text-amber-700 mt-1 max-w-[190px] truncate"
                            title={r.doubtReason}
                          >
                            {r.doubtReason}
                          </div>
                        )}
                      </td>

                      {/* Col D: WHOIS (editabile inline, rispecchia esattamente la colonna D Excel) */}
                      <td className="py-2 px-3">
                        <InlineEditableCell
                          value={whoisValue}
                          saving={savingDomain === r.domain}
                          placeholder={
                            r.status === 'available'
                              ? '— (vuoto per dominio libero)'
                              : 'Inserisci dati WHOIS / Anonimato GDPR...'
                          }
                          onSave={(val) => patchResult(r.domain, { whoisOverride: val })}
                        />
                      </td>

                      {/* Col E: Note (editabile inline, rispecchia esattamente la colonna E Excel) */}
                      <td className="py-2 px-3">
                        <InlineEditableCell
                          value={r.operatorNotes}
                          saving={savingDomain === r.domain}
                          placeholder="Aggiungi nota manuale..."
                          onSave={(val) => patchResult(r.domain, { operatorNotes: val })}
                        />
                      </td>

                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRecheck(r.domain)}
                            disabled={recheckingDomain === r.domain}
                            title="Riesegui verifica live"
                            className="h-7 w-7 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                recheckingDomain === r.domain ? 'animate-spin' : ''
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectedDomain(r.domain)}
                            className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileSearch className="w-3.5 h-3.5" />
                            <span>Ispeziona</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer Laterale Ispettore Record & Modifica Completa */}
      {inspectedItem && (
        <RecordInspectorDrawer
          item={inspectedItem}
          rechecking={recheckingDomain === inspectedItem.domain}
          onClose={() => setInspectedDomain(null)}
          onSave={(patch) => patchResult(inspectedItem.domain, patch)}
          onRecheck={(mode) => handleRecheck(inspectedItem.domain, mode)}
        />
      )}
    </div>
  );
}

function InlineEditableCell({
  value,
  saving,
  placeholder,
  onSave,
}: {
  value: string;
  saving: boolean;
  placeholder: string;
  onSave: (val: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    if (draft !== value) {
      onSave(draft);
    }
  };

  return (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
      placeholder={placeholder}
      disabled={saving}
      title={draft || placeholder}
      className="w-full h-7 px-2 rounded border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none transition-colors"
    />
  );
}

function RecordInspectorDrawer({
  item,
  rechecking,
  onClose,
  onSave,
  onRecheck,
}: {
  item: DomainCheckResult;
  rechecking: boolean;
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
  onRecheck: (mode: ProtocolMode) => Promise<void>;
}) {
  const [status, setStatus] = useState<DomainStatus>(item.status);
  const [whoisColumnText, setWhoisColumnText] = useState(formatClientWhoisText(item));
  const [operatorNotes, setOperatorNotes] = useState(item.operatorNotes || '');
  const [rawTab, setRawTab] = useState<'rdap' | 'whois'>(item.rawRdap ? 'rdap' : 'whois');
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setStatus(item.status);
    setWhoisColumnText(formatClientWhoisText(item));
    setOperatorNotes(item.operatorNotes || '');
    setRawTab(item.rawRdap ? 'rdap' : 'whois');
  }, [item]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      status,
      whoisOverride: whoisColumnText,
      operatorNotes,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleResetAutoWhois = () => {
    const autoText = formatClientWhoisText({ ...item, status, whoisOverride: undefined });
    setWhoisColumnText(autoText);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold font-mono text-slate-900">{item.domain}</h2>
            <div className="text-xs text-slate-500 mt-0.5">
              {getClientCategoryLabel(item.category)} · {protocolLabel(item.protocolUsed)} · {item.registryServer} ·{' '}
              {item.latencyMs}ms
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi ispettore"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scrollbar p-6 space-y-6">
          {item.doubtReason && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Segnalazione accuratezza (solo interna)</div>
                <div className="mt-0.5 leading-relaxed">{item.doubtReason}</div>
              </div>
            </div>
          )}

          {/* Azioni di riesecuzione verifica sul singolo dominio */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">
              Riesegui verifica diretta dal server
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'hybrid', label: 'Ibrida' },
                  { id: 'double_verify', label: 'Doppia Verifica (RDAP+WHOIS)' },
                  { id: 'rdap_only', label: 'Solo RDAP' },
                  { id: 'whois_only', label: 'Solo WHOIS' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={rechecking}
                  onClick={() => onRecheck(m.id)}
                  className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${rechecking ? 'animate-spin' : ''}`} />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form Modifica Esatta delle Colonne Excel Cliente (C, D, E) */}
          <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Testo confermato per l’Excel del cliente
              </h3>
              {savedFeedback && (
                <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Salvato
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Colonna C · Stato Finale
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const next = e.target.value as DomainStatus;
                  setStatus(next);
                  if (next === 'available') setWhoisColumnText('');
                }}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="available">Libero</option>
                <option value="registered">Occupato</option>
                <option value="manual_review">Da verificare</option>
                <option value="reserved">Riservato</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-600">
                  Colonna D · WHOIS / Registrante / Anonimato
                </label>
                <button
                  type="button"
                  onClick={handleResetAutoWhois}
                  className="text-[11px] text-blue-700 hover:underline cursor-pointer"
                >
                  Ripristina da WHOIS automatico
                </button>
              </div>
              <textarea
                rows={2}
                value={whoisColumnText}
                onChange={(e) => setWhoisColumnText(e.target.value)}
                placeholder="Vuoto se libero. Se occupato: Titolare, Anonimato / Privacy GDPR, Registrar, Scadenza..."
                className="w-full p-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Colonna E · Note per il cliente
              </label>
              <textarea
                rows={3}
                value={operatorNotes}
                onChange={(e) => setOperatorNotes(e.target.value)}
                placeholder="Inserisci eventuali note destinate al cliente finale..."
                className="w-full p-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium cursor-pointer"
              >
                Salva modifiche per Excel
              </button>
            </div>
          </form>

          {/* Metadati Tecnici Estratti */}
          {(item.registrar || item.nameservers.length > 0 || item.eppStatuses.length > 0 || item.createdAt) && (
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-medium text-slate-600 mb-1">Dati estratti dal Registry</div>
                <div className="text-slate-800 space-y-1">
                  {item.registrar && <div>Registrar: {item.registrar}</div>}
                  {item.registrant?.organization && <div>Org: {item.registrant.organization}</div>}
                  {item.registrant?.name && <div>Nome: {item.registrant.name}</div>}
                  {item.registrant?.country && <div>Paese: {item.registrant.country}</div>}
                  {item.registrant?.privacyProtected && (
                    <div className="text-slate-500">Privacy / Anonimato GDPR rilevato</div>
                  )}
                </div>
              </div>
              <div>
                <div className="font-medium text-slate-600 mb-1">Date &amp; Nameserver</div>
                <div className="font-mono text-slate-800 space-y-0.5 text-[11px]">
                  {item.createdAt && <div>Creato: {item.createdAt.slice(0, 10)}</div>}
                  {item.expiresAt && <div>Scadenza: {item.expiresAt.slice(0, 10)}</div>}
                  {item.nameservers.slice(0, 4).map((ns) => (
                    <div key={ns} className="text-slate-600">
                      {ns}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Risposta Grezza RDAP / WHOIS */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-900">Risposta Grezza del Registry</div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setRawTab('rdap')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    rawTab === 'rdap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  RDAP JSON
                </button>
                <button
                  type="button"
                  onClick={() => setRawTab('whois')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    rawTab === 'whois' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  WHOIS Testo
                </button>
              </div>
            </div>

            <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-72 thin-scrollbar whitespace-pre-wrap break-all">
              {rawTab === 'rdap'
                ? item.rawRdap || 'Nessun payload RDAP registrato per questo dominio.'
                : item.rawWhois || 'Nessun output WHOIS registrato per questo dominio.'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
