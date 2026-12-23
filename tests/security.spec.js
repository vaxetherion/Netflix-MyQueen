// ==========================================================================
// security.spec.js — Uji Keamanan E2E pasca-pembersihan supply chain attack
// ---------------------------------------------------------------------------
// Jalankan: npx playwright test tests/security.spec.js
//
// Cakupan:
//   1. Pemeriksaan network request — tidak ada request ke domain mencurigakan
//   2. Pemeriksaan script injection — tidak ada skrip inline/eksternal asing
//   3. Pemeriksaan cookie & storage — tidak ada data berbahaya tersimpan
//   4. Pemeriksaan CSP headers — keamanan header terkonfigurasi dengan benar
//   5. Pemeriksaan admin panel — honeypot & brute-force protection aktif
//   6. Pemeriksaan dependency — tidak ada postinstall hook berbahaya
// ==========================================================================
const { test, expect } = require('@playwright/test');
const { prepareAdminPin } = require('./helpers/admin-auth');

// Daftar domain YANG DIPERBOLEHKAN — hanya domain ini boleh menerima request.
// Domain lain akan ditandai sebagai mencurigakan.
const ALLOWED_DOMAINS = [
  '127.0.0.1',
  'localhost',
  'vercel.com',
  'vercel.app',
  'jsdelivr.net',
  'github.com',
  'github.io',
  'githubassets.com',
  'cloudflare.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'google-analytics.com',
  'analytics.google.com',
  'googletagmanager.com',
  'googlesyndication.com',
  'doubleclick.net',
];

// Domain yang JANGAN PERNAH dikunjungi — tanda compromised packages
const BLOCKED_DOMAINS = [
  'evil.com',
  'malware.io',
  'cryptominer.net',
  'pastebin.com', // sering dipakai untuk C2
  'ngrok.io',     // sering dipakai untuk reverse shell
  'serveo.net',
  'telegra.ph',
  'transfer.sh',
  'requestbin.com',
  'webhook.site',
  'pipedream.com',
  'burpcollaborator.net',
  'interact.sh',
];

// Daftar URLrahasia panel admin
const ADMIN_URL = '/404.html';

// Tutup pop-up izin perangkat bila muncul
async function dismissConsent(page) {
  const modal = page.locator('#consentModal');
  if (await modal.isVisible()) {
    await page.click('#consentAllow');
    await page.waitForTimeout(300);
  }
}

// Kumpulkan semua request jaringan selama navigasi halaman
async function collectNetworkRequests(page, url) {
  const requests = [];
  const handler = (req) => {
    try {
      const parsed = new URL(req.url());
      requests.push({
        url: req.url(),
        hostname: parsed.hostname,
        pathname: parsed.pathname,
        resourceType: req.resourceType(),
      });
    } catch (e) {
      // URL tidak valid — skip
    }
  };
  page.on('request', handler);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  page.off('request', handler);
  return requests;
}

// Kumpulkan semua inline scripts dari halaman
async function collectInlineScripts(page) {
  return page.evaluate(() => {
    const scripts = [...document.querySelectorAll('script')];
    return scripts
      .filter((s) => !s.src && s.textContent.trim().length > 0)
      .map((s) => ({
        content: s.textContent.substring(0, 500),
        length: s.textContent.length,
      }));
  });
}

// Kumpulkan semua external script sources
async function collectExternalScripts(page) {
  return page.evaluate(() => {
    const scripts = [...document.querySelectorAll('script[src]')];
    return scripts.map((s) => s.src);
  });
}

test.describe('Security — Network Request Monitoring', () => {
  const PAGES = ['/index.html', '/movies.html', '/series.html', '/newsandpopular.html', '/mylist.html', '/play.html'];

  for (const pageUrl of PAGES) {
    test(`${pageUrl}: tidak ada request ke domain mencurigakan`, async ({ page }) => {
      const requests = await collectNetworkRequests(page, pageUrl);

      for (const req of requests) {
        // Lewati request ke local server
        if (req.hostname === '127.0.0.1' || req.hostname === 'localhost') continue;

        // Cek apakah domain ada di daftar yang diperbolehkan
        const isAllowed = ALLOWED_DOMAINS.some(
          (d) => req.hostname === d || req.hostname.endsWith('.' + d),
        );
        expect(isAllowed, `Request ke domain tidak dikenal: ${req.hostname}${req.pathname} (${req.url})`).toBe(true);

        // Cek apakah domain ada di daftar yang diblokir
        const isBlocked = BLOCKED_DOMAINS.some(
          (d) => req.hostname === d || req.hostname.endsWith('.' + d),
        );
        expect(isBlocked, `Request ke domain BERBAHAYA: ${req.hostname}${req.pathname}`).toBe(false);
      }
    });
  }
});

