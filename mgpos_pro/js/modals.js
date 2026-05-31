/**
 * modals.js — All modal dialogs
 *
 * KEY CHANGES vs previous version:
 *  • Payment modal — debit card shows existing debt, partial-pay info, live balance
 *  • openDebtors()        — customer name is a clickable link → history
 *  • openCustomerHistory() — NEW: full per-customer purchase + payment timeline
 *  • openSettleDebtor()   — records partial payments in ledger, keeps debt alive
 *  • openSettings()       — same as before
 */

/* ── Shared helpers ── */
function showModal(html) {
  const mc = document.getElementById('modal-container');
  mc.innerHTML = html;
  mc.querySelector('.modal-overlay')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });
  setTimeout(() => mc.querySelector('input,select,button')?.focus(), 50);
}
function closeModal() { document.getElementById('modal-container').innerHTML = ''; }

/* ════════════════════════════════════════
   ADD PRODUCT
════════════════════════════════════════ */
function openAddProduct() {
  const catOptions = getCategories().filter(c=>c!=='All')
    .map(c=>`<option value="${c}">${c}</option>`).join('');
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()">
        <h2><i class="ti ti-plus"></i> ${t('addProductTitle')}</h2>
        <div class="form-group">
          <label for="f-name">${t('productName')}</label>
          <input id="f-name" type="text" placeholder="${t('productNamePlaceholder')}" autocomplete="off" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="f-cat">${t('category')}</label>
            <select id="f-cat" onchange="toggleNewCat()">
              ${catOptions}
              <option value="__new">${t('newCategory')}</option>
            </select>
          </div>
          <div class="form-group" id="newcat-group" style="display:none">
            <label for="f-newcat">${t('newCategoryName')}</label>
            <input id="f-newcat" type="text" placeholder="${t('newCategoryPlaceholder')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="f-price">${t('sellingPrice')}</label>
            <input id="f-price" type="number" step="0.01" min="0" placeholder="0.00" />
          </div>
          <div class="form-group">
            <label for="f-cost">${t('costPrice')}</label>
            <input id="f-cost" type="number" step="0.01" min="0" placeholder="0.00" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="f-stock">${t('initialStock')}</label>
            <input id="f-stock" type="number" min="0" placeholder="0" />
          </div>
          <div class="form-group">
            <label for="f-minstock">${t('minStockAlert')}</label>
            <input id="f-minstock" type="number" min="0" placeholder="5" />
          </div>
        </div>
        <div class="form-group">
          <label for="f-barcode">${t('barcode')}</label>
          <input id="f-barcode" type="text" placeholder="${t('barcodeAutoAssigned')}" />
        </div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="saveNewProduct()">
            <i class="ti ti-check"></i> ${t('addProductTitle')}
          </button>
        </div>
      </div>
    </div>`);
}
function toggleNewCat() {
  document.getElementById('newcat-group').style.display =
    document.getElementById('f-cat').value==='__new' ? 'block' : 'none';
}
function saveNewProduct() {
  const name = document.getElementById('f-name').value.trim();
  let cat    = document.getElementById('f-cat').value;
  if (cat==='__new') cat = document.getElementById('f-newcat').value.trim();
  const price     = parseFloat(document.getElementById('f-price').value)     || 0;
  const costPrice = parseFloat(document.getElementById('f-cost').value)      || 0;
  const stock     = parseInt(document.getElementById('f-stock').value,10)    || 0;
  const minStock  = parseInt(document.getElementById('f-minstock').value,10) || 5;
  const barcode   = document.getElementById('f-barcode').value.trim()        || String(getNextId());
  if (!name) { showToast(t('productNameRequired')); return; }
  if (!cat)  { showToast(t('categoryRequired'));     return; }
  const id = getNextId(); bumpNextId();
  addProduct({ id, name, category:cat, price, costPrice, stock, minStock, barcode });
  if (stock>0) addStockLog({ date:new Date().toISOString(), productId:id, productName:name,
    type:'Initial stock', qty:stock, before:0, after:stock, reason:'Initial stock', note:'' });
  renderStock(); renderProducts(); renderCatFilters(); closeModal();
  showToast(`"${name}" ${t('added')}`);
}

/* ════════════════════════════════════════
   BATCH PRODUCT IMPORT
════════════════════════════════════════ */
let _batchRows = [];
function openBatchImport() {
  _batchRows = [{ name:'', cat:'', price:'', cost:'', qty:'', min:'5' }];
  renderBatchModal();
}
function renderBatchModal() {
  const catOptions = getCategories().filter(c=>c!=='All')
    .map(c=>`<option value="${c}">${c}</option>`).join('');
  const rowsHtml = _batchRows.map((row, i) => `
    <tr class="batch-row" data-index="${i}">
      <td><input class="batch-name-input" type="text" value="${row.name}"
        placeholder="${t('scanOrType')}" oninput="updateBatchRow(${i},'name',this.value)"
        style="width:100%;min-width:160px" /></td>
      <td><select onchange="updateBatchRow(${i},'cat',this.value)" style="width:100%;min-width:100px">
        <option value="">—</option>${catOptions}
        <option value="__new">${t('newCategory')}</option>
        ${row.cat && !getCategories().includes(row.cat)?`<option value="${row.cat}" selected>${row.cat}</option>`:''}</select></td>
      <td><input type="number" step="0.01" min="0" value="${row.price}" placeholder="0.00"
        oninput="updateBatchRow(${i},'price',this.value)" style="width:72px"/></td>
      <td><input type="number" step="0.01" min="0" value="${row.cost}" placeholder="0.00"
        oninput="updateBatchRow(${i},'cost',this.value)" style="width:72px"/></td>
      <td><input type="number" min="0" value="${row.qty}" placeholder="0"
        oninput="updateBatchRow(${i},'qty',this.value)" style="width:60px"/></td>
      <td><input type="number" min="0" value="${row.min}" placeholder="5"
        oninput="updateBatchRow(${i},'min',this.value)" style="width:55px"/></td>
      <td><button class="btn-sm btn-danger" style="padding:3px 6px" onclick="removeBatchRow(${i})">
        <i class="ti ti-trash"></i></button></td>
    </tr>`).join('');
  showModal(`
    <div class="modal-overlay">
      <div class="modal batch-modal" onclick="event.stopPropagation()" style="width:min(90vw,780px);max-width:100%">
        <h2><i class="ti ti-packages"></i> ${t('batchImportTitle')}</h2>
        <p style="font-size:12px;color:var(--color-text-secondary);margin-bottom:.75rem">${t('batchImportHint')}</p>
        <div class="table-wrap" style="max-height:55vh;overflow-y:auto">
          <table><thead><tr>
            <th>${t('batchName')}</th><th>${t('batchCat')}</th><th>${t('batchPrice')}</th>
            <th>${t('batchCost')}</th><th>${t('batchQty')}</th><th>${t('batchMin')}</th><th></th>
          </tr></thead><tbody id="batch-tbody">${rowsHtml}</tbody></table>
        </div>
        <div style="display:flex;gap:8px;margin-top:.75rem;flex-wrap:wrap">
          <button class="btn-sm" onclick="addBatchRow()"><i class="ti ti-plus"></i> ${t('addRow')}</button>
          <div style="flex:1"></div>
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="confirmBatchImport()">
            <i class="ti ti-check"></i> ${t('importAll')} (${_batchRows.length})
          </button>
        </div>
      </div>
    </div>`);
  const selects = document.querySelectorAll('.batch-row select');
  selects.forEach((sel,i) => { if (_batchRows[i]?.cat) sel.value=_batchRows[i].cat; });
}
function updateBatchRow(i, field, value) {
  if (_batchRows[i]) _batchRows[i][field]=value;
  if (field==='cat' && value==='__new') {
    const nc=prompt(t('newCategoryName')+':');
    _batchRows[i].cat = nc?.trim()||''; renderBatchModal(); return;
  }
  const btn=document.querySelector('.batch-modal .btn-primary');
  if (btn) btn.innerHTML=`<i class="ti ti-check"></i> ${t('importAll')} (${_batchRows.length})`;
}
function addBatchRow(nameVal) {
  _batchRows.push({ name:nameVal||'', cat:'', price:'', cost:'', qty:'', min:'5' });
  renderBatchModal();
  setTimeout(()=>{ const inp=document.querySelectorAll('.batch-name-input');
    if (inp.length) inp[inp.length-1].focus(); }, 60);
}
function removeBatchRow(i) {
  _batchRows.splice(i,1);
  if (!_batchRows.length) _batchRows.push({ name:'', cat:'', price:'', cost:'', qty:'', min:'5' });
  renderBatchModal();
}
function confirmBatchImport() {
  let imported=0;
  _batchRows.forEach(row=>{
    const name=row.name.trim(); if (!name) return;
    const cat=row.cat||'General', price=parseFloat(row.price)||0, costPrice=parseFloat(row.cost)||0;
    const stock=parseInt(row.qty,10)||0, minStock=parseInt(row.min,10)||5;
    const barcode=String(getNextId()), id=getNextId(); bumpNextId();
    addProduct({ id, name, category:cat, price, costPrice, stock, minStock, barcode });
    if (stock>0) addStockLog({ date:new Date().toISOString(), productId:id, productName:name,
      type:'Initial stock', qty:stock, before:0, after:stock, reason:'Initial stock', note:'' });
    imported++;
  });
  renderStock(); renderProducts(); renderCatFilters(); closeModal();
  showToast(`${imported} ${t('batchImported')}`);
}

/* ════════════════════════════════════════
   EDIT PRODUCT
════════════════════════════════════════ */
function openEditProduct(id) {
  const p=getProducts().find(x=>x.id===id); if (!p) return;
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()">
        <h2><i class="ti ti-edit"></i> ${p.name}</h2>
        <div class="form-group"><label for="e-name">${t('productName')}</label>
          <input id="e-name" type="text" value="${p.name}" /></div>
        <div class="form-row">
          <div class="form-group"><label for="e-cat">${t('category')}</label>
            <input id="e-cat" type="text" value="${p.category}" /></div>
          <div class="form-group"><label for="e-barcode">${t('barcode').replace(' (optional)','')}</label>
            <input id="e-barcode" type="text" value="${p.barcode}" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label for="e-price">${t('sellingPrice')}</label>
            <input id="e-price" type="number" step="0.01" value="${p.price}" /></div>
          <div class="form-group"><label for="e-cost">${t('costPrice')}</label>
            <input id="e-cost" type="number" step="0.01" value="${p.costPrice||0}" /></div>
        </div>
        <div class="form-group"><label for="e-minstock">${t('minStockAlert')}</label>
          <input id="e-minstock" type="number" min="0" value="${p.minStock}" /></div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="saveEditProduct(${id})">
            <i class="ti ti-check"></i> ${t('saveChanges')}</button>
        </div>
      </div>
    </div>`);
}
function saveEditProduct(id) {
  const p=getProducts().find(x=>x.id===id); if (!p) return;
  const name=document.getElementById('e-name').value.trim()||p.name;
  const category=document.getElementById('e-cat').value.trim()||p.category;
  const price=parseFloat(document.getElementById('e-price').value)||p.price;
  const costPrice=parseFloat(document.getElementById('e-cost').value)??p.costPrice??0;
  const minStock=parseInt(document.getElementById('e-minstock').value,10)||p.minStock;
  const barcode=document.getElementById('e-barcode').value.trim()||p.barcode;
  updateProduct({...p, name, category, price, costPrice, minStock, barcode});
  renderStock(); renderProducts(); renderCatFilters(); closeModal();
  showToast(t('updated'));
}

