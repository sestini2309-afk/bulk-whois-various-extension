import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Lock, Plus, Save, Server, Trash2, Unlock, Users } from 'lucide-react';
import type { PartnerUser, SystemCapabilities } from '../shared/types.ts';

interface PartnersAdminViewProps {
  currentPartner: PartnerUser;
  systemStatus: SystemCapabilities | null;
  onRefreshStatus: () => void;
  onSessionUpdated: (partner: PartnerUser, locked: boolean) => void;
}

export function PartnersAdminView({
  currentPartner,
  systemStatus,
  onRefreshStatus,
  onSessionUpdated,
}: PartnersAdminViewProps) {
  const [partners, setPartners] = useState<PartnerUser[]>([]);
  const [loading, setLoading] = useState(false);

  // Setup Amministratore & Protezione Portale (post-installazione)
  const [setupName, setSetupName] = useState('');
  const [setupCompany, setSetupCompany] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupMsg, setSetupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lockBusy, setLockBusy] = useState(false);

  // Configurazione Server post-installazione (OmniRoute URL + Debian WHOIS)
  const [omniUrl, setOmniUrl] = useState(systemStatus?.serverSettings?.omnirouteBaseUrl || '');
  const [omniModel, setOmniModel] = useState(systemStatus?.serverSettings?.omnirouteDefaultModel || '');
  const [whoisPath, setWhoisPath] = useState(systemStatus?.serverSettings?.whoisCliPath || '');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form nuovo partner (solo admin)
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'partner' | 'admin'>('partner');
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Cambio password personale
  const [myNewPassword, setMyNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (systemStatus?.serverSettings) {
      setOmniUrl(systemStatus.serverSettings.omnirouteBaseUrl);
      setOmniModel(systemStatus.serverSettings.omnirouteDefaultModel);
      setWhoisPath(systemStatus.serverSettings.whoisCliPath);
    }
  }, [systemStatus?.serverSettings]);

  const loadPartners = async () => {
    if (currentPartner.role !== 'admin') return;
    setLoading(true);
    try {
      const res = await fetch('/api/partners', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setPartners(data.partners || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPartners();
  }, [currentPartner.role]);

  const handleCompleteAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupMsg(null);
    setLockBusy(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: setupName,
          company: setupCompany,
          email: setupEmail,
          password: setupPassword,
          enableLock: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSetupMsg({ type: 'err', text: data.error || 'Impossibile completare la configurazione.' });
        return;
      }
      setSetupName('');
      setSetupCompany('');
      setSetupEmail('');
      setSetupPassword('');
      setSetupMsg({
        type: 'ok',
        text: 'Account Amministratore salvato e accesso riservato tramite password attivato.',
      });
      onSessionUpdated(data.partner, true);
      onRefreshStatus();
      void loadPartners();
    } finally {
      setLockBusy(false);
    }
  };

  const handleToggleLock = async (enable: boolean) => {
    setSetupMsg(null);
    setLockBusy(true);
    try {
      const res = await fetch('/api/system/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ portalLockEnabled: enable }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSetupMsg({ type: 'err', text: data.error || 'Operazione non riuscita.' });
        return;
      }
      setSetupMsg({
        type: 'ok',
        text: enable
          ? 'Accesso riservato tramite password attivato.'
          : 'Blocco login temporaneamente disattivato (modalità libera).',
      });
      onSessionUpdated(currentPartner, Boolean(data.portalLockEnabled));
      onRefreshStatus();
    } finally {
      setLockBusy(false);
    }
  };

  const handleSaveServerSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsMsg(null);
    try {
      const res = await fetch('/api/system/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          omnirouteBaseUrl: omniUrl,
          omnirouteDefaultModel: omniModel,
          whoisCliPath: whoisPath,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsMsg({ type: 'err', text: data.error || 'Errore salvataggio impostazioni.' });
        return;
      }
      const omniStatus = data.aiProviders?.omniroute;
      if (omniUrl.trim()) {
        setSettingsMsg({
          type: omniStatus?.reachable ? 'ok' : 'err',
          text: omniStatus?.reachable
            ? `Impostazioni salvate · OmniRoute connesso (${omniStatus.models.length} modelli rilevati).`
            : `Impostazioni salvate · OmniRoute non ancora raggiungibile (${omniStatus?.error || 'verifica URL locale sul server Debian'}).`,
        });
      } else {
        setSettingsMsg({ type: 'ok', text: 'Impostazioni server salvate correttamente.' });
      }
      onRefreshStatus();
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    const res = await fetch('/api/partners', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, company, email, password, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormMsg({ type: 'err', text: data.error || 'Errore creazione partner.' });
      return;
    }
    setName('');
    setCompany('');
    setEmail('');
    setPassword('');
    setRole('partner');
    setFormMsg({ type: 'ok', text: `Partner ${data.partner.email} creato con successo.` });
    void loadPartners();
    onRefreshStatus();
  };

  const handleDeletePartner = async (id: string) => {
    const res = await fetch(`/api/partners/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setPartners((prev) => prev.filter((p) => p.id !== id));
      onRefreshStatus();
    }
  };

  const handleChangeMyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    const res = await fetch(`/api/partners/${currentPartner.id}/password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ password: myNewPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwdMsg({ type: 'err', text: data.error || 'Errore aggiornamento password.' });
      return;
    }
    setMyNewPassword('');
    setPwdMsg({ type: 'ok', text: 'Password aggiornata correttamente.' });
  };

  const isLocked = Boolean(systemStatus?.portalLockEnabled);
  const hasAdmin = Boolean(systemStatus?.hasAdmin);
  const isRealAccount = currentPartner.id !== 'setup-bypass-admin';

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Partner &amp; Configurazione Server
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configura le credenziali amministratore, la protezione tramite password per i partner e il collegamento a
          OmniRoute/Debian WHOIS quando desideri, anche dopo l’installazione sul server.
        </p>
      </div>

      {/* 1. Protezione Portale & Attivazione Accesso Riservato */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isLocked ? (
              <Lock className="w-4 h-4 text-emerald-700" />
            ) : (
              <Unlock className="w-4 h-4 text-amber-700" />
            )}
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Protezione Accesso Portale Partner
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isLocked
                  ? 'Accesso riservato attivo: il portale richiede email e password partner per accedere.'
                  : 'Modalità libera attiva (bypass login): puoi testare liberamente la piattaforma e attivare la password una volta installata sul server.'}
              </p>
            </div>
          </div>

          {hasAdmin && (
            <button
              type="button"
              disabled={lockBusy}
              onClick={() => handleToggleLock(!isLocked)}
              className={`h-9 px-4 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                isLocked
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                  : 'border-blue-700 bg-blue-700 hover:bg-blue-800 text-white'
              }`}
            >
              {isLocked ? 'Disattiva temporaneamente login' : 'Attiva protezione password'}
            </button>
          )}
        </div>

        {!hasAdmin && (
          <form
            onSubmit={handleCompleteAdminSetup}
            className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nome Amministratore</label>
              <input
                type="text"
                required
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="Nome e Cognome"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Azienda</label>
              <input
                type="text"
                required
                value={setupCompany}
                onChange={(e) => setSetupCompany(e.target.value)}
                placeholder="La tua azienda"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email Admin</label>
              <input
                type="email"
                required
                value={setupEmail}
                onChange={(e) => setSetupEmail(e.target.value)}
                placeholder="admin@tuodominio.it"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Password Admin</label>
              <input
                type="password"
                required
                minLength={8}
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Min. 8 caratteri"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={lockBusy}
              className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Crea Admin e blocca
            </button>
          </form>
        )}

        {setupMsg && (
          <div
            className={`p-3 rounded-lg text-xs border ${
              setupMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {setupMsg.text}
          </div>
        )}
      </div>

      {/* 2. Collegamento Post-Installazione: OmniRoute & Debian WHOIS */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Impostazioni Server Debian &amp; OmniRoute
            </h2>
          </div>
          <button
            type="button"
            onClick={onRefreshStatus}
            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            Aggiorna diagnostica
          </button>
        </div>

        <form onSubmit={handleSaveServerSettings} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                URL locale OmniRoute (opzionale)
              </label>
              <input
                type="text"
                value={omniUrl}
                onChange={(e) => setOmniUrl(e.target.value)}
                placeholder="Es. http://127.0.0.1:20128/v1"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Inseriscilo una volta installato sul server collegato a OmniRoute.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Modello OmniRoute predefinito (opzionale)
              </label>
              <input
                type="text"
                value={omniModel}
                onChange={(e) => setOmniModel(e.target.value)}
                placeholder="Lascia vuoto per rilevamento automatico"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                I modelli esposti da OmniRoute compaiono automaticamente in Report AI.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Percorso binario Debian WHOIS (opzionale)
              </label>
              <input
                type="text"
                value={whoisPath}
                onChange={(e) => setWhoisPath(e.target.value)}
                placeholder="/usr/bin/whois (auto-rilevato)"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Stato attuale:{' '}
                <span className="font-mono text-slate-700">
                  {systemStatus?.debianWhoisAvailable
                    ? systemStatus.debianWhoisPath
                    : 'TCP 43 nativo (whois CLI non trovato)'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              IANA RDAP: {systemStatus?.ianaRdapTldCount ?? 0} TLD · IANA Totale:{' '}
              {systemStatus?.ianaTldTotalCount ?? 0} TLD
            </div>

            <button
              type="submit"
              disabled={settingsSaving}
              className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{settingsSaving ? 'Salvataggio...' : 'Salva impostazioni server'}</span>
            </button>
          </div>
        </form>

        {settingsMsg && (
          <div
            className={`p-3 rounded-lg text-xs border ${
              settingsMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {settingsMsg.text}
          </div>
        )}
      </div>

      {/* 3. Gestione Partner (solo Admin) */}
      {currentPartner.role === 'admin' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">Anagrafica Partner Registrati</h2>
          </div>

          <form
            onSubmit={handleCreatePartner}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end pb-5 border-b border-slate-200"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nome Referente</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Marco Rossi"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Azienda / Studio</label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Studio IP Milano"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email Accesso</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@azienda.it"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Password iniziale</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 caratteri"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ruolo</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'partner' | 'admin')}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
              >
                <option value="partner">Partner</option>
                <option value="admin">Amministratore</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Aggiungi Partner</span>
            </button>
          </form>

          {formMsg && (
            <div
              className={`p-3 rounded-lg text-xs border ${
                formMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {formMsg.text}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Partner</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Ruolo</th>
                  <th className="py-2.5 px-3">Ultimo Accesso</th>
                  <th className="py-2.5 px-3 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Caricamento partner...
                    </td>
                  </tr>
                ) : partners.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Nessun partner registrato finora. Crea il tuo account Amministratore sopra o aggiungi i partner
                      dopo l’installazione sul server.
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-slate-500">{p.company}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">{p.email}</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {p.role === 'admin' ? 'Amministratore' : 'Partner'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                        {p.lastLoginAt
                          ? new Date(p.lastLoginAt).toLocaleString('it-IT')
                          : 'Mai effettuato'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {p.id !== currentPartner.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeletePartner(p.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                            title="Revoca accesso partner"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-slate-400">Account corrente</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Sicurezza Account Personale (solo se loggato con account reale) */}
      {isRealAccount && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">Aggiorna la tua password</h2>
          </div>

          <form onSubmit={handleChangeMyPassword} className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              required
              minLength={8}
              value={myNewPassword}
              onChange={(e) => setMyNewPassword(e.target.value)}
              placeholder="Nuova password (min. 8 caratteri)"
              className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Salva nuova password
            </button>
          </form>

          {pwdMsg && (
            <div
              className={`text-xs flex items-center gap-1.5 ${
                pwdMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {pwdMsg.type === 'ok' && <Check className="w-3.5 h-3.5" />}
              <span>{pwdMsg.text}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
