import { execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';
import { inferCategoryForTld } from '../src/shared/tlds.ts';
import type {
  ConfidenceLevel,
  DomainCheckResult,
  DomainStatus,
  ProtocolMode,
  ProtocolUsed,
  RegistrantInfo,
  TldCategoryId,
} from '../src/shared/types.ts';

const execFileAsync = promisify(execFile);

export class RateLimitError extends Error {
  public readonly host: string;
  public readonly retryAfterSec?: number;

  constructor(message: string, host: string, retryAfterSec?: number) {
    super(message);
    this.name = 'RateLimitError';
    this.host = host;
    this.retryAfterSec = retryAfterSec;
  }
}

export interface EngineCallbacks {
  onLog?: (entry: {
    level: 'info' | 'success' | 'warn' | 'error' | 'throttle';
    domain: string;
    protocol?: string;
    server?: string;
    latencyMs?: number;
    message: string;
  }) => void;
}

// Mappa curata dei server WHOIS autorevoli (copre i ccTLD/gTLD principali; per tutto il resto interroga IANA e mette in cache)
const CURATED_WHOIS_SERVERS: Record<string, string> = {
  com: 'whois.verisign-grs.com',
  net: 'whois.verisign-grs.com',
  cc: 'ccwhois.verisign-grs.com',
  tv: 'whois.nic.tv',
  org: 'whois.pir.org',
  info: 'whois.nic.info',
  biz: 'whois.nic.biz',
  name: 'whois.nic.name',
  pro: 'whois.nic.pro',
  mobi: 'whois.nic.mobi',
  asia: 'whois.nic.asia',
  tel: 'whois.nic.tel',
  jobs: 'whois.nic.jobs',
  travel: 'whois.nic.travel',
  cat: 'whois.nic.cat',
  aero: 'whois.aero',
  coop: 'whois.nic.coop',
  museum: 'whois.nic.museum',
  xxx: 'whois.nic.xxx',

  // Europa
  it: 'whois.nic.it',
  eu: 'whois.eu',
  de: 'whois.denic.de',
  fr: 'whois.nic.fr',
  uk: 'whois.nic.uk',
  'co.uk': 'whois.nic.uk',
  'org.uk': 'whois.nic.uk',
  nl: 'whois.domain-registry.nl',
  be: 'whois.dns.be',
  ch: 'whois.nic.ch',
  li: 'whois.nic.li',
  at: 'whois.nic.at',
  pt: 'whois.dns.pt',
  pl: 'whois.dns.pl',
  se: 'whois.iis.se',
  no: 'whois.norid.no',
  dk: 'whois.punktum.dk',
  fi: 'whois.fi',
  ie: 'whois.weare.ie',
  cz: 'whois.nic.cz',
  sk: 'whois.sk-nic.sk',
  hu: 'whois.nic.hu',
  ro: 'whois.rotld.ro',
  bg: 'whois.register.bg',
  hr: 'whois.dns.hr',
  si: 'whois.register.si',
  lt: 'whois.domreg.lt',
  lv: 'whois.nic.lv',
  ee: 'whois.tld.ee',
  lu: 'whois.dns.lu',
  is: 'whois.isnic.is',
  ua: 'whois.ua',
  rs: 'whois.rnids.rs',
  me: 'whois.nic.me',
  md: 'whois.nic.md',
  by: 'whois.cctld.by',
  ru: 'whois.tcinet.ru',
  tr: 'whois.trabis.gov.tr',
  ge: 'whois.nic.ge',
  am: 'whois.amnic.net',
  gg: 'whois.gg',
  je: 'whois.je',
  im: 'whois.nic.im',
  sm: 'whois.nic.sm',
  mk: 'whois.marnet.mk',
  fo: 'whois.nic.fo',

  // Americhe
  us: 'whois.nic.us',
  ca: 'whois.cira.ca',
  mx: 'whois.mx',
  br: 'whois.registro.br',
  'com.br': 'whois.registro.br',
  ar: 'whois.nic.ar',
  'com.ar': 'whois.nic.ar',
  cl: 'whois.nic.cl',
  co: 'whois.registry.co',
  ai: 'whois.nic.ai',
  pe: 'kero.yachay.pe',
  ec: 'whois.nic.ec',
  uy: 'whois.nic.org.uy',
  bo: 'whois.nic.bo',
  ve: 'whois.nic.ve',
  cr: 'whois.nic.cr',
  do: 'whois.nic.do',
  pr: 'whois.afilias-srs.net',
  hn: 'whois.nic.hn',
  ht: 'whois.nic.ht',
  ag: 'whois.nic.ag',
  bm: 'whois.afilias-srs.net',
  ky: 'whois.kyregistry.ky',
  vg: 'whois.nic.vg',
  vc: 'whois.identitydigital.services',
  lc: 'whois.afilias-srs.net',
  gd: 'whois.nic.gd',
  kn: 'whois.nic.kn',
  dm: 'whois.dmdomains.dm',
  ms: 'whois.nic.ms',
  tc: 'whois.nic.tc',
  aw: 'whois.nic.aw',
  sx: 'whois.sx',
  gl: 'whois.nic.gl',

  // Asia
  jp: 'whois.jprs.jp',
  'co.jp': 'whois.jprs.jp',
  cn: 'whois.cnnic.cn',
  'com.cn': 'whois.cnnic.cn',
  hk: 'whois.hkirc.hk',
  tw: 'whois.twnic.net.tw',
  kr: 'whois.kr',
  'co.kr': 'whois.kr',
  sg: 'whois.sgnic.sg',
  in: 'whois.nixiregistry.in',
  'co.in': 'whois.nixiregistry.in',
  id: 'whois.id',
  my: 'whois.mynic.my',
  th: 'whois.thnic.co.th',
  pk: 'whois.pknic.net.pk',
  lk: 'whois.nic.lk',
  la: 'whois.nic.la',
  mm: 'whois.registry.gov.mm',
  mn: 'whois.nic.mn',
  kz: 'whois.nic.kz',
  uz: 'whois.cctld.uz',
  kg: 'whois.kg',
  tm: 'whois.nic.tm',
  il: 'whois.isoc.org.il',
  'co.il': 'whois.isoc.org.il',
  ae: 'whois.aeda.net.ae',
  sa: 'whois.nic.net.sa',
  qa: 'whois.registry.qa',
  kw: 'whois.nic.kw',
  bh: 'whois.nic.bh',
  om: 'whois.registry.om',
  lb: 'whois.lbdr.org.lb',
  iq: 'whois.cmc.iq',
  ir: 'whois.nic.ir',
  ps: 'whois.pnina.ps',
  bn: 'whois.bnnic.bn',
  tl: 'whois.nic.tl',
  mo: 'whois.monic.mo',
  io: 'whois.nic.io',

  // Oceania
  au: 'whois.auda.org.au',
  'com.au': 'whois.auda.org.au',
  nz: 'whois.irs.net.nz',
  'co.nz': 'whois.irs.net.nz',
  fj: 'whois.usp.ac.fj',
  vu: 'whois.dnrs.vu',
  nc: 'whois.nc',
  pf: 'whois.registry.pf',
  ws: 'whois.website.ws',
  to: 'whois.tonic.to',
  fm: 'whois.nic.fm',
  pw: 'whois.nic.pw',
  ki: 'whois.nic.ki',
  nu: 'whois.iis.nu',
  tk: 'whois.dot.tk',
  as: 'whois.nic.as',
  nf: 'whois.nic.nf',
  cx: 'whois.nic.cx',

  // Africa
  za: 'whois.registry.net.za',
  'co.za': 'coza-whois.registry.net.za',
  ma: 'whois.registre.ma',
  tn: 'whois.ati.tn',
  dz: 'whois.nic.dz',
  ly: 'whois.nic.ly',
  ng: 'whois.nic.net.ng',
  'com.ng': 'whois.nic.net.ng',
  ke: 'whois.kenic.or.ke',
  'co.ke': 'whois.kenic.or.ke',
  gh: 'whois.nic.gh',
  tz: 'whois.tznic.or.tz',
  ug: 'whois.co.ug',
  rw: 'whois.ricta.org.rw',
  sn: 'whois.nic.sn',
  ci: 'whois.nic.ci',
  cm: 'whois.netcom.cm',
  mz: 'whois.nic.mz',
  zm: 'whois.zicta.zm',
  bw: 'whois.nic.net.bw',
  na: 'whois.na-nic.com.na',
  mu: 'whois.nic.mu',
  sc: 'whois.afilias-srs.net',
  mg: 'whois.nic.mg',
  re: 'whois.nic.re',
  bj: 'whois.nic.bj',
  bf: 'whois.registre.bf',
  ml: 'whois.dot.ml',
  tg: 'whois.nic.tg',
  ga: 'whois.dot.ga',
  sd: 'whois.nic.sd',
  so: 'whois.nic.so',
  cv: 'whois.nic.cv',
  st: 'whois.nic.st',
  ls: 'whois.nic.ls',
  mw: 'whois.nic.mw',
  bi: 'whois1.nic.bi',
  mr: 'whois.nic.mr',
  sh: 'whois.nic.sh',
  sl: 'whois.nic.sl',

  // Principali New gTLD
  app: 'whois.nic.google',
  dev: 'whois.nic.google',
  page: 'whois.nic.google',
  day: 'whois.nic.google',
  new: 'whois.nic.google',
  how: 'whois.nic.google',
  cloud: 'whois.nic.cloud',
  shop: 'whois.nic.shop',
  store: 'whois.nic.store',
  online: 'whois.nic.online',
  site: 'whois.nic.site',
  tech: 'whois.nic.tech',
  space: 'whois.nic.space',
  website: 'whois.nic.website',
  xyz: 'whois.nic.xyz',
  club: 'whois.nic.club',
  vip: 'whois.nic.vip',
  top: 'whois.nic.top',
  srl: 'whois.nic.srl',
  design: 'whois.nic.design',
  art: 'whois.nic.art',
  swiss: 'whois.nic.swiss',
};

// Estensioni note per NON offrire WHOIS pubblico su porta 43 (solo web portal o IP whitelisting)
const WEB_ONLY_WHOIS_TLDS: Record<string, string> = {
  es: 'Il registry NIC.ES non espone WHOIS pubblico su porta 43 (richiede verifica su dominios.es o accreditamento IP).',
  gr: 'Il registry GR (ICS-FORTH) limita il WHOIS alla verifica web su grweb.ics.forth.gr.',
  cy: 'Il registry .CY richiede verifica manuale tramite il portale nic.cy.',
  mt: 'Il registry .MT richiede verifica manuale tramite nic.org.mt.',
  va: 'Estensione istituzionale riservata allo Stato della Città del Vaticano.',
  mc: 'Il registry .MC (Principato di Monaco) richiede verifica manuale tramite nic.mc.',
  ad: 'Il registry .AD (Andorra) applica restrizioni su porta 43; verificare su nic.ad.',
  vn: 'Il registry VNNIC (.vn) non espone WHOIS aperto su porta 43; verificare su vnnic.vn.',
  ph: 'Il registry dotPH (.ph) richiede verifica tramite portale web dot.ph.',
  eg: 'Il registry .EG richiede verifica tramite portale web domain.eg.',
  gt: 'Il registry .GT richiede verifica web su gt.',
  pa: 'Il registry .PA richiede verifica web su nic.pa.',
};

// Cache runtime IANA RDAP & IANA TLD list & dynamic WHOIS servers
let rdapBootstrapMap: Map<string, string[]> = new Map();
let rdapLoadedAt = 0;
let ianaTldList: string[] = [];
let ianaTldLoadedAt = 0;
const dynamicWhoisServerCache: Map<string, string | null> = new Map();

// Rilevamento binario Debian whois (dinamico per riflettere eventuali modifiche in impostazioni post-installazione)
function detectDebianWhois(): string | null {
  let configuredPath = '';
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'data', 'settings.json'), 'utf-8');
    const parsed = JSON.parse(raw) as { whoisCliPath?: string };
    configuredPath = (parsed.whoisCliPath || '').trim();
  } catch {
    // ignora
  }
  const candidates = [
    configuredPath,
    process.env.WHOIS_CLI_PATH,
    '/usr/bin/whois',
    '/bin/whois',
    '/usr/local/bin/whois',
  ].filter(Boolean) as string[];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // ignora
    }
  }
  return null;
}

