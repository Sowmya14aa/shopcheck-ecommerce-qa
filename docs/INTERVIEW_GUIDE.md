# ShopCheck Interview Guide (Java / Selenium → Playwright + TypeScript)

This quick guide helps a **Java-background CS fresher** explain every concept in **ShopCheck** clearly and confidently during QA Engineer, Automation Test Engineer, or Junior SDET interviews.

---

## 1. Quick Concept Mapping (Selenium Java → Playwright TS)

| Concept | Java + Selenium | Playwright + TypeScript (ShopCheck) |
|---|---|---|
| Test runner & config | `testng.xml` / JUnit | `playwright.config.ts` |
| Page Object Model | `HomePage.java` with `@FindBy` | `pages/HomePage.ts` with `Locator` |
| Waiting for elements | `WebDriverWait` + `ExpectedConditions` | **Built-in auto-waiting** + `expect(locator).toBeVisible()` |
| Assertions | `Assert.assertEquals(...)` | `await expect(...).toHaveText(...)` |
| Network mocking | Needs proxy (BrowserMob) or WireMock | **Built-in `page.route()`** |
| Failure replay | Custom screenshot listener | **Built-in Trace Viewer + screenshot on failure** |
| Accessibility scan | External axe CLI / Java wrapper | **`@axe-core/playwright` (`AxeBuilder`)** |
| Cross-browser + mobile | Separate grid / emulator config | `projects: ['chromium', 'firefox', 'mobile-chrome']` |

---

## 2. Top Interview Questions You Can Answer Using ShopCheck

### Q1. How do you test payment failures without breaking the real backend?
> "I used Playwright's `page.route('**/api/checkout', ...)` to intercept browser requests and return mocked HTTP responses — `200 SUCCESS`, `402 DECLINED`, `500 SERVER ERROR`, and a delayed `TIMEOUT` that triggers the client's 4-second `AbortController`. That lets us verify error banners, cart preservation, and retryability safely and deterministically."

### Q2. How did you prevent duplicate orders on double-click?
> "Both on the client **and** the server (defense in depth):
> 1. **Client side:** On the first click of **Pay Now**, we set `isSubmittingPayment = true` and disable the button so rapid double-clicks only fire **1 request**.
> 2. **Server side:** Every checkout attempt generates a unique `Idempotency-Key` header. The Express server stores processed keys in a `Map`. If a retry sends the same key, the server returns the original order (`duplicate: true`) instead of creating a second one."

### Q3. Why did you store prices in integer paise instead of decimals?
> "In JavaScript (and Java `double`), floating-point math can produce bugs like `1299.99 * 3 = 3899.9700000000003`. Storing prices in integer paise (`129999` for `₹1299.99`) and rounding discounts with `Math.round()` avoids those bugs — for example, `10%` off `₹3899.97` (`38999.7` paise) rounds cleanly to `₹390.00`, giving a final total of `₹3509.97`."

### Q4. Why is `workers: 1` set in `playwright.config.ts`?
> "Our lightweight demo backend holds orders in memory and resets them before the duplicate-order tests (`POST /api/reset`). Running with `workers: 1` prevents parallel tests from resetting each other's order count mid-assertion. With a real database and isolated test users, we could scale up to parallel workers."

### Q5. What happens when a test fails?
> "Playwright automatically saves:
> - A **screenshot** (`screenshot: 'only-on-failure'`)
> - A **Trace Viewer zip** (`trace: 'retain-on-failure'`) so you can step through every click, DOM snapshot, console log, and network call visually
> - An interactive **HTML report** (`npm run report`)."

### Q6. What does `@axe-core/playwright` check?
> "It runs automated **WCAG 2.0/2.1 Level A & AA** audits inside the real rendered browser on the Home, Cart, and Checkout pages — catching missing form labels, missing image `alt` text, low color contrast, and landmark issues. It also attaches the JSON scan summary directly to the Playwright report."