/* ════════════════════════════════════════
   RESTOCK
════════════════════════════════════════ */
const DEFAULT_STOCK_REASONS=[
  'Restock / delivery','Damaged goods','Expired goods','Theft / shrinkage',
  'Correction / count error','Return from customer','Transfer in','Transfer out',
];
function getAllReasons() { return [...DEFAULT_STOCK_REASONS,...getStockReasons()]; }

function openRestock(id) {
  const p=getProducts().find(x=>x.id===id); if (!p) return;
  const rOpts=getAllReasons().map(r=>`<option value="${r}">${r}</option>`).join('');
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()">
        <h2><i class="ti ti-package"></i> ${t('stockAdjustment')}</h2>
        <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:1rem">
          <strong>${p.name}</strong> — ${t('currentStockLabel')}: <strong>${p.stock}</strong> ${t('units')}
        </p>
        <div class="form-row">
          <div class="form-group"><label for="r-type">${t('action')}</label>
            <select id="r-type">
              <option value="add">${t('addStock')}</option>
              <option value="remove">${t('removeStock')}</option>
              <option value="set">${t('setExact')}</option>
            </select></div>
          <div class="form-group"><label for="r-qty">${t('quantity')} <span style="color:var(--color-text-danger)">*</span></label>
            <input id="r-qty" type="number" min="0" placeholder="0" autofocus /></div>
        </div>
        <div class="form-group"><label for="r-reason">${t('reason')} <span style="color:var(--color-text-danger)">*</span></label>
          <select id="r-reason" onchange="toggleCustomReason()">
            <option value="">${t('selectReason')}</option>${rOpts}
            <option value="__custom">${t('addNewReason')}</option>
          </select></div>
        <div class="form-group" id="custom-reason-group" style="display:none">
          <label for="r-custom">${t('newReasonName')}</label>
          <input id="r-custom" type="text" placeholder="${t('reasonPlaceholder')}" /></div>
        <div class="form-group"><label for="r-note">${t('notes')}</label>
          <input id="r-note" type="text" placeholder="${getLang()==='ar'?'تفاصيل إضافية…':'Extra details…'}" /></div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="confirmRestock(${id})">
            <i class="ti ti-check"></i> ${t('confirm')}</button>
        </div>
      </div>
    </div>`);
}
function toggleCustomReason(){
  document.getElementById('custom-reason-group').style.display=
    document.getElementById('r-reason').value==='__custom'?'block':'none';
}
function confirmRestock(id){
  const type=document.getElementById('r-type').value;
  const qty=parseInt(document.getElementById('r-qty').value,10);
  let reason=document.getElementById('r-reason').value;
  const note=document.getElementById('r-note').value.trim();
  if (!qty||qty<0){showToast(t('enterValidQty'));return;}
  if (!reason){showToast(t('selectReasonPrompt'));return;}
  if (reason==='__custom'){
    const c=document.getElementById('r-custom').value.trim();
    if (!c){showToast(t('enterReasonName'));return;}
    addStockReason(c); reason=c;
  }
  const p=getProducts().find(x=>x.id===id); if (!p) return;
  const before=p.stock;
  let after, logType, logQty;
  if (type==='add')    {after=before+qty;             logType='Add';    logQty=+qty;}
  if (type==='remove') {after=Math.max(0,before-qty); logType='Remove'; logQty=-Math.min(qty,before);}
  if (type==='set')    {after=qty;                     logType='Set';    logQty=qty-before;}
  updateProduct({...p, stock:after});
  addStockLog({date:new Date().toISOString(),productId:id,productName:p.name,
    type:logType,qty:logQty,before,after,reason,note});
  renderStock(); renderProducts(); closeModal();
  showToast(`${t('stockUpdated')} "${p.name}"`);
}

/* ════════════════════════════════════════
   PAYMENT MODAL
════════════════════════════════════════ */
function openPayment() {
  if (!cart.length) return;
  const sub=cartSubtotal(), tax=cartTax(), total=cartTotal();
  const items=cart.map(i=>`
    <div class="receipt-line"><span>${i.name} ×${i.qty}</span><span>$${(i.price*i.qty).toFixed(2)}</span></div>`).join('');
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()">
        <h2><i class="ti ti-credit-card"></i> ${t('payment')} — $${total.toFixed(2)}</h2>
        <div class="form-group">
          <label for="pay-method">${t('paymentMethod')}</label>
          <select id="pay-method" onchange="onPayMethodChange(${total.toFixed(4)})">
            <option>${t('cash')}</option>
            <option>${t('debitCard')}</option>
            <option>${t('creditCard')}</option>
            <option>${t('mobilePay')}</option>
          </select>
        </div>

        <!-- Cash section -->
        <div id="cash-group" class="form-group">
          <label for="cash-received">${t('cashReceived')}</label>
          <input id="cash-received" type="number" min="0" step="0.01"
            placeholder="${total.toFixed(2)}"
            oninput="calcChange(${total.toFixed(4)})"
            onkeydown="if(event.key==='Enter') confirmPayment()" />
        </div>
        <div id="change-display" style="display:none" class="change-info"></div>

        <!-- Debit card section -->
        <div id="debit-group" style="display:none">
          <div style="background:var(--color-bg-info);border-radius:var(--radius-md);padding:10px 12px;margin-bottom:.75rem;font-size:12px;color:var(--color-text-info);display:flex;gap:8px;align-items:flex-start">
            <i class="ti ti-info-circle" style="flex-shrink:0;margin-top:1px"></i>
            <span>${getLang()==='ar'
              ? 'اكتب اسم العميل والمبلغ المدفوع. أي رصيد غير مسدَّد يُحفظ باسمه تلقائياً ويُطرح عند شرائه القادم.'
              : 'Enter the customer name and the amount paid now. Any unpaid balance is saved under their name and auto-deducted on their next purchase.'}</span>
          </div>
          <div class="form-group">
            <label for="debit-customer">${t('customerName')} <span style="color:var(--color-text-danger)">*</span></label>
            <input id="debit-customer" type="text"
              placeholder="${getLang()==='ar'?'مثال: أحمد محمود':'e.g. John Smith'}"
              autocomplete="off" oninput="onDebitCustomerInput(this.value, ${total.toFixed(4)})" />
          </div>
          <div id="existing-debt-banner" style="display:none" class="change-info"></div>
          <div class="form-group" style="margin-top:.5rem">
            <label for="debit-paid">${t('amountPaidNow')}</label>
            <input id="debit-paid" type="number" min="0" step="0.01"
              placeholder="${total.toFixed(2)}"
              oninput="calcDebitBalance(${total.toFixed(4)})" />
          </div>
          <div id="debit-balance-display" style="display:none" class="change-info"></div>
        </div>

        <hr class="receipt-divider" />
        <p class="card-title" style="margin-bottom:6px">${t('orderSummary')}</p>
        ${items}
        <hr class="receipt-divider" />
        <div class="receipt-line"><span>${t('subtotal')}</span><span>$${sub.toFixed(2)}</span></div>
        <div class="receipt-line"><span>${t('tax')}</span><span>$${tax.toFixed(2)}</span></div>
        <div class="receipt-line" style="font-weight:700;font-size:15px;margin-top:4px">
          <span>${t('total')}</span><span>$${total.toFixed(2)}</span>
        </div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" id="confirm-pay-btn" onclick="confirmPayment()">
            <i class="ti ti-check"></i> ${t('confirmPayment')}
          </button>
        </div>
      </div>
    </div>`);
}

