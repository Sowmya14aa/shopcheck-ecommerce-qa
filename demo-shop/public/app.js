/**
 * ShopCheck Demo Shop - Shared Client Logic
 *
 * Uses plain browser JavaScript (no build step, no framework needed).
 * Handles:
 *  - Loading products from GET /api/products
 *  - Cart state stored in localStorage
 *  - Exact integer-paise math to prevent floating-point rounding bugs
 *  - Coupon validation via POST /api/coupon
 *  - Checkout submission with Idempotency-Key, double-click guard, and timeout
 */

const CART_KEY = 'shopcheck_cart';
const COUPON_KEY = 'shopcheck_coupon';
const IDEMPOTENCY_KEY = 'shopcheck_idempotency_key';

// Timeout for POST /api/checkout (4 seconds so QA timeout tests run quickly)
const CHECKOUT_TIMEOUT_MS = 4000;

let catalog = [];
let isSubmittingPayment = false;

// ---------------------------------------------------------------------------
// Storage & Formatting Helpers
// ---------------------------------------------------------------------------

function readCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function readCoupon() {
  try {
    return JSON.parse(localStorage.getItem(COUPON_KEY)) || null;
  } catch {
    return null;
  }
}

function saveCoupon(coupon) {
  if (coupon) {
    localStorage.setItem(COUPON_KEY, JSON.stringify(coupon));
  } else {
    localStorage.removeItem(COUPON_KEY);
  }
}

