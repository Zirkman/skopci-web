// Motion of a page: what moves by itself, what changes on hover, what appears on scroll.
// The style extractor only lists animation NAMES; an agent given names builds no motion or
// invents its own. These are measured on the live page in the browser that skopci.mjs opened.

// Before the page is scrolled: remember how elements below the first screen look, so that
// after scrolling we can tell which of them were hidden and revealed on the way.
export async function snapshotBelowFold(page) {
  return page.evaluate(() => {
    const out = [];
    let i = 0;
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight + 50 || r.width < 40 || r.height < 16) continue;
      if (!el.matches('h1, h2, h3, h4, p, img, picture, video, figure, section, article, li, a, button, [class]')) continue;
      const s = getComputedStyle(el);
      el.setAttribute('data-skopci-m', String(i));
      out.push({ i, opacity: s.opacity, transform: s.transform, clip: s.clipPath, visibility: s.visibility });
      if (++i >= 600) break;
    }
    return out;
  });
}

// Defined in the page as a real function (not eval of a string: a strict CSP blocks eval).
async function defineDescribe(page) {
  await page.evaluate(() => {
    window.__skopciDescribe = (el) => {
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      return el.tagName.toLowerCase() + (cls ? '.' + cls : '') + (text ? ' "' + text + '"' : '');
    };
  });
}