function onDebitCustomerInput(name, total) {
  const banner = document.getElementById('existing-debt-banner');
  const isAr   = getLang()==='ar';
  const debtor = name.trim()
    ? getDebtors().find(d=>d.name.toLowerCase()===name.trim().toLowerCase())
    : null;
  if (debtor) {
    banner.style.display = 'block';
    banner.className     = 'change-info change-short';
    banner.innerHTML     = isAr
      ? `<strong>${debtor.name}</strong> لديه دين مسجَّل: <strong>$${debtor.amount.toFixed(2)}</strong> — سيُطرح تلقائياً عند الدفع الزائد`
      : `<strong>${debtor.name}</strong> has an existing debt: <strong>$${debtor.amount.toFixed(2)}</strong> — overpayment will auto-reduce it`;
  } else {
    banner.style.display = 'none';
  }
  calcDebitBalance(total);
}

function onPayMethodChange(total) {
  const m=document.getElementById('pay-method').value;
  const isCash=m===t('cash')||m==='Cash';
  const isDebit=m===t('debitCard')||m==='Debit card';
  document.getElementById('cash-group').style.display='none';
  document.getElementById('change-display').style.display='none';
  document.getElementById('debit-group').style.display='none';
  document.getElementById('debit-balance-display').style.display='none';
  if (isCash)  document.getElementById('cash-group').style.display='block';
  if (isDebit) document.getElementById('debit-group').style.display='block';
  document.getElementById('confirm-pay-btn').disabled=false;
}

