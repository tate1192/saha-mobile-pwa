import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiBase,
  authenticate,
  authenticateSameOrigin,
  destroySession,
  isOdooSessionToken,
  listDatabases,
  verifySession,
} from './odoo';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('AbortController', class {
    signal = {};
    abort() {}
  });
  delete process.env.EXPO_PUBLIC_ODOO_PROXY;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(payload: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => payload };
}

describe('apiBase', () => {
  it('uses the typed server directly outside the browser', () => {
    expect(apiBase('truncservis.com')).toBe('https://truncservis.com');
  });

  it('uses the same-origin proxy on web when enabled', () => {
    process.env.EXPO_PUBLIC_ODOO_PROXY = 'true';
    vi.stubGlobal('window', { location: { href: 'https://mobil.truncservis.com/' } });
    expect(apiBase('truncservis.com')).toBe('/api/odoo/truncservis.com');
  });

  it('carries the typed host into the proxy path', () => {
    process.env.EXPO_PUBLIC_ODOO_PROXY = 'true';
    vi.stubGlobal('window', { location: { href: 'https://mobil.truncservis.com/' } });
    expect(apiBase('https://test.uzmantem.com/')).toBe('/api/odoo/test.uzmantem.com');
  });

  it('falls back to the legacy proxy when no host is typed', () => {
    process.env.EXPO_PUBLIC_ODOO_PROXY = 'true';
    vi.stubGlobal('window', { location: { href: 'https://mobil.truncservis.com/' } });
    expect(apiBase('')).toBe('/odoo');
  });

  it('keeps a host:port typed for the proxy', () => {
    process.env.EXPO_PUBLIC_ODOO_PROXY = 'true';
    vi.stubGlobal('window', { location: { href: 'https://mobil.truncservis.com/' } });
    expect(apiBase('https://erp.example.com:8443/')).toBe('/api/odoo/erp.example.com:8443');
  });

  it('refuses a server address that is not a bare host', () => {
    process.env.EXPO_PUBLIC_ODOO_PROXY = 'true';
    vi.stubGlobal('window', { location: { href: 'https://mobil.truncservis.com/' } });
    expect(apiBase('https://user@evil.example.com')).toBe('');
    expect(apiBase('https://a..b')).toBe('');
    expect(apiBase('https://-bad.example.com')).toBe('');
  });
});

describe('listDatabases', () => {
  it('returns the database names from the server', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ result: ['master_v19', 'demo'] }));

    await expect(listDatabases('truncservis.com')).resolves.toEqual(['master_v19', 'demo']);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://truncservis.com/web/database/list');
    expect(JSON.parse(init.body)).toEqual({ jsonrpc: '2.0', method: 'call', params: {} });
  });

  it('drops non-string entries and survives an empty result', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ result: null }));
    await expect(listDatabases('truncservis.com')).resolves.toEqual([]);
  });

  it('surfaces a network failure instead of falling back silently', async () => {
    fetchMock.mockRejectedValue(new Error('dns'));
    await expect(listDatabases('truncservisi.com')).rejects.toThrow(
      'Sunucuya ulaşılamadı. Adresi ve bağlantıyı kontrol et.',
    );
  });

  it('passes the Odoo error message through', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { data: { message: 'Access Denied' } } }),
    );
    await expect(listDatabases('truncservis.com')).rejects.toThrow(
      'Sunucuda veritabanı listesi kapalı; adı elle yazabilirsin.',
    );
  });
});

describe('authenticate', () => {
  it('maps the Odoo session onto the app session', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        result: { uid: 7, name: 'Ali Veli', username: 'ali@truncservis.com', db: 'master_v19' },
      }),
    );

    const session = await authenticate({
      serverUrl: 'truncservis.com',
      database: 'master_v19',
      email: 'ali@truncservis.com',
      password: 'gizli',
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(fetchMock.mock.calls[0][0]).toBe('https://truncservis.com/web/session/authenticate');
    expect(JSON.parse(init.body).params).toEqual({
      db: 'master_v19',
      login: 'ali@truncservis.com',
      password: 'gizli',
    });

    expect(session.user).toEqual({ id: 7, name: 'Ali Veli', email: 'ali@truncservis.com' });
    expect(session.tenant.code).toBe('master_v19');
    expect(session.tenant.serverUrl).toBe('https://truncservis.com');
    // Capabilities come from `/api/mobile/v1/bootstrap`, never from a login.
    expect(session.capabilities).toEqual([]);
    expect(isOdooSessionToken(session.token)).toBe(true);
  });

  it('rejects a null result as bad credentials', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ result: null }));
    await expect(
      authenticate({
        serverUrl: 'truncservis.com',
        database: 'master_v19',
        email: 'x@y.com',
        password: 'yanlis',
      }),
    ).rejects.toThrow('E-posta veya şifre hatalı.');
  });

  it('keeps the friendly message for an Access Denied login error', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        jsonrpc: '2.0',
        id: null,
        error: { code: 0, message: 'Odoo Server Error', data: { message: 'Access Denied' } },
      }),
    );
    await expect(
      authenticate({
        serverUrl: 'truncservis.com',
        database: 'master_v19',
        email: 'x@y.com',
        password: 'yanlis',
      }),
    ).rejects.toThrow('E-posta veya şifre hatalı.');
  });
});

