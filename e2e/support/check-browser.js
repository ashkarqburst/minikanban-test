// Launches the browser the tests will use and prints which one it is.
// Run from e2e/:  node support/check-browser.js
// Exit code 0 means Playwright can open a page; anything else prints why.
const { chromium } = require('@playwright/test');
const { resolveBrowser } = require('./browser');

(async () => {
  const { launchOptions, description } = resolveBrowser();
  console.log(`Browser: ${description}`);
  let browser;
  try {
    browser = await chromium.launch(launchOptions);
    const page = await browser.newPage();
    await page.setContent('<title>ok</title>');
    console.log(`Launched ${browser.version()}, page title "${await page.title()}"`);
  } catch (error) {
    console.error(`Could not launch the browser: ${String(error.message).split('\n')[0]}`);
    console.error('Set E2E_CHROME_PATH to a Chrome/Chromium binary, or write its path to e2e/.chrome-path.');
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
})();
