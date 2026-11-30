// V4 checks (read-only; repo served under /EduardoPalacios/ by tests/serve.cjs on port 8765):
// self-hosted fonts, WebP evidence weight, LCP/CLS, reading progress, active nav section,
// trayectoria list semantics and footer navigation.
const pw = require(process.argv[2]); const ONLY = process.argv[3];
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
const log = (...a) => console.log(...a);
let failures = 0;
const check = (name, ok, detail) => { if (!ok) failures++; log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' ' + JSON.stringify(detail) : ''}`); };

async function run(browserName) {
  const b = await pw[browserName].launch();
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const o = { viewport: { width: w, height: h } };
    if (w < 800) { o.hasTouch = true; if (browserName !== 'firefox') o.isMobile = true; }
    const ctx = await b.newContext(o); const p = await ctx.newPage();
    const errs = [], bytes = { font: 0, image: 0, projects: 0 }, ext = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('request', r => { if (!r.url().startsWith('http://127.0.0.1')) ext.push(r.url()); });
    p.on('response', async r => {
      const t = r.request().resourceType(); const len = +(r.headers()['content-length'] || 0) || (await r.body().catch(() => Buffer.alloc(0))).length;
      if (t === 'font') bytes.font += len;
      if (t === 'image') { bytes.image += len; if (r.url().includes('/assets/projects/')) bytes.projects += len; }
    });
    await p.addInitScript(() => {
      window.__cls = 0; window.__lcp = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(900);
    const tag = `[${browserName} ${w}px]`;

    const fonts = await p.evaluate(async () => { await document.fonts.ready; return {
      geist: document.fonts.check('700 40px Geist'), serif: document.fonts.check('italic 400 40px "Instrument Serif"'),
      h1: getComputedStyle(document.getElementById('hero-title')).fontFamily.split(',')[0] }; });
    check(`${tag} self-hosted fonts active`, fonts.geist && fonts.serif && /Geist/.test(fonts.h1), fonts);
    const lcp = await p.evaluate(() => window.__lcp);
    if (browserName === 'chromium') check(`${tag} LCP < 2500ms (local)`, lcp > 0 && lcp < 2500, { lcp: Math.round(lcp) });
    check(`${tag} initial project images < 250KB`, bytes.projects < 250 * 1024, { projectsKB: Math.round(bytes.projects / 1024) });

    // Reading progress + active section
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const states = [];
    for (const id of ['casos', 'trayectoria', 'capacidades', 'metodo']) {
      await p.evaluate(id => { const t = document.getElementById(id); scrollTo(0, t.getBoundingClientRect().top + scrollY + 40); }, id);
      await p.waitForTimeout(250);
      states.push(await p.evaluate(() => ({ cur: document.querySelector('#nav a[aria-current]')?.hash || null, p: +getComputedStyle(document.getElementById('readProgress')).getPropertyValue('--p') })));
    }
    await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(300);
    const end = await p.evaluate(() => ({ cur: document.querySelector('#nav a[aria-current]')?.hash || null, p: +getComputedStyle(document.getElementById('readProgress')).getPropertyValue('--p') }));
    const order = states.map(s => s.cur);
    check(`${tag} active nav follows scroll`, JSON.stringify(order) === JSON.stringify(['#casos', '#trayectoria', '#capacidades', '#metodo']) && end.cur === '#contacto', { order, end: end.cur });
    check(`${tag} progress grows monotonically to 1`, states.every((s, i) => i === 0 || s.p >= states[i - 1].p) && end.p > 0.99, states.map(s => s.p).concat(end.p));
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250);
    const top = await p.evaluate(() => document.querySelectorAll('#nav a[aria-current]').length);
    check(`${tag} no active section on hero`, top === 0, { top });

    // Semantics + layout
    const sem = await p.evaluate(() => {
      const lists = [...document.querySelectorAll('#trayectoria .journey')];
      const foot = document.querySelector('.site-footer nav[aria-label]');
      const small = [...document.querySelectorAll('.site-footer a, .tra-cv, .tlink')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.width < 24 || r.height < 24).length;
      return { listItems: lists.length === 2 && lists.every(j => j.tagName === 'OL' && [...j.children].every(c => c.tagName === 'LI')), items: lists.map(j => j.children.length).join('+'), footerNav: !!foot, small,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        counts: [...document.querySelectorAll('.tlink-count')].map(e => e.textContent) };
    });
    check(`${tag} trayectoria: experience and education as ordered lists (6 + 3, confirmed trajectory)`, sem.listItems && sem.items === '6+3', sem);
    check(`${tag} footer navigation + 24px targets + no overflow`, sem.footerNav && sem.small === 0 && sem.overflowX === 0, sem);
    check(`${tag} evidence counts match galleries`, JSON.stringify(sem.counts) === JSON.stringify(['12 capturas', '13 capturas']), sem.counts);

    // Legacy PNG captures: still served at their old URLs, never requested by the page itself.
    if (w >= 1000) {
      const pngReq = [];
      p.on('request', r => { if (/\/assets\/projects\/[^/]+\.png$/.test(r.url())) pngReq.push(r.url()); });
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * .8) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } });
      for (const m of ['modal-pos', 'modal-aqer']) {
        await p.evaluate(id => { const d = document.getElementById(id); d.showModal(); d.querySelectorAll('details').forEach(x => x.open = true); d.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); }, m);
        await p.waitForTimeout(900); await p.evaluate(id => document.getElementById(id).close(), m);
      }
      await p.evaluate(() => scrollTo(0, 0));
      const pageRequestedPng = pngReq.length; // counted before the checks below fetch the legacy URLs themselves
      const legacy = await p.evaluate(async () => {
        const names = [...document.querySelectorAll('.evidence-slide')].map(b => b.dataset.src.replace(/\.webp$/, '.png'));
        const res = await Promise.all([...new Set(names)].map(async u => { const r = await fetch(u, { cache: 'no-store' }); const b = await r.arrayBuffer(); const sig = new Uint8Array(b.slice(0, 4)); return { u, ok: r.ok && sig[1] === 0x50 && sig[2] === 0x4E && sig[3] === 0x47 }; }));
        return { total: res.length, ok: res.filter(r => r.ok).length, bad: res.filter(r => !r.ok).map(r => r.u) };
      });
      check(`${tag} page never requests legacy PNGs`, pageRequestedPng === 0, { pngRequests: pageRequestedPng });
      check(`${tag} 25 legacy PNG URLs still served as PNG`, legacy.total === 25 && legacy.ok === 25, legacy);
    }

    // Lightbox loads the full WebP
    if (w >= 1000) {
      await p.click('[data-modal-target="modal-aqer"]'); await p.waitForTimeout(300);
      await p.click('#modal-aqer .evidence-slide'); await p.waitForTimeout(700);
      const lb = await p.evaluate(() => { const i = document.getElementById('lightbox-image'); return { src: i.currentSrc.split('/').pop(), w: i.naturalWidth }; });
      check(`${tag} lightbox shows full-resolution WebP`, /\.webp$/.test(lb.src) && !/-760\./.test(lb.src) && lb.w >= 1400, lb);
    }

    const cls = await p.evaluate(() => window.__cls);
    if (browserName === 'chromium') check(`${tag} CLS < 0.1`, cls < 0.1, { cls: +cls.toFixed(4) });
    check(`${tag} no page errors / external requests`, !errs.length && !ext.length, { errs, ext: ext.slice(0, 3) });
    log(`${tag} transfer KB`, JSON.stringify({ font: Math.round(bytes.font / 1024), image: Math.round(bytes.image / 1024) }));
    await ctx.close();
  }
  // Header: five nav links stay on one line at every desktop width the full nav is shown.
  for (const w of [921, 960, 1024, 1180]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 700 } }); const p = await ctx.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const R = s => document.querySelector(s).getBoundingClientRect();
      return { linkH: Math.max(...[...document.querySelectorAll('#nav a')].map(a => Math.round(a.getBoundingClientRect().height))),
        gapBrand: Math.round(R('#nav').left - R('.brand').right), gapActions: Math.round(R('.header-actions').left - R('#nav').right) }; });
    check(`[${browserName} ${w}px] header fits on one line`, r.linkH < 42 && r.gapBrand >= 8 && r.gapActions >= 8, r);
    await ctx.close();
  }
  // Deep link lands on its section once fonts settle
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
    await p.goto(BASE + '#capacidades', { waitUntil: 'load' }); await p.waitForTimeout(1500);
    const top = await p.evaluate(() => Math.round(document.getElementById('capacidades').getBoundingClientRect().top));
    check(`[${browserName} 1440px] deep link #capacidades lands at top`, Math.abs(top) <= 4, { top }); await ctx.close(); }
  await b.close();
}

(async () => {
  for (const n of (ONLY || 'chromium').split(',')) await run(n);
  log(failures ? `${failures} FAILED` : 'ALL V4 CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})();
