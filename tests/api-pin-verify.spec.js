// ==========================================================================
// api-pin-verify.spec.js — Uji logika verifikasi PIN di api/post.js
// --------------------------------------------------------------------------
// Menjalankan handler asli dengan environment tiruan dan mock GitHub API:
//   1. ADMIN_PIN berisi PIN mentah → PIN tersebut diterima.
//   2. ADMIN_PIN berisi hash SHA-256 → PIN aslinya diterima.
//   3. ADMIN_PIN kosong → semua PIN ditolak.
// ==========================================================================
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');

const API_PATH = require.resolve('../api/post.js');
const ENV_KEYS = ['ADMIN_PIN', 'GITHUB_TOKEN', 'GH_OWNER', 'GH_REPO', 'GH_BRANCH'];

const originalEnv = {};
for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
const originalFetch = global.fetch;

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

function loadHandlerWithEnv(env) {
  delete require.cache[API_PATH];
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);
  return require(API_PATH);
}

function mockGitHub() {
  const calls = [];
  const jsonResponse = (status, data) => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data),
  });

  global.fetch = async (url, options = {}) => {
    const method = options.method || 'GET';
    calls.push({ url: String(url), method });

    if (method === 'PUT' || method === 'DELETE') {
      return jsonResponse(200, { content: { sha: 'mock-new-sha' } });
    }

    if (String(url).includes('/contents/')) {
      const content = Buffer.from(JSON.stringify({ banned: [], attempts: {} })).toString('base64');
      return jsonResponse(200, { content, sha: 'mock-sha' });
    }

    return jsonResponse(200, {});
  };

  return calls;
}

function invokeVerify(handler, pin, ip) {
  return new Promise((resolve) => {
    let status = 200;
    let payload = '';
    const res = {
      status(code) {
        status = code;
        return this;
      },
      setHeader() {
        return this;
      },
      end(chunk) {
        payload = chunk || '';
        resolve({ status, body: payload ? JSON.parse(payload) : null });
      },
    };
    const req = {
      method: 'POST',
      headers: ip ? { 'x-forwarded-for': ip } : {},
      query: { action: 'verify' },
      body: { pin, owner: 'test-owner', repo: 'test-repo', ip },
      socket: {},
    };

    Promise.resolve(handler(req, res)).catch((e) => {
      resolve({ status: 500, body: { ok: false, error: String(e) } });
    });
  });
}

test.afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
  global.fetch = originalFetch;
  delete require.cache[API_PATH];
});

test.describe('API PIN verification (api/post.js)', () => {
  test('PIN dari ADMIN_PIN mentah diterima', async () => {
    mockGitHub();
    const handler = loadHandlerWithEnv({
      ADMIN_PIN: '482913',
      GITHUB_TOKEN: 'test-token',
      GH_OWNER: 'test-owner',
      GH_REPO: 'test-repo',
      GH_BRANCH: 'main',
    });

    const res = await invokeVerify(handler, '482913', '203.0.113.10');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, verified: true });
    expect(typeof res.body.token).toBe('string');
  });

  test('PIN diterima saat ADMIN_PIN berupa hash SHA-256', async () => {
    mockGitHub();
    const pin = '739105';
    const handler = loadHandlerWithEnv({
      ADMIN_PIN: sha256(pin),
      GITHUB_TOKEN: 'test-token',
      GH_OWNER: 'test-owner',
      GH_REPO: 'test-repo',
      GH_BRANCH: 'main',
    });

    const res = await invokeVerify(handler, pin, '203.0.113.11');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, verified: true });
    expect(typeof res.body.token).toBe('string');
  });

  test('ADMIN_PIN kosong menolak semua PIN', async () => {
    mockGitHub();
    const handler = loadHandlerWithEnv({
      ADMIN_PIN: '',
      GITHUB_TOKEN: 'test-token',
      GH_OWNER: 'test-owner',
      GH_REPO: 'test-repo',
      GH_BRANCH: 'main',
    });

    const candidates = ['', '482913', sha256('482913'), '000000'];
    for (let i = 0; i < candidates.length; i++) {
      const res = await invokeVerify(handler, candidates[i], `203.0.113.${20 + i}`);
      expect(res.body.ok, `PIN ${JSON.stringify(candidates[i])}`).toBe(false);
      expect(res.body.verified, `PIN ${JSON.stringify(candidates[i])}`).not.toBe(true);
    }
  });
});
