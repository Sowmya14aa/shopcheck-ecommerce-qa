import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HomePage } from '../pages/HomePage';
import { CartPage } from '../pages/CartPage';

/**
 * Suite 4: Automated Accessibility Checks (@axe-core/playwright)
 *
 * Scans Home, Cart, and Checkout pages against WCAG 2.0/2.1 Level A & AA rules:
 *  - Missing form labels
 *  - Low color contrast
 *  - Missing image alt text
 *  - Landmark / heading structure issues
 */
test.describe('Accessibility (WCAG 2 A/AA)', () => {
  test('Home page has zero axe WCAG A/AA violations', async ({ page }, testInfo) => {
    const home = new HomePage(page);
    await home.open();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    await testInfo.attach('axe-home.json', {
      body: JSON.stringify(
        {
          page: 'Home',
          passes: results.passes.length,
          violations: results.violations
        },
        null,
        2
      ),
      contentType: 'application/json'
    });

    console.log(`[a11y] Home: ${results.passes.length} rules passed, ${results.violations.length} violations`);
    expect(results.violations).toEqual([]);
  });

  test('Cart page has zero axe WCAG A/AA violations', async ({ page }, testInfo) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    await home.addProduct('mouse');
    await home.goToCart();
    await expect(cart.subtotal).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    await testInfo.attach('axe-cart.json', {
      body: JSON.stringify(
        {
          page: 'Cart',
          passes: results.passes.length,
          violations: results.violations
        },
        null,
        2
      ),
      contentType: 'application/json'
    });

    console.log(`[a11y] Cart: ${results.passes.length} rules passed, ${results.violations.length} violations`);
    expect(results.violations).toEqual([]);
  });

  test('Checkout page has zero axe WCAG A/AA violations', async ({ page }, testInfo) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    await home.addProduct('mouse');
    await home.goToCart();
    await cart.goToCheckout();
    await expect(page.getByTestId('pay-now-btn')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    await testInfo.attach('axe-checkout.json', {
      body: JSON.stringify(
        {
          page: 'Checkout',
          passes: results.passes.length,
          violations: results.violations
        },
        null,
        2
      ),
      contentType: 'application/json'
    });

    console.log(`[a11y] Checkout: ${results.passes.length} rules passed, ${results.violations.length} violations`);
    expect(results.violations).toEqual([]);
  });
});
