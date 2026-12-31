# ShopCheck

[![Playwright QA Tests](https://github.com/Sowmya14aa/shopcheck-ecommerce-qa/actions/workflows/playwright.yml/badge.svg)](https://github.com/Sowmya14aa/shopcheck-ecommerce-qa/actions/workflows/playwright.yml)
[![Live Playwright Report](https://img.shields.io/badge/Playwright_Report-Live_on_GitHub_Pages-2ea44f)](https://sowmya14aa.github.io/shopcheck-ecommerce-qa/)

A small e-commerce checkout testing project built with **Playwright** and **TypeScript**.

- **Live Test Report (GitHub Pages):** https://sowmya14aa.github.io/shopcheck-ecommerce-qa/
- **CI Runs (GitHub Actions):** https://github.com/Sowmya14aa/shopcheck-ecommerce-qa/actions

I built this project to practice real-world QA automation scenarios — cart math, coupon edge cases, payment failure handling, duplicate order prevention, cross-browser/mobile checks, and basic accessibility scanning. Since my main background is **Java** (with basic React/TypeScript), I kept all code short, simple, and heavily commented without complicated TypeScript generics so it is easy to read and explain in an interview.

---

## Why I Built This

Most beginner testing demos only check login forms or search boxes. On a real shopping site, the checkout flow is where the most expensive bugs happen:
- Wrong totals or rounding errors when a coupon is applied
- Users losing their cart when a payment fails or times out
- Getting charged twice after double-clicking **Pay Now**
- Layouts breaking on small mobile screens
- Missing labels or alt text that make the page hard to use with a keyboard or screen reader

To practice testing all of those safely, I built two separate folders in one repo:
1. **`demo-shop/`** — a lightweight demo store with Indian Rupee (`₹`) prices, an Express backend, and plain HTML/CSS/JS pages (no database needed).
2. **`playwright-tests/`** — the Playwright + TypeScript test suite that tests the store end to end.

---

## How the Demo Shop Works

There is no database. Product data and placed orders live in memory inside `demo-shop/server.js`, so the app starts in under a second and resets cleanly between tests.

### Products (in INR)
| Product | Price | Max Stock |
|---|---|---|
| Wireless Mouse | `₹499.95` | 5 |
| Mechanical Keyboard | `₹2499.50` | 3 |
| USB-C Hub | `₹1299.99` | 4 |
| Laptop Stand | `₹899.50` | 2 |

### Why prices are stored in paise
In JavaScript, decimal math can cause floating-point surprises (like `1299.99 * 3 = 3899.9700000000003`). To avoid that, both the frontend (`app.js`) and backend (`server.js`) store prices as whole-number **paise** (for example, `129999` for `₹1299.99`) and only convert back to `₹` with `.toFixed(2)` when showing the price on screen.

Example tested in `cart-and-coupon.spec.ts`:
- `3 × USB-C Hub` (`₹1299.99`) = `389997` paise (`₹3899.97`)
- `SAVE10` (`10%` off) = `38999.7` paise → rounded to `39000` paise (`₹390.00`)
- Final total = `₹3899.97 - ₹390.00` = **`₹3509.97`**

### Coupons
- `SAVE10` — valid, gives 10% off the subtotal
- `OLD20` — expired, rejected with `"Coupon OLD20 has expired."`
- Any other code — rejected with `"Invalid coupon code."`

### Backend Endpoints (`demo-shop/server.js`)
| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/health` | Simple health check so Playwright knows the server is ready |
| `GET` | `/api/products` | Returns the 4 demo products |
| `POST` | `/api/coupon` | Checks if a coupon code is valid, expired, or unknown |
| `POST` | `/api/checkout` | Validates cart + shipping form and creates an order (checks `Idempotency-Key`) |
| `GET` | `/api/orders` | Returns orders saved in memory (used by tests to confirm no duplicates) |
| `POST` | `/api/reset` | Clears orders in memory before the duplicate-order tests run |

---

## What the Tests Cover (and How They Work)

I followed the **Page Object Model (POM)** pattern inside `playwright-tests/pages/` (`HomePage.ts`, `CartPage.ts`, `CheckoutPage.ts`), which is very similar to how Java Selenium tests are organized. All test selectors use `data-testid` attributes so they do not break when CSS changes.

### 1. Cart & Coupon Math (`tests/cart-and-coupon.spec.ts`)
- Adding Wireless Mouse and Laptop Stand, checking the cart badge count, removing an item, and confirming the subtotal updates to `₹499.95`
- Lower quantity boundary: clicking `-` when quantity is `1` drops it to `0` and removes the item
- Direct input & upper stock boundary: typing `9` for Laptop Stand (max stock `2`) clamps it back to `2` with a warning message and shows `₹1799.00`; typing `0` removes the item
- Applying `SAVE10` on `3 × USB-C Hub` and checking exact paise rounding (`₹3899.97 - ₹390.00 = ₹3509.97`)
- Trying expired coupon `OLD20` on Mechanical Keyboard (`₹2499.50`) and confirming discount stays `-₹0.00`
- Trying unknown coupon `FAKE99` on USB-C Hub (`₹1299.99`) and confirming it is rejected cleanly

### 2. Mocked Payment Failures (`tests/payment-mocking.spec.ts`)
Instead of breaking the real server to test payment errors, Playwright's `page.route('**/api/checkout', ...)` intercepts the API call right inside the browser and returns a fake response:
- **`200 SUCCESS`** — returns a mocked order (`ORD-MOCK-200`, `₹499.95`), verifies the confirmation card appears, the checkout form hides, and the cart resets to `0`
- **`402 DECLINED`** — simulates insufficient funds, checks the error message shows up, the cart still has the item, and **Pay Now** is clickable again
- **`TIMEOUT`** — delays the response by `4500ms`, which is longer than the app's `4000ms` `AbortController` timeout, and checks the timeout alert appears without losing the cart
- **`500 SERVER ERROR`** — checks the error banner renders properly and the cart is preserved

### 3. Duplicate Order Protection (`tests/duplicate-order.spec.ts`)
There are two layers of protection against paying twice:
- **Frontend:** as soon as you click **Pay Now**, the app sets `isSubmittingPayment = true` and disables the button while the request is in flight.
- **Backend:** each checkout attempt generates a unique `Idempotency-Key` header. `server.js` stores processed keys in a `Map`. If the same key arrives again (for example during a network retry), the server returns the original order with `duplicate: true` instead of creating a second order.

Both are tested:
1. Rapidly double-clicking **Pay Now** (with a `400ms` route delay to simulate a slow connection) sends only **1 request** and stores only **1 order** (`ORD-1001`).
2. Sending two direct `POST /api/checkout` API calls with the exact same `Idempotency-Key` returns `duplicate: false` on the first call, `duplicate: true` on the second, and keeps `/api/orders` count at `1`.

### 4. Accessibility Checks (`tests/accessibility.spec.ts`)
Uses `@axe-core/playwright` (`AxeBuilder`) with `wcag2a` and `wcag2aa` tags to scan:
- Home page (`/`)
- Cart page (`/cart.html` with an item added)
- Checkout page (`/checkout.html` with an item added)

It checks for issues like missing form labels, missing image `alt` text, low color contrast, and landmark/heading structure. Each test attaches the JSON scan summary directly to the Playwright report.

### 5. Cross-Browser, Mobile & Reports (`playwright.config.ts`)
Every test runs on three targets:
- `chromium` — Desktop Chrome (`1280×720`)
- `firefox` — Desktop Firefox (`1280×720`)
- `mobile-chrome` — Mobile viewport (`375×812`, touch enabled)

Settings worth noting:
- `webServer` automatically starts `demo-shop` before tests run and stops it afterward
- `workers: 1` runs sequentially because the demo server keeps orders in memory and resets them between tests
- `screenshot: 'only-on-failure'` saves a PNG when a test fails
- `trace: 'retain-on-failure'` saves a Trace Viewer zip so you can replay clicks, DOM snapshots, and network calls step by step
- HTML report is generated in `playwright-tests/playwright-report/`

---

## Latest Test Run Results

I ran the full suite after switching prices to `₹` and fixing the CSS bug noted below (`npm test` inside `playwright-tests/`):

| Item | Result |
|---|---|
| Total tests run | **45** (15 tests × 3 targets) |
| Passed | **45** |
| Failed | **0** |
| Flaky / Skipped | **0** |
| Total time | **1.2m** |

### Accessibility Scan Output (`wcag2a` + `wcag2aa`)
| Page | Rules Passed | Violations | Targets Checked |
|---|---|---|---|
| Home (`/`) | 16 | 0 | Chromium, Firefox, Mobile (`375×812`) |
| Cart (`/cart.html`) | 21 | 0 | Chromium, Firefox, Mobile (`375×812`) |
| Checkout (`/checkout.html`) | 18 | 0 | Chromium, Firefox, Mobile (`375×812`) |

### Bug Caught & Fixed While Reviewing Screenshots
When I took screenshots after the first test run, I noticed a real UI bug (`BUG-001`): the "Your cart is empty" card was still visible above the populated cart and checkout pages, and the checkout form remained visible below the "Order Confirmed!" box.

The cause was CSS specificity — `.card { display: flex; }` and `.layout-two-col { display: grid; }` were overriding the browser's built-in `[hidden] { display: none; }` rule. I fixed it by adding `[hidden] { display: none !important; }` in `demo-shop/public/styles.css`, added `toBeHidden()` assertions in `cart-and-coupon.spec.ts` and `payment-mocking.spec.ts` so it cannot come back, recaptured the screenshots, and re-ran all 45 tests.

---

## Screenshots

### Home Page (Desktop `1280×720`)
![ShopCheck Home Page](docs/screenshots/01-home-desktop.png)

### Cart Page with `SAVE10` Applied (`3 × ₹1299.99 = ₹3899.97`, `-₹390.00 = ₹3509.97`)
![ShopCheck Cart with SAVE10](docs/screenshots/02-cart-save10.png)

### Mocked Payment Declined (`HTTP 402` via `page.route()`)
![Checkout Payment Declined 402](docs/screenshots/03-checkout-declined-402.png)

### Order Confirmed (Shows Order ID & Idempotency Key)
![Checkout Order Confirmed](docs/screenshots/04-order-confirmed.png)

### Mobile Screen (`375×812`) and Playwright HTML Report
| Mobile (`375×812`) | Playwright HTML Report (`45 passed`) |
|---|---|
| ![Home Mobile 375x812](docs/screenshots/05-home-mobile-375x812.png) | ![Playwright HTML Report](docs/screenshots/06-playwright-html-report.png) |

---

## Folder Structure

```text
shopcheck-ecommerce-qa/
├── demo-shop/                          # Simple online store (Express + HTML/CSS/JS, no DB)
│   ├── public/
│   │   ├── images/                     # Product SVG images
│   │   ├── index.html                  # Home / product listing page
│   │   ├── cart.html                   # Cart, quantity controls & coupon form
│   │   ├── checkout.html               # Shipping details & Pay Now page
│   │   ├── styles.css                  # Responsive high-contrast CSS
│   │   └── app.js                      # Cart logic, paise math, double-click & timeout guards
│   ├── server.js                       # Express backend + in-memory orders
│   └── package.json
├── playwright-tests/                   # Separate Playwright + TypeScript test suite
│   ├── pages/                          # Page Object Model classes
│   │   ├── HomePage.ts
│   │   ├── CartPage.ts
│   │   └── CheckoutPage.ts
│   ├── tests/
│   │   ├── cart-and-coupon.spec.ts
│   │   ├── payment-mocking.spec.ts
│   │   ├── duplicate-order.spec.ts
│   │   └── accessibility.spec.ts
│   ├── playwright.config.ts            # Browsers, mobile viewport, webServer & reports
│   ├── tsconfig.json
│   └── package.json
├── docs/
│   ├── screenshots/                    # Real screenshots taken by capture-screenshots.mjs
│   ├── capture-screenshots.mjs         # Helper script to regenerate screenshots
│   ├── TEST_PLAN.md                    # Test matrix, verified counts & BUG-001 notes
│   └── INTERVIEW_GUIDE.md              # Java/Selenium -> Playwright Q&A notes
├── .github/workflows/playwright.yml    # GitHub Actions workflow (runs tests + uploads report)
├── package.json                        # Shortcut scripts at repo root
└── README.md
```

---

## How to Run Locally

You need **Node.js 18+** (tested on `v24.15.0`).

```bash
# 1. Clone the repo
git clone https://github.com/Sowmya14aa/shopcheck-ecommerce-qa.git
cd shopcheck-ecommerce-qa

# 2. Install packages for both folders
npm --prefix demo-shop install
npm --prefix playwright-tests install

# 3. Download Chromium and Firefox for Playwright
npx --prefix playwright-tests playwright install chromium firefox

# 4. Run all 45 tests (starts and stops demo-shop automatically)
npm test

# 5. Open the interactive HTML report
npm run report
```

To run just one browser or only accessibility tests:
```bash
npm --prefix playwright-tests run test:chromium
npm --prefix playwright-tests run test:firefox
npm --prefix playwright-tests run test:mobile
npm --prefix playwright-tests run test:a11y
```

To browse the demo store yourself without running tests:
```bash
npm run start:shop
# then open http://localhost:3000
```

---

## Extra Docs
- [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md) — full test case list, latest counts, and `BUG-001` details
- [`docs/INTERVIEW_GUIDE.md`](docs/INTERVIEW_GUIDE.md) — short Q&A mapping Playwright concepts to Java/Selenium equivalents