function calcChange(total) {
  const received=parseFloat(document.getElementById('cash-received').value)||0;
  const cd=document.getElementById('change-display');
  const btn=document.getElementById('confirm-pay-btn');
  cd.style.display=received>0?'block':'none';
  if (received>=total) {
    cd.className='change-info change-ok';
    cd.textContent=`${t('change')}: $${(received-total).toFixed(2)}`;
    btn.disabled=false;
  } else if (received>0) {
    cd.className='change-info change-short';
    cd.textContent=`${t('shortBy')}: $${(total-received).toFixed(2)}`;
    btn.disabled=true;
  }
}

function calcDebitBalance(total) {
  const paid=parseFloat(document.getElementById('debit-paid')?.value)||0;
  const bd=document.getElementById('debit-balance-display');
  if (!bd) return;
  const diff=total-paid;
  bd.style.display=paid>0?'block':'none';
  if (diff<0) {
    bd.className='change-info change-ok';
    bd.textContent=`${t('overpaidCredit')} $${Math.abs(diff).toFixed(2)} ${t('willBeSaved')}`;
  } else if (diff===0) {
    bd.className='change-info change-ok'; bd.textContent=t('paidInFull');
  } else {
    bd.className='change-info change-short';
    bd.textContent=`${t('remainingBalance')}: $${diff.toFixed(2)} — ${getLang()==='ar'?'سيُسجَّل باسم العميل':'will be recorded under customer\'s name'}`;
  }
}

function confirmPayment() {
  const raw=document.getElementById('pay-method')?.value||t('cash');
  let method=raw;
  if (raw===t('cash'))       method='Cash';
  if (raw===t('debitCard'))  method='Debit card';
  if (raw===t('creditCard')) method='Credit card';
  if (raw===t('mobilePay'))  method='Mobile pay';

  let amountPaid=undefined, customerName='';
  if (method==='Cash') {
    const r=parseFloat(document.getElementById('cash-received')?.value);
    if (!isNaN(r)) amountPaid=r;
  } else if (method==='Debit card') {
    customerName=document.getElementById('debit-customer')?.value.trim()||'';
    const p=parseFloat(document.getElementById('debit-paid')?.value);
    if (!isNaN(p)) amountPaid=p;
    if (!customerName){showToast(t('customerNameRequired'));return;}
  }

  const tx=finaliseCart(method, amountPaid, customerName);
  closeModal();
  showToast(`${t('paymentConfirmed')} — $${tx.total.toFixed(2)}`);
  renderHistory();
  openReceiptPrint(tx);
}

