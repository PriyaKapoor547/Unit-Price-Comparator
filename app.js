/* ============================================================
   Unit Price Comparator – app.js
   All logic: normalization, comparison, localStorage, UI
   ============================================================ */

'use strict';

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const MIN_PRODUCTS = 2;
const MAX_PRODUCTS = 5;
const LS_KEY = 'upc_history';

/**
 * Normalization factors: every unit is converted to its base unit.
 *   Weight  → grams   (base: g)
 *   Volume  → ml      (base: ml)
 *   Count   → piece   (base: piece)
 *
 * normalizedLabel: what we display as the per-unit label.
 * group: used to detect incompatible comparisons.
 */
const UNIT_META = {
  kg:    { factor: 1000,  base: 'g',     normalizedLabel: 'per 100 g',  groupFactor: 100, group: 'weight' },
  g:     { factor: 1,     base: 'g',     normalizedLabel: 'per 100 g',  groupFactor: 100, group: 'weight' },
  litre: { factor: 1000,  base: 'ml',    normalizedLabel: 'per 100 ml', groupFactor: 100, group: 'volume' },
  ml:    { factor: 1,     base: 'ml',    normalizedLabel: 'per 100 ml', groupFactor: 100, group: 'volume' },
  piece: { factor: 1,     base: 'piece', normalizedLabel: 'per piece',  groupFactor: 1,   group: 'count'  },
};

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────
let products = [];   // array of { id, name, price, qty, unit }
let nextId = 1;

// ─────────────────────────────────────────────
// BOOT
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Wire buttons
  document.getElementById('btnAdd').addEventListener('click', addProduct);
  document.getElementById('btnCompare').addEventListener('click', handleCompare);
  document.getElementById('btnReset').addEventListener('click', handleReset);
  document.getElementById('btnHistory').addEventListener('click', showHistory);
  document.getElementById('btnClearHistory').addEventListener('click', clearHistory);
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  });

  // Start with 2 empty cards
  addProduct();
  addProduct();
  updateAddButton();
});

// ─────────────────────────────────────────────
// PRODUCT STATE MANAGEMENT
// ─────────────────────────────────────────────
function addProduct() {
  if (products.length >= MAX_PRODUCTS) return;
  const id = nextId++;
  products.push({ id, name: '', price: '', qty: '', unit: 'kg' });
  renderCards();
  updateAddButton();
}

function removeProduct(id) {
  if (products.length <= MIN_PRODUCTS) return;
  products = products.filter(p => p.id !== id);
  renderCards();
  updateAddButton();
  hideResults();
}

function updateField(id, field, value) {
  const p = products.find(p => p.id === id);
  if (p) p[field] = value;
}

// ─────────────────────────────────────────────
// RENDER CARDS
// ─────────────────────────────────────────────
function renderCards() {
  const section = document.getElementById('cardsSection');
  section.innerHTML = '';

  products.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.id = p.id;

    card.innerHTML = `
      <div class="card-header">
        <span class="card-num">Product ${idx + 1}</span>
        ${products.length > MIN_PRODUCTS
          ? `<button class="btn-remove" title="Remove product" data-id="${p.id}">✕</button>`
          : ''}
      </div>

      <div class="form-group">
        <label class="form-label" for="name_${p.id}">Product Name</label>
        <input
          class="form-input" id="name_${p.id}" type="text"
          placeholder="e.g. Tata Salt 1kg" maxlength="60"
          value="${escHtml(p.name)}" autocomplete="off"
        />
      </div>

      <div class="form-group">
        <label class="form-label" for="price_${p.id}">Price (₹)</label>
        <input
          class="form-input" id="price_${p.id}" type="number"
          placeholder="e.g. 25" min="0.01" step="0.01"
          value="${p.price}"
        />
      </div>

      <div class="form-group">
        <label class="form-label">Quantity &amp; Unit</label>
        <div class="qty-unit-row">
          <input
            class="form-input" id="qty_${p.id}" type="number"
            placeholder="e.g. 1" min="0.001" step="any"
            value="${p.qty}"
          />
          <div class="form-select-wrap">
            <select class="form-select" id="unit_${p.id}">
              <option value="kg"    ${p.unit==='kg'    ? 'selected':''}>kg</option>
              <option value="g"     ${p.unit==='g'     ? 'selected':''}>g</option>
              <option value="litre" ${p.unit==='litre' ? 'selected':''}>litre</option>
              <option value="ml"    ${p.unit==='ml'    ? 'selected':''}>ml</option>
              <option value="piece" ${p.unit==='piece' ? 'selected':''}>piece</option>
            </select>
          </div>
        </div>
      </div>
    `;

    // Events
    card.querySelector(`#name_${p.id}`).addEventListener('input', (e) => {
      updateField(p.id, 'name', e.target.value.trim());
      clearFieldError(e.target);
    });
    card.querySelector(`#price_${p.id}`).addEventListener('input', (e) => {
      updateField(p.id, 'price', e.target.value);
      clearFieldError(e.target);
    });
    card.querySelector(`#qty_${p.id}`).addEventListener('input', (e) => {
      updateField(p.id, 'qty', e.target.value);
      clearFieldError(e.target);
    });
    card.querySelector(`#unit_${p.id}`).addEventListener('change', (e) => {
      updateField(p.id, 'unit', e.target.value);
    });

    const removeBtn = card.querySelector('.btn-remove');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => removeProduct(p.id));
    }

    section.appendChild(card);
  });
}