export function getEngineStatus() {
  const detectedPath = detectDebianWhois();
  return {
    debianWhoisAvailable: Boolean(detectedPath),
    debianWhoisPath: detectedPath,
    ianaRdapLoaded: rdapBootstrapMap.size > 0,
    ianaRdapTldCount: rdapBootstrapMap.size,
    ianaTldTotalCount: ianaTldList.length,
  };
}

export async function ensureIanaBootstrap(): Promise<void> {
  const now = Date.now();
  const TTL = 1000 * 60 * 60 * 12; // 12 ore

  if (rdapBootstrapMap.size === 0 || now - rdapLoadedAt > TTL) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch('https://data.iana.org/rdap/dns.json', {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'MeridianaWHOIS/1.0' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as { services?: Array<[string[], string[]]> };
        const nextMap = new Map<string, string[]>();
        for (const [tlds, urls] of json.services ?? []) {
          for (const tld of tlds) {
            nextMap.set(tld.toLowerCase(), urls);
          }
        }
        if (nextMap.size > 0) {
          rdapBootstrapMap = nextMap;
          rdapLoadedAt = now;
        }
      }
    } catch {
      // Fallback ai server RDAP noti principali se offline/bloccato
      if (rdapBootstrapMap.size === 0) {
        const fallbackRdap: Record<string, string[]> = {
          com: ['https://rdap.verisign.com/com/v1/'],
          net: ['https://rdap.verisign.com/net/v1/'],
          org: ['https://rdap.publicinterestregistry.org/rdap/'],
          info: ['https://rdap.identitydigital.services/rdap/'],
          biz: ['https://rdap.nic.biz/'],
          app: ['https://pubapi.registry.google/rdap/'],
          dev: ['https://pubapi.registry.google/rdap/'],
          io: ['https://rdap.identitydigital.services/rdap/'],
          ai: ['https://rdap.identitydigital.services/rdap/'],
          uk: ['https://rdap.nominet.uk/uk/'],
          fr: ['https://rdap.nic.fr/'],
          nl: ['https://rdap.sidn.nl/'],
          ch: ['https://rdap.nic.ch/'],
          br: ['https://rdap.registro.br/'],
          ca: ['https://rdap.ca.fury.ca/rdap/'],
          au: ['https://rdap.auda.org.au/'],
          pl: ['https://rdap.dns.pl/'],
          cz: ['https://rdap.nic.cz/'],
          no: ['https://rdap.norid.no/'],
          is: ['https://rdap.isnic.is/rdap/'],
          xyz: ['https://rdap.centralnic.com/xyz/'],
          cloud: ['https://rdap.registry.cloud/rdap/'],
          shop: ['https://rdap.gmoregistry.net/rdap/'],
          store: ['https://rdap.centralnic.com/store/'],
          online: ['https://rdap.centralnic.com/online/'],
          site: ['https://rdap.centralnic.com/site/'],
          tech: ['https://rdap.centralnic.com/tech/'],
        };
        for (const [k, v] of Object.entries(fallbackRdap)) {
          rdapBootstrapMap.set(k, v);
        }
      }
    }
  }

  if (ianaTldList.length === 0 || now - ianaTldLoadedAt > TTL) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch('https://data.iana.org/TLD/tlds-alpha-by-domain.txt', {
        signal: controller.signal,
        headers: { 'User-Agent': 'MeridianaWHOIS/1.0' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const text = await res.text();
        ianaTldList = text
          .split(/\r?\n/)
          .map((l) => l.trim().toLowerCase())
          .filter((l) => l && !l.startsWith('#') && !l.startsWith('xn--'));
        ianaTldLoadedAt = now;
      }
    } catch {
      // ignora, il catalogo curato resta sempre disponibile
    }
  }
}

