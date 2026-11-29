// Mobile hero (V4.1): presentation and primary CTA inside the first screen on 360–430px phones, compact
// identity card, no overlaps/overflow, touch targets >= 44px; tablet/desktop hero geometry unchanged rules.
// Usage: node tests/e2e-mobile-hero.cjs <playwright> [chromium,...]
const pw = require(process.argv[2]); const ONLY = process.argv[3] || 'chromium';
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
let failures = 0;
const check = (name, ok, detail) => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };

async function run(name) {
  const b = await pw[name].launch();
  for (const [w, h] of [[360, 740], [375, 667], [390, 844], [412, 915], [430, 932]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, ...(name !== 'firefox' ? { isMobile: true } : {}) });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      const R = s => { const e = document.querySelector(s); const q = e.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), right: Math.round(q.right), h: Math.round(q.height) }; };
      const order = ['.hero .eyebrow', '#hero-title', '.ph-mobile', '.hero .lede', '.hero-actions'].map(R);
      const stacked = order.every((q, i) => i === 0 || q.top >= order[i - 1].bottom - 1);
      const btns = [...document.querySelectorAll('.hero-actions .btn')].map(e => e.getBoundingClientRect());
      const photo = document.querySelector('.ph-mobile img').getBoundingClientRect();
      const cap = document.querySelector('.ph-mobile figcaption').getBoundingClientRect();
      const h1 = document.getElementById('hero-title');
      return { vh: innerHeight, cta1Bottom: Math.round(btns[0].bottom), ledeTop: order[3].top, cardH: order[2].h, stacked,
        photoBesideCaption: photo.right <= cap.left + 1 && photo.width >= 96, photoLoaded: document.querySelector('.ph-mobile img').currentSrc.endsWith('.webp'),
        h1Lines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)), h1px: parseFloat(getComputedStyle(h1).fontSize),
        minTarget: Math.min(...btns.map(q => q.height)), overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        clipped: [...document.querySelectorAll('.hero h1, .hero .lede, .ph-mobile figcaption b, .ph-mobile figcaption span')].some(e => e.scrollWidth > e.clientWidth + 1) };
    });
    check(`[${name}] ${w}x${h} lede and primary CTA in the first screen`, r.cta1Bottom <= r.vh && r.ledeTop < r.vh * .7, r);
    check(`[${name}] ${w}x${h} compact identity card, ordered, no overlap/overflow/clipping`, r.cardH <= 170 && r.stacked && r.photoBesideCaption && r.photoLoaded && r.overflowX === 0 && !r.clipped, r);
    check(`[${name}] ${w}x${h} headline 3–4 lines at 32–42px, targets >= 44px`, r.h1Lines >= 3 && r.h1Lines <= 4 && r.h1px >= 32 && r.h1px <= 42 && r.minTarget >= 44 && !errs.length, { h1Lines: r.h1Lines, h1px: r.h1px, minTarget: r.minTarget, errs });
    await c.close();
  }
  // Desktop keeps the large portrait stage, the compact card is mobile-only.
  for (const w of [768, 1440]) {
    const c = await b.newContext({ viewport: { width: w, height: 900 } }); const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ panel: !!document.querySelector('.ph-panel').getClientRects().length, mobileCard: !!document.querySelector('.ph-mobile').getClientRects().length, h1px: parseFloat(getComputedStyle(document.getElementById('hero-title')).fontSize) }));
    check(`[${name}] ${w}px desktop/tablet portrait stage unchanged`, r.panel && !r.mobileCard && r.h1px >= 40, r);
    await c.close();
  }
  await b.close();
}
(async () => {
  for (const n of ONLY.split(',')) { try { await run(n); } catch (e) { failures++; console.log(`FAIL [${n}] could not run: ${e.message.split('\n')[0]}`); } }
  console.log(failures ? `${failures} FAILED` : 'ALL MOBILE HERO CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})();