describe('verifySession', () => {
  it('reports a live session', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ result: { uid: 7 } }));
    await expect(verifySession('truncservis.com')).resolves.toBe('valid');
  });

  it('reports a dropped session from the Odoo 19 session-expired error', async () => {
    // Odoo answers `/web/session/get_session_info` (auth='user') with HTTP 200
    // and this JSON-RPC error when the cookie is missing or expired.
    fetchMock.mockResolvedValue(
      jsonResponse({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: 100,
          message: 'Odoo Session Expired',
          data: {
            name: 'odoo.http.SessionExpiredException',
            message: 'Session expired',
          },
        },
      }),
    );
    await expect(verifySession('truncservis.com')).resolves.toBe('invalid');
  });

  it('stays inconclusive on an unrelated server error', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        jsonrpc: '2.0',
        id: null,
        error: { code: 0, message: 'Odoo Server Error', data: { message: 'boom' } },
      }),
    );
    await expect(verifySession('truncservis.com')).resolves.toBe('unknown');
  });

  it('stays inconclusive when the server cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(verifySession('truncservis.com')).resolves.toBe('unknown');
  });

  it('stays inconclusive on an HTTP error from the proxy', async () => {
    fetchMock.mockResolvedValue(jsonResponse(null, false, 502));
    await expect(verifySession('truncservis.com')).resolves.toBe('unknown');
  });
});

describe('destroySession', () => {
  it('posts to the Odoo session destroy route', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ result: true }));
    await destroySession('truncservis.com');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://truncservis.com/web/session/destroy');
    expect(JSON.parse(init.body)).toEqual({ jsonrpc: '2.0', method: 'call', params: {} });
  });

  it('never throws when the destroy call fails', async () => {
    fetchMock.mockRejectedValue(new Error('dns'));
    await expect(destroySession('truncservis.com')).resolves.toBeUndefined();
  });
});

describe('authenticateSameOrigin', () => {
  // The module reads EXPO_PUBLIC_SAME_ORIGIN at import time, so load a fresh
  // copy with the flag on — that is what the customer-domain build ships with.
  let sameOrigin: typeof import('./odoo');
  beforeAll(async () => {
    vi.stubEnv('EXPO_PUBLIC_SAME_ORIGIN', 'true');
    vi.resetModules();
    sameOrigin = await import('./odoo');
    vi.unstubAllEnvs();
  });

  const loginHtml = (extra = '') => `
    <form action="/web/login" method="post">
      <input type="hidden" name="csrf_token" value="tok-123"/>
      ${extra}
      <input name="login"/><input name="password"/>
    </form>`;

  it('logs in through /web/login and builds the session from session_info', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => loginHtml() })
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => '<html>ok</html>' })
      .mockResolvedValueOnce(
        jsonResponse({
          result: {
            uid: 7,
            db: 'uzman_v19',
            name: 'Ali Veli',
            username: 'ali@uzmantem.com',
          },
        }),
      );

    const session = await sameOrigin.authenticateSameOrigin({
      email: 'ali@uzmantem.com',
      password: 'gizli',
    });

    expect(session.user).toEqual({ id: 7, name: 'Ali Veli', email: 'ali@uzmantem.com' });
    expect(session.tenant.database).toBe('uzman_v19');
    expect(isOdooSessionToken(session.token)).toBe(true);
    expect(session.capabilities).toEqual([]);

    const [loginUrl] = fetchMock.mock.calls[0];
    expect(loginUrl).toBe('/web/login');
    const [postUrl, postInit] = fetchMock.mock.calls[1];
    expect(postUrl).toBe('/web/login');
    const posted = new URLSearchParams(postInit.body as string);
    expect(posted.get('csrf_token')).toBe('tok-123');
    expect(posted.get('login')).toBe('ali@uzmantem.com');
    expect(posted.get('password')).toBe('gizli');
    expect(posted.get('db')).toBeNull();
    const [infoUrl] = fetchMock.mock.calls[2];
    expect(infoUrl).toBe('/web/session/get_session_info');
  });

  it('sends the rendered db field when the login form exposes one', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => loginHtml('<input name="db" value="zero_v19" readonly/>'),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => '<html>ok</html>' })
      .mockResolvedValueOnce(jsonResponse({ result: { uid: 3, db: 'zero_v19' } }));

    await sameOrigin.authenticateSameOrigin({ email: 'a@b.c', password: 'x' });

    const posted = new URLSearchParams(fetchMock.mock.calls[1][1].body as string);
    expect(posted.get('db')).toBe('zero_v19');
  });

  it('reports the Odoo login error when the cookie was not established', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => loginHtml() })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '<p class="alert alert-danger" role="alert">Yanlış giriş/şifre</p>',
      })
      .mockResolvedValueOnce(
        jsonResponse({
          jsonrpc: '2.0',
          id: null,
          error: { code: 100, message: 'Odoo Session Expired', data: { message: 'Session expired' } },
        }),
      );

    await expect(sameOrigin.authenticateSameOrigin({ email: 'a@b.c', password: 'yanlis' })).rejects.toThrow(
      'Yanlış giriş/şifre',
    );
  });

  it('fails clearly when the login page has no csrf token', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => '<html>maintenance</html>',
    });
    await expect(sameOrigin.authenticateSameOrigin({ email: 'a@b.c', password: 'x' })).rejects.toThrow(
      'Odoo giriş formu bulunamadı.',
    );
  });
});