export async function getAllIanaTlds(): Promise<string[]> {
  await ensureIanaBootstrap();
  return ianaTldList;
}

export function getRdapBaseUrl(tld: string): string | null {
  const clean = tld.toLowerCase().replace(/^\./, '');
  // Se è un SLD come co.uk o com.br, controlliamo prima il tld intero poi la radice finale
  const direct = rdapBootstrapMap.get(clean);
  if (direct && direct.length > 0) return direct[0];
  if (clean.includes('.')) {
    const root = clean.split('.').pop()!;
    const rootUrls = rdapBootstrapMap.get(root);
    if (rootUrls && rootUrls.length > 0) return rootUrls[0];
  }
  return null;
}

export function resolveRateLimitHost(tld: string, protocolMode: ProtocolMode): string {
  const clean = tld.toLowerCase().replace(/^\./, '');
  if (protocolMode !== 'whois_only') {
    const rdapUrl = getRdapBaseUrl(clean);
    if (rdapUrl) {
      try {
        return new URL(rdapUrl).hostname;
      } catch {
        // fallback sotto
      }
    }
  }
  if (CURATED_WHOIS_SERVERS[clean]) return CURATED_WHOIS_SERVERS[clean];
  const root = clean.includes('.') ? clean.split('.').pop()! : clean;
  if (CURATED_WHOIS_SERVERS[root]) return CURATED_WHOIS_SERVERS[root];
  const cached = dynamicWhoisServerCache.get(root);
  if (cached) return cached;
  return `whois.nic.${root}`;
}

// ============================================================================
// PROTOCOLLO 1: RDAP (RFC 7480 - RFC 7484)
// ============================================================================

interface ProtocolQueryOutcome {
  status: DomainStatus;
  confidence: ConfidenceLevel;
  registryServer: string;
  rdapUrl?: string;
  registrar?: string;
  registrant?: RegistrantInfo;
  createdAt?: string;
  expiresAt?: string;
  updatedAt?: string;
  nameservers: string[];
  eppStatuses: string[];
  dnssec?: string;
  doubtReason?: string;
  raw: string;
  latencyMs: number;
  protocolUsed: ProtocolUsed;
}

function parseVcard(vcardArray: unknown): {
  fn?: string;
  org?: string;
  email?: string;
  country?: string;
} {
  if (!Array.isArray(vcardArray) || vcardArray.length < 2 || !Array.isArray(vcardArray[1])) {
    return {};
  }
  const fields = vcardArray[1] as Array<unknown>;
  let fn: string | undefined;
  let org: string | undefined;
  let email: string | undefined;
  let country: string | undefined;

  for (const item of fields) {
    if (!Array.isArray(item) || item.length < 4) continue;
    const key = String(item[0]).toLowerCase();
    const params = (item[1] && typeof item[1] === 'object' ? item[1] : {}) as Record<string, unknown>;
    const val = item[3];

    if (key === 'fn' && typeof val === 'string' && val.trim()) {
      fn = val.trim();
    } else if (key === 'org') {
      if (typeof val === 'string' && val.trim()) org = val.trim();
      else if (Array.isArray(val)) org = val.filter(Boolean).join(' ').trim();
    } else if (key === 'email' && typeof val === 'string' && val.trim()) {
      email = val.trim();
    } else if (key === 'adr') {
      if (typeof params.cc === 'string' && params.cc.trim()) {
        country = params.cc.trim().toUpperCase();
      } else if (Array.isArray(val) && typeof val[6] === 'string' && val[6].trim()) {
        country = val[6].trim();
      } else if (typeof params.label === 'string') {
        const lines = params.label.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (lines.length > 0) country = lines[lines.length - 1];
      }
    }
  }
  return { fn, org, email, country };
}

function isRedactedText(value?: string): boolean {
  if (!value) return false;
  return /redacted|privacy|data protected|gdpr|not disclosed|not displayed|statutory masking|withheld/i.test(value);
}

