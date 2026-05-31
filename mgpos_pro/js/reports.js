/**
 * reports.js — Transaction history, stock history & analytics
 */

/* ════════════════════════════════════════
   HISTORY TAB — sub-tabs
════════════════════════════════════════ */

let _historyTab = 'sales'; // 'sales' | 'stock'

function switchHistoryTab(tab) {
  _historyTab = tab;
  document.getElementById('htab-sales').classList.toggle('active', tab==='sales');
  document.getElementById('htab-stock').classList.toggle('active', tab==='stock');
  document.getElementById('history-sales-section').style.display = tab==='sales' ? 'block':'none';
  document.getElementById('history-stock-section').style.display = tab==='stock' ? 'block':'none';
  if (tab==='sales') renderSalesHistory();
  if (tab==='stock') renderStockHistory();
}

function renderHistory() {
  renderSalesHistory();
  renderStockHistory();
  // keep whichever sub-tab was active
  document.getElementById('history-sales-section').style.display = _historyTab==='sales'?'block':'none';
  document.getElementById('history-stock-section').style.display = _historyTab==='stock'?'block':'none';
}

/* ── Sales transaction history ── */
function renderSalesHistory() {
  const el = document.getElementById('tx-list'); if (!el) return;
  const txList = getTransactions();
  if (!txList.length) {
    el.innerHTML='<p style="font-size:13px;color:var(--color-text-tertiary);padding:.5rem 0">No transactions recorded yet.</p>';
    return;
  }

  const groups = {};
  txList.forEach(tx => {
    const key = new Date(tx.date).toDateString();
    if (!groups[key]) groups[key]=[];
    groups[key].push(tx);
  });

  el.innerHTML = Object.entries(groups).map(([dateKey,txs],gi) => {
    const d        = new Date(dateKey);
    const label    = d.toLocaleDateString(undefined,{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
    const dayTotal = txs.reduce((s,t)=>s+t.total,0);
    const groupId  = `txg-${gi}`;

    const rows = txs.map(tx => {
      const timeStr  = new Date(tx.date).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
      const summary  = tx.items.map(i=>i.name+(i.qty>1?` ×${i.qty}`:'')).join(', ');
      const truncated = summary.length>55 ? summary.slice(0,55)+'…' : summary;
      const balance  = tx.balance||0;
      const credit   = tx.credit||0;
      return `
        <div class="tx-row tx-row-clickable" onclick="openTransactionDetail('${tx.id}')">
          <div>
            <div class="tx-id">${tx.id}
              <span style="font-weight:400;color:var(--color-text-tertiary)"> · ${timeStr} · ${tx.method}</span>
              ${tx.customerName?`<span style="font-size:11px;color:var(--color-text-info)"> · ${tx.customerName}</span>`:''}
              ${balance>0?`<span class="tx-debt-badge">owes $${balance.toFixed(2)}</span>`:''}
              ${credit>0?`<span class="tx-credit-badge">credit $${credit.toFixed(2)}</span>`:''}
            </div>
            <div class="tx-sub">${truncated}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="tx-amt">$${tx.total.toFixed(2)}</div>
            <i class="ti ti-chevron-right" style="font-size:14px;color:var(--color-text-tertiary)"></i>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="tx-date-group">
        <button class="tx-date-header" onclick="toggleDateGroup('${groupId}')">
          <span><i class="ti ti-calendar" style="font-size:13px;margin-right:5px"></i>${label}</span>
          <span class="tx-date-meta">
            ${txs.length} transaction${txs.length!==1?'s':''} &nbsp;·&nbsp;
            <strong>$${dayTotal.toFixed(2)}</strong>
            <i class="ti ti-chevron-down tx-group-chevron" id="chev-${groupId}" style="margin-left:6px;font-size:13px;transition:transform .2s"></i>
          </span>
        </button>
        <div class="tx-group-body" id="${groupId}">${rows}</div>
      </div>`;
  }).join('');
}

/* ── Stock transaction history ── */
function renderStockHistory() {
  const el = document.getElementById('stock-log-list'); if (!el) return;
  const log = getStockLog();
  if (!log.length) {
    el.innerHTML='<p style="font-size:13px;color:var(--color-text-tertiary);padding:.5rem 0">No stock movements recorded yet.</p>';
    return;
  }

  // Group by date
  const groups = {};
  log.forEach(e => {
    const key = new Date(e.date).toDateString();
    if (!groups[key]) groups[key]=[];
    groups[key].push(e);
  });

  el.innerHTML = Object.entries(groups).map(([dateKey,entries],gi) => {
    const d      = new Date(dateKey);
    const label  = d.toLocaleDateString(undefined,{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
    const groupId = `slg-${gi}`;

    const rows = entries.map(e => {
      const timeStr  = new Date(e.date).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
      const qtyColor = e.qty>0?'var(--color-text-success)':'var(--color-text-danger)';
      return `
        <div class="tx-row tx-row-clickable" onclick="openStockLogDetail('${e.id}')">
          <div>
            <div class="tx-id">${e.productName}
              <span style="font-weight:400;color:var(--color-text-tertiary)"> · ${timeStr} · ${e.type}</span>
            </div>
            <div class="tx-sub">${e.reason}${e.note?' — '+e.note:''}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <div style="text-align:right">
              <div style="font-weight:600;color:${qtyColor}">${e.qty>0?'+':''}${e.qty} units</div>
              <div style="font-size:11px;color:var(--color-text-tertiary)">${e.before}→${e.after}</div>
            </div>
            <i class="ti ti-chevron-right" style="font-size:14px;color:var(--color-text-tertiary)"></i>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="tx-date-group">
        <button class="tx-date-header" onclick="toggleDateGroup('${groupId}')">
          <span><i class="ti ti-calendar" style="font-size:13px;margin-right:5px"></i>${label}</span>
          <span class="tx-date-meta">
            ${entries.length} movement${entries.length!==1?'s':''}
            <i class="ti ti-chevron-down tx-group-chevron" id="chev-${groupId}" style="margin-left:6px;font-size:13px;transition:transform .2s"></i>
          </span>
        </button>
        <div class="tx-group-body" id="${groupId}">${rows}</div>
      </div>`;
  }).join('');
}

function toggleDateGroup(groupId) {
  const body = document.getElementById(groupId);
  const chev = document.getElementById('chev-'+groupId);
  const open = body.style.display !== 'none';
  body.style.display = open ? 'none':'block';
  if (chev) chev.style.transform = open ? 'rotate(-90deg)':'rotate(0deg)';
}

/* ════════════════════════════════════════
   REPORTS / ANALYTICS
════════════════════════════════════════ */
function renderReports() {
  const txList   = getTransactions();
  const products = getProducts();
  const today    = new Date().toDateString();

  const todayTx  = txList.filter(t=>new Date(t.date).toDateString()===today);
  const todayRev = todayTx.reduce((s,t)=>s+t.total,0);
  const totalRev = txList.reduce((s,t)=>s+t.total,0);
  const totalUnits = txList.reduce((s,t)=>s+t.items.reduce((ss,i)=>ss+i.qty,0),0);
  const outOfStock = products.filter(p=>p.stock===0).length;

  const totalCost = txList.reduce((s,t)=>{
    if (t.totalCost!=null) return s+t.totalCost;
    return s+t.items.reduce((ss,i)=>{
      const p=products.find(x=>x.id===i.id);
      return ss+(p?(p.costPrice||0):0)*i.qty;
    },0);
  },0);
  const totalProfit = totalRev-totalCost;
  const totalDebt   = getDebtors().reduce((s,d)=>s+d.amount,0);
  const debtCount   = getDebtors().length;

  document.getElementById('report-stats').innerHTML = `
    <div class="stat-card">
      <div class="stat-label">Today's revenue</div>
      <div class="stat-val">$${todayRev.toFixed(2)}</div>
      <div class="stat-sub">${todayTx.length} transaction${todayTx.length!==1?'s':''}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">All-time revenue</div>
      <div class="stat-val">$${totalRev.toFixed(2)}</div>
      <div class="stat-sub">${txList.length} transaction${txList.length!==1?'s':''}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Total profit</div>
      <div class="stat-val" style="color:${totalProfit>=0?'var(--color-text-success)':'var(--color-text-danger)'}">$${totalProfit.toFixed(2)}</div>
      <div class="stat-sub">Revenue − cost</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Units sold</div>
      <div class="stat-val">${totalUnits}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Products</div>
      <div class="stat-val">${products.length}</div>
      <div class="stat-sub">${outOfStock} out of stock</div>
    </div>
    <div class="stat-card ${debtCount>0?'stat-card-danger':''}">
      <div class="stat-label">Outstanding debts</div>
      <div class="stat-val" style="color:${debtCount>0?'var(--color-text-danger)':'var(--color-text-success)'}">$${totalDebt.toFixed(2)}</div>
      <div class="stat-sub">${debtCount>0?`${debtCount} customer${debtCount!==1?'s':''} — <a href="#" onclick="openDebtors();return false" style="color:var(--color-text-info)">View</a>`:'All clear'}</div>
    </div>`;

  renderMonthlyProfit(txList, products);

  // Top products
  const salesMap = {};
  txList.forEach(tx=>{
    tx.items.forEach(item=>{
      if (!salesMap[item.name]) salesMap[item.name]={units:0,revenue:0,cost:0};
      salesMap[item.name].units   += item.qty;
      salesMap[item.name].revenue += item.price*item.qty;
      const p=products.find(x=>x.id===item.id);
      salesMap[item.name].cost += (p?(p.costPrice||0):(item.costPrice||0))*item.qty;
    });
  });
  const topProducts = Object.entries(salesMap).sort((a,b)=>b[1].revenue-a[1].revenue).slice(0,10);

  document.getElementById('top-products').innerHTML = topProducts.length
    ? topProducts.map(([name,d])=>{
        const profit=d.revenue-d.cost;
        return `<tr><td>${name}</td><td>${d.units}</td><td>$${d.revenue.toFixed(2)}</td>
          <td style="color:${profit>=0?'var(--color-text-success)':'var(--color-text-danger)'}">$${profit.toFixed(2)}</td></tr>`;
      }).join('')
    : '<tr><td colspan="4" style="color:var(--color-text-tertiary)">No sales data yet.</td></tr>';

  // Low stock
  const lowStock = products.filter(p=>p.stock<=p.minStock).sort((a,b)=>a.stock-b.stock);
  document.getElementById('low-stock').innerHTML = lowStock.length
    ? lowStock.map(p=>`<tr>
        <td>${p.name}</td>
        <td><strong style="color:${p.stock===0?'var(--color-text-danger)':'var(--color-text-warning)'}">${p.stock}</strong></td>
        <td>${p.minStock}</td>
      </tr>`).join('')
    : '<tr><td colspan="3" style="color:var(--color-text-success)">All products sufficiently stocked.</td></tr>';
}

function renderMonthlyProfit(txList, products) {
  const container = document.getElementById('monthly-profit-tbody'); if (!container) return;
  const monthMap = {};
  txList.forEach(tx=>{
    const d   = new Date(tx.date);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    if (!monthMap[key]) monthMap[key]={revenue:0,cost:0,txCount:0};
    monthMap[key].revenue  += tx.total;
    monthMap[key].txCount  += 1;
    if (tx.totalCost!=null) { monthMap[key].cost += tx.totalCost; }
    else { tx.items.forEach(item=>{ const p=products.find(x=>x.id===item.id); monthMap[key].cost+=(p?(p.costPrice||0):(item.costPrice||0))*item.qty; }); }
  });
  const months = Object.keys(monthMap).sort().reverse();
  if (!months.length) { container.innerHTML='<tr><td colspan="5" style="color:var(--color-text-tertiary)">No data yet.</td></tr>'; return; }
  container.innerHTML = months.map(key=>{
    const [year,month] = key.split('-');
    const label  = new Date(year,month-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});
    const d      = monthMap[key];
    const profit = d.revenue-d.cost;
    const margin = d.revenue>0?((profit/d.revenue)*100).toFixed(1):'0.0';
    return `<tr>
      <td style="font-weight:500">${label}</td>
      <td>$${d.revenue.toFixed(2)}</td>
      <td style="color:var(--color-text-secondary)">$${d.cost.toFixed(2)}</td>
      <td style="color:${profit>=0?'var(--color-text-success)':'var(--color-text-danger)'};font-weight:600">$${profit.toFixed(2)}</td>
      <td style="color:var(--color-text-tertiary)">${margin}%</td>
    </tr>`;
  }).join('');
}
