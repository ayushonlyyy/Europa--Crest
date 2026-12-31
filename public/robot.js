/* Marie — Europa Crest's companion cat. Canvas-drawn, faux-3D, driven by a spring-physics loop.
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
  var MOUTH = { // cat "w" mouths, drawn in a 34x14 box
    smile: 'M6 3 Q11.5 12 17 5 Q22.5 12 28 3', grin: 'M7 3 Q12 6 17 5 Q22 6 27 3 Q27 14 17 14 Q7 14 7 3 Z', flat: 'M12 8 H22', o: 'M13 7 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0',
    bigo: 'M11 7 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0', wavy: 'M5 8 Q9.5 2 14 8 T23 8 T29 8', side: 'M9 9 Q15 9 25 5', doze: 'M12 5 Q14.5 8.5 17 5 Q19.5 8.5 22 5',
    soft: 'M8 5 Q12.5 10 17 5 Q21.5 10 26 5', smirk: 'M8 6 Q12 10 17 5 Q23 9 27 3', frown: 'M10 11 Q17 4 24 11'
  };
  var D = { lt: 0, ltr: 0, lb: 0, ex: 1, eh: 1, esl: 1, esr: 1, roll: 0, pitch: 0, amp: 1, speed: 1, aL: [0, 0], aR: [0, 0], fx: '', ear: [0, 0], tail: [.25, 1.2, .35], pup: 3.2 };
  function M(o) { var m = {}, k; for (k in D) m[k] = D[k]; for (k in o) m[k] = o[k]; return m; }
  var MOODS = {
    neutral:   M({ glow: '#FFB9DA', mouth: 'soft' }),
    happy:     M({ glow: '#FFC9A3', lb: 54, ex: 1.05, eh: 1.05, mouth: 'smile', pitch: -2, amp: 1.2, speed: 1.2, aL: [-6, -8], aR: [10, -40], ear: [-2, -2], tail: [.85, 2.2, .6], pup: 3.8 }),
    curious:   M({ glow: '#B5C4FF', eh: 1.08, esl: 1.18, esr: .86, mouth: 'o', roll: -8, aR: [4, -4], fx: '?', ear: [-6, 6], tail: [.4, 1.2, .4], pup: 4.5 }),
    excited:   M({ glow: '#FFD36B', ex: 1.18, eh: 1.18, mouth: 'grin', pitch: -4, amp: 1.6, speed: 2, aL: [-8, -46], aR: [8, -46], fx: '✦', bounce: true, wig: true, ear: [-6, -6], tail: [1, 3.2, .8], pup: 5 }),
    confused:  M({ glow: '#F2A889', lt: 30, ltr: -14, eh: .95, esr: .78, mouth: 'wavy', roll: 9, pitch: 2, amp: .8, speed: .9, fx: '?', ear: [20, -6], tail: [-.1, .8, .2], pup: 3 }),
    sleepy:    M({ glow: '#9AA6E6', lt: 64, mouth: 'doze', roll: 3, pitch: 10, amp: .55, speed: .5, aL: [0, 6], aR: [0, 6], fx: 'z', ear: [20, 20], tail: [-.6, .5, .15], pup: 2 }),
    thinking:  M({ glow: '#C7A8FF', lt: 20, ltr: 8, mouth: 'side', roll: 5, pitch: -3, amp: .9, aR: [-18, -52], fx: '…', look: [.7, -.8], ear: [-5, 2], tail: [.2, .9, .25] }),
    surprised: M({ glow: '#FFE98A', ex: 1.25, eh: 1.32, mouth: 'bigo', pitch: -6, amp: 1.3, speed: 1.3, aL: [-12, -30], aR: [12, -30], fx: '!', ear: [-10, -10], tail: [.9, .1, 0], pup: 7.5 }),
    love:      M({ glow: '#FF8FB8', lb: 40, ex: 1.1, eh: 1.1, mouth: 'smile', roll: -5, amp: 1.2, speed: 1.1, aL: [-4, -12], aR: [14, -24], fx: '♥', ear: [4, 4], tail: [.7, 1.6, .5], pup: 6.5 }),
    proud:     M({ glow: '#F7D774', lb: 60, mouth: 'smile', pitch: -9, amp: .9, aL: [-10, -6], aR: [10, -6], fx: '★', ear: [-4, -4], tail: [.95, .9, .25], pup: 3.4 }),
    wink:      M({ glow: '#FF9ED2', lbR: 64, ltR: 0, mouth: 'smirk', roll: 6, aR: [12, -36], fx: '✧', ear: [-2, 8], tail: [.7, 2, .6], pup: 3.6 }),
    smug:      M({ glow: '#9ADCFF', lt: 40, mouth: 'smirk', roll: -5, pitch: -3, amp: .8, ear: [12, 12], tail: [.5, .7, .35], pup: 2.6 }),
    laugh:     M({ glow: '#AEF0B8', lb: 56, mouth: 'grin', amp: 1.5, speed: 2.2, aL: [-6, -16], aR: [6, -16], fx: 'ha', bounce: true, wig: true, ear: [-4, -4], tail: [.9, 3, .8], pup: 3.8 }),
    worried:   M({ glow: '#C8B1F0', lt: 26, ltr: -18, mouth: 'frown', pitch: 4, amp: .7, speed: .8, aL: [2, 4], aR: [-2, 4], ear: [26, 26], tail: [-.7, .6, .15], pup: 5.5 })
  };
  Object.assign(MOODS, {
    shy: M({ glow:'#FFB3C7', lt:24, mouth:'soft', roll:11, pitch:8, amp:.7, ear:[14,14], tail:[-.3,.7,.3], pup:6 }),
    sad: M({ glow:'#B9C4E8', lt:34, ltr:-20, mouth:'frown', pitch:11, amp:.5, speed:.6, ear:[30,30], tail:[-.8,.4,.1], pup:6.5 }),
    mischievous: M({ glow:'#E4D5C4', lt:36, ltr:14, mouth:'smirk', roll:-9, ear:[-8,14], tail:[.9,2.6,.7], pup:6 }),
    relaxed: M({ glow:'#FFD9C9', lb:68, mouth:'smile', roll:4, amp:.6, speed:.6, ear:[8,8], tail:[.1,.7,.35] }),
    playful: M({ glow:'#FF9ED2', ex:1.15, eh:1.15, mouth:'grin', roll:13, amp:1.5, speed:1.8, aR:[16,-42], bounce:true, ear:[-8,6], tail:[1,3,.8], pup:7 }),
    blushing: M({ glow:'#FF8FB8', lb:52, mouth:'wavy', roll:-8, pitch:6, fx:'♥', ear:[16,16], tail:[.3,1,.4], pup:5 }),
    celebrating: M({ glow:'#FFD36B', lb:56, mouth:'grin', pitch:-7, amp:1.7, speed:2.3, aL:[-16,-52], aR:[16,-52], fx:'✦', bounce:true, wig:true, ear:[-9,-9], tail:[1,3.4,.9] })
  });
  var GROUPS = {
    happy: ['happy', 'laugh', 'wink', 'proud', 'love'], excited: ['excited', 'laugh', 'surprised', 'proud'], curious: ['curious', 'surprised', 'smug'],
    confused: ['confused', 'worried'], thinking: ['thinking', 'smug']
  };
  var recent = [];
  function vary(m) {
    var g = GROUPS[m] || [m], c = g.filter(function (x) { return recent.indexOf(x) < 0; }); if (!c.length) c = g.filter(function (x) { return x !== recent[recent.length - 1]; }); if (!c.length) c = g;
    return pick(c);
  }

  /* ---- Canvas renderer: one <canvas>, faux-3D via parallax layers (no DOM layers, no per-frame layout) ---- */
  var PI = Math.PI, RAD = PI / 180, LID = '#0b1022', DPR = Math.min(window.devicePixelRatio || 1, 3), KS = clamp(DPR * 1.2, 1.5, 2.4), KC = clamp(DPR * .55, 1, 1.6);
  var lite = false, bots = [], pointer = { x: innerWidth / 2, y: innerHeight / 3, moved: 0, has: false }, focusPt = null, focusUntil = 0;
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  var PATHS = {}; Object.keys(MOUTH).forEach(function (k) { try { PATHS[k] = new Path2D(MOUTH[k]); } catch (e) {} });
  function lerpc(a, b, k) { return a + (b - a) * k; }
  var SG = {};
  function shell(c, w, h, k) { // depth-shaded gradient cached per (size, depth step)
    var kq = Math.round(k * 16), key = w + 'x' + h + ':' + kq; if (SG[key]) return SG[key]; k = kq / 16;
    var m = function (hi, lo) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(lo[i] + (hi[i] - lo[i]) * k); }).join(',') + ')'; };
    var g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, m([254, 249, 253], [130, 112, 150])); g.addColorStop(.6, m([238, 226, 246], [104, 88, 128])); g.addColorStop(1, m([212, 194, 232], [78, 64, 102])); return (SG[key] = g);
  }
  var GC = {};
  function cached(name, make) { return GC[name] || (GC[name] = make()); }
  function makeSphere() { var s = document.createElement('canvas'); s.width = s.height = Math.round(26 * KS); var c = s.getContext('2d'); c.scale(KS, KS);
    var g = c.createRadialGradient(8.5, 7.5, 1, 13, 13, 14); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#f9d9e1'); g.addColorStop(1, '#dc9daf'); c.fillStyle = g; c.beginPath(); c.arc(13, 13, 12.5, 0, PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#ff9dbd'; c.beginPath(); c.ellipse(13, 15.5, 4.6, 3.8, 0, 0, PI * 2); c.fill(); [[8.2, 9.6], [13, 7.8], [17.8, 9.6]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 1.9, 0, PI * 2); c.fill(); }); return s; }
  var SPHERE = null;

  function Robot(host) {
    host.insertAdjacentHTML('beforeend', '<div class="bot-slot"><div class="bot" data-mood="neutral" aria-hidden="true"><canvas></canvas></div></div><div class="bubble" aria-hidden="true"></div>');
    this.slot = host.querySelector('.bot-slot'); this.el = host.querySelector('.bot'); this.bubble = host.querySelector('.bubble'); this.host = host;
    this.cv = this.el.querySelector('canvas'); this.c = this.cv.getContext('2d'); if (!SPHERE) SPHERE = makeSphere();
    this.s = { ry: new Spring(120, 15), rx: new Spring(120, 15), rz: new Spring(90, 12), gx: new Spring(220, 22), gy: new Spring(220, 22), bounce: new Spring(260, 12), spin: new Spring(70, 9), aLx: new Spring(150, 13), aLy: new Spring(150, 13), aRx: new Spring(150, 13), aRy: new Spring(150, 13), ant: new Spring(110, 5), earL: new Spring(220, 9), earR: new Spring(220, 9) };
    this.t = rand(0, 10); this.blinkAt = 1.5; this.blinkUntil = 0; this.bl = 1; this.wander = { x: 0, y: 0, until: 0 }; this.lean = 0; this.n = 0; this.K = 0;
    this.cur = { ltL: 0, ltR: 0, ltr: 0, lbL: 0, lbR: 0, ex: 1, eh: 1, esl: 1, esr: 1, rgb: hex('#FFB9DA'), pop: 1, cheek: .2, fx: 0, pup: 3.2, tu: .25 }; this.twitchAt = 2;
    this.mood = 'neutral'; this.base = 'neutral'; this.mouthKey = 'soft'; this.setMood('neutral'); bots.push(this);
  }
  Robot.prototype.fitK = function (s) { var K = s < .7 ? KC : KS; if (K !== this.K) { this.K = K; this.cv.width = Math.round(200 * K); this.cv.height = Math.round(284 * K); } };
  Robot.prototype.setMood = function (m, hold) {
    var d = MOODS[m] || MOODS.neutral; this.mood = m; this.cfg = d; this.el.dataset.mood = m;
    this.tg = { ltL: d.ltL !== undefined ? d.ltL : d.lt, ltR: d.ltR !== undefined ? d.ltR : d.lt, ltr: d.ltr, lbL: d.lbL !== undefined ? d.lbL : d.lb, lbR: d.lbR !== undefined ? d.lbR : d.lb, ex: d.ex, eh: d.eh, esl: d.esl, esr: d.esr, rgb: hex(d.glow), pup: d.pup, tu: d.tail[0], cheek: /happy|excited|love|laugh|proud|wink/.test(m) ? .6 : .2 };
    if (this.mouthKey !== d.mouth) { this.mouthKey = d.mouth; this.cur.pop = .55; }
    this.s.rz.t = d.roll; this.s.rx.t = d.pitch;
    this.s.aLx.t = d.aL[0]; this.s.aLy.t = d.aL[1]; this.s.aRx.t = d.aR[0]; this.s.aRy.t = d.aR[1];
    if (d.bounce) this.s.bounce.v = -120; this.fxText = d.fx; this.fxAt = this.t;
    clearTimeout(this.rev); if (hold) this.rev = setTimeout(function () { this.setMood(this.base); }.bind(this), hold);
  };
  Robot.prototype.gazeTarget = function (now) {
    if (this.cfg.look) return this.cfg.look;
    var p = fly.pos, cx = p ? p.x + 100 * p.s : innerWidth / 2, cy = p ? p.y + 84 * p.s : innerHeight / 3, tx, ty;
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
    var c = this.cfg, s = this.s, g = this.gazeTarget(now), cur = this.cur, tg = this.tg; this.t += dt * c.speed; var t = this.t, asleep = this.mood === 'sleepy';
    s.ry.t = g[0] * (asleep ? 6 : 20); s.gx.t = g[0]; s.gy.t = g[1]; s.rx.t = c.pitch - g[1] * 12;
    var ry = s.ry.step(dt), rx = s.rx.step(dt), rz = s.rz.step(dt) + g[0] * -3 + this.lean, gx = s.gx.step(dt), gy = s.gy.step(dt), bn = s.bounce.step(dt);
    if (c.bounce && s.bounce.t === 0 && Math.abs(s.bounce.x) < .5) s.bounce.v = -170;
    var sp = s.spin.step(dt); if (s.spin.t && Math.abs(s.spin.t - sp) < .6 && Math.abs(s.spin.v) < 1) { s.spin.x = s.spin.t = 0; s.spin.v = 0; sp = 0; }
    var fl = reduced ? 0 : Math.sin(t * 1.5) * 5 * c.amp, br = reduced ? 0 : Math.sin(t * 2.1) * .012 * c.amp;
    var sw = reduced ? 0 : Math.sin(t * 1.5 + 1) * 3, aLx = s.aLx.step(dt), aLy = s.aLy.step(dt) + sw + fl * .4, aRx = s.aRx.step(dt), aRy = s.aRy.step(dt) - sw + fl * .4;
    // ears: mood pose + a little life (random twitch, wiggle when laughing)
    var nowS = now / 1000, wig = c.wig && !reduced ? Math.sin(t * 16) * 5 : 0;
    s.earL.t = c.ear[0] + wig; s.earR.t = c.ear[1] - wig;
    if (nowS > this.twitchAt && !reduced) { (Math.random() < .5 ? s.earL : s.earR).v += rand(180, 320) * (Math.random() < .5 ? -1 : 1); this.twitchAt = nowS + rand(3, 7); }
    var eL = s.earL.step(dt), eR = s.earR.step(dt);
    var k = 1 - Math.exp(-dt * 12), kc = 1 - Math.exp(-dt * 5);
    ['ltL', 'ltR', 'ltr', 'lbL', 'lbR', 'ex', 'eh', 'esl', 'esr', 'cheek', 'pup', 'tu'].forEach(function (n) { cur[n] = lerpc(cur[n], tg[n], k); });
    for (var i = 0; i < 3; i++) cur.rgb[i] = lerpc(cur.rgb[i], tg.rgb[i], kc); cur.pop = lerpc(cur.pop, 1, 1 - Math.exp(-dt * 14));
    if (nowS > this.blinkAt && !asleep) { this.blinkUntil = nowS + .11; this.blinkAt = nowS + rand(2, 5.5); if (Math.random() < .22) this.blinkAt = nowS + .28; }
    this.bl = lerpc(this.bl, nowS < this.blinkUntil ? .08 : 1, 1 - Math.exp(-dt * 45));
    var busy = now - pointer.moved < 1500 || (focusPt && now < focusUntil) || this.mood !== 'neutral' || this.bubble.classList.contains('on');
    if (!this.K || ++this.n % (lite ? (busy ? 3 : 4) : (busy ? 2 : 3))) return; // canvas: 30fps when busy, 20fps when idle (movement stays 60fps via CSS transform)
    this.draw(t, ry, rx, rz, gx, gy, bn + fl, sp, br, eL, eR, aLx, aLy, aRx, aRy);
  };
  function heart(c) { c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-17, -2, -10, -15, 0, -6); c.bezierCurveTo(10, -15, 17, -2, 0, 9); c.closePath(); }
  var FUR = '#fbdfe6', RIM = 'rgba(190,112,134,.9)', PLUM = '#4b3566';
  function earPath(c, o) { c.beginPath(); c.moveTo(-24 + o, 16 - o * .4); c.quadraticCurveTo(-30 + o, -30 + o * 2, -9, -58 + o * 3.4); c.quadraticCurveTo(10, -38 + o * 2, 24 - o, -16 + o * .4); c.closePath(); }
  Robot.prototype.draw = function (t, ry, rx, rz, gx, gy, lift, sp, br, eL, eR, aLx, aLy, aRx, aRy) {
    var K = this.K, c = this.c, cur = this.cur, rgb = cur.rgb, cfg = this.cfg, col = 'rgb(' + (rgb[0] | 0) + ',' + (rgb[1] | 0) + ',' + (rgb[2] | 0) + ')', colA = function (a) { return 'rgba(' + (rgb[0] | 0) + ',' + (rgb[1] | 0) + ',' + (rgb[2] | 0) + ',' + a + ')'; };
    c.setTransform(K, 0, 0, K, 0, 36 * K); c.clearRect(0, -36, 200, 284);
    var sh = 1 - lift * .02; c.fillStyle = 'rgba(0,0,0,' + clamp(.42 - lift * .015, .12, .45).toFixed(2) + ')'; c.beginPath(); c.ellipse(100, 230, 60 * sh, 6.5 * sh, 0, 0, PI * 2); c.fill();
    c.save(); c.translate(0, lift * .8);
    c.lineJoin = 'round'; c.lineCap = 'round';
    var bodyFill = cached('body', function () { var g = c.createLinearGradient(56, 138, 144, 232); g.addColorStop(0, '#fff0f3'); g.addColorStop(.55, '#f7d0da'); g.addColorStop(1, '#e5a9ba'); return g; });
    // ---- tail (behind) ----
    var tl = cfg.tail, sway = reduced ? 0 : Math.sin(t * tl[1] * 3) * tl[2], up = cur.tu, ex = 176 + sway * 10, ey = 160 - up * 46 + Math.abs(sway) * 4;
    c.beginPath(); c.moveTo(138, 216); c.bezierCurveTo(176, 226, 190 + sway * 3, 200 - up * 18, ex, ey); c.strokeStyle = RIM; c.lineWidth = 17; c.stroke(); c.strokeStyle = '#f8d5de'; c.lineWidth = 14; c.stroke();
    c.fillStyle = '#efbccb'; c.beginPath(); c.arc(ex, ey, 7.2, 0, PI * 2); c.fill(); c.strokeStyle = RIM; c.lineWidth = 1.6; c.stroke();
    // ---- haunches + body (sitting pose) ----
    c.fillStyle = bodyFill; c.strokeStyle = RIM; c.lineWidth = 2.2;
    [[62, 209], [138, 209]].forEach(function (p) { c.beginPath(); c.ellipse(p[0], p[1], 21, 21, 0, 0, PI * 2); c.fill(); c.stroke(); });
    [[66, 228], [134, 228]].forEach(function (p) { c.beginPath(); c.ellipse(p[0], p[1], 14, 6.6, 0, 0, PI * 2); c.fill(); c.stroke(); });
    c.save(); c.translate(100, 184); c.scale(1 + br, 1 - br); c.translate(-100, -184);
    c.beginPath(); c.moveTo(100, 138); c.bezierCurveTo(131, 138, 143, 166, 147, 192); c.bezierCurveTo(151, 218, 130, 231, 100, 231); c.bezierCurveTo(70, 231, 49, 218, 53, 192); c.bezierCurveTo(57, 166, 69, 138, 100, 138); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = cached('belly', function () { var g = c.createRadialGradient(100, 190, 4, 100, 196, 40); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); return g; }); c.beginPath(); c.ellipse(100, 196, 32, 34, 0, 0, PI * 2); c.fill();
    // glowing heart on the chest (shows her mood colour)
    var pulse = 1 + (reduced ? 0 : Math.sin(t * 2) * .07); c.save(); c.translate(100, 180); c.scale(pulse * .85, pulse * .85);
    var hg = c.createRadialGradient(0, 0, 4, 0, 0, 24); hg.addColorStop(0, colA(.38)); hg.addColorStop(1, colA(0)); c.fillStyle = hg; c.fillRect(-24, -24, 48, 48);
    var g = c.createRadialGradient(-4, -5, 1, 0, 0, 14); g.addColorStop(0, '#fff'); g.addColorStop(.5, col); g.addColorStop(1, colA(.7)); c.fillStyle = g; heart(c); c.fill(); c.restore();
    c.restore();
    // ---- front legs / paws (they lift with the mood) ----
    var legs = [[78, 170, 86 + aLx * .8, clamp(222 + aLy * 1.5, 150, 226)], [122, 170, 114 + aRx * .8, clamp(222 + aRy * 1.5, 150, 226)]];
    legs.forEach(function (l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.strokeStyle = RIM; c.lineWidth = 20; c.stroke(); c.strokeStyle = '#fadbe3'; c.lineWidth = 17; c.stroke(); });
    if (SPHERE) legs.forEach(function (l) { c.drawImage(SPHERE, l[2] - 12.5, l[3] - 12.5, 25, 25); });
    // ---- collar + bell ----
    var bell = Math.sin(t * 3) * 1.6 + ry * .05; c.fillStyle = '#ff8fb8'; rr(c, 74, 139, 52, 8, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; rr(c, 76, 140, 48, 2.4, 1.2); c.fill();
    c.fillStyle = '#f7c948'; c.beginPath(); c.arc(100 + bell, 153, 5.6, 0, PI * 2); c.fill(); c.fillStyle = '#c9971d'; c.fillRect(97.4 + bell, 152.6, 5.2, 1.1); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(98.3 + bell, 151.2, 1.3, 0, PI * 2); c.fill();
    // ---- head (a soft round cat head, no helmet) ----
    var yaw = (ry + sp) * RAD, hc = Math.cos(yaw), hs = Math.sin(yaw), hw = Math.max(.3, Math.abs(hc)), ps = Math.sin(rx * RAD);
    var sh = c.createRadialGradient(100, 228, 2, 100, 228, 56); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalCompositeOperation = 'destination-over'; c.fillStyle = sh; c.fillRect(44, 214, 112, 18); c.restore();
    c.save(); c.strokeStyle = 'rgba(190,112,134,.3)'; c.lineWidth = 1; c.lineCap = 'round'; c.beginPath(); for (var f = 0; f < 46; f++) { var bx = 74 + (f * 29 % 53), by = 160 + (f * 17 % 48); c.moveTo(bx, by); c.quadraticCurveTo(bx + (bx - 100) * .08, by + 3, bx + (bx - 100) * .14, by + 6); } c.stroke(); c.restore();
    c.save(); c.translate(100, 84 + Math.sin(t * 1.7) * 1.3); c.rotate(rz * RAD + Math.sin(t * .53) * .022);
    // ears (behind head), mood pose; parallax opposite to the face
    [[-1, eL], [1, eR]].forEach(function (e) { var sd = e[0]; c.save(); c.translate(sd * 46 * hw - hs * 7, -38 + ps * 5); c.rotate(sd * e[1] * RAD); c.scale(-sd * hw, 1);
      c.fillStyle = cached('earOuter', function () { var g = c.createLinearGradient(-24, -58, 24, 16); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#efbccb'); return g; }); earPath(c, 0); c.fill(); c.strokeStyle = RIM; c.lineWidth = 2.2; c.stroke();
      c.fillStyle = cached('earIn', function () { var g = c.createLinearGradient(-14, -44, 12, 10); g.addColorStop(0, '#ffc9dc'); g.addColorStop(1, '#ff9dc0'); return g; }); earPath(c, 6.5); c.fill(); c.strokeStyle = 'rgba(255,250,252,.85)'; c.lineWidth = 1; c.beginPath(); for (var h = -3; h <= 3; h++) { c.moveTo(h * 2.5 - 2, 3); c.quadraticCurveTo(h * 4 - 3, -9, h * 4.5 - 5, -18 - (3 - Math.abs(h)) * 3); } c.stroke(); c.restore(); });
    c.scale(hw * .1 + .9, 1);
    // cheek tufts
    c.fillStyle = '#fbdfe6'; c.strokeStyle = RIM; c.lineWidth = 2.2;
    [-1, 1].forEach(function (sd) { [[71, 30, 13, 8.5, .55], [66, 41, 11, 7.5, .3], [75, 20, 9, 6.5, .8]].forEach(function (e) { c.beginPath(); c.ellipse(sd * e[0], e[1], e[2], e[3], sd * e[4], 0, PI * 2); c.fill(); c.stroke(); }); });
    // head
    c.fillStyle = cached('head', function () { var g = c.createRadialGradient(-26, -34, 6, 0, 4, 82); g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#fbdfe6'); g.addColorStop(1, '#ecb4c4'); return g; });
    c.beginPath(); c.ellipse(0, 0, 76, 61, 0, 0, PI * 2); c.fill(); c.strokeStyle = RIM; c.lineWidth = 2.4; c.stroke();
    c.lineWidth = 1.1; c.lineCap = 'round'; c.strokeStyle = 'rgba(190,112,134,.45)'; c.beginPath();
    for (var k = 0; k < 64; k++) { var an = k / 64 * PI * 2, co = Math.cos(an), si = Math.sin(an), ln = 4 + (k * 7 % 5); c.moveTo(co * 73, si * 58); c.lineTo(co * (73 + ln), si * (58 + ln) + 2); }
    for (var q = 0; q < 26; q++) { var fx = (q * 37 % 110) - 55, fy = -48 + (q * 13 % 24); c.moveTo(fx, fy); c.lineTo(fx + fx * .05, fy - 5); }
    c.stroke();
    c.save(); c.beginPath(); c.ellipse(0, 0, 76, 61, 0, 0, PI * 2); c.clip(); c.fillStyle = cached('headShade', function () { var g = c.createLinearGradient(0, 8, 0, 62); g.addColorStop(0, 'rgba(150,120,190,0)'); g.addColorStop(1, 'rgba(150,120,190,.3)'); return g; }); c.fillRect(-80, -64, 160, 128);
    // forehead stripes (tabby touch in the mood colour)
    c.strokeStyle = colA(.35); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -56); c.lineTo(0, -40); c.moveTo(-11, -55); c.lineTo(-8, -43); c.moveTo(11, -55); c.lineTo(8, -43); c.stroke(); c.restore();
    if (hc > .12) {
      var fx = hs * 42 + gx * 5, fy = -ps * 30 + gy * 3; c.save(); c.translate(fx, fy); c.scale(Math.max(.55, hc), 1);
      // blush
      c.fillStyle = 'rgba(255,143,176,' + (cur.cheek * .55).toFixed(2) + ')'; c.beginPath(); c.ellipse(-47, 20, 11, 6.5, 0, 0, PI * 2); c.ellipse(47, 20, 11, 6.5, 0, 0, PI * 2); c.fill();
      // muzzle
      c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.ellipse(0, 25, 22, 14, 0, 0, PI * 2); c.fill();
      // whiskers
      var wk = reduced ? 0 : Math.sin(t * 2.4) * 1; c.strokeStyle = 'rgba(120,92,156,.6)'; c.lineWidth = 1.5; c.beginPath();
      [-1, 1].forEach(function (sd) { c.moveTo(sd * 40, 20); c.lineTo(sd * 80, 12 + wk); c.moveTo(sd * 42, 27); c.lineTo(sd * 84, 27 + wk * .5); c.moveTo(sd * 40, 34); c.lineTo(sd * 78, 42 - wk); }); c.stroke();
      this.eye(c, -27, 2, cur.esl, cur.ltL, cur.lbL, 1, col, colA); this.eye(c, 27, 2, cur.esr, cur.ltR, cur.lbR, -1, col, colA);
      // soft muzzle, whisker dots and fine forehead fur
      [-1, 1].forEach(function (d) { var mg = c.createRadialGradient(d * 8, 21, 1, d * 8, 22, 13); mg.addColorStop(0, 'rgba(255,255,255,.95)'); mg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = mg; c.beginPath(); c.ellipse(d * 8, 22, 13, 10, 0, 0, PI * 2); c.fill(); c.fillStyle = 'rgba(150,75,100,.45)'; for (var j = 0; j < 3; j++) { c.beginPath(); c.arc(d * (11 + j * 3), 20 + (j % 2) * 3, .8, 0, PI * 2); c.fill(); } });
      c.strokeStyle = 'rgba(214,126,152,.4)'; c.lineWidth = 2.2; c.beginPath(); [-9, 0, 9].forEach(function (m) { c.moveTo(m, -46); c.quadraticCurveTo(m * .8, -37, m * .65, -30 + Math.abs(m) * .4); }); c.stroke();
      // nose, philtrum, mouth
      c.fillStyle = '#ff8fb4'; c.strokeStyle = '#ff8fb4'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4.4, 15.5); c.lineTo(4.4, 15.5); c.lineTo(0, 20.4); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(122,74,120,.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 20.6); c.lineTo(0, 24.4); c.stroke();
      var P = PATHS[this.mouthKey]; if (P) { c.save(); c.translate(0, 22.5); c.scale(.9, .9 * cur.pop); c.translate(-17, 0); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#8a4f86'; c.lineWidth = 2.6; c.stroke(P);
        if (this.mouthKey === 'grin') { c.fillStyle = '#e0668a'; c.fill(P); } c.restore(); }
      c.restore();
      // bow on the right ear
      c.save(); c.translate(fx * .4 + 46 * hw, -52); c.rotate(.35); c.scale(Math.max(.55, hc), 1);
      c.fillStyle = '#ff7fae'; c.beginPath(); c.ellipse(-11, 0, 12, 7.6, -.35, 0, PI * 2); c.ellipse(11, 0, 12, 7.6, .35, 0, PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(-12, -2, 5.4, 2.6, -.35, 0, PI * 2); c.ellipse(10, -2, 5.4, 2.6, .35, 0, PI * 2); c.fill();
      c.fillStyle = '#ff5f98'; c.beginPath(); c.arc(0, 0, 5, 0, PI * 2); c.fill(); c.restore();
    }
    c.restore();
    if (this.fxText) { var ph = ((t - this.fxAt) % 2.4) / 2.4, a = ph < .25 ? ph / .25 : 1 - (ph - .25) / .75; c.globalAlpha = clamp(a, 0, 1); c.fillStyle = col; c.font = '700 22px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(this.fxText, 164 + ph * 10, 24 - ph * 34); c.globalAlpha = 1; }
    c.restore();
  };
  Robot.prototype.eye = function (c, x, y, es, lt, lb, sd, col, colA) {
    var cur = this.cur, w = 26 * cur.ex * es, h = 30 * cur.eh * es * this.bl; c.save(); c.translate(x, y); c.scale(w / 26, h / 30);
    c.beginPath(); c.ellipse(0, 0, 14.5, 16, 0, 0, PI * 2); c.save(); c.clip();
    c.fillStyle = col; c.fillRect(-14, -16, 28, 32);
    var ig = c.createLinearGradient(0, -15, 0, 15); ig.addColorStop(0, 'rgba(40,16,70,.38)'); ig.addColorStop(.45, 'rgba(40,16,70,0)'); ig.addColorStop(1, 'rgba(255,255,255,.28)'); c.fillStyle = ig; c.fillRect(-15,-17,30,34); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .8; c.beginPath(); for (var a = 0; a < 18; a++) { var z = a / 18 * PI * 2; c.moveTo(Math.cos(z) * 7, Math.sin(z) * 8); c.lineTo(Math.cos(z) * 11.5, Math.sin(z) * 13); } c.stroke(); c.fillRect(-14, -16, 28, 32);
    c.fillStyle = 'rgba(34,14,52,.92)'; c.beginPath(); c.ellipse(0, 1, cur.pup * .9, 11.5, 0, 0, PI * 2); c.fill(); // slit pupil that widens with feeling
    c.fillStyle = 'rgba(255,255,255,.97)'; c.beginPath(); c.arc(-4.4, -6.6, 4.4, 0, PI * 2); c.fill(); c.beginPath(); c.arc(4.2, 6.6, 1.9, 0, PI * 2); c.fill();
    c.fillStyle = FUR; c.strokeStyle = PLUM; c.lineWidth = 2.6;
    if (lt > .5) { c.save(); c.translate(0, -17); c.rotate(cur.ltr * sd * RAD); c.fillRect(-19, 0, 38, 30 * lt / 100); c.beginPath(); c.moveTo(-19, 30 * lt / 100); c.lineTo(19, 30 * lt / 100); c.stroke(); c.restore(); }
    if (lb > .5) { var cy = -15 + 30 - 30 * lb / 100 + 22; c.beginPath(); c.arc(0, cy, 22, 0, PI * 2); c.fill(); c.stroke(); }
    c.restore();
    c.strokeStyle = 'rgba(75,53,102,.75)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 14.5, 16, 0, 0, PI * 2); c.stroke(); c.restore();
  };
  Robot.prototype.say = function (text, ms) {
    var b = this.bubble, i = 0; clearTimeout(this.bt); clearInterval(this.ti); b.textContent = ''; b.classList.add('on');
    this.ti = setInterval(function () { b.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(this.ti); }.bind(this), 16);
    this.bt = setTimeout(function () { b.classList.remove('on'); }.bind(this), ms || Math.max(2800, text.length * 75));
  };
  Robot.prototype.hush = function () { clearTimeout(this.bt); clearInterval(this.ti); this.bubble.classList.remove('on'); };

  /* ---- Marie is pinned to the bottom-right corner ---- */
  var fly = { pos: null, tap: null };
  function place() {
    var b = bots[0]; if (!b) return;
    var W = innerWidth, H = innerHeight, small = W <= 820, k = small ? .28 : .46, dk = small && document.querySelector('.dock'), x = W - 170 * k - 8, y = (dk ? dk.getBoundingClientRect().bottom : H - 12) - 232 * k;
    b.fitK(k); b.lean = 0; fly.pos = { x: x, y: y, s: k };
    var tf = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + k + ')'; fly.moved = tf !== fly.tf; if (fly.moved) { fly.tf = tf; b.slot.style.transform = tf; }
    if (fly.tap && fly.moved) { var st = fly.tap.style; st.transform = 'translate3d(' + (x + 30 * k) + 'px,' + (y + 2 * k) + 'px,0)'; st.width = 140 * k + 'px'; st.height = 232 * k + 'px'; }
    var bb = b.bubble; if (bb.classList.contains('on')) {
      var st2 = bb.style, m = document.getElementById('content'), nv = document.querySelector('.nav');
      st2.right = st2.bottom = 'auto';
      if (small && nv) { // phones: speak from the empty middle of the top bar, never over content
        var br = nv.querySelector('.brand').getBoundingClientRect(), sb = nv.querySelector('.sbtn').getBoundingClientRect(), nr = nv.getBoundingClientRect();
        st2.left = br.right + 28 + 'px'; st2.width = st2.maxWidth = Math.max(80, sb.left - br.right - 34) + 'px'; st2.top = nr.top + (nr.height - bb.offsetHeight) / 2 + 'px';
      } else { // larger screens: stay inside the free gutter right of the content
        var edge = m.getBoundingClientRect().right - parseFloat(getComputedStyle(m).paddingRight), free = Math.min(220, W - edge - 16);
        st2.width = st2.maxWidth = free + 'px'; st2.left = W - free - 8 + 'px'; st2.top = Math.max(80, y - bb.offsetHeight - 6) + 'px';
      }
    }
  }

  /* ---- loop (+ FPS watchdog: auto "lite" mode on slow devices, ?fps=1 shows a live counter) ---- */
  var last = performance.now(), raf, ema = 16.7, slowFor = 0, fpsEl = null, fpsAt = 0, frames = 0, html0 = document.documentElement;
  function setLite(on) { lite = on; html0.classList.toggle('lite', on); sess.set('ec-lite', on ? '1' : '0'); }
  if (sess.get('ec-lite') === '1' || /[?&]lite=1/.test(location.search)) setLite(true);
  if ((navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.connection && navigator.connection.saveData)) setLite(true);
  if (/[?&]lite=0/.test(location.search)) setLite(false);
  if (/[?&]fps=1/.test(location.search)) { fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:fixed;left:8px;top:8px;z-index:999;font:600 12px ui-monospace,monospace;color:#7FE6C3;background:rgba(0,0,0,.7);padding:4px 8px;border-radius:8px;pointer-events:none'; document.body.appendChild(fpsEl); }
  function loop(n) {
    var raw = n - last, dt = Math.min(raw / 1000, 1 / 30); last = n; ema = ema * .95 + raw * .05; frames++;
    if (!lite && n > 3000) { if (ema > 28) { slowFor += raw; if (slowFor > 2500) setLite(true); } else slowFor = Math.max(0, slowFor - raw); }
    if (fpsEl && n - fpsAt > 500) { fpsEl.textContent = Math.round(frames * 1000 / (n - fpsAt)) + ' fps · ' + (lite ? 'lite' : 'full'); fpsAt = n; frames = 0; }
    place(dt); if (!html0.classList.contains('nobot')) for (var i = 0; i < bots.length; i++) bots[i].frame(dt, n);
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
      if (v > 4200 && Date.now() - fastAt > 40000) { fastAt = Date.now(); say(pick(['Whoa, slow down a little!', 'That was fast!', 'My whiskers are spinning.']), { mood: 'surprised', hold: 2200, prio: 2 }); }
      if (scrollY > 1400) wasDeep = true; if (wasDeep && scrollY < 60 && !topSaid) { topSaid = true; say('Back at the top.', { mood: 'wink', exact: true, hold: 2200, prio: 2, gap: 4000 }); }
    }
    wake();
  }, { passive: true }); });
  setInterval(function () {
    if (!asleep && Date.now() - lastActive > 45000 && !document.hidden) { asleep = true; mood('sleepy'); say('Just resting my eyes. Move to wake me.', { prio: 3, force: true }); }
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

  var D2 = { copied: ['Copied.', 'On your clipboard.', 'Got it. Paste away.'], ok: ['Sent! Reference ', 'Delivered. Reference ', 'Got it. Reference '] };
  EC.emit = function (name, d) {
    d = d || {};
    switch (name) {
      case 'arrive': {
        var p = d.path;
        if (p === '/') once('hello', function () { setTimeout(function () { say('Hi, I am Marie. I live here.', { mood: 'happy', exact: true, prio: 3, hold: 3200 }); }, 900); });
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
        if (d.pct === 100) say(pick(['Everything required is filled in.', 'All done. That was neat.', 'Looks complete to me.']), { mood: 'excited', hold: 3200, prio: 2, gap: 8000 });
        else if (d.pct >= 50 && !d.half) say('Halfway there.', { mood: 'happy', hold: 2200, gap: 6000 }); break;
      case 'invalid': say(d.msg || 'Something looks off there.', { mood: 'confused', hold: 3600, prio: 2 }); break;
      case 'nearlimit': say('Almost at the limit for this box.', { mood: 'surprised', exact: true, hold: 2200, gap: 9000 }); break;
      case 'draft': say('I kept your draft. It is saved on this device.', { mood: 'proud', exact: true, hold: 2800, gap: 3000 }); break;
      case 'submit:start': mood('thinking', 6000); say('Sending…', { prio: 3 }); break;
      case 'submit:ok': say(lineFor('ok', D2.ok) + (d.ref || '') + '.', { mood: 'excited', hold: 4500, prio: 4, force: true }); break;
      case 'submit:err': say(d.msg ? d.msg.slice(0, 80) : 'That did not go through.', { mood: 'confused', hold: 4500, prio: 4, force: true }); break;
      case 'palette': mood(pick(['curious', 'smug', 'surprised']), 2000); break;
      case 'copied': say(lineFor('copied', D2.copied), { mood: 'happy', hold: 2000, prio: 2 }); break;
      case 'offline': say('You went offline. I will wait here.', { mood: 'worried', exact: true, hold: 3000, prio: 4, force: true }); break;
      case 'online': say('And we are back.', { mood: 'happy', hold: 2400, prio: 4, force: true }); break;
      case 'toggle': say(d.on ? 'I am back!' : 'Okay, I will be quiet.', { mood: d.on ? 'excited' : 'sleepy', exact: true, hold: 1800, prio: 5, force: true }); break;
    }
  };

  var TALK = {
    '/': [['happy','Hey! Welcome to Europa Crest!'],['playful','The projects slide sideways. Try it.'],['relaxed','Take your time. Have a little look around.']],
    '/about': [['proud','Small team, big care.'],['love','These are the people who look after me.'],['shy','Some of this is about real people. Be kind.']],
    '/projects': [['curious','Ooh, curious about what we build?'],['excited','Pick one and peek inside!'],['mischievous','I have a favourite. I am not telling.']],
    '/projects/': [['love','That project is one of my favourites!'],['curious','There is a copy link button if a friend should see this.'],['thinking','Hmm, what would you try first?']],
    '/apply': [['happy','One field at a time. You have got this.'],['relaxed','No rush. Your draft stays on this device.'],['proud','Tell us what you actually enjoy building.']],
    '/feedback': [['curious','Found a bug? I promise I did not eat it.'],['happy','Honest notes help the most.'],['worried','If something broke, tell us where.']],
    hover: [['curious','That one? Good eye.'],['excited','Open it, open it!'],['thinking','Read the little description first.']],
    field: [['happy','Typing time. I will stay out of the way.'],['relaxed','Short and honest is perfect.']],
    any: [['relaxed','I am warming this corner for you.'],['playful','Watch my ears. Very talented ears.'],['curious','What brought you here today?'],['happy','Blink slowly. That is cat for hello.'],['relaxed','A little break sounds nice, does it not?'],['playful','I practised my tail swish today.'],['shy','Oh, you are looking at me.'],['mischievous','I did not knock anything over. Yet.'],['blushing','You are nice company.'],['sad','No snacks in this corner. Tragic.'],['celebrating','Tiny party, just because!'],['laugh','Hehe, you found me!']]
  }, used = [];
  function chat() {
    var p = location.pathname, key = p.indexOf('/projects/') === 0 ? '/projects/' : p;
    var all = (TALK[key] || []).concat(TALK.any), left = all.filter(function (l) { return used.indexOf(l[1]) < 0; });
    if (!left.length) { used = []; left = all; }
    var l = pick(left); if (say(l[1], { mood: l[0], exact: true, hold: 3000, gap: 20000 })) used.push(l[1]);
  }
  setInterval(function () { if (!asleep && !document.hidden && Date.now() - lastSay > 26000) chat(); }, 9000);
  setTimeout(function () {
    var back; try { back = localStorage.getItem('ec-seen'); localStorage.setItem('ec-seen', '1'); } catch (e) {}
    if (back) once('back', function () { say('You came back! I am happy.', { mood: 'celebrating', exact: true, hold: 3000, prio: 3 }); }); else chat();
  }, 5000);
  addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.show a')) say('Ooh, good pick!', { mood: 'excited', exact: true, hold: 1800, gap: 8000 }); });
  function react(k) { var l = pick(TALK[k]); say(l[1], { mood: l[0], exact: true, hold: 2400, gap: 18000 }); }
  addEventListener('pointerover', function (e) { if (e.target.closest && e.target.closest('.show .pc')) react('hover'); });
  addEventListener('focusin', function (e) { if (/INPUT|TEXTAREA/.test(e.target.tagName)) react('field'); });
  var pokes = [], POKE = [['happy', 'Meow!'], ['laugh', 'Hehe, that tickles.'], ['surprised', 'Oh! You poked me.'], ['wink', 'Nice try. I liked it.'], ['love', 'Aww. Okay, that was sweet.'], ['proud', 'I am a very good cat.'], ['smug', 'Yes? I am listening.']], pokeAt = -1, pokeN = 0, lastSpecial = 0;
  var SPECIAL = 'I was made for someone very special. Her name is Marie too.';
  EC.poke = function () {
    var n = Date.now(); pokes = pokes.filter(function (t) { return n - t < 6000; }); pokes.push(n); pokeN++; wake();
    bots.forEach(function (b) { b.s.bounce.v = -120; if (pokeN % 3 === 0) { b.s.spin.x = 0; b.s.spin.t = 360; b.s.spin.v = 700; } });
    // once in a while (never twice in a row, and at least every ~8 pokes) Marie shares the dedication
    var special = pokeN >= 2 && pokeN - lastSpecial >= 4 && pokes.length < 5 && (Math.random() < .2 || pokeN - lastSpecial >= 8);
    if (special) { lastSpecial = pokeN; say(SPECIAL, { mood: 'love', exact: true, hold: 5600, ms: 5600, prio: 6, force: true }); }
    else if (pokes.length >= 8) say('Okay, okay. I am dizzy now.', { mood: 'worried', exact: true, hold: 3000, prio: 5, force: true });
    else if (pokes.length >= 5) say('Easy! I am a delicate cat.', { mood: 'laugh', exact: true, hold: 2400, prio: 5, force: true });
    else { pokeAt = (pokeAt + 1 + Math.floor(Math.random() * 2)) % POKE.length; var p = POKE[pokeAt]; say(pokeN % 3 === 0 ? 'Wheee!' : p[1], { mood: pokeN % 3 === 0 ? 'excited' : p[0], exact: true, hold: 2000, prio: 5, force: true }); }
  };

  EC.preview = function (m, hold) { mood(m, hold || 0); }; // handy for demos / testing a single expression
  EC.setBot = function (on) { html.classList.toggle('nobot', !on); store.set('ec-bot', on ? 'on' : 'off'); if (on) EC.emit('toggle', { on: true }); bots.forEach(function (b) { if (!on) b.hush(); }); };
  EC.botOn = function () { return !html.classList.contains('nobot'); };

  /* ---- mount ---- */
  function mount() {
    if (store.get('ec-bot') === 'off') html.classList.add('nobot');
    var host = document.querySelector('[data-bot-dock]'); if (!host) return;
    new Robot(host, 'companion');
    // inline safety net: robot keeps working even if a stale app.css is served from cache
    var hs = host.style; hs.position = 'fixed'; hs.left = hs.top = '0'; hs.right = hs.bottom = 'auto'; hs.width = hs.height = '0'; hs.zIndex = 55; hs.pointerEvents = 'none';
    var ss = host.querySelector('.bot-slot').style; ss.position = 'absolute'; ss.left = ss.top = '0'; ss.right = ss.bottom = 'auto'; ss.transformOrigin = '0 0';
    var bs = host.querySelector('.bubble').style; bs.position = 'fixed'; bs.right = bs.bottom = 'auto';
    var t = document.createElement('button'); t.className = 'tap'; t.type = 'button'; t.setAttribute('aria-label', 'Poke Marie, the companion cat'); host.appendChild(t); t.addEventListener('click', EC.poke); fly.tap = t;
    place(.016); raf = requestAnimationFrame(loop);
    [].slice.call(document.querySelectorAll('[data-say]')).forEach(function (s) { var io = s.tagName === 'FOOTER' ? endIO : secIO; if (io) { s._io = io; io.observe(s); } });
    addEventListener('offline', function () { EC.emit('offline'); }); addEventListener('online', function () { EC.emit('online'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
