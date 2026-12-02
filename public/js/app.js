/* Europa Crest — site behaviour (no dependencies). Emits real app events to the companion. */
(function () {
  'use strict';
  var RM = matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var emit = function (type, o) { var d = o || {}; d.type = type; window.dispatchEvent(new CustomEvent('ec:event', { detail: d })); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }

  var DATA = {}; try { DATA = JSON.parse($('#ec-data').textContent); } catch (e) {}
  if (location.hash.indexOf('#/') === 0) { var h = location.hash.slice(1); location.replace(h === '/' ? '/' : h); }

  /* ---- scroll reveals ---- */
  var rv = $$('[data-r]');
  if ('IntersectionObserver' in window && !RM.matches) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    rv.forEach(function (n) { io.observe(n); });
  } else rv.forEach(function (n) { n.classList.add('in'); });

  /* ---- scroll-linked mission words ---- */
  var ms = $$('.mission .sw');
  if (ms.length && !RM.matches) {
    var mt = 0, mission = $('.mission');
    var upd = function () { mt = 0; var r = mission.getBoundingClientRect(), p = (innerHeight * .85 - r.top) / (r.height + innerHeight * .35); var k = Math.round(Math.max(0, Math.min(1, p)) * ms.length); ms.forEach(function (w, i) { w.classList.toggle('on', i < k); }); };
    addEventListener('scroll', function () { if (!mt) mt = requestAnimationFrame(upd); }, { passive: true }); upd();
  } else ms.forEach(function (w) { w.classList.add('on'); });

  /* ---- sliding nav indicator ---- */
  var links = $('.links'), ind = $('.nav-ind');
  if (links && ind) {
    var cur = $('a[aria-current=page]', links);
    var place = function (a) { if (!a) { ind.classList.remove('on'); return; } ind.style.width = a.offsetWidth + 'px'; ind.style.transform = 'translateX(' + a.offsetLeft + 'px)'; ind.classList.add('on'); };
    place(cur);
    $$('a', links).forEach(function (a) { a.addEventListener('pointerenter', function () { place(a); }); a.addEventListener('focus', function () { place(a); }); });
    links.addEventListener('pointerleave', function () { place(cur); });
    links.addEventListener('focusout', function () { place(cur); });
    addEventListener('resize', function () { place(cur); });
  }

  /* ---- tilt + glare, magnetic buttons ---- */
  if (!RM.matches && matchMedia('(hover:hover)').matches) {
    $$('.tilt').forEach(function (t) {
      t.addEventListener('pointermove', function (e) {
        var r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        t.style.transform = 'perspective(1000px) rotateY(' + ((x - .5) * 7) + 'deg) rotateX(' + ((.5 - y) * 6) + 'deg) translateZ(0)';
        t.style.setProperty('--mx', (x * 100) + '%'); t.style.setProperty('--my', (y * 100) + '%');
      });
      t.addEventListener('pointerleave', function () { t.style.transform = ''; });
    });
    $$('.btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.left - r.width / 2) * .12) + 'px ' + ((e.clientY - r.top - r.height / 2) * .22) + 'px'; });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  }

  /* ---- parallax on project detail image ---- */
  var pimg = $('.frame img');
  if (pimg && !RM.matches) {
    var pt = 0; addEventListener('scroll', function () { if (!pt) pt = requestAnimationFrame(function () { pt = 0; var r = pimg.parentNode.getBoundingClientRect(); pimg.style.transform = 'translateY(' + ((r.top + r.height / 2 - innerHeight / 2) * -.06) + 'px)'; }); }, { passive: true });
  }

  /* ---- command palette ---- */
  var pal = $('#pal'), pi = $('#pi'), pl = $('#pl'), sel = 0, curItems = [];
  var ACTIONS = [
    { t: 'Copy email address', k: 'Action', act: 'copy' },
    { t: 'Toggle companion', k: 'Action', act: 'bot' }
  ];
  function items() { return (DATA.items || []).map(function (i) { return { t: i[0], k: i[2], href: i[1] }; }).concat(ACTIONS); }
  function draw() {
    var q = pi.value.toLowerCase(); curItems = items().filter(function (i) { return i.t.toLowerCase().indexOf(q) > -1; });
    sel = Math.min(sel, Math.max(curItems.length - 1, 0)); pl.textContent = '';
    if (!curItems.length) { var li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No results'; pl.appendChild(li); return; }
    curItems.forEach(function (i, n) {
      var li = document.createElement('li'), a = document.createElement(i.href ? 'a' : 'button'), s = document.createElement('small');
      if (i.href) a.href = i.href; else a.type = 'button';
      a.setAttribute('aria-selected', n === sel); a.textContent = i.t; s.textContent = i.k; a.appendChild(s);
      if (!i.href) a.addEventListener('click', function () { run(i); });
      a.addEventListener('pointermove', function () { if (sel !== n) { sel = n; $$('#pl [aria-selected]').forEach(function (x, j) { x.setAttribute('aria-selected', j === n); }); } });
      li.appendChild(a); pl.appendChild(li);
    });
  }
  function copyEmail() {
    var m = DATA.email || ''; var ok = function () { emit('copy:ok'); };
    if (navigator.clipboard) navigator.clipboard.writeText(m).then(ok, function () {}); 
  }
  function run(i) {
    if (i.href) { location.href = i.href; return; }
    pal.close();
    if (i.act === 'copy') copyEmail();
    if (i.act === 'bot') { var on = store('ec-bot') !== 'off'; window.ECBot && window.ECBot.setEnabled(!on); }
  }
  function openPal() { if (pal.open) return; pi.value = ''; sel = 0; draw(); pal.showModal(); pi.focus(); emit('search:open'); }
  $$('[data-k]').forEach(function (b) { b.addEventListener('click', openPal); });
  addEventListener('keydown', function (e) {
    var t = e.target.tagName;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && t !== 'INPUT' && t !== 'TEXTAREA' && t !== 'SELECT')) { e.preventDefault(); openPal(); }
  });
  pi.addEventListener('input', function () { sel = 0; draw(); });
  pi.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, curItems.length - 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); }
    else if (e.key === 'Enter' && curItems[sel]) run(curItems[sel]);
  });
  pal.addEventListener('click', function (e) { if (e.target === pal) pal.close(); });
  pal.addEventListener('close', function () { emit('search:close'); });
  $$('[data-bot-toggle]').forEach(function (b) {
    var sync = function () { var on = store('ec-bot') !== 'off'; b.setAttribute('aria-pressed', on); b.textContent = 'Companion: ' + (on ? 'on' : 'off'); };
    sync(); b.addEventListener('click', function () { window.ECBot && window.ECBot.setEnabled(store('ec-bot') === 'off'); sync(); });
  });
  $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copyEmail(); var o = b.textContent; b.textContent = 'Copied'; setTimeout(function () { b.textContent = o; }, 1400); }); });

  /* ---- live status (real HEAD checks via /api/status/detail) ---- */
  var sp = $$('.pill[data-slug]'), svcs = $$('.svc[data-slug]'), sum = $('#sum'), downSeen = {};
  function label(p, v) { var t = p.lastChild; if (v === 'up') return; t.textContent = v === 'down' ? 'Offline' : 'Status unknown'; }
  function applyStatus(s) {
    var arr = Object.keys(s.services || {});
    sp.forEach(function (p) { var v = s.services[p.dataset.slug]; if (!v) return; p.dataset.s = v.state; label(p, v.state); });
    svcs.forEach(function (c) {
      var v = s.services[c.dataset.slug]; if (!v) return;
      c.dataset.s = v.state;
      var ms = $('.ms', c), bar = $('.bar i', c), pc = $('.pill', c);
      ms.classList.remove('skel');
      ms.textContent = v.ms != null ? v.ms + ' ms' : (v.state === 'unknown' ? 'Not configured' : 'No response');
      if (bar) bar.style.width = v.ms != null ? Math.max(6, Math.min(100, v.ms / 1500 * 100)) + '%' : (v.state === 'down' ? '100%' : '0%');
      if (pc) { pc.dataset.s = v.state; pc.lastChild.textContent = v.state === 'up' ? 'Operational' : v.state === 'down' ? 'Offline' : 'Status unknown'; }
    });
    $$('[data-ms]').forEach(function (n) { var v = s.services[n.dataset.ms]; n.textContent = v && v.ms != null ? v.ms + ' ms' : (v && v.state === 'unknown' ? 'Not configured' : 'No response'); });
    if (sum) {
      var down = arr.filter(function (k) { return s.services[k].state === 'down'; }).length, up = arr.filter(function (k) { return s.services[k].state === 'up'; }).length, st = down ? 'down' : (up === arr.length && arr.length ? 'up' : 'unknown');
      sum.dataset.s = st;
      $('h2', sum).textContent = st === 'up' ? 'All services operational' : st === 'down' ? down + (down === 1 ? ' service is' : ' services are') + ' not responding' : 'No live checks yet';
      $('p', sum).textContent = st === 'unknown' ? 'Live links are not configured, so there is nothing to check yet.' : 'Checked ' + new Date(s.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '. Refreshes every minute.';
    }
    arr.forEach(function (k) { var v = s.services[k]; if (v.state === 'down' && !downSeen[k]) { downSeen[k] = 1; emit('status:down', { name: v.name || k }); } });
  }
  function fail() {
    sp.forEach(function (p) { p.dataset.s = 'unknown'; label(p, 'unknown'); });
    if (sum) { sum.dataset.s = 'unknown'; $('h2', sum).textContent = 'Could not load status'; $('p', sum).textContent = 'Check your connection. We will try again shortly.'; }
    svcs.forEach(function (c) { $('.ms', c).classList.remove('skel'); $('.ms', c).textContent = '--'; });
  }
  function poll() { fetch('/api/status/detail').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(applyStatus).catch(fail); }
  if (sp.length || svcs.length || $('[data-ms]')) { poll(); if (svcs.length) setInterval(poll, 60000); }

  /* ---- forms ---- */
  $$('form').forEach(function (f) {
    var m = $('.msg', f), b = $('button[type=submit]', f), d = f.nextElementSibling, label = b.textContent, dr = $('.draft', f), K = 'ec-draft-' + f.dataset.k;
    var meter = $('.meter i', f), ml = $('.meter-l', f);
    function progress() {
      var req = $$('[required]', f), groups = {}, total = 0, ok = 0;
      req.forEach(function (n) { if (n.type === 'radio') { if (!groups[n.name]) { groups[n.name] = 1; total++; if (f.querySelector('input[name="' + n.name + '"]:checked')) ok++; } } else { total++; if (n.value.trim() && n.checkValidity()) ok++; } });
      if (meter) meter.style.width = (total ? ok / total * 100 : 0) + '%';
      if (ml) ml.textContent = ok + ' of ' + total + ' required fields done';
    }
    $$('.ct', f).forEach(function (c) { var t = c.previousElementSibling, mx = c.dataset.max; t.addEventListener('input', function () { c.textContent = t.value.length + ' / ' + mx; }); });
    try {
      var sv = JSON.parse(store(K) || 'null');
      if (sv) { Object.keys(sv).forEach(function (n) { var el = f.elements[n]; if (!el) return; if (el.length && el[0] && el[0].type === 'radio') { Array.prototype.forEach.call(el, function (r) { r.checked = r.value === sv[n]; }); } else el.value = sv[n]; }); dr.hidden = false; $$('.ct', f).forEach(function (c) { c.textContent = c.previousElementSibling.value.length + ' / ' + c.dataset.max; }); }
    } catch (x) {}
    progress();
    f.addEventListener('input', function () { try { var o = Object.fromEntries(new FormData(f)); delete o.website; store(K, JSON.stringify(o)); dr.hidden = false; } catch (x) {} progress(); });
    f.addEventListener('change', progress);
    f.addEventListener('focusin', function (e) { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) emit('form:focus'); });
    f.addEventListener('focusout', function () { setTimeout(function () { if (!f.contains(document.activeElement)) emit('form:blur'); }, 60); });
    $('[data-again]', d).addEventListener('click', function () { d.hidden = true; f.hidden = false; progress(); $('input:not(.hp)', f).focus(); });
    f.addEventListener('submit', async function (e) {
      e.preventDefault(); b.disabled = true; b.textContent = 'Sending...'; m.className = 'msg'; m.textContent = ''; emit('ui:thinking', { ms: 1400 });
      try {
        var r = await fetch('/api/' + f.dataset.k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) });
        var j = await r.json();
        if (r.ok) {
          f.reset(); store(K, null); dr.hidden = true; $$('.ct', f).forEach(function (c) { c.textContent = '0 / ' + c.dataset.max; });
          $('.dt', d).textContent = f.dataset.ok;
          var rf = $('.ref', d); rf.textContent = '';
          if (j.ref) {
            var sp2 = document.createElement('span'); sp2.textContent = 'Reference ' + j.ref; rf.appendChild(sp2);
            var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'btn g sm'; cb.textContent = 'Copy';
            cb.addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(j.ref).then(function () { cb.textContent = 'Copied'; emit('copy:ok'); setTimeout(function () { cb.textContent = 'Copy'; }, 1400); }); });
            rf.appendChild(cb);
          }
          f.hidden = true; d.hidden = false; d.focus(); progress();
          emit('form:sent', { kind: f.dataset.k, ref: j.ref });
        } else { m.className = 'msg err'; m.textContent = j.error || 'Something went wrong. Please try again.'; emit('form:error'); }
      } catch (x) { m.className = 'msg err'; m.textContent = 'Network problem. Check your connection and try again.'; emit('form:error'); }
      b.disabled = false; b.textContent = label;
    });
  });

  /* ---- focus heading after in-site navigation ---- */
  var h1 = $('h1[tabindex]');
  if (h1 && location.pathname !== '/' && document.referrer.indexOf(location.origin) === 0) h1.focus({ preventScroll: true });

  /* ---- companion lifecycle events ---- */
  var seen = []; try { seen = JSON.parse(sessionStorage.getItem('ec-seen') || '[]'); } catch (e) {}
  var isNew = seen.indexOf(location.pathname) < 0 && seen.length > 0;
  if (seen.indexOf(location.pathname) < 0) { seen.push(location.pathname); try { sessionStorage.setItem('ec-seen', JSON.stringify(seen)); } catch (e) {} }
  var go = function () { emit('page:ready'); if (isNew) emit('section:new'); };
  if (document.readyState === 'complete') setTimeout(go, 400); else addEventListener('load', function () { setTimeout(go, 400); });
})();
