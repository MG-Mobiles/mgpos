/**
 * storage.js — Persistence layer (localStorage)
 *
 * NEW additions vs previous version:
 *  • DEBTOR_TX_LOG  — per-customer full payment history
 *  • License / validation system (remote JSON check)
 */

const KEYS = {
  PRODUCTS:       'superpos_products',
  TRANSACTIONS:   'superpos_transactions',
  NEXT_ID:        'superpos_next_id',
  DEBTORS:        'superpos_debtors',
  ADMIN_HASH:     'superpos_admin_hash',
  STOCK_LOG:      'superpos_stock_log',
  STOCK_REASONS:  'superpos_stock_reasons',
  DEBTOR_TX_LOG:  'superpos_debtor_tx_log',   // ← NEW
  LICENSE_CACHE:  'superpos_license_cache',   // ← NEW
};

/* ── In-memory state ── */
let products     = [];
let transactions = [];
let nextId       = DEFAULT_NEXT_ID;
let debtors      = [];
let adminHash    = null;
let stockLog     = [];
let stockReasons = [];
let debtorTxLog  = [];   // [{ id, date, customerName, type, saleTotal?, amountPaid, debtDelta, remaining, txRef, note }]

/* ── Getters ── */
function getProducts()     { return products; }
function getTransactions() { return transactions; }
function getNextId()       { return nextId; }
function bumpNextId()      { nextId++; persistNextId(); }
function getDebtors()      { return debtors; }
function getAdminHash()    { return adminHash; }
function getStockLog()     { return stockLog; }
function getStockReasons() { return stockReasons; }
function getDebtorTxLog()  { return debtorTxLog; }

/* ── Persisters ── */
function persistProducts()    { try { localStorage.setItem(KEYS.PRODUCTS,      JSON.stringify(products));     } catch(e){} }
function persistTransactions(){ try { localStorage.setItem(KEYS.TRANSACTIONS,  JSON.stringify(transactions)); } catch(e){} }
function persistNextId()      { try { localStorage.setItem(KEYS.NEXT_ID,       String(nextId));               } catch(e){} }
function persistDebtors()     { try { localStorage.setItem(KEYS.DEBTORS,       JSON.stringify(debtors));      } catch(e){} }
function persistAdminHash()   { try { localStorage.setItem(KEYS.ADMIN_HASH,    adminHash || '');              } catch(e){} }
function persistStockLog()    { try { localStorage.setItem(KEYS.STOCK_LOG,     JSON.stringify(stockLog));     } catch(e){} }
function persistStockReasons(){ try { localStorage.setItem(KEYS.STOCK_REASONS, JSON.stringify(stockReasons));} catch(e){} }
function persistDebtorTxLog() { try { localStorage.setItem(KEYS.DEBTOR_TX_LOG, JSON.stringify(debtorTxLog)); } catch(e){} }

