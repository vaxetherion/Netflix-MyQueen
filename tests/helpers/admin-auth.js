// ==========================================================================
// tests/helpers/admin-auth.js — PIN admin untuk tes (TANPA menyimpan PIN asli)
// --------------------------------------------------------------------------
// PIN asli TIDAK boleh ada di repo. Panel admin memverifikasi PIN lewat
// `/api/post.js?action=verify`. Untuk tes, helper ini memalsukan endpoint
// tersebut: PIN tes (dari env ADMIN_PIN mentah atau acak) diterima server
// tiruan, PIN lain ditolak. Tidak ada hash PIN yang ditulis ke browser.
// ==========================================================================
'use strict';

const crypto = require('crypto');

function resolvePin() {
  const envPin = String(process.env.ADMIN_PIN || '').trim();
  // ADMIN_PIN berisi PIN mentah → pakai itu. Bila kosong/berupa hash SHA-256
  // (PIN aslinya tidak diketahui), buat PIN sintetis khusus tes.
  if (envPin && !/^[a-f0-9]{64}$/i.test(envPin)) return envPin;
  return 'test-' + crypto.randomBytes(12).toString('hex');
}

const TEST_PIN = resolvePin();

/**
 * Pasang tiruan /api/post.js yang menerima PIN tes. Panggil SEBELUM
 * page.goto(ADMIN_URL). Mengembalikan PIN yang harus diketik ke #pinInput.
 */
async function prepareAdminPin(page) {
  await page.route('**/api/post.js*', async (route) => {
    const req = route.request();
    const action = new URL(req.url()).searchParams.get('action') || '';
    const json = (payload) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });

    if (action === 'verify') {
      let body = {};
      try { body = JSON.parse(req.postData() || '{}'); } catch (e) { body = {}; }
      if (body.pin === TEST_PIN) {
        return json({ ok: true, verified: true, token: 'test-session-token' });
      }
      return json({ ok: false, banned: false, attemptsLeft: 2 });
    }
    if (action === 'status') return json({ ok: true, banned: false });
    if (action === 'list') return json({ ok: true, banned: [], attempts: {} });
    return json({ ok: true });
  });
  return TEST_PIN;
}

module.exports = { prepareAdminPin };
