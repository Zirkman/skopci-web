#!/usr/bin/env node
// skopci-web: open a website in headless Chrome, close overlays, measure its style, take screenshots.
// Usage: node skopci.mjs <url> [output-folder]
// Writes: tokens.txt, snimka-1440-vrch.png, snimka-1440-cela.png, snimka-390-cela.png
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshotBelowFold, measureMotion } from './meraj-pohyb.mjs';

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
    // A page with scroll-behavior: smooth is still gliding back up when the screenshot is taken:
    // the first screen then shows the middle of the hero, with the header over the heading.
    document.documentElement.style.scrollBehavior = 'auto';
    document.body.style.scrollBehavior = 'auto';
    // While each screen is in view, note how the marked elements below the first screen look:
    // a page that hides them again when they leave the view would otherwise hide the reveal.
    window.__skopciSeen = window.__skopciSeen || {};
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await wait(450);
      for (const el of document.querySelectorAll('[data-skopci-m]')) {
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.top > window.innerHeight - 40) continue;
        const s = getComputedStyle(el);
        window.__skopciSeen[el.getAttribute('data-skopci-m')] = { opacity: s.opacity, transform: s.transform, clip: s.clipPath };
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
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
  const belowFold = mobile ? [] : await snapshotBelowFold(page);
  await scrollThrough(page);
  return { page, context, closed, belowFold };
}

// Geometry of the page's coloured blocks (sections and tiles): the style extractor measures the
// radius of buttons only, so without this an agent guesses tile corners, gaps and heights from
// memory (apple.com: it drew 28px rounded tiles where Apple's are square, 12px apart).
async function measureLayout(page, label) {
  return page.evaluate((label) => {
    const vw = document.documentElement.clientWidth;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const hex = (c) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000';
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return d[3] < 26 ? null : '#' + [d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, '0')).join('');
    };
    const blocks = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width < vw * 0.25 || r.height < 150) continue;
      // Off-screen carousel slides are not part of the layout the visitor sees.
      if (r.left < -1 || r.right > vw + 1) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none' || s.position === 'fixed') continue;
      const bg = hex(s.backgroundColor);
      const hasImage = s.backgroundImage && s.backgroundImage !== 'none';
      if (!bg && !hasImage) continue;
      const box = [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)];
      // The same box painted by a parent and its child counts once (the outer one); 3px tolerance.
      if (blocks.some((b) => b.box.every((v, i) => Math.abs(v - box[i]) <= 3))) continue;
      const h = el.querySelector('h1, h2, h3');
      const clipY = (q) => Math.max(q.top, r.top) < Math.min(q.bottom, r.bottom);
      const rows = [];
      for (const t of el.querySelectorAll('h1, h2, h3, h4, p, a, button')) {
        const tr = t.getBoundingClientRect();
        if (!tr.width || !tr.height || !(t.textContent || '').trim() || getComputedStyle(t).visibility === 'hidden') continue;
        // A link wrapping the whole tile is not a line of text: counting it hides the picture.
        if (!clipY(tr) || tr.height > Math.min(200, r.height * 0.4)) continue;
        rows.push([Math.round(Math.max(tr.top, r.top) - r.top), Math.round(Math.min(tr.bottom, r.bottom) - r.top)]);
      }
      // Text rows merged where less than 40px apart; the first group is the block's copy
      // (heading, line, buttons), later groups are captions inside the picture area.
      rows.sort((a, c) => a[0] - c[0]);
      const groups = [];
      for (const row of rows) {
        const last = groups[groups.length - 1];
        if (last && row[0] - last[1] < 40) last[1] = Math.max(last[1], row[1]);
        else groups.push([...row]);
      }
      blocks.push({
        box,
        radius: s.borderRadius,
        bg: bg || 'image',
        headingTop: h ? Math.round(h.getBoundingClientRect().top - r.top) : null,
        heading: h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) : '',
        bgRgb: bg,
        text: groups[0] || null,
        textRows: groups,
      });
    }
    // Drop the page-wide wrappers (as wide as the page and covering most of it): they say nothing.
    const docH = document.documentElement.scrollHeight;
    const list = blocks
      .filter((b) => !(b.box[2] >= vw - 1 && b.box[3] > docH * 0.6))
      .sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0])
      .slice(0, 30);
    // Blocks that share a row: their side margins and the gap between them.
    const gaps = new Set();
    const margins = new Set();
    const vgaps = new Set();
    for (const a of list) {
      for (const b of list) {
        if (a === b) continue;
        const sameRow = Math.abs(a.box[1] - b.box[1]) < 4 && Math.abs(a.box[3] - b.box[3]) < 4;
        const gap = b.box[0] - (a.box[0] + a.box[2]);
        if (sameRow && gap >= 0 && gap < 200) {
          gaps.add(gap);
          margins.add(Math.min(a.box[0], b.box[0]));
        }
        const below = b.box[1] - (a.box[1] + a.box[3]);
        const overlapX = Math.min(a.box[0] + a.box[2], b.box[0] + b.box[2]) - Math.max(a.box[0], b.box[0]) > 0;
        if (overlapX && below >= 0 && below < 200) vgaps.add(below);
      }
    }
    const radii = [...new Set(list.map((b) => b.radius))];
    const fmt = (set) => (set.size ? [...set].sort((p, q) => p - q).map((v) => `${v}px`).join(', ') : 'none');
    return {
      vw,
      list,
      summary: `corner radius ${radii.join(', ') || 'none'}; gap between side-by-side blocks ${fmt(gaps)}; their outer margin ${fmt(margins)}; vertical gap between blocks ${fmt(vgaps)}`,
    };
  }, label);
}

