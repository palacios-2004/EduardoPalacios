// FASE 03D targeted checks: CRM mobile, autoplay pause, menu, motion control, portraits, footer, fonts fallback.
const pw = require(process.argv[2]); const OUT = process.argv[3]; const ONLY = process.argv[4];
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
const NOAUTO = 'html{scroll-behavior:auto !important}';
async function ctxFor(b, name, w, h, extra = {}) { const o = { viewport: { width: w, height: h }, hasTouch: w < 800, ...extra }; if (name !== 'firefox' && w < 800) o.isMobile = true; return b.newContext(o); }
async function open(b, name, w, h, extra) { const c = await ctxFor(b, name, w, h, extra); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); const reqs = []; p.on('request', r => reqs.push(r.url())); await p.goto(BASE); await p.addStyleTag({ content: NOAUTO }); await p.waitForTimeout(700); return { c, p, errs, reqs }; }
const toApp = p => p.evaluate(() => { const e = document.getElementById('app'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); });

(async () => {
  for (const name of ['chromium', 'firefox', 'webkit']) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const b = await pw[name].launch();
    // --- portraits: one download per layout
    for (const w of [390, 1440]) {
      const { c, p, reqs } = await open(b, name, w, 844); await p.waitForTimeout(800);
      const portraits = [...new Set(reqs.filter(u => u.includes('portrait')).map(u => u.split('/').pop()))];
      const shown = await p.evaluate(() => { const i = [...document.querySelectorAll('.ph-img, .phm-wrap img')].find(x => x.offsetParent); return i ? { src: i.currentSrc.split('/').pop(), w: i.naturalWidth } : null; });
      console.log(`[${name}] ${w}px portraits requested ${JSON.stringify(portraits)} shown ${JSON.stringify(shown)}`);
      await c.close();
    }
    // --- CRM mobile
    for (const w of [360, 390]) {
      const { c, p, errs } = await open(b, name, w, 800);
      await toApp(p); await p.waitForTimeout(900);
      // stop the tour explicitly by touching the stage switcher (interaction pauses)
      const before = await p.evaluate(() => ({ auto: document.getElementById('app').getAttribute('data-autoplay'), busy: document.getElementById('app').getAttribute('aria-busy') }));
      await p.click('#kStages [data-stage-btn="0"]', { timeout: 15000 }); await p.waitForTimeout(300);
      const steps = [];
      for (let k = 0; k < 3; k++) {
        const btn = p.locator('#kanban .k-col[data-stage]:visible [data-adv]').first();
        if (!(await btn.count())) { steps.push('no-adv-button'); break; }
        const id = await btn.getAttribute('data-adv');
        const y0 = await p.evaluate(() => scrollY);
        await btn.click({ timeout: 15000 }); await p.waitForTimeout(500);
        steps.push(await p.evaluate(([id, y0]) => {
          const card = document.querySelector('#kanban [data-key="' + id + '"]'); const col = card.closest('.k-col');
          const r = card.getBoundingClientRect();
          return { id, toStage: col.dataset.stage, visibleStage: document.getElementById('kanban').dataset.mstage, cardVisible: getComputedStyle(col).display !== 'none' && r.top >= 0 && r.bottom <= innerHeight, pressed: document.querySelector('#kStages [aria-pressed="true"]').textContent.trim(), note: document.getElementById('crmNote').textContent, focusOnCard: card.contains(document.activeElement), scrollDelta: Math.round(scrollY - y0), overflowX: document.documentElement.scrollWidth - innerWidth };
        }, [id, y0]));
      }
      const end = await p.evaluate(() => ({ kpis: document.getElementById('crmKpis').textContent.replace(/\s+/g, ' '), acts: document.querySelectorAll('#crmActs li').length, wonCount: document.querySelector('#kStages [data-stage-btn="3"] em').textContent, log0: document.querySelector('#logList li') && document.querySelector('#logList li').textContent, auto: document.getElementById('app').getAttribute('data-autoplay') }));
      // admin reflects the CRM win (shared state)
      await p.click('#tab-adm'); await p.waitForTimeout(300);
      const admLog = await p.evaluate(() => document.querySelector('#logList li').textContent);
      // keyboard: stage buttons reachable
      await p.click('#tab-crm'); await p.waitForTimeout(200); await p.focus('#kStages [data-stage-btn="1"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
      const kb = await p.evaluate(() => document.getElementById('kanban').dataset.mstage);
      console.log(`[${name}] ${w}px CRM before ${JSON.stringify(before)}`);
      steps.forEach(s => console.log(`[${name}] ${w}px CRM advance ${JSON.stringify(s)}`));
      console.log(`[${name}] ${w}px CRM end ${JSON.stringify(end)} | admin log: ${admLog} | keyboard stage -> ${kb} | errors ${errs.length}`);
      if (name === 'chromium') { await p.click('#kStages [data-stage-btn="3"]'); await p.waitForTimeout(200); await p.locator('#app').screenshot({ path: `${OUT}/v3-${name}-crm-${w}.png` }); }
      await c.close();
    }
    // --- autoplay pause: keyboard focus and pointer hover (desktop)
    {
      const { c, p } = await open(b, name, 1440, 900); await toApp(p); await p.waitForTimeout(700);
      const st = () => p.evaluate(() => ({ sel: document.querySelector('#appTabs [aria-selected="true"]').id, auto: document.getElementById('app').getAttribute('data-autoplay') }));
      const a0 = await st(); await p.waitForTimeout(11500); const a1 = await st();
      await p.evaluate(() => document.getElementById('appAuto').focus()); await p.keyboard.press('Tab');
      const f0 = await st(); const fEl = await p.evaluate(() => document.activeElement.id); await p.waitForTimeout(12000); const f1 = await st();
      const stillFocused = await p.evaluate(id => document.activeElement.id === id && !document.activeElement.closest('[inert]'), fEl);
      // explicit resume via its control, then pointer hover pauses
      await p.evaluate(() => document.body.focus()); await p.mouse.move(5, 5);
      await p.evaluate(() => document.getElementById('appAuto').click()); const r0 = await st();
      await p.waitForTimeout(400);
      const box = await p.locator('#app .app-views').boundingBox(); await p.mouse.move(box.x + 40, box.y + 40); await p.waitForTimeout(300);
      const h0 = await st(); await p.waitForTimeout(12000); const h1 = await st();
      console.log(`[${name}] autoplay ${JSON.stringify(a0)}->${JSON.stringify(a1)} | Tab focus(${fEl}) ${JSON.stringify(f0)}->+12s ${JSON.stringify(f1)} focusKept ${stillFocused} | resume ${JSON.stringify(r0)} | hover ${JSON.stringify(h0)}->+12s ${JSON.stringify(h1)}`);
      // global pause stops the tour; resume does not restart a tour the visitor took over
      await p.mouse.move(5, 5); await p.evaluate(() => document.getElementById('appAuto').click()); await p.waitForTimeout(200);
      await p.click('#motionBtn'); await p.waitForTimeout(200);
      const m = await p.evaluate(() => ({ auto: document.getElementById('app').getAttribute('data-autoplay'), btnDisabled: document.getElementById('appAuto').disabled, running: document.getAnimations().filter(a => a.playState === 'running').length, pressed: document.getElementById('motionBtn').getAttribute('aria-pressed'), name: document.getElementById('motionBtn').getAttribute('aria-label') }));
      const vt0 = await st(); await p.waitForTimeout(3000); const vt1 = await st();
      await p.click('#motionBtn'); await p.waitForTimeout(200);
      console.log(`[${name}] global pause ${JSON.stringify(m)} stable ${JSON.stringify(vt0) === JSON.stringify(vt1)} | after resume auto=${await p.evaluate(() => document.getElementById('app').getAttribute('data-autoplay'))}`);
      await c.close();
    }
    // --- mobile menu + motion control size + footer target
    {
      const { c, p, errs } = await open(b, name, 390, 844);
      await p.click('#menuBtn'); await p.waitForTimeout(150);
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      const esc = await p.evaluate(() => ({ expanded: document.getElementById('menuBtn').getAttribute('aria-expanded'), focus: document.activeElement.id }));
      await p.click('#menuBtn'); await p.waitForTimeout(150);
      await p.focus('#nav a:last-of-type'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(150);
      const tabOut = await p.evaluate(() => ({ expanded: document.getElementById('menuBtn').getAttribute('aria-expanded'), navOpen: document.getElementById('nav').classList.contains('open'), focus: (document.activeElement.id || document.activeElement.className).toString().slice(0, 24) }));
      await p.click('#menuBtn'); await p.waitForTimeout(150); await p.click('#nav a[href="#contacto"]'); await p.waitForTimeout(800);
      const nav = await p.evaluate(() => ({ hash: location.hash, top: Math.round(document.getElementById('contacto').getBoundingClientRect().top), expanded: document.getElementById('menuBtn').getAttribute('aria-expanded') }));
      const sizes = await p.evaluate(() => { const r = e => { const q = document.querySelector(e).getBoundingClientRect(); return Math.round(q.width) + 'x' + Math.round(q.height); }; return { motionBtn: r('#motionBtn'), menuBtn: r('#menuBtn'), footerLink: r('.site-footer a'), brandH: Math.round(document.querySelector('.brand b').getBoundingClientRect().height), footerLandmark: !!document.querySelector('body footer:not(main footer)') }; });
      console.log(`[${name}] menu esc ${JSON.stringify(esc)} | tab-out ${JSON.stringify(tabOut)} | link ${JSON.stringify(nav)} | sizes ${JSON.stringify(sizes)} | errors ${errs.length}`);
      await c.close();
    }
    await b.close();
  }
})();
