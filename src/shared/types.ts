export type TldCategoryId =
  | 'generic'
  | 'europe'
  | 'americas'
  | 'asia'
  | 'oceania'
  | 'africa'
  | 'new_gtld';

export interface TldEntry {
  tld: string; // senza punto iniziale, es. "com", "co.uk", "it"
  category: TldCategoryId;
  label: string; // descrizione geografica o tematica in italiano
  popular?: boolean;
}

export interface TldCategoryMeta {
  id: TldCategoryId;
  name: string;
  shortName: string;
  description: string;
}

export type DomainStatus =
  | 'available'
  | 'registered'
  | 'manual_review'
  | 'reserved';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ProtocolMode =
  | 'hybrid'
  | 'double_verify'
  | 'rdap_only'
  | 'whois_only';

export type ProtocolUsed =
  | 'rdap'
  | 'whois_debian'
  | 'whois_tcp'
  | 'rdap+whois'
  | 'none';

export type RateLimitProfile = 'prudent' | 'balanced' | 'fast';

export type RegistrationPriority = 'alta' | 'media' | 'bassa' | 'nessuna';

export interface RegistrantInfo {
  name?: string;
  organization?: string;
  country?: string;
  email?: string;
  privacyProtected?: boolean;
}

export interface DomainCheckResult {
  domain: string;
  keyword: string;
  tld: string;
  category: TldCategoryId;
  status: DomainStatus;
  originalStatus: DomainStatus;
  confidence: ConfidenceLevel;
  protocolUsed: ProtocolUsed;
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
  latencyMs: number;
  checkedAt: string;
  rawRdap?: string;
  rawWhois?: string;
  // Campi modificabili dall'operatore a monitor prima dell'export Excel
  manuallyEdited: boolean;
  whoisOverride?: string;
  operatorNotes: string;
  priority: RegistrationPriority;
  includeInExport: boolean;
}

export type ServerLogLevel = 'info' | 'success' | 'warn' | 'error' | 'throttle';

export interface ServerLogEntry {
  id: string;
  timestamp: string;
  level: ServerLogLevel;
  domain?: string;
  protocol?: string;
  server?: string;
  latencyMs?: number;
  message: string;
}

export type ScanJobState =
  | 'running'
  | 'paused'
  | 'completed'
  | 'cancelled';

export interface AiBrandReport {
  generatedAt: string;
  provider: 'omniroute' | 'gemini';
  model: string;
  executiveSummary: string;
  riskAssessment: string;
  occupiedAnalysis: string;
  priorityRecommendations: Array<{
    domain: string;
    urgency: 'Alta' | 'Media' | 'Bassa';
    rationale: string;
  }>;
  manualReviewGuidance: string;
  newGtldStrategy: string;
  operatorCommentary?: string;
}

export interface ScanJobSummary {
  id: string;
  brandName: string;
  keywords: string[];
  categories: TldCategoryId[];
  protocolMode: ProtocolMode;
  rateProfile: RateLimitProfile;
  state: ScanJobState;
  createdAt: string;
  completedAt?: string;
  createdBy: {
    id: string;
    name: string;
    company: string;
    email: string;
  };
  totalDomains: number;
  completedDomains: number;
  counts: {
    available: number;
    registered: number;
    manual_review: number;
    reserved: number;
  };
  hasAiReport: boolean;
}

export interface ScanJob extends ScanJobSummary {
  tlds: string[];
  results: DomainCheckResult[];
  logs: ServerLogEntry[];
  activeHosts: Array<{
    host: string;
    queued: number;
    cooldownUntil?: number;
    throttleHits: number;
  }>;
  aiReport?: AiBrandReport;
}

export interface PartnerUser {
  id: string;
  name: string;
  company: string;
  email: string;
  role: 'admin' | 'partner';
  createdAt: string;
  lastLoginAt?: string;
}

export interface SystemCapabilities {
  debianWhoisAvailable: boolean;
  debianWhoisPath: string | null;
  ianaRdapLoaded: boolean;
  ianaRdapTldCount: number;
  ianaTldTotalCount: number;
  portalLockEnabled: boolean;
  hasAdmin: boolean;
  serverSettings: {
    omnirouteBaseUrl: string;
    omnirouteDefaultModel: string;
    whoisCliPath: string;
  };
  aiProviders: {
    omniroute: {
      configured: boolean;
      reachable: boolean;
      baseUrlMasked: string | null;
      defaultModel: string | null;
      models: string[];
      error?: string;
    };
    gemini: {
      configured: boolean;
      defaultModel: string;
    };
  };
}
