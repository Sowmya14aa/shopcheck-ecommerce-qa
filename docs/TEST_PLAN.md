# ShopCheck — Test Plan & Verified Execution Summary

## 1. Scope
Automated end-to-end, network-mocking, idempotency, cross-browser/mobile, and accessibility verification for the **ShopCheck Demo Shop** checkout flow.

- **Application Under Test (AUT):** `demo-shop/` (Node.js + Express + plain HTML/CSS/JS, in-memory store, zero database)
- **Test Framework:** Playwright + TypeScript (`@playwright/test` `^1.51.1`)
- **Accessibility Engine:** `@axe-core/playwright` (`^4.10.1`, WCAG 2.0/2.1 Level A & AA)
- **Browser & Viewport Matrix:**
  - `chromium` — Desktop Chrome (`1280×720`)
  - `firefox` — Desktop Firefox (`1280×720`)
  - `mobile-chrome` — Mobile Chromium (`375×812`, `isMobile: true`, `hasTouch: true`)

---

## 2. Test Coverage Matrix

| Spec File | Test Case | What It Proves |
|---|---|---|
| `cart-and-coupon.spec.ts` | Adds items to cart and removes an item cleanly | Cart badge, item removal, subtotal update, empty-cart box hidden |
| `cart-and-coupon.spec.ts` | Quantity boundary: decreasing from `1` to `0` removes item | Lower boundary removes item safely |
| `cart-and-coupon.spec.ts` | Quantity boundary: typing `0` removes item and exceeding max stock clamps | Upper boundary (`Laptop Stand`, stock `2`) clamps cleanly with warning |
| `cart-and-coupon.spec.ts` | Applies valid coupon `SAVE10` with accurate decimal rounding | `3 × ₹1299.99 = ₹3899.97`, `10%` rounds half-up to `₹390.00`, total `₹3509.97` |
| `cart-and-coupon.spec.ts` | Rejects expired coupon `OLD20` | Shows expiry error, discount stays `-₹0.00` |
| `cart-and-coupon.spec.ts` | Rejects unknown coupon code (`FAKE99`) | Shows invalid message, total unchanged |
| `payment-mocking.spec.ts` | `SUCCESS (200)` via `page.route()` | Confirmation card renders mocked Order ID, hides checkout form, clears cart |
| `payment-mocking.spec.ts` | `DECLINED (402)` via `page.route()` | Shows decline alert, preserves cart, re-enables **Pay Now** |
| `payment-mocking.spec.ts` | `TIMEOUT` via delayed `page.route()` | Triggers client `AbortController` timeout alert (`4000ms`), preserves cart |
| `payment-mocking.spec.ts` | `SERVER ERROR (500)` via `page.route()` | Shows error banner, preserves cart, re-enables **Pay Now** |
| `duplicate-order.spec.ts` | Rapid double-click on **Pay Now** | Only `1` request sent and only `1` order created on server |
| `duplicate-order.spec.ts` | Direct API replay with same `Idempotency-Key` | Returns original order (`duplicate: true`); order count remains `1` |
| `accessibility.spec.ts` | Home page (`/`), Cart (`/cart.html`), Checkout (`/checkout.html`) | WCAG 2 A/AA axe scan passes with `0` violations |

---

## 3. Actual Executed Run Results (Final Verified Run)

- **Command:** `npm test` (inside `playwright-tests/`)
- **Total Tests Executed:** **45** (`15` test cases × `3` targets)
- **Passed:** **45**
- **Failed:** **0**
- **Flaky / Skipped:** **0**
- **Total Duration:** **1.2m**

### Automated Accessibility Scan (`@axe-core/playwright`, `wcag2a` + `wcag2aa`)

| Page | Rules Passed | Violations | Browsers Verified |
|---|---|---|---|
| Home (`/`) | 16 | 0 | Chromium, Firefox, Mobile (`375×812`) |
| Cart (`/cart.html`) | 21 | 0 | Chromium, Firefox, Mobile (`375×812`) |
| Checkout (`/checkout.html`) | 18 | 0 | Chromium, Firefox, Mobile (`375×812`) |

---

## 4. Real Defect Caught & Fixed During Verification

| ID | Severity | Area | Finding | Fix & Regression Test |
|---|---|---|---|---|
| `BUG-001` | Medium (UI) | Cart & Checkout CSS | `.card { display: flex; }` and `.layout-two-col { display: grid; }` overrode the browser's default `[hidden] { display: none; }`, causing the "Your cart is empty" card and checkout form to stay visible simultaneously. Caught during visual screenshot review. | Added `[hidden] { display: none !important; }` in `demo-shop/public/styles.css` and added `toBeHidden()` assertions in `cart-and-coupon.spec.ts` and `payment-mocking.spec.ts`. Re-ran all 45 tests (`45 passed`, `1.2m`). |
