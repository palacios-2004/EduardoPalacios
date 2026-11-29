// Showcase tour (V4.1): scrolling never stops it, visibility pauses/resumes it, manual choices are respected
// and released when the section is left, explicit pause is sticky, focus/hidden/reduced/global pause hold it,
// and only one timer ever runs. Read-only; site served by tests/serve.cjs on port 8765.
// Usage: node tests/e2e-showcase-autoplay.cjs <playwright> [chromium,...]
const pw = require(process.argv[2]); const ONLY = process.argv[3] || 'chromium';
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
let failures = 0;
const check = (name, ok, detail) => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));

// Count live 100ms tour intervals (the only setInterval in the page).
const TIMER_PROBE = () => {
  const si = window.setInterval, ci = window.clearInterval, live = new Set();
  window.setInterval = function (fn, ms, ...a) { const id = si.call(this, fn, ms, ...a); if (ms === 100) live.add(id); return id; };
  window.clearInterval = function (id) { live.delete(id); return ci.call(this, id); };
  window.__tourTimers = () => live.size;
};
const state = p => p.evaluate(() => { const a = document.getElementById('app'); return {
  sel: document.querySelector('#appTabs [aria-selected="true"]').dataset.mod, mode: a.getAttribute('data-autoplay'),
  state: a.getAttribute('data-autoplay-state'), timers: window.__tourTimers ? window.__tourTimers() : null,
  progress: +(document.getElementById('appProg').style.transform.match(/scaleX\(([\d.]+)/) || [0, 0])[1],
  btn: document.querySelector('#appAuto .ap-txt').textContent }; });
const toApp = (p, offset = 60) => p.evaluate(o => { document.documentElement.style.scrollBehavior = 'auto'; const a = document.getElementById('app'); scrollTo(0, a.getBoundingClientRect().top + scrollY - o); }, offset);
const away = p => p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); });

