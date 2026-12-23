import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import type { PartnerUser } from '../src/shared/types.ts';
import { loadServerSettings, updateServerSettings } from './settings.ts';

interface StoredPartner extends PartnerUser {
  passwordHash: string;
  passwordSalt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PARTNERS_FILE = path.join(DATA_DIR, 'partners.json');
const COOKIE_NAME = 'meridiana_partner_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 giorni

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`meridiana-whois-${process.cwd()}`).digest('hex');

const SETUP_ADMIN_USER: PartnerUser = {
  id: 'setup-bypass-admin',
  name: 'Amministratore (Modalità Libera)',
  company: 'Configurazione post-installazione',
  email: 'setup@locale',
  role: 'admin',
  createdAt: new Date().toISOString(),
};

export interface AuthenticatedRequest extends Request {
  partner?: PartnerUser;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createStoredPartner(
  name: string,
  company: string,
  email: string,
  password: string,
  role: 'admin' | 'partner'
): StoredPartner {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    id: crypto.randomUUID(),
    name,
    company,
    email: email.trim().toLowerCase(),
    role,
    createdAt: new Date().toISOString(),
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
  };
}

function loadPartners(): StoredPartner[] {
  ensureDataDir();
  if (!fs.existsSync(PARTNERS_FILE)) {
    // Se in .env sono definite credenziali reali esplicite, crea quell'account;
    // altrimenti lascia vuoto così l'utente può inserirle dopo l'installazione.
    const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD || '';
    if (envEmail && envPassword && envPassword !== 'Partner2026!') {
      const initial = [createStoredPartner('Amministratore', 'Sede Centrale', envEmail, envPassword, 'admin')];
      fs.writeFileSync(PARTNERS_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    fs.writeFileSync(PARTNERS_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }

  try {
    const raw = fs.readFileSync(PARTNERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // ignora
  }
  return [];
}

function savePartners(partners: StoredPartner[]): void {
  ensureDataDir();
  fs.writeFileSync(PARTNERS_FILE, JSON.stringify(partners, null, 2), 'utf-8');
}

function toPublicPartner(partner: StoredPartner): PartnerUser {
  return {
    id: partner.id,
    name: partner.name,
    company: partner.company,
    email: partner.email,
    role: partner.role,
    createdAt: partner.createdAt,
    lastLoginAt: partner.lastLoginAt,
  };
}

function signSessionToken(partnerId: string): string {
  const payload = JSON.stringify({
    sub: partnerId,
    exp: Date.now() + SESSION_TTL_MS,
  });
  const encoded = Buffer.from(payload, 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): { sub: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isPortalLocked(): boolean {
  const settings = loadServerSettings();
  const partners = loadPartners();
  // Il blocco login è attivo solo se esplicitamente abilitato E esiste almeno un account configurato
  return settings.portalLockEnabled && partners.length > 0;
}

export function hasConfiguredAdmin(): boolean {
  return loadPartners().some((p) => p.role === 'admin');
}

export function authenticatePartner(email: string, password: string): PartnerUser | null {
  const normalized = email.trim().toLowerCase();
  const partners = loadPartners();
  const found = partners.find((p) => p.email === normalized);
  if (!found) return null;
  if (!verifyPassword(password, found.passwordSalt, found.passwordHash)) return null;

  found.lastLoginAt = new Date().toISOString();
  savePartners(partners);
  return toPublicPartner(found);
}

export function completeInitialAdminSetup(input: {
  name: string;
  company: string;
  email: string;
  password: string;
  enableLock: boolean;
}): { ok: true; partner: PartnerUser } | { ok: false; error: string } {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Inserire un indirizzo email valido.' };
  }
  if (!input.password || input.password.length < 8) {
    return { ok: false, error: 'La password deve contenere almeno 8 caratteri.' };
  }

  const partners = loadPartners();
  const existing = partners.find((p) => p.email === email);
  let target: StoredPartner;
  if (existing) {
    const salt = crypto.randomBytes(16).toString('hex');
    existing.name = input.name.trim() || existing.name;
    existing.company = input.company.trim() || existing.company;
    existing.role = 'admin';
    existing.passwordSalt = salt;
    existing.passwordHash = hashPassword(input.password, salt);
    existing.lastLoginAt = new Date().toISOString();
    target = existing;
  } else {
    target = createStoredPartner(
      input.name.trim() || 'Amministratore',
      input.company.trim() || 'Sede Centrale',
      email,
      input.password,
      'admin'
    );
    target.lastLoginAt = new Date().toISOString();
    partners.push(target);
  }

  savePartners(partners);
  updateServerSettings({ portalLockEnabled: input.enableLock });
  return { ok: true, partner: toPublicPartner(target) };
}

export function setSessionCookie(res: Response, partnerId: string, req: Request): void {
  const token = signSessionToken(partnerId);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response, req: Request): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
  });
}

export function getPartnerFromRequest(req: Request): PartnerUser | null {
  const token = req.cookies?.[COOKIE_NAME];
  if (token && typeof token === 'string') {
    const payload = verifySessionToken(token);
    if (payload) {
      const partners = loadPartners();
      const found = partners.find((p) => p.id === payload.sub);
      if (found) return toPublicPartner(found);
    }
  }

  // Se il blocco login non è ancora stato attivato dall'amministratore, consenti accesso diretto in modalità setup/bypass
  if (!isPortalLocked()) {
    return SETUP_ADMIN_USER;
  }

  return null;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const partner = getPartnerFromRequest(req);
  if (!partner) {
    res.status(401).json({ error: 'Accesso riservato ai partner registrati. Effettua il login.' });
    return;
  }
  req.partner = partner;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.partner) {
    res.status(401).json({ error: 'Sessione non autenticata.' });
    return;
  }
  if (req.partner.role !== 'admin') {
    res.status(403).json({ error: 'Operazione riservata agli amministratori del portale.' });
    return;
  }
  next();
}

export function listPartners(): PartnerUser[] {
  return loadPartners().map(toPublicPartner);
}

export function addPartner(input: {
  name: string;
  company: string;
  email: string;
  password: string;
  role: 'admin' | 'partner';
}): { ok: true; partner: PartnerUser } | { ok: false; error: string } {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Inserire un indirizzo email valido.' };
  }
  if (!input.password || input.password.length < 8) {
    return { ok: false, error: 'La password deve contenere almeno 8 caratteri.' };
  }
  const partners = loadPartners();
  if (partners.some((p) => p.email === email)) {
    return { ok: false, error: 'Esiste già un partner registrato con questa email.' };
  }
  const created = createStoredPartner(
    input.name.trim() || 'Partner',
    input.company.trim() || 'Partner Esterno',
    email,
    input.password,
    input.role === 'admin' ? 'admin' : 'partner'
  );
  partners.push(created);
  savePartners(partners);
  return { ok: true, partner: toPublicPartner(created) };
}

export function deletePartner(id: string, requesterId: string): { ok: true } | { ok: false; error: string } {
  if (id === requesterId) {
    return { ok: false, error: 'Non puoi eliminare il tuo stesso account amministratore.' };
  }
  const partners = loadPartners();
  const next = partners.filter((p) => p.id !== id);
  if (next.length === partners.length) {
    return { ok: false, error: 'Partner non trovato.' };
  }
  // Se non resta nessun admin, disattiva il blocco login per evitare lockout
  if (!next.some((p) => p.role === 'admin')) {
    updateServerSettings({ portalLockEnabled: false });
  }
  savePartners(next);
  return { ok: true };
}

export function updatePartnerPassword(
  id: string,
  newPassword: string
): { ok: true } | { ok: false; error: string } {
  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: 'La nuova password deve avere almeno 8 caratteri.' };
  }
  const partners = loadPartners();
  const found = partners.find((p) => p.id === id);
  if (!found) return { ok: false, error: 'Partner non trovato.' };
  const salt = crypto.randomBytes(16).toString('hex');
  found.passwordSalt = salt;
  found.passwordHash = hashPassword(newPassword, salt);
  savePartners(partners);
  return { ok: true };
}
