// ==========================================================================
// e2e.spec.js — Uji End-to-End menyeluruh (semua halaman).
// Jalankan: npx playwright test
//
// Cakupan:
//   1. Semua 6 halaman: judul benar, section utama TERLIHAT (opacity 1 —
//      menangkap regresi "black screen" seperti kasus scroll-reveal),
//      tidak ada error konsol / gambar rusak / request gagal.
//   2. Series: 98 kartu unik tanpa duplikat banner, modal video terbuka.
//   3. Index: hero + galeri 12 kartu.
//   4. Movies: 59 kartu + modal terbuka.
//   5. News: 3 item berita.
//   6. My List: konten terlihat.
//   7. Play: video siap diputar.
//   8. Musik: kontinuitas antar halaman (lagu lanjut dari posisi sama).
//   9. Navigasi navbar antar halaman.
// ==========================================================================
const { test, expect } = require('@playwright/test');
const { prepareAdminPin } = require('./helpers/admin-auth');

// URL RAHASIA panel admin (admin.html di root hanyalah decoy 404).
const ADMIN_URL = '/404.html';

// Tutup pop-up izin perangkat bila muncul (agar klik PIN tidak terhalang).
async function dismissConsent(page) {
  const modal = page.locator('#consentModal');
  if (await modal.isVisible()) {
    await page.click('#consentAllow');
    await page.waitForTimeout(300);
  }
}

const PAGES = [
  { path: '/index.html', title: 'Netflix', sectionId: null },
  { path: '/movies.html', title: 'Netflix - Movies', sectionId: 'moviesSection' },
  { path: '/series.html', title: 'Netflix - Series', sectionId: 'seriesSection' },
  { path: '/newsandpopular.html', title: 'Netflix - News & Popular', sectionId: 'newsSection' },
  { path: '/mylist.html', title: 'Netflix - My List', sectionId: 'main-content' },
  { path: '/play.html', title: 'Netflix - Play', sectionId: 'main-content' },
];

// Error yang dianggap wajar di server lokal (endpoint _vercel hanya ada di Vercel).
function isExpectedConsole(msg) {
  return /_vercel|Failed to load resource/.test(msg) || /Vercel Web Analytics|Vercel Speed Insights/.test(msg);
}

async function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !isExpectedConsole(m.text())) errors.push('console: ' + m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/_vercel/')) {
      errors.push('HTTP ' + r.status() + ': ' + r.url().replace('http://127.0.0.1:8000', ''));
    }
  });
  return errors;
}

async function scrollAll(page) {
  await page.evaluate(async () => {
    for (let y = 0; y <= document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 50));
    }
    window.scrollTo(0, 0);
  });
}

test.describe('Semua halaman: dasar', () => {
  for (const pg of PAGES) {
    test(`${pg.path}: judul, section terlihat, tanpa error/gambar rusak`, async ({ page }) => {
      const errors = await collectErrors(page);
      await page.goto(pg.path, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3000);
      await scrollAll(page);
      await page.waitForTimeout(1500);

      await expect(page).toHaveTitle(pg.title);

      if (pg.sectionId) {
        const section = page.locator('#' + pg.sectionId);
        await expect(section).toBeVisible();
        // Pemeriksaan anti-black-screen: opacity harus 1 (bukan 0).
        const opacity = await section.evaluate((el) => getComputedStyle(el).opacity);
        expect(opacity).toBe('1');
      }

      // Tidak boleh ada gambar rusak di halaman.
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('img')].filter(
          (i) => i.src && i.complete && i.naturalWidth === 0,
        ).length,
      );
      expect(broken).toBe(0);

      expect(errors).toEqual([]);
    });
  }
});