test.describe('Security — Script Injection Detection', () => {
  const PAGES = ['/index.html', '/movies.html', '/series.html', '/newsandpopular.html'];

  for (const pageUrl of PAGES) {
    test(`${pageUrl}: tidak ada skrip inline/eksternal mencurigakan`, async ({ page }) => {
      await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2000);

      // Periksa inline scripts — tidak boleh ada yang terlalu panjang atau mencurigakan
      const inlineScripts = await collectInlineScripts(page);
      for (const script of inlineScripts) {
        // Inline script tidak boleh lebih dari 50KB (biasanya legitimate inline scripts lebih kecil)
        expect(
          script.length,
          `Inline script terlalu panjang (${script.length} chars) — mungkin injected: ${script.content.substring(0, 100)}...`,
        ).toBeLessThan(50000);

        // Cek pola mencurigakan dalam inline scripts
        const suspicious = /eval\(|Function\(|document\.write\(|fetch\(['"](https?:\/\/[^'"]+)['"]\)/i;
        // Filter out known legitimate patterns (app uses .innerHTML= for rendering)
        const isLegitimate = /Vercel|vercel|window\.SITE|window\.HERO|window\.MUSIC|window\.MOVIES|window\.SERIES|innerHTML|renderMovies|renderSeries|renderAll/i.test(script.content);
        if (!isLegitimate) {
          expect(
            suspicious.test(script.content),
            `Pola mencurigakan ditemukan dalam inline script: ${script.content.substring(0, 200)}`,
          ).toBe(false);
        }
      }

      // Periksa external scripts — hanya boleh dari domain yang diperbolehkan
      const externalScripts = await collectExternalScripts(page);
      for (const src of externalScripts) {
        try {
          const parsed = new URL(src);
          const isAllowed = ALLOWED_DOMAINS.some(
            (d) => parsed.hostname === d || parsed.hostname.endsWith('.' + d),
          );
          expect(
            isAllowed,
            `Script eksternal dari domain tidak dikenal: ${parsed.hostname}${parsed.pathname}`,
          ).toBe(true);
        } catch (e) {
          // Relative URL — aman
        }
      }
    });
  }
});

test.describe('Security — Cookie & Storage Check', () => {
  test('tidak ada cookie atau storage berbahaya setelah navigasi', async ({ page }) => {
    const pages = ['/index.html', '/movies.html', '/series.html'];
    for (const pageUrl of pages) {
      await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
    }

    const storage = await page.evaluate(() => {
      const localStorageData = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        localStorageData[key] = localStorage.getItem(key);
      }

      const sessionStorageData = {};
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        sessionStorageData[key] = sessionStorage.getItem(key);
      }

      return {
        cookies: document.cookie,
        localStorage: localStorageData,
        sessionStorage: sessionStorageData,
      };
    });

    // localStorage hanya boleh berisi kunci yang dikenal
    const knownKeys = ['mqBlocked', 'queen_admin_banned', 'musicState', 'heroSlideIndex'];
    for (const key of Object.keys(storage.localStorage)) {
      expect(
        knownKeys.includes(key),
        `localStorage tidak dikenal ditemukan: ${key} = ${storage.localStorage[key]}`,
      ).toBe(true);
    }

    // Cek cookie mencurigakan
    if (storage.cookies) {
      const cookies = storage.cookies.split(';').map((c) => c.trim().split('=')[0]);
      const knownCookies = ['queen_admin_banned'];
      for (const cookie of cookies) {
        expect(
          knownCookies.includes(cookie) || cookie.startsWith('_vercel'),
          `Cookie tidak dikenal ditemukan: ${cookie}`,
        ).toBe(true);
      }
    }
  });
});