// Create one unique key per checkout session (reused on retry after network drop)
function getOrCreateIdempotencyKey() {
  let key = sessionStorage.getItem(IDEMPOTENCY_KEY);
  if (!key) {
    key =
      window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : `key-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    sessionStorage.setItem(IDEMPOTENCY_KEY, key);
  }
  return key;
}

function clearIdempotencyKey() {
  sessionStorage.removeItem(IDEMPOTENCY_KEY);
}

// Format paise as "₹499.95"
function formatMoney(paise) {
  return `₹${(paise / 100).toFixed(2)}`;
}

// Calculate subtotal, discount, and total using integer paise
function calculateTotals(cart, coupon) {
  let subtotalPaise = 0;
  for (const item of cart) {
    const product = catalog.find((p) => p.id === item.id);
    if (product) {
      subtotalPaise += product.pricePaise * item.qty;
    }
  }

  let discountPaise = 0;
  if (coupon && coupon.discountPercent > 0) {
    // Round half-up to nearest paisa (e.g. 389997 * 10% = 38999.7 -> 39000 paise = ₹390.00)
    discountPaise = Math.round((subtotalPaise * coupon.discountPercent) / 100);
  }

  return {
    subtotalPaise,
    discountPaise,
    totalPaise: Math.max(0, subtotalPaise - discountPaise)
  };
}

function updateCartBadge() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const totalItems = readCart().reduce((sum, item) => sum + item.qty, 0);
  badge.textContent = String(totalItems);
}

function showBanner(elementId, message, type = 'info') {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.className = `status-banner status-${type}`;
  el.hidden = false;
}

function hideBanner(elementId) {
  const el = document.getElementById(elementId);
  if (el) el.hidden = true;
}

async function loadCatalog() {
  const res = await fetch('/api/products');
  if (!res.ok) {
    throw new Error('Could not load products.');
  }
  catalog = await res.json();
}

// ---------------------------------------------------------------------------
// Home Page (index.html)
// ---------------------------------------------------------------------------

function renderHomePage() {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  grid.innerHTML = '';

  for (const product of catalog) {
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('data-testid', `product-card-${product.id}`);

    card.innerHTML = `
      <img class="product-img" src="${product.image}" alt="${product.alt}" />
      <span class="product-category">${product.category}</span>
      <h2 class="product-title">${product.name}</h2>
      <p class="product-desc">${product.description}</p>
      <div class="product-meta">
        <span class="price" data-testid="price-${product.id}">${formatMoney(product.pricePaise)}</span>
        <span class="stock" data-testid="stock-${product.id}">Stock: ${product.stock}</span>
      </div>
      <button
        type="button"
        class="btn btn-primary"
        data-testid="add-${product.id}"
      >
        Add to Cart
      </button>
    `;

    card.querySelector('button').addEventListener('click', () => addToCart(product));
    grid.appendChild(card);
  }
}

function addToCart(product) {
  const cart = readCart();
  const existing = cart.find((item) => item.id === product.id);

  if (existing) {
    if (existing.qty >= product.stock) {
      showBanner(
        'status-banner',
        `Maximum stock reached for ${product.name} (${product.stock} available).`,
        'warning'
      );
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ id: product.id, qty: 1 });
  }

  saveCart(cart);
  showBanner('status-banner', `Added ${product.name} to your cart.`, 'success');
}

// ---------------------------------------------------------------------------
// Cart Page (cart.html)
// ---------------------------------------------------------------------------

function setItemQuantity(productId, requestedQty) {
  const product = catalog.find((p) => p.id === productId);
  if (!product) return;

  let cart = readCart();
  const qty = Math.floor(Number(requestedQty));

  if (Number.isNaN(qty) || qty <= 0) {
    cart = cart.filter((item) => item.id !== productId);
    saveCart(cart);
    showBanner('status-banner', `Removed ${product.name} from your cart.`, 'info');
    renderCartPage();
    return;
  }

  let finalQty = qty;
  if (qty > product.stock) {
    finalQty = product.stock;
    showBanner(
      'status-banner',
      `Maximum stock reached for ${product.name} (${product.stock} available).`,
      'warning'
    );
  } else {
    hideBanner('status-banner');
  }

  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    existing.qty = finalQty;
  } else {
    cart.push({ id: productId, qty: finalQty });
  }

  saveCart(cart);
  renderCartPage();
}

function renderCartPage() {
  const itemsContainer = document.getElementById('cart-items');
  if (!itemsContainer) return;

  const cart = readCart();
  const coupon = readCoupon();
  const emptyState = document.getElementById('empty-cart');
  const layout = document.getElementById('cart-layout');

  if (cart.length === 0) {
    emptyState.hidden = false;
    layout.hidden = true;
    return;
  }

  emptyState.hidden = true;
  layout.hidden = false;
  itemsContainer.innerHTML = '';

  for (const item of cart) {
    const product = catalog.find((p) => p.id === item.id);
    if (!product) continue;

    const lineTotalPaise = product.pricePaise * item.qty;
    const row = document.createElement('div');
    row.className = 'cart-item';
    row.setAttribute('data-testid', `cart-item-${product.id}`);

    row.innerHTML = `
      <div class="cart-item-info">
        <h2>${product.name}</h2>
        <p>${formatMoney(product.pricePaise)} each · Max stock: ${product.stock}</p>
        <p><strong>Line total:</strong> <span data-testid="line-total-${product.id}">${formatMoney(lineTotalPaise)}</span></p>
      </div>
      <div class="qty-controls">
        <button type="button" class="btn btn-secondary btn-sm" aria-label="Decrease quantity of ${product.name}" data-testid="dec-${product.id}">-</button>
        <label class="sr-only" for="qty-${product.id}">Quantity for ${product.name}</label>
        <input
          id="qty-${product.id}"
          class="qty-input"
          type="number"
          min="0"
          max="${product.stock}"
          value="${item.qty}"
          data-testid="qty-${product.id}"
        />
        <button type="button" class="btn btn-secondary btn-sm" aria-label="Increase quantity of ${product.name}" data-testid="inc-${product.id}">+</button>
        <button type="button" class="btn btn-danger btn-sm" data-testid="remove-${product.id}">Remove</button>
      </div>
    `;

    row.querySelector(`[data-testid="dec-${product.id}"]`).addEventListener('click', () => {
      setItemQuantity(product.id, item.qty - 1);
    });
    row.querySelector(`[data-testid="inc-${product.id}"]`).addEventListener('click', () => {
      setItemQuantity(product.id, item.qty + 1);
    });
    row.querySelector(`[data-testid="qty-${product.id}"]`).addEventListener('change', (e) => {
      setItemQuantity(product.id, e.target.value);
    });
    row.querySelector(`[data-testid="remove-${product.id}"]`).addEventListener('click', () => {
      setItemQuantity(product.id, 0);
    });

    itemsContainer.appendChild(row);
  }

  // Update Order Summary
  const totals = calculateTotals(cart, coupon);
  document.getElementById('summary-subtotal').textContent = formatMoney(totals.subtotalPaise);
  document.getElementById('summary-discount').textContent = `-${formatMoney(totals.discountPaise)}`;
  document.getElementById('summary-total').textContent = formatMoney(totals.totalPaise);

  const discountLabel = document.getElementById('discount-label');
  const removeCouponBtn = document.getElementById('remove-coupon-btn');
  const couponFeedback = document.getElementById('coupon-feedback');

  if (coupon) {
    discountLabel.textContent = `Discount (${coupon.code} - ${coupon.discountPercent}%)`;
    removeCouponBtn.hidden = false;
    couponFeedback.textContent = coupon.message;
    couponFeedback.className = 'status-banner status-success';
  } else {
    discountLabel.textContent = 'Discount';
    removeCouponBtn.hidden = true;
  }
}

function wireCouponForm() {
  const form = document.getElementById('coupon-form');
  if (!form) return;

  const input = document.getElementById('coupon-input');
  const feedback = document.getElementById('coupon-feedback');
  const removeBtn = document.getElementById('remove-coupon-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = input.value.trim();

    const res = await fetch('/api/coupon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    const data = await res.json();

    if (!res.ok) {
      saveCoupon(null);
      feedback.textContent = data.message || 'Invalid coupon code.';
      feedback.className = 'status-banner status-error';
      renderCartPage();
      return;
    }

    saveCoupon({
      code: data.code,
      discountPercent: data.discountPercent,
      message: data.message
    });
    input.value = data.code;
    renderCartPage();
  });

  removeBtn.addEventListener('click', () => {
    saveCoupon(null);
    input.value = '';
    feedback.textContent = 'Coupon removed.';
    feedback.className = 'status-banner status-info';
    renderCartPage();
  });
}

// ---------------------------------------------------------------------------
// Checkout Page (checkout.html)
// ---------------------------------------------------------------------------

function renderCheckoutPage() {
  const itemsEl = document.getElementById('checkout-items');
  if (!itemsEl) return;

  const cart = readCart();
  const coupon = readCoupon();
  const emptyEl = document.getElementById('empty-checkout');
  const layoutEl = document.getElementById('checkout-layout');
  const confirmEl = document.getElementById('order-confirmation');

  if (!confirmEl.hidden) {
    emptyEl.hidden = true;
    layoutEl.hidden = true;
    return;
  }

  if (cart.length === 0) {
    emptyEl.hidden = false;
    layoutEl.hidden = true;
    return;
  }

  emptyEl.hidden = true;
  layoutEl.hidden = false;
  itemsEl.innerHTML = '';

  for (const item of cart) {
    const product = catalog.find((p) => p.id === item.id);
    if (!product) continue;

    const line = document.createElement('div');
    line.className = 'summary-row';
    line.innerHTML = `
      <span>${item.qty} × ${product.name}</span>
      <span>${formatMoney(product.pricePaise * item.qty)}</span>
    `;
    itemsEl.appendChild(line);
  }

  const totals = calculateTotals(cart, coupon);
  document.getElementById('checkout-subtotal').textContent = formatMoney(totals.subtotalPaise);
  document.getElementById('checkout-discount').textContent = `-${formatMoney(totals.discountPaise)}`;
  document.getElementById('checkout-total').textContent = formatMoney(totals.totalPaise);
  document.getElementById('checkout-discount-label').textContent = coupon
    ? `Discount (${coupon.code})`
    : 'Discount';
}

function wireCheckoutForm() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  const payBtn = document.getElementById('pay-now-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Client-side guard: ignore rapid double-clicks while payment is in flight
    if (isSubmittingPayment) {
      return;
    }

    const name = document.getElementById('customer-name').value.trim();
    const email = document.getElementById('customer-email').value.trim();
    const address = document.getElementById('customer-address').value.trim();

    if (!name || !email || !address) {
      showBanner('payment-error', 'Please fill in your name, email, and shipping address.', 'error');
      return;
    }

    const cart = readCart();
    const coupon = readCoupon();
    const idempotencyKey = getOrCreateIdempotencyKey();

    hideBanner('payment-error');
    isSubmittingPayment = true;
    payBtn.disabled = true;
    payBtn.textContent = 'Processing...';

    // Abort the fetch if the server hangs longer than CHECKOUT_TIMEOUT_MS
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECKOUT_TIMEOUT_MS);

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey
        },
        body: JSON.stringify({
          items: cart,
          couponCode: coupon ? coupon.code : null,
          idempotencyKey,
          customer: { name, email, address }
        }),
        signal: controller.signal
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 402) {
        showBanner(
          'payment-error',
          data.error || 'Payment declined. Please check your card or try another payment method.',
          'error'
        );
        return;
      }

      if (response.status >= 500) {
        showBanner(
          'payment-error',
          data.error || 'Server error while processing payment. Please try again later.',
          'error'
        );
        return;
      }

      if (!response.ok) {
        showBanner('payment-error', data.error || 'Checkout failed. Please try again.', 'error');
        return;
      }

      // SUCCESS: Show confirmation and clear cart + idempotency key for next order
      document.getElementById('confirm-order-id').textContent = data.orderId;
      document.getElementById('confirm-total').textContent = `₹${Number(data.total).toFixed(2)}`;
      document.getElementById('confirm-key').textContent = data.idempotencyKey || idempotencyKey;
      document.getElementById('order-confirmation').hidden = false;
      document.getElementById('checkout-layout').hidden = true;

      saveCart([]);
      saveCoupon(null);
      clearIdempotencyKey();
    } catch (err) {
      if (err.name === 'AbortError') {
        showBanner(
          'payment-error',
          'Payment request timed out. Please check your connection and try again.',
          'error'
        );
      } else {
        showBanner(
          'payment-error',
          'Network error while contacting payment service. Please try again.',
          'error'
        );
      }
    } finally {
      clearTimeout(timer);
      isSubmittingPayment = false;
      payBtn.disabled = false;
      payBtn.textContent = 'Pay Now';
    }
  });
}

// ---------------------------------------------------------------------------
// App Startup
// ---------------------------------------------------------------------------

async function init() {
  updateCartBadge();
  try {
    await loadCatalog();
    renderHomePage();
    renderCartPage();
    wireCouponForm();
    renderCheckoutPage();
    wireCheckoutForm();
  } catch (err) {
    showBanner('status-banner', err.message || 'Failed to load store data.', 'error');
  }
}

init();
