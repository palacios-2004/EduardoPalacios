// Rendered-pixel contrast audit (covers text on gradients, images and translucent colours, which the DOM-only
// check in a11y-audit.cjs skips). For each viewport position: record every visible text element, hide all text,
// screenshot the real background, then let tests/contrast_pixels.py compare each element's colour against the
// pixels behind it. Read-only; site served by tests/serve.cjs on port 8765.
// Usage: node tests/contrast-pixels.cjs <playwright> <outdir> && python3 -I -B tests/contrast_pixels.py <outdir>
const pw = require(process.argv[2]); const OUT = process.argv[3];
const fs = require('fs'); fs.mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${process.env.PORT || 8765}/EduardoPalacios/`;
(async () => {
  const b = await pw.chromium.launch(); const index = [];
  for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', ...(w < 800 ? { isMobile: true, hasTouch: true } : {}) });
    const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('cv-off'); });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0, i = 0; y < H; y += Math.round(h * .85), i++) {
      await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(350);
      const items = await p.evaluate(() => {
        const out = []; const vh = innerHeight, vw = innerWidth;
        const sel = 'main p, main span, main b, main a, main button, main li, main h1, main h2, main h3, main h4, main small, main dt, main dd, main label, footer span, footer a, footer p, footer b, footer small, header a, header b, header small, header button';
        document.querySelectorAll(sel).forEach(e => {
          if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
          if (e.closest('[aria-hidden="true"], dialog, [inert]')) return;
          if (e.checkVisibility && !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
          let op = 1; for (let n = e; n; n = n.parentElement) op *= +getComputedStyle(n).opacity; if (op < .99) return;
          const b0 = e.getBoundingClientRect(), cs = getComputedStyle(e), px = k => parseFloat(cs[k]) || 0;
          // content box only: padding and borders (chip outlines, button edges) are not the text's background
          const r = { left: b0.left + px('borderLeftWidth') + px('paddingLeft'), top: b0.top + px('borderTopWidth') + px('paddingTop'),
            right: b0.right - px('borderRightWidth') - px('paddingRight'), bottom: b0.bottom - px('borderBottomWidth') - px('paddingBottom') };
          // only the part not clipped by scrolling/overflow containers is visible text
          const w0 = r.right - r.left;
          for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
            const o = getComputedStyle(a); if (!/(hidden|auto|scroll|clip)/.test(o.overflowX + o.overflowY)) continue;
            const q = a.getBoundingClientRect(); r.left = Math.max(r.left, q.left); r.right = Math.min(r.right, q.right); r.top = Math.max(r.top, q.top); r.bottom = Math.min(r.bottom, q.bottom);
          }
          r.width = r.right - r.left; r.height = r.bottom - r.top;
          if (r.width < w0 * .5) return; // mostly scrolled out of its container
          if (r.width < 4 || r.height < 6 || r.top < 0 || r.bottom > vh || r.left < 0 || r.right > vw) return;
          // text that is currently under the fixed header is covered by it: measured with the header instead
          const hb = document.getElementById('header').getBoundingClientRect().bottom;
          if (!e.closest('#header') && r.top < hb) return; if (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') return; // gradient text: checked visually
          out.push({ t: (e.className || e.tagName).toString().slice(0, 24) + ' "' + e.textContent.trim().slice(0, 28) + '"', x: r.left, y: r.top, w: r.width, h: r.height,
            color: cs.color, size: parseFloat(cs.fontSize), weight: +cs.fontWeight, disabled: !!e.closest(':disabled') });
        });
        return out;
      });
      const style = await p.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; }' });
      await p.waitForTimeout(80);
      const file = `${tag}-${String(i).padStart(2, '0')}.png`;
      await p.screenshot({ path: `${OUT}/${file}` });
      await style.evaluate(n => n.remove());
      index.push({ file, w, h, items });
    }
    await c.close();
  }
  fs.writeFileSync(`${OUT}/index.json`, JSON.stringify(index));
  await b.close();
  console.log('frames', index.length, 'items', index.reduce((n, f) => n + f.items.length, 0));
})();
