/**
 * app.js — MG POS Pro entry point
 *
 * Enhancements over base version:
 *  ✦ Keyboard shortcuts (F1–F9, Delete, Escape)
 *  ✦ Today's summary ribbon (live txn count, revenue, low-stock, debt)
 *  ✦ Debt count badge on header button
 *  ✦ Auto-focus product search on Sell tab
 *  ✦ "Delete" key clears cart (with confirmation if >3 items)
 *  ✦ License check before everything else
 */

/* ── Tab switching ── */
const TAB_SECTIONS = {
  sell:    'sec-sell',
  stock:   'sec-stock',
  history: 'sec-history',
  reports: 'sec-reports',
};

function switchTab(name) {
  document.querySelectorAll('.tab').forEach((btn, i) => {
    const key = Object.keys(TAB_SECTIONS)[i];
    btn.classList.toggle('active', key === name);
    btn.setAttribute('aria-selected', key === name ? 'true' : 'false');
  });
  Object.entries(TAB_SECTIONS).forEach(([key, sectionId]) => {
    const el = document.getElementById(sectionId);
    if (el) el.classList.toggle('active', key === name);
  });

  const sidebar = document.getElementById('order-sidebar');
  if (sidebar) sidebar.style.display = name === 'sell' ? 'flex' : 'none';

  const ribbon = document.getElementById('today-ribbon');
  if (ribbon) ribbon.style.display = name === 'sell' ? 'flex' : 'none';

  if (name === 'stock')   renderStock();
  if (name === 'history') renderHistory();
  if (name === 'reports') renderReports();
  if (name === 'sell') {
    setTimeout(() => document.getElementById('product-search')?.focus(), 80);
    updateRibbon();
  }
}

/* ── Clock ── */
function updateClock() {
  const now     = new Date();
  const timeStr = now.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday:'short', month:'short', day:'numeric' });
  const el      = document.getElementById('clock');
  if (el) el.textContent = `${timeStr} · ${dateStr}`;
}

/* ── Toast ── */
let toastTimer = null;
function showToast(message, type) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.className = 'toast show' + (type ? ' toast-' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

/* ── Today's summary ribbon ── */
function updateRibbon() {
  try {
    const txList   = getTransactions();
    const products = getProducts();
    const today    = new Date().toDateString();
    const todayTx  = txList.filter(t => new Date(t.date).toDateString() === today);
    const todayRev = todayTx.reduce((s,t) => s+t.total, 0);
    const lowStock = products.filter(p => p.stock > 0 && p.stock <= p.minStock).length;
    const outStock = products.filter(p => p.stock === 0).length;
    const totalDebt= getDebtors().reduce((s,d) => s+d.amount, 0);

    const el = id => document.getElementById(id);
    if (el('rib-txcount'))  el('rib-txcount').textContent  = todayTx.length;
    if (el('rib-revenue'))  el('rib-revenue').textContent  = '$' + todayRev.toFixed(2);
    if (el('rib-lowstock')) el('rib-lowstock').textContent = lowStock + (outStock ? ` (${outStock} out)` : '');

    const debtWrap = el('rib-debt-wrap');
    if (debtWrap) debtWrap.style.display = totalDebt > 0 ? '' : 'none';
    if (el('rib-debt')) el('rib-debt').textContent = '$' + totalDebt.toFixed(2);

    // Debt badge on header button
    const badge = el('debt-count-badge');
    if (badge) {
      const count = getDebtors().length;
      badge.style.display = count > 0 ? '' : 'none';
      badge.textContent   = count;
    }
  } catch(_) {}
}

/* ── Keyboard shortcuts ── */
function initKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    // Don't fire inside inputs unless it's a function key
    const inInput = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);

    // Escape → close modal
    if (e.key === 'Escape') {
      closeModal(); return;
    }

    if (e.key === 'F1') { e.preventDefault(); switchTab('sell');    return; }
    if (e.key === 'F2') { e.preventDefault(); switchTab('stock');   return; }
    if (e.key === 'F3') { e.preventDefault(); switchTab('history'); return; }
    if (e.key === 'F4') { e.preventDefault(); switchTab('reports'); return; }
    if (e.key === 'F5') { e.preventDefault(); if (cart.length) openPayment(); return; }
    if (e.key === 'F6') { e.preventDefault(); openDebtors(); return; }
    if (e.key === 'F7') { e.preventDefault(); switchTab('stock'); openAddProduct(); return; }
    if (e.key === 'F8') { e.preventDefault(); openSettings(); return; }
    if (e.key === 'F9') { e.preventDefault(); openShortcutsHelp(); return; }

    // Delete key → clear cart (only when not in an input)
    if (e.key === 'Delete' && !inInput) {
      e.preventDefault();
      if (!cart.length) return;
      if (cart.length > 3) {
        if (!confirm(getLang()==='ar' ? 'مسح السلة؟' : 'Clear the cart?')) return;
      }
      clearCart(); return;
    }
  });
}

