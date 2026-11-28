/* V4 navigation: reading progress in the header and the active section in the main menu.
   Pure enhancement: without JS the menu still works as plain anchors. */
(() => {
  const bar = document.getElementById('readProgress');
  const links = [...document.querySelectorAll('#nav a[href^="#"]')];
  const targets = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
  let ticking = false;

  function update() {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - innerHeight;
    if (bar) bar.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : '0');

    // Active section: the last one whose top has passed 35% of the viewport.
    const line = innerHeight * 0.35;
    let current = null;
    for (const t of targets) if (t.getBoundingClientRect().top <= line) current = t;
    // At the very bottom, the last section is the one being read.
    if (max > 0 && scrollY >= max - 2) current = targets[targets.length - 1];
    for (const a of links) {
      const on = current && a.hash === '#' + current.id;
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    }
  }

  function schedule() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('hashchange', schedule);
  update();
})();