function updateAddButton() {
  const btn  = document.getElementById('btnAdd');
  const hint = document.getElementById('addHint');
  const remaining = MAX_PRODUCTS - products.length;
  if (remaining <= 0) {
    btn.disabled = true;
    hint.textContent = 'Maximum 5 products reached.';
  } else {
    btn.disabled = false;
    hint.textContent = `You can add ${remaining} more product${remaining > 1 ? 's' : ''}.`;
  }
}

// ─────────────────────────────────────────────
// NORMALIZATION ENGINE
// ─────────────────────────────────────────────
/**
 * normalizePrice(price, qty, unit) → price per normalizedLabel
 *
 * Formula:
 *   baseQty = qty × factor            (convert to base unit)
 *   pricePerBase = price / baseQty    (₹ per 1 base unit)
 *   normalized = pricePerBase × groupFactor  (₹ per 100g / 100ml / 1 piece)
 *
 * Examples:
 *   ₹25 / 1 kg  →  25 / (1×1000) × 100  = ₹2.50 per 100g
 *   ₹18 / 500g  →  18 / (500×1)  × 100  = ₹3.60 per 100g
 *   ₹40 / 1 litre → 40 / 1000 × 100     = ₹4.00 per 100ml
 *   ₹12 / 200ml → 12 / 200 × 100        = ₹6.00 per 100ml
 *   ₹5  / 1 piece → 5 / 1 × 1           = ₹5.00 per piece
 */
function normalizePrice(price, qty, unit) {
  const meta     = UNIT_META[unit];
  const baseQty  = qty * meta.factor;           // total base units purchased
  const perBase  = price / baseQty;             // ₹ per 1 base unit
  const normalized = perBase * meta.groupFactor; // ₹ per groupFactor base units
  return {
    value: normalized,
    label: meta.normalizedLabel,
    group: meta.group,
  };
}

