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
    // The section being read is the one whose top passed the line most recently, i.e. the passed section
    // with the greatest top. This does not depend on the order of the menu links (V5.2 reorders them).
    let current = null, best = -Infinity;
    for (const t of targets) { const top = t.getBoundingClientRect().top; if (top <= line && top > best) { best = top; current = t; } }
    // At the very bottom, the last section in the document is the one being read.
    if (max > 0 && scrollY >= max - 2) current = targets.reduce((a, t) => (t.getBoundingClientRect().top > a.getBoundingClientRect().top ? t : a), targets[0]);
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

  /* ---------- Deep links (/#capacidades) ----------
     The browser jumps to the fragment and keeps it anchored while the page loads, but web fonts can
     still move it once they swap in. After fonts and the load event settle, the target is re-anchored
     once, unless the visitor already took over (wheel, touch, keyboard, pointer or a scrollbar drag).
     No script scrolling happens before that point: any script scroll would cancel the browser's own
     fragment anchoring. Reloads and back/forward navigations are left alone so the browser can restore
     the visitor's position. */
  function navigationType() {
    try {
      const entry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (entry && entry.type) return entry.type;
      const legacy = performance.navigation && performance.navigation.type; // Safari < 15
      return legacy === 1 ? 'reload' : legacy === 2 ? 'back_forward' : 'navigate';
    } catch (e) { return 'navigate'; }
  }
  const doc = document.documentElement;
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const settled = Promise.all([fonts, loaded]).then(() => new Promise((r) => requestAnimationFrame(r)));
  // The <head> script makes the initial fragment jump instant (CSS smooth scrolling would animate it from
  // the top and land on a stale position). In-page links get their smooth scrolling back once settled.
  const restoreSmooth = () => doc.style.removeProperty('scroll-behavior');

  const target = window.EPHash ? window.EPHash.target() : null;
  if (!target || ['reload', 'back_forward'].includes(navigationType())) { settled.then(restoreSmooth); return; }

  const INPUTS = ['wheel', 'touchstart', 'keydown', 'pointerdown', 'mousedown'];
  let visitorScrolled = false;
  const offset = () => target.getBoundingClientRect().top - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
  function stopWatching() {
    for (const ev of INPUTS) removeEventListener(ev, onInput, true);
    removeEventListener('scroll', onScroll);
  }
  function onInput() { visitorScrolled = true; stopWatching(); }
  // While loading, the browser keeps the fragment at the top; a scroll that leaves it well away from
  // there was made by the visitor (this covers scrollbar drags, which fire no pointer event in some engines).
  function onScroll() { if (Math.abs(offset()) > Math.max(64, innerHeight * 0.15)) onInput(); }
  for (const ev of INPUTS) addEventListener(ev, onInput, { capture: true, passive: true });
  addEventListener('scroll', onScroll, { passive: true });

  // Instant, engine-neutral jump: no scrollIntoView/scrollTo option dictionaries ('instant' is unknown to
  // older WebKit); smooth scrolling is still off at this point (see restoreSmooth).
  function reanchor() {
    const delta = offset();
    if (!visitorScrolled && Math.abs(delta) > 2) window.scrollTo(window.scrollX, Math.round(window.scrollY + delta));
  }
  settled.then(() => {
    stopWatching();
    reanchor();
    // One late reflow (reveals, decoded images), then smooth in-page scrolling comes back.
    requestAnimationFrame(() => requestAnimationFrame(() => { reanchor(); restoreSmooth(); }));
  });
})();
