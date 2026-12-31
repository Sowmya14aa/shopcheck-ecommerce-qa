import { test, expect } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { CartPage } from '../pages/CartPage';

/**
 * Suite 1: Cart & Coupon Math Tests
 *
 * Covers:
 *  - Adding and removing items
 *  - Quantity boundaries: 0 (removes item), 1 (minimum kept), max stock
 *  - Valid coupon (SAVE10 -> 10% off)
 *  - Expired coupon (OLD20 -> rejected)
 *  - Invalid coupon code (rejected)
 *  - Decimal & rounding accuracy (₹1299.99 x 3 = ₹3899.97, 10% = ₹390.00, total = ₹3509.97)
 */
test.describe('Cart & Coupon Math', () => {
  test('adds items to cart and removes an item cleanly', async ({ page }) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    await home.addProduct('mouse');
    await expect(home.cartCountBadge).toHaveText('1');

    await home.addProduct('stand');
    await expect(home.cartCountBadge).toHaveText('2');

    await home.goToCart();
    await expect(cart.emptyCartBox).toBeHidden();
    await expect(page.getByTestId('cart-item-mouse')).toBeVisible();
    await expect(page.getByTestId('cart-item-stand')).toBeVisible();

    // Remove the Laptop Stand and verify badge + subtotal update
    await cart.removeItem('stand');
    await expect(page.getByTestId('cart-item-stand')).toBeHidden();
    await expect(home.cartCountBadge).toHaveText('1');
    await expect(cart.subtotal).toHaveText('₹499.95');
  });

  test('quantity boundary: decreasing from 1 to 0 removes item', async ({ page }) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    await home.addProduct('mouse');
    await home.goToCart();

    // Start at quantity 1
    await expect(page.getByTestId('qty-mouse')).toHaveValue('1');

    // Click "-" to hit quantity 0 -> item should be removed and cart is empty
    await cart.decreaseQuantity('mouse');
    await expect(cart.emptyCartBox).toBeVisible();
    await expect(home.cartCountBadge).toHaveText('0');
  });

  test('quantity boundary: typing 0 removes item and exceeding max stock clamps', async ({ page }) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    // Laptop Stand has max stock = 2
    await home.addProduct('stand');
    await home.goToCart();

    // Try to set quantity to 9 -> app should clamp it back to max stock (2)
    await cart.setQuantity('stand', 9);
    await expect(page.getByTestId('qty-stand')).toHaveValue('2');
    await expect(cart.statusBanner).toContainText('Maximum stock reached for Laptop Stand (2 available).');
    await expect(cart.subtotal).toHaveText('₹1799.00'); // 2 x ₹899.50 = ₹1799.00

    // Now type 0 directly -> app should remove the item
    await cart.setQuantity('stand', 0);
    await expect(cart.emptyCartBox).toBeVisible();
  });

  test('applies valid coupon SAVE10 with accurate decimal rounding', async ({ page }) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    // USB-C Hub is ₹1299.99 -> add 3 so subtotal is ₹3899.97
    await home.addProduct('hub');
    await home.addProduct('hub');
    await home.addProduct('hub');
    await home.goToCart();

    // Verify exact subtotal before coupon
    await expect(cart.subtotal).toHaveText('₹3899.97');

    // Apply SAVE10: 10% of 389997 paise = 38999.7 paise -> rounds to 39000 paise (₹390.00)
    await cart.applyCoupon('SAVE10');
    await expect(cart.couponFeedback).toContainText('SAVE10 applied');
    await expect(cart.discount).toHaveText('-₹390.00');
    // Final total: ₹3899.97 - ₹390.00 = ₹3509.97
    await expect(cart.total).toHaveText('₹3509.97');
  });

  test('rejects expired coupon OLD20 and does not apply a discount', async ({ page }) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    await home.addProduct('keyboard'); // ₹2499.50
    await home.goToCart();

    await cart.applyCoupon('OLD20');
    await expect(cart.couponFeedback).toContainText('Coupon OLD20 has expired.');
    await expect(cart.discount).toHaveText('-₹0.00');
    await expect(cart.total).toHaveText('₹2499.50');
  });

  test('rejects unknown coupon code cleanly', async ({ page }) => {
    const home = new HomePage(page);
    const cart = new CartPage(page);

    await home.open();
    await home.addProduct('hub'); // ₹1299.99
    await home.goToCart();

    await cart.applyCoupon('FAKE99');
    await expect(cart.couponFeedback).toContainText('Invalid coupon code.');
    await expect(cart.discount).toHaveText('-₹0.00');
    await expect(cart.total).toHaveText('₹1299.99');
  });
});