/* ════════════════════════════════════════
   RECEIPT PRINT
════════════════════════════════════════ */
function openReceiptPrint(tx) {
  const mkt=getMarketName();
  const d=new Date(tx.date);
  const ds=d.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'});
  const ts=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const balance=tx.balance||0, paid=tx.paid!==undefined?tx.paid:tx.total, credit=tx.credit||0;
  const items=tx.items.map(i=>`<div class="receipt-line"><span>${i.name} ×${i.qty}</span><span>$${(i.price*i.qty).toFixed(2)}</span></div>`).join('');
  const txStr=JSON.stringify(tx).replace(/"/g,'&quot;');
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:420px">
        <h2><i class="ti ti-printer"></i> ${t('printReceipt')}</h2>
        <div class="print-choice-btns">
          <button class="print-choice-btn" onclick="doPrint('full','${txStr}')">
            <i class="ti ti-receipt"></i><span>${t('fullReceipt')}</span><small>${t('itemsTotals')}</small></button>
          <button class="print-choice-btn" onclick="doPrint('summary','${txStr}')">
            <i class="ti ti-file-text"></i><span>${t('summary')}</span><small>${t('totalsOnly')}</small></button>
          <button class="print-choice-btn" onclick="doPrint('items','${txStr}')">
            <i class="ti ti-list"></i><span>${t('itemsList')}</span><small>${t('itemsOnly')}</small></button>
        </div>
        <div class="receipt-preview">
          <div style="text-align:center;margin-bottom:10px">
            <strong style="font-size:16px">${mkt}</strong><br>
            <small>${ds} · ${ts} · ${t('ref')}: ${tx.id}</small>
          </div>
          <hr class="receipt-divider"/>
          ${items}<hr class="receipt-divider"/>
          <div class="receipt-line"><span>${t('subtotal')}</span><span>$${tx.subtotal.toFixed(2)}</span></div>
          <div class="receipt-line"><span>${t('tax')}</span><span>$${tx.tax.toFixed(2)}</span></div>
          <div class="receipt-line" style="font-weight:700"><span>${t('total')}</span><span>$${tx.total.toFixed(2)}</span></div>
          <div class="receipt-line"><span>${t('paid')}</span><span>$${paid.toFixed(2)}</span></div>
          ${balance>0?`<div class="receipt-line" style="color:var(--color-text-danger);font-weight:600"><span>${t('balanceOwed')}</span><span>$${balance.toFixed(2)}</span></div>`:''}
          ${credit>0?`<div class="receipt-line" style="color:var(--color-text-success);font-weight:600"><span>${t('creditSaved')}</span><span>$${credit.toFixed(2)}</span></div>`:''}
          ${tx.customerName?`<div class="receipt-line"><span>${t('customer')}</span><span>${tx.customerName}</span></div>`:''}
          <div class="receipt-line"><span>${t('method')}</span><span>${tx.method}</span></div>
          <hr class="receipt-divider"/>
          <div style="text-align:center;font-size:11px;color:var(--color-text-secondary)">${t('thankYou')}</div>
        </div>
        <div class="modal-actions"><button class="btn-sm" onclick="closeModal()">${t('close')}</button></div>
      </div>
    </div>`);
}
function doPrint(type,txRaw){
  const tx=typeof txRaw==='string'?JSON.parse(txRaw.replace(/&quot;/g,'"')):txRaw;
  const mkt=getMarketName();
  const d=new Date(tx.date);
  const ds=d.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'});
  const ts=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const paid=tx.paid!==undefined?tx.paid:tx.total, bal=tx.balance||0, cred=tx.credit||0;
  const hdr=`<div style="text-align:center;margin-bottom:12px"><strong style="font-size:18px">${mkt}</strong><br>${ds} · ${ts}<br><span style="font-size:11px;color:#888">Ref: ${tx.id}</span></div><hr style="border:none;border-top:1px dashed #ccc;margin:8px 0">`;
  const items=tx.items.map(i=>`<div style="display:flex;justify-content:space-between;padding:3px 0"><span>${i.name} ×${i.qty}</span><span>$${(i.price*i.qty).toFixed(2)}</span></div>`).join('');
  const totals=`<hr style="border:none;border-top:1px dashed #ccc;margin:8px 0">
    <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Subtotal</span><span>$${tx.subtotal.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Tax</span><span>$${tx.tax.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;font-weight:700;padding:4px 0"><span>Total</span><span>$${tx.total.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Paid</span><span>$${paid.toFixed(2)}</span></div>
    ${bal>0?`<div style="display:flex;justify-content:space-between;padding:3px 0;color:red;font-weight:600"><span>Balance owed</span><span>$${bal.toFixed(2)}</span></div>`:''}
    ${cred>0?`<div style="display:flex;justify-content:space-between;padding:3px 0;color:green;font-weight:600"><span>Credit</span><span>$${cred.toFixed(2)}</span></div>`:''}
    ${tx.customerName?`<div style="display:flex;justify-content:space-between;padding:3px 0"><span>Customer</span><span>${tx.customerName}</span></div>`:''}
    <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Method</span><span>${tx.method}</span></div>`;
  const body=type==='full'?hdr+items+totals+'<hr style="border:none;border-top:1px dashed #ccc;margin:8px 0"><div style="text-align:center;font-size:11px">Thank you! — Created by MG-Mobiles</div>'
    :type==='summary'?hdr+totals:hdr+items;
  const w=window.open('','_blank','width=380,height=620');
  w.document.write(`<!DOCTYPE html><html><head><title>Receipt ${tx.id}</title><style>body{font-family:monospace;font-size:13px;padding:20px;max-width:320px;margin:0 auto}</style></head><body>${body}</body></html>`);
  w.document.close(); w.focus(); w.print();
}

/* ════════════════════════════════════════
   DEBTORS LIST  (main overview)
════════════════════════════════════════ */
function openDebtors() {
  const list=getDebtors();
  const total=list.reduce((s,d)=>s+d.amount, 0);
  const isAr=getLang()==='ar';

  const rows = list.length
    ? list.map((d,i)=>`
        <tr>
          <td style="font-weight:600">
            <a href="#" onclick="openCustomerHistory('${d.name.replace(/'/g,"\\'")}');return false"
               style="color:var(--color-text-info);text-decoration:none">
              <i class="ti ti-user-circle" style="font-size:11px"></i> ${d.name}
            </a>
          </td>
          <td style="color:var(--color-text-danger);font-weight:700">$${d.amount.toFixed(2)}</td>
          <td style="font-size:11px;color:var(--color-text-tertiary)">${new Date(d.date).toLocaleDateString()}</td>
          <td style="white-space:nowrap">
            <button class="btn-sm" style="padding:2px 6px;font-size:11px" title="${isAr?'عرض السجل':'View history'}"
              onclick="openCustomerHistory('${d.name.replace(/'/g,"\\'")}')">
              <i class="ti ti-history"></i>
            </button>
            <button class="btn-sm btn-primary" style="padding:2px 8px;font-size:11px"
              onclick="openSettleDebtor(${i})">${t('settle')}</button>
          </td>
        </tr>`).join('')
    : `<tr><td colspan="4" style="color:var(--color-text-tertiary);text-align:center">${t('noDebts')}</td></tr>`;

  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="width:520px">
        <h2><i class="ti ti-users"></i> ${t('outstandingBalances')}</h2>
        ${list.length?`<p style="font-size:12px;color:var(--color-text-secondary);margin-bottom:.75rem">
          ${t('totalOwed')}: <strong style="color:var(--color-text-danger)">$${total.toFixed(2)}</strong>
          &nbsp;·&nbsp;
          <span style="font-size:11px;color:var(--color-text-tertiary)">
            ${isAr?'انقر على الاسم لعرض سجل الدفعات الكامل':'Click a name to see full payment history'}
          </span></p>`:''}
        <div class="table-wrap">
          <table>
            <thead><tr>
              <th>${isAr?'العميل':'Customer'}</th>
              <th>${t('owed')}</th>
              <th>${t('date')}</th>
              <th></th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button class="btn-sm btn-primary" onclick="closeModal()">${t('close')}</button>
        </div>
      </div>
    </div>`);
}

