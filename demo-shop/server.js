/**
 * ShopCheck Demo Shop - Backend Server (Node.js + Express)
 *
 * No database is used — everything lives in memory so the app starts
 * in under a second and stays easy to read for interview prep.
 *
 * Endpoints:
 *   GET  /api/health    -> Health check (used by Playwright webServer)
 *   GET  /api/products  -> Returns the list of demo products
 *   POST /api/coupon    -> Validates SAVE10 (valid) and OLD20 (expired)
 *   POST /api/checkout  -> Creates an order with idempotency protection
 *   GET  /api/orders    -> Lists created orders (used by duplicate-order test)
 *   POST /api/reset     -> Clears in-memory orders between tests
 */

const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Parse incoming JSON request bodies
app.use(express.json());

// Serve static HTML, CSS, and JS files from the public/ folder
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// In-memory data (prices stored in paise to avoid floating-point bugs)
// ---------------------------------------------------------------------------
const PRODUCTS = [
  {
    id: 'mouse',
    name: 'Wireless Mouse',
    description: 'Compact ergonomic mouse with silent clicks and USB receiver.',
    pricePaise: 49995, // ₹499.95
    stock: 5,
    category: 'Accessories',
    image: '/images/mouse.svg',
    alt: 'Illustration of a sleek matte blue wireless computer mouse'
  },
  {
    id: 'keyboard',
    name: 'Mechanical Keyboard',
    description: 'Tenkeyless tactile keyboard with crisp keystrokes and warm backlight.',
    pricePaise: 249950, // ₹2499.50
    stock: 3,
    category: 'Peripherals',
    image: '/images/keyboard.svg',
    alt: 'Illustration of a compact mechanical keyboard with keycaps'
  },
  {
    id: 'hub',
    name: 'USB-C Hub',
    description: 'Six-in-one aluminum adapter with HDMI, USB 3.0, and SD card reader.',
    pricePaise: 129999, // ₹1299.99
    stock: 4,
    category: 'Accessories',
    image: '/images/hub.svg',
    alt: 'Illustration of a multi-port USB-C hub adapter with cable'
  },
  {
    id: 'stand',
    name: 'Laptop Stand',
    description: 'Foldable aluminum riser for comfortable eye-level posture.',
    pricePaise: 89950, // ₹899.50
    stock: 2,
    category: 'Desk Gear',
    image: '/images/stand.svg',
    alt: 'Illustration of an angled aluminum laptop stand'
  }
];

// Supported coupons (easy to extend during an interview)
const COUPONS = {
  SAVE10: { status: 'valid', discountPercent: 10, message: 'SAVE10 applied: 10% off your subtotal!' },
  OLD20: { status: 'expired', discountPercent: 0, message: 'Coupon OLD20 has expired.' }
};

// In-memory order store keyed by idempotencyKey
// Map<string, Order> guarantees one unique order per checkout attempt.
const ordersByKey = new Map();
let nextOrderNumber = 1001;

// Helper: Calculate subtotal, discount, and total using integer paise
function calculateTotals(items, couponCode) {
  let subtotalPaise = 0;

  for (const item of items) {
    const product = PRODUCTS.find((p) => p.id === item.id);
    if (!product) {
      return { error: `Unknown product: ${item.id}` };
    }
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > product.stock) {
      return { error: `Invalid quantity (${qty}) for ${product.name}. Max stock is ${product.stock}.` };
    }
    subtotalPaise += product.pricePaise * qty;
  }

  let discountPaise = 0;
  let appliedCoupon = null;

  if (couponCode) {
    const normalized = String(couponCode).trim().toUpperCase();
    const coupon = COUPONS[normalized];
    if (!coupon) {
      return { error: `Invalid coupon code: ${normalized}` };
    }
    if (coupon.status === 'expired') {
      return { error: coupon.message };
    }
    // Round half-up to the nearest paisa (e.g. 389997 * 10% = 38999.7 -> 39000 paise = ₹390.00)
    discountPaise = Math.round((subtotalPaise * coupon.discountPercent) / 100);
    appliedCoupon = normalized;
  }

  const totalPaise = Math.max(0, subtotalPaise - discountPaise);

  return {
    subtotalPaise,
    discountPaise,
    totalPaise,
    appliedCoupon
  };
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

// Health check for Playwright webServer startup
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'ShopCheck Demo Shop' });
});

// Return catalog with prices formatted in rupees too for easy UI rendering
app.get('/api/products', (_req, res) => {
  const result = PRODUCTS.map((p) => ({
    ...p,
    price: Number((p.pricePaise / 100).toFixed(2))
  }));
  res.json(result);
});

// Validate a coupon code without placing an order
app.post('/api/coupon', (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  if (!code) {
    return res.status(400).json({ valid: false, message: 'Please enter a coupon code.' });
  }

  const coupon = COUPONS[code];
  if (!coupon) {
    return res.status(400).json({ valid: false, message: 'Invalid coupon code.' });
  }

  if (coupon.status === 'expired') {
    return res.status(400).json({ valid: false, message: coupon.message });
  }

  return res.json({
    valid: true,
    code,
    discountPercent: coupon.discountPercent,
    message: coupon.message
  });
});

// Place an order with Idempotency-Key protection
app.post('/api/checkout', (req, res) => {
  const idempotencyKey =
    req.get('Idempotency-Key') || String(req.body.idempotencyKey || '').trim();

  if (!idempotencyKey) {
    return res.status(400).json({ error: 'Missing Idempotency-Key header.' });
  }

  // If this exact checkout key was already processed, return the original order!
  // This prevents duplicate charges if a user double-clicks or retries on timeout.
  if (ordersByKey.has(idempotencyKey)) {
    const existingOrder = ordersByKey.get(idempotencyKey);
    return res.status(200).json({
      ...existingOrder,
      duplicate: true
    });
  }

  const { items, couponCode, customer } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  if (!customer || !customer.name || !customer.email || !customer.address) {
    return res.status(400).json({ error: 'Please complete all shipping fields.' });
  }

  const totals = calculateTotals(items, couponCode);
  if (totals.error) {
    return res.status(400).json({ error: totals.error });
  }

  const order = {
    orderId: `ORD-${nextOrderNumber++}`,
    status: 'confirmed',
    idempotencyKey,
    customer: {
      name: String(customer.name).trim(),
      email: String(customer.email).trim(),
      address: String(customer.address).trim()
    },
    items,
    couponCode: totals.appliedCoupon,
    subtotal: Number((totals.subtotalPaise / 100).toFixed(2)),
    discount: Number((totals.discountPaise / 100).toFixed(2)),
    total: Number((totals.totalPaise / 100).toFixed(2)),
    createdAt: new Date().toISOString()
  };

  // Save order BEFORE responding so concurrent duplicates see it immediately
  ordersByKey.set(idempotencyKey, order);

  return res.status(200).json({
    ...order,
    duplicate: false
  });
});

// Return all orders created in memory (helpful for automated QA assertions)
app.get('/api/orders', (_req, res) => {
  res.json({
    count: ordersByKey.size,
    orders: Array.from(ordersByKey.values())
  });
});

// Reset in-memory orders so tests stay isolated
app.post('/api/reset', (_req, res) => {
  ordersByKey.clear();
  nextOrderNumber = 1001;
  res.json({ status: 'reset', count: 0 });
});

// Start the server
app.listen(PORT, () => {
  console.log(`ShopCheck Demo Shop running at http://localhost:${PORT}`);
});