// Where a block's picture really is. The DOM cannot say: apple.com paints each tile's photo as a
// background image covering the whole tile, transparent around the product. So the full-page
// screenshot is read instead: pixels that differ from the block's background, outside its text rows.
async function measureVisuals(page, layout, shot) {
  return page.evaluate(
    async ({ list, data }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      return list.map((b) => {
        const [x, y, w, h] = b.box;
        if (y + h > canvas.height || x < 0 || w < 4 || h < 4) return null;
        const px = ctx.getImageData(x, y, w, h).data;
        // Background: the block's own colour, else the most common colour of a pixel sample.
        let base = b.bgRgb && [1, 3, 5].map((i) => parseInt(b.bgRgb.slice(i, i + 2), 16));
        if (!base) {
          const count = new Map();
          for (let i = 0; i < px.length; i += 4 * 97) {
            const k = `${px[i] >> 3},${px[i + 1] >> 3},${px[i + 2] >> 3}`;
            count.set(k, (count.get(k) || 0) + 1);
          }
          const top = [...count.entries()].sort((a, c) => c[1] - a[1])[0][0].split(',');
          base = top.map((v) => (+v << 3) + 4);
        }
        // Only the block's copy (first text group) is skipped: text further down sits inside the
        // picture (code in a mock window, captions) and is part of what fills the block.
        const rows = b.text ? [b.text] : [];
        let n = 0;
        let minX = w, minY = h, maxX = -1, maxY = -1;
        for (let yy = 0; yy < h; yy += 2) {
          if (rows.some(([a, c]) => yy >= a - 8 && yy <= c + 8)) continue;
          for (let xx = 0; xx < w; xx += 2) {
            const i = (yy * w + xx) * 4;
            // 24: a white card on #f5f5f7 differs by 30 and is a picture; 48 missed it.
            if (Math.abs(px[i] - base[0]) + Math.abs(px[i + 1] - base[1]) + Math.abs(px[i + 2] - base[2]) < 24) continue;
            n++;
            if (xx < minX) minX = xx;
            if (xx > maxX) maxX = xx;
            if (yy < minY) minY = yy;
            if (yy > maxY) maxY = yy;
          }
        }
        const share = Math.round((n * 4 * 100) / (w * h));
        if (share < 3) return 'picture none (block is plain colour and text)';
        const pw = maxX - minX;
        const ph = maxY - minY;
        return `picture box x+${minX}..${maxX} y+${minY}..${maxY} (${Math.round((pw * 100) / w)}% of width, ${Math.round((ph * 100) / h)}% of height, ${h - maxY}px above the bottom), painted pixels ${share}%`;
      });
    },
    { list: layout.list, data: shot.toString('base64') },
  );
}

