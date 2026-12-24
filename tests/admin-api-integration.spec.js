// ==========================================================================
// admin-api-integration.spec.js — Integrasi 404.html dengan api/post.js asli
// --------------------------------------------------------------------------
// Browser membuka 404.html. Semua panggilan /api/post.js (verify, list,
// unban) diteruskan ke handler api/post.js yang sebenarnya. Hanya GitHub API
// eksternal yang diganti dengan penyimpanan di memori.
// ==========================================================================
const { test, expect } = require('@playwright/test');

const API_PATH = require.resolve('../api/post.js');
const ENV_KEYS = ['ADMIN_PIN', 'GITHUB_TOKEN', 'GH_OWNER', 'GH_REPO', 'GH_BRANCH'];

const originalEnv = {};
for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
const originalFetch = global.fetch;

let bannedStore = null;

function loadHandlerWithEnv(env) {
  delete require.cache[API_PATH];
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);
  return require(API_PATH);
}

function mockGitHub(initialBanData) {
  bannedStore = JSON.parse(JSON.stringify(initialBanData));
  let sha = 'mock-sha-1';
  const jsonResponse = (status, data) => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data),
  });

  global.fetch = async (url, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const target = String(url);

    if (method === 'PUT' && target.includes('/contents/') && target.includes('banned_ips.json')) {
      const body = JSON.parse(options.body || '{}');
      bannedStore = JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'));
      sha = 'mock-sha-2';
      return jsonResponse(200, { content: { sha } });
    }

    if (target.includes('/contents/') && target.includes('banned_ips.json')) {
      return jsonResponse(200, {
        sha,
        content: Buffer.from(JSON.stringify(bannedStore)).toString('base64'),
      });
    }

    return jsonResponse(200, {});
  };
}

function callRealHandler(handler, req) {
  return new Promise((resolve) => {
    let status = 200;
    let raw = '';
    const res = {
      status(code) {
        status = code;
        return this;
      },
      setHeader() {
        return this;
      },
      end(chunk) {
        raw = chunk || '';
        let body = null;
        try {
          body = raw ? JSON.parse(raw) : null;
        } catch (e) {
          body = null;
        }
        resolve({ status, body });
      },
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
  bannedStore = null;
});

test.describe('Integrasi 404.html dengan api/post.js', () => {
  test('alur verify → token → list/unban dari 404.html memakai handler asli', async ({ page }) => {
    const adminPin = '482913';
    const bannedIp = '203.0.113.50';

    mockGitHub({
      banned: [
        {
          ip: bannedIp,
          reason: '3x salah PIN (auto-ban server-side)',
          added: '2026-12-23',
          fails: 3,
        },
      ],
      attempts: {},
    });

    const handler = loadHandlerWithEnv({
      ADMIN_PIN: adminPin,
      GITHUB_TOKEN: 'test-token',
      GH_OWNER: 'test-owner',
      GH_REPO: 'test-repo',
      GH_BRANCH: 'main',
    });

    const apiCalls = [];

    // Hindari request jaringan nyata untuk deteksi IP publik oleh 404.html.
    await page.route(/api\.ipify\.org/, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ip: '203.0.113.77' }),
      }),
    );

    // Teruskan setiap panggilan /api/post.js dari 404.html ke handler asli.
    await page.route('**/api/post.js*', async (route) => {
      const request = route.request();
      const action = new URL(request.url()).searchParams.get('action') || '';
      let body = {};
      try {
        body = JSON.parse(request.postData() || '{}');
      } catch (e) {
        body = {};
      }

      const result = await callRealHandler(handler, {
        method: request.method(),
        headers: request.headers(),
        query: { action },
        body,
        socket: {},
      });

      apiCalls.push({ action: action.toLowerCase(), body, status: result.status, response: result.body });
      await route.fulfill({
        status: result.status,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(result.body),
      });
    });

    await page.goto('/404.html', { waitUntil: 'domcontentloaded' });

    const consent = page.locator('#consentModal');
    if (await consent.isVisible()) {
      await page.click('#consentAllow');
      await expect(consent).toBeHidden();
    }

    // verify: PIN dikirim ke handler asli, handler membuat token sesi.
    await page.fill('#pinInput', adminPin);
    await page.click('#pinForm button[type="submit"]');
    await expect(page.locator('#adminSection')).toBeVisible();
    await expect(page.locator('#pinSection')).toBeHidden();

    const token = await page.evaluate(() => sessionStorage.getItem('mqAdminToken'));
    expect(token).toMatch(/^\d{10,16}\.[a-f0-9]{64}$/);

    const verifyCall = apiCalls.find((call) => call.action === 'verify');
    expect(verifyCall).toBeTruthy();
    expect(verifyCall.body.pin).toBe(adminPin);
    expect(verifyCall.status).toBe(200);
    expect(verifyCall.response).toMatchObject({ ok: true, verified: true, token });

    // list: token dari verify dipakai 404.html untuk memuat daftar IP terblokir.
    await page.click('.tab-btn[data-tab="tabBlock"]');
    await page.click('#tabBlock button:has-text("Muat dari API")');
    await expect(page.locator('#serverBanList .block-value')).toHaveText(bannedIp);
    await expect(page.locator('#serverBanList')).toContainText('3x salah PIN (auto-ban server-side)');

    const listCalls = apiCalls.filter((call) => call.action === 'list');
    expect(listCalls.length).toBeGreaterThan(0);
    for (const call of listCalls) {
      expect(call.status).toBe(200);
      expect(call.body.token).toBe(token);
      expect(call.response.ok).toBe(true);
    }

    // unban: token yang sama dipakai untuk menghapus IP lewat handler asli.
    page.once('dialog', (dialog) => dialog.accept());
    await page.click('#serverBanList button[title="Unban"]');
    await expect(page.locator('#serverBanList')).toContainText('Belum ada IP yang diblokir di server.', {
      timeout: 10_000,
    });
    await expect(page.locator('#serverBanList')).not.toContainText(bannedIp);

    const unbanCall = apiCalls.find((call) => call.action === 'unban');
    expect(unbanCall).toBeTruthy();
    expect(unbanCall.status).toBe(200);
    expect(unbanCall.body.token).toBe(token);
    expect(unbanCall.body.ip).toBe(bannedIp);
    expect(unbanCall.response).toMatchObject({ ok: true, ip: bannedIp });

    // Daftar dimuat ulang setelah unban dan data di penyimpanan sudah kosong.
    expect(apiCalls.filter((call) => call.action === 'list').length).toBeGreaterThan(listCalls.length);
    expect(bannedStore.banned).toEqual([]);
  });
});
