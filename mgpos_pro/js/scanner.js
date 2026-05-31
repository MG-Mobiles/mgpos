/**
 * scanner.js — Barcode scanner driver
 *
 * Most USB/Bluetooth barcode scanners act as HID keyboard devices.
 * They type the barcode digits very fast (< 50ms between chars) and
 * end with an Enter keypress. This driver intercepts that pattern,
 * differentiates scanner input from normal typing, and routes the
 * code to the active search bar or the active modal input.
 *
 * A visible scanner-status indicator in the header provides user feedback.
 */

(function () {
  'use strict';

  const SCAN_SPEED_THRESHOLD = 60;  // ms — inter-keystroke gap below this = scanner
  const MIN_BARCODE_LENGTH   = 3;   // minimum chars to treat as a barcode

  let buffer    = '';
  let lastTime  = 0;
  let scanTimer = null;

  function handleScanComplete(code) {
    if (!code || code.length < MIN_BARCODE_LENGTH) return;

    // 1. If an active modal has a barcode/scanner input, send there
    const modalBarcodeInput = document.querySelector('.modal-overlay #f-barcode, .modal-overlay #batch-scan-input');
    if (modalBarcodeInput && document.activeElement !== modalBarcodeInput) {
      modalBarcodeInput.value = code;
      modalBarcodeInput.dispatchEvent(new Event('input', { bubbles: true }));
      flashScannerIndicator(code);
      return;
    }

    // 2. Batch import modal row — fill in next empty barcode/name field
    const batchInputs = document.querySelectorAll('.batch-name-input');
    if (batchInputs.length) {
      // Find last focused or first empty
      for (const inp of batchInputs) {
        if (!inp.value) {
          inp.value = code;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          inp.focus();
          flashScannerIndicator(code);
          return;
        }
      }
      // All rows filled — add new row then fill
      if (typeof addBatchRow === 'function') {
        addBatchRow(code);
        flashScannerIndicator(code);
        return;
      }
    }

    // 3. Otherwise — route to product search (sell tab)
    const searchInput = document.getElementById('product-search');
    if (searchInput) {
      searchInput.value = code;
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      flashScannerIndicator(code);

      // If exactly one product matches, auto-add to cart
      const matches = getProducts().filter(p => p.barcode === code);
      if (matches.length === 1) {
        addToCart(matches[0].id);
        setTimeout(() => { searchInput.value = ''; renderProducts(); }, 300);
      }
    }
  }

  function flashScannerIndicator(code) {
    const el = document.getElementById('scanner-indicator');
    if (!el) return;
    el.textContent = '📷 ' + code;
    el.classList.add('scanner-flash');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.textContent = '📷';
      el.classList.remove('scanner-flash');
    }, 1500);
  }

  document.addEventListener('keydown', function (e) {
    // Ignore if user is actively typing in a regular input (gap > threshold)
    const now  = Date.now();
    const gap  = now - lastTime;
    lastTime   = now;

    // Only intercept printable chars and Enter
    if (e.key.length !== 1 && e.key !== 'Enter') {
      // Clear buffer on Escape or Tab
      if (e.key === 'Escape' || e.key === 'Tab') buffer = '';
      return;
    }

    // If the focused element is a text input and typing is slow → normal typing
    const focused = document.activeElement;
    const isTextInput = focused && (
      focused.tagName === 'INPUT' || focused.tagName === 'TEXTAREA'
    );

    if (isTextInput && gap > SCAN_SPEED_THRESHOLD && buffer.length === 0) {
      // Normal typing into input — don't intercept
      return;
    }

    if (e.key === 'Enter') {
      clearTimeout(scanTimer);
      if (buffer.length >= MIN_BARCODE_LENGTH) {
        const code = buffer;
        buffer = '';
        handleScanComplete(code);
      } else {
        buffer = '';
      }
      return;
    }

    buffer += e.key;

    clearTimeout(scanTimer);
    // Auto-flush if no more chars arrive within 200ms
    scanTimer = setTimeout(() => {
      if (buffer.length >= MIN_BARCODE_LENGTH) {
        handleScanComplete(buffer);
      }
      buffer = '';
    }, 200);
  });

})();
