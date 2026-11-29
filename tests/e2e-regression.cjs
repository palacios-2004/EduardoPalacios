// REV-03C regression battery (read-only; repo served under /EduardoPalacios/)
const pw = require(process.argv[2]); const OUT = process.argv[3]; const ONLY = process.argv[4];
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
const SIZES = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
const log = (...a) => console.log(...a);

async function ctxFor(b, name, w, h, extra = {}) {
  const o = { viewport: { width: w, height: h }, hasTouch: w < 800, ...extra };
  if (name !== 'firefox' && w < 800) o.isMobile = true;
  return b.newContext(o);
}

async function layoutChecks(b, name) {
  for (const [w, h] of SIZES) {
    const ctx = await ctxFor(b, name, w, h); const p = await ctx.newPage();
    const errs = [], bad = [], ext = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('requestfailed', r => bad.push(r.url())); p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    p.on('request', r => { if (!r.url().startsWith('http://127.0.0.1')) ext.push(r.url()); });
    await p.goto(BASE, { waitUntil: 'load' }); await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.waitForTimeout(1200);
    // scroll whole page so lazy images load and reveals fire
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * .8) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); });
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const R = e => e.getBoundingClientRect();
      const hit = (a, c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1;
      const imgs = [...document.querySelectorAll('main img')].filter(i => i.offsetParent);
      const broken = imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src'));
      const h1 = R(document.getElementById('hero-title')); const btns = [...document.querySelectorAll('.hero-actions .btn')].map(R);
      const fl = [...document.querySelectorAll('.fl, .phm-tag')].filter(e => e.getClientRects().length && R(e).width);
      const header = [...document.querySelectorAll('#header .brand, #motionBtn, .header-cta, #menuBtn, #nav')].filter(e => e.offsetParent && R(e).width && getComputedStyle(e).display !== 'none');
      const headerOverlap = header.some((a, i) => header.some((c, j) => j > i && !a.contains(c) && !c.contains(a) && hit(R(a), R(c))));
      const headerOut = header.filter(e => R(e).right > innerWidth + 1 || R(e).left < -1).map(e => e.id || e.className);
      // interactive controls smaller than 24px (WCAG 2.5.8 minimum) that are visible
      const small = [...document.querySelectorAll('main a, main button, header a, header button')].filter(e => e.offsetParent && !e.closest('dialog') && getComputedStyle(e).visibility === 'visible').filter(e => { const q = R(e); return q.width > 0 && (q.width < 24 || q.height < 24); }).map(e => (e.id || e.className || e.tagName).toString().slice(0, 24) + ':' + Math.round(R(e).width) + 'x' + Math.round(R(e).height));
      // elements wider than viewport inside main
      const wide = [...document.querySelectorAll('main *')].filter(e => { const q = R(e); return q.right > document.documentElement.clientWidth + 2 && getComputedStyle(e).position !== 'fixed' && !e.closest('.marquee') && !e.closest('[aria-hidden="true"]'); }).slice(0, 5).map(e => (e.id || e.className || e.tagName).toString().slice(0, 30));
      return { overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, visibleImgs: imgs.length, broken, floatsOverHeadOrCTA: fl.filter(e => [h1, ...btns].some(q => hit(R(e), q))).length, headerOverlap, headerOut, smallTargets: small.slice(0, 6), smallCount: small.length, wideEls: wide, unrevealed: [...document.querySelectorAll('.reveal')].filter(e => !e.classList.contains('in')).length };
    });
    log(`[${name}] ${w}x${h}`, JSON.stringify(r), `errors:${errs.length}${errs.length ? ' ' + errs.slice(0, 2).join(' | ') : ''} bad:${bad.length}${bad.length ? ' ' + bad.slice(0, 3).join(' | ') : ''} external:${ext.length}`);
    if (name === 'chromium' || w === 390 || w === 1440) await p.screenshot({ path: `${OUT}/${name}-${w}-hero.png` });
    await ctx.close();
  }
}

