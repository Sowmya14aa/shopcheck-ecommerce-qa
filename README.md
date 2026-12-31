# ShopCheck — E-Commerce Checkout QA Suite

**Playwright + TypeScript + Network Mocking (`page.route()`) + Idempotency Checks + Accessibility (`@axe-core/playwright`)**

A clean, beginner-friendly QA automation portfolio project designed for **2026 CS freshers** targeting **QA Engineer, Software Test Engineer, Automation Test Engineer, and Junior SDET** roles. Every file is short, heavily commented, and free of complex TypeScript generics so it is easy to read and explain in interviews — especially coming from a **Java / Selenium** background.

---

## Real Verified Run Summary

From the latest executed Playwright run (`npm test`):

| Metric | Result |
|---|---|
| Total Tests Executed | **45** (`15` tests × `3` browser/viewport targets) |
| Passed | **45** |
| Failed / Flaky / Skipped | **0** |
| Duration | **59.9s** |
| Browser & Viewport Matrix | **Chromium** (`1280×720`), **Firefox** (`1280×720`), **Mobile** (`375×812`) |

### Automated Accessibility Audit (`@axe-core/playwright` — WCAG 2 A/AA)

| Page | Rules Passed | Violations | Status |
|---|---|---|---|
| Home (`/`) | 16 | 0 | Pass (Chromium, Firefox, Mobile) |
| Cart (`/cart.html`) | 21 | 0 | Pass (Chromium, Firefox, Mobile) |
| Checkout (`/checkout.html`) | 18 | 0 | Pass (Chromium, Firefox, Mobile) |

> **Real Bug Caught & Fixed:** During visual screenshot review, we caught a real CSS specificity bug (`BUG-001`) where `.card { display: flex; }` and `.layout-two-col { display: grid; }` overrode the HTML `[hidden]` attribute, leaving the empty-cart card visible alongside populated cart items and order confirmations. Fixed in `demo-shop/public/styles.css` with `[hidden] { display: none !important; }` and locked down with `toBeHidden()` regression assertions. See [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md).

---

## What This Project Tests

1. **Cart & Coupon Math** (`cart-and-coupon.spec.ts`)
   - Add/remove items and live cart badge updates
   - Quantity boundaries: `1 → 0` removal, direct `0` input removal, and max-stock clamping (`Laptop Stand` stock = `2`)
   - Valid coupon (`SAVE10` — 10% off), expired coupon (`OLD20`), and invalid coupon (`FAKE99`)
   - Decimal/rounding accuracy using integer cents (`3 × $19.99 = $59.97`, `10%` rounds to `$6.00`, final total `$53.97`)
2. **Mocked Payment Failures with `page.route()`** (`payment-mocking.spec.ts`)
   - `SUCCESS (200)` — displays mocked order ID, clears cart, hides checkout form
   - `DECLINED (402)` — displays decline alert, preserves cart, re-enables **Pay Now**
   - `TIMEOUT` — delays route past the app's `4000ms` `AbortController` timeout and verifies timeout alert
   - `SERVER ERROR (500)` — verifies error message and cart preservation without touching the real server
3. **Double-Click / Duplicate Order Protection** (`duplicate-order.spec.ts`)
   - Rapid double-click on **Pay Now** fires only `1` request and creates only `1` order
   - Replaying the exact same `Idempotency-Key` returns the original order (`duplicate: true`) with total order count still `1`
4. **Cross-Browser & Mobile Viewports**
   - `chromium` (`1280×720`), `firefox` (`1280×720`), and `mobile-chrome` (`375×812`)
5. **Automated Accessibility Checks** (`accessibility.spec.ts`)
   - Scans Home, Cart, and Checkout with `@axe-core/playwright` and attaches JSON scan results to the report
6. **HTML Report, Trace Viewer & Screenshots on Failure**
   - Configured in `playwright.config.ts` (`screenshot: 'only-on-failure'`, `trace: 'retain-on-failure'`, interactive HTML report)

---

## Folder Structure