async function queryRdap(domain: string, tld: string): Promise<ProtocolQueryOutcome | null> {
  const baseUrl = getRdapBaseUrl(tld);
  if (!baseUrl) return null;

  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const url = `${normalizedBase}domain/${encodeURIComponent(domain)}`;
  const host = new URL(url).hostname;
  const started = Date.now();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 11000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/rdap+json, application/json',
        'User-Agent': 'MeridianaWHOIS/1.0 (Domain-Verification-Partner-Portal)',
      },
    });
    clearTimeout(timeout);
    const latencyMs = Date.now() - started;
    const bodyText = await res.text();

    if (res.status === 429 || res.status === 503) {
      const retryHeader = res.headers.get('retry-after');
      const retrySec = retryHeader ? Number.parseInt(retryHeader, 10) : undefined;
      throw new RateLimitError(`RDAP HTTP ${res.status} da ${host}`, host, Number.isFinite(retrySec) ? retrySec : undefined);
    }

    if (res.status === 404) {
      // Verifica che sia effettivamente una risposta di oggetto non trovato e non un endpoint rotto
      let isCleanRdap404 = true;
      let possibleReserved = false;
      try {
        const parsed = JSON.parse(bodyText);
        const title = `${parsed.title || ''} ${(parsed.description || []).join(' ')}`.toLowerCase();
        if (/reserved|prohibited|blocked|restricted/i.test(title)) {
          possibleReserved = true;
        }
      } catch {
        if (/<html/i.test(bodyText) && !/not found|no match|does not exist/i.test(bodyText)) {
          isCleanRdap404 = false;
        }
      }

      if (possibleReserved) {
        return {
          status: 'reserved',
          confidence: 'medium',
          registryServer: host,
          rdapUrl: url,
          nameservers: [],
          eppStatuses: ['reserved'],
          doubtReason: 'Il server RDAP segnala restrizione o riserva del registry sul nome.',
          raw: bodyText.slice(0, 6000),
          latencyMs,
          protocolUsed: 'rdap',
        };
      }

      if (!isCleanRdap404) {
        return {
          status: 'manual_review',
          confidence: 'low',
          registryServer: host,
          rdapUrl: url,
          nameservers: [],
          eppStatuses: [],
          doubtReason: `Risposta HTTP 404 non standard (HTML) dal server RDAP ${host}.`,
          raw: bodyText.slice(0, 4000),
          latencyMs,
          protocolUsed: 'rdap',
        };
      }

      return {
        status: 'available',
        confidence: 'high',
        registryServer: host,
        rdapUrl: url,
        nameservers: [],
        eppStatuses: [],
        raw: bodyText.slice(0, 4000) || '{"errorCode": 404, "title": "Not Found"}',
        latencyMs,
        protocolUsed: 'rdap',
      };
    }

    if (res.status === 200) {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(bodyText);
      } catch {
        return {
          status: 'manual_review',
          confidence: 'low',
          registryServer: host,
          rdapUrl: url,
          nameservers: [],
          eppStatuses: [],
          doubtReason: `Payload RDAP HTTP 200 non interpretabile come JSON valido da ${host}.`,
          raw: bodyText.slice(0, 4000),
          latencyMs,
          protocolUsed: 'rdap',
        };
      }

      const eppStatuses = Array.isArray(data.status)
        ? data.status.map((s) => String(s))
        : [];
      const nameservers = Array.isArray(data.nameservers)
        ? data.nameservers
            .map((ns: Record<string, unknown>) => String(ns.ldhName || ns.unicodeName || '').toLowerCase())
            .filter(Boolean)
        : [];

      let createdAt: string | undefined;
      let expiresAt: string | undefined;
      let updatedAt: string | undefined;

      if (Array.isArray(data.events)) {
        for (const ev of data.events as Array<{ eventAction?: string; eventDate?: string }>) {
          const action = (ev.eventAction || '').toLowerCase();
          if (action === 'registration' && ev.eventDate) createdAt = ev.eventDate;
          else if (action === 'expiration' && ev.eventDate) expiresAt = ev.eventDate;
          else if ((action === 'last changed' || action === 'last update of rdap database') && ev.eventDate && !updatedAt) {
            updatedAt = ev.eventDate;
          }
        }
      }

      let registrar: string | undefined;
      let registrant: RegistrantInfo | undefined;
      let privacyProtected = false;

      if (Array.isArray(data.entities)) {
        for (const entity of data.entities as Array<Record<string, unknown>>) {
          const roles = Array.isArray(entity.roles) ? entity.roles.map((r) => String(r).toLowerCase()) : [];
          const vc = parseVcard(entity.vcardArray);
          if (roles.includes('registrar')) {
            registrar = vc.fn || vc.org || (typeof entity.handle === 'string' ? entity.handle : undefined);
          }
          if (roles.includes('registrant')) {
            const redacted =
              isRedactedText(vc.fn) ||
              isRedactedText(vc.org) ||
              (Array.isArray(entity.remarks) &&
                JSON.stringify(entity.remarks).toLowerCase().includes('redacted'));
            if (redacted) privacyProtected = true;
            registrant = {
              name: vc.fn,
              organization: vc.org,
              country: vc.country,
              email: vc.email,
              privacyProtected: redacted || (!vc.fn && !vc.org),
            };
          }
        }
      }

      // Controlla se l'oggetto RDAP ha remarks di redazione GDPR anche senza entity registrant
      if (!registrant) {
        const rawLower = bodyText.toLowerCase();
        if (rawLower.includes('redacted') || rawLower.includes('privacy')) {
          privacyProtected = true;
          registrant = { privacyProtected: true };
        }
      } else if (privacyProtected) {
        registrant.privacyProtected = true;
      }

      const secureDNS = data.secureDNS as { delegationSigned?: boolean } | undefined;
      const dnssec =
        typeof secureDNS?.delegationSigned === 'boolean'
          ? secureDNS.delegationSigned
            ? 'Firmato (DNSSEC)'
            : 'Non firmato'
          : undefined;

      // Controllo stati di riserva / pending delete / redemption che richiedono attenzione
      const statusJoined = eppStatuses.join(' ').toLowerCase();
      let finalStatus: DomainStatus = 'registered';
      let doubtReason: string | undefined;
      let confidence: ConfidenceLevel = 'high';

      if (/pendingdelete|redemptionperiod/i.test(statusJoined)) {
        doubtReason = `Dominio in stato critico (${eppStatuses.join(', ')}): potrebbe tornare disponibile a breve.`;
        confidence = 'medium';
      } else if (/\breserved\b|\bblocked\b/i.test(statusJoined)) {
        finalStatus = 'reserved';
        doubtReason = `Dominio bloccato o riservato dal registry (${eppStatuses.join(', ')}).`;
      }

      return {
        status: finalStatus,
        confidence,
        registryServer: host,
        rdapUrl: url,
        registrar,
        registrant,
        createdAt,
        expiresAt,
        updatedAt,
        nameservers,
        eppStatuses,
        dnssec,
        doubtReason,
        raw: JSON.stringify(data, null, 2).slice(0, 14000),
        latencyMs,
        protocolUsed: 'rdap',
      };
    }

    // Altri codici HTTP (400, 403, 500, ecc.)
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: host,
      rdapUrl: url,
      nameservers: [],
      eppStatuses: [],
      doubtReason: `Il server RDAP ${host} ha restituito HTTP ${res.status}.`,
      raw: bodyText.slice(0, 4000),
      latencyMs,
      protocolUsed: 'rdap',
    };
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof RateLimitError) throw err;
    const latencyMs = Date.now() - started;
    const message = err instanceof Error ? err.message : 'Errore di rete RDAP';
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: host,
      rdapUrl: url,
      nameservers: [],
      eppStatuses: [],
      doubtReason: `Errore connessione RDAP verso ${host}: ${message}`,
      raw: message,
      latencyMs,
      protocolUsed: 'rdap',
    };
  }
}

// ============================================================================
// PROTOCOLLO 2: WHOIS DEBIAN CLI + TCP PORT 43 (RFC 3912)
// ============================================================================

function tcpWhoisQuerySingleFamily(
  server: string,
  queryString: string,
  family: 4 | 6,
  timeoutMs = 10000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: server, port: 43, family });
    let data = '';
    let settled = false;

    const finish = (err: Error | null, output?: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve(output ?? '');
    };

    socket.setTimeout(timeoutMs);

    socket.on('connect', () => {
      socket.write(`${queryString}\r\n`);
    });

    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
      if (data.length > 150000) {
        finish(null, data);
      }
    });

    socket.on('timeout', () => {
      if (data.trim().length > 0) finish(null, data);
      else finish(new Error(`Timeout TCP porta 43 su ${server} (${timeoutMs}ms)`));
    });

    socket.on('error', (err) => {
      finish(err);
    });

    socket.on('end', () => {
      finish(null, data);
    });
  });
}

async function tcpWhoisQuery(server: string, queryString: string, timeoutMs = 10000): Promise<string> {
  // Preferiamo sempre IPv4: molti server WHOIS ccTLD (es. whois.registro.br, whois.jprs.jp)
  // chiudono silenziosamente con 0 byte le connessioni IPv6 provenienti da reti cloud/container.
  try {
    const ipv4Out = await tcpWhoisQuerySingleFamily(server, queryString, 4, timeoutMs);
    if (ipv4Out.trim().length > 0) {
      return ipv4Out;
    }
  } catch (err4) {
    // Fallback IPv6 solo se l'host è IPv6-only o IPv4 ha fallito
    try {
      const ipv6Out = await tcpWhoisQuerySingleFamily(server, queryString, 6, Math.min(timeoutMs, 7000));
      if (ipv6Out.trim().length > 0) return ipv6Out;
    } catch {
      throw err4;
    }
    throw err4;
  }

  // Se IPv4 ha restituito 0 byte, proviamo comunque IPv6 come tentativo secondario
  try {
    return await tcpWhoisQuerySingleFamily(server, queryString, 6, Math.min(timeoutMs, 6000));
  } catch {
    return '';
  }
}

