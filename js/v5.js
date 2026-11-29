/* Cinematic Tech Editorial — V5 interactions.
   - Header tone follows the atmosphere (dark/light) under it.
   - "Cómo trabajo": five-stage narrative. Desktop: the stage is pinned and the active step follows the
     scroll position; phones: steps are tapped. Buttons work everywhere (keyboard included).
   - Hero pointer light (fine pointers only).
   No periodic timers: work happens in requestAnimationFrame callbacks triggered by scroll/pointer events,
   and only while the relevant section is near the viewport. Everything respects the global pause and
   prefers-reduced-motion (motion.js toggles .no-motion on <html>). */
(() => {
  const doc = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const motionOK = () => !reduce.matches && !doc.classList.contains('no-motion');

  /* ---------- Header tone ---------- */
  const tones = [...document.querySelectorAll('main [data-tone], .site-footer[data-tone]')];
  function headerTone() {
    const y = 38; // middle of the header bar
    let tone = 'light';
    for (const s of tones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { tone = s.dataset.tone; break; } }
    if (doc.dataset.headerTone !== tone) doc.dataset.headerTone = tone;
  }
  let toneQueued = false;
  const queueTone = () => { if (!toneQueued) { toneQueued = true; requestAnimationFrame(() => { toneQueued = false; headerTone(); }); } };
  addEventListener('scroll', queueTone, { passive: true });
  addEventListener('resize', queueTone, { passive: true });
  headerTone();

  /* ---------- Method narrative ---------- */
  const vm = document.getElementById('vm');
  if (vm) {
    const steps = [...vm.querySelectorAll('.vm-step')];
    const panels = [...vm.querySelectorAll('.vm-panel')];
    const meter = vm.querySelector('.vm-meter');
    const wide = matchMedia('(min-width: 960px)');
    let current = -1, near = false, queued = false;

    function show(i) {
      i = Math.max(0, Math.min(panels.length - 1, i));
      if (i === current) return;
      current = i;
      panels.forEach((p, k) => {
        const on = k === i;
        p.classList.toggle('is-active', on);
        if (on) { p.removeAttribute('aria-hidden'); p.inert = false; } else { p.setAttribute('aria-hidden', 'true'); p.inert = true; }
      });
      steps.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      if (meter) meter.style.setProperty('--vp', ((i + 1) / panels.length).toFixed(3));
      vm.dataset.step = String(i);
    }
    const scrollMode = () => wide.matches;
    function layout() { vm.classList.toggle('is-scroll', scrollMode()); sync(); }
    function progress() {
      const r = vm.getBoundingClientRect(), span = r.height - innerHeight;
      return span > 0 ? Math.max(0, Math.min(.9999, -r.top / span)) : 0;
    }
    function sync() { queued = false; if (scrollMode()) show(Math.floor(progress() * panels.length)); }
    addEventListener('scroll', () => { if (near && scrollMode() && !queued) { queued = true; requestAnimationFrame(sync); } }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { near = e[0].isIntersecting; if (near) sync(); }, { rootMargin: '100px 0px' }).observe(vm);
    else near = true;
    steps.forEach((b, i) => b.addEventListener('click', () => {
      if (scrollMode()) {
        // scroll to the middle of the step's band; the pinned stage follows
        const top = vm.getBoundingClientRect().top + scrollY, span = vm.offsetHeight - innerHeight;
        const prev = doc.style.scrollBehavior;
        if (!motionOK()) doc.style.scrollBehavior = 'auto';
        scrollTo(0, Math.round(top + span * ((i + .5) / panels.length)));
        doc.style.scrollBehavior = prev;
        show(i);
      } else {
        show(i);
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }));
    // arrow keys move between steps (the list behaves like a stepper)
    vm.querySelector('.vm-steps').addEventListener('keydown', e => {
      const k = steps.indexOf(document.activeElement); if (k < 0) return;
      let n = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = Math.min(steps.length - 1, k + 1);
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = Math.max(0, k - 1);
      if (n !== null) { e.preventDefault(); steps[n].focus(); steps[n].click(); }
    });
    wide.addEventListener('change', layout);
    show(0);
    layout();
  }

  /* ---------- Reveal safety net ----------
     motion.js reveals with an IntersectionObserver; a very fast fling (or a busy main thread) can carry an
     element past the viewport between two observations, which would leave it hidden on the way back. After
     each scroll frame, anything still pending whose top is already above the fold is revealed. The listener
     removes itself once nothing is pending. */
  let pending = [...document.querySelectorAll('.reveal:not(.in), .manifesto:not(.in)')];
  let revealQueued = false;
  function revealPassed() {
    revealQueued = false;
    const fold = innerHeight * .92;
    pending = pending.filter(el => { if (el.classList.contains('in')) return false; if (el.getBoundingClientRect().top < fold) { el.classList.add('in'); return false; } return true; });
    if (!pending.length) removeEventListener('scroll', onRevealScroll);
  }
  function onRevealScroll() { if (!revealQueued) { revealQueued = true; requestAnimationFrame(revealPassed); } }
  if (pending.length) addEventListener('scroll', onRevealScroll, { passive: true });

  /* ---------- Case screenshots → evidence lightbox ----------
     Tapping a screenshot in a case opens that case's gallery dialog and the matching evidence slide, so the
     image is read at full resolution. Keyboard users keep the "Explorar el caso" button (same dialog). */
  const stem = src => (src || '').split('/').pop().replace(/-760(?=\.webp$)/, '').replace(/\.(webp|png)$/, '');
  document.querySelectorAll('#casos .case').forEach(card => {
    const opener = card.querySelector('.project-details-btn[data-modal-target]');
    if (!opener) return;
    const dialog = document.getElementById(opener.dataset.modalTarget);
    card.querySelectorAll('.case-visual .layer img, .case-visual .screen img').forEach(img => {
      const slide = dialog && [...dialog.querySelectorAll('.evidence-slide')].find(s => stem(s.dataset.src) === stem(img.currentSrc || img.src));
      if (!slide) return;
      const target = img.closest('.layer, .screen');
      target.dataset.zoom = '';
      target.addEventListener('click', () => {
        opener.click();
        const det = slide.closest('details'); if (det) det.open = true;
        requestAnimationFrame(() => slide.click());
      });
    });
  });

  /* ---------- Hero pointer light ---------- */
  const hero = document.getElementById('inicio'), light = document.getElementById('heroLight');
  if (hero && light) {
    let px = 0, py = 0, pending = false;
    hero.addEventListener('pointermove', e => {
      if (!fine.matches || !motionOK()) return;
      const r = hero.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top;
      if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; light.style.setProperty('--lx', px + 'px'); light.style.setProperty('--ly', py + 'px'); hero.classList.add('has-light'); }); }
    });
    hero.addEventListener('pointerleave', () => hero.classList.remove('has-light'));
  }
})();
