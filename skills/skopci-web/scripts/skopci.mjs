#!/usr/bin/env node
// skopci-web: open a website in headless Chrome, close overlays, measure its style, take screenshots.
// Usage: node skopci.mjs <url> [output-folder]
// Writes: tokens.txt, snimka-1440-vrch.png, snimka-1440-cela.png, snimka-390-cela.png
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [, , rawUrl, rawOut] = process.argv;

function fail(message, code = 1) {
  console.error(`CHYBA / ERROR: ${message}`);
  process.exit(code);
}

if (!rawUrl) fail('Missing URL. Usage: node skopci.mjs <url> [output-folder]', 2);
// Only web pages: a bare host gets https://, any other scheme (file:, javascript:, data:) is refused.
if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl) && !/^https?:\/\//i.test(rawUrl)) fail(`Only http(s) web addresses: ${rawUrl}`, 2);
let url;
try {
  url = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
} catch {
  fail(`Not a valid web address: ${rawUrl}`, 2);
}
if (!url.hostname.includes('.') && url.hostname !== 'localhost') fail(`Not a valid web address: ${rawUrl}`, 2);
const outDir = resolve(rawOut || join('skopci', url.hostname.replace(/^www\./, '')));

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  fail(`playwright-core is not installed. Run once: npm install --prefix "${resolve(here, '..')}"`, 3);
}

async function launch() {
  // Prefer the user's installed Google Chrome (no download); fall back to Playwright's own Chromium.
  try {
    return await chromium.launch({ channel: 'chrome', headless: true });
  } catch (chromeError) {
    try {
      return await chromium.launch({ headless: true });
    } catch {
      const said = String(chromeError.message).split('\n')[0];
      // An installed Chrome that dies at start is almost always an agent sandbox (Codex blocks it),
      // not a missing browser: "No browser found" there sends the user to reinstall Chrome for nothing.
      if (/has been closed|sandbox|Operation not permitted/i.test(said)) {
        fail(
          'Chrome is installed but could not start. If an agent runs this inside a sandbox (Codex does),\n' +
            'run the same command outside the sandbox: the agent asks you to approve it.\n' +
            `(Chrome said: ${said})`,
          4,
        );
      }
      fail(
        'No browser found. Install Google Chrome, or run once: npx playwright-core install chromium\n' +
          `(Chrome said: ${said})`,
        4,
      );
    }
  }
}

// Bars and dialogs over the site (cookie consent, country/language pickers, newsletters).
// Left open, the extractor measures THEIR buttons and colours as if they were the site's own
// (apple.com: the country picker's black "Pokračovať" became the site's first button).
async function closeOverlays(page) {
  return page.evaluate(() => {
    const closed = [];
    const overlayRe = /cookie|consent|gdpr|privacy|onetrust|didomi|cookiebot|usercentrics|cmp|locale|region|country|newsletter|modal|popup|banner/i;
    const acceptRe = /^(accept( all)?|allow( all)?|agree|i agree|ok|got it|súhlasím|prijať( všetko)?|povoliť( všetko)?|rozumiem|akceptovať( všetko)?|souhlasím|přijmout( vše)?)$/i;
    const closeRe = /close|zavrie|zavři|dismiss|zatvor/i;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const inOverlay = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const tag = `${n.id} ${typeof n.className === 'string' ? n.className : ''} ${n.getAttribute('role') || ''} ${n.getAttribute('aria-label') || ''}`;
        if (overlayRe.test(tag) || n.getAttribute('role') === 'dialog' || n.getAttribute('aria-modal') === 'true') return true;
        const pos = getComputedStyle(n).position;
        if (pos === 'fixed' || pos === 'sticky') return /cookie|consent|súhlas|krajin|country|region|language|jazyk/i.test(n.textContent || '');
      }
      return false;
    };
    for (const b of document.querySelectorAll('button, [role="button"], a')) {
      if (!visible(b)) continue;
      const text = (b.textContent || '').trim();
      const label = `${b.getAttribute('aria-label') || ''} ${b.getAttribute('title') || ''}`;
      const nearTop = b.getBoundingClientRect().top + scrollY < 160;
      const isAccept = acceptRe.test(text) && inOverlay(b);
      const isClose = closeRe.test(label + ' ' + text) && (inOverlay(b) || (nearTop && /krajin|country|region|locale|jazyk|language/i.test(label)));
      if (isAccept || isClose) {
        closed.push((label.trim() || text).slice(0, 60));
        b.click();
      }
    }
    return closed;
  });
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await wait(250);
    }
    window.scrollTo(0, 0);
    await wait(600);
  });
}

async function open(browser, width, height, mobile) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'sk-SK',
  });
  const page = await context.newPage();
  try {
    await page.goto(url.href, { waitUntil: 'load', timeout: 45000 });
  } catch (e) {
    fail(`The page did not load: ${url.href} (${String(e.message).split('\n')[0]})`, 5);
  }
  await page.waitForTimeout(1500);
  const closed = await closeOverlays(page);
  await page.waitForTimeout(800);
  await scrollThrough(page);
  return { page, context, closed };
}

mkdirSync(outDir, { recursive: true });
const browser = await launch();
try {
  const desktop = await open(browser, 1440, 900, false);
  const extractor = readFileSync(join(here, 'meraj-styl.js'), 'utf8');
  await desktop.page.evaluate(extractor);
  const tokens = await desktop.page.evaluate(() => window.__styleTokens || '');
  if (!tokens) fail('The style extractor returned nothing (the site may block scripts).', 6);

  const header = [
    `URL: ${url.href}`,
    `MEASURED: ${new Date().toISOString().slice(0, 10)}, viewport 1440x900`,
    `CLOSED-OVERLAYS: ${desktop.closed.length ? desktop.closed.join(' | ') : 'none'}`,
    '',
  ].join('\n');
  writeFileSync(join(outDir, 'tokens.txt'), header + tokens + '\n');
  await desktop.page.screenshot({ path: join(outDir, 'snimka-1440-vrch.png') });
  await desktop.page.screenshot({ path: join(outDir, 'snimka-1440-cela.png'), fullPage: true });
  await desktop.context.close();

  const mobile = await open(browser, 390, 844, true);
  await mobile.page.screenshot({ path: join(outDir, 'snimka-390-cela.png'), fullPage: true });
  await mobile.context.close();

  console.log(`OK ${outDir}`);
  console.log('Files: tokens.txt, snimka-1440-vrch.png, snimka-1440-cela.png, snimka-390-cela.png');
  console.log(`Closed overlays: ${desktop.closed.length ? desktop.closed.join(' | ') : 'none'}`);
} finally {
  await browser.close();
}
