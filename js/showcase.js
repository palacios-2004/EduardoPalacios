
/* Enfoque diagram (Operación → Reglas → Sistema) and the interactive business-system showcase.
   Heavy work (DOM rendering and geometry) is deferred until each block approaches the viewport. */
(function () {
  'use strict';
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  // motion.js owns the global pause: it toggles .no-motion on <html>.
  function motionOK() { return !reduceMQ.matches && !document.documentElement.classList.contains('no-motion'); }
  var fmt2 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var fmt0 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  function money(n) { return fmt2.format(n); }
  function money0(n) { return fmt0.format(n); }
  function moneyK(n) { if (n >= 1000) return '$' + (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.0', '') + 'k'; return '$' + Math.round(n); }
  function signed(n) { return (n < 0 ? '−' : '') + money(Math.abs(n)); }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function $(id) { return document.getElementById(id); }

  /* ================= ORS DIAGRAM ================= */
  var ors = $('ors'), svg = $('orsLinks'), tiltEl = $('orsTilt'), panel = ors.closest('.ors-panel');
  var NS = 'http://www.w3.org/2000/svg';
  var LINKS = [['ventas','calculos'],['ventas','validaciones'],['caja','calculos'],['caja','aprobaciones'],['clientes','permisos'],['clientes','validaciones'],['pagos','calculos'],['pagos','aprobaciones'],['permisos','api'],['calculos','api'],['calculos','bd'],['calculos','reportes'],['validaciones','bd'],['validaciones','api'],['aprobaciones','bitacora'],['aprobaciones','reportes']];
  var nodeEls = {};
  ors.querySelectorAll('.ors-node').forEach(function (n) { nodeEls[n.dataset.id] = n; });
  var links = [], sigLayer = null, signals = [], oraf = 0, olast = 0, lastSpawn = 0, orsInView = false, pinned = null;
  function shown(el) { return el.offsetParent !== null; }
  function colOf(id) { return +nodeEls[id].closest('.ors-col').dataset.col; }
  function rel(el) { var x = 0, y = 0, e = el; while (e && e !== ors) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight }; }
  function buildLinks() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    signals = []; links = [];
    var stacked = getComputedStyle(ors).gridTemplateColumns.trim().split(/\s+/).length < 2;
    var geo = {};
    Object.keys(nodeEls).forEach(function (id) { if (shown(nodeEls[id])) geo[id] = rel(nodeEls[id]); });
    var frag = document.createDocumentFragment(), pending = [];
    LINKS.forEach(function (l, idx) {
      var ra = geo[l[0]], rb = geo[l[1]], d;
      if (!ra || !rb) return;
      if (!stacked) {
        var x1 = ra.x + ra.w, y1 = ra.y + ra.h / 2, x2 = rb.x, y2 = rb.y + rb.h / 2, cx = (x2 - x1) * .55;
        d = 'M' + x1 + ' ' + y1 + ' C' + (x1 + cx) + ' ' + y1 + ' ' + (x2 - cx) + ' ' + y2 + ' ' + x2 + ' ' + y2;
      } else {
        var X1 = ra.x + ra.w / 2, Y1 = ra.y + ra.h, X2 = rb.x + rb.w / 2, Y2 = rb.y, cy = (Y2 - Y1) * .55;
        d = 'M' + X1 + ' ' + Y1 + ' C' + X1 + ' ' + (Y1 + cy) + ' ' + X2 + ' ' + (Y2 - cy) + ' ' + X2 + ' ' + Y2;
      }
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      if (idx % 3 === 0) { p.classList.add('breath'); p.style.animationDelay = (-idx * .9) + 's'; }
      frag.appendChild(p);
      pending.push({ from: l[0], to: l[1], el: p });
    });
    sigLayer = document.createElementNS(NS, 'g');
    frag.appendChild(sigLayer);
    svg.appendChild(frag);
    pending.forEach(function (k) { k.len = k.el.getTotalLength(); links.push(k); });
    if (pinned) relate(pinned);
  }
  function linksFrom(id) { return links.filter(function (l) { return l.from === id; }); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function hit(id) { var n = nodeEls[id]; n.classList.add('hit'); clearTimeout(n._ht); n._ht = setTimeout(function () { n.classList.remove('hit'); }, 760); }
  function spawn() {
    var starts = ['ventas', 'caja', 'clientes', 'pagos'].filter(function (id) { return shown(nodeEls[id]) && linksFrom(id).length; });
    if (!starts.length || !sigLayer) return;
    var s0 = pick(starts), l1 = pick(linksFrom(s0)), nx = linksFrom(l1.to), l2 = nx.length ? pick(nx) : null;
    hit(s0);
    var g = document.createElementNS(NS, 'g');
    g.innerHTML = '<circle class="sig-halo" r="8"></circle><circle class="sig" r="3.2"></circle>';
    sigLayer.appendChild(g);
    signals.push({ path: l2 ? [l1, l2] : [l1], seg: 0, t: 0, g: g });
  }
  function ostep(now) {
    oraf = requestAnimationFrame(ostep);
    if (now - olast < 33) return;
    var dt = Math.min(80, now - olast); olast = now;
    if (now - lastSpawn > 1400 && signals.length < 3) { spawn(); lastSpawn = now; }
    for (var i = signals.length - 1; i >= 0; i--) {
      var s = signals[i], L = s.path[s.seg];
      L.el.classList.add('live');
      s.t += dt * .085;
      if (s.t >= L.len) {
        L.el.classList.remove('live'); hit(L.to); s.seg++; s.t = 0;
        if (s.seg >= s.path.length) { s.g.remove(); signals.splice(i, 1); continue; }
        L = s.path[s.seg];
      }
      var p = L.el.getPointAtLength(s.t);
      s.g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
    }
  }
  function clearSignals() { signals.forEach(function (s) { s.g.remove(); }); signals = []; links.forEach(function (l) { l.el.classList.remove('live'); }); }
  function orsRun() {
    var ok = orsReady && motionOK() && orsInView && !document.hidden;
    if (ok && !oraf) { olast = performance.now(); oraf = requestAnimationFrame(ostep); }
    if (!ok && oraf) { cancelAnimationFrame(oraf); oraf = 0; }
    if (!motionOK()) clearSignals();
  }
  function relate(id) {
    ors.querySelectorAll('.rel, .self').forEach(function (n) { n.classList.remove('rel', 'self'); });
    links.forEach(function (l) { l.el.classList.remove('rel'); });
    if (!id) { ors.classList.remove('focusing'); return; }
    ors.classList.add('focusing');
    var set = {}, col = colOf(id); set[id] = 1;
    links.forEach(function (l) { if (l.from === id || l.to === id) { l.el.classList.add('rel'); set[l.from] = 1; set[l.to] = 1; } });
    if (col !== 1) {
      var mids = Object.keys(set).filter(function (k) { return colOf(k) === 1; });
      links.forEach(function (l) {
        if (col === 0 && mids.indexOf(l.from) > -1) { l.el.classList.add('rel'); set[l.to] = 1; }
        if (col === 2 && mids.indexOf(l.to) > -1) { l.el.classList.add('rel'); set[l.from] = 1; }
      });
    }
    Object.keys(set).forEach(function (k) { nodeEls[k].classList.add('rel'); });
    nodeEls[id].classList.add('self');
  }
  Object.keys(nodeEls).forEach(function (id) {
    var n = nodeEls[id];
    n.setAttribute('aria-pressed', 'false');
    n.addEventListener('pointerenter', function () { if (fine.matches && !pinned) relate(id); });
    n.addEventListener('pointerleave', function () { if (fine.matches && !pinned) relate(null); });
    n.addEventListener('focus', function () { if (!pinned) relate(id); });
    n.addEventListener('blur', function () { if (!pinned) relate(null); });
    n.addEventListener('click', function () {
      pinned = pinned === id ? null : id;
      Object.keys(nodeEls).forEach(function (k) { nodeEls[k].setAttribute('aria-pressed', String(k === pinned)); });
      relate(pinned || (fine.matches ? id : null));
    });
  });
  ors.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pinned) { pinned = null; relate(null); Object.keys(nodeEls).forEach(function (k) { nodeEls[k].setAttribute('aria-pressed', 'false'); }); } });
  panel.addEventListener('pointermove', function (e) {
    if (!motionOK() || !fine.matches) return;
    var r = panel.getBoundingClientRect();
    tiltEl.style.setProperty('--ry', (((e.clientX - r.left) / r.width - .5) * 6).toFixed(2));
    tiltEl.style.setProperty('--rx', (-((e.clientY - r.top) / r.height - .5) * 5).toFixed(2));
  });
  panel.addEventListener('pointerleave', function () { tiltEl.style.setProperty('--ry', 0); tiltEl.style.setProperty('--rx', 0); });
  if (!fine.matches) { var hint = panel.querySelector('.ors-hint'); if (hint) hint.textContent = 'Toca un nodo para ver sus relaciones.'; }
  var orsReady = false;
  function initOrs() { if (orsReady) return; orsReady = true; buildLinks(); orsRun(); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); initOrs(); } }, { rootMargin: '600px 0px' }).observe(panel);
    new IntersectionObserver(function (e) { orsInView = e[0].isIntersecting; orsRun(); }, { rootMargin: '60px' }).observe(panel);
  } else { initOrs(); }

  /* ================= BUSINESS SYSTEM SHOWCASE ================= */
  var app = $('app'), biz = $('biz');
  var MODS = ['crm', 'pos', 'rep', 'adm'], tabs = {}, views = {};
  MODS.forEach(function (m) { tabs[m] = $('tab-' + m); views[m] = $('view-' + m); });
  var current = 'crm';
  var STAGES = ['Nuevo', 'Contactado', 'Propuesta', 'Ganado'];
  var NEXT_ACT = ['Llamada de descubrimiento', 'Enviar cotización', 'Revisión de propuesta'];
  var DUE = ['Jueves', 'Mañana', 'Hoy'];
  var PRODUCTS = [
    { id: 'P1', name: 'Café americano', cat: 'Bebidas', price: 45 },
    { id: 'P2', name: 'Capuchino', cat: 'Bebidas', price: 58 },
    { id: 'P3', name: 'Té chai', cat: 'Bebidas', price: 52 },
    { id: 'P4', name: 'Croissant', cat: 'Panadería', price: 40 },
    { id: 'P5', name: 'Sándwich de pavo', cat: 'Alimentos', price: 85 },
    { id: 'P6', name: 'Galletas (3 pzas)', cat: 'Panadería', price: 36 }
  ];
  var CATS = ['Todo', 'Bebidas', 'Panadería', 'Alimentos'];
  var PAYS = ['Efectivo', 'Tarjeta', 'Transferencia'];
  var REP = {
    week: { name: 'Semana', unit: 'MXN · por día', best: 'Mejor día', labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], sales: [12400, 15800, 14100, 18900, 22600, 26300, 19800], tickets: [96, 118, 104, 139, 162, 188, 141], mix: [38, 44, 18], growth: 6.4 },
    month: { name: 'Mes', unit: 'MXN · por semana', best: 'Mejor semana', labels: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'], sales: [86400, 92300, 101800, 97600], tickets: [640, 688, 742, 715], mix: [35, 46, 19], growth: 8.1 },
    quarter: { name: 'Trimestre', unit: 'MXN · por mes', best: 'Mejor mes', labels: ['Ene', 'Feb', 'Mar'], sales: [352100, 368900, 401200], tickets: [2610, 2744, 2980], mix: [33, 47, 20], growth: 5.7 }
  };
  var ST = { p: ['Pendiente', 'st-p'], r: ['En revisión', 'st-r'], a: ['Aprobado', 'st-a'], x: ['Rechazado', 'st-x'] };
  function initialState() {
    return {
      leads: [
        { id: 'L1', name: 'Café Aurora', who: 'Ana Morales', val: 18500, stage: 0 },
        { id: 'L2', name: 'Taller Ríos', who: 'Héctor Ríos', val: 32000, stage: 1 },
        { id: 'L3', name: 'Clínica Norte', who: 'Elena Paz', val: 54000, stage: 2 },
        { id: 'L4', name: 'Ferretería Delta', who: 'Luis Campos', val: 12800, stage: 0 },
        { id: 'L5', name: 'Estudio Lumen', who: 'Sofía Vela', val: 27500, stage: 1 },
        { id: 'L6', name: 'Panadería Sol', who: 'Marco Gil', val: 9600, stage: 3 }
      ],
      cart: [], cat: 'Todo', pay: 'Tarjeta', sale: 'idle', folio: 142,
      period: 'week',
      movs: [
        { id: 'MOV-1041', tp: 'Venta', who: 'L. Vega', amt: 1240, st: 'a' },
        { id: 'MOV-1042', tp: 'Ajuste de inventario', who: 'R. Soto', amt: -380, st: 'p' },
        { id: 'MOV-1043', tp: 'Reembolso', who: 'C. Navarro', amt: -215, st: 'r' },
        { id: 'MOV-1044', tp: 'Cierre de caja', who: 'D. Ibarra', amt: 8930, st: 'p' },
        { id: 'MOV-1045', tp: 'Venta', who: 'L. Vega', amt: 640, st: 'a' },
        { id: 'MOV-1046', tp: 'Gasto operativo', who: 'R. Soto', amt: -1150, st: 'x' }
      ],
      filter: 'all', nextMov: 1047, clock: 11 * 60 + 30, autoTarget: null,
      log: [
        { t: '11:24', m: 'Admin rechazó MOV-1046 · sin comprobante' },
        { t: '11:20', m: 'R. Soto registró MOV-1046' },
        { t: '10:58', m: 'L. Vega registró MOV-1045' },
        { t: '10:40', m: 'Admin inició revisión de MOV-1043' },
        { t: '10:31', m: 'D. Ibarra registró MOV-1044' },
        { t: '09:47', m: 'R. Soto registró MOV-1042' }
      ]
    };
  }
  var S = initialState();
  function prod(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function kpi(label, val) { return '<div class="kpi-mini"><span>' + label + '</span><b>' + val + '</b></div>'; }
  function addLog(msg) {
    S.clock += 4;
    var hh = Math.floor(S.clock / 60), mm = S.clock % 60;
    S.log.unshift({ t: hh + ':' + (mm < 10 ? '0' : '') + mm, m: msg, fresh: true });
    S.log = S.log.slice(0, 12);
  }
  function keepFocus(container, fn, fallbackSel) {
    var a = document.activeElement, sel = null;
    if (a && container.contains(a)) {
      ['data-adv', 'data-add', 'data-inc', 'data-dec', 'data-pay', 'data-cat', 'data-period', 'data-f', 'data-act'].some(function (at) {
        if (a.hasAttribute(at)) { sel = '[' + at + '="' + a.getAttribute(at) + '"]'; return true; } return false;
      });
    }
    fn();
    if (sel) { var n = container.querySelector(sel) || (fallbackSel ? container.querySelector(fallbackSel) : null); if (n) n.focus({ preventScroll: true }); }
  }
  function rectsOf(container, sel) { var m = {}; container.querySelectorAll(sel).forEach(function (e) { m[e.dataset.key] = e.getBoundingClientRect(); }); return m; }
  function flip(container, sel, before) {
    if (!motionOK() || !Element.prototype.animate) return;
    container.querySelectorAll(sel).forEach(function (e) {
      var b = before[e.dataset.key]; if (!b) return;
      var a = e.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }

  /* ----- CRM ----- */
  var kanban = $('kanban'), kStages = $('kStages'), crmNote = $('crmNote');
  var narrowCRM = window.matchMedia('(max-width: 759px)');
  var crmStage = 0, movedId = null, noteT = 0;   // presentation state only; business data lives in S
  function showStage(i) {
    crmStage = i;
    kanban.setAttribute('data-mstage', String(i));
    kStages.querySelectorAll('[data-stage-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-stage-btn') === i)); });
  }
  function renderStages() {
    kStages.innerHTML = STAGES.map(function (st, i) {
      var n = S.leads.filter(function (l) { return l.stage === i; }).length;
      return '<button type="button" data-stage-btn="' + i + '" aria-pressed="' + (crmStage === i) + '">' + st + ' <em>' + n + '</em></button>';
    }).join('');
  }
  kStages.addEventListener('click', function (e) { var b = e.target.closest('[data-stage-btn]'); if (b) showStage(+b.getAttribute('data-stage-btn')); });
  function renderCRM(spotId) {
    var before = narrowCRM.matches ? {} : rectsOf(kanban, '.lead');
    var html = '';
    STAGES.forEach(function (st, i) {
      var ls = S.leads.filter(function (l) { return l.stage === i; });
      html += '<div class="k-col" data-stage="' + i + '"><div class="k-head"><b>' + st + '</b><span>' + ls.length + ' · ' + moneyK(sum(ls.map(function (l) { return l.val; }))) + '</span></div>';
      ls.forEach(function (l) {
        html += '<article class="lead' + (l.id === spotId ? ' spot' : '') + (l.id === movedId ? ' moved' : '') + '" data-key="' + l.id + '" tabindex="-1"><b>' + l.name + '</b><span class="who">' + l.who + '</span><span class="val">' + money(l.val) + '</span>' +
          (l.stage < 3 ? '<span class="next">' + NEXT_ACT[l.stage] + '</span><button type="button" data-adv="' + l.id + '" aria-label="Avanzar ' + l.name + ' a ' + STAGES[l.stage + 1] + '" title="Avanzar a ' + STAGES[l.stage + 1] + '">Avanzar →</button>' : '<span class="won">✓ Ganado</span>') +
          '</article>';
      });
      html += '</div>';
    });
    kanban.innerHTML = html;
    renderStages(); showStage(crmStage);
    flip(kanban, '.lead', before);
    var active = S.leads.filter(function (l) { return l.stage < 3; }), won = S.leads.filter(function (l) { return l.stage === 3; });
    $('crmKpis').innerHTML = kpi('Pipeline activo', money0(sum(active.map(function (l) { return l.val; })))) + kpi('Ganado', money0(sum(won.map(function (l) { return l.val; })))) + kpi('Oportunidades', String(S.leads.length));
    var acts = active.slice().sort(function (a, b) { return b.stage - a.stage; });
    $('crmActs').innerHTML = acts.length ? acts.map(function (l) { return '<li><span class="due">' + DUE[l.stage] + '</span><b>' + NEXT_ACT[l.stage] + '</b><span>' + l.name + '</span></li>'; }).join('') : '<li><span>Sin actividades pendientes.</span></li>';
  }
  function advance(id, auto) {
    var l = S.leads.filter(function (x) { return x.id === id; })[0];
    if (!l || l.stage >= 3) return;
    l.stage++;
    if (l.stage === 3) { addLog('CRM · ' + l.name + ' marcado como ganado'); renderADM(); }
    // On narrow screens the visible stage follows the opportunity to its destination.
    if (narrowCRM.matches) crmStage = l.stage;
    movedId = auto ? null : id;
    keepFocus(kanban, function () { renderCRM(auto ? id : null); }, '[data-key="' + id + '"]');
    movedId = null;
    if (!auto) {
      var msg = l.name + ' avanzó a ' + STAGES[l.stage] + (narrowCRM.matches ? '. Mostrando la etapa ' + STAGES[l.stage] + '.' : '.');
      crmNote.textContent = ''; clearTimeout(noteT);
      noteT = setTimeout(function () { crmNote.textContent = msg; }, 60);
      var card = kanban.querySelector('[data-key="' + id + '"]');
      if (card && narrowCRM.matches) card.scrollIntoView({ block: 'nearest', behavior: motionOK() ? 'smooth' : 'auto' });
    }
  }
  function spotLead(id) {
    var l = S.leads.filter(function (x) { return x.id === id; })[0];
    if (l && narrowCRM.matches) crmStage = l.stage;
    renderCRM(id);
  }
  narrowCRM.addEventListener('change', function () { if (bizReady) renderCRM(); });
  kanban.addEventListener('click', function (e) { var b = e.target.closest('[data-adv]'); if (b) advance(b.getAttribute('data-adv'), false); });

  /* ----- POS ----- */
  var catsEl = $('posCats'), catalog = $('catalog'), tLines = $('tLines'), payGroup = $('payGroup'), chargeBtn = $('charge');
  function qtyOf(id) { var c = S.cart.filter(function (x) { return x.id === id; })[0]; return c ? c.q : 0; }
  function totals() { var sub = sum(S.cart.map(function (c) { return c.q * prod(c.id).price; })); var tax = Math.round(sub * 16) / 100; return { sub: sub, tax: tax, total: Math.round((sub + tax) * 100) / 100 }; }
  function renderCats() { catsEl.innerHTML = CATS.map(function (c) { return '<button type="button" class="chip-btn" data-cat="' + c + '" aria-pressed="' + (S.cat === c) + '">' + c + '</button>'; }).join(''); }
  function renderCatalog() {
    var locked = S.sale !== 'idle';
    catalog.innerHTML = PRODUCTS.filter(function (p) { return S.cat === 'Todo' || p.cat === S.cat; }).map(function (p) {
      var q = qtyOf(p.id);
      return '<button type="button" class="prod" data-add="' + p.id + '"' + (locked ? ' disabled' : '') + ' aria-label="Agregar ' + p.name + ', ' + money(p.price) + '"><span class="cat">' + p.cat + '</span><b>' + p.name + '</b><span class="price">' + money(p.price) + '</span>' + (q ? '<span class="qty">' + q + '</span>' : '') + '<span class="add" aria-hidden="true">+</span></button>';
    }).join('');
  }
  function syncBadges() {
    catalog.querySelectorAll('[data-add]').forEach(function (b) {
      var q = qtyOf(b.getAttribute('data-add')), badge = b.querySelector('.qty');
      if (q && !badge) { badge = document.createElement('span'); badge.className = 'qty'; b.insertBefore(badge, b.querySelector('.add')); }
      if (badge) { if (q) badge.textContent = q; else badge.remove(); }
      b.disabled = S.sale !== 'idle';
    });
  }
  var prevLines = {};
  function renderTicket() {
    var t = totals(), n = sum(S.cart.map(function (c) { return c.q; })), locked = S.sale !== 'idle', dis = locked ? ' disabled' : '';
    $('ticketCount').textContent = n + (n === 1 ? ' artículo' : ' artículos');
    var nowKeys = {};
    keepFocus(tLines, function () {
      tLines.innerHTML = S.cart.length ? S.cart.map(function (c) {
        var p = prod(c.id); nowKeys[c.id] = 1;
        return '<li class="t-line' + (prevLines[c.id] ? '' : ' new') + '" data-key="' + c.id + '"><span class="nm">' + p.name + '</span><span class="stepper"><button type="button" data-dec="' + c.id + '" aria-label="Quitar uno de ' + p.name + '"' + dis + '>−</button><span>' + c.q + '</span><button type="button" data-inc="' + c.id + '" aria-label="Agregar uno de ' + p.name + '"' + dis + '>+</button></span><span class="lt">' + money(c.q * p.price) + '</span></li>';
      }).join('') : '<li class="t-empty">Agrega productos desde el catálogo.</li>';
    });
    prevLines = nowKeys;
    $('tSub').textContent = money(t.sub); $('tTax').textContent = money(t.tax); $('tTotal').textContent = money(t.total);
    keepFocus(payGroup, function () {
      payGroup.innerHTML = PAYS.map(function (p) { return '<button type="button" role="radio" aria-checked="' + (S.pay === p) + '" tabindex="' + (S.pay === p ? '0' : '-1') + '" data-pay="' + p + '"' + dis + '>' + p + '</button>'; }).join('');
    });
    chargeBtn.classList.remove('busy', 'done');
    if (S.sale === 'idle') { chargeBtn.disabled = !S.cart.length; chargeBtn.textContent = S.cart.length ? 'Cobrar ' + money(t.total) : 'Cobrar'; $('tStatus').textContent = ''; }
    else if (S.sale === 'busy') { chargeBtn.disabled = true; chargeBtn.classList.add('busy'); chargeBtn.textContent = 'Procesando pago…'; $('tStatus').textContent = 'Validando cobro de demostración…'; }
    else { chargeBtn.disabled = false; chargeBtn.classList.add('done'); chargeBtn.textContent = 'Nueva venta'; $('tStatus').textContent = 'Venta registrada · folio DEMO-0' + S.folio + ' · ' + S.pay; }
    syncBadges();
  }
  function renderPOS() { renderCats(); keepFocus(catalog, renderCatalog); renderTicket(); }
  function addProd(id) {
    if (S.sale !== 'idle') return;
    var c = S.cart.filter(function (x) { return x.id === id; })[0];
    if (c) c.q++; else S.cart.push({ id: id, q: 1 });
    renderTicket();
    var b = catalog.querySelector('[data-add="' + id + '"]');
    if (b && motionOK()) { b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); }
  }
  function changeQty(id, d) {
    if (S.sale !== 'idle') return;
    var c = S.cart.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    c.q += d; if (c.q <= 0) S.cart = S.cart.filter(function (x) { return x.id !== id; });
    renderTicket();
  }
  function setPay(p) { if (S.sale !== 'idle') return; S.pay = p; renderTicket(); }
  var saleTimer = 0;
  function charge() {
    if (S.sale === 'done') { S.cart = []; S.sale = 'idle'; prevLines = {}; renderPOS(); return; }
    if (S.sale !== 'idle' || !S.cart.length) return;
    S.sale = 'busy'; renderTicket();
    clearTimeout(saleTimer);
    saleTimer = setTimeout(function () {
      if (S.sale !== 'busy') return;
      S.sale = 'done'; S.folio++;
      var t = totals(), id = 'MOV-' + (S.nextMov++);
      S.movs.push({ id: id, tp: 'Venta POS', who: 'Caja demo', amt: t.total, st: 'p' });
      addLog('Caja demo registró ' + id + ' · ' + money(t.total));
      renderTicket(); renderADM(id);
    }, 900);
  }
  catsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; S.cat = b.getAttribute('data-cat'); keepFocus(catsEl, renderCats); keepFocus(catalog, renderCatalog); });
  catalog.addEventListener('click', function (e) { var b = e.target.closest('[data-add]'); if (b) addProd(b.getAttribute('data-add')); });
  tLines.addEventListener('click', function (e) { var b = e.target.closest('[data-inc],[data-dec]'); if (!b) return; if (b.hasAttribute('data-inc')) changeQty(b.getAttribute('data-inc'), 1); else changeQty(b.getAttribute('data-dec'), -1); });
  payGroup.addEventListener('click', function (e) { var b = e.target.closest('[data-pay]'); if (b) setPay(b.getAttribute('data-pay')); });
  payGroup.addEventListener('keydown', function (e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || S.sale !== 'idle') return;
    e.preventDefault();
    var direction = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
    var next = PAYS[(PAYS.indexOf(S.pay) + direction + PAYS.length) % PAYS.length];
    setPay(next);
    payGroup.querySelector('[aria-checked="true"]')?.focus();
  });
  chargeBtn.addEventListener('click', charge);

  /* ----- REPORTS ----- */
  var periodsEl = $('repPeriods'), bars = $('bars'), gridl = $('gridl');
  function niceMax(v) { var p = Math.pow(10, Math.floor(Math.log10(v))); return Math.ceil(v / p * 2) / 2 * p; }
  function bestIdx() { var d = REP[S.period]; return d.sales.indexOf(Math.max.apply(null, d.sales)); }
  function renderREP(animateIn) {
    var d = REP[S.period], total = sum(d.sales), tk = sum(d.tickets), bi = bestIdx(), max = niceMax(Math.max.apply(null, d.sales));
    keepFocus(periodsEl, function () {
      periodsEl.innerHTML = ['week', 'month', 'quarter'].map(function (k) { return '<button type="button" data-period="' + k + '" aria-pressed="' + (S.period === k) + '">' + REP[k].name + '</button>'; }).join('');
    });
    $('repKpis').innerHTML =
      '<div class="rk"><span>Ventas</span><b>' + money0(total) + '</b><small>+' + d.growth.toFixed(1) + '% vs. periodo anterior</small></div>' +
      '<div class="rk"><span>Tickets</span><b>' + tk.toLocaleString('es-MX') + '</b><small>' + d.labels.length + ' cortes</small></div>' +
      '<div class="rk"><span>Ticket promedio</span><b>' + money(total / tk) + '</b><small>' + d.best + ': ' + d.labels[bi] + '</small></div>';
    $('chartUnit').textContent = d.unit;
    gridl.innerHTML = [0, .5, 1].map(function (f) { return '<div style="bottom:' + (f * 100) + '%"><span>' + moneyK(max * f) + '</span></div>'; }).join('');
    var same = bars.children.length === d.sales.length;
    if (!same) bars.innerHTML = d.sales.map(function () { return '<div class="bar" role="img"><div class="col"><div class="fill"></div><span class="v"></span></div><span class="lb"></span></div>'; }).join('');
    Array.prototype.forEach.call(bars.children, function (b, i) {
      b.querySelector('.lb').textContent = d.labels[i];
      b.querySelector('.v').textContent = moneyK(d.sales[i]);
      b.classList.toggle('best', i === bi); b.classList.remove('hl');
      b.setAttribute('aria-label', d.labels[i] + ': ' + money0(d.sales[i]));
    });
    function apply() { Array.prototype.forEach.call(bars.children, function (b, i) { b.style.setProperty('--h', (d.sales[i] / max).toFixed(3)); }); }
    if ((!same || animateIn) && motionOK()) {
      Array.prototype.forEach.call(bars.children, function (b) { b.style.setProperty('--h', 0); });
      requestAnimationFrame(function () { requestAnimationFrame(apply); });
    } else apply();
    var donut = $('donut');
    donut.style.setProperty('--d1', d.mix[0]); donut.style.setProperty('--d2', d.mix[1]);
    donut.setAttribute('role', 'img');
    donut.setAttribute('aria-label', 'Efectivo ' + d.mix[0] + '%, tarjeta ' + d.mix[1] + '%, transferencia ' + d.mix[2] + '%');
    $('donutCenter').innerHTML = tk.toLocaleString('es-MX') + '<small>tickets</small>';
    var cols = ['#2456C8', '#7FA8F2', '#C9DAF7'];
    $('legend').innerHTML = PAYS.map(function (p, i) { return '<li><i style="background:' + cols[i] + '"></i><span>' + p + '</span><b>' + d.mix[i] + '%</b></li>'; }).join('');
  }
  function setPeriod(k) { S.period = k; renderREP(false); }
  function hlBar(i) { Array.prototype.forEach.call(bars.children, function (b, j) { b.classList.toggle('hl', j === i); }); }
  periodsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-period]'); if (b) setPeriod(b.getAttribute('data-period')); });
  bars.addEventListener('pointerover', function (e) { var b = e.target.closest('.bar'); if (b) hlBar(Array.prototype.indexOf.call(bars.children, b)); });
  bars.addEventListener('pointerleave', function () { hlBar(-1); });

  /* ----- ADMIN ----- */
  var filtersEl = $('admFilters'), movBody = $('movBody'), narrow = window.matchMedia('(max-width: 759px)');
  function renderADM(flashId) {
    var counts = { all: S.movs.length, p: 0, r: 0, a: 0, x: 0 };
    S.movs.forEach(function (m) { counts[m.st]++; });
    keepFocus(filtersEl, function () {
      filtersEl.innerHTML = [['all', 'Todos'], ['p', 'Pendiente'], ['r', 'En revisión'], ['a', 'Aprobado'], ['x', 'Rechazado']].map(function (f) { return '<button type="button" class="chip-btn" data-f="' + f[0] + '" aria-pressed="' + (S.filter === f[0]) + '">' + f[1] + ' <em>' + counts[f[0]] + '</em></button>'; }).join('');
    });
    var list = S.movs.filter(function (m) { return S.filter === 'all' || m.st === S.filter; }).slice().reverse();
    var cap = narrow.matches ? 3 : 6, shownL = list.slice(0, cap);
    keepFocus(movBody, function () {
      movBody.innerHTML = (shownL.length ? shownL.map(function (m) {
        var acts = m.st === 'p' ? '<button type="button" class="rv" data-act="review:' + m.id + '">Revisar</button>'
          : m.st === 'r' ? '<button type="button" class="ok" data-act="approve:' + m.id + '">Aprobar</button><button type="button" class="no" data-act="reject:' + m.id + '">Rechazar</button>'
          : '<span class="closed">Cerrado</span>';
        return '<div class="mov-row' + (m.id === flashId ? ' flash' : '') + '" role="row" data-key="' + m.id + '"><span class="fol" role="cell">' + m.id + '</span><span class="tp" role="cell">' + m.tp + '</span><span class="who" role="cell">' + m.who + '</span><span class="amt" role="cell">' + signed(m.amt) + '</span><span class="stc" role="cell"><span class="st ' + ST[m.st][1] + '">' + ST[m.st][0] + '</span></span><span class="acts" role="cell">' + acts + '</span></div>';
      }).join('') : '<div class="mov-empty">No hay movimientos con este estado.</div>') +
      '<div class="mov-more">' + list.length + ' movimiento' + (list.length === 1 ? '' : 's') + (list.length > cap ? ' · mostrando los ' + cap + ' más recientes' : '') + '</div>';
    });
    var inRev = S.movs.filter(function (m) { return m.st === 'p' || m.st === 'r'; });
    $('admKpis').innerHTML = kpi('Pendientes', String(counts.p)) + kpi('En revisión', String(counts.r)) + kpi('Monto por revisar', money0(sum(inRev.map(function (m) { return Math.abs(m.amt); }))));
    $('logList').innerHTML = S.log.slice(0, 6).map(function (l) { return '<li' + (l.fresh ? ' class="new"' : '') + '><time>' + l.t + '</time><span>' + l.m + '</span></li>'; }).join('');
    S.log.forEach(function (l) { l.fresh = false; });
  }
  function movById(id) { return S.movs.filter(function (m) { return m.id === id; })[0]; }
  function setStatus(id, st, verb) { var m = movById(id); if (!m) return; m.st = st; addLog('Admin ' + verb + ' ' + id); renderADM(id); }
  function setFilter(f) { S.filter = f; renderADM(); }
  filtersEl.addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) setFilter(b.getAttribute('data-f')); });
  movBody.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var p = b.getAttribute('data-act').split(':');
    if (p[0] === 'review') setStatus(p[1], 'r', 'inició revisión de');
    if (p[0] === 'approve') setStatus(p[1], 'a', 'aprobó');
    if (p[0] === 'reject') setStatus(p[1], 'x', 'rechazó');
  });
  narrow.addEventListener('change', function () { renderADM(); });

  function renderAll() { renderCRM(); prevLines = {}; renderPOS(); renderREP(false); renderADM(); }
  function resetAll() { clearTimeout(saleTimer); S = initialState(); renderAll(); }

  /* ----- Tabs (roving tabindex, automatic activation) ----- */
  var tabList = $('appTabs'), ind = $('tabInd');
  function placeInd() { var t = tabs[current]; ind.style.width = t.offsetWidth + 'px'; ind.style.height = t.offsetHeight + 'px'; ind.style.transform = 'translate(' + t.offsetLeft + 'px,' + t.offsetTop + 'px)'; }
  function activate(m, opts) {
    opts = opts || {};
    if (m !== current) {
      MODS.forEach(function (k) {
        var on = k === m;
        tabs[k].setAttribute('aria-selected', String(on)); tabs[k].tabIndex = on ? 0 : -1;
        views[k].classList.toggle('is-active', on);
        if (on) views[k].removeAttribute('inert'); else views[k].setAttribute('inert', '');
      });
      current = m;
      if (m === 'rep') renderREP(true);
    }
    placeInd();
    if (tabList.scrollWidth > tabList.clientWidth) {
      var t = tabs[m], target = t.offsetLeft - (tabList.clientWidth - t.offsetWidth) / 2;
      tabList.scrollTo({ left: Math.max(0, target), behavior: motionOK() ? 'smooth' : 'auto' });
    }
    if (opts.focus) tabs[m].focus({ preventScroll: true });
  }
  tabList.addEventListener('click', function (e) { var t = e.target.closest('[role="tab"]'); if (t) activate(t.dataset.mod); });
  tabList.addEventListener('keydown', function (e) {
    var ft = e.target.closest('[role="tab"]');
    var i = MODS.indexOf(ft ? ft.dataset.mod : current), n = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = MODS[(i + 1) % 4];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = MODS[(i + 3) % 4];
    else if (e.key === 'Home') n = MODS[0];
    else if (e.key === 'End') n = MODS[3];
    if (n) { e.preventDefault(); activate(n, { focus: true }); }
  });

  /* ----- Autoplay: CRM → POS → Reports → Admin → CRM ----- */
  var autoBtn = $('appAuto'), prog = $('appProg');
  var auto = motionOK(), appVisible = false, vt = 0, stepI = 0;
  var DWELL = { crm: 10000, pos: 11500, rep: 10000, adm: 11500 };
  var SCRIPTS = {
    crm: [[900, function () { spotLead('L4'); }], [2000, function () { advance('L4', true); }], [4100, function () { spotLead('L2'); }], [5000, function () { advance('L2', true); }], [7000, function () { spotLead('L3'); }], [7900, function () { advance('L3', true); }]],
    pos: [[900, function () { addProd('P2'); }], [2000, function () { addProd('P4'); }], [3100, function () { addProd('P2'); }], [4300, function () { addProd('P5'); }], [5600, function () { setPay('Efectivo'); }], [6900, function () { charge(); }]],
    rep: [[1300, function () { hlBar(bestIdx()); }], [3300, function () { setPeriod('month'); }], [4900, function () { hlBar(bestIdx()); }], [6500, function () { setPeriod('quarter'); }], [8100, function () { hlBar(bestIdx()); }]],
    adm: [[1000, function () { setFilter('p'); }], [2400, function () { var p = S.movs.filter(function (m) { return m.st === 'p'; }); S.autoTarget = p.length ? p[p.length - 1].id : null; if (S.autoTarget) setStatus(S.autoTarget, 'r', 'inició revisión de'); }], [3900, function () { setFilter('r'); }], [5300, function () { if (S.autoTarget) setStatus(S.autoTarget, 'a', 'aprobó'); }], [6800, function () { if (movById('MOV-1043') && movById('MOV-1043').st === 'r') setStatus('MOV-1043', 'a', 'aprobó'); }], [8300, function () { setFilter('all'); }]]
  };
  function setProgress(p) { prog.style.transform = 'scaleX(' + Math.max(0, Math.min(1, p)).toFixed(3) + ')'; }
  /* Tour state. The tour is ON unless the visitor paused it with its own control (sticky) or interacted
     with the simulator (released once the section leaves the viewport, so the next visit tours again).
     It only *runs* while ON, visible, the tab is visible, motion is allowed and keyboard focus is not inside.
     Scrolling the page never counts as interaction: only clicks/taps that activate a control (a click is not
     fired after a scroll gesture) and keyboard activation do. Hovering does not pause it. */
  var pausedByUser = false, interacted = false, focusInside = false;
  function tourOn() { return motionOK() && !pausedByUser && !interacted; }
  function tourState() {
    if (!motionOK()) return 'reduced';
    if (pausedByUser) return 'paused-user';
    if (interacted) return 'paused-interaction';
    if (!appVisible) return 'paused-offscreen';
    if (document.hidden) return 'paused-hidden';
    if (focusInside) return 'paused-focus';
    return 'running';
  }
  function updateAutoBtn() {
    auto = tourOn();
    autoBtn.setAttribute('aria-pressed', String(auto));
    autoBtn.disabled = !motionOK();
    autoBtn.querySelector('.ap-txt').textContent = !motionOK() ? 'Recorrido desactivado' : auto ? 'Recorrido automático' : 'Reanudar recorrido';
    autoBtn.setAttribute('aria-label', !motionOK() ? 'Recorrido automático desactivado por movimiento reducido' : auto ? 'Pausar recorrido automático' : 'Reanudar recorrido automático');
    app.setAttribute('data-autoplay', auto ? 'on' : 'off');
    if (!auto) setProgress(0);
    syncAutoTimer();
  }
  function goAuto(m) { activate(m); vt = 0; stepI = 0; setProgress(0); }
  function clearSpots() { kanban.querySelectorAll('.spot').forEach(function (n) { n.classList.remove('spot'); }); hlBar(-1); }
  // The visitor chose something: keep their tab and data; the tour stands by until the section is left.
  function takeover() { if (interacted || pausedByUser) return; interacted = true; clearSpots(); updateAutoBtn(); }
  // Resume from where the visitor is: the current module gets a full dwell before moving on, and its scripted
  // steps are skipped so nothing the visitor changed is replayed or overwritten.
  function resumeHere() { vt = 0; stepI = (SCRIPTS[current] || []).length; setProgress(0); }
  function startAuto() { if (!motionOK()) return; pausedByUser = false; interacted = false; resetAll(); vt = 0; stepI = 0; updateAutoBtn(); }
  app.addEventListener('click', function (e) { if (e.target.closest('#appAuto')) return; if (e.target.closest('button, [role="tab"], [role="radio"]')) takeover(); }, true);
  // Keyboard activation inside the simulator is a selection; plain Tab navigation only holds the tour while
  // focus stays inside (focusin/focusout), so keyboard users are never interrupted mid-reading.
  app.addEventListener('keydown', function (e) { if (e.target.closest('#appAuto')) return; if (['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(e.key) > -1) takeover(); }, true);
  // Only keyboard focus holds it: a tap or click also focuses the control, which must not freeze the tour.
  function keyboardFocus(el) { try { return el.matches(':focus-visible'); } catch (err) { return false; } }
  app.addEventListener('focusin', function (e) { var was = focusInside; focusInside = !e.target.closest('#appAuto') && keyboardFocus(e.target); if (was !== focusInside) syncAutoTimer(); });
  app.addEventListener('focusout', function (e) { if (!app.contains(e.relatedTarget)) { focusInside = false; syncAutoTimer(); } });
  autoBtn.addEventListener('click', function () {
    if (auto) { pausedByUser = true; updateAutoBtn(); }
    else if (interacted && !pausedByUser) { interacted = false; resumeHere(); updateAutoBtn(); }
    else startAuto();
  });
  $('appReset').addEventListener('click', function () { resetAll(); });
  var autoTimer = null;
  function tickAuto() {
    if (!bizReady) return;
    vt += 100;
    var sc = SCRIPTS[current];
    while (stepI < sc.length && vt >= sc[stepI][0]) { sc[stepI][1](); stepI++; }
    setProgress(vt / DWELL[current]);
    if (vt >= DWELL[current]) { var nx = MODS[(MODS.indexOf(current) + 1) % MODS.length]; if (nx === 'crm') resetAll(); goAuto(nx); }
  }
  function syncAutoTimer() {
    var shouldRun = tourState() === 'running';
    app.setAttribute('data-autoplay-state', tourState());
    if (shouldRun && !autoTimer) autoTimer = setInterval(tickAuto, 100);
    if (!shouldRun && autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  }
  if ('IntersectionObserver' in window) {
    // Runs while at least 30% of the simulator is on screen (capped by the viewport for a tall phone layout).
    var visIO = new IntersectionObserver(function (e) {
      var en = e[0], vh = window.innerHeight || document.documentElement.clientHeight;
      var need = Math.min(.3, .3 * vh / Math.max(1, en.boundingClientRect.height));
      appVisible = en.isIntersecting && en.intersectionRatio >= need - .001;
      app.setAttribute('data-visible', appVisible ? 'yes' : 'no');
      // Leaving the section completely ends an interaction hold: the next visit tours again from the
      // module on screen (an explicit pause with the tour's own control is kept).
      if (!en.isIntersecting && interacted && !pausedByUser) { interacted = false; resumeHere(); updateAutoBtn(); }
      syncAutoTimer();
    }, { threshold: [0, .05, .1, .15, .2, .25, .3] });
    visIO.observe(app);
    new IntersectionObserver(function (e) { document.body.classList.toggle('show-focus', e[0].isIntersecting); }, { threshold: .25 }).observe(biz);
  } else {
    pausedByUser = true;
  }
  document.addEventListener('motionchange', function () { updateAutoBtn(); orsRun(); });
  document.addEventListener('visibilitychange', function () { orsRun(); syncAutoTimer(); });

  /* ----- Portrait parallax (translation only, the photo is never rotated or scaled) ----- */
  var stageB = $('stageB');
  if (stageB) {
    stageB.addEventListener('pointermove', function (e) {
      if (!motionOK() || !fine.matches) return;
      var r = stageB.getBoundingClientRect();
      stageB.style.setProperty('--px', (((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
      stageB.style.setProperty('--py', (((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
    });
    stageB.addEventListener('pointerleave', function () { stageB.style.setProperty('--px', 0); stageB.style.setProperty('--py', 0); });
  }


  /* ----- Height lock: the views box never shrinks while the page is read (no layout shift below) ----- */
  var viewsBox = document.querySelector('.app-views'), maxH = 0;
  function lockHeight() { var h = viewsBox.offsetHeight; if (h > maxH) { maxH = h; viewsBox.style.minHeight = maxH + 'px'; } }
  function resetLock() { maxH = 0; viewsBox.style.minHeight = ''; lockHeight(); }
  var heightRO = 'ResizeObserver' in window ? new ResizeObserver(function () {
    if (heightFrame) cancelAnimationFrame(heightFrame);
    heightFrame = requestAnimationFrame(function () { heightFrame = 0; lockHeight(); });
  }) : null, heightFrame = 0;

  /* ----- Pause CSS animations of sections that are offscreen ----- */
  if ('IntersectionObserver' in window) {
    var offIO = new IntersectionObserver(function (entries) { entries.forEach(function (en) { en.target.classList.toggle('is-off', !en.isIntersecting); }); }, { rootMargin: '120px 0px' });
    document.querySelectorAll('main > section, main > .wrap[aria-hidden="true"]').forEach(function (s) { offIO.observe(s); });
  }

  /* ----- Init: the simulator renders shortly before it approaches the viewport ----- */
  var bizReady = false;
  function initShowcase() {
    if (bizReady) return;
    bizReady = true;
    renderAll();
    placeInd(); resetLock();
    if (heightRO) heightRO.observe(viewsBox);
    app.removeAttribute('aria-busy');
    syncAutoTimer();
  }
  updateAutoBtn();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); initShowcase(); } }, { rootMargin: '900px 0px' }).observe(app);
  } else { initShowcase(); }
  function layout() { if (orsReady) buildLinks(); if (bizReady) { placeInd(); resetLock(); } }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(layout, 160); });
})();