/* ── Shortcuts help modal ── */
function openShortcutsHelp() {
  const isAr = getLang() === 'ar';
  const rows = [
    ['F1', isAr?'انتقل إلى تبويب البيع':'Go to Sell tab'],
    ['F2', isAr?'انتقل إلى تبويب المخزون':'Go to Stock tab'],
    ['F3', isAr?'انتقل إلى تبويب السجل':'Go to History tab'],
    ['F4', isAr?'انتقل إلى تبويب التقارير':'Go to Reports tab'],
    ['F5', isAr?'فتح نافذة الدفع':'Open payment'],
    ['F6', isAr?'فتح قائمة الديون':'Open debts'],
    ['F7', isAr?'إضافة منتج جديد':'Add new product'],
    ['F8', isAr?'فتح الإعدادات':'Open settings'],
    ['F9', isAr?'هذه النافذة':'This window'],
    ['Del', isAr?'مسح السلة':'Clear cart'],
    ['Esc', isAr?'إغلاق النافذة':'Close modal'],
  ].map(([k,d]) => `<tr><td style="padding:5px 10px"><span class="kbd" style="font-size:12px">${k}</span></td><td style="padding:5px 10px;font-size:13px">${d}</td></tr>`).join('');

  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:360px">
        <h2><i class="ti ti-keyboard"></i> ${isAr?'اختصارات لوحة المفاتيح':'Keyboard shortcuts'}</h2>
        <table style="width:100%;border-collapse:collapse">${rows}</table>
        <div class="modal-actions" style="margin-top:1rem">
          <button class="btn-sm btn-primary" onclick="closeModal()">OK</button>
        </div>
      </div>
    </div>`);
}

/* ── License lock screen ── */
function showLockScreen(result) {
  stopLicenseWatcher();
  const appEl = document.getElementById('app');
  if (appEl) appEl.style.display = 'none';
  document.getElementById('license-lock-screen')?.remove();

  const isAr = (localStorage.getItem('superpos_lang') || 'en') === 'ar';
  let emoji = '🔒', title, bodyHtml, badgeHtml = '';

  if (result.reason === 'expired') {
    title     = isAr ? '⛔ انتهت صلاحية التطبيق' : '⛔ Licence Expired';
    badgeHtml = `<span class="lock-expiry-badge">${isAr?'انتهت في':'Expired:'} ${result.expiry||'—'}</span><br>`;
    bodyHtml  = result.message
      ? `<p>${result.message}</p>`
      : (isAr ? `<p>انتهت صلاحية هذا التطبيق.<br>تواصل مع <strong>MG-Mobiles</strong> لتجديد الترخيص.</p>`
              : `<p>This application's licence has expired.<br>Please contact <strong>MG-Mobiles</strong> to renew.</p>`);
  } else if (result.reason === 'revoked') {
    emoji    = '🚫';
    title    = isAr ? '⛔ تم إيقاف التطبيق' : '⛔ Application Suspended';
    bodyHtml = result.message
      ? `<p>${result.message}</p>`
      : (isAr ? `<p>تم إيقاف التطبيق من قِبل المالك.<br>تواصل مع <strong>MG-Mobiles</strong>.</p>`
              : `<p>This app has been suspended by its owner.<br>Contact <strong>MG-Mobiles</strong>.</p>`);
  } else {
    emoji    = '⚠️';
    title    = isAr ? 'لا يمكن التحقق من الترخيص' : 'Cannot Verify Licence';
    bodyHtml = isAr
      ? `<p>لا يوجد اتصال بالإنترنت وانتهت فترة السماح (24 ساعة).<br>اتصل بالإنترنت وأعد تحميل الصفحة.</p>`
      : `<p>No internet and the 24-hour offline grace period lapsed.<br>Please reconnect and reload.</p>`;
  }

  const lock = document.createElement('div');
  lock.id    = 'license-lock-screen';
  lock.innerHTML = `
    <div class="lock-box">
      <span class="lock-emoji">${emoji}</span>
      <h1 class="lock-title">${title}</h1>
      ${badgeHtml}
      <div class="lock-body">${bodyHtml}</div>
      <div class="lock-footer">MG POS &nbsp;·&nbsp; Created by MG-Mobiles</div>
    </div>`;
  document.body.appendChild(lock);
}

/* ── Bootstrap ── */
document.addEventListener('DOMContentLoaded', async () => {

  /* 1 — License check */
  const licResult = await checkLicense();
  if (!licResult.ok) { showLockScreen(licResult); return; }

  /* 2 — Load data */
  loadData();

  /* 3 — Language / RTL */
  const savedLang = localStorage.getItem('superpos_lang') || 'en';
  document.documentElement.setAttribute('dir',  savedLang === 'ar' ? 'rtl' : 'ltr');
  document.documentElement.setAttribute('lang', savedLang);

  /* 4 — Logo */
  const logoEl = document.getElementById('logo-title');
  if (logoEl) logoEl.innerHTML = `<i class="ti ti-shopping-cart"></i> ${getMarketName()}`;

  /* 5 — Render */
  renderCatFilters();
  renderProducts();
  renderCart();
  switchTab('sell');
  updateClock();
  setInterval(updateClock, 1000);
  setInterval(updateRibbon, 60000);  // refresh ribbon every minute

  /* 6 — Keyboard shortcuts */
  initKeyboardShortcuts();

  /* 7 — License watcher */
  startLicenseWatcher(showLockScreen);

  /* 8 — Expiry warning */
  if (licResult.daysLeft != null && licResult.daysLeft <= 7) {
    const isAr = savedLang === 'ar';
    setTimeout(() => showToast(
      isAr
        ? `⚠️ ينتهي الترخيص خلال ${licResult.daysLeft} يوم`
        : `⚠️ Licence expires in ${licResult.daysLeft} day${licResult.daysLeft!==1?'s':''}`,
      'warning'
    ), 1800);
  }
});
