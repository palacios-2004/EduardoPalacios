
(function () {
  var doc = document.documentElement;
  doc.classList.add('js');
  var root = document.getElementById('root');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var motionOn = true;
  function motionAllowed() { return motionOn && !reduce.matches; }

  /* ---------- Motion toggle ---------- */
  var motionBtn = document.getElementById('motionBtn');
  function applyMotion() {
    doc.classList.toggle('no-motion', !motionAllowed());
    motionBtn.setAttribute('aria-pressed', String(!motionAllowed()));
    motionBtn.textContent = reduce.matches ? 'Movimiento reducido' : motionAllowed() ? 'Pausar movimiento' : 'Reanudar movimiento';
    motionBtn.disabled = reduce.matches;
    if (motionAllowed()) startFlow(); else stopFlow();
    updateRail();
    window.__motionAllowed = motionAllowed;
    document.dispatchEvent(new CustomEvent('motionchange', { detail: motionAllowed() }));
  }

  /* ---------- Process rail + active phase ---------- */
  var phasesEl = document.getElementById('phases');
  var phaseEls = phasesEl.querySelectorAll('.phase');
  var railTick = false;
  function updateRail() {
    railTick = false;
    if (!motionAllowed()) { phasesEl.style.setProperty('--p', 1); return; }
    var r = phasesEl.getBoundingClientRect(), vh = window.innerHeight;
    var p = (vh * 0.62 - r.top) / r.height;
    phasesEl.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(3));
  }
  window.addEventListener('scroll', function () { if (!railTick) { railTick = true; requestAnimationFrame(updateRail); } }, { passive: true });
  if ('IntersectionObserver' in window) {
    var phIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { phaseEls.forEach(function (p) { p.classList.toggle('active', p === en.target); }); } });
    }, { rootMargin: '-40% 0px -45% 0px' });
    phaseEls.forEach(function (p) { phIO.observe(p); });
  }
  motionBtn.addEventListener('click', function () { motionOn = !motionOn; applyMotion(); });
  reduce.addEventListener('change', applyMotion);

  /* ---------- Header ---------- */
  var header = document.getElementById('header');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var menuBtn = document.getElementById('menuBtn'), nav = document.getElementById('nav');
  menuBtn.addEventListener('click', function () { var o = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); menuBtn.textContent = o ? 'Cerrar' : 'Menú'; });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menú'; } });

  /* ---------- Manifesto words ---------- */
  var big = document.querySelector('[data-words]');
  var raw = big.textContent, out = '', i = 0, hl = false;
  raw.split(/(\s+)/).forEach(function (tok) {
    if (/^\s+$/.test(tok)) { out += tok; return; }
    var start = tok.indexOf('[') === 0, end = tok.indexOf(']') > -1;
    if (start) { hl = true; tok = tok.slice(1); }
    if (end) tok = tok.replace(']', '');
    out += '<span class="w' + (hl ? ' hl' : '') + '" style="--i:' + (i++) + '">' + tok + '</span>';
    if (end) hl = false;
  });
  big.innerHTML = out;

  /* ---------- Reveal ---------- */
  var targets = document.querySelectorAll('.reveal, .manifesto');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach(function (t) { io.observe(t); });
  } else { targets.forEach(function (t) { t.classList.add('in'); }); }

  /* ---------- Tilt, magnetic, spotlight ---------- */
  document.querySelectorAll('[data-tilt]').forEach(function (el) {
    var inner = el.querySelector('.stage-inner');
    el.addEventListener('pointermove', function (e) {
      if (!motionAllowed() || !finePointer.matches) return;
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      inner.style.setProperty('--ry', (x * 9).toFixed(2));
      inner.style.setProperty('--rx', (-y * 7).toFixed(2));
    });
    el.addEventListener('pointerleave', function () { inner.style.setProperty('--ry', 0); inner.style.setProperty('--rx', 0); });
  });
  document.querySelectorAll('[data-magnetic]').forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      if (!motionAllowed() || !finePointer.matches) return;
      var r = el.getBoundingClientRect();
      el.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * .28).toFixed(1) + 'px)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  });
  document.querySelectorAll('.spot').forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------- Global ambient world (fixed canvas: depth nodes + technical traces) ---------- */
  var canvas = document.getElementById('world'), ctx = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1, nodes = [], traces = [], raf = 0, t0 = performance.now(), lastFrame = 0, frameGap = 33, linkD = 150;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function buildTrace(side) {
    var pts = [], x, y = rnd(H * .12, H * .88), horiz = true, segs = 5 + Math.floor(Math.random() * 3);
    x = side === 'l' ? rnd(-20, W * .06) : rnd(W * .94, W + 20);
    pts.push([x, y]);
    for (var s = 0; s < segs; s++) {
      if (horiz) x += (side === 'l' ? 1 : -1) * rnd(40, Math.max(60, W * .12)) * (Math.random() < .25 ? -1 : 1);
      else y += rnd(-160, 160);
      x = Math.max(-20, Math.min(W + 20, x)); y = Math.max(20, Math.min(H - 20, y));
      pts.push([x, y]); horiz = !horiz;
    }
    var len = 0, cum = [0];
    for (var k = 1; k < pts.length; k++) { len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); cum.push(len); }
    return { pts: pts, cum: cum, len: len, off: Math.random() * 3000, sp: rnd(.05, .09) };
  }
  function pointAt(tr, d) {
    for (var k = 1; k < tr.pts.length; k++) {
      if (d <= tr.cum[k]) { var a = tr.pts[k - 1], b = tr.pts[k], f = (d - tr.cum[k - 1]) / ((tr.cum[k] - tr.cum[k - 1]) || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
    }
    return tr.pts[tr.pts.length - 1];
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var mobile = W < 700;
    var n = mobile ? 22 : W < 1200 ? 34 : 44;
    linkD = mobile ? 115 : 150; frameGap = mobile ? 42 : 33;
    nodes = [];
    for (var k = 0; k < n; k++) nodes.push({ x: Math.random() * W, y: Math.random() * H, z: rnd(.35, 1), vx: rnd(-.12, .12), vy: rnd(-.08, .08), r: rnd(1, 2.1), ph: Math.random() * 6.28, beacon: k % 7 === 0 });
    traces = [];
    var tn = mobile ? 2 : 4;
    for (var j = 0; j < tn; j++) traces.push(buildTrace(j % 2 ? 'r' : 'l'));
  }
  function draw(t, still) {
    ctx.clearRect(0, 0, W, H);
    var sy = window.scrollY || 0, k, j, a, b;
    var py = [];
    for (k = 0; k < nodes.length; k++) {
      a = nodes[k];
      if (!still) { a.x += a.vx * a.z; a.y += a.vy * a.z; if (a.x < -20) a.x = W + 20; if (a.x > W + 20) a.x = -20; if (a.y < -20) a.y = H + 20; if (a.y > H + 20) a.y = -20; }
      var yy = ((a.y - sy * .05 * a.z) % (H + 40) + H + 40) % (H + 40) - 20;
      py.push(yy);
    }
    ctx.lineWidth = .8;
    for (k = 0; k < nodes.length; k++) {
      a = nodes[k];
      for (j = k + 1; j < nodes.length; j++) {
        b = nodes[j];
        var dx = a.x - b.x, dy = py[k] - py[j];
        if (dx > linkD || dx < -linkD || dy > linkD || dy < -linkD) continue;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < linkD) { ctx.strokeStyle = 'rgba(36, 86, 200,' + ((1 - d / linkD) * .16 * Math.min(a.z, b.z)).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(a.x, py[k]); ctx.lineTo(b.x, py[j]); ctx.stroke(); }
      }
    }
    for (k = 0; k < nodes.length; k++) {
      a = nodes[k];
      ctx.fillStyle = 'rgba(36, 86, 200,' + (.22 + .4 * a.z).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(a.x, py[k], a.r * a.z + .4, 0, 6.283); ctx.fill();
      if (a.beacon) {
        var br = 6 + 5 * (0.5 + 0.5 * Math.sin(t * .0016 + a.ph));
        ctx.fillStyle = 'rgba(63, 123, 234,' + (.05 + .05 * a.z).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(a.x, py[k], br, 0, 6.283); ctx.fill();
      }
    }
    for (k = 0; k < traces.length; k++) {
      var tr = traces[k];
      ctx.strokeStyle = 'rgba(36, 86, 200, 0.07)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
      for (j = 1; j < tr.pts.length; j++) ctx.lineTo(tr.pts[j][0], tr.pts[j][1]);
      ctx.stroke();
      for (j = 0; j < tr.pts.length; j++) { ctx.fillStyle = 'rgba(36, 86, 200, 0.16)'; ctx.fillRect(tr.pts[j][0] - 1.5, tr.pts[j][1] - 1.5, 3, 3); }
      if (still) continue;
      var cyc = tr.len + 260, head = ((t * tr.sp + tr.off) % cyc) - 60;
      if (head > 0) {
        var tail = 110, start = Math.max(0, head - tail), end = Math.min(tr.len, head);
        if (end > start) {
          for (var s = 0; s < 3; s++) {
            var s0 = start + (end - start) * (s / 3), s1 = start + (end - start) * ((s + 1) / 3);
            ctx.strokeStyle = 'rgba(63, 123, 234,' + (.12 + s * .16).toFixed(2) + ')'; ctx.lineWidth = 1.4;
            ctx.beginPath(); var p0 = pointAt(tr, s0); ctx.moveTo(p0[0], p0[1]);
            for (var dd = s0 + 8; dd < s1; dd += 8) { var pp = pointAt(tr, dd); ctx.lineTo(pp[0], pp[1]); }
            var p1 = pointAt(tr, s1); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
          }
          if (head <= tr.len) { var hp = pointAt(tr, head); ctx.fillStyle = 'rgba(63, 123, 234, 0.9)'; ctx.beginPath(); ctx.arc(hp[0], hp[1], 2.2, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgba(63, 123, 234, 0.14)'; ctx.beginPath(); ctx.arc(hp[0], hp[1], 7, 0, 6.283); ctx.fill(); }
        }
      }
    }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastFrame < (document.body.classList.contains('show-focus') ? frameGap * 3 : frameGap)) return;
    lastFrame = now;
    draw(now - t0, false);
  }
  function startFlow() { if (!raf && motionAllowed() && !document.hidden) raf = requestAnimationFrame(frame); }
  function stopFlow() { if (raf) cancelAnimationFrame(raf); raf = 0; if (!motionAllowed()) draw(0, true); }
  resize();
  var rzT;
  window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(function () { resize(); if (!raf) draw(0, true); }, 150); });
  window.addEventListener('scroll', function () { if (!raf) draw(0, true); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    document.documentElement.classList.toggle('page-hidden', document.hidden);
    if (document.hidden) stopFlow(); else startFlow();
  });

  /* ---------- Scene atmosphere: halos follow the section in view ---------- */
  var scenes = document.querySelectorAll('[data-scene]');
  if ('IntersectionObserver' in window) {
    var sIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { var w = document.querySelector('.world'); if (w.getAttribute('data-scene') !== en.target.getAttribute('data-scene')) w.setAttribute('data-scene', en.target.getAttribute('data-scene')); document.body.setAttribute('data-scene', en.target.getAttribute('data-scene')); } });
    }, { rootMargin: '-45% 0px -50% 0px' });
    scenes.forEach(function (s) { sIO.observe(s); });
  }

  /* ---------- Living details ---------- */
  document.querySelectorAll('.modules').forEach(function (m) { m.querySelectorAll('span').forEach(function (s, idx) { s.style.setProperty('--i', idx); }); });
  var pill = document.getElementById('pillText');


  applyMotion();

  /* ---------- Copy email ---------- */
  var copyBtn = document.getElementById('copyBtn'), msg = document.getElementById('copyMsg'), em = document.getElementById('email');
  copyBtn.addEventListener('click', function () {
    function fallback() { var r = document.createRange(); r.selectNodeContents(em); var s = getSelection(); s.removeAllRanges(); s.addRange(r); msg.textContent = 'Correo seleccionado: presiona Ctrl+C.'; }
    try { navigator.clipboard.writeText(em.textContent).then(function () { msg.textContent = 'Correo copiado.'; }, fallback); } catch (e) { fallback(); }
  });
})();