async function discoverWhoisServerViaIana(tld: string): Promise<string | null> {
  const clean = tld.toLowerCase().replace(/^\./, '');
  if (CURATED_WHOIS_SERVERS[clean]) return CURATED_WHOIS_SERVERS[clean];
  const root = clean.includes('.') ? clean.split('.').pop()! : clean;
  if (CURATED_WHOIS_SERVERS[root]) return CURATED_WHOIS_SERVERS[root];
  if (dynamicWhoisServerCache.has(root)) {
    return dynamicWhoisServerCache.get(root) ?? null;
  }

  try {
    const ianaRaw = await tcpWhoisQuery('whois.iana.org', root, 7000);
    const match = ianaRaw.match(/^\s*whois:\s*([^\s\r\n]+)/im);
    const found = match ? match[1].trim().toLowerCase() : null;
    dynamicWhoisServerCache.set(root, found);
    return found;
  } catch {
    return null;
  }
}

function formatWhoisQueryForServer(server: string, domain: string): string {
  const host = server.toLowerCase();
  if (host === 'whois.denic.de') return `-T dn,ace ${domain}`;
  if (host === 'whois.verisign-grs.com' || host === 'ccwhois.verisign-grs.com') return `domain ${domain}`;
  if (host === 'whois.jprs.jp') return `${domain}/e`;
  return domain;
}

function normalizeWhoisDate(rawDate?: string): string | undefined {
  if (!rawDate) return undefined;
  const cleaned = rawDate.replace(/\s+#.*$/, '').trim();
  // Formato compatto YYYYMMDD (es. NIC.br "20280715")
  const compact = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  // Formato slash YYYY/MM/DD (es. JPRS "2027/05/31")
  const slash = cleaned.match(/^(\d{4})\/(\d{2})\/(\d{2})/);
  if (slash) return `${slash[1]}-${slash[2]}-${slash[3]}`;
  // Formato ISO YYYY-MM-DD...
  const iso = cleaned.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  // Formato DD-Mon-YYYY (es. Nominet "14-Feb-2027")
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 1985 && parsed.getFullYear() <= 2100) {
    return parsed.toISOString().slice(0, 10);
  }
  return cleaned;
}

function extractWhoisField(raw: string, labels: string[]): string | undefined {
  for (const label of labels) {
    // Formato standard "Label: value"
    const regex = new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'im');
    const match = raw.match(regex);
    if (match && match[1]) {
      const val = match[1].trim();
      if (val && val !== '-' && val.toLowerCase() !== 'n/a') {
        return val;
      }
    }
    // Formato JPRS con parentesi quadre "[Label]   value"
    const bracketRegex = new RegExp(`^\\s*\\[${label}\\]\\s+(.+)$`, 'im');
    const bracketMatch = raw.match(bracketRegex);
    if (bracketMatch && bracketMatch[1]) {
      const val = bracketMatch[1].trim();
      if (val && val !== '-' && val.toLowerCase() !== 'n/a') {
        return val;
      }
    }
  }
  return undefined;
}

