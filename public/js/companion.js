/* Europa companion — emotion state manager, animation controller, movement
   controller, dialogue manager, idle behaviour and cooldowns.
   Reacts to real app events: window.dispatchEvent(new CustomEvent('ec:event',{detail:{type,...}})) */
(function () {
  'use strict';
  var RM = matchMedia('(prefers-reduced-motion: reduce)');
  var NS = 'http://www.w3.org/2000/svg';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var now = function () { return Date.now(); };

  /* ---------------- Emotion table ----------------
     sx/sy eye scale · lt/lb top/bottom lid cover (0-1) · ta lid angles [L,R]
     m mouth · glow colour · tilt head roll · fx floating glyph · mo body motion · look default gaze */
  var E = {
    neutral:     { sx: 1,   sy: 1,    lt: 0,   lb: 0,   ta: [0, 0],     m: 'line',  glow: '#6fe3ff', tilt: 0,  fx: '',        mo: 'idle' },
    happy:       { sx: 1,   sy: 1,    lt: 0,   lb: .5,  ta: [0, 0],     m: 'smile', glow: '#7dffb8', tilt: -4, fx: '',        mo: 'hop' },
    excited:     { sx: 1.1, sy: 1.1,  lt: 0,   lb: .42, ta: [0, 0],     m: 'grin',  glow: '#ffe45e', tilt: 0,  fx: 'spark',   mo: 'bounce' },
    curious:     { sx: 1.1, sy: 1.15, lt: 0,   lb: 0,   ta: [0, -8],    m: 'tiny',  glow: '#6fe3ff', tilt: 8,  fx: '',        mo: 'sway', look: [.5, -.2] },
    surprised:   { sx: 1.2, sy: 1.4,  lt: 0,   lb: 0,   ta: [0, 0],     m: 'o',     glow: '#ffffff', tilt: 0,  fx: 'bang',    mo: 'recoil' },
    confused:    { sx: 1,   sy: .9,   lt: .15, lb: 0,   ta: [10, -12],  m: 'wavy',  glow: '#c7a6ff', tilt: -9, fx: 'qm',      mo: 'shake' },
    thinking:    { sx: .95, sy: .95,  lt: .3,  lb: 0,   ta: [0, 14],    m: 'flat',  glow: '#8fb8ff', tilt: 5,  fx: 'dots',    mo: 'sway', look: [.7, -.6] },
    sleepy:      { sx: 1,   sy: .9,   lt: .62, lb: 0,   ta: [0, 0],     m: 'yawn',  glow: '#7f8fb8', tilt: 10, fx: 'zzz',     mo: 'droop' },
    welcoming:   { sx: 1.05, sy: 1.05, lt: 0,  lb: .35, ta: [0, 0],     m: 'smile', glow: '#7de8ff', tilt: -3, fx: '',        mo: 'wave' },
    celebrating: { sx: 1.1, sy: 1.1,  lt: 0,   lb: .5,  ta: [0, 0],     m: 'grin',  glow: '#ff7ad0', tilt: 0,  fx: 'confetti', mo: 'bounce' },
    concerned:   { sx: 1,   sy: 1,    lt: .2,  lb: 0,   ta: [-14, 14],  m: 'frown', glow: '#ffa07a', tilt: -6, fx: 'drop',    mo: 'droop' }
  };
  var MOUTH = {
    line: ['M89 150H111', 's'], smile: ['M86 146Q100 159 114 146', 's'], grin: ['M84 144Q100 170 116 144Z', 'f'],
    tiny: ['M97 150a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 's'], o: ['M94 151a6 8 0 1 0 12 0a6 8 0 1 0 -12 0', 'f'],
    wavy: ['M84 151q4 -6 8 0t8 0t8 0t8 0', 's'], flat: ['M96 151H114', 's'], yawn: ['M95 150a5 6 0 1 0 10 0a5 6 0 1 0 -10 0', 's'],
    frown: ['M87 155Q100 144 113 155', 's']
  };

  /* ---------------- Dialogue ---------------- */
  var LINES = {
    welcome: ['Welcome to Europa Crest.', 'Hi. Take a look around.', 'Hello there.'],
    back: ['Welcome back.', 'Good to see you again.'],
    wake: ['You are back.', 'Oh, hello again.'],
    search: ['Looking for something?', 'Where to?'],
    click: ['Hi!', 'Press / or Ctrl+K to jump anywhere.', 'Hello. I am just the site companion.'],
    copy: ['Copied.'],
    err: ['That did not go through. Details are under the form.', 'Something went wrong. Please try again.'],
    apply: ['Application sent. We reply by email if it is a fit.'],
    feedback: ['Feedback sent. Thank you.', 'Got it. Thanks for telling us.'],
    path: {
      '/about': ['This is the story behind it.'], '/projects': ['Everything we have built so far.'],
      '/status': ['Live checks, straight from the services.'], '/apply': ['Tell us what you build.'],
      '/feedback': ['We read every message.'], def: ['Let us see what is here.']
    }
  };

  var S = {
    el: null, enabled: ls('ec-bot') !== 'off', mode: 'corner', cur: null, anim: null,
    emotion: 'neutral', prio: 0, until: 0, timer: 0, sleeping: false,
    gx: 0, gy: 0, tx: 0, ty: 0, lastPtr: 0, raf: 0, cool: {}, bubbleAt: 0, bubbleTimer: 0, bubbles: 0,
    lastActivity: now(), hiddenAt: 0, stage: null, stageVisible: false, peek: false, lookSeq: 0
  };

  function svg(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function layer(cls, root) { return svg('svg', { 'class': 'ly ' + cls, viewBox: '0 0 200 220', 'aria-hidden': 'true', focusable: 'false' }, root); }

  /* ---------------- Build DOM ---------------- */
  var el, f3d, bubble, eyes = [], mouths = {}, fxBox;
  function build() {
    el = document.createElement('button');
    el.type = 'button'; el.className = 'bot'; el.id = 'ec-bot';
    el.setAttribute('aria-label', 'Companion robot. Activate to say hello');
    el.style.opacity = '0';
    var shadow = document.createElement('i'); shadow.className = 'bot-shadow'; el.appendChild(shadow);
    var fl = document.createElement('div'); fl.className = 'bot-float'; el.appendChild(fl);
    f3d = document.createElement('div'); f3d.className = 'bot-3d'; fl.appendChild(f3d);

    var defs, g;
    // back: halo, antenna, ears
    var back = layer('back', f3d);
    svg('ellipse', { 'class': 'halo', cx: 100, cy: 110, rx: 92, ry: 80 }, back);
    var an = svg('g', { 'class': 'anten' }, back);
    svg('rect', { x: 98, y: 20, width: 4, height: 26, rx: 2, fill: '#cfd3ee' }, an);
    svg('circle', { 'class': 'bulb', cx: 100, cy: 16, r: 7 }, an);
    svg('rect', { x: 14, y: 96, width: 22, height: 44, rx: 11, fill: '#9aa0cf' }, back);
    svg('rect', { x: 164, y: 96, width: 22, height: 44, rx: 11, fill: '#9aa0cf' }, back);

    // shell
    var shell = layer('shell', f3d);
    defs = svg('defs', {}, shell);
    var gr = svg('linearGradient', { id: 'ecShell', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    svg('stop', { offset: 0, 'stop-color': '#ffffff' }, gr); svg('stop', { offset: .55, 'stop-color': '#e3e6fb' }, gr); svg('stop', { offset: 1, 'stop-color': '#a9afdc' }, gr);
    var gb = svg('linearGradient', { id: 'ecBody', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    svg('stop', { offset: 0, 'stop-color': '#f2f3ff' }, gb); svg('stop', { offset: 1, 'stop-color': '#9097c9' }, gb);
    svg('rect', { x: 66, y: 168, width: 68, height: 40, rx: 20, fill: 'url(#ecBody)' }, shell);
    svg('rect', { x: 28, y: 156, width: 144, height: 22, rx: 11, 'class': 'shell-shadow' }, shell);
    svg('rect', { x: 26, y: 38, width: 148, height: 136, rx: 62, fill: 'url(#ecShell)' }, shell);
    svg('rect', { x: 26, y: 38, width: 148, height: 136, rx: 62, fill: 'none', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 1.5 }, shell);

    // visor
    var vis = layer('visor', f3d);
    var gv = svg('linearGradient', { id: 'ecVisor', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('defs', {}, vis));
    svg('stop', { offset: 0, 'stop-color': '#151a33' }, gv); svg('stop', { offset: 1, 'stop-color': '#070914' }, gv);
    svg('rect', { x: 38, y: 68, width: 124, height: 92, rx: 40, fill: 'url(#ecVisor)' }, vis);
    svg('rect', { x: 38, y: 68, width: 124, height: 92, rx: 40, fill: 'none', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 1.5 }, vis);

    // face
    var face = layer('face', f3d);
    svg('circle', { 'class': 'cheek', cx: 58, cy: 138, r: 9 }, face);
    svg('circle', { 'class': 'cheek', cx: 142, cy: 138, r: 9 }, face);
    var eg = svg('g', { 'class': 'eyes' }, face); S.eyesG = eg;
    [[72, 108], [128, 108]].forEach(function (p, i) {
      var cid = 'ecEye' + i;
      var g0 = svg('g', { 'class': 'eye', transform: 'translate(' + p[0] + ' ' + p[1] + ')' }, eg);
      var g1 = svg('g', { 'class': 'eye-s' }, g0);
      var cp = svg('clipPath', { id: cid }, g1); svg('ellipse', { rx: 13, ry: 17 }, cp);
      var inner = svg('g', { 'clip-path': 'url(#' + cid + ')' }, g1);
      svg('ellipse', { 'class': 'ball', rx: 13, ry: 17 }, inner);
      var sh = svg('circle', { 'class': 'sh', cx: 4, cy: -6, r: 3.6 }, inner);
      var lt = svg('g', { 'class': 'lid-t' }, inner); svg('rect', { 'class': 'lid', x: -34, y: -44, width: 68, height: 44 }, lt);
      var lb = svg('g', { 'class': 'lid-b' }, inner); svg('rect', { 'class': 'lid', x: -34, y: 0, width: 68, height: 44 }, lb);
      svg('rect', { 'class': 'bl', x: -18, y: -20, width: 36, height: 40 }, inner);
      eyes.push({ s: g1, lt: lt, lb: lb, sh: sh });
    });
    Object.keys(MOUTH).forEach(function (k) {
      var m = MOUTH[k];
      mouths[k] = svg('path', { 'class': 'mp ' + (m[1] === 'f' ? 'glowfill' : 'glowstroke'), d: m[0] }, face);
    });

    // hands
    var hands = layer('hands', f3d);
    svg('circle', { 'class': 'hand l', cx: 44, cy: 196, r: 10 }, hands);
    svg('circle', { 'class': 'hand r', cx: 156, cy: 196, r: 10 }, hands);

    // gloss
    var gl = layer('gloss', f3d);
    svg('path', { d: 'M52 62Q72 44 104 44', fill: 'none', stroke: 'rgba(255,255,255,.95)', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: .8 }, gl);
    svg('ellipse', { cx: 150, cy: 150, rx: 10, ry: 5, fill: 'rgba(255,255,255,.35)', transform: 'rotate(-35 150 150)' }, gl);

    // fx glyphs
    fxBox = document.createElement('div'); fxBox.className = 'fx'; fxBox.setAttribute('aria-hidden', 'true');
    fxBox.innerHTML = '<span class="z" style="left:6px;top:30px">z</span><span class="z z2" style="left:24px;top:14px;font-size:30px">Z</span>' +
      '<span class="q" style="left:18px;top:6px;font-size:34px">?</span><span class="b" style="left:18px;top:6px;font-size:34px">!</span>' +
      '<span class="d d1" style="left:2px;top:22px">&bull;</span><span class="d d2" style="left:20px;top:14px">&bull;</span><span class="d d3" style="left:38px;top:6px">&bull;</span>' +
      '<span class="s" style="left:10px;top:20px">&#10022;</span><span class="s s2" style="left:38px;top:4px;font-size:16px">&#10023;</span>' +
      '<svg class="dr" style="position:absolute;left:14px;top:6px;opacity:0" width="14" height="20" viewBox="0 0 14 20"><path d="M7 1C7 1 1 9 1 13a6 6 0 0012 0C13 9 7 1 7 1z" fill="currentColor"/></svg>';
    // svg drop opacity driven via data-fx
    var st = document.createElement('style');
    st.textContent = '.bot[data-fx=drop] .fx svg.dr{opacity:1!important;animation:drip 1.8s ease-in infinite}';
    document.head.appendChild(st);
    fl.appendChild(fxBox);

    bubble = document.createElement('div'); bubble.className = 'bot-bubble'; bubble.setAttribute('role', 'status'); bubble.setAttribute('aria-live', 'polite'); bubble.hidden = true;
    document.body.appendChild(el); document.body.appendChild(bubble);
  }

  /* ---------------- Animation controller ---------------- */
  function applyEmotion(name) {
    var d = E[name] || E.neutral;
    el.setAttribute('data-e', name); el.setAttribute('data-mo', d.mo); el.setAttribute('data-fx', d.fx);
    el.style.setProperty('--glow', d.glow);
    el.style.setProperty('--lean', d.tilt + 'deg');
    eyes.forEach(function (e, i) {
      e.s.style.transform = 'scale(' + d.sx + ',' + d.sy + ')';
      var a = d.ta[i];
      e.lt.style.transform = 'rotate(' + a + 'deg) translateY(' + (-17 + 34 * d.lt) + 'px)';
      e.lb.style.transform = 'rotate(' + (i ? -a * .3 : a * .3) + 'deg) translateY(' + (17 - 34 * d.lb) + 'px)';
    });
    Object.keys(mouths).forEach(function (k) { mouths[k].classList.toggle('on', k === d.m); });
    S.emotion = name; kick();
  }

  /* Emotion state manager: priority + hold + automatic return to base */
  function setEmotion(name, o) {
    if (!S.enabled) return;
    o = o || {}; var p = o.prio || 1, t = now();
    if (t < S.until && p < S.prio) return;
    clearTimeout(S.timer);
    S.prio = p; S.until = t + (o.hold || 0);
    applyEmotion(name);
    if (o.hold) S.timer = setTimeout(function () { S.prio = 0; S.until = 0; applyEmotion(S.sleeping ? 'sleepy' : 'neutral'); }, o.hold);
  }
  function cooled(key, ms) { var t = now(); if (S.cool[key] && t - S.cool[key] < ms) return false; S.cool[key] = t; return true; }

  function blinkLoop() {
    if (!S.enabled) return;
    var slow = S.emotion === 'sleepy';
    el.classList.add('blink');
    setTimeout(function () {
      el.classList.remove('blink');
      if (!slow && Math.random() < .2) setTimeout(function () { el.classList.add('blink'); setTimeout(function () { el.classList.remove('blink'); }, 90); }, 160);
    }, slow ? 380 : 100);
    setTimeout(blinkLoop, (slow ? 3000 : 2200) + Math.random() * 3600);
  }

  /* Gaze + head rotation (rAF only while something is moving) */
  function kick() { if (!S.raf && document.visibilityState === 'visible') S.raf = requestAnimationFrame(tick); }
  function tick() {
    S.raf = 0;
    var d = E[S.emotion] || E.neutral;
    var idlePtr = now() - S.lastPtr > 2600;
    var gx = S.tx, gy = S.ty;
    if (idlePtr) { gx = S.look ? S.look[0] : (d.look ? d.look[0] : 0); gy = S.look ? S.look[1] : (d.look ? d.look[1] : 0); }
    if (S.emotion === 'sleepy') { gx = 0; gy = .5; }
    S.gx += (gx - S.gx) * .14; S.gy += (gy - S.gy) * .14;
    var rx = RM.matches ? 0 : -S.gy * 10, ry = RM.matches ? 0 : S.gx * 16;
    f3d.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
    S.eyesG.style.transform = 'translate(' + (S.gx * 6).toFixed(2) + 'px,' + (S.gy * 5).toFixed(2) + 'px)';
    eyes.forEach(function (e) { e.sh.setAttribute('cx', (4 + S.gx * 2).toFixed(2)); e.sh.setAttribute('cy', (-6 + S.gy * 2).toFixed(2)); });
    if (Math.abs(gx - S.gx) > .003 || Math.abs(gy - S.gy) > .003) S.raf = requestAnimationFrame(tick);
  }
  function onPointer(e) {
    if (!S.enabled || !S.cur) return;
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    S.tx = clamp((e.clientX - cx) / (innerWidth * .5), -1, 1);
    S.ty = clamp((e.clientY - cy) / (innerHeight * .5), -1, 1);
    S.lastPtr = now(); kick();
  }
  function lookAround(ms) {
    var id = ++S.lookSeq, steps = [[-.9, -.1], [.9, -.2], [-.4, .5], [.5, -.7], null], i = 0, gap = (ms || 1800) / steps.length;
    S.lastPtr = 0;
    (function next() {
      if (id !== S.lookSeq) return;
      S.look = steps[i++] || null; kick();
      if (i <= steps.length) setTimeout(next, gap); else S.look = null;
    })();
  }

  /* ---------------- Movement controller ---------------- */
  function targetFor(mode) {
    var vw = innerWidth, vh = innerHeight, mob = vw < 760, s, x, y;
    if (mode === 'hero' && S.stage) {
      var r = S.stage.getBoundingClientRect();
      s = clamp(Math.min(r.width / 200, r.height / 220) * .86, .4, 1.7);
      x = r.left + (r.width - 200 * s) / 2; y = r.top + (r.height - 220 * s) / 2 + 6;
    } else if (mode === 'peek') {
      s = mob ? .4 : .5; x = vw - 200 * s * .42; y = vh - 220 * s - (mob ? 104 : 24);
    } else {
      s = mob ? .4 : .5; x = vw - 200 * s - (mob ? 6 : 22); y = vh - 220 * s - (mob ? 98 : 22);
    }
    return { x: Math.round(x), y: Math.round(y), s: +s.toFixed(3) };
  }
  var tf = function (t) { return 'translate3d(' + t.x + 'px,' + t.y + 'px,0) scale(' + t.s + ')'; };
  function moveTo(mode, instant) {
    if (!S.enabled || !el) return;
    var prevMode = S.mode; S.mode = mode;
    var t = targetFor(mode);
    if (!S.cur) { S.cur = t; el.style.transform = tf(t); return; }
    if (instant || RM.matches) { cancelAnim(); S.cur = t; el.style.transform = tf(t); placeBubble(); return; }
    if (Math.abs(t.x - S.cur.x) < 2 && Math.abs(t.y - S.cur.y) < 2 && Math.abs(t.s - S.cur.s) < .01) return;
    cancelAnim();
    var from = S.cur, dx = t.x - from.x;
    el.style.setProperty('--lean', clamp(dx / 60, -10, 10) + 'deg');
    S.anim = el.animate([{ transform: tf(from) }, { transform: tf(t) }], { duration: 820, easing: 'cubic-bezier(.34,1.25,.64,1)', fill: 'forwards' });
    S.cur = t;
    S.anim.onfinish = function () { el.style.transform = tf(t); cancelAnim(); el.style.setProperty('--lean', (E[S.emotion] || E.neutral).tilt + 'deg'); placeBubble(); };
  }
  function cancelAnim() { if (S.anim) { try { S.anim.onfinish = null; S.anim.cancel(); } catch (e) {} S.anim = null; } }
  function followStage() {
    if (S.mode !== 'hero' || S.anim) return;
    var t = targetFor('hero'); S.cur = t; el.style.transform = tf(t); placeBubble();
  }
  function baseMode() { return S.peek ? 'peek' : (S.stageVisible ? 'hero' : 'corner'); }

  /* ---------------- Dialogue manager ---------------- */
  function say(text, ms) {
    if (!S.enabled || !text) return;
    var t = now();
    if (t - S.bubbleAt < 9000 || S.bubbles >= 10) return; // cooldown + per-session cap
    S.bubbleAt = t; S.bubbles++;
    bubble.textContent = text; bubble.hidden = false;
    placeBubble();
    requestAnimationFrame(function () { bubble.classList.add('on'); });
    clearTimeout(S.bubbleTimer);
    S.bubbleTimer = setTimeout(hideBubble, ms || Math.max(3200, text.length * 55));
  }
  function hideBubble() { bubble.classList.remove('on'); setTimeout(function () { if (!bubble.classList.contains('on')) bubble.hidden = true; }, 320); }
  function placeBubble() {
    if (!bubble || bubble.hidden || !S.cur) return;
    var w = bubble.offsetWidth, h = bubble.offsetHeight, c = S.cur;
    var bw = 200 * c.s, bh = 220 * c.s;
    var x = clamp(c.x + bw / 2 - w / 2, 12, innerWidth - w - 12);
    var y = c.y - h - 8;
    if (y < 84) y = c.y + bh + 6;
    bubble.style.transform = '';
    bubble.style.left = x + 'px'; bubble.style.top = y + 'px';
  }

  function confetti() {
    if (RM.matches || !S.cur) return;
    var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .35;
    var cols = ['#46dcff', '#8b6bff', '#ff5fa2', '#d4ff5e', '#ffffff'];
    for (var i = 0; i < 30; i++) {
      var c = document.createElement('i'); c.className = 'cf'; c.style.background = cols[i % cols.length];
      c.style.left = cx + 'px'; c.style.top = cy + 'px'; document.body.appendChild(c);
      var a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 190;
      var an = c.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: 'translate(' + Math.cos(a) * v + 'px,' + (Math.sin(a) * v - 70) + 'px) rotate(' + (Math.random() * 540) + 'deg)', opacity: 1, offset: .6 },
        { transform: 'translate(' + Math.cos(a) * v * 1.1 + 'px,' + (Math.sin(a) * v + 140) + 'px) rotate(720deg)', opacity: 0 }],
        { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' });
      an.onfinish = (function (n) { return function () { n.remove(); }; })(c);
    }
  }

  /* ---------------- Event handling ---------------- */
  function onEvent(ev) {
    if (!S.enabled) return;
    var d = ev.detail || {}, p = location.pathname;
    switch (d.type) {
      case 'page:ready':
        if (!ss('ec-welcomed')) {
          ss('ec-welcomed', '1');
          setEmotion('welcoming', { hold: 2800, prio: 3 });
          setTimeout(function () { say(pick(LINES.welcome)); }, 900);
        } else if (cooled('back', 45000) && d.returning) {
          setEmotion('welcoming', { hold: 2200, prio: 3 }); setTimeout(function () { say(pick(LINES.back)); }, 700);
        }
        break;
      case 'section:new':
        setEmotion('curious', { hold: 2400, prio: 2 }); lookAround(1600);
        setTimeout(function () { say(pick(LINES.path[p] || LINES.path.def)); }, 800);
        break;
      case 'search:open': setEmotion('curious', { hold: 2000, prio: 3 }); lookAround(1800); say(pick(LINES.search), 2200); break;
      case 'search:close': break;
      case 'form:focus': S.peek = true; moveTo('peek'); break;
      case 'form:blur': S.peek = false; moveTo(baseMode()); break;
      case 'form:sent':
        S.peek = false; moveTo(baseMode());
        if (d.kind === 'apply') {
          setEmotion('celebrating', { hold: 3400, prio: 5 }); setTimeout(confetti, 250);
          say(LINES.apply[0] + (d.ref ? ' Reference ' + d.ref + '.' : ''), 5200);
        } else { setEmotion('happy', { hold: 2600, prio: 4 }); say(pick(LINES.feedback)); }
        break;
      case 'form:error': setEmotion('concerned', { hold: 3600, prio: 5 }); S.bubbleAt = 0; say(pick(LINES.err)); break;
      case 'status:down':
        if (cooled('down:' + d.name, 600000)) { setEmotion('concerned', { hold: 4200, prio: 4 }); say((d.name || 'A service') + ' is not responding right now.', 5200); }
        break;
      case 'copy:ok': setEmotion('happy', { hold: 1400, prio: 3 }); break;
      case 'ui:thinking': setEmotion('thinking', { hold: d.ms || 1600, prio: 2 }); break;
    }
  }

  /* ---------------- Idle behaviour ---------------- */
  function activity() {
    var t = now(); S.lastActivity = t;
    if (S.sleeping) {
      S.sleeping = false; S.prio = 0; S.until = 0;
      setEmotion('surprised', { hold: 700, prio: 3 });
      setTimeout(function () { setEmotion('welcoming', { hold: 2000, prio: 3 }); S.bubbleAt = 0; say(pick(LINES.wake), 2600); }, 760);
    }
  }
  function idleLoop() {
    if (!S.enabled) return;
    var idle = now() - S.lastActivity;
    if (!S.sleeping && idle > 45000 && S.prio < 2) { S.sleeping = true; setEmotion('sleepy', { prio: 1 }); }
    else if (!S.sleeping && idle > 7000 && S.emotion === 'neutral' && !S.anim && Math.random() < .5) {
      pick([function () { lookAround(1700); }, function () { el.classList.add('wig'); setTimeout(function () { el.classList.remove('wig'); }, 750); },
        function () { setEmotion('curious', { hold: 1800, prio: 1 }); }, function () { setEmotion('thinking', { hold: 1600, prio: 1 }); }])();
    }
    setTimeout(idleLoop, 8000 + Math.random() * 6000);
  }

  /* ---------------- Init / toggle ---------------- */
  function save() { if (S.cur) ss('ec-bot-pos', JSON.stringify(S.cur)); }
  function init() {
    build();
    S.stage = document.getElementById('bot-stage');
    var saved = null; try { saved = JSON.parse(ss('ec-bot-pos') || 'null'); } catch (e) {}
    S.mode = baseMode();
    if (saved) { S.cur = saved; el.style.transform = tf(saved); }
    applyEmotion('neutral');
    el.style.opacity = '';
    if (S.stage && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        S.stageVisible = es[0].intersectionRatio > .35; if (!S.peek) moveTo(baseMode());
      }, { threshold: [0, .2, .35, .5, .8] }).observe(S.stage);
    } else S.stageVisible = false;
    // settle into the correct spot for this page (animates from the previous page position)
    requestAnimationFrame(function () { moveTo(baseMode(), !saved); });
    el.addEventListener('click', function () {
      activity(); S.bubbleAt = 0;
      setEmotion(pick(['happy', 'excited', 'surprised']), { hold: 1800, prio: 3 });
      say(pick(LINES.click));
    });
    addEventListener('pointermove', onPointer, { passive: true });
    ['keydown', 'pointerdown', 'scroll', 'touchstart', 'wheel'].forEach(function (n) { addEventListener(n, activity, { passive: true }); });
    addEventListener('pointermove', function () { if (S.sleeping) activity(); }, { passive: true });
    addEventListener('resize', function () { moveTo(baseMode(), true); });
    var sc = 0; addEventListener('scroll', function () { if (!sc) sc = requestAnimationFrame(function () { sc = 0; followStage(); }); }, { passive: true });
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') S.hiddenAt = now();
      else { kick(); if (S.hiddenAt && now() - S.hiddenAt > 20000) onEvent({ detail: { type: 'page:ready', returning: true } }); }
    });
    addEventListener('ec:event', onEvent);
    setTimeout(blinkLoop, 1800); setTimeout(idleLoop, 9000);
  }
  function setEnabled(on) {
    S.enabled = !!on; ls('ec-bot', on ? 'on' : 'off');
    if (!on) { if (el) { save(); el.remove(); bubble.remove(); el = null; } return; }
    location.reload();
  }
  window.ECBot = { enabled: S.enabled, setEnabled: setEnabled };
  if (!S.enabled) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
