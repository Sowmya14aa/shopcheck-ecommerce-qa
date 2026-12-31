import { defineConfig, devices } from '@playwright/test';

/**
 * ShopCheck Playwright Configuration
 *
 * Java/Selenium parallel:
 *   This file plays the role of `testng.xml` + `WebDriverManager` setup.
 *   It defines browsers, mobile viewports, timeouts, reports, and how to
 *   auto-start the demo shop before tests run.
 */
export default defineConfig({
  // Folder containing our test spec files
  testDir: './tests',

  // Run tests one file at a time (sequentially per worker) because our
  // in-memory demo server resets orders in duplicate-order.spec.ts.
  // Keeping workers: 1 ensures zero race conditions against /api/orders.
  fullyParallel: false,
  workers: 1,

  // Fail CI if someone accidentally leaves test.only() in a file
  forbidOnly: !!process.env.CI,

  // Retry once on CI only (local runs fail fast so bugs are easy to see)
  retries: process.env.CI ? 1 : 0,

  // Maximum time for a single test (30 seconds)
  timeout: 30_000,

  // Reporters:
  //  - html: visual interactive report in playwright-report/
  //  - list: clean terminal summary while running
  //  - json: machine-readable results in test-results/results.json
  reporter: [
    ['html', { open: 'never' }],
    ['list'],
    ['json', { outputFile: 'test-results/results.json' }]
  ],

  // Shared settings for every browser project
  use: {
    baseURL: 'http://127.0.0.1:3000',

    // Save a screenshot ONLY when a test fails (keeps reports clean & fast)
    screenshot: 'only-on-failure',

    // Record step-by-step Trace Viewer zip ONLY when a test fails
    trace: 'retain-on-failure'
  },

  // Cross-browser + Mobile viewport matrix
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 }
      }
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1280, height: 720 }
      }
    },
    {
      name: 'mobile-chrome',
      use: {
        browserName: 'chromium',
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true
      }
    }
  ],

  // Automatically start the demo shop before running tests and stop it after
  webServer: {
    command: 'node ../demo-shop/server.js',
    url: 'http://127.0.0.1:3000/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 15_000
  }
});
