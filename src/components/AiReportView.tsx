import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, RefreshCw, Save, Sparkles } from 'lucide-react';
import { getCategoryLabel } from '../shared/tlds.ts';
import type { AiBrandReport, ScanJob, SystemCapabilities } from '../shared/types.ts';

interface AiReportViewProps {
  job: ScanJob;
  systemStatus: SystemCapabilities | null;
  onReportSaved: (report: AiBrandReport) => void;
}

export function AiReportView({ job, systemStatus, onReportSaved }: AiReportViewProps) {
  const omni = systemStatus?.aiProviders.omniroute;
  const gemini = systemStatus?.aiProviders.gemini;

  const [provider, setProvider] = useState<'auto' | 'omniroute' | 'gemini'>(
    omni?.configured ? 'omniroute' : 'gemini'
  );
  const [selectedModel, setSelectedModel] = useState<string>(
    omni?.defaultModel || gemini?.defaultModel || 'gemini-4-hydrogen'
  );
  const [clientContext, setClientContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Stato editabile del report generato prima dell'export Excel
  const [draftReport, setDraftReport] = useState<AiBrandReport | null>(job.aiReport ?? null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    setDraftReport(job.aiReport ?? null);
  }, [job.id, job.aiReport]);

  useEffect(() => {
    if (provider === 'omniroute') {
      setSelectedModel(omni?.defaultModel || omni?.models?.[0] || '');
    } else if (provider === 'gemini') {
      setSelectedModel(gemini?.defaultModel || 'gemini-4-hydrogen');
    }
  }, [provider, omni?.defaultModel, omni?.models, gemini?.defaultModel]);

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/scans/${job.id}/ai-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          provider,
          model: selectedModel || undefined,
          clientContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Impossibile generare il report AI.');
        return;
      }
      setDraftReport(data.report);
      onReportSaved(data.report);
    } catch {
      setError('Errore di rete durante la chiamata al motore AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!draftReport) return;
    setSavingDraft(true);
    setSavedOk(false);
    try {
      const res = await fetch(`/api/scans/${job.id}/ai-report`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(draftReport),
      });
      if (res.ok) {
        const data = await res.json();
        setDraftReport(data.report);
        onReportSaved(data.report);
        setSavedOk(true);
        setTimeout(() => setSavedOk(false), 2000);
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleCopyManualPrompt = async () => {
    const included = job.results.filter((r) => r.includeInExport);
    const lines = included.map(
      (r) =>
        `- ${r.domain} [${getCategoryLabel(r.category)}] => ${r.status.toUpperCase()} | Registrar: ${
          r.registrar || '-'
        } | Registrante: ${r.registrant?.organization || r.registrant?.name || '-'} ${
          r.doubtReason ? `| Dubbio: ${r.doubtReason}` : ''
        }`
    );
    const promptText = `Analizza questo audit WHOIS/RDAP per il brand "${job.brandName}" (keyword: ${job.keywords.join(
      ', '
    )}).\nTotale: ${included.length} | Liberi: ${job.counts.available} | Occupati: ${
      job.counts.registered
    } | Da verificare: ${job.counts.manual_review}.\n${
      clientContext ? `Contesto cliente: ${clientContext}\n` : ''
    }\nElenco domini:\n${lines.join('\n')}\n\nProduci un report strategico di Brand Protection con: Sintesi esecutiva, Rischi sui domini occupati, Domini liberi prioritari da registrare e Strategia New gTLD.`;

    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // ignora
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Report Strategico Brand AI
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Modulo opzionale su richiesta: non impatta le prestazioni delle verifiche WHOIS/RDAP. Supporta OmniRoute
            sul tuo server Debian e Gemini integrato, oppure la copia manuale del riepilogo.
          </p>
        </div>

        <a
          href={`/api/scans/${job.id}/export.xlsx`}
          className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Esporta Excel con Report</span>
        </a>
      </div>

      {/* Pannello configurazione on-demand */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Motore AI sul server</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as 'auto' | 'omniroute' | 'gemini')}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-blue-600"
            >
              <option value="omniroute" disabled={!omni?.configured}>
                OmniRoute {omni?.configured ? (omni.reachable ? '(Connesso)' : '(Configurato)') : '(Non configurato in .env)'}
              </option>
              <option value="gemini" disabled={!gemini?.configured}>
                Gemini Server-Side {gemini?.configured ? '(Pronto)' : '(Non configurato)'}
              </option>
            </select>
            <p className="text-[11px] text-slate-500 mt-1.5">
              {omni?.configured
                ? `Endpoint OmniRoute attivo: ${omni.baseUrlMasked}`
                : 'Su server Debian imposta OMNIROUTE_BASE_URL in .env per collegare i tuoi modelli OmniRoute.'}
            </p>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Modello</label>
            {provider === 'omniroute' && omni?.models && omni.models.length > 0 ? (
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {omni.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                placeholder="Es. gemini-4-hydrogen oppure ID modello OmniRoute"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
            )}
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Contesto Cliente (opzionale)
            </label>
            <input
              type="text"
              value={clientContext}
              onChange={(e) => setClientContext(e.target.value)}
              placeholder="Es. Settore moda, espansione mercato DACH e USA"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleCopyManualPrompt}
            className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedPrompt ? 'Riepilogo copiato negli appunti' : 'Copia dati per AI esterna'}</span>
          </button>

          <button
            type="button"
            disabled={generating || job.results.length === 0}
            onClick={handleGenerate}
            className="h-9 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            {generating ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {generating
                ? 'Elaborazione report in corso...'
                : draftReport
                  ? 'Rigenera report AI'
                  : 'Genera report strategico AI'}
            </span>
          </button>
        </div>
      </div>

      {/* Report generato & modificabile a monitor */}
      {draftReport && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Analisi Brand — {job.brandName}
              </h2>
              <div className="text-xs text-slate-500 mt-0.5 font-mono">
                {draftReport.provider.toUpperCase()} · {draftReport.model} ·{' '}
                {new Date(draftReport.generatedAt).toLocaleString('it-IT')}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {savedOk && (
                <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Salvato per export Excel
                </span>
              )}
              <button
                type="button"
                disabled={savingDraft}
                onClick={handleSaveEdits}
                className="h-8 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingDraft ? 'Salvataggio...' : 'Salva modifiche testo'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {(
              [
                { key: 'executiveSummary', label: 'Sintesi Esecutiva' },
                { key: 'riskAssessment', label: 'Valutazione Rischi Brand Protection' },
                { key: 'occupiedAnalysis', label: 'Analisi Domini Occupati & Registranti' },
                { key: 'manualReviewGuidance', label: 'Indicazioni sui Domini da Verificare Manualmente' },
                { key: 'newGtldStrategy', label: 'Strategia New gTLD & Estensioni Consigliate' },
                { key: 'operatorCommentary', label: 'Note Aggiuntive del Partner (opzionale)' },
              ] as const
            ).map((sec) => (
              <div key={sec.key}>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {sec.label}
                </label>
                <textarea
                  rows={sec.key === 'executiveSummary' ? 4 : 3}
                  value={draftReport[sec.key] || ''}
                  onChange={(e) =>
                    setDraftReport((prev) => (prev ? { ...prev, [sec.key]: e.target.value } : prev))
                  }
                  placeholder="Puoi modificare liberamente il testo prima di scaricare il file Excel..."
                  className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-800 leading-relaxed focus:outline-none focus:border-blue-600"
                />
              </div>
            ))}
          </div>

          {draftReport.priorityRecommendations.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Domini Liberi Prioritari Consigliati
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3">Dominio</th>
                      <th className="py-2.5 px-3">Urgenza</th>
                      <th className="py-2.5 px-3">Motivazione Strategica</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {draftReport.priorityRecommendations.map((rec, idx) => (
                      <tr key={`${rec.domain}-${idx}`}>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {rec.domain}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-semibold whitespace-nowrap ${
                            rec.urgency === 'Alta'
                              ? 'text-red-700'
                              : rec.urgency === 'Media'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {rec.urgency}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 leading-relaxed">
                          {rec.rationale}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
