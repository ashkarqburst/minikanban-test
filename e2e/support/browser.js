// Chooses the browser Playwright launches.
//
//   bundled  Playwright's own Chromium (`npx playwright install chromium`). Used when it is installed.
//   system   A Chrome/Chromium already on the machine, such as the headless Chrome in a Kiro Web sandbox,
//            where the Playwright download is blocked.
//
// E2E_BROWSER=bundled|system forces a choice. Unset means: bundled if installed, otherwise system.
// The system browser is looked up in this order:
//   E2E_CHROME_PATH, CHROME_BIN, CHROME_PATH, the first line of e2e/.chrome-path, well-known install
//   locations, then the names below on PATH.
//
// Plain JavaScript on purpose: support/check-browser.js runs it with node, without the TypeScript loader.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const NAMES = ['google-chrome-stable', 'google-chrome', 'chrome', 'chromium', 'chromium-browser', 'chrome-headless-shell'];
const KNOWN_PATHS = [
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/opt/google/chrome/chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  '/usr/local/bin/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];
const PATH_FILE = path.resolve(__dirname, '../.chrome-path');

function isFile(p) {
  try {
    return !!p && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function onPath(name) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  const result = spawnSync(finder, [name], { encoding: 'utf8' });
  if (result.status !== 0) return undefined;
  return result.stdout.split(/\r?\n/).map((l) => l.trim()).find(isFile);
}

function findSystemChrome() {
  const fromEnv = [process.env.E2E_CHROME_PATH, process.env.CHROME_BIN, process.env.CHROME_PATH];
  for (const p of fromEnv) if (isFile(p)) return { path: p, source: 'environment variable' };

  if (isFile(PATH_FILE)) {
    const p = fs.readFileSync(PATH_FILE, 'utf8').split(/\r?\n/)[0].trim();
    if (isFile(p)) return { path: p, source: 'e2e/.chrome-path' };
  }
  for (const p of KNOWN_PATHS) if (isFile(p)) return { path: p, source: 'known location' };
  for (const name of NAMES) {
    const p = onPath(name);
    if (p) return { path: p, source: `PATH (${name})` };
  }
  return undefined;
}

function bundledInstalled() {
  try {
    const { chromium } = require('@playwright/test');
    return isFile(chromium.executablePath());
  } catch {
    return false;
  }
}

/** Returns { launchOptions, description }. launchOptions is {} when Playwright's own Chromium is used. */
function resolveBrowser() {
  const wanted = process.env.E2E_BROWSER;
  if (wanted !== 'system' && (wanted === 'bundled' || bundledInstalled())) {
    return { launchOptions: {}, description: 'Playwright bundled Chromium' };
  }
  const found = findSystemChrome();
  if (!found) {
    return {
      launchOptions: {},
      description: 'no system Chrome found; falling back to Playwright bundled Chromium (set E2E_CHROME_PATH to fix)',
      missing: true,
    };
  }
  return {
    // A container usually runs as root, where Chrome refuses to start without --no-sandbox.
    launchOptions: { executablePath: found.path, args: ['--no-sandbox', '--disable-dev-shm-usage'] },
    description: `system Chrome at ${found.path} (found via ${found.source})`,
  };
}

module.exports = { resolveBrowser, findSystemChrome, bundledInstalled };
