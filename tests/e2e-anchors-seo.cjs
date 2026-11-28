// content-visibility safety: geometry-dependent widgets, anchors, CLS while scrolling, CV link, SEO.
const pw = require(process.argv[2]); const ONLY = process.argv[3];
const BASE = 'http://127.0.0.1:8765/EduardoPalacios/';
(async () => {
  for (const name of ['chromium', 'firefox', 'webkit']) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const b = await pw[name].launch();
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const o = { viewport: { width: w, height: h } }; if (name !== 'firefox' && w < 800) { o.isMobile = true; o.hasTouch = true; }
      const c = await b.newContext(o); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) { window.__cls = -1; } });
      await p.goto(BASE); await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.waitForTimeout(600);
      const sh = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < sh + 2000; y += 350) { await p.evaluate(() => scrollBy(0, 350)); await p.waitForTimeout(110); }
      await p.waitForTimeout(800);
      const geo = await p.evaluate(() => {
        const paths = [...document.querySelectorAll('#orsLinks path')];
        const lens = paths.map(q => q.getTotalLength());
        const ind = document.getElementById('tabInd').getBoundingClientRect(), tab = document.getElementById('tab-crm').getBoundingClientRect();
        return { orsLinks: paths.length, orsMinLen: Math.round(Math.min(...lens)), indMatchesTab: Math.abs(ind.width - tab.width) < 2 && Math.abs(ind.left - tab.left) < 2, viewsMinH: document.querySelector('.app-views').style.minHeight, busy: document.getElementById('app').getAttribute('aria-busy'), unrevealed: [...document.querySelectorAll('.reveal')].filter(e => !e.classList.contains('in')).length, cls: +window.__cls.toFixed(4) };
      });
      const anchors = {};
      for (const id of ['metodo', 'casos', 'capacidades', 'trayectoria', 'idiomas', 'contacto']) {
        // cold load straight to the fragment
        const q = await c.newPage(); await q.goto(BASE + '#' + id); await q.waitForTimeout(1500);
        const cold = await q.evaluate(i => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
        // in-page link with the site's smooth scrolling, from the top
        await q.goto(BASE); await q.waitForTimeout(500);
        await q.evaluate(i => { const a = document.createElement('a'); a.href = '#' + i; document.body.appendChild(a); a.click(); a.remove(); }, id);
        await q.waitForTimeout(2600);
        const link = await q.evaluate(i => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
        anchors[id] = cold + '/' + link; await q.close();
      }
      console.log(`[${name}] ${w}px geometry ${JSON.stringify(geo)} | anchor tops ${JSON.stringify(anchors)} | errors ${errs.length}`);
      await c.close();
    }
    // CV + SEO head (HTTP)
    const c = await b.newContext(); const p = await c.newPage();
    const r = await p.request.get(BASE + 'assets/docs/CV_Eduardo_Palacios_FullStack_Developer.pdf');
    const body = await r.body();
    await p.goto(BASE);
    const seo = await p.evaluate(() => ({ canonical: document.querySelector('link[rel=canonical]').href, title: document.title, ogImage: document.querySelector('meta[property="og:image"]').content, icons: [...document.querySelectorAll('link[rel*=icon]')].map(l => l.getAttribute('href')), lang: document.documentElement.lang }));
    const og = await p.request.get(seo.ogImage.replace('https://palacios-2004.github.io/', 'http://127.0.0.1:8765/'));
    const icons = []; for (const i of seo.icons) icons.push((await p.request.get(BASE + i)).status());
    console.log(`[${name}] CV ${r.status()} ${r.headers()['content-type']} ${body.length}B magic ${body.slice(0, 5).toString()} | SEO ${JSON.stringify(seo)} | og ${og.status()} ${og.headers()['content-type']} | icons ${icons.join(',')}`);
    await c.close(); await b.close();
  }
})();
