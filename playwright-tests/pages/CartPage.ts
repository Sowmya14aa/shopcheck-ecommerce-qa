import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object Model for the Cart Page (cart.html)
 */
export class CartPage {
  readonly page: Page;
  readonly statusBanner: Locator;
  readonly emptyCartBox: Locator;
  readonly couponInput: Locator;
  readonly applyCouponButton: Locator;
  readonly removeCouponButton: Locator;
  readonly couponFeedback: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly total: Locator;
  readonly proceedButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.statusBanner = page.getByTestId('status-banner');
    this.emptyCartBox = page.getByTestId('empty-cart');
    this.couponInput = page.getByTestId('coupon-input');
    this.applyCouponButton = page.getByTestId('apply-coupon-btn');
    this.removeCouponButton = page.getByTestId('remove-coupon-btn');
    this.couponFeedback = page.getByTestId('coupon-feedback');
    this.subtotal = page.getByTestId('summary-subtotal');
    this.discount = page.getByTestId('summary-discount');
    this.total = page.getByTestId('summary-total');
    this.proceedButton = page.getByTestId('proceed-checkout-btn');
  }

  async open() {
    await this.page.goto('/cart.html');
  }

  // Click the "+" button for a product
  async increaseQuantity(productId: string) {
    await this.page.getByTestId(`inc-${productId}`).click();
  }

  // Click the "-" button for a product
  async decreaseQuantity(productId: string) {
    await this.page.getByTestId(`dec-${productId}`).click();
  }

  // Type a quantity directly into the number box and trigger change
  async setQuantity(productId: string, qty: number) {
    const input = this.page.getByTestId(`qty-${productId}`);
    await input.fill(String(qty));
    await input.press('Tab');
  }

  // Click the "Remove" button for a product
  async removeItem(productId: string) {
    await this.page.getByTestId(`remove-${productId}`).click();
  }

  // Enter a coupon code and submit it
  async applyCoupon(code: string) {
    await this.couponInput.fill(code);
    await this.applyCouponButton.click();
  }

  async goToCheckout() {
    await this.proceedButton.click();
    await expect(this.page).toHaveURL(/\/checkout\.html$/);
  }
}