function parseWhoisResponse(
  raw: string,
  server: string,
  protocolUsed: ProtocolUsed,
  latencyMs: number
): ProtocolQueryOutcome {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: server,
      nameservers: [],
      eppStatuses: [],
      doubtReason: `Risposta vuota ricevuta dal server WHOIS ${server}.`,
      raw: '',
      latencyMs,
      protocolUsed,
    };
  }

  // 1. Rilevamento Rate-Limit / Ban temporaneo del registry
  const rateLimitRegex =
    /quota exceeded|rate limit|too many requests|connection limit|exceeded the maximum|limit exceeded|try again later|temporarily denied|access denied|blacklisted|blocked due to|please wait|queries per|throttle|55000000002|maximum daily connection/i;
  if (rateLimitRegex.test(trimmed)) {
    throw new RateLimitError(`Rate limit WHOIS rilevato su ${server}`, server);
  }

  // 2. Rilevamento domini riservati / bloccati / non assegnabili
  const reservedRegex =
    /^\s*(?:domain\s+)?status:\s*(reserved|unassignable|blocked|restricted|not available|prohibited)/im;
  const reservedBodyRegex =
    /reserved by registry|reserved domain name|this domain name is reserved|cannot be registered|is not available for registration|prohibited string/i;
  if (reservedRegex.test(trimmed) || reservedBodyRegex.test(trimmed)) {
    return {
      status: 'reserved',
      confidence: 'high',
      registryServer: server,
      nameservers: [],
      eppStatuses: ['reserved'],
      doubtReason: 'Il registry indica che il dominio è riservato o non registrabile.',
      raw: trimmed.slice(0, 14000),
      latencyMs,
      protocolUsed,
    };
  }

  // 3. Pattern di disponibilità certa (supportano prefissi %, %%, # e indentazione multi-registry)
  const availablePatterns = [
    /^\s*(?:%+|#+)?\s*no match\b/im,
    /^\s*(?:%+|#+)?\s*not found\.?$/im,
    /domain not found/i,
    /no entries found/i,
    /^\s*(?:domain\s+)?status:\s*available\b/im,
    /^\s*(?:domain\s+)?status:\s*free\b/im,
    /^\s*(?:domain\s+)?status:\s*not registered\b/im,
    /the queried object does not exist/i,
    /object does not exist/i,
    /no data found/i,
    /nothing found for this query/i,
    /no matching record/i,
    /\bis free\b/i,
    /not registered\b/i,
    /no such domain/i,
    /no object found/i,
    /not been registered/i,
    /we do not have an entry in our database/i,
    /el dominio no se encuentra registrado/i,
    /nessun dato trovato/i,
    /this query returned 0 objects/i,
    /domain name has not been registered/i,
    /not exist in database/i,
  ];

  // 4. Pattern di occupazione/registrazione certa (inclusi NIC.br, JPRS, Nominet, DENIC, AFNIC, NIC.it)
  const registeredIndicators = [
    /^\s*(?:registry domain id|domain name|domain|dominio)\s*:/im,
    /^\s*\[Domain Name\]\s+\S+/im,
    /^\s*(?:registrar|sponsoring registrar|registrar name)\s*:/im,
    /^\s*(?:creation date|created|registered on|registration time|created on|data di creazione)\s*:/im,
    /^\s*\[(?:Created on|Registered Date|Expires on)\]\s+\S+/im,
    /^\s*(?:name server|nserver|nameservers|ns)\s*:/im,
    /^\s*\[Name Server\]\s+\S+/im,
    /^\s*status\s*:\s*(?:ok|active|connect|registered|published|clienttransferprohibited|servertransferprohibited)/im,
    /^\s*(?:registrant|holder|owner|titolare)\s*[:\r\n]/im,
    /^\s*\[(?:Registrant|Organization)\]\s+\S+/im,
  ];

  const matchesAvailable = availablePatterns.some((re) => re.test(trimmed));
  const registeredScore = registeredIndicators.reduce((acc, re) => acc + (re.test(trimmed) ? 1 : 0), 0);

  // Caso NIC.it / DENIC: restituisce "Status: AVAILABLE" o "Status: free" anche con "Domain: example.it" sopra
  const explicitFreeStatus = /^\s*(?:domain\s+)?status\s*:\s*(?:available|free)\s*$/im.test(trimmed);

  if (explicitFreeStatus || (matchesAvailable && registeredScore <= 1)) {
    return {
      status: 'available',
      confidence: 'high',
      registryServer: server,
      nameservers: [],
      eppStatuses: [],
      raw: trimmed.slice(0, 14000),
      latencyMs,
      protocolUsed,
    };
  }

  // Se c'è conflitto interno (es. sia pattern free che più campi di registrazione) -> DA VERIFICARE!
  if (matchesAvailable && registeredScore >= 2) {
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: server,
      nameservers: [],
      eppStatuses: [],
      doubtReason: 'Output WHOIS ambiguo: presenti sia indicatori di disponibilità che campi di registrazione.',
      raw: trimmed.slice(0, 14000),
      latencyMs,
      protocolUsed,
    };
  }

  if (registeredScore >= 1) {
    // Estrazione campi strutturati (standard, NIC.it, NIC.br, JPRS, Nominet)
    let registrar = extractWhoisField(trimmed, [
      'Registrar',
      'Sponsoring Registrar',
      'Registrar Name',
      'Organization\\s*\\(Registrar\\)',
    ]);

    // Gestione blocco multilinea Nominet / NIC.it "Registrar:\n    Markmonitor Inc." o "Registrar\n  Organization: ..."
    if (!registrar) {
      const multilineReg = trimmed.match(/^\s*Registrar\s*:?\s*\r?\n([\s\S]{0,300}?)(?:\r?\n\r?\n|$)/im);
      if (multilineReg) {
        const block = multilineReg[1];
        const orgMatch =
          block.match(/Organization\s*:\s*(.+)/i) ||
          block.match(/Name\s*:\s*(.+)/i) ||
          block.match(/^\s+([^\r\n:]+?)(?:\s*\[Tag\s*=.*\])?\s*$/m);
        if (orgMatch) registrar = orgMatch[1].trim();
      }
    }

    let registrantName = extractWhoisField(trimmed, [
      'Registrant Name',
      'Registrant',
      'Holder',
      'Owner Name',
      'Owner',
      'Registrant Contact Name',
      'Person',
    ]);
    let registrantOrg = extractWhoisField(trimmed, [
      'Registrant Organization',
      'Registrant Org',
      'Holder Organization',
      'Owner Organization',
      'Org-Name',
      'Organisation',
      'Organization',
    ]);
    let registrantCountry = extractWhoisField(trimmed, [
      'Registrant Country',
      'Registrant Country/Economy',
      'Country',
    ]);
    let registrantEmail = extractWhoisField(trimmed, [
      'Registrant Email',
      'Holder Email',
      'e-mail',
    ]);

    // Gestione blocco NIC.it "Registrant\n  Organization: ..."
    const nicRegistrantBlock = trimmed.match(/^Registrant\s*\r?\n([\s\S]{0,400}?)(?:\r?\n\r?\n|$)/im);
    if (nicRegistrantBlock) {
      const block = nicRegistrantBlock[1];
      if (!registrantOrg) {
        const m = block.match(/Organization\s*:\s*(.+)/i);
        if (m) registrantOrg = m[1].trim();
      }
      if (!registrantName) {
        const m = block.match(/Name\s*:\s*(.+)/i);
        if (m) registrantName = m[1].trim();
      }
      if (!registrantCountry) {
        const m = block.match(/Address\s*:.*\b([A-Z]{2})\s*$/im);
        if (m) registrantCountry = m[1].trim();
      }
    }

    const privacyProtected =
      isRedactedText(registrantName) ||
      isRedactedText(registrantOrg) ||
      isRedactedText(registrantEmail) ||
      /hidden|redacted for privacy|gdpr|not disclosed|doesn't disclose|does not disclose|whois privacy/i.test(
        trimmed
      );

    const createdAt = normalizeWhoisDate(
      extractWhoisField(trimmed, [
        'Creation Date',
        'Created',
        'Created On',
        'Created on',
        'Registered on',
        'Registered Date',
        'Registration Time',
        'Domain Registration Date',
      ])
    );
    const expiresAt = normalizeWhoisDate(
      extractWhoisField(trimmed, [
        'Registry Expiry Date',
        'Registrar Registration Expiration Date',
        'Expiration Date',
        'Expire Date',
        'Expires On',
        'Expires on',
        'Expiry date',
        'Expires',
        'Paid-till',
        'Renewal date',
      ])
    );
    const updatedAt = normalizeWhoisDate(
      extractWhoisField(trimmed, [
        'Updated Date',
        'Last Update',
        'Last Updated',
        'Changed',
        'Last Modified',
      ])
    );

    const nsMatches = [
      ...trimmed.matchAll(/^\s*(?:Name Server|nserver|Nameserver)\s*:\s*([^\s\r\n]+)/gim),
      ...trimmed.matchAll(/^\s*\[Name Server\]\s+([^\s\r\n]+)/gim),
    ];
    const nameservers = Array.from(new Set(nsMatches.map((m) => m[1].toLowerCase().replace(/\.$/, ''))));

    // Gestione blocco NIC.it "Nameservers\n  ns1...\n  ns2..."
    if (nameservers.length === 0) {
      const nicNsBlock = trimmed.match(/^Nameservers\s*\r?\n((?:\s+[a-z0-9.-]+\r?\n?)+)/im);
      if (nicNsBlock) {
        for (const line of nicNsBlock[1].split(/\r?\n/)) {
          const cleaned = line.trim().toLowerCase();
          if (cleaned && cleaned.includes('.')) nameservers.push(cleaned);
        }
      }
    }

    const statusMatches = [
      ...trimmed.matchAll(/^\s*(?:Domain Status|Status)\s*:\s*([^\r\n]+)/gim),
      ...trimmed.matchAll(/^\s*\[(?:Status|State)\]\s+([^\r\n]+)/gim),
    ];
    const eppStatuses = Array.from(
      new Set(statusMatches.map((m) => m[1].trim().split(/\s+/)[0]).filter(Boolean))
    );

    const dnssec = extractWhoisField(trimmed, ['DNSSEC', 'Dnssec']);

    const registrant: RegistrantInfo | undefined =
      registrantName || registrantOrg || registrantCountry || registrantEmail || privacyProtected
        ? {
            name: registrantName,
            organization: registrantOrg,
            country: registrantCountry,
            email: registrantEmail,
            privacyProtected,
          }
        : undefined;

    const statusJoined = eppStatuses.join(' ').toLowerCase();
    const doubtReason = /pendingdelete|redemptionperiod/i.test(statusJoined)
      ? `Dominio in fase di scadenza/cancellazione (${eppStatuses.join(', ')}): verificare tempi di rilascio.`
      : undefined;

    return {
      status: 'registered',
      confidence: registeredScore >= 2 ? 'high' : 'medium',
      registryServer: server,
      registrar,
      registrant,
      createdAt,
      expiresAt,
      updatedAt,
      nameservers: nameservers.slice(0, 8),
      eppStatuses: eppStatuses.slice(0, 8),
      dnssec,
      doubtReason,
      raw: trimmed.slice(0, 14000),
      latencyMs,
      protocolUsed,
    };
  }

  // Nessun pattern certo riconosciuto -> massima cautela: DA VERIFICARE MANUALMENTE
  return {
    status: 'manual_review',
    confidence: 'low',
    registryServer: server,
    nameservers: [],
    eppStatuses: [],
    doubtReason: `Risposta WHOIS da ${server} non classificabile con certezza: procedere a verifica manuale.`,
    raw: trimmed.slice(0, 14000),
    latencyMs,
    protocolUsed,
  };
}

