/* Orbit — Europa Crest's companion. CSS-3D robot driven by a spring-physics loop.
   Reacts to real app events through window.EC.emit(name, data). No dependencies. */
(function () {
  'use strict';
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var sess = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function Spring(k, c, x) { this.x = x || 0; this.v = 0; this.t = x || 0; this.k = k; this.c = c; }
  Spring.prototype.step = function (dt) { var a = this.k * (this.t - this.x) - this.c * this.v; this.v += a * dt; this.x += this.v * dt; return this.x; };

  /* ---- expressions ---- */
  var MOUTH = {
    smile: 'M7 4 Q17 11 27 4', grin: 'M6 2 H28 Q28 13 17 13 Q6 13 6 2 Z', flat: 'M12 8 H22', o: 'M13 7 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0',
    bigo: 'M11 7 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0', wavy: 'M5 8 Q9.5 2 14 8 T23 8 T29 8', side: 'M10 9 Q16 9 25 5', doze: 'M13 6 Q17 10 21 6',
    soft: 'M10 5 Q17 9 24 5', smirk: 'M9 9 Q18 9 26 3', frown: 'M10 11 Q17 4 24 11'
  };
  var D = { lt: 0, ltr: 0, lb: 0, ex: 1, eh: 1, esl: 1, esr: 1, roll: 0, pitch: 0, amp: 1, speed: 1, aL: [0, 0], aR: [0, 0], fx: '' };
  function M(o) { var m = {}, k; for (k in D) m[k] = D[k]; for (k in o) m[k] = o[k]; return m; }
  var MOODS = {
    neutral:   M({ glow: '#8FD3FF', mouth: 'soft' }),
    happy:     M({ glow: '#7FE6C3', lb: 46, ex: 1.05, eh: 1.05, mouth: 'smile', pitch: -2, amp: 1.2, speed: 1.2, aL: [-6, -8], aR: [10, -40] }),
    curious:   M({ glow: '#9DB7FF', eh: 1.08, esl: 1.18, esr: .86, mouth: 'o', roll: -8, aR: [4, -4], fx: '?' }),
    excited:   M({ glow: '#FFC46B', ex: 1.18, eh: 1.18, mouth: 'grin', pitch: -4, amp: 1.6, speed: 2, aL: [-8, -46], aR: [8, -46], fx: '✦', bounce: true }),
    confused:  M({ glow: '#E7A27A', lt: 30, ltr: -14, eh: .95, esr: .78, mouth: 'wavy', roll: 9, pitch: 2, amp: .8, speed: .9, fx: '?' }),
    sleepy:    M({ glow: '#7084C4', lt: 64, mouth: 'doze', roll: 3, pitch: 10, amp: .55, speed: .5, aL: [0, 6], aR: [0, 6], fx: 'z' }),
    thinking:  M({ glow: '#B39BFF', lt: 20, ltr: 8, mouth: 'side', roll: 5, pitch: -3, amp: .9, aR: [-18, -52], fx: '…', look: [.7, -.8] }),
    surprised: M({ glow: '#FFE27A', ex: 1.25, eh: 1.32, mouth: 'bigo', pitch: -6, amp: 1.3, speed: 1.3, aL: [-12, -30], aR: [12, -30], fx: '!' }),
    love:      M({ glow: '#FF8FB8', lb: 40, ex: 1.1, eh: 1.1, mouth: 'smile', roll: -5, amp: 1.2, speed: 1.1, aL: [-4, -12], aR: [14, -24], fx: '♥' }),
    proud:     M({ glow: '#F5D26B', lb: 60, mouth: 'smile', pitch: -9, amp: .9, aL: [-10, -6], aR: [10, -6], fx: '★' }),
    wink:      M({ glow: '#6FE8B4', lbR: 64, ltR: 0, mouth: 'smirk', roll: 6, aR: [12, -36], fx: '✧' }),
    smug:      M({ glow: '#6FD0FF', lt: 40, mouth: 'smirk', roll: -5, pitch: -3, amp: .8 }),
    laugh:     M({ glow: '#9AF0A0', lb: 56, mouth: 'grin', amp: 1.5, speed: 2.2, aL: [-6, -16], aR: [6, -16], fx: 'ha', bounce: true }),
    worried:   M({ glow: '#B8A1E6', lt: 26, ltr: -18, mouth: 'frown', pitch: 4, amp: .7, speed: .8, aL: [2, 4], aR: [-2, 4] })
  };
  var GROUPS = {
    happy: ['happy', 'laugh', 'wink', 'proud', 'love'], excited: ['excited', 'laugh', 'surprised', 'proud'], curious: ['curious', 'surprised', 'smug'],
    confused: ['confused', 'worried'], thinking: ['thinking', 'smug']
  };
  var recent = [];
  function vary(m) {
    var g = GROUPS[m] || [m], c = g.filter(function (x) { return recent.indexOf(x) < 0; }); if (!c.length) c = g.filter(function (x) { return x !== recent[recent.length - 1]; }); if (!c.length) c = g;
    return pick(c);
  }

  /* ---- DOM ---- */
  function slices(n, zs, hasFront) {
    var h = '';
    for (var i = 0; i < n; i++) {
      var k = i / (n - 1), z = -zs + (2 * zs * i / (n - 1)), front = i === n - 1;
      h += '<i class="sl' + (front ? ' front' : '') + '" style="--k:' + (.15 + .85 * k).toFixed(2) + ';transform:translateZ(' + z.toFixed(1) + 'px)">' + (front ? hasFront : '') + '</i>';
    }
    return h;
  }
  function build() {
    var face = '<div class="visor"><span class="cheek l"></span><span class="cheek r"></span><div class="face"><div class="eyes">' +
      '<div class="eye l"><i class="lt"></i><i class="lb"></i><i class="sp"></i></div><div class="eye r"><i class="lt"></i><i class="lb"></i><i class="sp"></i></div></div>' +
      '<svg class="mouth" viewBox="0 0 34 14" aria-hidden="true"><path d="' + MOUTH.soft + '"/></svg></div></div>';
    return '<div class="bot" data-mood="neutral" aria-hidden="true"><div class="shadow"></div><div class="rig">' +
      '<div class="part ant"><b></b></div>' +
      '<div class="part head"><div class="part ear l"></div><div class="part ear r"></div>' + slices(9, 24, face) + '</div>' +
      '<div class="part body">' + slices(7, 15, '<span class="core"></span>') + '</div>' +
      '<div class="part arm l"></div><div class="part arm r"></div>' +
      '<span class="fx"></span></div></div><div class="bubble" aria-hidden="true"></div>';
  }

  /* ---- Robot instance ---- */
  var bots = [], pointer = { x: innerWidth / 2, y: innerHeight / 3, moved: 0, has: false }, focusPt = null, focusUntil = 0;

  function Robot(host, kind) {
    this.kind = kind;
    host.insertAdjacentHTML('beforeend', '<div class="bot-slot">' + build().replace('<div class="bubble"', '<div class="bubble" data-b') + '</div>');
    this.slot = host.querySelector('.bot-slot');
    // move bubble out of scaled slot so text stays crisp & positioned relative to host
    this.bubble = this.slot.querySelector('.bubble'); host.appendChild(this.bubble);
    this.el = this.slot.querySelector('.bot');
    var q = function (s) { return this.el.querySelector(s); }.bind(this);
    this.rig = q('.rig'); this.head = q('.head'); this.body = q('.body'); this.ant = q('.ant'); this.face = q('.face'); this.shadow = q('.shadow');
    this.eyes = this.el.querySelectorAll('.eye'); this.mouth = q('.mouth path'); this.fx = q('.fx');
    this.armL = q('.arm.l'); this.armR = q('.arm.r'); this.host = host;
    this.s = { ry: new Spring(120, 15), rx: new Spring(120, 15), rz: new Spring(90, 12), gx: new Spring(220, 22), gy: new Spring(220, 22), bounce: new Spring(260, 12), spin: new Spring(70, 9), aLx: new Spring(150, 13), aLy: new Spring(150, 13), aRx: new Spring(150, 13), aRy: new Spring(150, 13), ant: new Spring(110, 5) };
    this.mood = 'neutral'; this.base = 'neutral'; this.t = rand(0, 10); this.blinkAt = 1.5; this.blink = 0; this.wander = { x: 0, y: 0, until: 0 };
    this.setMood('neutral'); bots.push(this);
  }
  Robot.prototype.setMood = function (m, hold) {
    var d = MOODS[m] || MOODS.neutral; this.mood = m; this.cfg = d; var st = this.el.style;
    this.el.dataset.mood = m; st.setProperty('--glow', d.glow); st.setProperty('--lt', d.lt + '%'); st.setProperty('--ltr', d.ltr + 'deg'); st.setProperty('--lb', d.lb + '%');
    st.setProperty('--ex', d.ex); st.setProperty('--eh', d.eh); st.setProperty('--esl', d.esl); st.setProperty('--esr', d.esr);
    this.mouth.setAttribute('d', MOUTH[d.mouth]); this.mouth.classList.toggle('fill', d.mouth === 'grin');
    this.fx.textContent = d.fx; this.fx.classList.toggle('on', !!d.fx);
    this.s.rz.t = d.roll; this.s.rx.t = d.pitch;
    this.s.aLx.t = d.aL[0]; this.s.aLy.t = d.aL[1]; this.s.aRx.t = d.aR[0]; this.s.aRy.t = d.aR[1];
    if (d.bounce) this.s.bounce.v = -120;
    clearTimeout(this.rev); if (hold) this.rev = setTimeout(function () { this.setMood(this.base); }.bind(this), hold);
  };
  Robot.prototype.gazeTarget = function (now) {
    var r = this.head.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, tx, ty;
    if (this.cfg.look) return this.cfg.look;
    if (focusPt && now < focusUntil) { tx = focusPt.x; ty = focusPt.y; }
    else if (pointer.has && now - pointer.moved < 4500) { tx = pointer.x; ty = pointer.y; }
    else {
      if (now > this.wander.until) { this.wander = { x: rand(-.8, .8), y: rand(-.5, .5), until: now + rand(2000, 5000) }; if (Math.random() < .35) this.wander.x = this.wander.y = 0; }
      return [this.wander.x, this.wander.y];
    }
    var d = Math.max(innerWidth, 600) * .32;
    return [clamp((tx - cx) / d, -1, 1), clamp((ty - cy) / (d * .8), -1, 1)];
  };
  Robot.prototype.frame = function (dt, now) {
    var c = this.cfg, s = this.s, g = this.gazeTarget(now); this.t += dt * c.speed;
    var asleep = this.mood === 'sleepy', t = this.t;
    s.ry.t = g[0] * (asleep ? 6 : 20); s.gx.t = g[0]; s.gy.t = g[1];
    s.rx.t = c.pitch - g[1] * 12;
    var ry = s.ry.step(dt), rx = s.rx.step(dt), rz = s.rz.step(dt) + g[0] * -3 + (this.lean || 0), gx = s.gx.step(dt), gy = s.gy.step(dt), bn = s.bounce.step(dt);
    if (c.bounce && s.bounce.t === 0 && Math.abs(s.bounce.x) < .5) s.bounce.v = -170;
    var sp = s.spin.step(dt); if (s.spin.t && Math.abs(s.spin.t - sp) < .6 && Math.abs(s.spin.v) < 1) { s.spin.x = s.spin.t = 0; s.spin.v = 0; sp = 0; }
    var fl = reduced ? 0 : Math.sin(t * 1.5) * 5 * c.amp, br = reduced ? 0 : Math.sin(t * 2.1) * .012 * c.amp;
    this.rig.style.transform = 'translateY(' + (fl + bn).toFixed(2) + 'px) rotateY(' + (sp * 1).toFixed(2) + 'deg)';
    this.head.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg)';
    this.body.style.transform = 'rotateY(' + (ry * .35).toFixed(2) + 'deg) scale(' + (1 + br).toFixed(4) + ',' + (1 - br).toFixed(4) + ')';
    this.face.style.transform = 'translate(' + (gx * 8).toFixed(2) + 'px,' + (gy * 5).toFixed(2) + 'px)';
    var al = s.ant.step(dt); s.ant.t = asleep ? 28 : -ry * .9 + Math.sin(t * 2.2) * 3;
    this.ant.style.transform = 'translateZ(0) rotateZ(' + (al).toFixed(2) + 'deg)';
    var sw = reduced ? 0 : Math.sin(t * 1.5 + 1) * 3;
    this.armL.style.transform = 'translate3d(' + s.aLx.step(dt).toFixed(1) + 'px,' + (s.aLy.step(dt) + sw + fl * .4).toFixed(1) + 'px,18px)';
    this.armR.style.transform = 'translate3d(' + s.aRx.step(dt).toFixed(1) + 'px,' + (s.aRy.step(dt) - sw + fl * .4).toFixed(1) + 'px,18px)';
    this.shadow.style.transform = 'scale(' + (1 - (fl + bn) * .02).toFixed(3) + ')'; this.shadow.style.opacity = (.85 - (fl + bn) * .03).toFixed(2);
    this.fx.style.left = '150px'; this.fx.style.top = '-6px';
    // blink
    if (now / 1000 > this.blinkAt && !asleep) { this.blink = 1; this.blinkAt = now / 1000 + rand(2, 5.5); if (Math.random() < .22) this.blinkAt = now / 1000 + .28; setTimeout(function () { this.blink = 0; }.bind(this), 110); }
    var bl = this.blink ? .08 : 1; if (this.bl !== bl) { this.bl = bl; this.el.style.setProperty('--bl', bl); }
  };
  Robot.prototype.say = function (text, ms) {
    var b = this.bubble, i = 0; clearTimeout(this.bt); clearInterval(this.ti); b.textContent = ''; b.classList.add('on');
    this.ti = setInterval(function () { b.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(this.ti); }.bind(this), 16);
    this.bt = setTimeout(function () { b.classList.remove('on'); }.bind(this), ms || Math.max(2800, text.length * 75));
  };
  Robot.prototype.hush = function () { clearTimeout(this.bt); clearInterval(this.ti); this.bubble.classList.remove('on'); };

  /* ---- flight: one robot that lives in the hero, then follows you to the corner ---- */
  var fly = { x: new Spring(58, 9), y: new Spring(58, 9), s: new Spring(70, 10), docked: true, ready: false, stage: null, tap: null };
  function cornerTarget() {
    var W = innerWidth, H = innerHeight, cs = W <= 820 ? .42 : .46, bottom = W <= 820 ? 92 : 12;
    return { x: W - 170 * cs - 8, y: H - 232 * cs - bottom, s: cs };
  }
  function target() {
    var c = cornerTarget(), st = fly.stage; if (!st) { fly.docked = true; return c; }
    var r = st.getBoundingClientRect(), H = innerHeight;
    if (!fly.docked && (r.bottom < H * .28 || r.top > H * .96)) { fly.docked = true; flightMood(true); }
    else if (fly.docked && fly.ready && r.bottom > H * .5 && r.top < H * .68) { fly.docked = false; flightMood(false); }
    if (fly.docked) return c;
    var k = r.width / 200 * .62; return { x: r.left + r.width / 2 - 100 * k, y: r.top + r.height / 2 - 112 * k, s: k };
  }
  var lastFlight = 0;
  function flightMood(toCorner) {
    if (!fly.ready || Date.now() - lastFlight < 1500 || asleep) return; lastFlight = Date.now();
    var a = bots[0]; if (a && !a.bubble.classList.contains('on')) mood(toCorner ? 'excited' : 'happy', 1100);
  }
  function place(dt) {
    var b = bots[0]; if (!b) return; var t = target();
    if (!fly.ready) { var sv = null; try { sv = JSON.parse(sess.get('ec-pos') || 'null'); } catch (e) {} var from = sv && !reduced ? sv : t; fly.x.x = fly.x.t = from.x; fly.y.x = fly.y.t = from.y; fly.s.x = fly.s.t = from.s; fly.ready = true; }
    fly.x.t = t.x; fly.y.t = t.y; fly.s.t = t.s;
    var x = fly.x.step(dt), y = fly.y.step(dt), s = fly.s.step(dt);
    if (reduced) { x = t.x; y = t.y; s = t.s; fly.x.x = x; fly.y.x = y; fly.s.x = s; }
    b.lean = clamp(fly.x.v * -.018, -16, 16); b.slot.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
    fly.pos = { x: x, y: y, s: s };
    if (fly.tap) fly.tap.style.transform = 'translate3d(' + (x + 38 * s).toFixed(1) + 'px,' + (y + 4 * s).toFixed(1) + 'px,0)', fly.tap.style.width = (124 * s).toFixed(1) + 'px', fly.tap.style.height = (206 * s).toFixed(1) + 'px';
    var bb = b.bubble; if (bb.classList.contains('on')) {
      var W = innerWidth, bw = bb.offsetWidth, bh = bb.offsetHeight, ax = x + 100 * s, ay = y + 6 * s, right = ax > W * .5, left = right ? ax + 36 * s - bw : ax - 36 * s;
      bb.classList.toggle('r', right); bb.style.left = clamp(left, 8, W - bw - 8).toFixed(0) + 'px'; bb.style.top = Math.max(74, ay - bh - 10).toFixed(0) + 'px';
    }
  }
  addEventListener('pagehide', function () { if (fly.pos) sess.set('ec-pos', JSON.stringify(fly.pos)); });

  /* ---- loop ---- */
  var last = performance.now(), raf;
  function loop(n) {
    var dt = Math.min((n - last) / 1000, 1 / 30); last = n;
    place(dt); for (var i = 0; i < bots.length; i++) bots[i].frame(dt, n);
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(loop); } });

  /* ---- Brain: maps real events + sections to expression + dialogue ---- */
  var EC = window.EC = window.EC || {};
  var html = document.documentElement, statusAt = 0, lastSay = 0, lastPrio = 0, lastLine = {}, asleep = false, lastActive = Date.now();
  function mood(m, hold) { m = MOODS[m] ? m : 'neutral'; recent.push(m); if (recent.length > 3) recent.shift(); bots.forEach(function (b) { b.base = asleep ? 'sleepy' : 'neutral'; b.setMood(m, hold); }); }
  function say(text, o) {
    o = o || {}; var now = Date.now(), prio = o.prio || 1;
    if (html.classList.contains('nobot')) return false;
    if (now - lastSay < 2200 && prio < lastPrio) return false;
    if (now - lastSay < (o.gap || 0)) return false;
    lastSay = now; lastPrio = prio;
    if (o.mood) mood(o.exact ? o.mood : vary(o.mood), o.hold || 3600);
    if (bots[0]) bots[0].say(text, o.ms); return true;
  }
  function once(key, fn) { if (sess.get('ec-' + key)) return; sess.set('ec-' + key, '1'); fn(); }
  function lineFor(key, arr) { var l; do { l = pick(arr); } while (arr.length > 1 && l === lastLine[key]); lastLine[key] = l; return l; }

  function wake() {
    lastActive = Date.now();
    if (asleep) { asleep = false; say(pick(['Oh! You are back.', 'Mm, hello again.', 'I was just resting my eyes.']), { mood: 'surprised', exact: true, hold: 2400, prio: 2, force: true }); }
  }
  var lastY = scrollY, lastT = performance.now(), fastAt = 0, wasDeep = false, topSaid = false;
  ['pointermove', 'keydown', 'pointerdown', 'scroll', 'touchstart'].forEach(function (e) { addEventListener(e, function (ev) {
    if (e === 'pointermove') { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.moved = performance.now(); pointer.has = ev.pointerType !== 'touch'; }
    if (e === 'touchstart') pointer.has = false;
    if (e === 'scroll') {
      var n = performance.now(), v = Math.abs(scrollY - lastY) / Math.max(1, n - lastT) * 1000; lastY = scrollY; lastT = n;
      if (v > 4200 && Date.now() - fastAt > 40000) { fastAt = Date.now(); say(pick(['Whoa, slow down!', 'Hold on, I am getting dizzy.', 'That was fast!']), { mood: 'surprised', hold: 2200, prio: 2 }); }
      if (scrollY > 1400) wasDeep = true; if (wasDeep && scrollY < 60 && !topSaid) { topSaid = true; say('Back at the top.', { mood: 'wink', exact: true, hold: 2200, prio: 2, gap: 4000 }); }
    }
    wake();
  }, { passive: true }); });
  setInterval(function () {
    if (!asleep && Date.now() - lastActive > 45000 && !document.hidden) { asleep = true; mood('sleepy'); say('Taking a short nap. Move to wake me.', { prio: 3, force: true }); }
  }, 5000);
  setInterval(function () {
    if (asleep || document.hidden || Date.now() - lastSay < 30000 || Math.random() > .35) return;
    var lines = EC.idle && EC.idle(location.pathname); if (lines && lines.length) say(lineFor('idle', lines), { mood: pick(['curious', 'smug', 'happy', 'wink']), exact: true, hold: 2600, gap: 30000 });
  }, 15000);

  /* section-aware messages: <section data-say="mood|text"> says its line once when it reaches the middle of the screen */
  function mkIO(margin) {
    return 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { var t = e.target; if (e.isIntersecting) { t._io = this; t._to = setTimeout(function () { fireSection(t, 0); }, 700); } else clearTimeout(t._to); }, this);
    }, { rootMargin: margin, threshold: 0 }) : null;
  }
  var secIO = mkIO('-22% 0px -38% 0px'), endIO = mkIO('0px 0px -4% 0px');
  function fireSection(t, n) {
    var p = (t.getAttribute('data-say') || '').split('|'); if (p.length < 2) return;
    if (asleep || !say(p[1], { mood: p[0], exact: true, hold: 3400, prio: 2, gap: 3200 })) { if (n < 4 && !asleep) t._to = setTimeout(function () { fireSection(t, n + 1); }, 1800); return; }
    (t._io || secIO).unobserve(t);
  }

  var D2 = { copied: ['Copied.', 'On your clipboard.', 'Done. Paste away.'], ok: ['Sent! Reference ', 'Delivered. Reference ', 'Got it. Reference '] };
  EC.emit = function (name, d) {
    d = d || {};
    switch (name) {
      case 'arrive': {
        var p = d.path;
        if (p === '/') once('hello', function () { setTimeout(function () { say('Hi, I am Orbit. I live here.', { mood: 'happy', exact: true, prio: 3, hold: 3200 }); }, 900); });
        else if (p === '/status') { if (Date.now() - statusAt > 4000) mood('thinking', 2600); }
        else if (p === '/404') { mood('confused', 4000); setTimeout(function () { say('I looked everywhere. This page is not here.', { prio: 3 }); }, 700); }
        break; }
      case 'status': { statusAt = Date.now();
        var v = d.states || {}, keys = Object.keys(v), up = keys.filter(function (k) { return v[k].s === 'up'; }), down = keys.filter(function (k) { return v[k].s === 'down'; });
        if (!keys.length) break;
        if (down.length) say((d.names[down[0]] || down[0]) + ' is not answering right now.', { mood: 'worried', exact: true, hold: 4200, prio: 3 });
        else if (up.length === keys.length) { var fast = up.map(function (k) { return v[k].ms; }).filter(Boolean); say(up.length === 1 ? 'It is up' + (fast[0] ? ' and answered in ' + fast[0] + ' ms.' : '.') : 'All ' + up.length + ' services are up.', { mood: 'proud', exact: true, hold: 4000, prio: 2 }); }
        else if (location.pathname === '/status') say('No live status yet. I will keep watching.', { mood: 'curious', hold: 3600, prio: 2 });
        break; }
      case 'focus': focusPt = d.point; focusUntil = performance.now() + 4000; if (!asleep) mood('curious', 1800); break;
      case 'look': focusPt = d.point; focusUntil = performance.now() + (d.ms || 1500); break;
      case 'type': focusPt = d.point; focusUntil = performance.now() + 2500; break;
      case 'progress':
        if (d.pct === 100) say(pick(['Everything required is filled in.', 'All set. You can send it now.', 'Looks complete to me.']), { mood: 'excited', hold: 3200, prio: 2, gap: 8000 });
        else if (d.pct >= 50 && !d.half) say('Halfway there.', { mood: 'happy', hold: 2200, gap: 6000 }); break;
      case 'invalid': say(d.msg || 'Something looks off there.', { mood: 'confused', hold: 3600, prio: 2 }); break;
      case 'nearlimit': say('Almost at the limit for this box.', { mood: 'surprised', exact: true, hold: 2200, gap: 9000 }); break;
      case 'draft': say('I kept your draft. It is saved on this device.', { mood: 'proud', exact: true, hold: 2800, gap: 3000 }); break;
      case 'submit:start': mood('thinking', 6000); say('Sending…', { prio: 3 }); break;
      case 'submit:ok': say(lineFor('ok', D2.ok) + (d.ref || '') + '.', { mood: 'excited', hold: 4500, prio: 4, force: true }); break;
      case 'submit:err': say(d.msg ? d.msg.slice(0, 80) : 'That did not go through.', { mood: 'confused', hold: 4500, prio: 4, force: true }); break;
      case 'palette': mood(pick(['curious', 'smug', 'surprised']), 2000); break;
      case 'copied': say(lineFor('copied', D2.copied), { mood: 'happy', hold: 2000, prio: 2 }); break;
      case 'offline': say('You went offline. I will wait.', { mood: 'worried', exact: true, hold: 3000, prio: 4, force: true }); break;
      case 'online': say('And we are back.', { mood: 'happy', hold: 2400, prio: 4, force: true }); break;
      case 'toggle': say(d.on ? 'I am back!' : 'Okay, I will stay quiet.', { mood: d.on ? 'excited' : 'sleepy', exact: true, hold: 1800, prio: 5, force: true }); break;
    }
  };

  var pokes = [], POKE = [['happy', 'Boop!'], ['laugh', 'Hehe, that tickles.'], ['surprised', 'Oh! You poked me.'], ['wink', 'Smooth move.'], ['love', 'Aww, thanks.'], ['proud', 'I am a very good robot.'], ['smug', 'Yes? I am listening.']], pokeAt = -1, pokeN = 0;
  EC.poke = function () {
    var n = Date.now(); pokes = pokes.filter(function (t) { return n - t < 6000; }); pokes.push(n); pokeN++; wake();
    bots.forEach(function (b) { b.s.bounce.v = -120; if (pokeN % 3 === 0) { b.s.spin.x = 0; b.s.spin.t = 360; b.s.spin.v = 700; } });
    if (pokes.length >= 8) say('Okay, okay. I am dizzy now.', { mood: 'worried', exact: true, hold: 3000, prio: 5, force: true });
    else if (pokes.length >= 5) say('Easy! I am a delicate robot.', { mood: 'laugh', exact: true, hold: 2400, prio: 5, force: true });
    else { pokeAt = (pokeAt + 1 + Math.floor(Math.random() * 2)) % POKE.length; var p = POKE[pokeAt]; say(pokeN % 3 === 0 ? 'Wheee!' : p[1], { mood: pokeN % 3 === 0 ? 'excited' : p[0], exact: true, hold: 2000, prio: 5, force: true }); }
  };

  EC.setBot = function (on) { html.classList.toggle('nobot', !on); store.set('ec-bot', on ? 'on' : 'off'); if (on) EC.emit('toggle', { on: true }); bots.forEach(function (b) { if (!on) b.hush(); }); };
  EC.botOn = function () { return !html.classList.contains('nobot'); };

  /* ---- mount ---- */
  function mount() {
    if (store.get('ec-bot') === 'off') html.classList.add('nobot');
    var host = document.querySelector('[data-bot-dock]'); if (!host) return;
    fly.stage = document.querySelector('[data-bot-stage]');
    new Robot(host, 'companion');
    // inline safety net: robot keeps working even if a stale app.css is served from cache
    var hs = host.style; hs.position = 'fixed'; hs.left = hs.top = '0'; hs.right = hs.bottom = 'auto'; hs.width = hs.height = '0'; hs.zIndex = 55; hs.pointerEvents = 'none';
    var ss = host.querySelector('.bot-slot').style; ss.position = 'absolute'; ss.left = ss.top = '0'; ss.right = ss.bottom = 'auto'; ss.transformOrigin = '0 0';
    var bs = host.querySelector('.bubble').style; bs.position = 'fixed'; bs.right = bs.bottom = 'auto';
    var t = document.createElement('button'); t.className = 'tap'; t.type = 'button'; t.setAttribute('aria-label', 'Poke Orbit, the companion robot'); host.appendChild(t); t.addEventListener('click', EC.poke); fly.tap = t;
    place(.016); raf = requestAnimationFrame(loop);
    [].slice.call(document.querySelectorAll('[data-say]')).forEach(function (s) { var io = s.tagName === 'FOOTER' ? endIO : secIO; if (io) { s._io = io; io.observe(s); } });
    addEventListener('offline', function () { EC.emit('offline'); }); addEventListener('online', function () { EC.emit('online'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
