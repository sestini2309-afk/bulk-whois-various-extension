import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Download,
  History,
  LogOut,
  Menu,
  PlusCircle,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { AiReportView } from './components/AiReportView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { LoginView } from './components/LoginView.tsx';
import { NewScanPanel } from './components/NewScanPanel.tsx';
import { PartnersAdminView } from './components/PartnersAdminView.tsx';
import { ScanMonitorView } from './components/ScanMonitorView.tsx';
import type {
  AiBrandReport,
  DomainCheckResult,
  PartnerUser,
  ScanJob,
  ScanJobSummary,
  ServerLogEntry,
  SystemCapabilities,
} from './shared/types.ts';

type WorkspaceTab = 'new_scan' | 'monitor' | 'ai_report' | 'history' | 'partners';

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [partner, setPartner] = useState<PartnerUser | null>(null);
  const [portalLockEnabled, setPortalLockEnabled] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('new_scan');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [systemStatus, setSystemStatus] = useState<SystemCapabilities | null>(null);
  const [scanSummaries, setScanSummaries] = useState<ScanJobSummary[]>([]);
  const [activeJob, setActiveJob] = useState<ScanJob | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  // Controllo sessione partner all'avvio
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        const data = await res.json();
        setPortalLockEnabled(Boolean(data.portalLockEnabled));
        if (res.ok && data.authenticated && data.partner) {
          setPartner(data.partner);
        }
      } catch {
        // non autenticato
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  const fetchSystemStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/system/status', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSystemStatus(data);
      }
    } catch {
      // ignora
    }
  }, []);

  const fetchScanSummaries = useCallback(async () => {
    try {
      const res = await fetch('/api/scans', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setScanSummaries(data.scans || []);
      }
    } catch {
      // ignora
    }
  }, []);

  useEffect(() => {
    if (!partner) return;
    void fetchSystemStatus();
    void fetchScanSummaries();
  }, [partner, fetchSystemStatus, fetchScanSummaries]);

  // Connessione SSE live verso il server quando l'audit attivo è in corso o in pausa
  useEffect(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    if (!partner || !activeJob) return;
    if (activeJob.state !== 'running' && activeJob.state !== 'paused') return;

    const es = new EventSource(`/api/scans/${activeJob.id}/stream`, {
      withCredentials: true,
    });
    eventSourceRef.current = es;

    es.addEventListener('log', (ev) => {
      try {
        const entry = JSON.parse((ev as MessageEvent).data) as ServerLogEntry;
        setActiveJob((prev) => {
          if (!prev || prev.id !== activeJob.id) return prev;
          if (prev.logs.some((l) => l.id === entry.id)) return prev;
          const nextLogs = [...prev.logs, entry];
          if (nextLogs.length > 1000) nextLogs.splice(0, nextLogs.length - 1000);
          return { ...prev, logs: nextLogs };
        });
      } catch {
        // ignora
      }
    });

    es.addEventListener('result', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          result: DomainCheckResult;
          completedDomains: number;
          totalDomains: number;
          counts: ScanJob['counts'];
          activeHosts: ScanJob['activeHosts'];
        };
        setActiveJob((prev) => {
          if (!prev || prev.id !== activeJob.id) return prev;
          const idx = prev.results.findIndex((r) => r.domain === payload.result.domain);
          const nextResults = [...prev.results];
          if (idx >= 0) nextResults[idx] = payload.result;
          else nextResults.push(payload.result);
          return {
            ...prev,
            results: nextResults,
            completedDomains: payload.completedDomains,
            totalDomains: payload.totalDomains,
            counts: payload.counts,
            activeHosts: payload.activeHosts,
          };
        });
      } catch {
        // ignora
      }
    });

    es.addEventListener('status', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          state: ScanJob['state'];
          completedDomains: number;
          totalDomains: number;
          counts: ScanJob['counts'];
          activeHosts: ScanJob['activeHosts'];
        };
        setActiveJob((prev) => {
          if (!prev || prev.id !== activeJob.id) return prev;
          return {
            ...prev,
            state: payload.state,
            completedDomains: payload.completedDomains,
            totalDomains: payload.totalDomains,
            counts: payload.counts,
            activeHosts: payload.activeHosts,
          };
        });
        void fetchScanSummaries();
      } catch {
        // ignora
      }
    });

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [partner, activeJob?.id, activeJob?.state, fetchScanSummaries]);

  const handleOpenScan = async (id: string) => {
    try {
      const res = await fetch(`/api/scans/${id}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setActiveJob(data.job);
        setActiveTab('monitor');
        setMobileNavOpen(false);
      }
    } catch {
      // ignora
    }
  };

  const handleDeleteScan = async (id: string) => {
    const res = await fetch(`/api/scans/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setScanSummaries((prev) => prev.filter((s) => s.id !== id));
      if (activeJob?.id === id) {
        setActiveJob(null);
      }
    }
  };

  const handleScanCreated = (job: ScanJob) => {
    setActiveJob(job);
    setActiveTab('monitor');
    void fetchScanSummaries();
  };

  const handleResultPatched = (updated: DomainCheckResult) => {
    setActiveJob((prev) => {
      if (!prev) return prev;
      const nextResults = prev.results.map((r) => (r.domain === updated.domain ? updated : r));
      const counts = {
        available: 0,
        registered: 0,
        manual_review: 0,
        reserved: 0,
      };
      for (const r of nextResults) counts[r.status]++;
      return { ...prev, results: nextResults, counts };
    });
  };

  const handleReportSaved = (report: AiBrandReport) => {
    setActiveJob((prev) => (prev ? { ...prev, aiReport: report, hasAiReport: true } : prev));
    void fetchScanSummaries();
  };

  const handleLogout = async () => {
    const res = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    if (data.portalLockEnabled) {
      setPartner(null);
      setActiveJob(null);
      setScanSummaries([]);
    } else {
      setActiveTab('partners');
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Verifica sessione partner...
      </div>
    );
  }

  if (!partner) {
    return <LoginView onAuthenticated={(p) => setPartner(p)} />;
  }

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    disabled?: boolean;
  }> = [
    { id: 'new_scan', label: 'Nuova verifica', icon: PlusCircle },
    { id: 'monitor', label: 'Monitor & Risultati', icon: Activity, disabled: !activeJob },
    { id: 'ai_report', label: 'Report AI Brand', icon: Sparkles, disabled: !activeJob },
    { id: 'history', label: 'Storico Audit', icon: History },
    { id: 'partners', label: 'Partner & Sistema', icon: Shield },
  ];

  const breadcrumbLabel = (() => {
    switch (activeTab) {
      case 'new_scan':
        return 'Nuova verifica domini';
      case 'monitor':
        return activeJob ? `Monitor · ${activeJob.brandName}` : 'Monitor & Risultati';
      case 'ai_report':
        return activeJob ? `Report AI · ${activeJob.brandName}` : 'Report AI Brand';
      case 'history':
        return 'Storico Audit';
      case 'partners':
        return 'Partner & Sistema';
    }
  })();

  const SidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-slate-200">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
          Meridiana WHOIS
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700"
          aria-label="Chiudi menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full h-10 px-3 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {item.id === 'monitor' && activeJob?.state === 'running' && (
                <span className="ml-auto w-2 h-2 rounded-full bg-blue-400 animate-pulse shrink-0" />
              )}
            </button>
          );
        })}

        {/* Accesso rapido agli ultimi 4 audit */}
        {scanSummaries.length > 0 && (
          <div className="pt-6 mt-6 border-t border-slate-100 px-2">
            <div className="text-xs font-medium text-slate-400 mb-2 px-1">Audit recenti</div>
            <div className="space-y-1">
              {scanSummaries.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleOpenScan(s.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs transition-colors cursor-pointer ${
                    activeJob?.id === s.id
                      ? 'bg-blue-50 text-blue-800 font-medium'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="truncate">{s.brandName}</div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5">
                    {s.counts.available} lib · {s.counts.registered} occ · {s.counts.manual_review} dub
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Profilo partner autenticato */}
      <div className="p-4 border-t border-slate-200 shrink-0">
        {!portalLockEnabled ? (
          <button
            type="button"
            onClick={() => {
              setActiveTab('partners');
              setMobileNavOpen(false);
            }}
            className="w-full text-left px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-slate-900">Accesso libero attivo</div>
            <div className="text-[11px] text-blue-700 mt-0.5">Configura password post-deploy</div>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">{partner.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{partner.company}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Esci dal portale"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Desktop fissa */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Drawer Sidebar Mobile */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[80vw] h-full">{SidebarContent}</div>
          <div className="flex-1 bg-slate-950/40" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Colonna Principale */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb a sinistra, max 1 azione primaria a destra */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Apri navigazione"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Portale Partner</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-medium text-slate-900 truncate">{breadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeJob && activeTab !== 'new_scan' ? (
              <a
                href={`/api/scans/${activeJob.id}/export.xlsx`}
                className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Esporta Excel</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Storico ({scanSummaries.length})
              </button>
            )}
          </div>
        </header>

        {/* Contenuto Principale */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-8">
          {activeTab === 'new_scan' && (
            <NewScanPanel systemStatus={systemStatus} onScanCreated={handleScanCreated} />
          )}

          {activeTab === 'monitor' && activeJob && (
            <ScanMonitorView
              job={activeJob}
              onJobUpdated={(j) => setActiveJob(j)}
              onResultPatched={handleResultPatched}
              onOpenAiReport={() => setActiveTab('ai_report')}
            />
          )}

          {activeTab === 'ai_report' && activeJob && (
            <AiReportView
              job={activeJob}
              systemStatus={systemStatus}
              onReportSaved={handleReportSaved}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              scans={scanSummaries}
              activeScanId={activeJob?.id ?? null}
              onOpenScan={handleOpenScan}
              onDeleteScan={handleDeleteScan}
              onNewScan={() => setActiveTab('new_scan')}
            />
          )}

          {activeTab === 'partners' && (
            <PartnersAdminView
              currentPartner={partner}
              systemStatus={systemStatus}
              onRefreshStatus={() => void fetchSystemStatus()}
              onSessionUpdated={(updatedPartner, locked) => {
                setPartner(updatedPartner);
                setPortalLockEnabled(locked);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
