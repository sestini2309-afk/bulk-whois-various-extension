import fs from 'node:fs';
import path from 'node:path';

export interface ServerSettings {
  portalLockEnabled: boolean;
  omnirouteBaseUrl: string;
  omnirouteDefaultModel: string;
  whoisCliPath: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function defaultSettings(): ServerSettings {
  // Se ADMIN_EMAIL e ADMIN_PASSWORD sono esplicitamente configurati in .env (diversi dal placeholder),
  // abilita automaticamente il blocco login; altrimenti avvia in modalità libera configurabile post-installazione.
  const hasExplicitEnvAdmin = Boolean(
    process.env.ADMIN_EMAIL &&
      process.env.ADMIN_PASSWORD &&
      process.env.ADMIN_PASSWORD !== 'Partner2026!'
  );

  return {
    portalLockEnabled: hasExplicitEnvAdmin,
    omnirouteBaseUrl: (process.env.OMNIROUTE_BASE_URL || '').trim(),
    omnirouteDefaultModel: (process.env.OMNIROUTE_DEFAULT_MODEL || '').trim(),
    whoisCliPath: (process.env.WHOIS_CLI_PATH || '').trim(),
  };
}

export function loadServerSettings(): ServerSettings {
  ensureDataDir();
  if (!fs.existsSync(SETTINGS_FILE)) {
    const initial = defaultSettings();
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(SETTINGS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ServerSettings>;
    const defaults = defaultSettings();
    return {
      portalLockEnabled:
        typeof parsed.portalLockEnabled === 'boolean'
          ? parsed.portalLockEnabled
          : defaults.portalLockEnabled,
      omnirouteBaseUrl:
        typeof parsed.omnirouteBaseUrl === 'string'
          ? parsed.omnirouteBaseUrl.trim()
          : defaults.omnirouteBaseUrl,
      omnirouteDefaultModel:
        typeof parsed.omnirouteDefaultModel === 'string'
          ? parsed.omnirouteDefaultModel.trim()
          : defaults.omnirouteDefaultModel,
      whoisCliPath:
        typeof parsed.whoisCliPath === 'string'
          ? parsed.whoisCliPath.trim()
          : defaults.whoisCliPath,
    };
  } catch {
    const fallback = defaultSettings();
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

export function updateServerSettings(patch: Partial<ServerSettings>): ServerSettings {
  const current = loadServerSettings();
  const next: ServerSettings = {
    portalLockEnabled:
      typeof patch.portalLockEnabled === 'boolean'
        ? patch.portalLockEnabled
        : current.portalLockEnabled,
    omnirouteBaseUrl:
      typeof patch.omnirouteBaseUrl === 'string'
        ? patch.omnirouteBaseUrl.trim().replace(/\/+$/, '')
        : current.omnirouteBaseUrl,
    omnirouteDefaultModel:
      typeof patch.omnirouteDefaultModel === 'string'
        ? patch.omnirouteDefaultModel.trim()
        : current.omnirouteDefaultModel,
    whoisCliPath:
      typeof patch.whoisCliPath === 'string'
        ? patch.whoisCliPath.trim()
        : current.whoisCliPath,
  };
  ensureDataDir();
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}
