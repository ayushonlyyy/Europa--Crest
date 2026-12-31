/* Europa Crest — client behaviour. Server data arrives via window.__EC. */
(function () {
  'use strict';
  var D = window.__EC || { items: [], email: '' }, EC = window.EC = window.EC || {}, html = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del: function (k) { try { localStorage.removeItem(k); } catch (e) {} } };
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var emit = function (n, d) { if (EC.emit) EC.emit(n, d); };
  var NS = 'http://www.w3.org/2000/svg';

  if (store.get('ec-calm') === '1') html.classList.add('calm');

  /* old #/page links */
  if (location.hash.indexOf('#/') === 0) { var hh = location.hash.slice(1); location.replace(hh === '/' ? '/' : hh); }

  /* ---------- sliding glass indicator in nav + dock ---------- */
  $$('.links').forEach(function (nav) {
    var bg = document.createElement('span'); bg.className = 'pillbg'; nav.prepend(bg);
    var cur = $('a[aria-current=page]', nav);
    function to(a, instant) {
      if (!a) { bg.style.opacity = 0; return; }
      if (instant) bg.style.transition = 'none';
      bg.style.width = a.offsetWidth + 'px'; bg.style.transform = 'translateX(' + a.offsetLeft + 'px)'; bg.style.opacity = 1;
      if (instant) { bg.offsetWidth; bg.style.transition = ''; }
    }
    $$('a', nav).forEach(function (a) { a.addEventListener('pointerenter', function () { to(a); }); a.addEventListener('focus', function () { to(a); }); });
    nav.addEventListener('pointerleave', function () { to(cur); });
    nav.addEventListener('focusout', function () { to(cur); });
    var place = function () { if (nav.offsetWidth) to(cur, true); };
    place(); addEventListener('resize', place); if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  });

  /* ---------- reveal on scroll (staggered) ---------- */
  html.classList.add('js');
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .12, rootMargin: '0px 0px -6% 0px' }) : null;
  $$('main [data-r]').forEach(function (el, i) {
    if (!el.style.getPropertyValue('--i')) { var sib = $$('[data-r]', el.parentElement).filter(function (x) { return x.parentElement === el.parentElement; }); el.style.setProperty('--i', Math.max(0, sib.indexOf(el))); }
    if (io) io.observe(el); else el.classList.add('in');
  });

  /* ---------- pointer light, tilt ---------- */
  if (fine && !reduced) {
    var spot = null, spx = 0, spy = 0, spq = false;
    document.addEventListener('pointermove', function (e) {
      var g = e.target.closest && e.target.closest('.tile,.pc,.val,.person,.fact'); if (!g) return;
      spot = g; spx = e.clientX; spy = e.clientY;
      if (!spq) { spq = true; requestAnimationFrame(function () { spq = false; var r = spot.getBoundingClientRect(); spot.style.setProperty('--mx', (spx - r.left) + 'px'); spot.style.setProperty('--my', (spy - r.top) + 'px'); }); }
    }, { passive: true });
    $$('.tilt').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.classList.add('hov'); el.style.transform = 'perspective(1000px) rotateX(' + (-y * 7).toFixed(2) + 'deg) rotateY(' + (x * 9).toFixed(2) + 'deg) translateZ(0) scale(1.012)';
      });
      el.addEventListener('pointerleave', function () { el.classList.remove('hov'); el.style.transform = ''; });
      el.addEventListener('pointerenter', function () { var r = el.getBoundingClientRect(); emit('look', { point: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, ms: 1600 }); });
    });
    $$('.btn:not(:disabled)').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.left - r.width / 2) * .12).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * .22).toFixed(1) + 'px'; });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  }

  var stg = $('.stage'); if (stg && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { stg.classList.toggle('off', !es[0].isIntersecting); }).observe(stg);

  /* ---------- scroll progress + mission words ---------- */
  var bar = $('.progress'), words = $$('.mission .w'), tick = false, docH = 0;
  function measure() { docH = html.scrollHeight - innerHeight; }
  measure(); addEventListener('resize', measure); addEventListener('load', measure); if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  function onScroll() {
    tick = false; if (bar) bar.style.transform = 'scaleX(' + (docH > 0 ? Math.min(1, scrollY / docH) : 0).toFixed(4) + ')';
    if (words.length) { var m = words[0].parentElement.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .78 - m.top) / (m.height + innerHeight * .2))), n = Math.round(p * words.length); words.forEach(function (w, i) { w.classList.toggle('on', i < n); }); }
  }
  addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll();

  /* ---------- command palette ---------- */
  var pal = $('#pal'), pi = $('#pi'), pl = $('#pl'), sel = 0, cur = [];
  var ACTIONS = [
    ['Copy email address', 'copy', 'Action'],
    ['Companion: ' + (store.get('ec-bot') === 'off' ? 'turn on' : 'turn off'), 'bot', 'Action'],
    ['Reduce motion: ' + (html.classList.contains('calm') ? 'turn off' : 'turn on'), 'calm', 'Action'],
    ['Poke Marie', 'poke', 'Action']
  ];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function refreshActions() { ACTIONS[1][0] = 'Companion: ' + (EC.botOn && EC.botOn() ? 'turn off' : 'turn on'); ACTIONS[2][0] = 'Reduce motion: ' + (html.classList.contains('calm') ? 'turn off' : 'turn on'); }
  function draw() {
    var q = pi.value.toLowerCase().trim();
    cur = D.items.map(function (i) { return { t: i[0], v: i[1], k: i[2], link: true }; }).concat(ACTIONS.map(function (a) { return { t: a[0], v: a[1], k: a[2] }; }))
      .filter(function (i) { return i.t.toLowerCase().indexOf(q) > -1; });
    sel = Math.min(sel, Math.max(cur.length - 1, 0));
    pl.innerHTML = cur.map(function (i, n) {
      var inner = esc(i.t) + '<small>' + i.k + '</small>';
      return '<li role="presentation">' + (i.link ? '<a role="option" href="' + esc(i.v) + '" aria-selected="' + (n === sel) + '">' + inner + '</a>' : '<button type="button" role="option" data-a="' + i.v + '" aria-selected="' + (n === sel) + '">' + inner + '</button>') + '</li>';
    }).join('') || '<li class="note" style="padding:14px">No results</li>';
    var s = $('[aria-selected=true]', pl); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
  }
  function act(a) {
    if (a === 'copy') copy(D.email, 'email');
    else if (a === 'bot') EC.setBot(!(EC.botOn && EC.botOn()));
    else if (a === 'calm') { var on = html.classList.toggle('calm'); store.set('ec-calm', on ? '1' : '0'); }
    else if (a === 'poke') { setTimeout(function () { EC.poke && EC.poke(); }, 250); }
    pal.close();
  }
  function openPal() { if (!pal || pal.open) return; refreshActions(); pi.value = ''; sel = 0; draw(); pal.showModal(); pi.focus(); emit('palette'); }
  function copy(text, what) {
    var done = function () { emit('copied', { what: what }); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
    else { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) {} t.remove(); }
  }
  if (pal) {
    $$('[data-k]').forEach(function (b) { if (b.tagName === 'BUTTON' && !b.form) b.addEventListener('click', openPal); });
    addEventListener('keydown', function (e) {
      var t = e.target.tagName;
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && t !== 'INPUT' && t !== 'TEXTAREA' && t !== 'SELECT' && !pal.open)) { e.preventDefault(); pal.open ? pal.close() : openPal(); }
    });
    pi.addEventListener('input', function () { sel = 0; draw(); });
    pi.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, cur.length - 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); }
      else if (e.key === 'Enter' && cur[sel]) { e.preventDefault(); cur[sel].link ? (location.href = cur[sel].v) : act(cur[sel].v); }
    });
    pl.addEventListener('click', function (e) { var b = e.target.closest('button[data-a]'); if (b) act(b.dataset.a); });
    pl.addEventListener('pointermove', function (e) { var o = e.target.closest('[role=option]'); if (!o) return; var n = $$('[role=option]', pl).indexOf(o); if (n !== sel && n > -1) { sel = n; $$('[role=option]', pl).forEach(function (x, i) { x.setAttribute('aria-selected', i === n); }); } });
    pal.addEventListener('click', function (e) { if (e.target === pal) pal.close(); });
  }

  /* copy buttons */
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]'); if (!c) return;
    copy(c.dataset.copy === 'url' ? location.href : c.dataset.copy, c.dataset.what || 'link');
  });

  /* ---------- live status + real latency history ---------- */
  var HK = 'ec-hist-', MAXH = 48;
  function history(slug) { try { return JSON.parse(store.get(HK + slug) || '[]'); } catch (e) { return []; } }
  function record(slug, o) {
    if (!o || !o.t || o.s === 'unknown') return history(slug);
    var h = history(slug); if (!h.length || h[h.length - 1].t !== o.t) { h.push({ t: o.t, s: o.s, ms: o.ms || 0 }); h = h.slice(-MAXH); store.set(HK + slug, JSON.stringify(h)); }
    return h;
  }
  function el(tag, attrs, parent) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
  function fmtT(t) { var d = new Date(t); return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

  function chart(box, h) {
    box.innerHTML = '';
    var pts = h.filter(function (x) { return x.s === 'up' && x.ms; });
    if (pts.length < 2) { box.innerHTML = '<div class="empty">' + (h.length ? 'Need one more visit to draw a line.' : 'No readings on this device yet.') + '</div>'; return; }
    var W = 600, H = 120, pad = 10, max = Math.max.apply(null, pts.map(function (p) { return p.ms; })) * 1.15, min = 0;
    var x = function (i) { return pad + (W - pad * 2) * i / (h.length - 1); }, y = function (ms) { return H - pad - (H - pad * 2) * (ms - min) / (max - min); };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' }), defs = el('defs', {}, svg);
    var g = el('linearGradient', { id: 'ga' + box.dataset.slug, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); el('stop', { offset: 0, 'stop-color': '#E4D5C4', 'stop-opacity': .45 }, g); el('stop', { offset: 1, 'stop-color': '#E4D5C4', 'stop-opacity': 0 }, g);
    var d = '', area = '', seg = [], segs = [];
    h.forEach(function (p, i) { if (p.s === 'up' && p.ms) seg.push(i); else if (seg.length) { segs.push(seg); seg = []; } }); if (seg.length) segs.push(seg);
    segs.forEach(function (s) {
      s.forEach(function (i, n) { d += (n ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(h[i].ms).toFixed(1) + ' '; });
      if (s.length > 1) area += 'M' + x(s[0]).toFixed(1) + ' ' + (H - pad) + ' ' + s.map(function (i) { return 'L' + x(i).toFixed(1) + ' ' + y(h[i].ms).toFixed(1); }).join(' ') + ' L' + x(s[s.length - 1]).toFixed(1) + ' ' + (H - pad) + ' Z ';
    });
    var last = h.length - 1;
    el('line', { x1: pad, x2: W - pad, y1: H - pad, y2: H - pad, stroke: 'rgba(255,255,255,.1)' }, svg);
    el('path', { d: area, fill: 'url(#ga' + box.dataset.slug + ')' }, svg);
    var line = el('path', { d: d, fill: 'none', stroke: '#E4D5C4', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, svg);
    if (!reduced && line.getTotalLength) { var L = line.getTotalLength(); line.style.strokeDasharray = L; line.style.strokeDashoffset = L; line.getBoundingClientRect(); line.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.16,1,.3,1)'; requestAnimationFrame(function () { line.style.strokeDashoffset = 0; }); }
    h.forEach(function (p, i) { if (p.s === 'down') el('line', { x1: x(i), x2: x(i), y1: pad, y2: H - pad, stroke: '#FF7A85', 'stroke-opacity': .55, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }, svg); });
    var rule = el('line', { y1: pad, y2: H - pad, stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1, opacity: 0, 'vector-effect': 'non-scaling-stroke' }, svg);
    box.appendChild(svg); var tip = document.createElement('div'); tip.className = 'tip'; box.appendChild(tip);
    var dot = document.createElement('i'); dot.style.cssText = 'position:absolute;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(228,213,196,.4);transform:translate(-50%,-50%);pointer-events:none;opacity:0;transition:opacity .15s,left .12s,top .12s'; box.appendChild(dot);
    function move(e) {
      var r = box.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), i = Math.round(f * last), p = h[i], px = x(i) / W * r.width;
      rule.setAttribute('x1', x(i)); rule.setAttribute('x2', x(i)); rule.setAttribute('opacity', 1);
      tip.textContent = (p.s === 'up' ? p.ms + ' ms' : 'Offline') + ' · ' + fmtT(p.t); tip.style.left = Math.min(r.width - 70, Math.max(70, px)) + 'px'; tip.classList.add('on');
      if (p.s === 'up' && p.ms) { dot.style.left = px + 'px'; dot.style.top = (y(p.ms) / H * r.height) + 'px'; dot.style.opacity = 1; } else dot.style.opacity = 0;
    }
    box.onpointermove = move; box.onpointerdown = move; box.onpointerleave = function () { tip.classList.remove('on'); dot.style.opacity = 0; rule.setAttribute('opacity', 0); };
  }
  function stats(slug, h) {
    var root = $('[data-stats="' + slug + '"]'); if (!root) return;
    var up = h.filter(function (x) { return x.s === 'up' && x.ms; }).map(function (x) { return x.ms; }).sort(function (a, b) { return a - b; });
    var set = function (k, v) { var n = $('[data-v=' + k + ']', root); if (n) n.textContent = v; };
    set('now', h.length && h[h.length - 1].s === 'up' ? h[h.length - 1].ms + ' ms' : '—');
    set('med', up.length ? up[Math.floor(up.length / 2)] + ' ms' : '—');
    set('up', h.length ? Math.round(h.filter(function (x) { return x.s === 'up'; }).length / h.length * 100) + '%' : '—');
    set('n', h.length);
  }
  var names = D.names || {};
  function loadStatus() {
    return fetch('/api/status?detail=1').then(function (r) { return r.json(); }).then(function (s) {
      $$('.pill[data-slug]').forEach(function (p) {
        var o = s[p.dataset.slug]; if (!o) return; p.dataset.s = o.s;
        p.lastChild.textContent = o.s === 'up' ? (o.ms ? 'Online · ' + o.ms + ' ms' : 'Online') : o.s === 'down' ? 'Offline' : 'Status unknown';
      });
      Object.keys(s).forEach(function (slug) {
        var h = record(slug, s[slug]); stats(slug, h);
        var box = $('[data-chart="' + slug + '"]'); if (box) chart(box, h);
        var note = $('[data-note="' + slug + '"]'); if (note && s[slug].s === 'unknown') note.hidden = false;
      });
      var tot = Object.keys(s).filter(function (k) { return s[k].s !== 'unknown'; }).length, up = Object.keys(s).filter(function (k) { return s[k].s === 'up'; }).length;
      $$('[data-sum]').forEach(function (n) { n.textContent = tot ? up + ' / ' + tot : '0'; });
      emit('status', { states: Object.fromEntries(Object.entries(s).filter(function (x) { return x[1].s !== 'unknown'; })), names: names });
    }).catch(function () {});
  }
  if ($('.pill[data-slug]') || $('[data-chart]')) loadStatus();
  var rf = $('[data-refresh]'); if (rf) rf.addEventListener('click', function () { rf.disabled = true; emit('arrive', { path: '/status' }); loadStatus().then(function () { rf.disabled = false; }); });

  /* ---------- forms ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function confetti(x, y) {
    if (reduced || html.classList.contains('calm')) return;
    var c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:200'; var dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; document.body.appendChild(c); var g = c.getContext('2d'); g.scale(dpr, dpr);
    var cols = ['#E4D5C4', '#C7D8E8', '#C7D8E8', '#E4D5C4', '#e4d5c4', '#ffffff'], ps = [];
    for (var i = 0; i < 110; i++) { var a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9; ps.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, w: 4 + Math.random() * 5, h: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length], life: 1 }); }
    var t0 = performance.now();
    (function f(n) { g.clearRect(0, 0, innerWidth, innerHeight); var k = (n - t0) / 1700;
      ps.forEach(function (p) { p.vy += .32; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.globalAlpha = Math.max(0, 1 - k); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); });
      if (k < 1) requestAnimationFrame(f); else c.remove(); })(t0);
  }

  $$('form[data-k]').forEach(function (f) {
    var m = $('.msg', f), b = $('button[type=submit]', f), d = f.parentElement.querySelector('.done'), label = b.textContent, dr = $('.draft', f), K = 'ec-draft-' + f.dataset.k;
    var aside = f.closest('.formwrap') && $('[data-aside]', f.closest('.formwrap'));
    var req = []; $$('[required]', f).forEach(function (n) { var key = n.type === 'radio' ? n.name : n.name; if (!req.some(function (r) { return r.name === key; })) { var lab = n.type === 'radio' ? ($('legend', n.closest('fieldset')) || {}).textContent : (n.closest('label') ? n.closest('label').childNodes[0].textContent : key); req.push({ name: key, label: String(lab || key).trim() }); } });
    var half = false;
    function val(name) { var e = f.elements[name]; if (!e) return ''; if (e.length && e[0] && e[0].type === 'radio') { var c = Array.prototype.filter.call(e, function (r) { return r.checked; })[0]; return c ? c.value : ''; } return String(e.value || '').trim(); }
    function progress(silent) {
      var ok = req.filter(function (r) { var v = val(r.name); return r.name === 'email' ? EMAIL.test(v) : !!v; }), pct = req.length ? Math.round(ok.length / req.length * 100) : 0;
      if (aside) { $('.v', aside).style.strokeDashoffset = 314 * (1 - pct / 100); $('[data-pct]', aside).textContent = pct + '%'; $$('li', aside).forEach(function (li, i) { li.classList.toggle('ok', ok.indexOf(req[i]) > -1); }); }
      if (!silent) { emit('progress', { pct: pct, half: half }); if (pct >= 50) half = true; }
    }
    if (aside) {
      aside.hidden = false; $('.checks', aside).innerHTML = req.map(function (r) { return '<li>' + esc(r.label) + '</li>'; }).join('');
    }
    function ctUpdate() { $$('.ct', f).forEach(function (c) { c.textContent = c.previousElementSibling.value.length + ' / ' + c.dataset.max; }); }
    try { var sv = JSON.parse(store.get(K) || 'null'); if (sv) { Object.keys(sv).forEach(function (n) { var e = f.elements[n]; if (!e) return; if (e.length && e[0] && e[0].type === 'radio') Array.prototype.forEach.call(e, function (r) { r.checked = r.value === sv[n]; }); else e.value = sv[n]; }); dr.hidden = false; ctUpdate(); setTimeout(function () { emit('draft'); }, 1400); } } catch (x) {}
    progress(true);
    var tt = 0;
    f.addEventListener('input', function (e) {
      try { var o = Object.fromEntries(new FormData(f)); delete o.website; store.set(K, JSON.stringify(o)); dr.hidden = false; } catch (x) {}
      var t = e.target; if (t.dataset && t.dataset.bad !== undefined) delete t.dataset.bad;
      var now = Date.now(); if (now - tt > 180 && t.getBoundingClientRect) { tt = now; var r = t.getBoundingClientRect(); emit('type', { point: { x: r.left + Math.min(r.width - 24, 28 + (t.value || '').length * 8), y: r.top + Math.min(r.height / 2, 40) } }); }
      var ct = t.nextElementSibling; if (ct && ct.classList && ct.classList.contains('ct') && t.value.length > t.maxLength * .9) emit('nearlimit');
      ctUpdate(); progress();
    });
    f.addEventListener('focusin', function (e) { var t = e.target; if (t.getBoundingClientRect && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) { var r = t.getBoundingClientRect(); emit('focus', { point: { x: r.left + 40, y: r.top + r.height / 2 } }); } });
    f.addEventListener('focusout', function (e) { var t = e.target; if (t.type === 'email' && t.value && !EMAIL.test(t.value.trim())) { t.dataset.bad = ''; emit('invalid', { msg: 'That email does not look right.' }); } });
    var clr = $('[data-clear]', f); if (clr) clr.addEventListener('click', function () { f.reset(); store.del(K); dr.hidden = true; ctUpdate(); progress(true); });
    f.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.requestSubmit(); } });
    $('[data-again]', d).addEventListener('click', function () { d.hidden = true; f.hidden = false; if (aside) aside.hidden = false; f.querySelector('input:not(.hp)').focus(); progress(true); });
    f.addEventListener('submit', async function (e) {
      e.preventDefault(); b.disabled = true; b.textContent = 'Sending...'; m.className = 'msg'; m.textContent = ''; emit('submit:start');
      try {
        var r = await fetch('/api/' + f.dataset.k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) }), j = await r.json();
        if (r.ok) {
          f.reset(); store.del(K); dr.hidden = true; ctUpdate(); progress(true);
          $('.dt', d).textContent = f.dataset.ok; var ref = $('.ref', d); ref.innerHTML = '';
          if (j.ref) { var s = document.createElement('span'); s.textContent = 'Reference ' + j.ref; var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'btn g sm'; cb.textContent = 'Copy'; cb.dataset.copy = j.ref; cb.dataset.what = 'reference'; ref.appendChild(s); ref.appendChild(cb); }
          f.hidden = true; if (aside) aside.hidden = true; d.hidden = false; d.focus();
          var rr = d.getBoundingClientRect(); confetti(rr.left + rr.width / 2, rr.top + 40); emit('submit:ok', { ref: j.ref });
        } else { m.className = 'msg err'; m.textContent = j.error || 'Something went wrong. Please try again.'; emit('submit:err', { msg: j.error }); }
      } catch (x) { m.className = 'msg err'; m.textContent = 'Network problem. Check your connection and try again.'; emit('submit:err', { msg: 'Network problem. Check your connection.' }); }
      b.disabled = false; b.textContent = label;
    });
  });

  /* ---------- prefetch on intent ---------- */
  var seen = {};
  function prefetch(a) { if (!a || !a.href || a.origin !== location.origin || seen[a.href] || a.href === location.href) return; seen[a.href] = 1; var l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.href; document.head.appendChild(l); }
  document.addEventListener('pointerover', function (e) { prefetch(e.target.closest && e.target.closest('a')); }, { passive: true });
  document.addEventListener('touchstart', function (e) { prefetch(e.target.closest && e.target.closest('a')); }, { passive: true });

  /* ---------- companion hooks ---------- */
  EC.idle = function (p) {
    if (p === '/') return ['Psst. Press / to search.', 'Try the command palette: ⌘K.', 'Every service here is private by default.'];
    if (p === '/about') return ['Two people, one direction.'];
    if (p === '/projects') return ['Click a card for details and live status.'];
    if (p === '/status') return ['History is stored on this device only.'];
    return null;
  };
  var pn = location.pathname.replace(/\/$/, '') || '/';
  var go = function () { emit('arrive', { path: document.body.dataset.page || pn, name: document.body.dataset.proj }); };
  setTimeout(go, 350);
})();

/* ---------- 2026 redesign interactions ---------- */
(function () {
  var d = document, root = d.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var weak = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  var show = d.querySelector('.show');
  if (show) {
    var progress = function () { d.querySelector('.bar').style.setProperty('--p', Math.min(1, (show.scrollLeft + show.clientWidth) / show.scrollWidth)); };
    show.addEventListener('scroll', progress, { passive: true }); progress();
    d.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { show.scrollBy({ left: b.dataset.go * show.clientWidth * .8, behavior: calm ? 'auto' : 'smooth' }); }; });
  }
  if (calm || weak || root.classList.contains('lite')) return;
  var seen; try { seen = sessionStorage.getItem('ec-intro'); sessionStorage.setItem('ec-intro', '1'); } catch (e) {}
  if (!seen) {
    var el = d.createElement('div'); el.className = 'intro';
    el.innerHTML = '<img src="/brand/europa-crest-logo.jpg" alt=""><button class="btn g sm" type="button">Skip intro</button>';
    d.body.appendChild(el); el.lastChild.onclick = function () { el.remove(); };
    setTimeout(function () { el.remove(); }, 1500);
  }
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var cur = d.createElement('div'), gem = d.querySelector('.gem'), last; cur.className = 'cur'; d.body.appendChild(cur);
  addEventListener('pointermove', function (e) {
    cur.style.translate = e.clientX + 'px ' + e.clientY + 'px';
    var b = e.target.closest('a,button'); cur.classList.toggle('on', !!b);
    var m = e.target.closest('.btn');
    if (last && last !== m) { last.style.removeProperty('--tx'); last.style.removeProperty('--ty'); }
    if (m) { var r = m.getBoundingClientRect(); m.style.setProperty('--tx', (e.clientX - r.x - r.width / 2) * .12 + 'px'); m.style.setProperty('--ty', (e.clientY - r.y - r.height / 2) * .2 + 'px'); }
    last = m;
    if (gem) { gem.style.setProperty('--ry', (e.clientX / innerWidth - .5) * 22 + 'deg'); gem.style.setProperty('--rx', (.5 - e.clientY / innerHeight) * 16 + 'deg'); }
  }, { passive: true });
})();

['focusin','focusout'].forEach(function (e) { addEventListener(e, function (ev) { document.documentElement.classList.toggle('typing', e === 'focusin' && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)); }); });
