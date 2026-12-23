import { GoogleGenAI, Type } from '@google/genai';
import { getCategoryLabel } from '../src/shared/tlds.ts';
import type { AiBrandReport, ScanJob } from '../src/shared/types.ts';
import { loadServerSettings } from './settings.ts';

const GEMINI_DEFAULT_MODEL = 'gemini-4-hydrogen';

function getOmniRouteConfig() {
  const settings = loadServerSettings();
  const baseUrl = (settings.omnirouteBaseUrl || process.env.OMNIROUTE_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const apiKey = (process.env.OMNIROUTE_API_KEY || '').trim();
  const defaultModel = (
    settings.omnirouteDefaultModel ||
    process.env.OMNIROUTE_DEFAULT_MODEL ||
    ''
  ).trim();
  return { baseUrl, apiKey, defaultModel };
}

function maskUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return url;
  }
}

export async function getAiProvidersStatus() {
  const omni = getOmniRouteConfig();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');

  let omniReachable = false;
  let omniModels: string[] = [];
  let omniError: string | undefined;

  if (omni.baseUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (omni.apiKey) headers.Authorization = `Bearer ${omni.apiKey}`;
      const res = await fetch(`${omni.baseUrl}/models`, {
        signal: controller.signal,
        headers,
      });
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as { data?: Array<{ id?: string }> };
        omniModels = (json.data || [])
          .map((m) => m.id)
          .filter((id): id is string => typeof id === 'string' && id.length > 0)
          .slice(0, 40);
        omniReachable = true;
      } else {
        omniError = `OmniRoute ha risposto con HTTP ${res.status}`;
      }
    } catch (err) {
      omniError = err instanceof Error ? err.message : 'Endpoint OmniRoute non raggiungibile';
    }
  }

  return {
    omniroute: {
      configured: Boolean(omni.baseUrl),
      reachable: omniReachable,
      baseUrlMasked: omni.baseUrl ? maskUrl(omni.baseUrl) : null,
      defaultModel: omni.defaultModel || omniModels[0] || null,
      models: omniModels,
      error: omniError,
    },
    gemini: {
      configured: geminiConfigured,
      defaultModel: GEMINI_DEFAULT_MODEL,
    },
  };
}

function buildBrandAnalysisPrompt(job: ScanJob, clientContext?: string): string {
  const included = job.results.filter((r) => r.includeInExport);
  const available = included.filter((r) => r.status === 'available');
  const registered = included.filter((r) => r.status === 'registered');
  const manual = included.filter((r) => r.status === 'manual_review');
  const reserved = included.filter((r) => r.status === 'reserved');

  const compactRows = included.slice(0, 220).map((r) => ({
    dominio: r.domain,
    categoria: getCategoryLabel(r.category),
    stato: r.status,
    affidabilita: r.confidence,
    protocollo: r.protocolUsed,
    registrar: r.registrar || '-',
    registrante: r.registrant?.organization || r.registrant?.name || (r.registrant?.privacyProtected ? 'GDPR/Privacy' : '-'),
    paese: r.registrant?.country || '-',
    scadenza: r.expiresAt || '-',
    dubbio: r.doubtReason || undefined,
    noteOperatore: r.operatorNotes || undefined,
  }));

  return `Sei un consulente senior italiano specializzato in Brand Protection, Proprietà Intellettuale digitale e strategia domini (IP & Domain Portfolio Advisory) per clienti enterprise.

Analizza i risultati reali dell'audit WHOIS/RDAP appena completato e produci un report strategico autorevole, concreto e pronto per essere presentato al cliente finale.

DATI AUDIT:
- Brand analizzato: ${job.brandName}
- Keyword verificate: ${job.keywords.join(', ')}
- Categorie analizzate: ${job.categories.map(getCategoryLabel).join(', ')}
- Modalità tecnica: ${job.protocolMode}
- Contesto aggiuntivo dal partner: ${clientContext?.trim() || 'Nessuna nota specifica.'}
- Riepilogo quantitativo: Totale=${included.length}, Liberi=${available.length}, Occupati=${registered.length}, Da verificare manualmente=${manual.length}, Riservati=${reserved.length}

DETTAGLIO DOMINI VERIFICATI (JSON):
${JSON.stringify(compactRows, null, 2)}

ISTRUZIONI:
1. Scrivi integralmente in italiano professionale, chiaro, senza frasi generiche o retoriche.
2. Basa ogni osservazione ESCLUSIVAMENTE sui domini e sui registranti realmente presenti nei dati forniti sopra.
3. Identifica rischi concreti (es. .com o .it occupati da terzi, registranti eterogenei, domini prossimi alla scadenza, gap nelle estensioni geografiche chiave o New gTLD).
4. In "priorityRecommendations", proponi fino a 8 domini LIBERI prioritari da registrare subito per proteggere il brand, con urgenza ("Alta", "Media" o "Bassa") e motivazione sintetica.
5. In "manualReviewGuidance", spiega in modo operativo come il team partner dovrebbe gestire i domini marcati "manual_review" (o conferma che non ci sono casi dubbi se sono 0).
6. In "newGtldStrategy", consiglia quali New gTLD difensive o commerciali hanno più senso per questo specifico brand.

Restituisci ESCLUSIVAMENTE un oggetto JSON valido con questa struttura:
{
  "executiveSummary": "string (2-3 paragrafi concisi)",
  "riskAssessment": "string (valutazione esposizione marchio e rischi cybersquatting/typosquatting)",
  "occupiedAnalysis": "string (analisi domini occupati, registrar, registranti pubblici/GDPR e scadenze rilevanti)",
  "priorityRecommendations": [
    { "domain": "esempio.it", "urgency": "Alta" | "Media" | "Bassa", "rationale": "string" }
  ],
  "manualReviewGuidance": "string",
  "newGtldStrategy": "string"
}`;
}