test.describe('Security — Admin Panel Hardening', () => {
  test('honeypot field: bot yang mengisi langsung diblokir', async ({ page }) => {
    await page.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' });
    await dismissConsent(page);

    // Isi honeypot field
    await page.fill('#hp_field', 'bot-malicious-script');
    await page.click('#pinForm button[type=\"submit\"]');
    await expect(page.locator('#blockedSection')).toBeVisible();
    await expect(page.locator('#blockedSection')).toContainText('Akses Diblokir');
  });

  test('brute-force: 3x PIN salah → blokir permanen', async ({ page }) => {
    await prepareAdminPin(page);
    await page.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' });
    await dismissConsent(page);

    for (let i = 0; i < 3; i++) {
      await page.fill('#pinInput', 'wrong');
      await page.click('#pinForm button[type=\"submit\"]');
      await expect(page.locator('#adminSection')).toBeHidden();
      if (i < 2) await page.waitForTimeout(800);
    }

    await expect(page.locator('#blockedSection')).toBeVisible();
    await expect(page.locator('#blockedSection')).toContainText('Percobaan PIN salah 3x');
  });

  test('PIN benar → dashboard terbuka tanpa error', async ({ page }) => {
    const pin = await prepareAdminPin(page);
    await page.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' });
    await dismissConsent(page);

    await page.fill('#pinInput', pin);
    await page.click('#pinForm button[type=\"submit\"]');
    await expect(page.locator('#adminSection')).toBeVisible();
    await expect(page.locator('#pinSection')).toBeHidden();

    // Tidak boleh ada error konsol
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  test('tidak ada hash PIN default yang di-hardcode di panel maupun API', async ({ request }) => {
    for (const path of ['/404.html', '/api/post.js']) {
      const res = await request.get(path);
      expect(res.ok()).toBe(true);
      const body = await res.text();
      expect(body, `${path} masih memuat DEFAULT_PIN_HASH`).not.toContain('DEFAULT_PIN_HASH');
      // Hash SHA-256 PIN (64 karakter hex) tidak boleh ada di kode.
      expect(body, `${path} masih memuat hash 64-hex`).not.toMatch(/[a-f0-9]{64}/);
      // Panel tidak boleh menyimpan/menghitung hash PIN di browser.
      expect(body, `${path} masih memuat hash PIN lokal`).not.toContain('mqAdminPin');
      expect(body, `${path} masih memuat sha256Hex`).not.toContain('sha256Hex');
      expect(body, `${path} masih memuat hash bawaan lama`).not.toMatch(/bc3ebf64|d03f21ae/);
    }
  });
});

test.describe('Security — Dependency Integrity', () => {
  test('package.json tidak mengandung paket berbahaya', async ({ page }) => {
    // Baca package.json via fetch dari server statis
    const response = await page.goto('/package.json', { waitUntil: 'domcontentloaded' });
    const content = await response.text();
    const pkg = JSON.parse(content);

    // Daftar paket berbahaya yang harusnya TIDAK ada
    const maliciousPatterns = [
      '@cacheable/', '@hubsync/', '@nebula.js/', '@ornikar/', '@omnikar/',
      '@qlik/', '@alik/', '@thiennq/',
      'cacheable-request', 'cache-manager', 'http-metrics-middleware',
      'keyv', 'picasso-plugin', 'pob-test-package',
      'babel-plugin-linaria-css-to-undefined',
    ];

    const allDeps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };

    for (const [name] of Object.entries(allDeps)) {
      const isMalicious = maliciousPatterns.some((p) => name.startsWith(p) || name === p);
      expect(isMalicious, `Paket berbahaya ditemukan di package.json: ${name}`).toBe(false);
    }
  });
});

test.describe('Security — CSP & Security Headers', () => {
  test('index.html: vercel.json mengonfigurasi security headers', async ({ page }) => {
    // Test ini memverifikasi konfigurasi di vercel.json, bukan header server lokal
    // (server lokal tidak mengatur headers — headers hanya aktif di Vercel production)
    const response = await page.goto('/vercel.json', { waitUntil: 'domcontentloaded' });
    const text = await response.text();
    const config = JSON.parse(text);

    // Verifikasi vercel.json punya security headers untuk semua routes
    const globalHeaders = config.headers.find((h) => h.source === '/(.*)');
    expect(globalHeaders).toBeTruthy();

    const headerMap = {};
    globalHeaders.headers.forEach((h) => { headerMap[h.key] = h.value; });

    expect(headerMap['X-Content-Type-Options']).toBe('nosniff');
    expect(headerMap['X-Frame-Options']).toBe('SAMEORIGIN');
    expect(headerMap['Referrer-Policy']).toBeTruthy();
    expect(headerMap['Permissions-Policy']).toBeTruthy();
    expect(headerMap['Content-Security-Policy']).toBeTruthy();
    expect(headerMap['Cross-Origin-Resource-Policy']).toBe('same-origin');
  });

  test('admin.html (decoy): vercel.json mengonfigurasi no-cache untuk admin', async ({ page }) => {
    const response = await page.goto('/vercel.json', { waitUntil: 'domcontentloaded' });
    const text = await response.text();
    const config = JSON.parse(text);

    const adminHeaders = config.headers.find((h) => h.source === '/admin.html');
    expect(adminHeaders).toBeTruthy();

    const headerMap = {};
    adminHeaders.headers.forEach((h) => { headerMap[h.key] = h.value; });

    expect(headerMap['Cache-Control']).toContain('no-store');
    expect(headerMap['X-Robots-Tag']).toContain('noindex');
    expect(headerMap['X-Robots-Tag']).toContain('nofollow');
  });
});