function formatLayout(label, layout, visuals) {
  const lines = layout.list.map((b, i) => {
    const [x, y, w, hgt] = b.box;
    const head = b.headingTop === null ? '' : ` heading-top=${b.headingTop}px "${b.heading}"`;
    const text = b.text ? `text y+${b.text[0]} to y+${b.text[1]}` : 'text none';
    return `  y=${y} x=${x} w=${w} h=${hgt} right-margin=${layout.vw - x - w} radius=${b.radius} bg=${b.bg}${head} | ${text} | ${visuals[i] || 'picture not measured'}`;
  });
  return [
    `LAYOUT-${label} (blocks with a background, top to bottom, CSS px, page width ${layout.vw}):`,
    ...(lines.length ? lines : ['  none found']),
    `LAYOUT-${label}-SUMMARY: ${layout.summary}`,
  ].join('\n');
}

// The whole page in one picture. A site that hides sections again when they leave the screen
// (aiprakticky.sk) comes out with empty gaps in a normal full-page screenshot. So the window is
// made as tall as the page first: every section is on screen at once and gets revealed.
async function fullShot(page, width, height, path) {
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  const tall = Math.min(docH, 16000);
  await page.setViewportSize({ width, height: tall });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(1500);
  const shot = await page.screenshot({ path, fullPage: docH > tall });
  await page.setViewportSize({ width, height });
  return shot;
}

mkdirSync(outDir, { recursive: true });
const browser = await launch();
try {
  const desktop = await open(browser, 1440, 900, false);
  const extractor = readFileSync(join(here, 'meraj-styl.js'), 'utf8');
  await desktop.page.evaluate(extractor);
  const tokens = await desktop.page.evaluate(() => window.__styleTokens || '');
  if (!tokens) fail('The style extractor returned nothing (the site may block scripts).', 6);

  const layout1440 = await measureLayout(desktop.page, '1440');
  const motion = await measureMotion(desktop.page, desktop.belowFold);
  await desktop.page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await desktop.page.waitForTimeout(500);

  const header = [
    `URL: ${url.href}`,
    `MEASURED: ${new Date().toISOString().slice(0, 10)}, viewport 1440x900`,
    `CLOSED-OVERLAYS: ${desktop.closed.length ? desktop.closed.join(' | ') : 'none'}`,
    '',
  ].join('\n');
  await desktop.page.screenshot({ path: join(outDir, 'snimka-1440-vrch.png') });
  const shot1440 = await fullShot(desktop.page, 1440, 900, join(outDir, 'snimka-1440-cela.png'));
  const layoutDesktop = formatLayout('1440', layout1440, await measureVisuals(desktop.page, layout1440, shot1440));
  await desktop.context.close();

  const mobile = await open(browser, 390, 844, true);
  const layout390 = await measureLayout(mobile.page, '390');
  const shot390 = await fullShot(mobile.page, 390, 844, join(outDir, 'snimka-390-cela.png'));
  const layoutMobile = formatLayout('390', layout390, await measureVisuals(mobile.page, layout390, shot390));
  await mobile.context.close();

  writeFileSync(join(outDir, 'tokens.txt'), `${header}${tokens}\n\n${layoutDesktop}\n\n${layoutMobile}\n\n${motion}\n`);

  console.log(`OK ${outDir}`);
  console.log('Files: tokens.txt, snimka-1440-vrch.png, snimka-1440-cela.png, snimka-390-cela.png');
  console.log(`Closed overlays: ${desktop.closed.length ? desktop.closed.join(' | ') : 'none'}`);
} finally {
  await browser.close();
}
