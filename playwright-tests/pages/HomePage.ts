import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object Model for the Home Page (index.html)
 *
 * Just like in Java Selenium POM, we keep locators and page actions in one
 * simple class so tests read like plain English.
 */
export class HomePage {
  readonly page: Page;
  readonly cartCountBadge: Locator;
  readonly statusBanner: Locator;
  readonly cartNavLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.cartCountBadge = page.getByTestId('cart-count');
    this.statusBanner = page.getByTestId('status-banner');
    this.cartNavLink = page.getByTestId('nav-cart');
  }

  // Open the shop home page and wait until product cards finish loading
  async open() {
    await this.page.goto('/');
    await expect(this.page.getByTestId('product-card-mouse')).toBeVisible();
  }

  // Click "Add to Cart" for a given product id (mouse, keyboard, hub, stand)
  async addProduct(productId: string) {
    await this.page.getByTestId(`add-${productId}`).click();
  }

  // Navigate to the Cart page via the top navigation bar
  async goToCart() {
    await this.cartNavLink.click();
    await expect(this.page).toHaveURL(/\/cart\.html$/);
  }
}
