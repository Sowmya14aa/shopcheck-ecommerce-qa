/**
 * Captures real screenshots of the running ShopCheck demo shop (desktop + mobile)
 * and the generated Playwright HTML report for README documentation.
 *
 * Usage (from playwright-tests/):
 *   node ../docs/capture-screenshots.mjs
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const require = createRequire(path.join(rootDir, 'playwright-tests', 'package.json'));
const { chromium } = require('@playwright/test');

const outDir = path.join(rootDir, 'docs', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

async function waitForServer(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Demo server did not start in time.');
}

async function run() {
  const server = spawn('node', [path.join(rootDir, 'demo-shop', 'server.js')], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:3000/api/health');

    const browser = await chromium.launch();

    // 1. Desktop Home Page
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await desktop.newPage();
    await page.goto('http://127.0.0.1:3000/');
    await page.getByTestId('product-card-mouse').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outDir, '01-home-desktop.png'), fullPage: true });

    // 2. Desktop Cart with 3x Wireless Mouse + SAVE10 coupon applied ($59.97 - $6.00 = $53.97)
    await page.getByTestId('add-mouse').click();
    await page.getByTestId('add-mouse').click();
    await page.getByTestId('add-mouse').click();
    await page.getByTestId('nav-cart').click();
    await page.getByTestId('coupon-input').fill('SAVE10');
    await page.getByTestId('apply-coupon-btn').click();
    await page.getByTestId('summary-total').waitFor({ state: 'visible' });
    await page.waitForFunction(
      () => document.querySelector('[data-testid="summary-total"]')?.textContent === '$53.97'
    );
    await page.screenshot({ path: path.join(outDir, '02-cart-save10.png'), fullPage: true });

    // 3. Desktop Checkout with mocked 402 Payment Declined alert
    await page.route('**/api/checkout', async (route) => {
      await route.fulfill({
        status: 402,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Card declined: insufficient funds.' })
      });
    });
    await page.getByTestId('proceed-checkout-btn').click();
    await page.getByTestId('customer-name').fill('Asha Verma');
    await page.getByTestId('customer-email').fill('asha@example.com');
    await page.getByTestId('customer-address').fill('42 MG Road, Bengaluru');
    await page.getByTestId('pay-now-btn').click();
    await page.getByTestId('payment-error').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outDir, '03-checkout-declined-402.png'), fullPage: true });

    // 4. Desktop Order Confirmation (200 OK)
    await page.unroute('**/api/checkout');
    await page.getByTestId('pay-now-btn').click();
    await page.getByTestId('order-confirmation').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outDir, '04-order-confirmed.png'), fullPage: true });

    await desktop.close();

    // 5. Mobile Viewport (375x812) Home Page
    const mobile = await browser.newContext({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true
    });
    const mPage = await mobile.newPage();
    await mPage.goto('http://127.0.0.1:3000/');
    await mPage.getByTestId('product-card-mouse').waitFor({ state: 'visible' });
    await mPage.screenshot({ path: path.join(outDir, '05-home-mobile-375x812.png'), fullPage: true });
    await mobile.close();

    // 6. Playwright HTML Report (if generated)
    const reportPath = path.join(rootDir, 'playwright-tests', 'playwright-report', 'index.html');
    if (fs.existsSync(reportPath)) {
      const repCtx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
      const repPage = await repCtx.newPage();
      await repPage.goto(`file:///${reportPath.replace(/\\/g, '/')}`);
      await repPage.waitForTimeout(800);
      await repPage.screenshot({ path: path.join(outDir, '06-playwright-html-report.png'), fullPage: false });
      await repCtx.close();
    }

    await browser.close();
    console.log('Saved screenshots to', outDir);
  } finally {
    server.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
