// Hash navigation and scroll restoration (REV-V4 R1–R4, R8, R9). Read-only; site served by
// tests/serve.cjs on port 8765. Usage: node tests/e2e-nav-restore.cjs <playwright> [chromium,firefox,webkit]
const pw = require(process.argv[2]); const ONLY = process.argv[3] || 'chromium';
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
let failures = 0;
const check = (name, ok, detail) => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };
const top = (p, id) => p.evaluate(i => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
const noSmooth = p => p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
// Hold web fonts back so they swap in after the initial fragment jump (worst case for drift).
const slowFonts = (p, ms) => p.route(/\.woff2$/, async r => { await new Promise(s => setTimeout(s, ms)); await r.continue(); });

async function run(name) {
  const b = await pw[name].launch();
  const ctx = async (o = {}) => b.newContext({ viewport: { width: 1440, height: 900 }, ...o });
  const T = `[${name}]`;

  // 1. Initial hash load re-anchors after late fonts, for several targets and widths.
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const c = await ctx({ viewport: { width: w, height: h } }); const res = {};
    for (const id of ['metodo', 'casos', 'capacidades', 'trayectoria', 'contacto']) {
      const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await slowFonts(p, 900);
      await p.goto(BASE + '#' + id, { waitUntil: 'load' }); await p.waitForTimeout(700);
      const max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
      const smooth = await p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
      res[id] = { top: await top(p, id), atBottom: max < 2, errs: errs.length, smooth }; await p.close();
    }
    const ok = Object.values(res).every(r => (Math.abs(r.top) <= 4 || r.atBottom) && !r.errs && r.smooth === 'smooth');
    check(`${T} ${w}px initial #hash lands on target after late fonts; smooth scrolling restored`, ok, res);
    await c.close();
  }

  // 2. Reload keeps the visitor's position (no jump back to the hash target).
  { const c = await ctx(); const p = await c.newPage();
    await p.goto(BASE + '#capacidades', { waitUntil: 'load' }); await p.waitForTimeout(1200); await noSmooth(p);
    await p.evaluate(() => scrollTo(0, document.getElementById('contacto').getBoundingClientRect().top + scrollY));
    await p.waitForTimeout(400); const before = await top(p, 'contacto');
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2000);
    const after = await top(p, 'contacto'), cap = await top(p, 'capacidades');
    check(`${T} reload with #hash keeps restored scroll`, Math.abs(after - before) <= 40 && Math.abs(cap) > 200, { before, after, capacidades: cap });
    await c.close(); }

  // 3. Back/forward keeps the position the visitor left.
  { const c = await ctx(); const p = await c.newPage();
    await p.goto(BASE + '#trayectoria', { waitUntil: 'load' }); await p.waitForTimeout(1200); await noSmooth(p);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
    await p.goto(BASE + 'robots.txt'); await p.goBack({ waitUntil: 'load' }); await p.waitForTimeout(2000);
    const y = await p.evaluate(() => Math.round(scrollY));
    check(`${T} back/forward keeps restored scroll`, y < 40, { scrollY: y });
    await p.goForward(); await p.goBack({ waitUntil: 'load' }); await p.waitForTimeout(1500);
    const y2 = await p.evaluate(() => Math.round(scrollY));
    check(`${T} second back keeps restored scroll`, y2 < 40, { scrollY: y2 });
    await c.close(); }

  // 4. Visitor scrolls before load finishes: scrollbar (script scroll, no input events), keyboard, wheel.
  for (const mode of ['scrollbar', 'keyboard', 'wheel']) {
    const c = await ctx(); const p = await c.newPage(); await slowFonts(p, 2200);
    const nav = p.goto(BASE + '#casos', { waitUntil: 'load' });
    await p.waitForSelector('#contacto'); await p.waitForTimeout(500); await noSmooth(p);
    if (mode === 'scrollbar') await p.evaluate(() => scrollTo(0, document.getElementById('contacto').getBoundingClientRect().top + scrollY));
    if (mode === 'keyboard') { await p.focus('body').catch(() => {}); for (let i = 0; i < 4; i++) await p.keyboard.press('PageDown'); }
    if (mode === 'wheel') { await p.mouse.move(700, 500); await p.mouse.wheel(0, 2400); }
    await p.waitForTimeout(300); const y0 = await p.evaluate(() => scrollY);
    await nav; await p.waitForTimeout(1200); const y1 = await p.evaluate(() => scrollY), casos = await top(p, 'casos');
    check(`${T} manual scroll (${mode}) before load is respected`, y0 > 0 && Math.abs(casos) > 150 && Math.abs(y1 - y0) < 300, { y0: Math.round(y0), y1: Math.round(y1), casosTop: casos });
    await c.close();
  }

  // 5. Malformed and encoded hashes never throw; an encoded valid id still resolves.
  { const c = await ctx(); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    for (const h of ['#100%', '#%E0%A4%A', '#%', '#no-existe']) { await p.goto(BASE + h, { waitUntil: 'load' }); await p.waitForTimeout(500); }
    await p.goto(BASE); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = '#100%'; }); await p.waitForTimeout(300);
    const p2 = await c.newPage(); p2.on('pageerror', e => errs.push(e.message));
    await p2.goto(BASE + '#%63apacidades', { waitUntil: 'load' }); await p2.waitForTimeout(1200);
    const t = await top(p2, 'capacidades');
    check(`${T} malformed hashes raise no page errors`, errs.length === 0, errs);
    check(`${T} percent-encoded valid hash resolves`, Math.abs(t) <= 4, { top: t });
    await c.close(); }

  // 6. Keyboard navigation through the main menu.
  { const c = await ctx(); const p = await c.newPage(); await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(500);
    let reached = null;
    for (let i = 0; i < 12 && !reached; i++) { await p.keyboard.press('Tab'); reached = await p.evaluate(() => document.activeElement.matches('#nav a[href="#trayectoria"]') || null); }
    if (reached) { await p.keyboard.press('Enter'); await p.waitForTimeout(2200); }
    const st = await p.evaluate(() => ({ hash: location.hash, top: Math.round(document.getElementById('trayectoria').getBoundingClientRect().top), cur: document.querySelector('#nav a[aria-current]')?.hash }));
    check(`${T} keyboard: Tab to nav link + Enter reaches section and marks it current`, !!reached && st.hash === '#trayectoria' && Math.abs(st.top) <= 4 && st.cur === '#trayectoria', st);
    await c.close(); }

  // 7. Gallery: open from case button, slide → lightbox, Escape closes each layer, focus returns.
  { const c = await ctx(); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '#casos', { waitUntil: 'load' }); await p.waitForTimeout(800);
    await p.focus('[data-modal-target="modal-pos"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const slide = p.locator('#modal-pos .evidence-slide').first(); await slide.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
    const lb = await p.evaluate(() => ({ open: document.getElementById('image-lightbox').open, src: document.getElementById('lightbox-image').currentSrc.split('/').pop() }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const afterLb = await p.evaluate(() => ({ lb: document.getElementById('image-lightbox').open, modal: document.getElementById('modal-pos').open, focusSlide: document.activeElement.classList.contains('evidence-slide') }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const afterModal = await p.evaluate(() => ({ modal: document.getElementById('modal-pos').open, focus: document.activeElement.getAttribute('data-modal-target') }));
    check(`${T} gallery Escape layers + focus return`, lb.open && /\.webp$/.test(lb.src) && !afterLb.lb && afterLb.modal && afterLb.focusSlide && !afterModal.modal && afterModal.focus === 'modal-pos' && !errs.length, { lb, afterLb, afterModal, errs });
    await c.close(); }

  // 8. Trayectoria hover lift (fine pointer) and its reduced-motion opt-out.
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const c = await ctx({ reducedMotion }); const p = await c.newPage();
    await p.goto(BASE + '#trayectoria', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    const li = p.locator('.journey > li').nth(1); await li.hover(); await p.waitForTimeout(900);
    const ty = await li.evaluate(e => { const m = getComputedStyle(e).transform; return m === 'none' ? 0 : Math.round(new DOMMatrix(m).m42); });
    check(`${T} trayectoria hover (${reducedMotion})`, reducedMotion === 'reduce' ? ty === 0 : ty === -4, { translateY: ty });
    await c.close();
  }

  // 9. Footer brand subtitle stays visible at intermediate widths; header nav keeps one line.
  for (const w of [360, 768, 921, 999, 1000, 1024, 1100, 1280, 1920]) {
    const c = await ctx({ viewport: { width: w, height: 800 } }); const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ footSub: getComputedStyle(document.querySelector('.foot-brand .brand small')).display !== 'none',
      navLines: Math.max(...[...document.querySelectorAll('#nav a')].map(a => a.getClientRects().length)),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      // Timeline cards form one row or one column, never a wrapped grid (wrapped nodes overlap cards).
      // each timeline (experience, education) is one row or one column, never a wrapped grid
      timeline: (() => { const kinds = [...document.querySelectorAll('.journey')].map(j => { const r = [...j.children].map(e => e.getBoundingClientRect());
        return r.every(x => Math.abs(x.top - r[0].top) < 1) ? 'row' : r.every(x => Math.abs(x.left - r[0].left) < 1) ? 'column' : 'wrapped'; });
        return kinds.every(k => k === kinds[0]) ? kinds[0] : kinds.join('/'); })(),
      nav: getComputedStyle(document.getElementById('nav')).display !== 'none' }));
    const navOk = !r.nav || r.navLines === 1;
    check(`${T} ${w}px footer subtitle visible, nav single line, timeline not wrapped`, r.footSub && navOk && r.overflowX === 0 && r.timeline === (w >= 1000 ? 'row' : 'column'), r);
    await c.close();
  }
  await b.close();
}

(async () => {
  for (const n of ONLY.split(',')) {
    try { await run(n); } catch (e) { failures++; console.log(`FAIL [${n}] could not run: ${e.message.split('\n')[0]}`); }
  }
  console.log(failures ? `${failures} FAILED` : 'ALL NAV/RESTORE CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})();