// ─────────────────────────────────────────────
// VALIDATION
// ─────────────────────────────────────────────
function validate() {
  let valid = true;
  let msg = '';
  const groups = new Set();

  // Collect current values from DOM (ensures up-to-date)
  products.forEach(p => {
    const nameEl  = document.getElementById(`name_${p.id}`);
    const priceEl = document.getElementById(`price_${p.id}`);
    const qtyEl   = document.getElementById(`qty_${p.id}`);
    const unitEl  = document.getElementById(`unit_${p.id}`);

    p.name  = nameEl.value.trim();
    p.price = priceEl.value;
    p.qty   = qtyEl.value;
    p.unit  = unitEl.value;

    // Name
    if (!p.name) {
      markError(nameEl, 'Required');
      valid = false;
    } else if (p.name.length > 60) {
      markError(nameEl, 'Too long');
      valid = false;
    } else {
      clearFieldError(nameEl);
    }

    // Price
    const priceNum = parseFloat(p.price);
    if (!p.price || isNaN(priceNum) || priceNum <= 0) {
      markError(priceEl, 'Enter a positive price');
      valid = false;
    } else {
      clearFieldError(priceEl);
    }

    // Qty
    const qtyNum = parseFloat(p.qty);
    if (!p.qty || isNaN(qtyNum) || qtyNum <= 0) {
      markError(qtyEl, 'Enter a positive quantity');
      valid = false;
    } else {
      clearFieldError(qtyEl);
    }

    groups.add(UNIT_META[p.unit].group);
  });

  if (!valid) {
    msg = 'Please fix the highlighted fields before comparing.';
    setValidationMsg(msg);
    return false;
  }

  // Warn about mixed unit groups (weight + volume, etc.)
  if (groups.size > 1) {
    msg = '⚠️ You are mixing unit types (e.g. weight and volume). Prices will be normalized within each group separately — make sure this is intentional.';
    setValidationMsg(msg, 'warn');
    // Still allow comparison
  } else {
    setValidationMsg('');
  }

  return true;
}

function markError(el, tip) {
  el.classList.add('error');
  el.title = tip;
}
function clearFieldError(el) {
  el.classList.remove('error');
  el.title = '';
}
function setValidationMsg(msg, type = 'error') {
  const el = document.getElementById('validationMsg');
  el.textContent = msg;
  el.style.color = type === 'warn' ? 'var(--warn)' : 'var(--danger)';
}

// ─────────────────────────────────────────────
// COMPARE
// ─────────────────────────────────────────────
function handleCompare() {
  hideResults();
  if (!validate()) return;

  // Build result rows
  const rows = products.map(p => {
    const price  = parseFloat(p.price);
    const qty    = parseFloat(p.qty);
    const norm   = normalizePrice(price, qty, p.unit);
    return {
      id:         p.id,
      name:       p.name,
      price,
      qty,
      unit:       p.unit,
      normValue:  norm.value,
      normLabel:  norm.label,
      group:      norm.group,
    };
  });

  // Sort a copy by normValue ascending (best = lowest price per unit)
  const sorted = [...rows].sort((a, b) => a.normValue - b.normValue);
  const bestId = sorted[0].id;

  // Assign rank tags
  rows.forEach(r => {
    const rank = sorted.findIndex(s => s.id === r.id);
    r.rank = rank; // 0 = best
  });

  renderResults(rows, bestId, sorted);
  saveToHistory(rows, bestId);
}

