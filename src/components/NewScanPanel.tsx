import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Globe,
  Play,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getTldsByCategory,
  TLD_CATALOG,
  TLD_CATEGORIES,
} from '../shared/tlds.ts';
import type {
  ProtocolMode,
  RateLimitProfile,
  ScanJob,
  SystemCapabilities,
  TldCategoryId,
} from '../shared/types.ts';

interface NewScanPanelProps {
  systemStatus: SystemCapabilities | null;
  onScanCreated: (job: ScanJob) => void;
}

export function NewScanPanel({ systemStatus, onScanCreated }: NewScanPanelProps) {
  const [brandName, setBrandName] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [selectedTlds, setSelectedTlds] = useState<Set<string>>(
    () =>
      new Set([
        'com',
        'net',
        'org',
        'info',
        'it',
        'eu',
        'de',
        'fr',
        'es',
        'uk',
        'ch',
        'app',
        'dev',
        'cloud',
        'shop',
        'store',
        'srl',
      ])
  );
  const [expandedCategory, setExpandedCategory] = useState<TldCategoryId | null>('generic');
  const [tldSearch, setTldSearch] = useState('');
  const [customTldInput, setCustomTldInput] = useState('');
  const [ianaSearch, setIanaSearch] = useState('');
  const [ianaResults, setIanaResults] = useState<string[]>([]);
  const [ianaTotal, setIanaTotal] = useState<number>(0);
  const [loadingIana, setLoadingIana] = useState(false);

  const [protocolMode, setProtocolMode] = useState<ProtocolMode>('hybrid');
  const [rateProfile, setRateProfile] = useState<RateLimitProfile>('balanced');
  const [bypassCache, setBypassCache] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedKeywords = useMemo(() => {
    return Array.from(
      new Set(
        keywordsInput
          .split(/[\n,;]+/)
          .map((s) =>
            s
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, '')
              .replace(/^www\./, '')
              .replace(/\.[a-z0-9.-]+$/, '')
              .replace(/[^a-z0-9-]/g, '')
              .replace(/^-+|-+$/g, '')
          )
          .filter((s) => s.length > 0)
      )
    );
  }, [keywordsInput]);

  const totalDomainQueries = parsedKeywords.length * selectedTlds.size;

  const selectedCountByCategory = useMemo(() => {
    const map: Record<TldCategoryId, number> = {
      generic: 0,
      europe: 0,
      americas: 0,
      asia: 0,
      oceania: 0,
      africa: 0,
      new_gtld: 0,
    };
    for (const entry of TLD_CATALOG) {
      if (selectedTlds.has(entry.tld)) {
        map[entry.category]++;
      }
    }
    return map;
  }, [selectedTlds]);

  const customOrIanaExtraTlds = useMemo(() => {
    const catalogSet = new Set(TLD_CATALOG.map((e) => e.tld));
    return Array.from(selectedTlds).filter((t) => !catalogSet.has(t));
  }, [selectedTlds]);

  // Ricerca live sull'intero registro IANA (~1.400+ estensioni)
  useEffect(() => {
    const q = ianaSearch.trim().toLowerCase().replace(/^\./, '');
    if (q.length < 2) {
      setIanaResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoadingIana(true);
      try {
        const res = await fetch(`/api/tlds/iana?q=${encodeURIComponent(q)}`, {
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          setIanaTotal(data.total || 0);
          setIanaResults(data.tlds || []);
        }
      } catch {
        // ignora
      } finally {
        setLoadingIana(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [ianaSearch]);

  const toggleTld = (tld: string) => {
    setSelectedTlds((prev) => {
      const next = new Set(prev);
      if (next.has(tld)) next.delete(tld);
      else next.add(tld);
      return next;
    });
  };

  const toggleWholeCategory = (catId: TldCategoryId, popularOnly = false) => {
    const entries = getTldsByCategory(catId).filter((e) => (popularOnly ? e.popular : true));
    const allSelected = entries.length > 0 && entries.every((e) => selectedTlds.has(e.tld));
    setSelectedTlds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const e of entries) next.delete(e.tld);
      } else {
        for (const e of entries) next.add(e.tld);
      }
      return next;
    });
  };

  const applyPreset = (preset: 'generic_new' | 'eu_generic' | 'global_popular' | 'all_curated' | 'clear') => {
    if (preset === 'clear') {
      setSelectedTlds(new Set());
      return;
    }
    if (preset === 'generic_new') {
      const list = TLD_CATALOG.filter((t) => t.category === 'generic' || (t.category === 'new_gtld' && t.popular));
      setSelectedTlds(new Set(list.map((t) => t.tld)));
      return;
    }
    if (preset === 'eu_generic') {
      const list = TLD_CATALOG.filter((t) => t.category === 'generic' || t.category === 'europe');
      setSelectedTlds(new Set(list.map((t) => t.tld)));
      return;
    }
    if (preset === 'global_popular') {
      const list = TLD_CATALOG.filter((t) => t.popular);
      setSelectedTlds(new Set(list.map((t) => t.tld)));
      return;
    }
    if (preset === 'all_curated') {
      setSelectedTlds(new Set(TLD_CATALOG.map((t) => t.tld)));
    }
  };

  const handleAddCustomTlds = () => {
    const items = customTldInput
      .split(/[\s,;]+/)
      .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
      .filter((t) => /^[a-z0-9-]+(\.[a-z0-9-]+)?$/.test(t));
    if (items.length === 0) return;
    setSelectedTlds((prev) => {
      const next = new Set(prev);
      for (const item of items) next.add(item);
      return next;
    });
    setCustomTldInput('');
  };

  const handleStartScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (parsedKeywords.length === 0) {
      setError('Inserisci almeno una keyword o radice di dominio valida.');
      return;
    }
    if (selectedTlds.size === 0) {
      setError('Seleziona almeno una categoria o estensione TLD.');
      return;
    }

    const activeCategories = TLD_CATEGORIES.map((c) => c.id).filter(
      (catId) => selectedCountByCategory[catId] > 0
    );
    if (customOrIanaExtraTlds.length > 0 && !activeCategories.includes('new_gtld')) {
      activeCategories.push('new_gtld');
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          brandName: brandName.trim() || parsedKeywords[0],
          keywords: parsedKeywords,
          tlds: Array.from(selectedTlds),
          categories: activeCategories,
          protocolMode,
          rateProfile,
          bypassCache,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Impossibile avviare la verifica.');
        return;
      }
      onScanCreated(data.job);
    } catch {
      setError('Errore di rete durante l’avvio della scansione.');
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedSeconds = useMemo(() => {
    if (totalDomainQueries === 0) return 0;
    const perDomainFactor = rateProfile === 'prudent' ? 1.1 : rateProfile === 'balanced' ? 0.55 : 0.35;
    const modeFactor = protocolMode === 'double_verify' ? 1.65 : 1;
    return Math.max(2, Math.round(totalDomainQueries * perDomainFactor * modeFactor));
  }, [totalDomainQueries, rateProfile, protocolMode]);

  return (
    <form onSubmit={handleStartScan} className="space-y-8">
      {/* Intestazione sezione */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Nuova verifica domini
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inserisci il brand e le keyword da analizzare, seleziona le categorie geografiche o New gTLD e avvia
            l’audit ibrido RDAP + WHOIS.
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
          {systemStatus?.debianWhoisAvailable ? 'Debian WHOIS attivo' : 'WHOIS TCP 43 attivo'} ·{' '}
          {systemStatus?.ianaRdapTldCount ?? 0} TLD RDAP
        </div>
      </div>

      {/* Blocco 1: Brand e Keyword */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          1. Identificazione Brand e Keyword
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <label htmlFor="brand-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nome del Brand / Cliente
            </label>
            <input
              id="brand-name"
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Es. Aurelia Robotics S.r.l."
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <p className="text-xs text-slate-500 mt-1.5">
              Compare nell’intestazione del file Excel finale e nel report strategico AI.
            </p>
          </div>

          <div className="lg:col-span-7">
            <label htmlFor="keyword-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Keyword / Radice dominio da verificare
            </label>
            <input
              id="keyword-input"
              type="text"
              required
              value={keywordsInput}
              onChange={(e) => setKeywordsInput(e.target.value)}
              placeholder="Es. aureliarobotics oppure aurelia, aurelia-group"
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-xs text-slate-500">
              <span>Inserisci una parola chiave o più varianti separate da virgola (senza estensione).</span>
              {parsedKeywords.length > 0 && (
                <span className="font-mono text-slate-700 tabular-nums">
                  {parsedKeywords.length} {parsedKeywords.length === 1 ? 'radice' : 'radici'}:{' '}
                  {parsedKeywords.slice(0, 4).join(', ')}
                  {parsedKeywords.length > 4 ? ` +${parsedKeywords.length - 4}` : ''}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Blocco 2: Selezione Categorie Geografiche & New gTLD */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2. Categorie Estensioni &amp; New gTLD
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seleziona intere aree geografiche, solo Generiche + New gTLD oppure personalizza singole estensioni.
            </p>
          </div>

          {/* Preset rapidi (pulsanti interattivi) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('generic_new')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Generiche + New gTLD
            </button>
            <button
              type="button"
              onClick={() => applyPreset('eu_generic')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Generiche + Europa
            </button>
            <button
              type="button"
              onClick={() => applyPreset('global_popular')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Principali Globale
            </button>
            <button
              type="button"
              onClick={() => applyPreset('all_curated')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Tutte ({TLD_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => applyPreset('clear')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
            >
              Azzera
            </button>
          </div>
        </div>

        {/* Griglia Categorie selezionabili */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TLD_CATEGORIES.map((cat) => {
            const entries = getTldsByCategory(cat.id);
            const selectedCount = selectedCountByCategory[cat.id];
            const isAllSelected = selectedCount === entries.length && entries.length > 0;
            const isExpanded = expandedCategory === cat.id;

            return (
              <div
                key={cat.id}
                className={`rounded-lg border transition-colors ${
                  selectedCount > 0
                    ? 'border-blue-600/50 bg-blue-50/30'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleWholeCategory(cat.id, false)}
                      className="flex items-start gap-2.5 text-left group cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          isAllSelected
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : selectedCount > 0
                              ? 'bg-blue-100 border-blue-600 text-blue-700'
                              : 'border-slate-300 bg-white group-hover:border-slate-400'
                        }`}
                      >
                        {isAllSelected ? (
                          <Check className="w-3 h-3" />
                        ) : selectedCount > 0 ? (
                          <span className="w-2 h-0.5 bg-blue-700" />
                        ) : null}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-slate-900 leading-tight">
                          {cat.name}
                        </div>
                        <div className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                          {selectedCount} / {entries.length} selezionate
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedCategory(isExpanded ? null : cat.id)}
                      aria-label={`Espandi ${cat.name}`}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => toggleWholeCategory(cat.id, true)}
                      className="text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      Solo principali
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedCategory(isExpanded ? null : cat.id)}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      {isExpanded ? 'Chiudi lista' : 'Scegli TLD'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pannello espanso per selezione puntuale TLD della categoria */}
        {expandedCategory && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-900">
                Estensioni in{' '}
                {TLD_CATEGORIES.find((c) => c.id === expandedCategory)?.name}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tldSearch}
                  onChange={(e) => setTldSearch(e.target.value)}
                  placeholder="Filtra estensione o paese..."
                  className="w-full h-8 pl-8 pr-3 rounded-md border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1.5 max-h-64 overflow-y-auto thin-scrollbar pr-1">
              {getTldsByCategory(expandedCategory)
                .filter((e) => {
                  const q = tldSearch.trim().toLowerCase().replace(/^\./, '');
                  if (!q) return true;
                  return e.tld.includes(q) || e.label.toLowerCase().includes(q);
                })
                .map((entry) => {
                  const active = selectedTlds.has(entry.tld);
                  return (
                    <button
                      key={entry.tld}
                      type="button"
                      onClick={() => toggleTld(entry.tld)}
                      title={entry.label}
                      className={`px-2.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-mono text-xs font-medium truncate">.{entry.tld}</div>
                      <div
                        className={`text-[11px] truncate ${
                          active ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {entry.label}
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Ricerca su TUTTE le estensioni IANA registrabili + Aggiunta custom */}
        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Cerca in tutto il registro IANA ({ianaTotal > 0 ? `${ianaTotal} TLD` : 'oltre 1.400 New gTLD'})
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ianaSearch}
                onChange={(e) => setIanaSearch(e.target.value)}
                placeholder="Digita almeno 2 lettere (es. luxury, bank, milano, wine)..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>
            {ianaSearch.trim().length >= 2 && (
              <div className="mt-2 p-2 rounded-lg border border-slate-200 bg-slate-50 max-h-36 overflow-y-auto thin-scrollbar">
                {loadingIana ? (
                  <div className="text-xs text-slate-500 py-1 px-2">Ricerca registro IANA...</div>
                ) : ianaResults.length === 0 ? (
                  <div className="text-xs text-slate-500 py-1 px-2">Nessun TLD IANA trovato.</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {ianaResults.map((tld) => {
                      const active = selectedTlds.has(tld);
                      return (
                        <button
                          key={tld}
                          type="button"
                          onClick={() => toggleTld(tld)}
                          className={`px-2 py-1 rounded text-xs font-mono border transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          .{tld}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Aggiungi estensioni personalizzate (separate da virgola o spazio)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customTldInput}
                onChange={(e) => setCustomTldInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTlds();
                  }
                }}
                placeholder="Es. .roma .milano .co.za .brand"
                className="flex-1 h-9 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleAddCustomTlds}
                className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aggiungi</span>
              </button>
            </div>
            {customOrIanaExtraTlds.length > 0 && (
              <div className="mt-2 text-xs text-slate-600">
                Extra selezionate ({customOrIanaExtraTlds.length}):{' '}
                <span className="font-mono text-slate-800">
                  {customOrIanaExtraTlds.map((t) => `.${t}`).join(', ')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Blocco 3: Motore Protocolli & Gestione Anti-Ban */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900">
            3. Protocollo di Interrogazione &amp; Protezione Anti-Ban
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <div className="text-xs font-medium text-slate-700 mb-2">Modalità Protocollo</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  id: 'hybrid' as ProtocolMode,
                  title: 'Ibrida (RDAP + WHOIS)',
                  desc: 'Usa RDAP ove disponibile, fallback automatico su WHOIS Debian/TCP 43 in caso di assenza o dubbio.',
                },
                {
                  id: 'double_verify' as ProtocolMode,
                  title: 'Doppia Verifica',
                  desc: 'Massima accuratezza: interroga sia RDAP che WHOIS e segnala come dubbio ogni discrepanza.',
                },
                {
                  id: 'rdap_only' as ProtocolMode,
                  title: 'Solo RDAP',
                  desc: 'Solo endpoint JSON IANA RDAP. I TLD senza RDAP vengono marcati Da verificare.',
                },
                {
                  id: 'whois_only' as ProtocolMode,
                  title: 'Solo WHOIS',
                  desc: 'Usa esclusivamente WHOIS Debian CLI (se presente) o TCP porta 43 con referral.',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProtocolMode(opt.id)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    protocolMode === opt.id
                      ? 'border-blue-700 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Profilo Anti-Ban &amp; Ritmo Query per Registry
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    id: 'prudent' as RateLimitProfile,
                    label: 'Prudente',
                    spec: '2 worker · 2.2s/host',
                  },
                  {
                    id: 'balanced' as RateLimitProfile,
                    label: 'Bilanciato',
                    spec: '4 worker · 1.2s/host',
                  },
                  {
                    id: 'fast' as RateLimitProfile,
                    label: 'Rapido',
                    spec: '6 worker · 0.65s/host',
                  },
                ].map((prof) => (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => setRateProfile(prof.id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      rateProfile === prof.id
                        ? 'border-blue-700 bg-blue-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">{prof.label}</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">{prof.spec}</div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Lo scheduler alterna automaticamente le richieste su registry diversi (round-robin per host) e applica
                backoff esponenziale con jitter su eventuali risposte 429 o rate-limit WHOIS.
              </p>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={bypassCache}
                onChange={(e) => setBypassCache(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Ignora cache recente (15 min) ed esegui interrogazioni dirette fresche su ogni registry</span>
            </label>
          </div>
        </div>
      </div>

      {/* Barra Avvio Audit */}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <div>
            <span className="text-slate-500">Domini in coda: </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{totalDomainQueries}</span>
          </div>
          <div>
            <span className="text-slate-500">Estensioni selezionate: </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{selectedTlds.size}</span>
          </div>
          {totalDomainQueries > 0 && (
            <div>
              <span className="text-slate-500">Durata stimata: </span>
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                ~{estimatedSeconds < 60 ? `${estimatedSeconds}s` : `${Math.ceil(estimatedSeconds / 60)} min`}
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || totalDomainQueries === 0}
          className="h-10 px-6 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>{submitting ? 'Avvio in corso...' : 'Avvia verifica domini'}</span>
        </button>
      </div>
    </form>
  );
}