function normalizeParsedReport(
  raw: Record<string, unknown>,
  provider: 'omniroute' | 'gemini',
  model: string
): AiBrandReport {
  const recs = Array.isArray(raw.priorityRecommendations)
    ? raw.priorityRecommendations
        .map((item: Record<string, unknown>) => {
          const urg = String(item.urgency || 'Media');
          const urgency: 'Alta' | 'Media' | 'Bassa' =
            urg === 'Alta' || urg === 'Media' || urg === 'Bassa' ? urg : 'Media';
          return {
            domain: String(item.domain || ''),
            urgency,
            rationale: String(item.rationale || ''),
          };
        })
        .filter((r) => r.domain)
    : [];

  return {
    generatedAt: new Date().toISOString(),
    provider,
    model,
    executiveSummary: String(raw.executiveSummary || 'Sintesi non disponibile.'),
    riskAssessment: String(raw.riskAssessment || 'Valutazione rischi non disponibile.'),
    occupiedAnalysis: String(raw.occupiedAnalysis || 'Analisi domini occupati non disponibile.'),
    priorityRecommendations: recs,
    manualReviewGuidance: String(raw.manualReviewGuidance || 'Nessuna verifica manuale pendente.'),
    newGtldStrategy: String(raw.newGtldStrategy || 'Strategia New gTLD non disponibile.'),
  };
}

function extractJsonObject(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('La risposta del modello AI non contiene un oggetto JSON valido.');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

export async function generateBrandReport(params: {
  job: ScanJob;
  provider?: 'auto' | 'omniroute' | 'gemini';
  model?: string;
  clientContext?: string;
}): Promise<AiBrandReport> {
  const { job, clientContext } = params;
  const omni = getOmniRouteConfig();
  const requestedProvider = params.provider || 'auto';

  const useOmniRoute =
    requestedProvider === 'omniroute' ||
    (requestedProvider === 'auto' && Boolean(omni.baseUrl));

  const prompt = buildBrandAnalysisPrompt(job, clientContext);

  if (useOmniRoute) {
    if (!omni.baseUrl) {
      throw new Error('OmniRoute non è configurato nelle variabili d’ambiente del server (OMNIROUTE_BASE_URL).');
    }
    const targetModel = params.model?.trim() || omni.defaultModel || 'auto';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (omni.apiKey) headers.Authorization = `Bearer ${omni.apiKey}`;

    const res = await fetch(`${omni.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: targetModel,
        messages: [
          {
            role: 'system',
            content:
              'Sei un analista senior di Brand Protection e domini. Rispondi sempre e solo con un JSON valido conforme allo schema richiesto.',
          },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Errore OmniRoute HTTP ${res.status}: ${errBody.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('OmniRoute ha restituito una risposta vuota.');
    }
    const parsed = extractJsonObject(content);
    return normalizeParsedReport(parsed, 'omniroute', data.model || targetModel);
  }

  // Provider Gemini lato server tramite @google/genai
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Chiave GEMINI_API_KEY non configurata sul server (e OMNIROUTE_BASE_URL non impostato). Configura una chiave nei Secrets o collega OmniRoute.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const modelName = params.model?.trim() || GEMINI_DEFAULT_MODEL;
  const response = await ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: {
      systemInstruction:
        'Sei un consulente senior italiano di Brand Protection e registrazione domini internazionali. Rispondi esclusivamente in formato JSON valido e ben strutturato.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          riskAssessment: { type: Type.STRING },
          occupiedAnalysis: { type: Type.STRING },
          priorityRecommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                domain: { type: Type.STRING },
                urgency: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
          manualReviewGuidance: { type: Type.STRING },
          newGtldStrategy: { type: Type.STRING },
        },
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Il modello Gemini non ha prodotto contenuto per il report.');
  }
  const parsed = extractJsonObject(text);
  return normalizeParsedReport(parsed, 'gemini', modelName);
}
