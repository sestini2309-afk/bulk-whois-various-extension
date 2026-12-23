import React from 'react';
import { Download, FolderOpen, Plus, Trash2 } from 'lucide-react';
import type { ScanJobSummary } from '../shared/types.ts';

interface HistoryViewProps {
  scans: ScanJobSummary[];
  activeScanId: string | null;
  onOpenScan: (id: string) => void;
  onDeleteScan: (id: string) => void;
  onNewScan: () => void;
}

export function HistoryView({
  scans,
  activeScanId,
  onOpenScan,
  onDeleteScan,
  onNewScan,
}: HistoryViewProps) {
  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('it-IT', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const stateLabel = (state: ScanJobSummary['state']) => {
    switch (state) {
      case 'running':
        return 'In corso';
      case 'paused':
        return 'In pausa';
      case 'completed':
        return 'Completato';
      case 'cancelled':
        return 'Interrotto';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Storico Audit</h1>
          <p className="text-sm text-slate-600 mt-1">
            Archivio delle verifiche salvate sul server. Puoi riaprire qualsiasi audit per modificarlo a monitor o
            esportarlo in Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewScan}
          className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nuova verifica</span>
        </button>
      </div>

      {scans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="text-base font-semibold text-slate-900">Nessun audit archiviato</div>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Avvia la prima verifica domini per popolare lo storico e generare fogli Excel per i tuoi clienti.
          </p>
          <button
            type="button"
            onClick={onNewScan}
            className="mt-5 h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Avvia primo audit</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Brand &amp; Keyword</th>
                  <th className="py-3 px-4">Data / Operatore</th>
                  <th className="py-3 px-4">Stato</th>
                  <th className="py-3 px-4 text-right">Totale</th>
                  <th className="py-3 px-4 text-right">Liberi</th>
                  <th className="py-3 px-4 text-right">Occupati</th>
                  <th className="py-3 px-4 text-right">Da verificare</th>
                  <th className="py-3 px-4 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {scans.map((s) => (
                  <tr
                    key={s.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      activeScanId === s.id ? 'bg-blue-50/30' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{s.brandName}</div>
                      <div className="text-xs font-mono text-slate-500 truncate max-w-xs">
                        {s.keywords.join(', ')} · {s.protocolMode}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-mono text-slate-700 tabular-nums">{formatDate(s.createdAt)}</div>
                      <div className="text-xs text-slate-500">{s.createdBy.name}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {stateLabel(s.state)}
                      {s.hasAiReport ? ' · Report AI' : ''}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {s.completedDomains}/{s.totalDomains}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-medium text-emerald-700 tabular-nums">
                      {s.counts.available}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-medium text-red-700 tabular-nums">
                      {s.counts.registered}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-medium text-amber-700 tabular-nums">
                      {s.counts.manual_review}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenScan(s.id)}
                          className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Apri</span>
                        </button>
                        <a
                          href={`/api/scans/${s.id}/export.xlsx`}
                          className="h-8 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 inline-flex items-center gap-1"
                          title="Scarica Excel"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDeleteScan(s.id)}
                          title="Elimina audit"
                          className="h-8 px-2 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
