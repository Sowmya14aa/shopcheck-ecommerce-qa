# ShopCheck

A simple e-commerce checkout testing project built using Playwright and TypeScript.

Live test report: https://sowmya14aa.github.io/shopcheck-ecommerce-qa/
GitHub Actions runs: https://github.com/Sowmya14aa/shopcheck-ecommerce-qa/actions

I made this project to practice real checkout QA scenarios that go beyond basic login tests. My main language is Java (with basic React/TypeScript), so I kept the code short, simple, and well commented without complicated TypeScript generics so it is easy to read and explain in an interview.

## What is inside

There are two main folders:

1. `demo-shop/` - a small demo online store built with Node.js, Express, and plain HTML, CSS, and JavaScript. No database is used; products and orders stay in memory.
2. `playwright-tests/` - the Playwright + TypeScript test suite that tests the store end to end.

## About the demo shop

Products use Indian Rupee (`₹`) prices:
- Wireless Mouse - `₹499.95` (stock: 5)
- Mechanical Keyboard - `₹2499.50` (stock: 3)
- USB-C Hub - `₹1299.99` (stock: 4)
- Laptop Stand - `₹899.50` (stock: 2)

Prices are stored as whole-number paise (for example, `129999` for `₹1299.99`) so JavaScript floating-point math does not cause wrong totals. Values are converted back to `₹` only when displayed.

Supported coupons:
- `SAVE10` - valid, gives 10% off the subtotal
- `OLD20` - expired, shows an expiry message and applies no discount
- Any other code - rejected as invalid

Backend API endpoints in `demo-shop/server.js`:
- `GET /api/health` - lets Playwright know the server is ready
- `GET /api/products` - returns the 4 products
- `POST /api/coupon` - checks whether a coupon is valid, expired, or invalid
- `POST /api/checkout` - validates the order and saves it using an `Idempotency-Key`
- `GET /api/orders` - returns all saved orders (used by tests to verify no duplicate orders)
- `POST /api/reset` - clears orders in memory before the duplicate-order tests run

## What the tests check

The test files follow the Page Object Model (`playwright-tests/pages/HomePage.ts`, `CartPage.ts`, and `CheckoutPage.ts`), similar to Java Selenium projects. Elements use `data-testid` attributes so tests do not break if CSS changes.

1. `cart-and-coupon.spec.ts`
   - Adding items, checking the cart count badge, and removing an item
   - Quantity boundaries: clicking minus from 1 to 0 removes the item, typing 0 removes it, and typing a number above max stock (for example 9 on Laptop Stand with stock 2) clamps it back to 2 with a warning
   - Rounding check with `SAVE10`: 3 x USB-C Hub (`₹1299.99`) = `₹3899.97`, 10% discount rounds to `₹390.00`, final total = `₹3509.97`
   - Rejecting expired coupon (`OLD20`) and unknown coupon (`FAKE99`)

