/**
 * MG POS — Central License Worker
 * Deploy once to Cloudflare Workers; serves all your clients.
 *
 * HOW TO ADD / EDIT A CLIENT
 * ──────────────────────────
 * 1. Add an entry to LICENSES below.
 * 2. Run:  npx wrangler deploy
 * 3. Send the client their unique CLIENT_ID to paste into storage.js.
 *
 * LICENSE FIELDS
 * ──────────────
 *   valid   — true = active, false = suspended immediately
 *   expiry  — "YYYY-MM-DD"; app locks at end of that day
 *   message — optional text shown on the lock screen
 */

const LICENSES = {

  // ── Template — copy this block for each new client ──────────────────
  // CLIENT_001: {
  //   name:    'Shop Name (for your reference only)',
  //   valid:   true,
  //   expiry:  '2026-12-31',
  //   message: '',
  // },
  // ────────────────────────────────────────────────────────────────────

  demo: {
    name:    'Demo / test client',
    valid:   true,
    expiry:  '2099-12-31',
    message: '',
  },

  shop_ali: {
    name: "Ali's Market",
    valid: true,
    expiry: '2027-01-01',
    message: '' },
};

/* ── CORS headers — allow any origin (POS runs as a local file) ── */
const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

export default {
  async fetch(request) {
    /* Preflight */
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    const url      = new URL(request.url);
    const clientId = (url.searchParams.get('clientId') || '').trim().toLowerCase();

    /* Unknown route */
    if (url.pathname !== '/check') {
      return json({ error: 'Not found' }, 404);
    }

    /* Missing clientId */
    if (!clientId) {
      return json({ valid: false, reason: 'missing_client_id' }, 400);
    }

    const license = LICENSES[clientId];

    /* Unknown clientId — treat as revoked, not a crash */
    if (!license) {
      return json({
        valid:   false,
        reason:  'unknown_client',
        message: 'This installation is not registered. Contact MG-Mobiles.',
      });
    }

    /* Explicitly suspended */
    if (!license.valid) {
      return json({
        valid:   false,
        reason:  'revoked',
        message: license.message || '',
      });
    }

    /* Check expiry */
    if (license.expiry) {
      const expDate = new Date(license.expiry);
      expDate.setHours(23, 59, 59, 999);

      if (Date.now() > expDate.getTime()) {
        return json({
          valid:   false,
          reason:  'expired',
          expiry:  license.expiry,
          message: license.message || '',
        });
      }

      const daysLeft = Math.ceil((expDate.getTime() - Date.now()) / 86400000);
      return json({
        valid:    true,
        reason:   'valid',
        expiry:   license.expiry,
        daysLeft,
        message:  license.message || '',
      });
    }

    return json({ valid: true, reason: 'valid', message: license.message || '' });
  },
};