async function run(name) {
  const b = await pw[name].launch(); const T = `[${name}]`;

  // ---------- Mobile (390×844, touch) ----------
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: name !== 'firefox', hasTouch: true });
    const p = await c.newPage(); await p.addInitScript(TIMER_PROBE); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE, { waitUntil: 'load' }); await wait(600);
    const cdp = name === 'chromium' ? await c.newCDPSession(p) : null;
    const swipe = async (x0, y0, x1, y1) => {
      if (!cdp) { await p.mouse.wheel(x0 - x1, y0 - y1); return; }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10 }] }); await wait(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const s0 = await state(p);
    check(`${T} 390px off-screen at load: not running, no timer`, s0.state === 'paused-offscreen' && s0.timers === 0, s0);

    await toApp(p, 120); await wait(400);
    // finger scroll gestures that start ON the simulator (vertical) and on the tab strip (horizontal)
    await swipe(200, 650, 200, 520); await wait(250);
    const tabsBox = await p.locator('#appTabs').boundingBox();
    await swipe(300, tabsBox.y + tabsBox.height / 2, 120, tabsBox.y + tabsBox.height / 2); await wait(250);
    await swipe(200, 520, 200, 650); await wait(300);
    const s1 = await state(p);
    check(`${T} 390px touch scrolling over the simulator does not stop the tour`, s1.mode === 'on' && s1.state === 'running' && s1.timers === 1, s1);
    await wait(10600);
    const s2 = await state(p);
    check(`${T} 390px tour advances CRM → POS while visible`, s2.sel === 'pos' && s2.state === 'running', s2);

    // leave the section: paused, timer released, no progress while away
    await away(p); await wait(500); const a1 = await state(p); await wait(1500); const a2 = await state(p);
    check(`${T} 390px leaving the section pauses and frees the timer`, a1.state === 'paused-offscreen' && a1.timers === 0 && a1.sel === a2.sel && a1.progress === a2.progress, { a1, a2 });
    await toApp(p, 120); await wait(1500); const b1 = await state(p);
    check(`${T} 390px returning resumes the tour`, b1.state === 'running' && b1.timers === 1 && b1.progress > 0, b1);

    // manual tap on a tab: kept, no immediate change, evident resume control
    await p.tap('#tab-rep'); await wait(300); const m1 = await state(p); await wait(12000); const m2 = await state(p);
    check(`${T} 390px tapping a tab selects it and holds the tour`, m1.sel === 'rep' && m1.state === 'paused-interaction' && m1.timers === 0 && m1.btn === 'Reanudar recorrido', m1);
    check(`${T} 390px manual choice is respected (+12s still on it)`, m2.sel === 'rep' && m2.state === 'paused-interaction', m2);
    // leave completely and come back: tour resumes from the chosen module without jumping away from it
    await away(p); await wait(500); await toApp(p, 120); await wait(1200); const r1 = await state(p);
    check(`${T} 390px after leaving and returning, the tour resumes from the chosen tab`, r1.sel === 'rep' && r1.state === 'running' && r1.mode === 'on' && r1.progress > 0, r1);
    check(`${T} 390px no page errors`, !errs.length, errs);
    await c.close(); }

  // ---------- Desktop (1440×900) ----------
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage(); await p.addInitScript(TIMER_PROBE);
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE, { waitUntil: 'load' }); await wait(600);
    // wheel scrolling with a resting mouse: the simulator passes under the cursor
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const a = document.getElementById('app'); scrollTo(0, a.getBoundingClientRect().top + scrollY - 1400); });
    await p.mouse.move(720, 450); for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, 120); await wait(60); }
    await wait(600); const w1 = await state(p);
    check(`${T} 1440px wheel scroll with the mouse over the simulator keeps the tour running`, w1.mode === 'on' && w1.state === 'running' && w1.timers === 1, w1);

    // explicit resume after a click on a control (no need to leave the section)
    await toApp(p); await wait(300); await p.click('#tab-adm'); await wait(200); const k1 = await state(p);
    await p.click('#appAuto'); await wait(1200); const k2 = await state(p);
    check(`${T} 1440px click holds, "Reanudar recorrido" resumes on the same tab`, k1.state === 'paused-interaction' && k1.sel === 'adm' && k2.state === 'running' && k2.sel === 'adm' && k2.progress > 0, { k1, k2 });

    // keyboard: Tab into the simulator holds while focus is inside; leaving focus resumes
    await p.focus('#appAuto'); await p.keyboard.press('Tab'); await wait(300); const f1 = await state(p);
    await p.evaluate(() => document.activeElement.blur()); await p.focus('#contacto a, a[href="#contacto"]').catch(() => {}); await p.evaluate(() => { const l = document.querySelector('.site-footer a'); l && l.focus({ preventScroll: true }); }); await wait(300); const f2 = await state(p);
    check(`${T} 1440px keyboard focus inside holds the tour; leaving resumes it`, f1.state === 'paused-focus' && f1.timers === 0 && f2.state === 'running' && f2.timers === 1, { f1, f2 });

    // explicit pause is sticky across leaving and returning
    await p.click('#appAuto'); await wait(200); const u1 = await state(p);
    await away(p); await wait(400); await toApp(p); await wait(800); const u2 = await state(p);
    check(`${T} 1440px own Pause control is sticky across visits`, u1.state === 'paused-user' && u2.state === 'paused-user' && u2.mode === 'off' && u2.timers === 0, { u1, u2 });
    await p.click('#appAuto'); await wait(300); const u3 = await state(p);
    check(`${T} 1440px own control restarts the tour on the module on screen`, u3.state === 'running' && u3.sel === u2.sel && u3.mode === 'on' && u3.timers === 1, u3);

    // hidden tab
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(200); const h1 = await state(p);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(200); const h2 = await state(p);
    check(`${T} 1440px hidden tab pauses and resumes`, h1.state === 'paused-hidden' && h1.timers === 0 && h2.state === 'running' && h2.timers === 1, { h1, h2 });

    // global motion pause and resume
    await p.evaluate(() => document.getElementById('motionBtn').click()); await wait(200); const g1 = await state(p);
    await p.evaluate(() => document.getElementById('motionBtn').click()); await wait(200); const g2 = await state(p);
    check(`${T} 1440px global pause stops the tour and resuming restores it`, g1.state === 'reduced' && g1.timers === 0 && g2.state === 'running' && g2.mode === 'on' && g2.timers === 1, { g1, g2 });

    // churn: many visibility flips never stack timers
    for (let i = 0; i < 8; i++) { await away(p); await wait(120); await toApp(p); await wait(120); }
    await wait(400); const t1 = await state(p);
    check(`${T} 1440px repeated visibility changes keep a single timer`, t1.timers === 1 && t1.state === 'running', t1);
    check(`${T} 1440px no page errors`, !errs.length, errs);
    await c.close(); }

  // ---------- Reduced motion ----------
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); const p = await c.newPage(); await p.addInitScript(TIMER_PROBE);
    await p.goto(BASE, { waitUntil: 'load' }); await toApp(p, 120); await wait(1500);
    const s = await state(p); const dis = await p.evaluate(() => document.getElementById('appAuto').disabled);
    check(`${T} reduced motion: tour never runs, control disabled`, s.state === 'reduced' && s.timers === 0 && s.sel === 'crm' && dis, { ...s, disabled: dis });
    await c.close(); }
  await b.close();
}

(async () => {
  for (const n of ONLY.split(',')) { try { await run(n); } catch (e) { failures++; console.log(`FAIL [${n}] could not run: ${e.message.split('\n')[0]}`); } }
  console.log(failures ? `${failures} FAILED` : 'ALL SHOWCASE AUTOPLAY CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})();