/* ════════════════════════════════════════
   CUSTOMER HISTORY  ← NEW
   Shows every purchase and every payment
   for a specific customer in one timeline.
════════════════════════════════════════ */
function openCustomerHistory(name) {
  const isAr   = getLang()==='ar';
  const debtor = getDebtors().find(d=>d.name.toLowerCase()===name.toLowerCase());
  const entries= getDebtorTxLogForCustomer(name);
  const owed   = debtor ? debtor.amount : 0;

  // Type labels + badge CSS class
  const typeInfo = {
    purchase:       { en:'🛒 Purchase',      ar:'🛒 شراء',       cls:'debt-type-purchase'    },
    manual_payment: { en:'💰 Payment',       ar:'💰 دفعة',       cls:'debt-type-payment'     },
    settled:        { en:'✅ Settled',        ar:'✅ سُدِّد',      cls:'debt-type-settled'     },
    overpayment:    { en:'💳 Overpayment',   ar:'💳 دفع زائد',   cls:'debt-type-overpayment' },
  };

  const rows = entries.length
    ? entries.map(e => {
        const info = typeInfo[e.type] || { en:e.type, ar:e.type, cls:'debt-type-purchase' };
        const lbl  = isAr ? info.ar : info.en;
        const d    = new Date(e.date);
        const when = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});

        let detail = '';
        if (e.type==='purchase') {
          detail = isAr
            ? `الإجمالي: <strong>$${(e.saleTotal||0).toFixed(2)}</strong> &nbsp;·&nbsp; مدفوع: <strong>$${(e.amountPaid||0).toFixed(2)}</strong> &nbsp;·&nbsp; دين جديد: <span style="color:var(--color-text-danger)">+$${(e.debtDelta||0).toFixed(2)}</span>`
            : `Total: <strong>$${(e.saleTotal||0).toFixed(2)}</strong> &nbsp;·&nbsp; Paid: <strong>$${(e.amountPaid||0).toFixed(2)}</strong> &nbsp;·&nbsp; Debt added: <span style="color:var(--color-text-danger)">+$${(e.debtDelta||0).toFixed(2)}</span>`;
        } else if (e.type==='manual_payment') {
          detail = isAr
            ? `مستلم: <strong style="color:var(--color-text-success)">$${(e.amountPaid||0).toFixed(2)}</strong>&nbsp;·&nbsp; متبقٍّ: <strong>$${(e.remaining||0).toFixed(2)}</strong>${e.note?' — '+e.note:''}`
            : `Received: <strong style="color:var(--color-text-success)">$${(e.amountPaid||0).toFixed(2)}</strong>&nbsp;·&nbsp; Remaining: <strong>$${(e.remaining||0).toFixed(2)}</strong>${e.note?' — '+e.note:''}`;
        } else if (e.type==='overpayment') {
          detail = isAr
            ? `مدفوع: <strong>$${(e.amountPaid||0).toFixed(2)}</strong> &nbsp;·&nbsp; متبقٍّ: <strong>$${(e.remaining||0).toFixed(2)}</strong>${e.note?' — '+e.note:''}`
            : `Paid: <strong>$${(e.amountPaid||0).toFixed(2)}</strong> &nbsp;·&nbsp; Remaining: <strong>$${(e.remaining||0).toFixed(2)}</strong>${e.note?' — '+e.note:''}`;
        } else {
          detail = e.note||'';
        }

        const refLink = e.txRef
          ? `<a href="#" onclick="closeModal();openTransactionDetail('${e.txRef}');return false"
               style="font-size:10px;color:var(--color-text-info)">${e.txRef}</a>`
          : '—';

        return `
          <tr class="debtor-history-table">
            <td style="white-space:nowrap;font-size:11px;color:var(--color-text-tertiary)">${when}</td>
            <td><span class="debt-type-badge ${info.cls}">${lbl}</span></td>
            <td>${detail}</td>
            <td>${refLink}</td>
          </tr>`;
      }).join('')
    : `<tr><td colspan="4" style="text-align:center;color:var(--color-text-tertiary);padding:1rem 0">
        ${isAr?'لا توجد سجلات لهذا العميل بعد':'No records for this customer yet'}</td></tr>`;

  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="width:min(90vw,680px)">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:.5rem;margin-bottom:.75rem">
          <div>
            <h2 style="margin:0"><i class="ti ti-user-circle"></i> ${name}</h2>
            <p style="font-size:12px;color:var(--color-text-secondary);margin:.3rem 0 0">
              ${isAr?'سجل كامل للمشتريات والدفعات':'Full purchase & payment history'}
            </p>
          </div>
          <div style="text-align:${isAr?'left':'right'}">
            <div style="font-size:11px;color:var(--color-text-tertiary)">${isAr?'الرصيد الحالي':'Current balance'}</div>
            <div style="font-size:20px;font-weight:700;color:${owed>0?'var(--color-text-danger)':'var(--color-text-success)'}">
              $${owed.toFixed(2)}
            </div>
          </div>
        </div>
        <div class="table-wrap" style="max-height:52vh;overflow-y:auto">
          <table>
            <thead><tr>
              <th>${isAr?'التاريخ':'Date'}</th>
              <th>${isAr?'النوع':'Type'}</th>
              <th>${isAr?'التفاصيل':'Details'}</th>
              <th>${isAr?'مرجع':'Ref'}</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="openDebtors()">${isAr?'رجوع':'← Back'}</button>
          ${owed>0?`<button class="btn-sm btn-primary" onclick="openSettleDebtorByName('${name.replace(/'/g,"\\'")}')">${t('settle')}</button>`:''}
        </div>
      </div>
    </div>`);
}

/* Helper to open settle from the history view */
function openSettleDebtorByName(name) {
  const idx = getDebtors().findIndex(d=>d.name.toLowerCase()===name.toLowerCase());
  if (idx === -1) return;
  openSettleDebtor(idx);
}

/* ════════════════════════════════════════
   SETTLE DEBTOR  (supports partial payments)
════════════════════════════════════════ */
function openSettleDebtor(index) {
  const d=getDebtors()[index]; if (!d) return;
  const isAr=getLang()==='ar';
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:400px">
        <h2><i class="ti ti-cash"></i> ${t('settleBalance')}</h2>
        <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:1rem">
          <strong>${d.name}</strong> ${t('owes')}
          <strong style="color:var(--color-text-danger)">$${d.amount.toFixed(2)}</strong>
        </p>
        <div class="form-group">
          <label for="settle-amount">${t('amountReceived')}</label>
          <input id="settle-amount" type="number" min="0" step="0.01"
            placeholder="${d.amount.toFixed(2)}"
            oninput="calcSettleChange(${d.amount.toFixed(4)})" />
        </div>
        <div id="settle-info" style="display:none" class="change-info"></div>
        <div class="form-group" style="margin-top:.5rem">
          <label for="settle-note">${isAr?'ملاحظة (اختياري)':'Note (optional)'}</label>
          <input id="settle-note" type="text" placeholder="${isAr?'مثال: دفع نقداً':'e.g. Paid cash'}" />
        </div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="openDebtors()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="confirmSettleDebtor(${index},${d.amount.toFixed(4)})">
            <i class="ti ti-check"></i> ${t('confirm')}
          </button>
        </div>
      </div>
    </div>`);
}

function calcSettleChange(owed) {
  const received=parseFloat(document.getElementById('settle-amount').value)||0;
  const si=document.getElementById('settle-info');
  si.style.display=received>0?'block':'none';
  const diff=received-owed;
  const isAr=getLang()==='ar';
  if (diff>0) {
    si.className='change-info change-ok';
    si.textContent=`${isAr?'دفع زائد — الفكة':'Overpaid — change'}: $${diff.toFixed(2)}`;
  } else if (diff===0) {
    si.className='change-info change-ok';
    si.textContent=isAr?'مبلغ مضبوط — سُدِّد بالكامل!':'Exact amount — fully settled!';
  } else {
    si.className='change-info change-short';
    si.textContent=`${isAr?'دفعة جزئية — متبقٍّ':'Partial payment — remaining'}: $${Math.abs(diff).toFixed(2)}`;
  }
}

function confirmSettleDebtor(index, owed) {
  const received=parseFloat(document.getElementById('settle-amount').value);
  const note=document.getElementById('settle-note')?.value.trim()||'';
  const isAr=getLang()==='ar';
  if (isNaN(received)||received<=0) { showToast(isAr?'أدخل المبلغ المستلم':'Enter amount received'); return; }

  const d=getDebtors()[index]; if (!d) return;
  const remaining=Math.max(0, owed-received);
  const change=Math.max(0, received-owed);

  // Always log this payment regardless of whether it fully settles the debt
  addDebtorTxEntry({
    date:         new Date().toISOString(),
    customerName: d.name,
    type:         remaining>0 ? 'manual_payment' : 'settled',
    amountPaid:   received,
    debtDelta:    -Math.min(received, owed),
    remaining,
    txRef:        '',
    note:         note || (change>0 ? `Change: $${change.toFixed(2)}` : remaining>0 ? 'Partial payment' : 'Fully settled'),
  });

  if (remaining > 0) {
    // Partial payment — keep debtor, update amount
    d.amount = remaining;
    persistDebtors();
    closeModal();
    showToast(isAr
      ? `دفعة $${received.toFixed(2)} مسجَّلة — متبقٍّ: $${remaining.toFixed(2)}`
      : `$${received.toFixed(2)} payment recorded — $${remaining.toFixed(2)} remaining`);
    // Reopen customer history so they can see the new entry
    setTimeout(() => openCustomerHistory(d.name), 150);
  } else {
    // Fully settled (or overpaid — give change)
    getDebtors().splice(index,1);
    persistDebtors();
    closeModal();
    showToast(change>0
      ? `${t('debtSettled')} ${d.name} — ${isAr?'الفكة':'change'}: $${change.toFixed(2)}`
      : `${t('debtSettled')} ${d.name}`);
    renderHistory();
  }
}