async function queryWhois(
  domain: string,
  tld: string,
  callbacks?: EngineCallbacks
): Promise<ProtocolQueryOutcome> {
  const started = Date.now();
  const cleanTld = tld.toLowerCase().replace(/^\./, '');

  // Controllo estensioni note senza WHOIS porta 43 pubblico
  if (WEB_ONLY_WHOIS_TLDS[cleanTld]) {
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: `nic.${cleanTld} (Web-Only)`,
      nameservers: [],
      eppStatuses: [],
      doubtReason: WEB_ONLY_WHOIS_TLDS[cleanTld],
      raw: WEB_ONLY_WHOIS_TLDS[cleanTld],
      latencyMs: Date.now() - started,
      protocolUsed: 'none',
    };
  }

  // Validazione rigorosa sicurezza nome dominio prima di eseguire CLI o socket
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]+)+$/i.test(domain)) {
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: 'validator',
      nameservers: [],
      eppStatuses: [],
      doubtReason: 'Sintassi del nome a dominio non valida.',
      raw: '',
      latencyMs: Date.now() - started,
      protocolUsed: 'none',
    };
  }

  // 1) Se siamo su server Debian/Linux con binario `whois` installato, usiamo direttamente Debian WHOIS!
  const activeWhoisCli = detectDebianWhois();
  if (activeWhoisCli) {
    try {
      const { stdout, stderr } = await execFileAsync(activeWhoisCli, [domain], {
        timeout: 12000,
        maxBuffer: 512 * 1024,
      });
      const output = `${stdout || ''}\n${stderr || ''}`.trim();
      const latencyMs = Date.now() - started;
      const serverHint = (await discoverWhoisServerViaIana(cleanTld)) || `debian-whois (${cleanTld})`;
      return parseWhoisResponse(output, serverHint, 'whois_debian', latencyMs);
    } catch (err: unknown) {
      // Nota: il comando Debian `whois` a volte esce con exit code 1 o 2 quando il dominio è libero o non trovato, ma popola stdout!
      const execErr = err as { stdout?: string; stderr?: string; message?: string };
      const combined = `${execErr.stdout || ''}\n${execErr.stderr || ''}`.trim();
      if (combined.length > 20) {
        const latencyMs = Date.now() - started;
        const serverHint = (await discoverWhoisServerViaIana(cleanTld)) || `debian-whois (${cleanTld})`;
        return parseWhoisResponse(combined, serverHint, 'whois_debian', latencyMs);
      }
      callbacks?.onLog?.({
        level: 'warn',
        domain,
        protocol: 'WHOIS',
        message: `Fallback da Debian CLI a TCP porta 43: ${execErr.message || 'errore esecuzione'}`,
      });
    }
  }

  // 2) Client nativo RFC 3912 TCP porta 43 con referral chasing
  const whoisServer = await discoverWhoisServerViaIana(cleanTld);
  if (!whoisServer) {
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: 'whois.iana.org',
      nameservers: [],
      eppStatuses: [],
      doubtReason: `Nessun server WHOIS pubblico censito su IANA per .${cleanTld}: verificare sul portale del registry nazionale.`,
      raw: `IANA non espone un server WHOIS porta 43 per .${cleanTld}`,
      latencyMs: Date.now() - started,
      protocolUsed: 'none',
    };
  }

  try {
    const queryStr = formatWhoisQueryForServer(whoisServer, domain);
    let raw = await tcpWhoisQuery(whoisServer, queryStr, 10000);

    // Referral chasing per ottenere i dettagli del registrante dal registrar (es. su .com/.net)
    const referralMatch = raw.match(/^\s*(?:Registrar WHOIS Server|Whois Server|refer)\s*:\s*([a-z0-9.-]+)/im);
    const referralHost = referralMatch ? referralMatch[1].trim().toLowerCase() : null;
    if (
      referralHost &&
      referralHost !== whoisServer &&
      !referralHost.includes('http') &&
      referralHost.includes('.')
    ) {
      try {
        const referralRaw = await tcpWhoisQuery(referralHost, domain, 6000);
        if (referralRaw.trim().length > 80) {
          raw = `${raw}\n\n--- REFERRAL WHOIS (${referralHost}) ---\n${referralRaw}`;
        }
      } catch {
        // Il referral opzionale non deve invalidare la risposta autorevole del registry
      }
    }

    const latencyMs = Date.now() - started;
    return parseWhoisResponse(raw, whoisServer, 'whois_tcp', latencyMs);
  } catch (err) {
    if (err instanceof RateLimitError) throw err;
    const latencyMs = Date.now() - started;
    const msg = err instanceof Error ? err.message : 'Errore TCP porta 43';
    return {
      status: 'manual_review',
      confidence: 'low',
      registryServer: whoisServer,
      nameservers: [],
      eppStatuses: [],
      doubtReason: `Connessione WHOIS fallita su ${whoisServer}: ${msg}`,
      raw: msg,
      latencyMs,
      protocolUsed: 'whois_tcp',
    };
  }
}

// ============================================================================
// MOTORE IBRIDO AD ALTA ACCURATEZZA (RDAP + WHOIS DEBIAN / TCP 43)
// ============================================================================