// ─────────────────────────────────────────────
// RENDER RESULTS
// ─────────────────────────────────────────────
function renderResults(rows, bestId, sorted) {
  const best = rows.find(r => r.id === bestId);
  const worst = sorted[sorted.length - 1];

  // Banner
  document.getElementById('resultBanner').innerHTML =
    `🏆 Best value: <strong>${escHtml(best.name)}</strong> — ₹${fmt(best.normValue)} ${best.normLabel}`;

  // Table body
  const tbody = document.getElementById('compareBody');
  tbody.innerHTML = '';

  rows.forEach((r, idx) => {
    const isBest = r.id === bestId;
    const tr = document.createElement('tr');
    if (isBest) tr.className = 'row-best';

    const badge = getBadge(r.rank, sorted.length);

    // Savings vs worst (only meaningful when >2 products and same group)
    let savingsNote = '';
    if (isBest && sorted.length >= 2 && rows.every(x => x.group === r.group)) {
      const saving = ((worst.normValue - best.normValue) / worst.normValue * 100).toFixed(1);
      savingsNote = `<br/><span style="font-size:.75rem;color:var(--success)">saves ${saving}% vs most expensive</span>`;
    }

    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td><strong>${escHtml(r.name)}</strong>${savingsNote}</td>
      <td>₹${fmt(r.price)}</td>
      <td>${fmt(r.qty)} ${r.unit}</td>
      <td>${r.normLabel}</td>
      <td class="td-price-unit ${isBest ? 'td-price-unit' : ''}">₹${fmt(r.normValue)}</td>
      <td>${badge}</td>
    `;
    tbody.appendChild(tr);
  });

  // Savings callout
  const calloutEl = document.getElementById('savingsCallout');
  if (sorted.length >= 2 && rows.every(x => x.group === rows[0].group)) {
    const savePct = ((worst.normValue - best.normValue) / worst.normValue * 100).toFixed(1);
    const saveAmt = (worst.normValue - best.normValue).toFixed(2);
    calloutEl.innerHTML =
      `💡 Choosing <strong>${escHtml(best.name)}</strong> saves you ` +
      `₹${saveAmt} ${best.normLabel} compared to <strong>${escHtml(worst.name)}</strong> — that's <strong>${savePct}%</strong> cheaper.`;
    calloutEl.hidden = false;
  } else {
    calloutEl.hidden = true;
  }

  document.getElementById('resultsSection').hidden = false;
  document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getBadge(rank, total) {
  if (rank === 0) return `<span class="badge badge-best">🏆 Best</span>`;
  if (rank === total - 1 && total > 1) return `<span class="badge badge-high">💸 Expensive</span>`;
  return `<span class="badge badge-good">👍 Good</span>`;
}

function hideResults() {
  document.getElementById('resultsSection').hidden = true;
}

// ─────────────────────────────────────────────
// RESET
// ─────────────────────────────────────────────
function handleReset() {
  products = [];
  nextId = 1;
  addProduct();
  addProduct();
  setValidationMsg('');
  hideResults();
  showToast('Reset complete.');
}

// ─────────────────────────────────────────────
// LOCAL STORAGE — HISTORY
// ─────────────────────────────────────────────
function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveToHistory(rows, bestId) {
  const history = loadHistory();
  const entry = {
    ts: Date.now(),
    rows: rows.map(r => ({
      name: r.name,
      price: r.price,
      qty: r.qty,
      unit: r.unit,
      normValue: r.normValue,
      normLabel: r.normLabel,
      isBest: r.id === bestId,
    })),
  };
  history.unshift(entry);          // newest first
  // Keep last 20 comparisons
  if (history.length > 20) history.length = 20;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(history));
  } catch {
    // localStorage full or unavailable — fail silently
  }
}

function showHistory() {
  const history = loadHistory();
  const body = document.getElementById('modalBody');

  if (!history.length) {
    body.innerHTML = '<p class="history-empty">No comparison history yet. Run a comparison first!</p>';
  } else {
    body.innerHTML = history.map((entry, i) => {
      const date = new Date(entry.ts).toLocaleString();
      const rows = entry.rows.map(r => `
        <tr>
          <td class="${r.isBest ? 'history-best-cell' : ''}">${escHtml(r.name)}${r.isBest ? ' 🏆' : ''}</td>
          <td>₹${fmt(r.price)} / ${fmt(r.qty)} ${r.unit}</td>
          <td class="${r.isBest ? 'history-best-cell' : ''}">₹${fmt(r.normValue)} ${r.normLabel}</td>
        </tr>
      `).join('');
      return `
        <div class="history-entry">
          <div class="history-entry-header">
            <span>#${history.length - i} — ${date}</span>
          </div>
          <div class="history-entry-body">
            <table class="history-mini-table">
              <thead><tr><th>Product</th><th>Price / Qty</th><th>Unit Price</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('modalOverlay').hidden = false;
}

function closeModal() {
  document.getElementById('modalOverlay').hidden = true;
}

function clearHistory() {
  localStorage.removeItem(LS_KEY);
  showToast('History cleared.');
}

// ─────────────────────────────────────────────
// TOAST
// ─────────────────────────────────────────────
let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// ─────────────────────────────────────────────
// UTILITIES
// ─────────────────────────────────────────────
/** Format a number: up to 4 decimal places, no trailing zeros. */
function fmt(n) {
  if (n === undefined || n === null || isNaN(n)) return '—';
  const rounded = parseFloat(n.toFixed(4));
  return rounded.toLocaleString('en-IN', { maximumFractionDigits: 4 });
}

/** HTML-escape a string to prevent XSS from user input. */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
