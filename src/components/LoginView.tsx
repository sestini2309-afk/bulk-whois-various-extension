import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import type { PartnerUser } from '../shared/types.ts';

interface LoginViewProps {
  onAuthenticated: (partner: PartnerUser) => void;
}

const LOGIN_HERO_IMAGE = '/src/assets/images/login_portal_backdrop_1795112605447.jpg';

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Accesso non autorizzato.');
        return;
      }
      onAuthenticated(data.partner);
    } catch {
      setError('Impossibile contattare il server di autenticazione.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Colonna Sinistra: Identità editoriale e infrastruttura */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between bg-slate-900 text-white overflow-hidden">
        {!imageError ? (
          <img
            src={LOGIN_HERO_IMAGE}
            alt="Architettura infrastruttura domini Meridiana WHOIS"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/45" />

        <div className="relative z-10 p-10">
          <div className="text-lg font-semibold tracking-tight text-white font-display">
            Meridiana WHOIS
          </div>
        </div>

        <div className="relative z-10 p-10 space-y-6 max-w-lg">
          <h1 className="text-3xl xl:text-4xl font-semibold leading-tight tracking-tight text-white text-balance">
            Verifica domini ibrida RDAP e WHOIS per partner certificati.
          </h1>
          <p className="text-sm leading-relaxed text-slate-200/90">
            Interrogazione multi-protocollo con controllo anti-ban per registry, rilevamento automatico delle
            ambiguità, revisione a monitor e consegna Excel pronta per i clienti.
          </p>

          <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-6 text-xs">
            <div>
              <div className="font-mono text-base font-medium text-white tabular-nums">RDAP + 43</div>
              <div className="text-slate-300 mt-1">Motore ibrido</div>
            </div>
            <div>
              <div className="font-mono text-base font-medium text-white tabular-nums">7 Aree</div>
              <div className="text-slate-300 mt-1">ccTLD &amp; New gTLD</div>
            </div>
            <div>
              <div className="font-mono text-base font-medium text-white tabular-nums">Zero Dubbi</div>
              <div className="text-slate-300 mt-1">Flag manuale</div>
            </div>
          </div>
        </div>
      </div>

      {/* Colonna Destra: Form accesso riservato */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col justify-between bg-white px-6 py-10 sm:px-12 lg:px-20">
        <div className="flex items-center justify-between">
          <span className="lg:hidden text-lg font-semibold tracking-tight text-slate-900 font-display">
            Meridiana WHOIS
          </span>
          <div className="flex items-center gap-2 text-xs text-slate-500 ml-auto">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Accesso riservato ai partner registrati</span>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-12">
          <div className="space-y-2 mb-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Accedi al portale partner
            </h2>
            <p className="text-sm text-slate-600">
              Inserisci le credenziali aziendali assegnate per avviare audit WHOIS/RDAP e gestire i report clienti.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="partner-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email partner
              </label>
              <input
                id="partner-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@azienda.it"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="partner-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="partner-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Inserisci la tua password"
                  className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Nascondi password' : 'Mostra password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Verifica credenziali...' : 'Accedi al portale'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-6 border-t border-slate-100">
          <span>Portale riservato · Nessuna registrazione pubblica</span>
          <span>RDAP RFC 7483 · WHOIS RFC 3912</span>
        </div>
      </div>
    </div>
  );
}
