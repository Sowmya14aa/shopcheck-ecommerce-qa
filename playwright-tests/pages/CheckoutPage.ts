import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object Model for the Checkout Page (checkout.html)
 */
export class CheckoutPage {
  readonly page: Page;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly addressInput: Locator;
  readonly payNowButton: Locator;
  readonly errorBanner: Locator;
  readonly confirmationCard: Locator;
  readonly confirmOrderId: Locator;
  readonly confirmTotal: Locator;
  readonly confirmKey: Locator;
  readonly checkoutTotal: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nameInput = page.getByTestId('customer-name');
    this.emailInput = page.getByTestId('customer-email');
    this.addressInput = page.getByTestId('customer-address');
    this.payNowButton = page.getByTestId('pay-now-btn');
    this.errorBanner = page.getByTestId('payment-error');
    this.confirmationCard = page.getByTestId('order-confirmation');
    this.confirmOrderId = page.getByTestId('confirm-order-id');
    this.confirmTotal = page.getByTestId('confirm-total');
    this.confirmKey = page.getByTestId('confirm-key');
    this.checkoutTotal = page.getByTestId('checkout-total');
  }

  async open() {
    await this.page.goto('/checkout.html');
  }

  // Fill the shipping form with sample customer data
  async fillShippingDetails(
    name = 'Asha Verma',
    email = 'asha@example.com',
    address = '42 MG Road, Bengaluru'
  ) {
    await expect(this.nameInput).toBeVisible();
    await this.nameInput.fill(name);
    await this.emailInput.fill(email);
    await this.addressInput.fill(address);
  }

  async clickPayNow() {
    await this.payNowButton.click();
  }
}
