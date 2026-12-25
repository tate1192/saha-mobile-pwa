import { normalizeServerUrl } from '@/src/utils/url';
import { SAME_ORIGIN } from '@/src/config';
import type { Session } from './types';

/**
 * Minimal Odoo JSON-RPC client: database discovery, session authentication,
 * session check and session destroy. Job/form data still comes from the mock
 * API until `field_operation_mobile` lands on the Odoo side.
 */
const TIMEOUT_MS = 8000;

/**
 * Real Odoo logins carry a local session marker, not a bearer credential: the
 * actual authentication is the Odoo session cookie set by
 * `/web/session/authenticate`. The prefix only lets the UI tell an Odoo session
 * apart from the mock login.
 */
const ODOO_SESSION_PREFIX = 'odoo-';

export function isOdooSessionToken(token: string | null | undefined): boolean {
  return token?.startsWith(ODOO_SESSION_PREFIX) ?? false;
}

interface JsonRpcError {
  data?: { message?: string; name?: string };
  message?: string;
  code?: number;
}

/** The request never reached Odoo, or Odoo did not answer with JSON-RPC. */
export class OdooTransportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OdooTransportError';
  }
}

/**
 * Odoo itself answered with a JSON-RPC error. `code` is Odoo's error code:
 * 100 = expired/missing session, 404 = unknown route, 0 = server error.
 */
export class OdooRpcError extends Error {
  code?: number;
  errorName?: string;

  constructor(message: string, error: JsonRpcError) {
    super(message);
    this.name = 'OdooRpcError';
    this.code = error.code;
    this.errorName = error.data?.name;
  }
}

interface JsonRpcResponse<T> {
  result?: T;
  error?: JsonRpcError;
}

interface AuthenticateResult {
  uid?: number;
  name?: string;
  username?: string;
  db?: string;
}

/**
 * Browsers cannot call another origin (Odoo sends no CORS headers), so the web
 * build talks to a same-origin reverse proxy mounted at `/odoo`. Native builds
 * hit the typed URL directly.
 */
export function apiBase(serverUrl: string): string {
  // Same-origin build (served under the customer's Odoo domain, e.g. /saha/):
  // talk to the page's own origin with relative paths — no CORS proxy needed.
  if (SAME_ORIGIN) return '';
  const proxied = process.env.EXPO_PUBLIC_ODOO_PROXY === 'true';
  const browser = typeof window !== 'undefined' && typeof window.location !== 'undefined';
  const target = normalizeServerUrl(serverUrl);
  if (proxied && browser) {
    // Proxy path carries the target host so the typed server actually decides
    // where the request lands: /api/odoo/<host>/web/session/authenticate.
    // nginx only forwards allowlisted hosts (see the /api/odoo/ block).
    const host = target.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    if (!host) return '/odoo';
    // The typed value must be a bare host[:port]: anything else (`user@host`,
    // query strings, traversal) would let the address pick another upstream
    // instead of failing.
    return HOST_PATTERN.test(host) ? `/api/odoo/${host}` : '';
  }
  return target;
}

const HOST_PATTERN =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*(:\d{1,5})?$/i;

/**
 * The page's own origin (`https://uzmantem.com`) in a browser; empty on native.
 * The same-origin build logs in against this address without asking the user.
 */
export function currentOriginUrl(): string {
  if (typeof window === 'undefined' || !window.location) return '';
  return window.location.origin;
}

function friendlyError(error: JsonRpcError): string {
  const raw = error.data?.message ?? error.message ?? '';
  if (/access denied/i.test(raw)) return 'E-posta veya şifre hatalı.';
  if (/database .* not found|does not exist/i.test(raw)) return 'Veritabanı bulunamadı.';
  return raw || 'Sunucu isteği reddetti.';
}

async function rpc<T>(serverUrl: string, path: string, params: unknown): Promise<T> {
  const base = apiBase(serverUrl);
  // Same-origin builds call relative paths ('/web/...'): an empty base is valid.
  if (!base && !SAME_ORIGIN) throw new Error('Geçerli bir sunucu adresi gir (https://...).');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params }),
      credentials: 'include',
      signal: controller.signal,
    });
  } catch {
    throw new OdooTransportError('Sunucuya ulaşılamadı. Adresi ve bağlantıyı kontrol et.');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new OdooTransportError(`Sunucu ${response.status} döndü.`);
  }

  const payload = (await response.json().catch(() => null)) as JsonRpcResponse<T> | null;
  if (!payload) throw new OdooTransportError('Sunucudan geçersiz yanıt geldi.');
  if (payload.error) throw new OdooRpcError(friendlyError(payload.error), payload.error);
  return payload.result as T;
}

/**
 * Real database list from `/web/database/list` (requires `list_db = True`).
 * Production servers usually disable it, so a refusal here is expected and the
 * caller must let the user type the database name instead of blocking.
 */
export async function listDatabases(serverUrl: string): Promise<string[]> {
  let result: unknown;
  try {
    result = await rpc<unknown>(serverUrl, '/web/database/list', {});
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : '';
    if (/şifre hatalı|Access Denied/i.test(message)) {
      throw new Error('Sunucuda veritabanı listesi kapalı; adı elle yazabilirsin.');
    }
    throw caught;
  }
  if (!Array.isArray(result)) return [];
  return result.filter((name): name is string => typeof name === 'string');
}

interface SameOriginLoginResult {
  uid?: number | false;
  db?: string;
  name?: string;
  username?: string;
}

function parseCsrfToken(html: string): string {
  const match = html.match(/name="csrf_token"[^>]*value="([^"]+)"/);
  return match ? match[1] : '';
}