export async function measureMotion(page, before) {
  await defineDescribe(page);
  // 1. Revealed on scroll: hidden or offset before scrolling, shown afterwards.
  const reveal = await page.evaluate(
    (before) => {
      const describe = window.__skopciDescribe;
      const found = [];
      const seen = window.__skopciSeen || {};
      for (const b of before) {
        const el = document.querySelector(`[data-skopci-m="${b.i}"]`);
        const v = seen[b.i];
        if (!el || !v) continue;
        const s = getComputedStyle(el);
        // Compared with how it looked while in view (recorded during the scroll), not now.
        const shown = parseFloat(v.opacity) - parseFloat(b.opacity) > 0.3 || (b.visibility === 'hidden' && parseFloat(v.opacity) > 0.5);
        const moved = b.transform !== v.transform && b.transform !== 'none';
        const clipped = b.clip !== v.clip && b.clip !== 'none';
        if (shown || moved || clipped) {
          found.push({
            what: describe(el),
            from: `opacity ${b.opacity}${b.transform !== 'none' ? `, transform ${b.transform}` : ''}${b.clip !== 'none' ? `, clip-path ${b.clip}` : ''}`,
            to: `opacity ${v.opacity}${v.transform !== 'none' ? `, transform ${v.transform}` : ''}${b.clip !== 'none' ? `, clip-path ${v.clip}` : ''}`,
            how: s.transitionDuration !== '0s' ? `transition ${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}` : s.animationName !== 'none' ? `animation ${s.animationName} ${s.animationDuration} ${s.animationTimingFunction}` : 'script (no CSS transition on the element)',
          });
        }
      }
      return found;
    },
    before,
  );

  // 2. Running animations, transitions, scroll-linked animations, videos.
  const live = await page.evaluate(() => {
    const describe = window.__skopciDescribe;
    const anims = new Map();
    for (const a of document.getAnimations()) {
      const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
      const target = a.effect && a.effect.target ? describe(a.effect.target) : '?';
      const key = `${a.animationName || a.transitionProperty || a.constructor.name} ${Math.round(t.duration || 0)}ms ${t.easing || ''} x${t.iterations === Infinity ? 'infinite' : t.iterations}`;
      if (!anims.has(key)) anims.set(key, { key, count: 0, example: target });
      anims.get(key).count++;
    }
    const trans = new Map();
    let scrollLinked = 0;
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.animationTimeline && s.animationTimeline !== 'auto' && s.animationName !== 'none') scrollLinked++;
      if (s.transitionDuration === '0s' || s.transitionDuration === '') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const key = `${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}`;
      if (!trans.has(key)) trans.set(key, { key, count: 0, example: describe(el) });
      trans.get(key).count++;
    }
    const videos = [...document.querySelectorAll('video')]
      .filter((v) => v.getBoundingClientRect().width > 100)
      .map((v) => {
        const r = v.getBoundingClientRect();
        return `${Math.round(r.width)}x${Math.round(r.height)} at y=${Math.round(r.top + scrollY)}${v.autoplay ? ' autoplay' : ''}${v.loop ? ' loop' : ''}${v.muted ? ' muted' : ''}`;
      });
    return {
      anims: [...anims.values()].sort((a, b) => b.count - a.count).slice(0, 10),
      trans: [...trans.values()].sort((a, b) => b.count - a.count).slice(0, 12),
      scrollLinked,
      videos: videos.slice(0, 8),
    };
  });

  // 3. Hover, measured by really moving the mouse over typical targets.
  const targets = await page.evaluate(() => {
    const describe = window.__skopciDescribe;
    // Skip links and screen-reader-only text sit off-screen until focused: not hover targets.
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cls = typeof el.className === 'string' ? el.className : '';
      return r.width > 20 && r.height > 12 && r.left >= 0 && r.top + scrollY >= 0 &&
        getComputedStyle(el).visibility !== 'hidden' && !/skip|sr-only|visually-hidden|screen-reader/i.test(cls);
    };
    const pick = [];
    const add = (role, el) => {
      if (!el || pick.some((p) => p.el === el)) return;
      el.setAttribute('data-skopci-h', String(pick.length));
      pick.push({ role, el, what: describe(el) });
    };
    const all = [...document.querySelectorAll('a, button')].filter(visible);
    const buttonish = (el) => {
      const s = getComputedStyle(el);
      return (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0) && parseFloat(s.borderTopLeftRadius) > 0 && el.getBoundingClientRect().height < 80;
    };
    add('button', all.find(buttonish));
    add('second button', all.filter(buttonish)[1]);
    add('menu link', document.querySelector('nav a, header a') && [...document.querySelectorAll('nav a, header a')].find((a) => visible(a) && (a.textContent || '').trim()));
    add('text link', all.find((a) => a.closest('main, section, article') && !buttonish(a) && a.getBoundingClientRect().height < 40 && (a.textContent || '').trim()));
    add('tile or card', [...document.querySelectorAll('a, article, li, [class*="tile"], [class*="card"]')].find((el) => {
      const r = el.getBoundingClientRect();
      return visible(el) && r.width > 200 && r.height > 150;
    }));
    return pick.map((p, i) => ({ i, role: p.role, what: p.what }));
  });

  // translate, rotate and scale are separate CSS properties: a move written as `translate:` never shows in `transform`.
  const props = ['color', 'backgroundColor', 'borderColor', 'opacity', 'transform', 'translate', 'rotate', 'scale', 'boxShadow', 'textDecorationLine', 'filter'];
  const hover = [];
  for (const t of targets) {
    const sel = `[data-skopci-h="${t.i}"]`;
    try {
      await page.mouse.move(1, 1);
      // Bring it into view and let any reveal finish first, or the reveal is reported as hover.
      await page.$eval(sel, (el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(1200);
      // The element itself and everything inside it: a card often keeps its own styles and moves
      // its content instead (stripe.com cards slide their content and reveal a border, 0.8s).
      const read = () => page.$eval(sel, (el, props) => {
        const s = getComputedStyle(el);
        const out = Object.fromEntries(props.map((p) => [p, s[p]]));
        out.duration = `${s.transitionDuration} ${s.transitionTimingFunction}`;
        const inside = {};
        [...el.querySelectorAll('*')].slice(0, 400).forEach((c, i) => {
          const cs = getComputedStyle(c);
          inside[i] = {
            what: window.__skopciDescribe(c),
            state: ['transform', 'translate', 'rotate', 'scale', 'opacity', 'clipPath', 'color', 'backgroundColor', 'boxShadow', 'filter', 'borderColor'].map((p) => cs[p]).join(' | '),
            props: { transform: cs.transform, translate: cs.translate, rotate: cs.rotate, scale: cs.scale, opacity: cs.opacity, clipPath: cs.clipPath, color: cs.color, backgroundColor: cs.backgroundColor, boxShadow: cs.boxShadow, filter: cs.filter, borderColor: cs.borderColor },
            how: cs.transitionDuration !== '0s' ? `${cs.transitionDuration} ${cs.transitionTimingFunction}` : cs.animationName !== 'none' ? `animation ${cs.animationName} ${cs.animationDuration}` : '0s',
          };
        });
        out.inside = inside;
        return out;
      }, props);
      const a = await read();
      await page.hover(sel, { timeout: 2000 });
      await page.waitForTimeout(900);
      const b = await read();
      // Opaque rgb() as #hex, like every other colour in tokens.txt, so values can be found there.
      const hex = (v) => String(v).replace(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*1)?\)/g, (_, r, g, bl) =>
        '#' + [r, g, bl].map((x) => (+x).toString(16).padStart(2, '0')).join(''));
      const changed = Object.keys(a)
        .filter((k) => k !== 'duration' && k !== 'inside' && a[k] !== b[k])
        .map((k) => `${k} ${hex(a[k])} -> ${hex(b[k])}`);
      const insideChanged = Object.keys(a.inside)
        .filter((i) => b.inside[i] && a.inside[i].state !== b.inside[i].state)
        .map((i) => {
          const pa = a.inside[i].props;
          const pb = b.inside[i].props;
          const keys = Object.keys(pa).filter((k) => pa[k] !== pb[k]);
          // A child that only inherits the parent's new text colour, with no transition of its own, is noise.
          if (a.inside[i].how === '0s' && keys.every((k) => k === 'color' || k === 'borderColor')) return null;
          const diff = keys.map((k) => `${k} ${hex(pa[k])} -> ${hex(pb[k])}`);
          return `${a.inside[i].what}: ${diff.join('; ')} (${a.inside[i].how})`;
        })
        .filter(Boolean);
      if (insideChanged.length) {
        changed.push(`inside ${insideChanged.length} element(s): ${insideChanged.slice(0, 4).join(' || ')}`);
      }
      hover.push(`  ${t.role} ${t.what}: ${changed.length ? changed.join('; ') + ` (transition ${a.duration})` : 'no visible change'}`);
    } catch {
      hover.push(`  ${t.role} ${t.what}: could not hover`);
    }
  }
  await page.mouse.move(1, 1);

  return [
    'MOTION-1440 (measured in the browser; durations and easings are the site\'s own):',
    `  running animations: ${live.anims.length ? '' : 'none'}`,
    ...live.anims.map((a) => `    ${a.key} (${a.count}x, e.g. ${a.example})`),
    `  transitions (property duration easing, how many elements, example):`,
    ...(live.trans.length ? live.trans.map((t) => `    ${t.key} (${t.count}x, e.g. ${t.example})`) : ['    none']),
    '  hover (mouse moved over each element):',
    ...(hover.length ? hover : ['    no targets found']),
    `  revealed on scroll: ${reveal.length ? `${reveal.length} elements` : 'none detected'}`,
    ...reveal.slice(0, 6).map((r) => `    ${r.what}: ${r.from} -> ${r.to}, ${r.how}`),
    `  scroll-linked CSS animations: ${live.scrollLinked || 'none'}`,
    `  videos: ${live.videos.length ? live.videos.join('; ') : 'none'}`,
  ].join('\n');
}