test.describe('Series', () => {
  test('98 kartu unik terlihat tanpa duplikat banner; foto DISPLAY-ONLY (tanpa modal video)', async ({ page }) => {
    await page.goto('/series.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);
    await scrollAll(page);
    await page.waitForTimeout(1500);

    const st = await page.evaluate(() => {
      const section = document.getElementById('seriesSection');
      const container = document.getElementById('seriesRatioContainer');
      // Setiap kartu punya 2 lapis crossfade; yang dihitung adalah lapis depan
      // (img.active) — 105 kartu unik, tanpa duplikat foto di lapis aktif.
      const visibleImgs = [...section.querySelectorAll('.series-item img.active')].filter(
        (i) => i.offsetParent !== null,
      );
      const seen = {};
      let dup = 0;
      visibleImgs.forEach((i) => {
        const s = i.getAttribute('src');
        seen[s] = (seen[s] || 0) + 1;
        if (seen[s] === 2) dup++;
      });
      return {
        opacity: getComputedStyle(section).opacity,
        groups: container.children.length,
        visibleCards: visibleImgs.length,
        dupVisible: dup,
        staticBannersVisible: [...section.querySelectorAll('.series-static-banner')].filter(
          (d) => d.offsetParent !== null,
        ).length,
      };
    });
    expect(st.opacity).toBe('1');
    expect(st.groups).toBeGreaterThan(0);
    // 105 kartu: 111 lama dikurangi 6 foto yang sudah dihapus dari
    // src/images/photo (placeholder3_4_7/8.png & placeholder3_4_15-18.jpg)
    // — referensi rusak tidak boleh dirender lagi.
    expect(st.visibleCards).toBe(105);
    expect(st.dupVisible).toBe(0);
    expect(st.staticBannersVisible).toBe(0);

    // FOTO DISPLAY-ONLY: klik foto TIDAK membuka modal video (fitur
    // "foto play video" dihapus — halaman series hanya menampilkan foto).
    await page.click('#seriesRatioContainer .series-item');
    await page.waitForTimeout(400);
    await expect(page.locator('#seriesModal')).toHaveCount(0);
    expect(await page.locator('#seriesVideo').count()).toBe(0);
  });
});

test.describe('Index', () => {
  test('hero + galeri 12 kartu berfungsi', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    await expect(page.locator('#heroSliderImg')).toBeVisible();
    const heroLoaded = await page.locator('#heroSliderImg').evaluate((i) => i.complete && i.naturalWidth > 0);
    expect(heroLoaded).toBe(true);

    const grid = page.locator('#imageGrid');
    await expect(grid.locator('.image-container')).toHaveCount(12);
    const loaded = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('#imageGrid .active')];
      return imgs.filter((i) => i.complete && i.naturalWidth > 0).length;
    });
    expect(loaded).toBeGreaterThanOrEqual(11);
  });

  test('hero: teks PER FOTO (slides dari SITE_TEXT) diterapkan ke semua slide', async ({ page }) => {
    // Intercept file data teks → isi SITE_TEXT.index.slides (list/grid per foto).
    // (* di akhir untuk menangkap query cache-buster ?v=N)
    await page.route('**/src/data/site-text-data.js*', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'window.SITE_TEXT={index:{slides:[{title:"Foto Satu",desc:"Deskripsi Satu"},{title:"Foto Dua",desc:"Deskripsi Dua"}]}};',
      }),
    );
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => ({
      t0: window.HERO_SLIDES[0].title,
      d0: window.HERO_SLIDES[0].desc,
      t1: window.HERO_SLIDES[1].title,
      d1: window.HERO_SLIDES[1].desc,
      count: window.HERO_SLIDES.length,
    }));
    expect(st.count).toBeGreaterThanOrEqual(2);
    expect(st.t0).toBe('Foto Satu');
    expect(st.d0).toBe('Deskripsi Satu');
    expect(st.t1).toBe('Foto Dua');
    expect(st.d1).toBe('Deskripsi Dua');
  });

  test('hero: foto gagal dimuat → foto dan judul lama tetap, slide berikutnya muncul', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });

    // Judul khusus untuk 3 slide; foto tetap memakai HERO_SLIDES dari index.html.
    await page.route('**/src/data/site-text-data.js*', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'window.SITE_TEXT={index:{slides:[{title:"Foto Satu",desc:"Deskripsi Satu"},{title:"Foto Dua",desc:"Deskripsi Dua"},{title:"Foto Tiga",desc:"Deskripsi Tiga"}]}};',
      }),
    );

    // Gagalkan foto slide kedua (placeholder16_9_1.png).
    let failedRequested = 0;
    await page.route('**/src/images/photo/placeholder16_9_1.png*', (route) => {
      failedRequested++;
      return route.abort('failed');
    });

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });

    // Slide pertama tampil dengan foto dan judulnya.
    await expect(page.locator('#heroTitle')).toHaveText('Foto Satu');
    await expect(page.locator('#heroSliderImg')).toHaveClass(/\bactive\b/);
    await expect
      .poll(() => page.locator('#heroSliderImg').evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);

    // Slide kedua gagal dimuat → lapisan kedua dibuang, foto & judul lama tetap.
    await expect.poll(() => failedRequested, { timeout: 8000 }).toBeGreaterThan(0);
    await expect.poll(() => page.locator('#heroSliderImg2').getAttribute('src')).toBeNull();
    const afterFail = await page.evaluate(() => {
      const active = document.querySelector('#heroSlides img.active');
      const first = document.getElementById('heroSliderImg');
      const second = document.getElementById('heroSliderImg2');
      return {
        title: document.getElementById('heroTitle').textContent,
        activeId: active ? active.id : null,
        activeSrc: first.classList.contains('active') ? first.getAttribute('src') : null,
        activeLoaded: first.classList.contains('active') && first.complete && first.naturalWidth > 0,
        secondHasSrc: second.hasAttribute('src'),
        secondInactive: second.classList.contains('inactive'),
      };
    });
    expect(afterFail.title).toBe('Foto Satu');
    expect(afterFail.activeId).toBe('heroSliderImg');
    expect(afterFail.activeSrc).toContain('placeholder16_9_15.png');
    expect(afterFail.activeLoaded).toBe(true);
    expect(afterFail.secondHasSrc).toBe(false);
    expect(afterFail.secondInactive).toBe(true);

    // Slide ketiga tetap muncul setelah slide kedua gagal.
    await expect(page.locator('#heroTitle')).toHaveText('Foto Tiga', { timeout: 8000 });
    await expect(page.locator('#heroSliderImg2')).toHaveClass(/\bactive\b/);
    await expect(page.locator('#heroSliderImg')).toHaveClass(/\binactive\b/);
    await expect
      .poll(() => page.locator('#heroSliderImg2').evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    expect(await page.locator('#heroSliderImg2').getAttribute('src')).toContain('placeholder16_9_7.png');
  });
});