```text
shopcheck-ecommerce-qa/
├── demo-shop/                          # Lightweight demo shop (Express + HTML/CSS/JS, no DB)
│   ├── public/
│   │   ├── images/                     # Clean inline-ready SVG product illustrations
│   │   ├── index.html                  # Home / product catalog page
│   │   ├── cart.html                   # Cart, quantity boundaries & coupon page
│   │   ├── checkout.html               # Shipping form & Pay Now (Idempotency-Key)
│   │   ├── styles.css                  # Responsive, WCAG AA high-contrast styling
│   │   └── app.js                      # Integer-cent math, double-click guard, timeout logic
│   ├── server.js                       # Express API (/api/products, /api/coupon, /api/checkout)
│   └── package.json
├── playwright-tests/                   # Separate Playwright + TypeScript test suite
│   ├── pages/                          # Simple Page Object Model classes
│   │   ├── HomePage.ts
│   │   ├── CartPage.ts
│   │   └── CheckoutPage.ts
│   ├── tests/
│   │   ├── cart-and-coupon.spec.ts
│   │   ├── payment-mocking.spec.ts
│   │   ├── duplicate-order.spec.ts
│   │   └── accessibility.spec.ts
│   ├── playwright.config.ts            # Browsers, mobile viewport, webServer, reports
│   ├── tsconfig.json
│   └── package.json
├── docs/
│   ├── screenshots/                    # Real screenshots captured from executed runs
│   ├── capture-screenshots.mjs         # Script to regenerate README screenshots
│   ├── TEST_PLAN.md                    # Test matrix, verified counts & BUG-001 report
│   └── INTERVIEW_GUIDE.md              # Java/Selenium -> Playwright interview cheat sheet
├── .github/workflows/playwright.yml    # GitHub Actions CI workflow
├── package.json                        # Convenience root scripts
└── README.md
```

---

## Screenshots (Real Captured Output)

### Home Page (Desktop `1280×720`)
![ShopCheck Home Page Desktop](docs/screenshots/01-home-desktop.png)

### Cart Page with `SAVE10` Rounding (`3 × $19.99 = $59.97`, `-$6.00 = $53.97`)
![ShopCheck Cart with SAVE10 Coupon](docs/screenshots/02-cart-save10.png)

### Mocked Payment Declined (`HTTP 402` via `page.route()`)
![Checkout Payment Declined 402](docs/screenshots/03-checkout-declined-402.png)

### Order Confirmed (Idempotency Key Displayed)
![Checkout Order Confirmed](docs/screenshots/04-order-confirmed.png)

### Mobile Viewport (`375×812`) & Playwright HTML Report
| Mobile (`375×812`) | Playwright HTML Report (`45 passed`) |
|---|---|
| ![Home Mobile 375x812](docs/screenshots/05-home-mobile-375x812.png) | ![Playwright HTML Report](docs/screenshots/06-playwright-html-report.png) |

---

## Quick Start (Run Locally)

### Prerequisites
- Node.js `18+` (verified on `v24.15.0`)

### 1. Install dependencies
```bash
npm --prefix demo-shop install
npm --prefix playwright-tests install
npx --prefix playwright-tests playwright install chromium firefox
```

### 2. Run the full test suite
Playwright automatically starts `demo-shop` before tests run and stops it afterward:
```bash
npm test
```

### 3. Run a single browser or suite
```bash
npm --prefix playwright-tests run test:chromium
npm --prefix playwright-tests run test:firefox
npm --prefix playwright-tests run test:mobile
npm --prefix playwright-tests run test:a11y
```

### 4. View the interactive HTML report
```bash
npm run report
```

### 5. Run the demo shop manually (optional)
```bash
npm run start:shop
# Open http://localhost:3000
```

---

## Interview Prep
Coming from **Java + Selenium**? Read [`docs/INTERVIEW_GUIDE.md`](docs/INTERVIEW_GUIDE.md) for a side-by-side concept table and ready-to-use interview answers covering `page.route()`, idempotency keys, integer-cent math, and `@axe-core/playwright`.
