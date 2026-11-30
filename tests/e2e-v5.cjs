// V5 (Cinematic Tech Editorial) checks. Read-only; site served by tests/serve.cjs on port 8765.
// Usage: node tests/e2e-v5.cjs <playwright> [chromium,...]
const pw = require(process.argv[2]); const ONLY = process.argv[3] || 'chromium';
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
// hero · perfil · enfoque · método (night) · casos (gallery) · competencias (lab) · experiencia (paper) · contacto · footer
const EXPECTED_RHYTHM = 'dark,dark,dark,dark,light,dark,dark,light,dark,dark';
let failures = 0;
const check = (name, ok, detail) => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const RAF_PROBE = () => { const raf = window.requestAnimationFrame; window.__raf = 0; window.requestAnimationFrame = function (cb) { window.__raf++; return raf.call(this, cb); }; };
const goTo = (p, sel, off = 0) => p.evaluate(([s, o]) => { document.documentElement.style.scrollBehavior = 'auto'; const e = document.querySelector(s); scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, [sel, off]);
const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };

async function run(name) {
  const b = await pw[name].launch(); const T = `[${name}]`;

  // ---------- Desktop 1440 ----------
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage(); await p.addInitScript(RAF_PROBE);
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(BASE, { waitUntil: 'load' }); await wait(1500);

    // atmospheres: declared tones match the rendered ground
    const tones = await p.evaluate(() => [...document.querySelectorAll('main > section[data-tone], footer[data-tone]')].map(s => ({ id: s.id || s.className.split(' ')[0], tone: s.dataset.tone, bg: getComputedStyle(s).backgroundColor, img: getComputedStyle(s).backgroundImage !== 'none' })));
    const rhythm = tones.map(t => t.tone).join(',');
    const darkOk = tones.filter(t => t.tone === 'dark').every(t => t.img || lum(t.bg) < .05);
    check(`${T} atmosphere rhythm matches the declared V5 sequence`, rhythm === EXPECTED_RHYTHM && darkOk, tones.map(t => t.id + ':' + t.tone));
    check(`${T} no canvas world (CSS atmospheres only)`, await p.evaluate(() => !document.querySelector('canvas')));

    // header tone follows the section under it
    const toneAt = async sel => { await goTo(p, sel, 0); await wait(300); return p.evaluate(() => document.documentElement.dataset.headerTone); };
    const ht = { hero: await p.evaluate(() => document.documentElement.dataset.headerTone), casos: await toneAt('#casos'), lab: await toneAt('#capacidades .cap-grid'), tra: await toneAt('#trayectoria .journey'), contacto: await toneAt('#contacto .paths') };
    check(`${T} header tone adapts (dark/light/dark/light/dark)`, ht.hero === 'dark' && ht.casos === 'light' && ht.lab === 'dark' && ht.tra === 'light' && ht.contacto === 'dark', ht);

    // ambient motion: running at the top, paused offscreen, idle without rAF loops
    await p.evaluate(() => scrollTo(0, 0)); await wait(600);
    const amb = () => p.evaluate(() => { const a = document.querySelector('.sky-pool.p1').getAnimations()[0]; return a ? a.playState : 'none'; });
    const a0 = await amb(); const r0 = await p.evaluate(() => window.__raf); await wait(2000); const r1 = await p.evaluate(() => window.__raf);
    await goTo(p, '#trayectoria'); await wait(600); const a1 = await amb();
    check(`${T} ambient motion runs in view and pauses offscreen`, a0 === 'running' && a1 === 'paused', { a0, a1 });
    check(`${T} no rAF loop while idle (2s at the hero)`, r1 - r0 <= 2, { rafCalls: r1 - r0 });
    await p.evaluate(() => scrollTo(0, 0)); await wait(400);
    await p.click('#motionBtn'); await wait(400);
    const g = await p.evaluate(() => ({ anims: document.querySelector('.sky-pool.p1').getAnimations().length, pressed: document.getElementById('motionBtn').getAttribute('aria-pressed') }));
    await p.click('#motionBtn'); await wait(400); const g2 = await amb();
    check(`${T} global pause stops the ambience and resume restores it`, g.anims === 0 && g.pressed === 'true' && g2 === 'running', { g, g2 });

    // method narrative: scroll-driven on desktop
    const vm = () => p.evaluate(() => { const act = document.querySelector('.vm-panel.is-active'); return { step: +document.getElementById('vm').dataset.step, cur: document.querySelector('.vm-step[aria-current="step"]')?.dataset.step, hiddenOthers: [...document.querySelectorAll('.vm-panel:not(.is-active)')].every(x => x.inert && x.getAttribute('aria-hidden') === 'true'), visible: act && act.getBoundingClientRect().top < innerHeight && act.getBoundingClientRect().bottom > 0, scroll: document.getElementById('vm').classList.contains('is-scroll') }; });
    const seen = [];
    const span = await p.evaluate(() => { const v = document.getElementById('vm'); return { top: v.getBoundingClientRect().top + scrollY, h: v.offsetHeight - innerHeight }; });
    for (let k = 0; k < 5; k++) { await p.evaluate(y => scrollTo(0, y), Math.round(span.top + span.h * (k + .5) / 5)); await wait(450); seen.push(await vm()); }
    check(`${T} method: scrolling walks the five stages with the stage pinned in view`, seen.map(s => s.step).join() === '0,1,2,3,4' && seen.every(s => s.cur === String(s.step) && s.hiddenOthers && s.visible && s.scroll), seen);
    await p.click('.vm-step[data-step="1"]'); await wait(700); const c1 = await vm();
    await p.focus('.vm-step[data-step="1"]'); await p.keyboard.press('ArrowDown'); await wait(700); const c2 = await vm();
    check(`${T} method: steps work with click and arrow keys`, c1.step === 1 && c2.step === 2 && await p.evaluate(() => document.activeElement.dataset.step === '2'), { c1, c2 });

    // links, CV, SEO basics
    const links = await p.evaluate(async () => {
      const ext = [...document.querySelectorAll('a[target="_blank"]')];
      const cv = document.querySelector('a.cv, a[href$=".pdf"]'); const r = await fetch(cv.getAttribute('href')); const buf = new Uint8Array(await r.arrayBuffer());
      return { ext: ext.length, unsafe: ext.filter(a => !/noopener/.test(a.rel)).length, http: [...document.querySelectorAll('a[href^="http:"]')].length, cv: r.status, pdf: String.fromCharCode(...buf.slice(0, 5)),
        canonical: document.querySelector('link[rel=canonical]').href, title: document.title, h1: document.querySelectorAll('h1').length, desc: (document.querySelector('meta[name=description]') || {}).content?.length || 0,
        anchors: ['metodo', 'casos', 'capacidades', 'trayectoria', 'contacto', 'biz'].every(id => document.getElementById(id)) };
    });
    check(`${T} links safe, CV served as PDF, SEO basics intact`, links.unsafe === 0 && links.http === 0 && links.cv === 200 && links.pdf === '%PDF-' && links.canonical === 'https://palacios-2004.github.io/EduardoPalacios/' && links.h1 === 1 && links.desc > 80 && links.anchors, links);
    check(`${T} no JavaScript errors (desktop)`, errs.length === 0, errs);
    await c.close(); }

  // ---------- Phones: layout, hero, method taps, case zoom ----------
  for (const [w, h] of [[360, 800], [375, 667], [390, 844], [430, 932]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, ...(name !== 'firefox' ? { isMobile: true } : {}) });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE, { waitUntil: 'load' }); await wait(1200);
    const first = await p.evaluate(() => ({ cta: Math.round(document.querySelector('.hero-actions .btn').getBoundingClientRect().bottom), vh: innerHeight }));
    await p.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; for (let y = 0; y < document.body.scrollHeight; y += innerHeight * .7) { scrollTo(0, y); await new Promise(r => setTimeout(r, 50)); } });
    await wait(500);
    const lay = await p.evaluate(() => ({ overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      wide: [...document.querySelectorAll('main *')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.right > innerWidth + 2 && !e.closest('.marquee, [aria-hidden="true"], .vm-steps, .app-tabs, .chips-scroll, .evidence-carousel, .kanban, .k-stages, .mov-table, .app-views'); }).slice(0, 4).map(e => (e.className || e.tagName).toString().slice(0, 30)),
      vmScroll: document.getElementById('vm').classList.contains('is-scroll') }));
    check(`[${name}] ${w}x${h} primary CTA in the first screen, no horizontal overflow`, first.cta <= first.vh && lay.overflowX === 0 && !lay.wide.length, { ...first, ...lay });
    await goTo(p, '#vm', 80); await wait(300);
    await p.tap('.vm-step[data-step="3"]'); await wait(700);
    const m = await p.evaluate(() => ({ step: document.getElementById('vm').dataset.step, art: !!document.querySelector('.vm-panel.is-active .art-arch'), inView: document.querySelector('.vm-panel.is-active').getBoundingClientRect().top < innerHeight }));
    check(`[${name}] ${w}x${h} method: tapping a stage shows it (no scroll pinning on phones)`, m.step === '3' && m.art && m.inView && !lay.vmScroll, m);
    if (w === 390) {
      await goTo(p, '#casos .stage-pos', 90); await wait(500);
      await p.tap('#casos .stage-pos .l-front'); await wait(900);
      const z = await p.evaluate(() => ({ lb: document.getElementById('image-lightbox').open, src: document.getElementById('lightbox-image').currentSrc.split('/').pop(), w: document.getElementById('lightbox-image').naturalWidth }));
      await p.keyboard.press('Escape'); await wait(250); await p.keyboard.press('Escape'); await wait(250);
      const back = await p.evaluate(() => ({ open: !!document.querySelector('dialog[open]'), focus: document.activeElement.getAttribute('data-modal-target') }));
      check(`[${name}] 390 case screenshot opens full-resolution evidence; focus returns`, z.lb && /\.webp$/.test(z.src) && !/-760/.test(z.src) && z.w >= 1400 && !back.open && back.focus === 'modal-pos', { z, back });
    }
    check(`[${name}] ${w}x${h} no JavaScript errors`, errs.length === 0, errs);
    await c.close();
  }

  // ---------- Keyboard focus: every stop visible, not under the header, ring >= 3:1 on its ground ----------
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }); await wait(800);
    const stops = [], seen = new Set();
    for (let i = 0; i < 160; i++) {
      await p.keyboard.press('Tab'); await wait(100);
      const r = await p.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null;
        const cs = getComputedStyle(e), q = e.getBoundingClientRect(), hb = document.getElementById('header').getBoundingClientRect().bottom;
        const zone = e.closest('#header') ? (document.documentElement.dataset.headerTone || 'light') : (e.closest('.case.dark, .biz, .final, .ph-mobile, .app') ? 'dark' : (e.closest('[data-tone]')?.dataset.tone || 'light'));
        return { k: [...document.querySelectorAll('*')].indexOf(e), name: (e.id || e.className || e.tagName).toString().slice(0, 24), os: cs.outlineStyle, ow: parseFloat(cs.outlineWidth), oc: cs.outlineColor, zone,
          covered: !e.closest('#header') && !e.classList.contains('skip') && q.top < hb - 2 && q.bottom > 0, offscreen: q.bottom < 0 || q.top > innerHeight };
      });
      if (!r) continue; if (seen.has(r.k)) break; seen.add(r.k); stops.push(r);
    }
    const lumc = s2 => lum(s2), ground = { dark: 'rgb(3,10,23)', light: 'rgb(246,248,251)' };
    const ratio = (a, c2) => { const x = lumc(a), y = lumc(c2); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const bad = stops.filter(r => r.os === 'none' || r.ow < 2 || ratio(r.oc, ground[r.zone]) < 3 || r.covered || r.offscreen).map(r => ({ ...r, ratio: +ratio(r.oc, ground[r.zone]).toFixed(2) }));
    check(`${T} ${w}px keyboard focus: ${stops.length} stops visible, uncovered, ring >= 3:1`, stops.length > 40 && bad.length === 0, bad.slice(0, 6));
    await c.close();
  }
  // ---------- No paper gaps between adjacent night zones ----------
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await wait(500);
    const gaps = await p.evaluate(() => { const g = (a, z) => Math.round(document.querySelector(z).getBoundingClientRect().top - document.querySelector(a).getBoundingClientRect().bottom);
      return { heroPerfil: g('#inicio', '#perfil'), perfilEnfoque: g('#perfil', '.enfoque'), enfoqueMetodo: g('.enfoque', '#metodo'), capLab: g('#capacidades', '#laboratorio'), contactoFooter: g('#contacto', '.site-footer') }; });
    check(`${T} night zones are contiguous (no paper strip between them)`, Object.values(gaps).every(v => v === 0), gaps);
    await c.close(); }

  // ---------- Global motion control lives in the navigation ----------
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE, { waitUntil: 'load' }); await wait(800);
    const d = await p.evaluate(() => { const m = document.getElementById('motionBtn'), r = m.getBoundingClientRect(); return { inNav: !!m.closest('#nav'), inActions: !!m.closest('.header-actions'), round: !!document.querySelector('.header-actions .motion-control'), visible: !!m.getClientRects().length, w: Math.round(r.width), h: Math.round(r.height), name: m.getAttribute('aria-label'), pressed: m.getAttribute('aria-pressed'), autoInApp: !!document.getElementById('appAuto').closest('#app') }; });
    // keyboard: Tab from the last nav link reaches it; Enter toggles the global pause and the state is exposed
    await p.focus('#nav a[href="#contacto"]'); await p.keyboard.press('Tab'); const focused = await p.evaluate(() => document.activeElement.id);
    await p.keyboard.press('Enter'); await wait(250);
    const on = await p.evaluate(() => ({ pressed: document.getElementById('motionBtn').getAttribute('aria-pressed'), noMotion: document.documentElement.classList.contains('no-motion'), name: document.getElementById('motionBtn').getAttribute('aria-label') }));
    await p.keyboard.press('Space'); await wait(250);
    const off = await p.evaluate(() => ({ pressed: document.getElementById('motionBtn').getAttribute('aria-pressed'), noMotion: document.documentElement.classList.contains('no-motion') }));
    check(`${T} 1440 motion control: in the nav (no round header button), named, keyboard toggles, state announced`, d.inNav && !d.inActions && !d.round && d.visible && d.w >= 24 && d.h >= 24 && d.name === 'Pausar animaciones' && d.pressed === 'false' && d.autoInApp && focused === 'motionBtn' && on.pressed === 'true' && on.noMotion && on.name === 'Pausar animaciones' && off.pressed === 'false' && !off.noMotion && !errs.length, { d, focused, on, off, errs });
    await c.close(); }
  for (const [w, h] of [[360, 800], [390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, ...(name !== 'firefox' ? { isMobile: true } : {}) }); const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await wait(800);
    const closed = await p.evaluate(() => { const m = document.getElementById('motionBtn'); const acts = [...document.querySelectorAll('.header-actions > *')].filter(e => e.getClientRects().length).map(e => e.id || e.className); return { hidden: !m.getClientRects().length, actions: acts }; });
    await p.tap('#menuBtn'); await wait(300);
    const open = await p.evaluate(() => { const m = document.getElementById('motionBtn'), r = m.getBoundingClientRect(); return { visible: !!m.getClientRects().length && r.bottom <= innerHeight, h: Math.round(r.height), w: Math.round(r.width), label: m.querySelector('.mc-label').textContent, labelShown: getComputedStyle(m.querySelector('.mc-label')).display !== 'none' }; });
    await p.tap('#motionBtn'); await wait(300);
    const after = await p.evaluate(() => ({ pressed: document.getElementById('motionBtn').getAttribute('aria-pressed'), noMotion: document.documentElement.classList.contains('no-motion'), menuOpen: document.getElementById('nav').classList.contains('open') }));
    await p.keyboard.press('Escape'); await wait(200);
    const esc = await p.evaluate(() => ({ open: document.getElementById('nav').classList.contains('open'), focus: document.activeElement.id }));
    check(`[${name}] ${w}x${h} motion control in the menu: header shows only "Menú", switch row >= 44px, tap toggles, menu stays, Escape returns focus`, closed.hidden && closed.actions.length === 1 && open.visible && open.h >= 44 && open.labelShown && open.label === 'Pausar animaciones' && after.pressed === 'true' && after.noMotion && after.menuOpen && !esc.open && esc.focus === 'menuBtn', { closed, open, after, esc });
    await c.close(); }

  // ---------- Reduced motion ----------
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); const p = await c.newPage();
    await p.goto(BASE, { waitUntil: 'load' }); await wait(800);
    const r = await p.evaluate(() => ({ sky: [...document.querySelectorAll('.v5-sky *')].reduce((n, e) => n + e.getAnimations().length, 0), light: getComputedStyle(document.getElementById('heroLight')).display }));
    await goTo(p, '#vm', 0); const span = await p.evaluate(() => { const v = document.getElementById('vm'); return v.getBoundingClientRect().top + scrollY + (v.offsetHeight - innerHeight) * .7; }); await p.evaluate(y => scrollTo(0, y), Math.round(span)); await wait(300);
    const step = await p.evaluate(() => ({ step: document.getElementById('vm').dataset.step, trans: getComputedStyle(document.querySelector('.vm-panel.is-active')).transitionDuration }));
    const mc = await p.evaluate(() => { const m = document.getElementById('motionBtn'); return { disabled: m.disabled, name: m.getAttribute('aria-label'), label: m.querySelector('.mc-label').textContent }; });
    check(`${T} reduced motion: no ambient animation, stages switch without transitions`, r.sky === 0 && r.light === 'none' && step.step === '3' && /^0s/.test(step.trans), { ...r, ...step });
    check(`${T} reduced motion: nav control disabled, name and visible label explain why`, mc.disabled && mc.name.startsWith(mc.label) && mc.label === 'Animaciones reducidas', mc);
    await c.close(); }
  await b.close();
}
(async () => {
  for (const n of ONLY.split(',')) { try { await run(n); } catch (e) { failures++; console.log(`FAIL [${n}] could not run: ${e.message.split('\n')[0]}`); } }
  console.log(failures ? `${failures} FAILED` : 'ALL V5 CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})();
