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
    wavy: 'M5 8 Q9.5 2 14 8 T23 8 T29 8', side: 'M10 9 Q16 9 25 5', doze: 'M13 6 Q17 10 21 6', soft: 'M10 5 Q17 9 24 5'
  };
  var MOODS = {
    neutral:  { glow: '#8FD3FF', lt: 0, ltr: 0, lb: 0, ex: 1, eh: 1, esl: 1, esr: 1, mouth: 'soft', roll: 0, pitch: 0, amp: 1, speed: 1, aL: [0, 0], aR: [0, 0], fx: '' },
    happy:    { glow: '#7FE6C3', lt: 0, ltr: 0, lb: 46, ex: 1.05, eh: 1.05, esl: 1, esr: 1, mouth: 'smile', roll: 0, pitch: -2, amp: 1.2, speed: 1.2, aL: [-6, -8], aR: [10, -40], fx: '' },
    curious:  { glow: '#9DB7FF', lt: 0, ltr: 0, lb: 0, ex: 1, eh: 1.08, esl: 1.18, esr: .86, mouth: 'o', roll: -8, pitch: 0, amp: 1, speed: 1, aL: [0, 0], aR: [4, -4], fx: '?' },
    excited:  { glow: '#FFC46B', lt: 0, ltr: 0, lb: 0, ex: 1.18, eh: 1.18, esl: 1, esr: 1, mouth: 'grin', roll: 0, pitch: -4, amp: 1.6, speed: 2, aL: [-8, -46], aR: [8, -46], fx: '✦', spark: true },
    confused: { glow: '#E7A27A', lt: 30, ltr: -14, lb: 0, ex: 1, eh: .95, esl: 1, esr: .78, mouth: 'wavy', roll: 9, pitch: 2, amp: .8, speed: .9, aL: [0, 0], aR: [0, 0], fx: '?' },
    sleepy:   { glow: '#7084C4', lt: 64, ltr: 0, lb: 0, ex: 1, eh: 1, esl: 1, esr: 1, mouth: 'doze', roll: 3, pitch: 10, amp: .55, speed: .5, aL: [0, 6], aR: [0, 6], fx: 'z' },
    thinking: { glow: '#B39BFF', lt: 20, ltr: 8, lb: 0, ex: 1, eh: 1, esl: 1, esr: 1, mouth: 'side', roll: 5, pitch: -3, amp: .9, speed: 1, aL: [0, 0], aR: [-18, -52], fx: '…', look: [.7, -.8] }
  };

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
    if (d.spark) this.s.bounce.v = -6;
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
    var ry = s.ry.step(dt), rx = s.rx.step(dt), rz = s.rz.step(dt) + g[0] * -3, gx = s.gx.step(dt), gy = s.gy.step(dt), bn = s.bounce.step(dt);
    if (this.mood === 'excited' && s.bounce.t === 0 && Math.abs(s.bounce.x) < .5) s.bounce.v = -170;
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

  /* ---- loop ---- */
  var last = performance.now(), raf;
  function loop(n) {
    var dt = Math.min((n - last) / 1000, 1 / 30); last = n;
    for (var i = 0; i < bots.length; i++) if (bots[i].visible !== false) bots[i].frame(dt, n);
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(loop); } });

  /* ---- Brain: maps real events to expression + dialogue ---- */
  var EC = window.EC = window.EC || {};
  var statusAt = 0, lastSay = 0, lastPrio = 0, lastLine = {}, idleTimer, asleep = false, lastActive = Date.now();
  function active() { for (var i = 0; i < bots.length; i++) if (bots[i].visible && bots[i].host.offsetParent !== null) return bots[i]; return bots[0]; }
  function mood(m, hold) { bots.forEach(function (b) { b.base = asleep ? 'sleepy' : 'neutral'; b.setMood(m, hold); }); }
  function say(text, o) {
    o = o || {}; var now = Date.now(), prio = o.prio || 1;
    if (html.classList.contains('nobot')) return;
    if (now - lastSay < 2200 && prio < lastPrio) return;
    if (!o.force && now - lastSay < (o.gap || 0)) return;
    lastSay = now; lastPrio = prio;
    if (o.mood) mood(o.mood, o.hold || 3600);
    var a = active(); if (a) a.say(text, o.ms);
  }
  function once(key, fn) { if (sess.get('ec-' + key)) return; sess.set('ec-' + key, '1'); fn(); }
  var html = document.documentElement;
  function lineFor(key, arr) { var l; do { l = pick(arr); } while (arr.length > 1 && l === lastLine[key]); lastLine[key] = l; return l; }

  function wake() {
    lastActive = Date.now();
    if (asleep) { asleep = false; mood('curious', 2400); say(pick(['Oh! You are back.', 'Mm, hello again.', 'I was just resting my eyes.']), { prio: 2 }); }
  }
  ['pointermove', 'keydown', 'pointerdown', 'scroll', 'touchstart'].forEach(function (e) { addEventListener(e, function (ev) {
    if (e === 'pointermove') { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.moved = performance.now(); pointer.has = ev.pointerType !== 'touch'; }
    if (e === 'touchstart') pointer.has = false; wake();
  }, { passive: true }); });
  setInterval(function () {
    if (!asleep && Date.now() - lastActive > 45000 && !document.hidden) { asleep = true; mood('sleepy'); say('Taking a short nap. Move to wake me.', { prio: 2, force: true }); }
  }, 5000);
  // occasional idle chatter that is true to the page
  setInterval(function () {
    if (asleep || document.hidden || Date.now() - lastSay < 30000 || Math.random() > .35) return;
    var p = location.pathname, lines = EC.idle && EC.idle(p); if (lines && lines.length) say(lineFor('idle', lines), { mood: 'curious', hold: 2600, gap: 30000 });
  }, 15000);

  EC.emit = function (name, d) {
    d = d || {};
    switch (name) {
      case 'arrive': {
        var p = d.path;
        if (p === '/') { once('hello', function () { setTimeout(function () { say('Hi, I am Orbit. I live here.', { mood: 'happy', prio: 3 }); }, 900); }); }
        else if (p === '/about') once('p-about', function () { setTimeout(function () { say('That is the whole team. Small on purpose.', { mood: 'happy' }); }, 800); });
        else if (p === '/projects') once('p-projects', function () { setTimeout(function () { say('Hover a card. I will look at it.', { mood: 'curious' }); }, 800); });
        else if (p === '/apply') once('p-apply', function () { setTimeout(function () { say('Required fields count toward the ring.', { mood: 'curious' }); }, 800); });
        else if (p === '/feedback') once('p-feedback', function () { setTimeout(function () { say('Bugs, ideas, complaints. All welcome.', { mood: 'happy' }); }, 800); });
        else if (p === '/status') { if (Date.now() - statusAt > 4000) mood('thinking', 2600); }
        else if (p === '/404') { mood('confused'); setTimeout(function () { say('I looked everywhere. This page is not here.', { prio: 3 }); }, 700); }
        else if (/^\/projects\//.test(p) && d.name) once('p-' + p, function () { setTimeout(function () { say('This is ' + d.name + '.', { mood: 'happy' }); }, 800); });
        break; }
      case 'status': { statusAt = Date.now();
        var v = d.states || {}, keys = Object.keys(v), up = keys.filter(function (k) { return v[k].s === 'up'; }), down = keys.filter(function (k) { return v[k].s === 'down'; });
        if (!keys.length) { mood('neutral'); break; }
        if (down.length) say((d.names[down[0]] || down[0]) + ' is not answering right now.', { mood: 'confused', hold: 4200, prio: 3 });
        else if (up.length === keys.length) { var fast = up.map(function (k) { return v[k].ms; }).filter(Boolean); say(up.length === 1 ? 'It is up' + (fast[0] ? ' and answered in ' + fast[0] + ' ms.' : '.') : 'All ' + up.length + ' services are up.', { mood: 'happy', hold: 4000, prio: 2 }); }
        else if (location.pathname === '/status') say('No live status yet. I will keep watching.', { mood: 'curious', hold: 3600, prio: 2 });
        break; }
      case 'focus': focusPt = d.point; focusUntil = performance.now() + 4000; if (!asleep) mood('curious', 1800); break;
      case 'look': focusPt = d.point; focusUntil = performance.now() + (d.ms || 1500); break;
      case 'type': focusPt = d.point; focusUntil = performance.now() + 2500; mood('curious', 1400); break;
      case 'progress':
        if (d.pct === 100) say('Everything required is filled in.', { mood: 'excited', hold: 3200, prio: 2, gap: 8000 });
        else if (d.pct >= 50 && !d.half) say('Halfway there.', { mood: 'happy', hold: 2200, gap: 6000 }); break;
      case 'invalid': say(d.msg || 'Something looks off there.', { mood: 'confused', hold: 3600, prio: 2 }); break;
      case 'nearlimit': say('Almost at the limit for this box.', { mood: 'curious', hold: 2200, gap: 9000 }); break;
      case 'draft': say('I kept your draft. It is saved on this device.', { mood: 'happy', hold: 2800, gap: 3000 }); break;
      case 'submit:start': mood('thinking'); say('Sending…', { prio: 3 }); break;
      case 'submit:ok': say('Sent! Reference ' + (d.ref || '') + '.', { mood: 'excited', hold: 4500, prio: 4, force: true }); break;
      case 'submit:err': say(d.msg ? d.msg.slice(0, 80) : 'That did not go through.', { mood: 'confused', hold: 4500, prio: 4, force: true }); break;
      case 'palette': mood('curious', 2000); break;
      case 'copied': say(d.what ? 'Copied ' + d.what + '.' : 'Copied.', { mood: 'happy', hold: 2000, prio: 2 }); break;
      case 'offline': say('You went offline. I will wait.', { mood: 'confused', hold: 3000, prio: 4, force: true }); break;
      case 'online': say('And we are back.', { mood: 'happy', hold: 2400, prio: 4, force: true }); break;
      case 'toggle': say(d.on ? 'I am back!' : 'Okay, I will stay quiet.', { mood: d.on ? 'excited' : 'sleepy', hold: 1800, prio: 5, force: true }); break;
    }
  };

  var pokes = [], pokeLines = ['Boop!', 'Hehe, that tickles.', 'Hi!', 'Yes? I am listening.'];
  EC.poke = function () {
    var n = Date.now(); pokes = pokes.filter(function (t) { return n - t < 6000; }); pokes.push(n); wake();
    bots.forEach(function (b) { b.s.bounce.v = -120; if (pokes.length % 3 === 0) { b.s.spin.x = 0; b.s.spin.t = 360; b.s.spin.v = 700; } });
    if (pokes.length >= 8) say('Okay, okay. I am dizzy now.', { mood: 'confused', hold: 3000, prio: 5, force: true });
    else if (pokes.length >= 5) say('Easy! I am a delicate robot.', { mood: 'excited', hold: 2400, prio: 5, force: true });
    else say(pokes.length % 3 === 0 ? 'Wheee!' : lineFor('poke', pokeLines), { mood: 'happy', hold: 2000, prio: 5, force: true });
  };

  EC.setBot = function (on) { html.classList.toggle('nobot', !on); store.set('ec-bot', on ? 'on' : 'off'); if (on) EC.emit('toggle', { on: true }); bots.forEach(function (b) { if (!on) b.hush(); }); };
  EC.botOn = function () { return !html.classList.contains('nobot'); };

  /* ---- mount ---- */
  function mount() {
    if (store.get('ec-bot') === 'off') html.classList.add('nobot');
    var stage = document.querySelector('[data-bot-stage]'), s, d;
    if (stage) { s = new Robot(stage, 'stage'); var k = stage.querySelector('.bot-slot'); var fit = function () { var w = stage.clientWidth; stage.style.setProperty('--k', (w / 200 * .62).toFixed(3)); }; fit(); addEventListener('resize', fit);
      var tap = document.createElement('button'); tap.className = 'tap'; tap.type = 'button'; tap.setAttribute('aria-label', 'Poke Orbit, the companion robot'); stage.appendChild(tap); tap.addEventListener('click', EC.poke); }
    var dock = document.querySelector('[data-bot-dock]');
    if (dock) { d = new Robot(dock, 'dock'); var t2 = document.createElement('button'); t2.className = 'tap'; t2.type = 'button'; t2.setAttribute('aria-label', 'Poke Orbit, the companion robot'); dock.appendChild(t2); t2.addEventListener('click', EC.poke); }
    if (s && d) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { s.visible = e.isIntersecting; d.host.style.display = e.isIntersecting ? 'none' : ''; d.visible = !e.isIntersecting; }); }, { threshold: .15 });
      io.observe(stage);
    } else { if (s) s.visible = true; if (d) d.visible = true; }
    bots.forEach(function (b) { if (b.visible === undefined) b.visible = true; });
    raf = requestAnimationFrame(loop);
    addEventListener('offline', function () { EC.emit('offline'); }); addEventListener('online', function () { EC.emit('online'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
