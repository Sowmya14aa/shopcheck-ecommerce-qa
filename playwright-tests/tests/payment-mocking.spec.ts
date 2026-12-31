import { test, expect, Page } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';

/**
 * Suite 2: Mocked Payment Failures (Network Interception)
 *
 * Uses Playwright's `page.route()` to intercept POST /api/checkout in the
 * browser — so we can test SUCCESS (200), DECLINED (402), TIMEOUT, and
 * SERVER ERROR (500) WITHOUT modifying or breaking the real server!
 */
test.describe('Payment Mocking with page.route()', () => {
  // Helper: put 1 Wireless Mouse (₹499.95) in cart and open checkout
  async function goToCheckoutWithItem(page: Page) {
    const home = new HomePage(page);
    const cart = new CartPage(page);
    const checkout = new CheckoutPage(page);

    await home.open();
    await home.addProduct('mouse');
    await home.goToCart();
    await cart.goToCheckout();
    await checkout.fillShippingDetails();
    return checkout;
  }

  test('SUCCESS (200): displays order confirmation and clears cart', async ({ page }) => {
    // Intercept /api/checkout and pretend payment succeeded
    await page.route('**/api/checkout', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          orderId: 'ORD-MOCK-200',
          status: 'confirmed',
          total: 499.95,
          idempotencyKey: 'mock-key-200'
        })
      });
    });

    const checkout = await goToCheckoutWithItem(page);
    await checkout.clickPayNow();

    await expect(checkout.confirmationCard).toBeVisible();
    await expect(page.locator('#checkout-layout')).toBeHidden();
    await expect(page.getByTestId('empty-checkout')).toBeHidden();
    await expect(checkout.confirmOrderId).toHaveText('ORD-MOCK-200');
    await expect(checkout.confirmTotal).toHaveText('₹499.95');
    await expect(page.getByTestId('cart-count')).toHaveText('0');
  });

  test('DECLINED (402): shows error message, keeps cart, and allows retry', async ({ page }) => {
    // Intercept /api/checkout and return HTTP 402 Payment Required
    await page.route('**/api/checkout', async (route) => {
      await route.fulfill({
        status: 402,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Card declined: insufficient funds.'
        })
      });
    });

    const checkout = await goToCheckoutWithItem(page);
    await checkout.clickPayNow();

    await expect(checkout.errorBanner).toBeVisible();
    await expect(checkout.errorBanner).toContainText('Card declined: insufficient funds.');
    // User should NOT lose their cart on a declined payment
    await expect(page.getByTestId('cart-count')).toHaveText('1');
    await expect(checkout.payNowButton).toBeEnabled();
    await expect(checkout.confirmationCard).toBeHidden();
  });

  test('TIMEOUT: shows timeout alert when payment gateway hangs', async ({ page }) => {
    // Delay the response longer than the app's 4-second AbortController timeout
    await page.route('**/api/checkout', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 4500));
      await route.abort('timedout').catch(() => {
        // Ignore if the browser already aborted the request at 4000ms
      });
    });

    const checkout = await goToCheckoutWithItem(page);
    await checkout.clickPayNow();

    await expect(checkout.errorBanner).toBeVisible({ timeout: 7000 });
    await expect(checkout.errorBanner).toContainText('timed out');
    await expect(page.getByTestId('cart-count')).toHaveText('1');
    await expect(checkout.payNowButton).toBeEnabled();
  });

  test('SERVER ERROR (500): shows friendly error and preserves cart', async ({ page }) => {
    // Intercept /api/checkout and simulate an unexpected backend crash
    await page.route('**/api/checkout', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Internal payment gateway error.'
        })
      });
    });

    const checkout = await goToCheckoutWithItem(page);
    await checkout.clickPayNow();

    await expect(checkout.errorBanner).toBeVisible();
    await expect(checkout.errorBanner).toContainText('Internal payment gateway error.');
    await expect(page.getByTestId('cart-count')).toHaveText('1');
    await expect(checkout.payNowButton).toBeEnabled();
  });
});
