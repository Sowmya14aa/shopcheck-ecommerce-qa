import { test, expect } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';

/**
 * Suite 3: Double-Click / Duplicate Order Protection
 *
 * Ensures a user cannot accidentally pay twice by double-clicking "Pay Now"
 * OR by a network retry re-sending the exact same Idempotency-Key.
 */
test.describe('Duplicate Order Protection (Idempotency)', () => {
  // Start each test with 0 orders on the in-memory backend
  test.beforeEach(async ({ request }) => {
    const res = await request.post('/api/reset');
    expect(res.ok()).toBeTruthy();
  });

  test('rapid double-click on Pay Now creates only 1 order', async ({ page, request }) => {
    let checkoutRequestCount = 0;
    const seenKeys: string[] = [];

    // Observe real requests to /api/checkout (slow down slightly so double-click overlaps)
    await page.route('**/api/checkout', async (route) => {
      checkoutRequestCount += 1;
      const key = route.request().headers()['idempotency-key'];
      if (key) seenKeys.push(key);
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    });

    const home = new HomePage(page);
    const cart = new CartPage(page);
    const checkout = new CheckoutPage(page);

    await home.open();
    await home.addProduct('mouse');
    await home.goToCart();
    await cart.goToCheckout();
    await checkout.fillShippingDetails();

    // Trigger two rapid clicks on "Pay Now"
    await checkout.payNowButton.click();
    await checkout.payNowButton.click({ force: true }).catch(() => {
      // Button is disabled after first click — force click tests the JS guard too
    });

    // Wait for Order Confirmation
    await expect(checkout.confirmationCard).toBeVisible();
    await expect(checkout.confirmOrderId).toHaveText('ORD-1001');

    // Client guard should send only 1 network request
    expect(checkoutRequestCount).toBe(1);
    expect(seenKeys.length).toBe(1);

    // Server should contain ONLY 1 order
    const ordersRes = await request.get('/api/orders');
    const ordersData = await ordersRes.json();
    expect(ordersData.count).toBe(1);
  });

  test('replaying the same Idempotency-Key returns the same order instead of duplicating', async ({ request }) => {
    const payload = {
      items: [{ id: 'stand', qty: 1 }],
      couponCode: 'SAVE10',
      customer: {
        name: 'Asha Verma',
        email: 'asha@example.com',
        address: '42 MG Road, Bengaluru'
      }
    };

    const headers = { 'Idempotency-Key': 'qa-replay-test-key-001' };

    // First call creates the order
    const firstRes = await request.post('/api/checkout', { headers, data: payload });
    expect(firstRes.status()).toBe(200);
    const firstOrder = await firstRes.json();
    expect(firstOrder.duplicate).toBe(false);
    expect(firstOrder.orderId).toBe('ORD-1001');

    // Second call with the EXACT same Idempotency-Key returns the original order
    const secondRes = await request.post('/api/checkout', { headers, data: payload });
    expect(secondRes.status()).toBe(200);
    const secondOrder = await secondRes.json();
    expect(secondOrder.duplicate).toBe(true);
    expect(secondOrder.orderId).toBe(firstOrder.orderId);

    // Backend still has ONLY 1 order stored
    const ordersRes = await request.get('/api/orders');
    const ordersData = await ordersRes.json();
    expect(ordersData.count).toBe(1);
  });
});