/* ════════════════════════════════════════
   SETTINGS
════════════════════════════════════════ */
function openSettings() {
  const cur=getMarketName();
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:400px">
        <h2><i class="ti ti-settings"></i> ${t('settings')}</h2>
        <div class="form-group">
          <label for="s-market">${t('marketName')}</label>
          <input id="s-market" type="text" value="${cur}" placeholder="${t('marketNamePlaceholder')}" />
        </div>
        <div class="form-group">
          <label>${getLang()==='ar'?'اللغة':'Language'}</label>
          <div style="display:flex;gap:8px">
            <button class="btn-sm ${getLang()==='en'?'btn-primary':''}" style="flex:1;justify-content:center"
              onclick="switchLang('en')">🇬🇧 English</button>
            <button class="btn-sm ${getLang()==='ar'?'btn-primary':''}" style="flex:1;justify-content:center"
              onclick="switchLang('ar')">🇸🇦 العربية</button>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="saveSettings()">
            <i class="ti ti-check"></i> ${t('saveSettings')}</button>
        </div>
      </div>
    </div>`);
}
function switchLang(l) { setLang(l); closeModal(); showToast(l==='ar'?'تم تغيير اللغة إلى العربية':'Language set to English'); }
function saveSettings() {
  const nm=document.getElementById('s-market')?.value.trim();
  if (nm) { setMarketName(nm); const lo=document.querySelector('.logo'); if(lo) lo.innerHTML=`<i class="ti ti-shopping-cart"></i> ${nm}`; }
  closeModal(); showToast(t('marketNameSaved'));
}

/* ════════════════════════════════════════
   PASSWORD
════════════════════════════════════════ */
function openPasswordSetup(onSuccess) {
  const has=!!getAdminHash();
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:360px">
        <h2><i class="ti ti-lock"></i> ${has?t('enterPassword'):t('createPassword')}</h2>
        ${!has?`<p style="font-size:12px;color:var(--color-text-secondary);margin-bottom:1rem">${t('firstTime')}</p>`:''}
        ${has?`<div class="form-group"><label for="pw-c">${t('currentPassword')}</label><input id="pw-c" type="password" /></div>`:''}
        ${!has?`<div class="form-group"><label for="pw-n">${t('newPassword')}</label><input id="pw-n" type="password" /></div>
          <div class="form-group"><label for="pw-cf">${t('confirmPassword')}</label><input id="pw-cf" type="password" /></div>`:''}
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="submitPassword(${has})">
            <i class="ti ti-check"></i> ${has?t('unlock'):t('setPassword')}</button>
        </div>
      </div>
    </div>`);
  window._pwCallback=onSuccess;
}
function submitPassword(has) {
  if (has) {
    checkPassword(document.getElementById('pw-c')?.value||'').then(ok=>{
      if (!ok){showToast(t('wrongPassword'));return;} closeModal(); window._pwCallback?.();
    });
  } else {
    const np=document.getElementById('pw-n')?.value||'';
    const cp=document.getElementById('pw-cf')?.value||'';
    if (!np){showToast(t('enterNewPassword'));return;}
    if (np!==cp){showToast(t('passwordsMismatch'));return;}
    setPassword(np).then(()=>{ closeModal(); showToast(t('passwordSet')); window._pwCallback?.(); });
  }
}
function openChangePassword() {
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:360px">
        <h2><i class="ti ti-lock"></i> ${t('changePassword')}</h2>
        <div class="form-group"><label for="cp-o">${t('currentPassword')}</label><input id="cp-o" type="password" /></div>
        <div class="form-group"><label for="cp-n">${t('newPassword')}</label><input id="cp-n" type="password" /></div>
        <div class="form-group"><label for="cp-c">${t('confirmNewPassword')}</label><input id="cp-c" type="password" /></div>
        <div class="modal-actions">
          <button class="btn-sm" onclick="closeModal()">${t('cancel')}</button>
          <button class="btn-sm btn-primary" onclick="submitChangePassword()">
            <i class="ti ti-check"></i> ${t('changePassword')}</button>
        </div>
      </div>
    </div>`);
}
function submitChangePassword() {
  const o=document.getElementById('cp-o')?.value||'';
  const n=document.getElementById('cp-n')?.value||'';
  const c=document.getElementById('cp-c')?.value||'';
  if (!n){showToast(t('enterNewPassword'));return;}
  if (n!==c){showToast(t('passwordsMismatch'));return;}
  checkPassword(o).then(ok=>{ if(!ok){showToast(t('wrongCurrentPassword'));return;}
    setPassword(n).then(()=>{closeModal();showToast(t('passwordChanged'));});});
}

/* ════════════════════════════════════════
   DELETE TX / STOCK LOG
════════════════════════════════════════ */
function requestDeleteTransaction(txId) {
  openPasswordSetup(()=>{
    if(!confirm(`${t('confirmDeleteTx')} ${txId}? ${t('cannotBeUndone')}`)) return;
    deleteTransaction(txId); renderHistory(); showToast(t('transactionDeleted'));
  });
}
function requestDeleteStockLog(entryId) {
  openPasswordSetup(()=>{
    if(!confirm(t('deleteStockLog'))) return;
    deleteStockLogEntry(entryId); renderStockHistory(); showToast(t('stockLogDeleted'));
  });
}

/* ════════════════════════════════════════
   TRANSACTION DETAIL
════════════════════════════════════════ */
function openTransactionDetail(txId) {
  const tx=getTransactions().find(t=>t.id===txId); if(!tx) return;
  const d=new Date(tx.date);
  const ds=d.toLocaleDateString(undefined,{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  const ts=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const paid=tx.paid!==undefined?tx.paid:tx.total, bal=tx.balance||0, cred=tx.credit||0;
  const rows=tx.items.map(i=>`<tr><td>${i.name}</td><td style="text-align:center">${i.qty}</td><td>$${i.price.toFixed(2)}</td><td style="font-weight:600">$${(i.price*i.qty).toFixed(2)}</td></tr>`).join('');
  const txStr=JSON.stringify(tx).replace(/"/g,'&quot;');
  const custLink=tx.customerName
    ? `<div class="receipt-line"><span>${t('customer')}</span>
        <span><a href="#" onclick="closeModal();openCustomerHistory('${tx.customerName.replace(/'/g,"\\'")}');return false"
          style="color:var(--color-text-info)">${tx.customerName} <i class="ti ti-history" style="font-size:10px"></i></a></span></div>`
    : '';
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="width:500px">
        <h2><i class="ti ti-receipt"></i> ${tx.id}</h2>
        <p style="font-size:12px;color:var(--color-text-secondary);margin-bottom:1rem">${ds} · ${ts} · ${tx.method}</p>
        <table><thead><tr><th>${t('product')}</th><th style="text-align:center">Qty</th><th>${getLang()==='ar'?'سعر الوحدة':'Unit'}</th><th>${t('total')}</th></tr></thead>
        <tbody>${rows}</tbody></table>
        <hr class="receipt-divider" style="margin:12px 0"/>
        <div class="receipt-line"><span>${t('subtotal')}</span><span>$${tx.subtotal.toFixed(2)}</span></div>
        <div class="receipt-line"><span>${t('tax')}</span><span>$${tx.tax.toFixed(2)}</span></div>
        <div class="receipt-line" style="font-weight:700;font-size:15px"><span>${t('total')}</span><span>$${tx.total.toFixed(2)}</span></div>
        <div class="receipt-line"><span>${t('paid')}</span><span>$${paid.toFixed(2)}</span></div>
        ${bal>0?`<div class="receipt-line" style="color:var(--color-text-danger);font-weight:600"><span>${t('balanceOwed')}</span><span>$${bal.toFixed(2)}</span></div>`:''}
        ${cred>0?`<div class="receipt-line" style="color:var(--color-text-success);font-weight:600"><span>${t('creditSaved')}</span><span>$${cred.toFixed(2)}</span></div>`:''}
        ${custLink}
        <div class="modal-actions">
          <button class="btn-sm btn-danger" onclick="closeModal();requestDeleteTransaction('${txId}')">
            <i class="ti ti-trash"></i> ${t('deleteTransaction')}</button>
          <button class="btn-sm" onclick="closeModal()">${t('close')}</button>
          <button class="btn-sm btn-primary" onclick="closeModal();doPrint('full','${txStr}')">
            <i class="ti ti-printer"></i> ${t('print')}</button>
        </div>
      </div>
    </div>`);
}