export async function checkDomainHybrid(params: {
  keyword: string;
  tld: string;
  category?: TldCategoryId;
  protocolMode: ProtocolMode;
  callbacks?: EngineCallbacks;
}): Promise<DomainCheckResult> {
  await ensureIanaBootstrap();

  const cleanKeyword = params.keyword.trim().toLowerCase();
  const cleanTld = params.tld.trim().toLowerCase().replace(/^\./, '');
  const domain = `${cleanKeyword}.${cleanTld}`;
  const category = params.category ?? inferCategoryForTld(cleanTld);
  const { protocolMode, callbacks } = params;

  const hasRdap = Boolean(getRdapBaseUrl(cleanTld));
  const startedAll = Date.now();

  let rdapOutcome: ProtocolQueryOutcome | null = null;
  let whoisOutcome: ProtocolQueryOutcome | null = null;

  // Modalità SOLO RDAP
  if (protocolMode === 'rdap_only') {
    if (!hasRdap) {
      callbacks?.onLog?.({
        level: 'warn',
        domain,
        protocol: 'RDAP',
        message: `Nessun endpoint RDAP IANA per .${cleanTld} — marcato Da verificare.`,
      });
      return buildResult(domain, cleanKeyword, cleanTld, category, {
        status: 'manual_review',
        confidence: 'low',
        registryServer: 'IANA Bootstrap',
        nameservers: [],
        eppStatuses: [],
        doubtReason: `L'estensione .${cleanTld} non supporta RDAP pubblico: passare a modalità Ibrida o verificare manualmente.`,
        raw: '',
        latencyMs: Date.now() - startedAll,
        protocolUsed: 'none',
      });
    }
    rdapOutcome = await queryRdap(domain, cleanTld);
    return buildResult(domain, cleanKeyword, cleanTld, category, rdapOutcome!);
  }

  // Modalità SOLO WHOIS
  if (protocolMode === 'whois_only') {
    whoisOutcome = await queryWhois(domain, cleanTld, callbacks);
    return buildResult(domain, cleanKeyword, cleanTld, category, whoisOutcome);
  }

  // Modalità IBRIDA INTELLIGENTE o DOPPIA VERIFICA MASSIMA ACCURATEZZA
  if (hasRdap) {
    callbacks?.onLog?.({
      level: 'info',
      domain,
      protocol: 'RDAP',
      server: new URL(getRdapBaseUrl(cleanTld)!).hostname,
      message: `Interrogazione RDAP avviata per ${domain}`,
    });
    rdapOutcome = await queryRdap(domain, cleanTld);
  }

  const needWhois =
    !rdapOutcome ||
    protocolMode === 'double_verify' ||
    rdapOutcome.status === 'manual_review' ||
    rdapOutcome.confidence !== 'high';

  if (needWhois) {
    if (rdapOutcome && protocolMode === 'hybrid') {
      callbacks?.onLog?.({
        level: 'warn',
        domain,
        protocol: 'FALLBACK',
        message: `RDAP incerto (${rdapOutcome.doubtReason || rdapOutcome.status}) → fallback automatico su WHOIS.`,
      });
    } else if (protocolMode === 'double_verify' && rdapOutcome) {
      callbacks?.onLog?.({
        level: 'info',
        domain,
        protocol: 'WHOIS',
        message: `Doppia verifica attiva: confronto incrociato WHOIS per ${domain}.`,
      });
    } else {
      callbacks?.onLog?.({
        level: 'info',
        domain,
        protocol: detectDebianWhois() ? 'WHOIS-DEBIAN' : 'WHOIS-TCP',
        message: `TLD .${cleanTld} senza RDAP → interrogazione WHOIS.`,
      });
    }

    try {
      whoisOutcome = await queryWhois(domain, cleanTld, callbacks);
    } catch (err) {
      // Se in doppia verifica WHOIS va in rate limit ma RDAP aveva alta confidenza, propaga solo se non abbiamo esito certo
      if (err instanceof RateLimitError && !rdapOutcome) {
        throw err;
      }
      if (err instanceof RateLimitError && rdapOutcome && rdapOutcome.confidence === 'high') {
        callbacks?.onLog?.({
          level: 'throttle',
          domain,
          protocol: 'WHOIS',
          server: err.host,
          message: `WHOIS in rate limit su ${err.host}, mantenuto esito RDAP autorevole con nota cautelativa.`,
        });
        rdapOutcome.doubtReason = `Verifica incrociata WHOIS limitata per rate-limit su ${err.host}; esito basato su RDAP autorevole.`;
        rdapOutcome.confidence = 'medium';
      } else {
        throw err;
      }
    }
  }

  // Fusione e validazione incrociata dei risultati
  if (rdapOutcome && whoisOutcome) {
    // Entrambi concordano su available o registered o reserved
    if (rdapOutcome.status === whoisOutcome.status && rdapOutcome.status !== 'manual_review') {
      const merged: ProtocolQueryOutcome = {
        status: rdapOutcome.status,
        confidence: 'high',
        registryServer: `${rdapOutcome.registryServer} + ${whoisOutcome.registryServer}`,
        rdapUrl: rdapOutcome.rdapUrl,
        registrar: rdapOutcome.registrar || whoisOutcome.registrar,
        registrant: mergeRegistrant(rdapOutcome.registrant, whoisOutcome.registrant),
        createdAt: rdapOutcome.createdAt || whoisOutcome.createdAt,
        expiresAt: rdapOutcome.expiresAt || whoisOutcome.expiresAt,
        updatedAt: rdapOutcome.updatedAt || whoisOutcome.updatedAt,
        nameservers: rdapOutcome.nameservers.length > 0 ? rdapOutcome.nameservers : whoisOutcome.nameservers,
        eppStatuses: rdapOutcome.eppStatuses.length > 0 ? rdapOutcome.eppStatuses : whoisOutcome.eppStatuses,
        dnssec: rdapOutcome.dnssec || whoisOutcome.dnssec,
        doubtReason: rdapOutcome.doubtReason || whoisOutcome.doubtReason,
        raw: rdapOutcome.raw,
        latencyMs: Date.now() - startedAll,
        protocolUsed: 'rdap+whois',
      };
      return buildResult(domain, cleanKeyword, cleanTld, category, merged, rdapOutcome.raw, whoisOutcome.raw);
    }

    // Uno dei due ha dato errore/manual_review mentre l'altro è chiaramente available/registered
    if (rdapOutcome.status === 'manual_review' && whoisOutcome.status !== 'manual_review') {
      return buildResult(domain, cleanKeyword, cleanTld, category, whoisOutcome, rdapOutcome.raw, whoisOutcome.raw);
    }
    if (whoisOutcome.status === 'manual_review' && rdapOutcome.status !== 'manual_review') {
      // Se il motivo del manual_review su WHOIS è semplicemente web-only (es. .es/.gr) ma RDAP ha risposto con alta confidenza
      if (rdapOutcome.confidence === 'high') {
        return buildResult(domain, cleanKeyword, cleanTld, category, rdapOutcome, rdapOutcome.raw, whoisOutcome.raw);
      }
    }

    // DISCREPANZA CRITICA tra RDAP e WHOIS (es. uno dice Libero e l'altro Occupato!) -> DA VERIFICARE!
    return buildResult(
      domain,
      cleanKeyword,
      cleanTld,
      category,
      {
        status: 'manual_review',
        confidence: 'low',
        registryServer: `${rdapOutcome.registryServer} / ${whoisOutcome.registryServer}`,
        rdapUrl: rdapOutcome.rdapUrl,
        registrar: rdapOutcome.registrar || whoisOutcome.registrar,
        registrant: mergeRegistrant(rdapOutcome.registrant, whoisOutcome.registrant),
        createdAt: rdapOutcome.createdAt || whoisOutcome.createdAt,
        expiresAt: rdapOutcome.expiresAt || whoisOutcome.expiresAt,
        updatedAt: rdapOutcome.updatedAt || whoisOutcome.updatedAt,
        nameservers: rdapOutcome.nameservers.length > 0 ? rdapOutcome.nameservers : whoisOutcome.nameservers,
        eppStatuses: Array.from(new Set([...rdapOutcome.eppStatuses, ...whoisOutcome.eppStatuses])),
        doubtReason: `Discrepanza tra protocolli: RDAP indica "${rdapOutcome.status}" mentre WHOIS indica "${whoisOutcome.status}". Procedere con verifica manuale.`,
        raw: rdapOutcome.raw,
        latencyMs: Date.now() - startedAll,
        protocolUsed: 'rdap+whois',
      },
      rdapOutcome.raw,
      whoisOutcome.raw
    );
  }

  const single = rdapOutcome || whoisOutcome!;
  return buildResult(
    domain,
    cleanKeyword,
    cleanTld,
    category,
    single,
    rdapOutcome?.raw,
    whoisOutcome?.raw
  );
}

function mergeRegistrant(a?: RegistrantInfo, b?: RegistrantInfo): RegistrantInfo | undefined {
  if (!a && !b) return undefined;
  return {
    name: a?.name || b?.name,
    organization: a?.organization || b?.organization,
    country: a?.country || b?.country,
    email: a?.email || b?.email,
    privacyProtected: a?.privacyProtected ?? b?.privacyProtected,
  };
}

function buildResult(
  domain: string,
  keyword: string,
  tld: string,
  category: TldCategoryId,
  outcome: ProtocolQueryOutcome,
  rawRdap?: string,
  rawWhois?: string
): DomainCheckResult {
  return {
    domain,
    keyword,
    tld,
    category,
    status: outcome.status,
    originalStatus: outcome.status,
    confidence: outcome.confidence,
    protocolUsed: outcome.protocolUsed,
    registryServer: outcome.registryServer,
    rdapUrl: outcome.rdapUrl,
    registrar: outcome.registrar,
    registrant: outcome.registrant,
    createdAt: outcome.createdAt,
    expiresAt: outcome.expiresAt,
    updatedAt: outcome.updatedAt,
    nameservers: outcome.nameservers,
    eppStatuses: outcome.eppStatuses,
    dnssec: outcome.dnssec,
    doubtReason: outcome.doubtReason,
    latencyMs: outcome.latencyMs,
    checkedAt: new Date().toISOString(),
    rawRdap: rawRdap ?? (outcome.protocolUsed === 'rdap' ? outcome.raw : undefined),
    rawWhois:
      rawWhois ??
      (outcome.protocolUsed === 'whois_debian' || outcome.protocolUsed === 'whois_tcp'
        ? outcome.raw
        : undefined),
    manuallyEdited: false,
    operatorNotes: '',
    priority: outcome.status === 'available' ? 'media' : 'nessuna',
    includeInExport: true,
  };
}