/* ── SHA-256 ── */
async function sha256(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function checkPassword(input) {
  if (!adminHash) return true;
  return (await sha256(input)) === adminHash;
}
async function setPassword(newPass) {
  adminHash = await sha256(newPass);
  persistAdminHash();
}

/* ── Products API ── */
function setProducts(list)  { products = list; persistProducts(); }
function addProduct(p)      { products.push(p); persistProducts(); }
function updateProduct(u)   { const i=products.findIndex(p=>p.id===u.id); if(i!==-1){products[i]=u; persistProducts();} }
function removeProduct(id)  { products=products.filter(p=>p.id!==id); persistProducts(); }

/* ── Transactions API ── */
function addTransaction(tx) { transactions.unshift(tx); persistTransactions(); }
function deleteTransaction(txId) {
  transactions = transactions.filter(t=>t.id!==txId);
  persistTransactions();
}

/* ── Debtors API ── */
function addDebtor(d) { debtors.push(d); persistDebtors(); }

function updateDebtorByName(name, deltaOwed) {
  const existing = debtors.find(d=>d.name.toLowerCase()===name.toLowerCase());
  if (existing) {
    existing.amount += deltaOwed;
    if (existing.amount <= 0) debtors = debtors.filter(d=>d.name.toLowerCase()!==name.toLowerCase());
    persistDebtors();
  } else if (deltaOwed > 0) {
    debtors.push({ name, amount: deltaOwed, txId:'', date: new Date().toISOString() });
    persistDebtors();
  }
}

/* ── Debtor transaction log API (NEW) ── */
/**
 * Add a debtor ledger entry.
 * type values: 'purchase' | 'manual_payment' | 'settled' | 'overpayment'
 */
function addDebtorTxEntry(entry) {
  entry.id = 'DT' + Date.now() + Math.floor(Math.random()*9999);
  debtorTxLog.unshift(entry);
  persistDebtorTxLog();
  return entry;
}

/** Return all ledger entries for a specific customer name (case-insensitive) */
function getDebtorTxLogForCustomer(name) {
  return debtorTxLog.filter(e=>e.customerName.toLowerCase()===name.toLowerCase());
}

/* ── Stock log API ── */
function addStockLog(entry) {
  entry.id = 'SL' + Date.now() + Math.floor(Math.random()*1000);
  stockLog.unshift(entry);
  persistStockLog();
}
function deleteStockLogEntry(id) {
  stockLog = stockLog.filter(e=>e.id!==id);
  persistStockLog();
}

/* ── Stock reasons API ── */
function addStockReason(reason) {
  if (!stockReasons.includes(reason)) { stockReasons.push(reason); persistStockReasons(); }
}
function removeStockReason(reason) {
  stockReasons = stockReasons.filter(r=>r!==reason);
  persistStockReasons();
}

/* ── Market name ── */
const MARKET_NAME_KEY = 'superpos_market_name';
function getMarketName() { return localStorage.getItem(MARKET_NAME_KEY) || 'MG POS'; }
function setMarketName(name) { localStorage.setItem(MARKET_NAME_KEY, name||'MG POS'); }

/* ── Bootstrap ── */
function loadData() {
  const rawP = localStorage.getItem(KEYS.PRODUCTS);
  if (rawP) { try { products=JSON.parse(rawP); } catch { products=structuredClone(DEFAULT_PRODUCTS); persistProducts(); } }
  else        { products=structuredClone(DEFAULT_PRODUCTS); persistProducts(); }

  const rawT = localStorage.getItem(KEYS.TRANSACTIONS);
  if (rawT) { try { transactions=JSON.parse(rawT); } catch { transactions=[]; } }

  const rawId = localStorage.getItem(KEYS.NEXT_ID);
  if (rawId) { nextId=parseInt(rawId,10)||DEFAULT_NEXT_ID; }
  else        { nextId=products.length?Math.max(...products.map(p=>p.id))+1:DEFAULT_NEXT_ID; persistNextId(); }

  const rawD = localStorage.getItem(KEYS.DEBTORS);
  if (rawD) { try { debtors=JSON.parse(rawD); } catch { debtors=[]; } }

  adminHash = localStorage.getItem(KEYS.ADMIN_HASH)||null;
  if (adminHash==='') adminHash=null;

  const rawSL = localStorage.getItem(KEYS.STOCK_LOG);
  if (rawSL) { try { stockLog=JSON.parse(rawSL); } catch { stockLog=[]; } }

  const rawSR = localStorage.getItem(KEYS.STOCK_REASONS);
  if (rawSR) { try { stockReasons=JSON.parse(rawSR); } catch { stockReasons=[]; } }

  const rawDTL = localStorage.getItem(KEYS.DEBTOR_TX_LOG);
  if (rawDTL) { try { debtorTxLog=JSON.parse(rawDTL); } catch { debtorTxLog=[]; } }
}

function resetData() {
  Object.values(KEYS).forEach(k=>localStorage.removeItem(k));
  loadData();
}

/* ══════════════════════════════════════════════════════════════
   LICENSE / CENTRAL SERVER SYSTEM
   ──────────────────────────────────────────────────────────────
   One Cloudflare Worker serves all your clients.
   Each customer build has a unique CLIENT_ID below.

   SETUP (one time)
   ─────────────────
   1. Deploy the worker:
        cd worker
        npx wrangler deploy
   2. Copy the worker URL shown after deploy (e.g. https://mgpos-license.YOUR.workers.dev)
      and paste it into LICENSE_SERVER below.
   3. For each new customer:
        a. Add their entry to LICENSES in worker/index.js
        b. Run:  npx wrangler deploy
        c. Set CLIENT_ID below to their key and deliver the build

   CONTROLLING A CLIENT
   ─────────────────────
   Edit worker/index.js → change valid/expiry/message → npx wrangler deploy
   Takes effect on the client's next check (≤ 30 min).

   HOW CHECKS WORK
   ────────────────
   • Every page load  → hits the worker
   • Every 30 minutes → re-checks in the background
   • If offline       → uses last cached result for up to 24 h,
                        then locks until internet returns
   • 7 days before expiry → shows a toast warning to the user
══════════════════════════════════════════════════════════════ */

// ▼▼▼  Set once when you deploy the worker  ▼▼▼
const LICENSE_SERVER = 'https://mgpos-license.YOUR_SUBDOMAIN.workers.dev';

// ▼▼▼  Unique per customer build — must match a key in worker/index.js LICENSES  ▼▼▼
const CLIENT_ID = 'demo';   // ← change this per customer
// ▲▲▲  These two lines are the only per-customer change needed  ▲▲▲

const LICENSE_CHECK_INTERVAL = 30 * 60 * 1000;
const LICENSE_OFFLINE_GRACE  = 24 * 60 * 60 * 1000;

let _licenseIntervalId = null;

/**
 * checkLicense()
 * Hits the central worker with this build's CLIENT_ID.
 * On network failure falls back to the local cache.
 * Returns: { ok:bool, reason:string, expiry?:string, daysLeft?:number, message?:string }
 */
async function checkLicense() {
  let remote = null;

  try {
    const res = await fetch(
      `${LICENSE_SERVER}/check?clientId=${encodeURIComponent(CLIENT_ID)}&_nc=${Date.now()}`,
      { cache: 'no-store', signal: AbortSignal.timeout(8000) }
    );
    if (res.ok) {
      remote = await res.json();
      localStorage.setItem(KEYS.LICENSE_CACHE, JSON.stringify({
        ...remote,
        _cachedAt: new Date().toISOString(),
      }));
    }
  } catch (_) { /* network unavailable */ }

  const license = remote || (() => {
    try {
      const cached = JSON.parse(localStorage.getItem(KEYS.LICENSE_CACHE) || '');
      const ageMs  = Date.now() - new Date(cached._cachedAt).getTime();
      if (ageMs > LICENSE_OFFLINE_GRACE) return null;
      return cached;
    } catch { return null; }
  })();

  // No remote AND no valid cache → allow (first ever run, no internet)
  if (!license) return { ok: true, reason: 'no_cache' };

  if (!license.valid) {
    return { ok: false, reason: license.reason || 'revoked', message: license.message || '' };
  }

  if (license.expiry) {
    const expDate = new Date(license.expiry);
    expDate.setHours(23, 59, 59, 999);
    if (Date.now() > expDate.getTime()) {
      return { ok: false, reason: 'expired', expiry: license.expiry, message: license.message || '' };
    }
    const daysLeft = Math.ceil((expDate.getTime() - Date.now()) / 86400000);
    return { ok: true, reason: 'valid', expiry: license.expiry, daysLeft };
  }

  return { ok: true, reason: 'valid' };
}

/** Start the background re-check timer */
function startLicenseWatcher(onExpired) {
  _licenseIntervalId = setInterval(async () => {
    const result = await checkLicense();
    if (!result.ok) onExpired(result);
  }, LICENSE_CHECK_INTERVAL);
}

function stopLicenseWatcher() {
  if (_licenseIntervalId) { clearInterval(_licenseIntervalId); _licenseIntervalId = null; }
}
