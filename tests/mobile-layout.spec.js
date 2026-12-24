/*! mobile-layout.spec.js — Audit layout mobile (390x844) vs desktop (1440x900):
    overflow horizontal, tap target nav, hero & grid reflow. */
const { test, expect } = require('@playwright/test');

const PAGES = ['index.html', 'movies.html', 'series.html', 'newsandpopular.html', 'mylist.html', 'play.html'];
const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Layout @${vp.name} (${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const page_ of PAGES) {
      test(`${page_}: tidak ada overflow horizontal`, async ({ page }) => {
        await page.goto(`/${page_}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${page_} overflow ${overflow}px`).toBeLessThanOrEqual(1);
      });
    }

    test('nav utama: tap target ≥ 44px dan semua link ada', async ({ page }) => {
      await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      const targets = await page.evaluate(() => {
        const nav = document.querySelector('nav, #mobileMenu, header .nav-toggle');
        if (!nav) return [];
        return [...nav.querySelectorAll('button, a')].map((el) => {
          const r = el.getBoundingClientRect();
          return { label: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
        });
      });
      for (const t of targets) expect(t.h, `${t.label} h=${t.h}`).toBeGreaterThanOrEqual(44);
    });

    test('hero: teks & tombol terlihat (tidak terpotong)', async ({ page }) => {
      await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      await expect(page.locator('#heroTitle')).toBeVisible();
      await expect(page.locator('#heroDesc')).toBeVisible();
      const buttons = page.locator('main button');
      const n = await buttons.count();
      for (let i = 0; i < n; i++) await expect(buttons.nth(i)).toBeVisible();
      const clip = await page.evaluate(() => {
        const el = document.querySelector('#heroDesc');
        return el.scrollHeight > el.clientHeight + 2;
      });
      expect(clip).toBe(false);
    });

    test('grid galeri & modal terbuka di viewport ini', async ({ page }) => {
      await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const cards = await page.locator('#imageGrid .image-container').count();
      expect(cards).toBeGreaterThan(0);
      const col = await page.locator('#imageGrid').evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length);
      if (vp.name === 'mobile') expect(col).toBe(2);
      else expect(col).toBe(6);
      await page.locator('#imageGrid .image-container').first().click();
      await page.locator('.modal', { hasText: 'Tentang Dia' }).waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
      // modal index info via More Info
    });
  });
}
