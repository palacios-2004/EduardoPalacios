// Automated accessibility checks without axe-core: Chromium accessibility tree (CDP) + DOM rules.
const pw = require(process.argv[2]);
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
(async () => {
  const b = await pw.chromium.launch();
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    await p.goto(BASE); await p.evaluate(() => document.documentElement.classList.add('cv-off'));
    await p.evaluate(() => document.getElementById('app').scrollIntoView()); await p.waitForTimeout(1500); // render simulator
    const cdp = await ctx.newCDPSession(p); await cdp.send('Accessibility.enable');
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const interactive = new Set(['button', 'link', 'tab', 'radio', 'checkbox', 'menuitem', 'textbox', 'combobox', 'switch']);
    const unnamed = nodes.filter(n => !n.ignored && interactive.has(n.role && n.role.value) && !(n.name && n.name.value && n.name.value.trim())).map(n => n.role.value);
    const landmarks = {}; nodes.filter(n => !n.ignored && ['banner', 'main', 'contentinfo', 'navigation', 'region', 'complementary'].includes(n.role && n.role.value)).forEach(n => landmarks[n.role.value] = (landmarks[n.role.value] || 0) + 1);
    const dom = await p.evaluate(() => {
      const out = {};
      out.imgNoAlt = [...document.images].filter(i => !i.hasAttribute('alt')).length;
      const refs = []; document.querySelectorAll('[aria-labelledby],[aria-controls],[aria-describedby]').forEach(e => ['aria-labelledby', 'aria-controls', 'aria-describedby'].forEach(a => (e.getAttribute(a) || '').split(/\s+/).filter(Boolean).forEach(id => { if (!document.getElementById(id)) refs.push(a + '→' + id); })));
      out.brokenAriaRefs = refs;
      const ids = {}; document.querySelectorAll('[id]').forEach(e => ids[e.id] = (ids[e.id] || 0) + 1); out.dupIds = Object.keys(ids).filter(k => ids[k] > 1);
      const hs = [...document.querySelectorAll('main h1, main h2, main h3, main h4')].filter(x => !x.closest('dialog')).map(x => +x.tagName[1]); const skips = [];
      for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) skips.push(hs[i - 1] + '→' + hs[i]);
      out.headingSkips = skips;
      out.focusableInAriaHidden = [...document.querySelectorAll('[aria-hidden="true"] a[href], [aria-hidden="true"] button, [aria-hidden="true"] [tabindex]:not([tabindex="-1"])')].filter(e => !e.closest('[inert]')).length;
      out.tabsWithoutPanel = [...document.querySelectorAll('[role=tab]')].filter(t => !document.getElementById(t.getAttribute('aria-controls'))).length;
      out.liveRegions = [...document.querySelectorAll('[aria-live]')].map(e => e.id || e.className);
      out.lang = document.documentElement.lang;
      out.targetBlankWithoutNotice = [...document.querySelectorAll('a[target=_blank]')].filter(a => !/pestaña nueva/i.test(a.getAttribute('aria-label') || '')).length;
      // minimal text contrast check on solid backgrounds (elements whose ancestors resolve to an opaque colour)
      function rgb(s) { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : null; }
      function lum(c) { const a = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }
      function bgOf(e) { while (e) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none') return null; const c = rgb(cs.backgroundColor); if (c && (c[3] === undefined || c[3] >= .98)) return c; e = e.parentElement; } return [255, 255, 255]; }
      const low = []; let checked = 0;
      document.querySelectorAll('main p, main span, main b, main a, main button, main li, main h2, main h3, main h4, main small, footer span, footer a').forEach(e => {
        if (!e.offsetParent || !e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
        if (e.closest('[aria-hidden="true"]') || e.closest('dialog')) return;
        const cs = getComputedStyle(e); const fg = rgb(cs.color); const bg = bgOf(e); if (!fg || !bg || (fg[3] !== undefined && fg[3] < 1) || +cs.opacity < 1) return;
        checked++;
        const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
        const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
        if (ratio < (big ? 3 : 4.5)) low.push((e.className || e.tagName).toString().slice(0, 18) + ' "' + e.textContent.trim().slice(0, 18) + '" ' + ratio.toFixed(2));
      });
      out.contrastChecked = checked; out.contrastLow = low.slice(0, 8); out.contrastLowCount = low.length;
      return out;
    });
    console.log(`[a11y ${w}px] AX nodes ${nodes.length} | unnamed interactive ${unnamed.length} ${JSON.stringify(unnamed.slice(0, 5))} | landmarks ${JSON.stringify(landmarks)} | ${JSON.stringify(dom)}`);
    await ctx.close();
  }
  await b.close();
})();
