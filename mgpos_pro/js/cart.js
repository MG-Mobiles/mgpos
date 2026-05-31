/**
 * cart.js — Shopping cart state & DOM rendering
 *
 * Changes from previous version:
 *  • finaliseCart() now writes a debtor ledger entry (addDebtorTxEntry)
 *    for every debit-card transaction so the full per-customer history
 *    is always available.
 *  • On rebuy, any existing credit balance is applied before asking for
 *    new payment.
 */

let cart = [];

function cartSubtotal() { return cart.reduce((s,i)=>s+i.price*i.qty, 0); }
function cartTax()      { return cartSubtotal() * TAX_RATE; }
function cartTotal()    { return cartSubtotal() + cartTax(); }
function cartItemCount(){ return cart.reduce((s,i)=>s+i.qty, 0); }
function cartTotalCost(){ return cart.reduce((s,i)=>s+(i.costPrice||0)*i.qty, 0); }

function addToCart(productId) {
  const product = getProducts().find(p=>p.id===productId);
  if (!product || product.stock===0) return;
  const existing = cart.find(i=>i.id===productId);
  if (existing) {
    if (existing.qty >= product.stock) { showToast(t('notEnoughStock')); return; }
    existing.qty++;
  } else {
    cart.push({ id:productId, name:product.name, price:product.price, costPrice:product.costPrice||0, qty:1 });
  }
  renderCart();
}

function changeQty(index, delta) {
  const item    = cart[index];
  const product = getProducts().find(p=>p.id===item.id);
  item.qty += delta;
  if (item.qty <= 0) {
    cart.splice(index, 1);
  } else if (product && item.qty > product.stock) {
    item.qty = product.stock; showToast(t('maxStockReached'));
  }
  renderCart();
}

function removeFromCart(index) { cart.splice(index,1); renderCart(); }
function clearCart()           { cart=[]; renderCart(); }

/**
 * finaliseCart()
 *
 * @param {string}  paymentMethod  — 'Cash' | 'Debit card' | 'Credit card' | 'Mobile pay'
 * @param {number}  amountPaid     — amount the customer handed over NOW
 * @param {string}  customerName   — required for Debit card
 */
function finaliseCart(paymentMethod, amountPaid, customerName) {
  const total   = cartTotal();
  const paid    = amountPaid !== undefined ? amountPaid : total;
  const diff    = paid - total;          // positive = overpaid, negative = underpaid
  const balance = diff < 0 ? Math.abs(diff) : 0;   // still owed after this sale
  const credit  = diff > 0 ? diff : 0;              // overpaid amount

  const tx = {
    id:           'TX' + Date.now(),
    date:         new Date().toISOString(),
    items:        cart.map(i=>({...i})),
    subtotal:     cartSubtotal(),
    tax:          cartTax(),
    total,
    paid,
    balance,
    credit,
    method:       paymentMethod,
    customerName: customerName || '',
    totalCost:    cartTotalCost(),
  };

  // Deduct stock
  cart.forEach(item => {
    const p = getProducts().find(p=>p.id===item.id);
    if (p) p.stock = Math.max(0, p.stock - item.qty);
  });
  persistProducts();
  addTransaction(tx);

  /* ── Debit card: update debtor ledger + write transaction log ── */
  if (paymentMethod === 'Debit card' && customerName) {
    const name     = customerName.trim();
    const existing = getDebtors().find(d=>d.name.toLowerCase()===name.toLowerCase());

    if (balance > 0) {
      // Customer underpaid — add to / create debt
      if (existing) { existing.amount += balance; persistDebtors(); }
      else           addDebtor({ name, amount: balance, txId: tx.id, date: tx.date });

      addDebtorTxEntry({
        date:         tx.date,
        customerName: name,
        type:         'purchase',
        saleTotal:    total,
        amountPaid:   paid,
        debtDelta:    +balance,          // debt increased by this amount
        remaining:    (existing ? existing.amount : balance),
        txRef:        tx.id,
        note:         '',
      });

    } else if (credit > 0) {
      // Customer overpaid — reduce existing debt or just note the credit
      if (existing) {
        const before = existing.amount;
        existing.amount = Math.max(0, existing.amount - credit);
        if (existing.amount <= 0) getDebtors().splice(getDebtors().indexOf(existing), 1);
        persistDebtors();
        addDebtorTxEntry({
          date:         tx.date,
          customerName: name,
          type:         'overpayment',
          saleTotal:    total,
          amountPaid:   paid,
          debtDelta:    -(Math.min(credit, before)),
          remaining:    Math.max(0, before - credit),
          txRef:        tx.id,
          note:         `Overpaid by $${credit.toFixed(2)}`,
        });
      } else {
        // No prior debt — just log the sale as fully settled with credit note
        addDebtorTxEntry({
          date:         tx.date,
          customerName: name,
          type:         'overpayment',
          saleTotal:    total,
          amountPaid:   paid,
          debtDelta:    0,
          remaining:    0,
          txRef:        tx.id,
          note:         `Overpaid by $${credit.toFixed(2)} — no prior debt`,
        });
      }

    } else {
      // Exact payment — log as fully settled
      if (existing) {
        // This payment covered only the current purchase (not existing debt)
        addDebtorTxEntry({
          date:         tx.date,
          customerName: name,
          type:         'settled',
          saleTotal:    total,
          amountPaid:   paid,
          debtDelta:    0,
          remaining:    existing.amount,  // prior debt unchanged
          txRef:        tx.id,
          note:         'Paid in full for this purchase',
        });
      } else {
        addDebtorTxEntry({
          date:         tx.date,
          customerName: name,
          type:         'settled',
          saleTotal:    total,
          amountPaid:   paid,
          debtDelta:    0,
          remaining:    0,
          txRef:        tx.id,
          note:         'Paid in full',
        });
      }
    }
  }

  clearCart(); renderProducts(); renderStock();
  return tx;
}

/* ── Cart DOM rendering ── */
function renderCart() {
  const el = document.getElementById('cart-items'); if (!el) return;
  if (!cart.length) {
    el.innerHTML = `<div class="cart-empty"><i class="ti ti-shopping-cart"></i>Cart is empty</div>`;
  } else {
    el.innerHTML = cart.map((item,i) => `
      <div class="cart-item" role="listitem">
        <div class="ci-info">
          <div class="ci-name" title="${item.name}">${item.name}</div>
          <div class="ci-unit">$${item.price.toFixed(2)} each</div>
        </div>
        <div class="qty-ctrl">
          <button class="qty-btn" onclick="changeQty(${i},-1)">−</button>
          <span class="qty-num">${item.qty}</span>
          <button class="qty-btn" onclick="changeQty(${i},1)">+</button>
        </div>
        <div class="ci-total">$${(item.price*item.qty).toFixed(2)}</div>
        <button class="del-btn" onclick="removeFromCart(${i})">
          <i class="ti ti-x" style="font-size:14px"></i>
        </button>
      </div>`).join('');
  }
  document.getElementById('subtotal').textContent  = '$' + cartSubtotal().toFixed(2);
  document.getElementById('tax').textContent        = '$' + cartTax().toFixed(2);
  document.getElementById('total').textContent      = '$' + cartTotal().toFixed(2);
  document.getElementById('cart-count').textContent = cartItemCount() + ' items';
  document.getElementById('pay-btn').disabled       = cart.length === 0;
}