function parseLoginAlert(html: string): string {
  const match = html.match(/class="alert alert-danger"[^>]*>\s*([^<]+)/);
  return match ? match[1].trim() : '';
}

/**
 * Real Odoo login on a same-origin deployment, through the browser's own
 * `/web/login` form.
 *
 * `/web/session/authenticate` requires the database name and `/web/database/list`
 * is closed on most production servers (`list_db = False`); the login form does
 * not: Odoo resolves the database from `dbfilter` for the host, so the field
 * worker only types e-mail and password. After the POST the session cookie is
 * verified with `/web/session/get_session_info`, which also returns the
 * database name, uid and user name.
 */
export async function authenticateSameOrigin(input: {
  email: string;
  password: string;
}): Promise<Session> {
  const page = await fetch('/web/login', { credentials: 'include' });
  if (!page.ok) throw new OdooTransportError(`Sunucu ${page.status} döndü.`);
  const html = await page.text();
  const csrf = parseCsrfToken(html);
  if (!csrf) throw new OdooTransportError('Odoo giriş formu bulunamadı.');
  // Rendered only when the host exposes several databases; single-DB
  // deployments rely on dbfilter and omit the field.
  const dbField = html.match(/name="db"[^>]*value="([^"]+)"/);

  const body = new URLSearchParams();
  body.set('csrf_token', csrf);
  body.set('login', input.email);
  body.set('password', input.password);
  if (dbField && dbField[1]) body.set('db', dbField[1]);

  const response = await fetch('/web/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    credentials: 'include',
  });
  const after = await response.text();

  let info: SameOriginLoginResult | null = null;
  try {
    info = await rpc<SameOriginLoginResult | null>('', '/web/session/get_session_info', {});
  } catch (caught) {
    if (caught instanceof OdooRpcError && isSessionRejection(caught)) {
      throw new Error(parseLoginAlert(after) || 'E-posta veya şifre hatalı.');
    }
    throw caught;
  }
  if (!info || typeof info.uid !== 'number' || info.uid <= 0) {
    throw new Error(parseLoginAlert(after) || 'E-posta veya şifre hatalı.');
  }

  const database = info.db ?? '';
  const login = info.username ?? input.email;
  const name = info.name?.trim() || login;

  return {
    token: `${ODOO_SESSION_PREFIX}${database || 'same-origin'}-${info.uid}-${Date.now()}`,
    user: { id: info.uid, name, email: login },
    tenant: {
      code: database || 'same-origin',
      name: database || 'same-origin',
      serverUrl: currentOriginUrl(),
      database,
    },
    // The app never derives capabilities from Odoo groups. They arrive with
    // `/api/mobile/v1/bootstrap`; until that endpoint exists an Odoo login
    // grants nothing in the UI.
    capabilities: [],
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

/** Real Odoo login via `/web/session/authenticate`. */
export async function authenticate(input: {
  serverUrl: string;
  database: string;
  email: string;
  password: string;
}): Promise<Session> {
  const result = await rpc<AuthenticateResult | null>(
    input.serverUrl,
    '/web/session/authenticate',
    { db: input.database, login: input.email, password: input.password },
  );

  if (!result || typeof result.uid !== 'number') {
    throw new Error('E-posta veya şifre hatalı.');
  }

  const database = result.db ?? input.database;
  const login = result.username ?? input.email;
  const name = result.name?.trim() || login;

  return {
    token: `${ODOO_SESSION_PREFIX}${database}-${result.uid}-${Date.now()}`,
    user: { id: result.uid, name, email: login },
    tenant: {
      code: database,
      name: database,
      serverUrl: normalizeServerUrl(input.serverUrl),
      database,
    },
    // The app never derives capabilities from Odoo groups. They arrive with
    // `/api/mobile/v1/bootstrap`; until that endpoint exists an Odoo login
    // grants nothing in the UI.
    capabilities: [],
    // Advisory only: Odoo decides the cookie lifetime, so the session is
    // re-checked against the server on every hydrate (see verifySession).
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

interface SessionInfoResult {
  uid?: number | false;
}

/**
 * Checks whether the server still accepts the stored Odoo session cookie.
 * `unknown` means the check itself could not run (offline); the caller must
 * keep a session in that state instead of logging the user out and wiping the
 * outbox just because the device has no connectivity.
 */
export type SessionCheck = 'valid' | 'invalid' | 'unknown';

/**
 * Odoo 19 routes `/web/session/get_session_info` with `auth='user'`: a missing
 * or expired cookie is answered with a JSON-RPC error (code 100,
 * `SessionExpiredException`), never with a `{uid: false}` result body.
 */
function isSessionRejection(error: OdooRpcError): boolean {
  if (error.code === 100) return true;
  if (error.errorName === 'odoo.http.SessionExpiredException') return true;
  return /session expired/i.test(error.message);
}

export async function verifySession(serverUrl: string): Promise<SessionCheck> {
  try {
    const result = await rpc<SessionInfoResult | null>(
      serverUrl,
      '/web/session/get_session_info',
      {},
    );
    return typeof result?.uid === 'number' && result.uid > 0 ? 'valid' : 'invalid';
  } catch (caught) {
    // A session rejection ends the session; a transport failure, HTTP error or
    // any other server error stays inconclusive so the caller can keep the
    // session instead of wiping the outbox.
    return caught instanceof OdooRpcError && isSessionRejection(caught)
      ? 'invalid'
      : 'unknown';
  }
}

/** Revokes the Odoo session cookie server-side. Best effort. */
export async function destroySession(serverUrl: string): Promise<void> {
  try {
    await rpc<unknown>(serverUrl, '/web/session/destroy', {});
  } catch {
    // The local session is cleared either way.
  }
}