test.describe('Movies', () => {
  test('59 kartu + modal video terbuka', async ({ page }) => {
    await page.goto('/movies.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    const cards = page.locator('#moviesSection button[aria-label^="Putar Video"]');
    await expect(cards).toHaveCount(59);

    await page.click('button[aria-label="Putar Video 1"]');
    await expect(page.locator('#video1')).toBeVisible();
    // Sumber video ada di <source> (bukan atribut src <video>).
    const src = await page.locator('#video1-player source').getAttribute('src');
    expect(src).toMatch(/\.mp4$/);
    await page.click('#video1 .close');
    await expect(page.locator('#video1')).toBeHidden();
  });

  // Verifikasi semua 59 thumbnail dimuat tanpa HTTP 404.
  test('59 thumbnail load tanpa 404', async ({ page }) => {
    const failedRequests = [];
    page.on('response', (resp) => {
      if (resp.url().includes('src/images/thumbnail/') && resp.status() >= 400) {
        failedRequests.push({ url: resp.url(), status: resp.status() });
      }
    });

    await page.goto('/movies.html', { waitUntil: 'domcontentloaded' });
    // Tunggu semua gambar thumbnail selesai dimuat.
    await page.waitForTimeout(5000);

    // Verifikasi tidak ada request thumbnail yang gagal.
    expect(failedRequests).toEqual([]);

    // Verifikasi semua 59 tombol kartu memiliki thumbnail yang render
    // (lapis depan crossfade = img.active).
    const thumbs = page.locator('#moviesSection .movie-card img.active');
    const count = await thumbs.count();
    expect(count).toBe(59);
  });
});

test.describe('News & My List', () => {
  test('news: pesan MENDATAR per tanggal + chip navigasi + tanpa Baca selengkapnya', async ({ page }) => {
    await page.goto('/newsandpopular.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);

    // Chip = 6 tanggal unik, urut MENDATAR lama → baru (dari data saat ini):
    // 20-03-2025, 31-03-2025, 02-06-2025, 04-06-2025, 07-12-2025, 05-03-2026.
    const chips = page.locator('#newsDates .news-date-chip');
    await expect(chips).toHaveCount(6);

    const labels = await chips.allTextContents();
    expect(labels[0]).toContain('Maret 2025');
    expect(labels[1]).toContain('Maret 2025');
    expect(labels[2]).toContain('Juni 2025');
    expect(labels[3]).toContain('Juni 2025');
    expect(labels[4]).toContain('Desember 2025');
    expect(labels[5]).toContain('Maret 2026');

    // Setiap tanggal = SATU slide selebar layar (pesan digeser ke samping).
    await expect(page.locator('#newsHorizontal .news-slide')).toHaveCount(6);

    // Slide pertama berisi 2 pesan (tanggal 20-03-2025); total 7 artikel.
    const articles = page.locator('#newsHorizontal article');
    await expect(articles).toHaveCount(7);
    await expect(page.locator('#newsHorizontal .news-slide[data-date="2025-03-20"] article')).toHaveCount(2);

    // Setiap artikel menampilkan tanggal format DD-MM-YYYY di atas judul.
    await expect(page.locator('#newsHorizontal .news-date-label').first()).toHaveText(/\d{2}-\d{2}-\d{4}/);

    // Scrollbar horizontal TRANSPARAN tapi masih terlihat samar (bukan
    // disembunyikan total) — user tahu daftar bisa digeser.
    const scrollbar = await page.evaluate(() => {
      const el = document.getElementById('newsHorizontal');
      const cs = getComputedStyle(el);
      return { overflowX: cs.overflowX, width: cs.scrollbarWidth };
    });
    expect(scrollbar.overflowX).toBe('auto');
    expect(scrollbar.width).not.toBe('none');

    // Tombol panah kiri/kanan navigasi antar tanggal tersedia.
    await expect(page.locator('#newsNavPrev')).toBeVisible();
    await expect(page.locator('#newsNavNext')).toBeVisible();
    // Di tanggal paling lama (slide pertama), panah kiri nonaktif.
    await expect(page.locator('#newsNavPrev')).toBeDisabled();

    // Jarak paragraf berita diambil dari SITE_SETTINGS.newsParagraphSpacing.
    const gap = await page.evaluate(() => {
      const el = document.querySelector('.news-paragraphs');
      return el ? getComputedStyle(el).gap : null;
    });
    expect(gap).toBe('16px');

    // Chip tanggal paling lama aktif secara default.
    await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');

    // Klik chip tanggal terakhir → slide tanggal itu aktif & ikut tergeser.
    await chips.nth(5).click();
    await expect(chips.nth(5)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#newsHorizontal .news-slide[data-date="2026-03-05"]')).toBeInViewport();
    const slideText = await page.locator('#newsHorizontal .news-slide[data-date="2026-03-05"]').textContent();
    expect(slideText).toContain('Kepanikan di Bulan Ramadhan');

    // Tombol panah kiri menggeser kembali ke tanggal sebelumnya (07-12-2025).
    await expect(page.locator('#newsNavPrev')).toBeEnabled();
    await page.click('#newsNavPrev');
    await expect(page.locator('#newsHorizontal .news-slide[data-date="2025-12-07"]')).toBeInViewport();

    // TIDAK ada tombol "Baca selengkapnya" — semua paragraf langsung tampil.
    expect(await page.locator('a, button', { hasText: /selengkapnya/i }).count()).toBe(0);

    // Semua paragraf pesan terlihat tanpa perlu klik (paragraf terakhir artikel pertama).
    const firstArticle = await page.locator('#newsHorizontal .news-slide[data-date="2025-03-20"] article').first().textContent();
    expect(firstArticle).toContain('Dan bagiku, itu sudah cukup.');
  });

  test('mylist: konten + hero slider terlihat', async ({ page }) => {
    await page.goto('/mylist.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    await expect(page.locator('#main-content')).toBeVisible();
    const imgs = await page.evaluate(
      () => [...document.querySelectorAll('#main-content img')].filter((i) => i.offsetParent !== null).length,
    );
    expect(imgs).toBeGreaterThan(0);
  });
});

test.describe('Play', () => {
  test('video siap diputar', async ({ page }) => {
    await page.goto('/play.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    const ready = await page.locator('#heroVideo').evaluate((v) => v.readyState >= 2);
    expect(ready).toBe(true);
  });
});

test.describe('Musik', () => {
  test('kontinuitas antar halaman: lagu lanjut dari posisi sama', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.click('#musicIslandBtn');
    await page.waitForTimeout(2000);
    const before = await page.evaluate(() => window.MusicPlayer.getState());
    expect(before.playing).toBe(true);
    const timeBefore = before.audioTime;

    // Navigasi nyata ke halaman lain (tab sama) → state harus terpulihkan.
    // Metadata lagu besar (8-11 MB) butuh beberapa detik → tunggu 6s agar
    // posisi tersimpan sempat dipulihkan sebelum dibaca.
    await page.goto('/series.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    const after = await page.evaluate(() => window.MusicPlayer.getState());
    expect(after.trackTitle).toBe(before.trackTitle);
    expect(after.audioTime).toBeGreaterThanOrEqual(timeBefore - 0.1);

    // Kalau autoplay diblokir → satu klik tombol musik melanjutkan dari posisi tersimpan.
    if (!after.playing) {
      await page.click('#musicFloatingBtn');
      await page.waitForTimeout(1500);
      const resumed = await page.evaluate(() => window.MusicPlayer.getState());
      expect(resumed.playing).toBe(true);
      expect(resumed.audioTime).toBeGreaterThan(timeBefore);
    }
  });
});

test.describe('Admin Panel', () => {
  test('PIN gatekeeper: salah → ditolak, benar → dashboard terbuka', async ({ page }) => {
    const pin = await prepareAdminPin(page);
    await page.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' });
    await dismissConsent(page);
    await expect(page.locator('#pinSection')).toBeVisible();
    await expect(page.locator('#adminSection')).toBeHidden();

    // PIN salah → dashboard tetap terkunci (tanpa teks error di bawah PIN,
    // sesuai permintaan pemilik).
    await page.fill('#pinInput', '0000');
    await page.click('#pinForm button[type="submit"]');
    await expect(page.locator('#adminSection')).toBeHidden();

    // Jeda antar percobaan (anti brute-force 700ms) sebelum PIN benar.
    await page.waitForTimeout(800);
    // PIN benar (dari env ADMIN_PIN atau PIN tes dari helper) → dashboard terbuka.
    await page.fill('#pinInput', pin);
    await page.click('#pinForm button[type="submit"]');
    await expect(page.locator('#adminSection')).toBeVisible();
    await expect(page.locator('#pinSection')).toBeHidden();

    // Tab editor & form berfungsi (tanpa data GitHub: form tambah tetap terbuka).
    await page.click('.tab-btn[data-tab="tabNews"]');
    await page.click('#tabNews button:has-text("Tambah")');
    await expect(page.locator('#newsForm')).toBeVisible();
    await expect(page.locator('#newsForm input, #newsForm textarea').first()).toBeVisible();
  });

  test('Tombol kunci mengembalikan ke layar PIN', async ({ page }) => {
    const pin = await prepareAdminPin(page);
    await page.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' });
    await dismissConsent(page);
    await page.fill('#pinInput', pin);
    await page.click('#pinForm button[type="submit"]');
    await expect(page.locator('#adminSection')).toBeVisible();
    await page.click('button:has-text("Kunci")');
    await expect(page.locator('#pinSection')).toBeVisible();
    await expect(page.locator('#adminSection')).toBeHidden();
  });
});

test.describe('Navigasi', () => {
  // 5 pemuatan halaman berat (banyak gambar/video) → perlu timeout lebih besar.
  test('menu navbar pindah ke halaman yang benar', { timeout: 150000 }, async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    const links = [
      ['Series', '/series'],
      ['Movies', '/movies'],
      ['News & Popular', '/newsandpopular'],
      ['My List', '/mylist'],
    ];
    for (const [label, path] of links) {
      await page.click(`nav a:has-text("${label}")`);
      await page.waitForURL((u) => u.pathname === path || u.pathname === path + '.html');
    }
  });
});
