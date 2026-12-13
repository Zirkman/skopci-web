/**
 * Style Token Extractor v5.2 — Raw Output (no prompt)
 *
 * Extracts design tokens from any website for machine consumption.
 * Intended for use as a script in an AI agent skill.
 * Outputs structured token data only — no embedded AI prompt.
 *
 * Usage: Open target site, F12, paste into Console. Output auto-copies to clipboard.
 */
(() => {
  const cs = (el) => getComputedStyle(el);
  const fonts = new Set();

  // Any computed CSS colour -> '#rrggbb' (sRGB) or 'transparent' (alpha < 0.1).
  // Computed colours keep the format the site declared: oklch(), lab(), oklab(), color(display-p3 …),
  // color-mix() results. Reading numbers out of those as if they were rgb() gives a silent wrong hex
  // (oklch(0.7 0.17 40) came out as #010028 instead of #f37344), so only rgb()/rgba() are parsed;
  // every other format is painted on a 1×1 canvas and the browser does the conversion.
  // Limit: a wide-gamut colour outside sRGB is clipped to the nearest sRGB value.
  const hexCache = new Map();
  let px = null;
  const toHex = (r, g, b) => '#' + [r, g, b].map(x => Math.round(+x).toString(16).padStart(2, '0')).join('');
  const paint = (color) => {
    if (!px) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      px = canvas.getContext('2d', { willReadFrequently: true });
    }
    px.clearRect(0, 0, 1, 1);
    px.fillStyle = '#000';
    px.fillStyle = color;
    px.fillRect(0, 0, 1, 1);
    return px.getImageData(0, 0, 1, 1).data;
  };
  const rgbToHex = (color) => {
    if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') return 'transparent';
    if (hexCache.has(color)) return hexCache.get(color);
    let hex;
    if (/^rgba?\(/.test(color)) {
      const m = color.match(/[\d.]+/g);
      const a = m && m.length >= 4 ? parseFloat(m[3]) : 1;
      hex = !m || m.length < 3 ? color : a < 0.1 ? 'transparent' : toHex(m[0], m[1], m[2]);
    } else if (!CSS.supports('color', color)) {
      hex = color;
    } else {
      const alpha = paint(color)[3] / 255;
      if (alpha < 0.1) {
        hex = 'transparent';
      } else {
        // Paint the colour fully opaque so a translucent one keeps its exact channels.
        const opaque = `rgb(from ${color} r g b / 1)`;
        const d = paint(CSS.supports('color', opaque) ? opaque : color);
        hex = toHex(d[0], d[1], d[2]);
      }
    }
    hexCache.set(color, hex);
    return hex;
  };

  const bgWeighted = new Map();
  const textColors = new Map();

  document.querySelectorAll('*').forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const s = cs(el);
    if (s.display === 'none' || s.visibility === 'hidden') return;

    const bg = rgbToHex(s.backgroundColor);
    if (bg !== 'transparent') {
      const area = rect.width * rect.height;
      bgWeighted.set(bg, (bgWeighted.get(bg) || 0) + area);
    }

    const tc = rgbToHex(s.color);
    if (tc !== 'transparent') {
      textColors.set(tc, (textColors.get(tc) || 0) + 1);
    }

    const font = s.fontFamily.split(',')[0].trim().replace(/"/g, '');
    if (font) fonts.add(font);
  });

  const topBg = [...bgWeighted.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(e => e[0])
    .slice(0, 8);

  const topText = [...textColors.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(e => e[0])
    .slice(0, 10);

  const extractTypo = (el, label) => {
    if (!el) return `${label}: not found`;
    const s = cs(el);
    let extras = [];
    if (s.fontStyle !== 'normal') extras.push(s.fontStyle);
    if (s.textTransform !== 'none') extras.push(s.textTransform);
    if (s.letterSpacing !== 'normal' && s.letterSpacing !== '0px') extras.push(`spacing:${s.letterSpacing}`);
    if (s.lineHeight !== 'normal') extras.push(`lh:${s.lineHeight}`);
    const ex = extras.length ? ' / ' + extras.join(' / ') : '';
    return `${label}: ${s.fontSize} / ${s.fontWeight} / ${rgbToHex(s.color)} / ${s.fontFamily.split(',')[0].replace(/"/g, '')}${ex}`;
  };

  const typoLine = (size, weight, color, font, extras) => {
    const ex = extras.length ? ' / ' + extras.join(' / ') : '';
    return `${size} / ${weight} / ${color} / ${font}${ex}`;
  };

  const collectTypoScale = (tag, limit) => {
    const els = document.querySelectorAll(tag);
    const variants = new Map();

    els.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const s = cs(el);
      if (s.display === 'none' || s.visibility === 'hidden') return;

      const size = s.fontSize;
      const weight = s.fontWeight;
      const color = rgbToHex(s.color);
      const font = s.fontFamily.split(',')[0].trim().replace(/"/g, '');
      const sizeNum = parseFloat(size);

      const key = `${size}-${weight}-${font}`;

      if (variants.has(key)) {
        variants.get(key).count++;
      } else {
        let extras = [];
        if (s.fontStyle !== 'normal') extras.push(s.fontStyle);
        if (s.textTransform !== 'none') extras.push(s.textTransform);
        if (s.letterSpacing !== 'normal' && s.letterSpacing !== '0px') extras.push(`spacing:${s.letterSpacing}`);
        if (s.lineHeight !== 'normal') extras.push(`lh:${s.lineHeight}`);
        variants.set(key, {
          line: typoLine(size, weight, color, font, extras),
          count: 1,
          sizeNum
        });
      }
    });

    if (variants.size === 0) return null;

    const isHeading = /^h\d$/i.test(tag);
    let sorted = [...variants.values()];
    if (isHeading) {
      sorted.sort((a, b) => b.sizeNum - a.sizeNum);
    } else {
      sorted.sort((a, b) => b.count - a.count);
    }

    return sorted.slice(0, limit);
  };

  const formatTypoScale = (label, variants) => {
    if (!variants) return `${label}: not found`;
    if (variants.length === 1) {
      return `${label}: ${variants[0].line}`;
    }
    const lines = variants.map(v => `  ${v.line} (${v.count}x)`);
    return `${label}:\n${lines.join('\n')}`;
  };

  const h1Scale = collectTypoScale('h1', 3);
  const h2Scale = collectTypoScale('h2', 4);
  const h3Scale = collectTypoScale('h3', 4);
  const pScale = collectTypoScale('p', 3);

  const extractBtn = (el, label) => {
    if (!el) return `${label}: not found`;
    const s = cs(el);
    const bg = rgbToHex(s.backgroundColor);
    const border = (s.borderStyle !== 'none' && s.borderWidth !== '0px')
      ? ` / border:${s.borderWidth} ${rgbToHex(s.borderColor)}`
      : '';
    return `${label}: ${s.fontSize} / ${s.fontWeight} / text:${rgbToHex(s.color)} / bg:${bg} / radius:${s.borderRadius} / pad:${s.paddingTop} ${s.paddingRight}${border}`;
  };

  const nav = document.querySelector('nav, header');
  let navLink = null;
  if (nav) {
    nav.querySelectorAll('a').forEach(a => {
      if (navLink) return;
      const s = cs(a);
      const size = parseFloat(s.fontSize);
      if (size <= 20 && a.textContent.trim().length < 30) navLink = a;
    });
  }

  let bodyLink = null;
  document.querySelectorAll('article a, main a, section p a, p a').forEach(a => {
    if (bodyLink) return;
    const s = cs(a);
    const size = parseFloat(s.fontSize);
    if (size <= 20 && a.textContent.trim().length < 50) bodyLink = a;
  });

  const findStyledBtns = () => {
    const candidates = document.querySelectorAll('a, button, [role="button"], input[type="submit"]');
    const scored = [];

    candidates.forEach(el => {
      const s = cs(el);
      const bg = rgbToHex(s.backgroundColor);
      const rect = el.getBoundingClientRect();

      if (rect.width < 40 || rect.height < 20) return;
      if (s.borderStyle === 'outset' || s.borderStyle === 'inset') return;

      let score = 0;
      if (bg !== 'transparent' && bg !== '#ffffff') score += 3;
      if (s.borderStyle !== 'none' && s.borderWidth !== '0px') score += 2;
      const pad = parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
      if (pad >= 10) score += 2;
      if (pad >= 4) score += 1;
      if (parseFloat(s.fontWeight) >= 600) score += 1;
      if (s.cursor === 'pointer') score += 1;
      if (s.display === 'inline-block' || s.display === 'flex' || s.display === 'inline-flex') score += 1;
      if (el.textContent.trim().length < 40) score += 1;

      if (score >= 3) scored.push({ el, score, bg });
    });

    scored.sort((a, b) => b.score - a.score);
    const btns = [];
    const seen = new Set();
    scored.forEach(({ el }) => {
      if (btns.length >= 2) return;
      const s = cs(el);
      const sig = `${rgbToHex(s.backgroundColor)}-${rgbToHex(s.color)}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      btns.push(el);
    });
    return btns;
  };

  const btns = findStyledBtns();

  const sectionBgs = [];
  const seenBg = new Set();
  document.querySelectorAll('section, main, main > div, [class*="hero"], [class*="banner"], [class*="wrapper"], footer, article').forEach(el => {
    if (sectionBgs.length >= 8) return;
    const rect = el.getBoundingClientRect();
    if (rect.height < 100) return;
    const bg = rgbToHex(cs(el).backgroundColor);
    if (bg === 'transparent' || seenBg.has(bg)) return;
    seenBg.add(bg);
    const id = el.id ? `#${el.id}` : '';
    const cls = el.className && typeof el.className === 'string'
      ? '.' + el.className.split(' ').filter(c => c && !c.startsWith('_')).slice(0, 2).join('.')
      : '';
    const tag = el.tagName.toLowerCase();

    let headingInfo = '';
    let maxSize = 0;
    el.querySelectorAll('h1, h2, h3').forEach(h => {
      const hRect = h.getBoundingClientRect();
      if (hRect.width === 0 || hRect.height === 0) return;
      const hS = cs(h);
      const size = parseFloat(hS.fontSize);
      if (size > maxSize) {
        maxSize = size;
        const hTag = h.tagName;
        headingInfo = ` / ${hTag}:${hS.fontSize}/${hS.fontWeight}`;
      }
    });

    sectionBgs.push(`  ${tag}${id || cls}: ${bg}${headingInfo}`);
  });

  let listStyle = '';
  document.querySelectorAll('ul, ol').forEach(list => {
    if (listStyle) return;
    const rect = list.getBoundingClientRect();
    if (rect.height < 40) return;
    if (list.closest('nav, header, footer')) return;
    const lis = list.querySelectorAll(':scope > li');
    if (lis.length < 2) return;

    const li = lis[0];
    const liS = cs(li);
    const type = liS.listStyleType;

    let textSize = '0px';
    let textColor = rgbToHex(liS.color);
    if (li.childNodes.length && parseFloat(liS.fontSize) >= 12) {
      textSize = liS.fontSize;
    }
    li.querySelectorAll('span, p, div, a, strong, em').forEach(el => {
      const s = cs(el);
      if (parseFloat(s.fontSize) > parseFloat(textSize) && el.textContent.trim().length > 3) {
        textSize = s.fontSize;
        textColor = rgbToHex(s.color);
      }
    });

    let marker = '';
    for (const child of li.children) {
      const tag = child.tagName;
      const childRect = child.getBoundingClientRect();
      if (tag === 'SVG') {
        const iconColor = rgbToHex(cs(child).color);
        const paths = child.querySelectorAll('path');
        let isCheck = false;
        paths.forEach(p => {
          const d = (p.getAttribute('d') || '').toLowerCase();
          if (d.includes('l2 2 4-4') || d.includes('m5') || d.includes('check') ||
              d.includes('9 12') || d.includes('polyline') || d.match(/l[\d.]+ [\d.]+.*l[\d.]+ -[\d.]+/)) {
            isCheck = true;
          }
        });
        if (child.querySelector('circle') && paths.length > 0) isCheck = true;
        const iconType = isCheck ? 'checkmark' : 'svg-icon';
        marker = ` / icon: ${iconType} ${iconColor} ${Math.round(childRect.width)}x${Math.round(childRect.height)}px`;
        break;
      }
      if (tag === 'IMG' && childRect.width < 40) {
        marker = ` / icon: img ${child.src}`;
        break;
      }
      if (child.classList && child.classList.toString().match(/icon|check|bullet|dot|fa-|bi-|ri-/i)) {
        marker = ` / icon: font-icon ${rgbToHex(cs(child).color)}`;
        break;
      }
    }

    if (!marker) {
      const beforeS = getComputedStyle(li, '::before');
      if (beforeS.content && beforeS.content !== 'none' && beforeS.content !== 'normal' && beforeS.content !== '""') {
        marker = ` / ::before ${beforeS.content} ${rgbToHex(beforeS.color)}`;
      }
    }

    const layout = liS.display === 'flex' ? ' / flex' : '';
    const gap = liS.marginBottom !== '0px' ? ` / gap:${liS.marginBottom}` : '';

    listStyle = `LIST: ${list.tagName.toLowerCase()} / ${type} / text:${textSize} ${textColor}${marker}${layout}${gap}`;
  });

  const svgIconScore = (svg) => {
    const r = svg.getBoundingClientRect();
    if (r.width === 0 || r.width > 60) return -1;
    let score = 0;
    if (r.width >= 14 && r.width <= 32) score += 3;
    else if (r.width >= 8 && r.width <= 48) score += 1;
    if (svg.querySelector('path, circle, polyline, line')) score += 2;
    const cls = svg.getAttribute('class') || '';
    if (cls.match(/text-|color-|icon|check|bullet/i)) score += 1;
    const col = rgbToHex(cs(svg).color);
    if (col !== '#ffffff' && col !== '#000000' && col !== 'transparent') score += 2;
    return score;
  };

  if (!listStyle) {
    let bestContainer = null;
    let bestContainerScore = -1;
    let bestContainerKids = [];

    document.querySelectorAll('div, section').forEach(container => {
      if (container.closest('nav, header, footer')) return;
      const rect = container.getBoundingClientRect();
      if (rect.height < 40) return;

      const kids = [...container.children].filter(c => c.tagName === 'DIV');
      if (kids.length < 2) return;

      const firstKidRect = kids[0].getBoundingClientRect();
      if (firstKidRect.height > 200) return;

      let iconCount = 0;
      let textCount = 0;
      let topSvgScore = 0;
      kids.forEach(kid => {
        let hasIcon = false;
        kid.querySelectorAll('svg').forEach(svg => {
          const s = svgIconScore(svg);
          if (s >= 1) hasIcon = true;
          if (s > topSvgScore) topSvgScore = s;
        });
        if (!hasIcon) {
          const img = kid.querySelector('img');
          if (img) {
            const r = img.getBoundingClientRect();
            if (r.width > 0 && r.width <= 48) hasIcon = true;
          }
        }
        if (hasIcon) iconCount++;
        if (kid.textContent.trim().length > 5) textCount++;
      });

      if (iconCount < 2 || textCount < 2) return;

      if (topSvgScore > bestContainerScore) {
        bestContainerScore = topSvgScore;
        bestContainer = container;
        bestContainerKids = kids;
      }
    });

    if (bestContainer && bestContainerKids.length) {
      const item = bestContainerKids[0];
      const itemS = cs(item);

      let textSize = itemS.fontSize;
      let textColor = rgbToHex(itemS.color);
      item.querySelectorAll('span, p, div, a, strong, em').forEach(el => {
        const s = cs(el);
        if (parseFloat(s.fontSize) > parseFloat(textSize) && el.textContent.trim().length > 3) {
          textSize = s.fontSize;
          textColor = rgbToHex(s.color);
        }
      });

      let marker = '';
      let bestSvg = null;
      let bestScore = -1;
      for (const kid of bestContainerKids) {
        kid.querySelectorAll('svg').forEach(svg => {
          const score = svgIconScore(svg);
          if (score > bestScore) { bestScore = score; bestSvg = svg; }
        });
      }

      if (bestSvg) {
        const svgRect = bestSvg.getBoundingClientRect();
        let iconColor = rgbToHex(cs(bestSvg).color);
        if (iconColor === 'transparent' || iconColor === '#000000') {
          const shape = bestSvg.querySelector('path, circle, polyline');
          if (shape) {
            const fill = shape.getAttribute('fill');
            if (fill && fill !== 'none' && fill !== 'currentColor') iconColor = fill;
            else {
              const stroke = shape.getAttribute('stroke');
              if (stroke && stroke !== 'none' && stroke !== 'currentColor') iconColor = stroke;
            }
          }
        }

        const paths = bestSvg.querySelectorAll('path');
        let isCheck = false;
        paths.forEach(p => {
          const d = (p.getAttribute('d') || '').toLowerCase();
          if (d.includes('l2 2 4-4') || d.includes('m5') || d.includes('check') ||
              d.includes('9 12') || d.includes('polyline') || d.match(/l[\d.]+ [\d.]+.*l[\d.]+ -[\d.]+/)) {
            isCheck = true;
          }
        });
        if (bestSvg.querySelector('circle') && paths.length > 0) isCheck = true;
        const iconType = isCheck ? 'checkmark' : 'svg-icon';
        const w = Math.round(svgRect.width);
        const h = Math.round(svgRect.height);
        marker = ` / icon: ${iconType} ${iconColor} ${w > 0 ? w + 'x' + h + 'px' : '(inline)'}`;
      }

      const layout = itemS.display === 'flex' ? ' / flex' : '';
      const gap = itemS.marginBottom !== '0px' ? ` / gap:${itemS.marginBottom}` : '';

      listStyle = `LIST: div-based / ${bestContainerKids.length} items / text:${textSize} ${textColor}${marker}${layout}${gap}`;
    }
  }

  const bgImages = [];
  const seenBgImg = new Set();

  const collectBgImg = (bgImg, tag, id, cls, suffix) => {
    if (!bgImg || bgImg === 'none') return;
    const urls = [...bgImg.matchAll(/url\("?(.+?)"?\)/g)].map(m => m[1]);
    urls.forEach(url => {
      if (bgImages.length >= 6 || seenBgImg.has(url)) return;
      seenBgImg.add(url);
      const isPattern = url.startsWith('data:') || url.includes('gradient');
      const label = isPattern ? 'pattern' : 'image';
      const display = url.startsWith('data:') ? url.slice(0, 60) + '...' : url;
      bgImages.push(`  ${tag}${id || cls}${suffix}: ${label} ${display}`);
    });
  };

  const elLabel = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = el.className && typeof el.className === 'string'
      ? '.' + el.className.split(' ').filter(c => c && !c.startsWith('_')).slice(0, 2).join('.')
      : '';
    return { tag: el.tagName.toLowerCase(), id, cls };
  };

  document.querySelectorAll('*').forEach(el => {
    if (bgImages.length >= 6) return;
    const rect = el.getBoundingClientRect();
    if (rect.height < 100 || rect.width < 100) return;
    const s = cs(el);
    if (s.display === 'none' || s.visibility === 'hidden') return;

    const { tag, id, cls } = elLabel(el);
    const bgImg = s.backgroundImage;
    collectBgImg(bgImg, tag, id, cls, '');

    if (bgImg && bgImg !== 'none') {
      const bgSize = s.backgroundSize;
      const bgRepeat = s.backgroundRepeat;
      if (bgSize && bgSize !== 'auto' && bgSize !== 'cover' && bgSize !== 'contain') {
        const last = bgImages[bgImages.length - 1];
        if (last && !last.includes('size:')) bgImages[bgImages.length - 1] = last + ` (size:${bgSize} repeat:${bgRepeat})`;
      }
    }
  });

  document.querySelectorAll('section, div, header, main, footer, article, [class*="hero"], [class*="banner"]').forEach(el => {
    if (bgImages.length >= 6) return;
    const rect = el.getBoundingClientRect();
    if (rect.height < 80) return;

    const { tag, id, cls } = elLabel(el);
    ['::before', '::after'].forEach(pseudo => {
      const ps = getComputedStyle(el, pseudo);
      collectBgImg(ps.backgroundImage, tag, id, cls, pseudo);
      if (ps.backgroundImage && ps.backgroundImage !== 'none') {
        const bgSize = ps.backgroundSize;
        const bgRepeat = ps.backgroundRepeat;
        if (bgSize && bgSize !== 'auto' && bgSize !== 'cover' && bgSize !== 'contain') {
          const last = bgImages[bgImages.length - 1];
          if (last && !last.includes('size:')) bgImages[bgImages.length - 1] = last + ` (size:${bgSize} repeat:${bgRepeat})`;
        }
      }
    });
  });

  let logoUrl = '';
  if (nav) {
    const logoImg = nav.querySelector('a img, a[class*="logo"] img, [class*="logo"] img');
    if (logoImg && logoImg.src) {
      logoUrl = logoImg.src;
    }
    if (!logoUrl) {
      const logoSvg = nav.querySelector('a svg, [class*="logo"] svg');
      if (logoSvg) {
        logoUrl = '(inline SVG)';
      }
    }
    if (!logoUrl) {
      const logoEl = nav.querySelector('a[class*="logo"], [class*="logo"], a:first-child');
      if (logoEl) {
        const bgImg = cs(logoEl).backgroundImage;
        if (bgImg && bgImg !== 'none') {
          const urlMatch = bgImg.match(/url\("?(.+?)"?\)/);
          if (urlMatch) logoUrl = urlMatch[1];
        }
      }
    }
  }

  let faviconUrl = '';
  const faviconEl = document.querySelector('link[rel="icon"], link[rel="shortcut icon"], link[rel*="icon"]');
  if (faviconEl && faviconEl.href) {
    faviconUrl = faviconEl.href;
  }

  const effects = [];

  const knownLibs = [
    { p: /gsap|greensock/i, n: 'GSAP' },
    { p: /three(\.min)?\.js/i, n: 'Three.js' },
    { p: /anime(\.min)?\.js/i, n: 'anime.js' },
    { p: /lottie/i, n: 'Lottie' },
    { p: /particles/i, n: 'particles.js' },
    { p: /scrolltrigger/i, n: 'ScrollTrigger' },
    { p: /scrollmagic/i, n: 'ScrollMagic' },
    { p: /framer.motion/i, n: 'Framer Motion' },
    { p: /p5(\.min)?\.js/i, n: 'p5.js' },
    { p: /pixi(\.min)?\.js/i, n: 'PixiJS' },
    { p: /d3[\.\-\/]/i, n: 'D3.js' },
    { p: /motion(\.min)?\.js/i, n: 'Motion' },
  ];
  const detectedLibs = new Set();
  document.querySelectorAll('script[src]').forEach(script => {
    knownLibs.forEach(({ p, n }) => { if (p.test(script.src)) detectedLibs.add(n); });
  });
  if (window.gsap || window.GreenSockGlobals) detectedLibs.add('GSAP');
  if (window.THREE) detectedLibs.add('Three.js');
  if (window.anime) detectedLibs.add('anime.js');
  if (window.lottie) detectedLibs.add('Lottie');
  if (window.particlesJS || window.pJSDom) detectedLibs.add('particles.js');
  if (window.ScrollTrigger) detectedLibs.add('ScrollTrigger');
  if (window.p5) detectedLibs.add('p5.js');
  if (window.PIXI) detectedLibs.add('PixiJS');
  if (window.d3) detectedLibs.add('D3.js');
  if (detectedLibs.size) effects.push(`  libs: ${[...detectedLibs].join(', ')}`);

  document.querySelectorAll('canvas').forEach(canvas => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const parent = canvas.parentElement;
    const pCls = parent?.className && typeof parent.className === 'string'
      ? parent.className.split(' ').filter(c => c).slice(0, 2).join('.')
      : parent?.tagName?.toLowerCase() || '';
    effects.push(`  canvas: ${Math.round(rect.width)}x${Math.round(rect.height)} in ${pCls}`);
  });

  const animNames = new Set();
  const skipAnim = /^(rt-|intercom-|go\d)/;
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules || []) {
        if (rule instanceof CSSKeyframesRule && !skipAnim.test(rule.name)) animNames.add(rule.name);
      }
    } catch(e) {}
  }
  if (animNames.size) effects.push(`  @keyframes: ${[...animNames].join(', ')}`);

  let hasMouseTrack = false;
  let hasScrollAnim = false;
  let hasRAF = false;
  let hasWebGL = false;
  document.querySelectorAll('script:not([src])').forEach(script => {
    const code = script.textContent;
    if (code.includes('mousemove') || code.includes('pointermove')) hasMouseTrack = true;
    if (code.includes('scroll') && (code.includes('transform') || code.includes('animate') || code.includes('parallax'))) hasScrollAnim = true;
    if (code.includes('requestAnimationFrame')) hasRAF = true;
    if (code.includes('webgl') || code.includes('WebGL') || code.includes("getContext('webgl")) hasWebGL = true;
  });
  const interactions = [];
  if (hasMouseTrack) interactions.push('mouse-tracking');
  if (hasScrollAnim) interactions.push('scroll-animation');
  if (hasRAF) interactions.push('requestAnimationFrame');
  if (hasWebGL) interactions.push('WebGL');
  if (interactions.length) effects.push(`  interactions: ${interactions.join(', ')}`);

  const skipScripts = /analytics|gtag|googletagmanager|facebook|pixel|hotjar|clarity|segment|mixpanel|amplitude|sentry|bugsnag|intercom|drift|hubspot|zendesk|cookie|consent|recaptcha|cdn-cgi/i;
  const scriptFiles = [];
  document.querySelectorAll('script[src]').forEach(script => {
    if (skipScripts.test(script.src)) return;
    const filename = script.src.split('/').pop().split('?')[0];
    if (filename && !scriptFiles.includes(filename)) scriptFiles.push(filename);
  });
  if (scriptFiles.length) effects.push(`  scripts: ${scriptFiles.slice(0, 6).join(', ')}`);

  const bodyBg = rgbToHex(cs(document.body).backgroundColor);
  const htmlBg = rgbToHex(cs(document.documentElement).backgroundColor);

  const output = `=== STYLE TOKENS v5.2 ===
FONTS: ${[...fonts].filter(f => !['serif', 'sans-serif', 'monospace', 'inherit', 'initial'].includes(f)).join(', ')}
TEXT-COLORS: ${topText.join(', ')}
BG-COLORS (by area): ${topBg.join(', ')}
BODY-BG: ${bodyBg}${htmlBg !== bodyBg && htmlBg !== 'transparent' ? ` (html: ${htmlBg})` : ''}
${sectionBgs.length ? 'SECTION-BGS:\n' + sectionBgs.join('\n') : ''}

${formatTypoScale('H1', h1Scale)}
${formatTypoScale('H2', h2Scale)}
${formatTypoScale('H3', h3Scale)}
${formatTypoScale('P', pScale)}
${navLink ? extractTypo(navLink, 'NAV-LINK') : 'NAV-LINK: not found'}
${bodyLink ? extractTypo(bodyLink, 'BODY-LINK') : ''}
${btns[0] ? extractBtn(btns[0], 'BTN-1') : 'BTN-1: not found'}
${btns[1] ? extractBtn(btns[1], 'BTN-2') : ''}
${listStyle || 'LIST: not found'}
${bgImages.length ? 'BG-IMAGES:\n' + bgImages.join('\n') : ''}
NAV-BG: ${nav ? rgbToHex(cs(nav).backgroundColor) : 'not found'}
MAX-W: ${cs(document.querySelector('[class*="container"], [class*="max-w"], [class*="wrapper"], main, article') || document.body).maxWidth}
${logoUrl ? `LOGO: ${logoUrl}` : 'LOGO: not found'}
${faviconUrl ? `FAVICON: ${faviconUrl}` : 'FAVICON: not found'}
${effects.length ? 'EFFECTS:\n' + effects.join('\n') : ''}`.replace(/\n{3,}/g, '\n\n').trim();

  console.log(output);
  // Kept on window so the DevTools console can copy it reliably: copy(__styleTokens)
  window.__styleTokens = output;
  let copied = false;
  try {
    const ta = document.createElement('textarea');
    ta.value = output;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    copied = document.execCommand('copy');
    document.body.removeChild(ta);
  } catch (e) {
    copied = false;
  }
  // execCommand reports false when the browser refused the copy; never claim a copy that did not happen.
  console.log(copied
    ? '\n(Copied to clipboard. If the clipboard is empty, type: copy(__styleTokens))'
    : '\n(Not copied. Type: copy(__styleTokens) and press Enter)');
})();