/* ════════════════════════════════════════
   STOCK LOG DETAIL
════════════════════════════════════════ */
function openStockLogDetail(entryId) {
  const e=getStockLog().find(x=>x.id===entryId); if(!e) return;
  const d=new Date(e.date);
  const ds=d.toLocaleDateString(undefined,{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  const ts=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const qc=e.qty>0?'var(--color-text-success)':'var(--color-text-danger)';
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:420px">
        <h2><i class="ti ti-package"></i> ${t('stockLogEntry')}</h2>
        <p style="font-size:12px;color:var(--color-text-secondary);margin-bottom:1rem">${ds} · ${ts}</p>
        <div class="receipt-line"><span>${t('productLabel')}</span><span><strong>${e.productName}</strong></span></div>
        <div class="receipt-line"><span>${t('actionLabel')}</span><span>${e.type}</span></div>
        <div class="receipt-line"><span>${t('reasonLabel')}</span><span>${e.reason}</span></div>
        <div class="receipt-line"><span>${t('before')}</span><span>${e.before} ${t('units')}</span></div>
        <div class="receipt-line"><span>${t('change')}</span><span style="color:${qc};font-weight:600">${e.qty>0?'+':''}${e.qty}</span></div>
        <div class="receipt-line"><span>${t('after')}</span><span><strong>${e.after} ${t('units')}</strong></span></div>
        ${e.note?`<div class="receipt-line"><span>${t('note')}</span><span>${e.note}</span></div>`:''}
        <div class="modal-actions">
          <button class="btn-sm btn-danger" onclick="closeModal();requestDeleteStockLog('${entryId}')">
            <i class="ti ti-trash"></i> ${t('deleteTransaction')}</button>
          <button class="btn-sm btn-primary" onclick="closeModal()">${t('close')}</button>
        </div>
      </div>
    </div>`);
}

/* ════════════════════════════════════════
   MANAGE STOCK REASONS
════════════════════════════════════════ */
function openManageReasons() {
  const custom=getStockReasons();
  const rows=custom.length
    ? custom.map((r,i)=>`<tr><td>${r}</td><td>
        <button class="btn-sm btn-danger" style="padding:2px 8px;font-size:11px" onclick="deleteCustomReason(${i})">
          <i class="ti ti-trash"></i></button></td></tr>`).join('')
    : `<tr><td colspan="2" style="color:var(--color-text-tertiary)">${t('noCustomReasons')}</td></tr>`;
  showModal(`
    <div class="modal-overlay">
      <div class="modal" onclick="event.stopPropagation()" style="max-width:420px">
        <h2><i class="ti ti-list-check"></i> ${t('manageReasons')}</h2>
        <p style="font-size:12px;color:var(--color-text-secondary);margin-bottom:.75rem">${t('builtInReasons')}</p>
        <div class="form-row" style="align-items:flex-end;margin-bottom:.75rem">
          <div class="form-group" style="margin-bottom:0"><label for="nri">${t('newReason')}</label>
            <input id="nri" type="text" placeholder="${t('reasonPlaceholder')}"
              onkeydown="if(event.key==='Enter') saveCustomReason()" /></div>
          <button class="btn-sm btn-primary" style="white-space:nowrap" onclick="saveCustomReason()">
            <i class="ti ti-plus"></i> ${t('add')}</button>
        </div>
        <div class="table-wrap">
          <table><thead><tr><th>${t('customReason')}</th><th></th></tr></thead>
          <tbody>${rows}</tbody></table>
        </div>
        <div class="modal-actions"><button class="btn-sm btn-primary" onclick="closeModal()">${t('done')}</button></div>
      </div>
    </div>`);
}
function saveCustomReason(){
  const v=document.getElementById('nri')?.value.trim();
  if(!v){showToast(t('enterReasonNamePrompt'));return;}
  if(getAllReasons().includes(v)){showToast(t('reasonExists'));return;}
  addStockReason(v); showToast(`"${v}" ${t('added')}`); openManageReasons();
}
function deleteCustomReason(i){
  const r=getStockReasons()[i]; if(!r) return;
  if(!confirm(`${t('removeReason')} "${r}"?`)) return;
  removeStockReason(r); openManageReasons();
}