2. `payment-mocking.spec.ts`
   - Uses Playwright `page.route()` to intercept `/api/checkout` inside the browser without changing the real server
   - Tests four cases: `200 SUCCESS` (order confirmed and cart clears), `402 DECLINED` (error shown and cart stays intact), `TIMEOUT` (response delayed past the app's 4-second timeout so the timeout message appears), and `500 SERVER ERROR` (error message shown and cart stays intact)

3. `duplicate-order.spec.ts`
   - Rapidly double-clicking Pay Now should send only 1 request and create only 1 order (the button disables and a flag blocks a second submit while the request is running)
   - Sending the same `Idempotency-Key` twice to `POST /api/checkout` returns the original order (`duplicate: true`) instead of creating a second one

4. `accessibility.spec.ts`
   - Runs `@axe-core/playwright` with WCAG 2 A/AA rules on the Home, Cart, and Checkout pages
   - Checks for missing form labels, missing image alt text, low contrast, and heading/landmark issues
   - Attaches the JSON scan output to the Playwright HTML report

## Test setup and latest results

Tests run on three targets configured in `playwright.config.ts`:
- Chromium (`1280x720`)
- Firefox (`1280x720`)
- Mobile Chromium (`375x812`)

Playwright automatically starts `demo-shop` before running tests and stops it afterward. On failure, it saves a screenshot and a Trace Viewer zip file (`trace: 'retain-on-failure'`). Tests run with `workers: 1` because orders are stored in memory and reset between duplicate-order tests.

Latest local run (`npm test`):
- Total tests: 45 (15 tests x 3 targets)
- Passed: 45
- Failed: 0
- Skipped/Flaky: 0
- Time taken: 1.2m

Latest accessibility scan results:
- Home page: 16 rules passed, 0 violations
- Cart page: 21 rules passed, 0 violations
- Checkout page: 18 rules passed, 0 violations

## Bug found while checking screenshots

After the first test run, I opened the screenshots and saw a real UI bug (`BUG-001`): the empty-cart box stayed visible above the cart items and checkout form, and the checkout form stayed visible below the order confirmation box.

This happened because `.card { display: flex; }` and `.layout-two-col { display: grid; }` had higher CSS priority than the browser's default `[hidden] { display: none; }` rule. I fixed it by adding `[hidden] { display: none !important; }` in `demo-shop/public/styles.css`, added `toBeHidden()` checks in the tests, re-ran all 45 tests, and took fresh screenshots.

## Folder structure

```text
shopcheck-ecommerce-qa/
├── demo-shop/
│   ├── public/
│   │   ├── images/
│   │   ├── index.html
│   │   ├── cart.html
│   │   ├── checkout.html
│   │   ├── styles.css
│   │   └── app.js
│   ├── server.js
│   └── package.json
├── playwright-tests/
│   ├── pages/
│   │   ├── HomePage.ts
│   │   ├── CartPage.ts
│   │   └── CheckoutPage.ts
│   ├── tests/
│   │   ├── cart-and-coupon.spec.ts
│   │   ├── payment-mocking.spec.ts
│   │   ├── duplicate-order.spec.ts
│   │   └── accessibility.spec.ts
│   ├── playwright.config.ts
│   ├── tsconfig.json
│   └── package.json
├── docs/
│   ├── screenshots/
│   ├── capture-screenshots.mjs
│   ├── TEST_PLAN.md
│   └── INTERVIEW_GUIDE.md
├── .github/workflows/playwright.yml
├── package.json
└── README.md
```

## How to run on your machine

You need Node.js 18 or newer.

```bash
git clone https://github.com/Sowmya14aa/shopcheck-ecommerce-qa.git
cd shopcheck-ecommerce-qa

npm --prefix demo-shop install
npm --prefix playwright-tests install
npx --prefix playwright-tests playwright install chromium firefox

npm test
npm run report
```

To run one target or one suite:

```bash
npm --prefix playwright-tests run test:chromium
npm --prefix playwright-tests run test:firefox
npm --prefix playwright-tests run test:mobile
npm --prefix playwright-tests run test:a11y
```

To open the demo store manually:

```bash
npm run start:shop
```

Then visit `http://localhost:3000`.

## Screenshots

Home page:
![Home page](docs/screenshots/01-home-desktop.png)

Cart page with `SAVE10` coupon (`3 x ₹1299.99 = ₹3899.97`, discount `-₹390.00`, total `₹3509.97`):
![Cart page](docs/screenshots/02-cart-save10.png)

Mocked payment declined (`HTTP 402`):
![Payment declined](docs/screenshots/03-checkout-declined-402.png)

Order confirmation:
![Order confirmed](docs/screenshots/04-order-confirmed.png)

Mobile view (`375x812`):
![Mobile home page](docs/screenshots/05-home-mobile-375x812.png)

Playwright HTML report:
![Playwright HTML report](docs/screenshots/06-playwright-html-report.png)

## Other docs

- `docs/TEST_PLAN.md` - full list of test cases and bug notes
- `docs/INTERVIEW_GUIDE.md` - simple notes comparing Java/Selenium concepts to Playwright