async function dialogChecks(b, name, w, h) {
  const ctx = await ctxFor(b, name, w, h); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.waitForTimeout(800);
  const res = {};
  for (const id of ['modal-pos', 'modal-aqer', 'modal-omnia', 'modal-club']) {
    const opener = p.locator(`.project-details-btn[data-modal-target="${id}"]`).first();
    if (!(await opener.count())) { res[id] = 'NO OPENER'; continue; }
    await opener.scrollIntoViewIfNeeded(); await opener.click(); await p.waitForTimeout(250);
    const opened = await p.evaluate(i => ({ open: document.getElementById(i).open, focusInside: document.getElementById(i).contains(document.activeElement), focus: document.activeElement.className }), id);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const after = await p.evaluate(i => ({ closed: !document.getElementById(i).open, focusBack: document.activeElement.matches(`.project-details-btn[data-modal-target="${i}"]`) }), id);
    // backdrop click close
    await opener.click(); await p.waitForTimeout(200);
    await p.mouse.click(3, h - 3); await p.waitForTimeout(200);
    const backdrop = await p.evaluate(i => !document.getElementById(i).open, id);
    if (!backdrop) { await p.keyboard.press('Escape'); }
    res[id] = { ...opened, ...after, backdropCloses: backdrop };
  }
  log(`[${name}] ${w}px dialogs`, JSON.stringify(res));
  // galleries
  for (const [modal, gal, n] of [['modal-pos', 'posbarber', 12], ['modal-aqer', 'aqer', 13]]) {
    await p.locator(`.project-details-btn[data-modal-target="${modal}"]`).first().click(); await p.waitForTimeout(250);
    const first = p.locator(`#${modal} .evidence-slide[data-gallery="${gal}"]`).first();
    await first.scrollIntoViewIfNeeded(); await first.click(); await p.waitForTimeout(300);
    const seen = new Set(); let loaded = 0, titles = 0, foreign = 0;
    for (let k = 0; k < n; k++) {
      await p.waitForFunction(() => { const i = document.getElementById('lightbox-image'); return document.getElementById('lightbox-loading').hidden && (i.naturalWidth > 0 || document.getElementById('lightbox-error').textContent); }, null, { timeout: 8000 }).catch(() => {});
      const s = await p.evaluate(() => { const i = document.getElementById('lightbox-image'); return { src: i.getAttribute('src'), ok: i.naturalWidth > 0, t: document.getElementById('lightbox-title').textContent, err: document.getElementById('lightbox-error').textContent }; });
      seen.add(s.src); if (s.ok) loaded++; if (s.t) titles++; if (s.src && !s.src.includes(gal === 'posbarber' ? 'posbarber-' : 'aqer-')) foreign++;
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(120);
    }
    const wrapped = await p.evaluate(() => document.getElementById('lightbox-image').getAttribute('src'));
    // tab trap
    const focusSeq = [];
    for (let k = 0; k < 4; k++) { await p.keyboard.press('Tab'); focusSeq.push(await p.evaluate(() => document.activeElement.className.split(' ')[0])); }
    const trapped = await p.evaluate(() => document.getElementById('image-lightbox').contains(document.activeElement));
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const back = await p.evaluate(() => ({ lbClosed: !document.getElementById('image-lightbox').open, focusOnSlide: document.activeElement.classList.contains('evidence-slide') }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    log(`[${name}] ${w}px gallery ${gal}: unique ${seen.size}/${n} loaded ${loaded}/${n} titles ${titles} foreign ${foreign} wrapsToFirst ${[...seen][0] === wrapped} tabTrap ${trapped} ${focusSeq.join('>')} ${JSON.stringify(back)}`);
  }
  // error state: point a slide to a missing file
  await p.evaluate(() => { const s = document.querySelector('#modal-pos .evidence-slide'); s.dataset.src = 'assets/projects/__missing__.png'; });
  await p.locator('.project-details-btn[data-modal-target="modal-pos"]').first().click(); await p.waitForTimeout(200);
  await p.locator('#modal-pos .evidence-slide').first().click(); await p.waitForTimeout(1200);
  log(`[${name}] lightbox error state:`, await p.evaluate(() => JSON.stringify({ err: document.getElementById('lightbox-error').textContent, busy: document.querySelector('.lightbox-media').getAttribute('aria-busy') })));
  log(`[${name}] dialog page errors ${errs.length}`);
  await ctx.close();
}

async function interactionChecks(b, name) {
  // mobile menu
  let ctx = await ctxFor(b, name, 390, 844); let p = await ctx.newPage();
  await p.goto(BASE); await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.waitForTimeout(600);
  const before = await p.evaluate(() => ({ navVisible: getComputedStyle(document.getElementById('nav')).display !== 'none', tabbableHidden: [...document.querySelectorAll('#nav a')].some(a => a.offsetParent) }));
  await p.click('#menuBtn'); await p.waitForTimeout(200);
  const open = await p.evaluate(() => ({ expanded: document.getElementById('menuBtn').getAttribute('aria-expanded'), links: [...document.querySelectorAll('#nav a')].filter(a => a.offsetParent).length }));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  const esc = await p.evaluate(() => document.getElementById('menuBtn').getAttribute('aria-expanded'));
  // tab out of open menu: does it stay open behind?
  if (esc !== 'true') { await p.click('#menuBtn'); await p.waitForTimeout(100); }
  for (let k = 0; k < 8; k++) await p.keyboard.press('Tab');
  const afterTab = await p.evaluate(() => ({ expanded: document.getElementById('menuBtn').getAttribute('aria-expanded'), focusInNav: document.getElementById('nav').contains(document.activeElement), focus: (document.activeElement.id || document.activeElement.className || '').toString().slice(0, 30) }));
  if (await p.evaluate(() => document.getElementById('menuBtn').getAttribute('aria-expanded')) !== 'true') { await p.click('#menuBtn'); await p.waitForTimeout(150); }
  await p.click('#nav a[href="#casos"]'); await p.waitForTimeout(1200);
  const navTo = await p.evaluate(() => ({ hash: location.hash, closed: document.getElementById('menuBtn').getAttribute('aria-expanded'), casosTop: Math.round(document.getElementById('casos').getBoundingClientRect().top) }));
  log(`[${name}] mobile menu before ${JSON.stringify(before)} open ${JSON.stringify(open)} escCloses ${esc === 'false'} afterTabbingOut ${JSON.stringify(afterTab)} navigate ${JSON.stringify(navTo)}`);
  await ctx.close();

  // motion control + showcase
  ctx = await ctxFor(b, name, 1440, 900); p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.waitForTimeout(800);
  const running = () => p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
  const r0 = await running();
  await p.click('#motionBtn'); await p.waitForTimeout(400);
  const m1 = await p.evaluate(() => ({ pressed: document.getElementById('motionBtn').getAttribute('aria-pressed'), label: document.getElementById('motionBtn').textContent, noMotion: document.documentElement.classList.contains('no-motion') }));
  const r1 = await running();
  await p.click('#motionBtn'); await p.waitForTimeout(300);
  log(`[${name}] motion toggle: running anims ${r0} -> ${r1} ${JSON.stringify(m1)} -> back ${await p.evaluate(() => document.getElementById('motionBtn').getAttribute('aria-pressed'))}`);
  // showcase
  await p.evaluate(() => { const e = document.getElementById('app'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 90); });
  await p.waitForTimeout(600);
  const st = () => p.evaluate(() => ({ sel: document.querySelector('#appTabs [aria-selected="true"]').id, auto: document.getElementById('app').getAttribute('data-autoplay'), state: document.getElementById('app').getAttribute('data-autoplay-state') }));
  const s0 = await st(); await p.waitForTimeout(11800); const s1 = await st();
  // focus into app with Tab only (no click): does autoplay keep changing under focus?
  // real keyboard focus (Tab from the tour control): only keyboard focus holds the tour since V4.1
  await p.focus('#appAuto'); await p.keyboard.press('Tab'); const sf0 = await st(); await p.waitForTimeout(11800); const sf1 = await st();
  // click a tab -> takeover
  await p.locator('#tab-rep').scrollIntoViewIfNeeded(); const blocker = await p.evaluate(() => { const r = document.getElementById('tab-rep').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && !document.getElementById('tab-rep').contains(e) ? (e.id || e.className).toString().slice(0, 40) : 'none'; }); log(`[${name}] element over #tab-rep: ${blocker}`); await p.click('#tab-rep', { timeout: 5000 }); await p.waitForTimeout(300); const sc = await st(); await p.waitForTimeout(12000); const sc2 = await st();
  // keyboard roving
  await p.focus('#tab-rep'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
  const kb = await p.evaluate(() => ({ focus: document.activeElement.id, sel: document.querySelector('#appTabs [aria-selected="true"]').id, inertOthers: [...document.querySelectorAll('.app-views .view')].filter(v => !v.classList.contains('is-active')).every(v => v.inert) }));
  // shared state: POS sale should reach Admin movements
  await p.click('#tab-pos'); await p.waitForTimeout(300);
  const prodBtns = p.locator('#view-pos .prod, #view-pos [data-add], #view-pos .p-card button, #catalog button').first();
  const hasProd = await prodBtns.count();
  let shared = 'skipped';
  if (hasProd) {
    const movsBefore = await p.evaluate(() => document.querySelectorAll('#movBody tr, #movBody li, #movBody > *').length);
    await prodBtns.click(); await p.waitForTimeout(200);
    const charge = p.locator('#view-pos button:has-text("Cobrar")').first();
    if (await charge.count()) { await charge.click(); await p.waitForTimeout(1600); }
    await p.click('#tab-adm'); await p.waitForTimeout(400);
    const movsAfter = await p.evaluate(() => document.querySelectorAll('#movBody tr, #movBody li, #movBody > *').length);
    shared = `admin rows ${movsBefore} -> ${movsAfter}; status: ${await p.evaluate(() => (document.getElementById('tStatus') || {}).textContent || '')}`;
  }
  log(`[${name}] showcase autoplay ${JSON.stringify(s0)} -> +11.8s ${JSON.stringify(s1)} | focus via keyboard ${JSON.stringify(sf0)} -> +11.8s ${JSON.stringify(sf1)} | click tab ${JSON.stringify(sc)} -> +12s ${JSON.stringify(sc2)} | keyboard ${JSON.stringify(kb)} | shared POS->Admin: ${shared} | errors ${errs.length}`);
  await ctx.close();

  // reduced motion
  ctx = await ctxFor(b, name, 1440, 900, { reducedMotion: 'reduce' }); p = await ctx.newPage();
  await p.goto(BASE); await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.waitForTimeout(900);
  log(`[${name}] reduced motion:`, JSON.stringify(await p.evaluate(() => ({ running: document.getAnimations().filter(a => a.playState === 'running').length, btn: document.getElementById('motionBtn').textContent, btnDisabled: document.getElementById('motionBtn').disabled, auto: document.getElementById('app').getAttribute('data-autoplay'), hiddenReveal: [...document.querySelectorAll('.reveal')].filter(e => getComputedStyle(e).opacity < .9).length }))));
  await ctx.close();
}

(async () => {
  for (const name of ['chromium', 'firefox', 'webkit']) {
    if (ONLY && ONLY !== name) continue;
    let b; try { b = await pw[name].launch(); } catch (e) { log(`[${name}] LAUNCH FAILED: ${String(e).split('\n')[0]}`); continue; }
    log(`[${name}] version ${b.version()}`);
    try { await layoutChecks(b, name); } catch (e) { log(`[${name}] layout FAILED ${String(e).split('\n')[0]}`); }
    try { await dialogChecks(b, name, 1440, 900); await dialogChecks(b, name, 390, 844); } catch (e) { log(`[${name}] dialogs FAILED ${String(e).split('\n')[0]}`); }
    try { await interactionChecks(b, name); } catch (e) { log(`[${name}] interactions FAILED ${String(e).split('\n')[0]}`); }
    await b.close();
  }
})();
