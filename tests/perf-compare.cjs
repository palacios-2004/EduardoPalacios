// Before/after lab comparison: Chromium, 390x844 mobile emulation, DPR 3, CPU 4x, no network throttle.
const pw = require(process.argv[2]);
const TARGETS = [['before (port 8766)', 'http://127.0.0.1:8766/EduardoPalacios/'], ['after (working tree)', 'http://127.0.0.1:8765/EduardoPalacios/']];
const RUNS = 7;
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
(async () => {
  const b = await pw.chromium.launch();
  const ROWS = {}; TARGETS.forEach(t => ROWS[t[0]] = []);
  for (let r = 0; r < RUNS; r++) for (const [label, url] of (r % 2 ? TARGETS.slice().reverse() : TARGETS)) {
    const rows = ROWS[label];
    {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
      const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
      await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.addInitScript(() => {
        window.__lcp = []; window.__lt = []; window.__cls = 0;
        new PerformanceObserver(l => l.getEntries().forEach(e => window.__lcp.push({ t: e.startTime, el: e.element ? e.element.tagName + (e.element.id ? '#' + e.element.id : '') : '?' }))).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push({ t: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
        new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
      });
      await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(7000);
      const m = await p.evaluate(() => {
        const fcp = performance.getEntriesByName('first-contentful-paint')[0].startTime;
        const lcp = window.__lcp.slice(-1)[0];
        // TBT: blocking time of long tasks after FCP (lab approximation over the observed window)
        const tbt = window.__lt.filter(x => x.t + x.d > fcp).reduce((s, x) => s + Math.max(0, x.d - 50), 0);
        const imgKB = performance.getEntriesByType('resource').filter(x => x.initiatorType === 'img' || /\.(webp|jpg|png)$/.test(x.name)).reduce((s, x) => s + (x.encodedBodySize || 0), 0) / 1024;
        return { fcp: Math.round(fcp), lcp: Math.round(lcp.t), lcpEl: lcp.el, tbt: Math.round(tbt), longTasks: window.__lt.length, maxTask: Math.round(Math.max(0, ...window.__lt.map(x => x.d))), cls: +window.__cls.toFixed(4), dcl: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd), imgKB: Math.round(imgKB) };
      });
      rows.push(m); await ctx.close();
    }
  }
  for (const [label] of TARGETS) {
    const rows = ROWS[label];
    const k = ['fcp', 'lcp', 'tbt', 'longTasks', 'maxTask', 'dcl', 'imgKB'];
    const out = {}; k.forEach(x => out[x] = med(rows.map(r => r[x]))); out.clsMax = Math.max(...rows.map(r => r.cls)); out.lcpEl = rows[0].lcpEl;
    console.log(`[load 4x CPU] ${label.padEnd(22)} median of ${RUNS}: ${JSON.stringify(out)}  runs LCP ${rows.map(r => r.lcp).join('/')} TBT ${rows.map(r => r.tbt).join('/')}`);
  }
  // idle hero, no CPU throttle
  for (const w of [390, 1440]) for (const [label, url] of TARGETS) {
    const vals = [];
    for (let r = 0; r < 2; r++) {
      const ctx = await b.newContext({ viewport: { width: w, height: 844 }, isMobile: w < 800, hasTouch: w < 800 });
      const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
      await p.goto(url); await p.waitForTimeout(3000);
      const g = async () => { const m = await cdp.send('Performance.getMetrics'); return m.metrics.find(x => x.name === 'TaskDuration').value; };
      const a = await g(); const t = Date.now(); await p.waitForTimeout(8000); const z = await g();
      vals.push(+((z - a) / ((Date.now() - t) / 1000) * 100).toFixed(1)); await ctx.close();
    }
    console.log(`[idle hero, no throttle] ${label.padEnd(22)} ${w}px busy% ${vals.join(' / ')}`);
  }
  await b.close();
})();
