import { projects } from './projects.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= API (behaviour unchanged, plus reference ID + type tag) ================= */
const FORMS = {
  apply: {
    title: 'New developer application', tag: '🛠',
    fields: { fullName: 'Name', username: 'Username', email: 'Email', country: 'Country', skills: 'Skills', experience: 'Experience', portfolio: 'Portfolio', additional: 'Additional' },
    need: ['fullName', 'username', 'email', 'country', 'skills', 'experience'],
  },
  feedback: {
    title: 'New feedback', tag: '💬',
    fields: { name: 'Name', email: 'Email', type: 'Type', message: 'Message' },
    need: ['name', 'email', 'type', 'message'],
  },
};

async function notify(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) throw new Error('Telegram secrets missing');
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: 'HTML' }),
  });
  if (!r.ok) throw new Error('Telegram error ' + r.status);
}

const refId = () => { const a = crypto.getRandomValues(new Uint8Array(4)); return Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 6).toUpperCase(); };

async function submit(req, env, k) {
  const f = FORMS[k];
  const j = (o, s = 200) => Response.json(o, { status: s });
  let d;
  try { d = await req.json(); } catch { return j({ error: 'Invalid request' }, 400); }
  if (d.website) return j({ ok: true }); // honeypot
  const v = {};
  for (const key of Object.keys(f.fields)) {
    const x = String(d[key] ?? '').trim().slice(0, key === 'message' ? 1500 : 450);
    if (!x && f.need.includes(key)) return j({ error: 'Please fill in: ' + f.fields[key] }, 400);
    v[key] = x;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return j({ error: 'Enter a valid email address' }, 400);
  const ref = refId();
  const text = `${f.tag} <b>${f.title}</b> · <code>${ref}</code>\n\n` + Object.entries(v).filter(([, x]) => x).map(([key, x]) => `<b>${f.fields[key]}:</b> ${esc(x)}`).join('\n');
  try { await notify(env, text); } catch (e) {
    console.error(e.message);
    return j({ error: 'Could not send right now. Please try again later or write to europacrest@gmail.com' }, 502);
  }
  return j({ ok: true, ref });
}

/* Live status: HEAD each live link, cached 60s. "unknown" until SUBDOMAIN is set. */
const ready = p => p.link && !p.link.includes('your-subdomain');
async function status(ctx, url) {
  const cache = caches.default, key = new Request(url.origin + '/api/status');
  const hit = await cache.match(key);
  if (hit) return hit;
  const out = {};
  await Promise.all(projects.map(async p => {
    if (!ready(p)) return (out[p.slug] = 'unknown');
    try { const r = await fetch(p.link, { method: 'HEAD', signal: AbortSignal.timeout(3000) }); out[p.slug] = r.ok ? 'up' : 'down'; }
    catch { out[p.slug] = 'down'; }
  }));
  const res = Response.json(out, { headers: { 'Cache-Control': 'public, max-age=60' } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/* ================= Presentation ================= */
const NAV = [['/', 'Home'], ['/about', 'About'], ['/projects', 'Projects'], ['/apply', 'Apply'], ['/feedback', 'Feedback']];
const arrow = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const pill = (p) => `<span class="pill" data-slug="${esc(p.slug)}"><i></i><span>${esc(p.status)}</span></span>`;

const CSS = `*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
@font-face{font-family:Geist;src:url(/fonts/Geist.woff2) format('woff2');font-weight:100 900;font-display:swap}
@font-face{font-family:'Geist Mono';src:url(/fonts/GeistMono.woff2) format('woff2');font-weight:100 900;font-display:swap}
:root{--ink:#06070A;--surface:#0D0F14;--raised:#141821;--line:#232833;--text:#EEF1F6;--muted:#8A93A6;--glacier:#9DB7E6;--lineae:#C49A6C;--live:#4CC38A;--error:#F2777A;--r1:4px;--r2:8px;--rail:232px;
--sans:Geist,ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--mono:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,monospace}
html{scroll-padding-top:72px}
body{background:var(--ink);color:var(--text);font:400 16px/1.6 var(--sans);-webkit-font-smoothing:antialiased;min-height:100vh}
a{color:inherit}:focus-visible{outline:2px solid var(--glacier);outline-offset:3px;border-radius:var(--r1)}[tabindex='-1']:focus{outline:none}
.skip{position:absolute;left:16px;top:-48px;background:var(--text);color:var(--ink);padding:8px 12px;border-radius:var(--r1);z-index:50;text-decoration:none;font-size:14px}.skip:focus{top:8px}
.lbl,.mono{font:500 12px/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
/* Rail */
.rail{position:fixed;inset:0 auto 0 0;width:var(--rail);background:var(--surface);border-right:1px solid var(--line);display:flex;flex-direction:column;padding:16px;z-index:20}
.brand{display:block;position:relative;height:76px;margin-bottom:16px;text-decoration:none}
.brand img{position:absolute;left:0;top:50%;transform:translateY(-50%);width:200px;max-width:none;mix-blend-mode:screen;pointer-events:none}
.rail nav{display:flex;flex-direction:column;gap:2px}
.rail nav a{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:var(--r1);color:var(--muted);text-decoration:none;font-size:14px;font-weight:500;transition:color .15s,background .15s}
.rail nav a:hover{color:var(--text);background:var(--raised)}
.rail nav a[aria-current=page]{color:var(--glacier);background:var(--raised)}
.kbtn{margin:0 0 16px;display:flex;align-items:center;justify-content:space-between;width:100%;height:36px;padding:0 12px;background:var(--ink);border:1px solid var(--line);border-radius:var(--r1);color:var(--muted);font:inherit;font-size:14px;cursor:pointer}
.kbtn:hover{border-color:var(--muted);color:var(--text)}
kbd{font:500 11px var(--mono);border:1px solid var(--line);border-radius:3px;padding:1px 5px;color:var(--muted)}
.rs{margin-top:auto;border-top:1px solid var(--line);padding-top:16px;display:grid;gap:8px}
.rs a.row{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--muted);text-decoration:none}.rs a.row:hover{color:var(--text)}
.rs .mail{font-size:13px;color:var(--muted);text-decoration:none;margin-top:8px}.rs .mail:hover{color:var(--text)}
.pill{display:inline-flex;align-items:center;gap:6px;font:500 12px var(--mono);color:var(--muted);white-space:nowrap}
.pill i{width:6px;height:6px;border-radius:50%;background:var(--live)}.pill[data-s=down] i{background:var(--error)}.pill[data-s=unknown] i{background:var(--muted)}
.top{display:none}
/* Content */
.main{margin-left:var(--rail);min-height:100vh;display:flex;flex-direction:column}
.col{width:100%;max-width:920px;padding:0 48px;margin:0 auto;flex:1}
h1{font-size:clamp(34px,5vw,40px);line-height:1.1;letter-spacing:-.03em;font-weight:600}
h2{font-size:24px;line-height:1.25;letter-spacing:-.02em;font-weight:600}
h3{font-size:18px;line-height:1.35;font-weight:500}
.disp{font-size:clamp(40px,7vw,72px);line-height:1.02;letter-spacing:-.035em;font-weight:600;max-width:13ch}
.sub{color:var(--muted);max-width:56ch}
.hero{padding:112px 0 80px;display:grid;gap:24px}.hero p{font-size:18px;color:var(--muted);max-width:50ch}
.pg{padding:72px 0 40px;display:grid;gap:12px}
section{padding:40px 0}
.sec-h{display:flex;justify-content:space-between;align-items:baseline;gap:16px;margin-bottom:24px;padding-bottom:12px;border-bottom:1px solid var(--line)}
.bt{display:flex;gap:12px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;background:var(--text);color:var(--ink);padding:0 16px;border-radius:var(--r1);text-decoration:none;border:1px solid var(--text);cursor:pointer;font:inherit;font-size:14px;font-weight:600;transition:background .15s}
.btn:hover{background:#d5dae3}.btn.g{background:transparent;color:var(--text);border-color:var(--line)}.btn.g:hover{background:var(--raised);border-color:var(--muted)}
.btn.sm{height:32px;padding:0 12px;font-size:13px}.btn:disabled{opacity:.55;cursor:progress}.btn[aria-disabled=true]{opacity:.5;pointer-events:none}
/* Index rows */
.idx{border-top:1px solid var(--line)}
.li{display:grid;grid-template-columns:200px 1fr 90px 20px;gap:24px;align-items:center;padding:20px 8px;border-bottom:1px solid var(--line);text-decoration:none;transition:background .15s}
a.li:hover{background:var(--surface)}.li b{font-weight:500}.li .d{color:var(--muted);font-size:15px}.li .ra{color:var(--muted)}
.priv{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--line);border-radius:var(--r2)}
.priv>div{padding:24px;border-right:1px solid var(--line)}.priv>div:last-child{border:0}.priv p{color:var(--muted);font-size:15px;margin-top:4px}
.cta{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.box{border:1px solid var(--line);border-radius:var(--r2);padding:24px;background:var(--surface);display:flex;flex-direction:column;align-items:flex-start;gap:4px}.box p{color:var(--muted);font-size:15px;margin-bottom:16px}
/* About */
.mission{font-size:clamp(20px,3vw,28px);line-height:1.35;letter-spacing:-.02em;max-width:30em;margin:8px 0 48px}
.val{display:grid;grid-template-columns:48px 200px 1fr;gap:16px;padding:20px 0;border-top:1px solid var(--line)}.val span{color:var(--muted)}.val .mono{padding-top:4px}
.ppl{display:flex;gap:24px;flex-wrap:wrap;padding:32px 0;border-top:1px solid var(--line)}
.ph{width:112px;height:112px;border-radius:var(--r2);border:1px solid var(--line);background:var(--surface);overflow:hidden;flex:none}.ph img{width:100%;height:100%;object-fit:cover;display:block}
.pt{flex:1;min-width:240px}.role{color:var(--muted);font-size:14px;margin:2px 0 12px}.pt p{color:var(--muted);max-width:62ch}.lk{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
/* Project detail */
.crumb{font:500 12px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);text-decoration:none}.crumb:hover{color:var(--text)}
.frame{aspect-ratio:16/10;background:#000;border:1px solid var(--line);border-radius:var(--r2);overflow:hidden;margin:16px 0 32px}.frame img{width:100%;height:100%;object-fit:cover;display:block}
.dl{display:grid;grid-template-columns:140px 1fr;gap:12px;padding:16px 0;border-top:1px solid var(--line)}.dl span:last-child{color:var(--muted)}
/* Forms */
form{max-width:640px}.fg{display:grid;grid-template-columns:1fr 1fr;gap:20px 16px}.full{grid-column:1/-1}
label,.fl{display:grid;gap:8px;font-size:14px;font-weight:500;align-content:start;border:0;padding:0}
label i{font-style:normal;font-weight:400;color:var(--muted);font-size:12px;margin-left:4px}
input,select,textarea{width:100%;background:var(--raised);border:1px solid var(--line);border-radius:var(--r1);color:var(--text);padding:0 12px;height:40px;font:inherit;font-size:15px;transition:border-color .15s,box-shadow .15s}
input:hover,select:hover,textarea:hover{border-color:var(--muted)}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--glacier);box-shadow:0 0 0 3px rgba(157,183,230,.28)}
select{appearance:none;padding-right:36px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%238A93A6' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center}
textarea{height:auto;min-height:140px;padding:10px 12px;resize:vertical;line-height:1.5}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips label{display:block}.chips input{position:absolute;opacity:0;width:1px;height:1px}
.chips span{display:inline-flex;align-items:center;height:34px;padding:0 14px;border:1px solid var(--line);border-radius:var(--r1);font-size:14px;font-weight:500;color:var(--muted);cursor:pointer;background:var(--raised)}
.chips span:hover{border-color:var(--muted);color:var(--text)}.chips input:checked+span{border-color:var(--glacier);color:var(--glacier)}.chips input:focus-visible+span{outline:2px solid var(--glacier);outline-offset:2px}
.ct{justify-self:end;font:400 12px var(--mono);color:var(--muted)}.hp{position:absolute;left:-9999px}
.fa{display:flex;align-items:center;gap:16px;margin-top:24px;flex-wrap:wrap}.msg{font-size:14px;min-height:20px}.msg.err{color:var(--error)}.draft{font:400 12px var(--mono);color:var(--muted)}
.done{max-width:640px;border:1px solid var(--line);border-radius:var(--r2);background:var(--surface);padding:32px}
.done .ref{font:500 13px var(--mono);color:var(--glacier);margin-top:8px}.done p{color:var(--muted);margin:8px 0 24px}
footer{border-top:1px solid var(--line);margin-top:64px;padding:24px 48px 32px;color:var(--muted);font-size:14px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
footer a{text-decoration:none}footer a:hover{color:var(--text)}
/* Palette */
dialog{margin:12vh auto auto;width:min(560px,calc(100vw - 32px));padding:0;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:var(--r2);box-shadow:0 0 0 3px rgba(0,0,0,.4)}
dialog::backdrop{background:rgba(6,7,10,.7)}
dialog input{height:48px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;padding:0 16px}dialog input:focus{box-shadow:none}
#pl{list-style:none;padding:8px;max-height:320px;overflow:auto}#pl a{display:flex;justify-content:space-between;padding:10px 12px;border-radius:var(--r1);text-decoration:none;font-size:14px}
#pl a[aria-selected=true]{background:var(--raised);color:var(--glacier)}#pl small{color:var(--muted);font:500 11px var(--mono);text-transform:uppercase}
.nf{padding:120px 0;display:grid;gap:12px;justify-items:start}.nf p{color:var(--muted);margin-bottom:12px}
@media(max-width:860px){
.rail{display:none}.main{margin-left:0}
.top{display:flex;position:sticky;top:0;z-index:30;background:var(--ink);border-bottom:1px solid var(--line);height:60px;align-items:center;justify-content:space-between;padding:0 16px}
.top .brand{height:60px;margin:0;width:120px}.top .brand img{width:120px}
.menu{height:36px;padding:0 14px;background:none;border:1px solid var(--line);border-radius:var(--r1);color:var(--text);font:500 14px var(--sans);cursor:pointer}
#sheet{position:fixed;inset:60px 0 0;background:var(--ink);z-index:29;padding:16px;display:flex;flex-direction:column;gap:4px;overflow:auto}
#sheet a{padding:14px 12px;font-size:20px;font-weight:500;text-decoration:none;border-bottom:1px solid var(--line)}#sheet a[aria-current=page]{color:var(--glacier)}
.col{padding:0 20px}.hero{padding:56px 0 48px}.pg{padding-top:40px}footer{padding:24px 20px}
.li{grid-template-columns:1fr auto;gap:4px 12px}.li .d{grid-column:1/-1;grid-row:2}.li .ra{display:none}
.priv,.cta{grid-template-columns:1fr}.priv>div{border-right:0;border-bottom:1px solid var(--line)}
.val{grid-template-columns:32px 1fr;gap:4px 12px}.val span:last-child{grid-column:2}.fg{grid-template-columns:1fr}.dl{grid-template-columns:1fr;gap:2px}
.btn:not(.sm){min-height:44px}input,select{height:44px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@keyframes in{from{opacity:0;transform:translateY(6px)}}.col>*{animation:in .2s ease-out both}`;

/* ---- form helpers ---- */
const lbl = (l, req) => `${l}${req ? '' : ' <i>Optional</i>'}`;
const inp = (n, l, req = true, t = 'text', ac = 'off') => `<label>${lbl(l, req)}<input name="${n}" type="${t}"${req ? ' required' : ''} maxlength="200" autocomplete="${ac}"></label>`;
const sel = (n, l, o) => `<label class="full">${l}<select name="${n}" required><option value="">Select</option>${o.map(x => `<option>${x}</option>`).join('')}</select></label>`;
const chips = (n, l, o) => `<fieldset class="fl full"><legend class="fl" style="margin-bottom:8px">${l}</legend><div class="chips">${o.map((x, i) => `<label><input type="radio" name="${n}" value="${x}"${i ? '' : ' required'}><span>${x}</span></label>`).join('')}</div></fieldset>`;
const area = (n, l, max, req) => `<label class="full">${lbl(l, req)}<textarea name="${n}"${req ? ' required' : ''} maxlength="${max}"></textarea><small class="ct" data-max="${max}">0 / ${max}</small></label>`;
const form = (k, ok, again, body, send) => `<form data-k="${k}" data-ok="${ok}"><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="fg">${body}</div><div class="fa"><button class="btn" type="submit">${send}</button><div class="msg" role="alert"></div><span class="draft" hidden>Draft saved on this device</span></div></form><div class="done" hidden role="status" tabindex="-1"><h2 class="dt"></h2><div class="ref"></div><p>We will reply by email if it is a fit.</p><button class="btn g sm" type="button" data-again>${again}</button></div>`;

const person = (img, name, role, bio, links) => `<div class="ppl"><div class="ph"><img src="${img}" alt="${name}" onerror="this.remove()"></div><div class="pt"><h3>${name}</h3><div class="role">${role}</div><p>${bio}</p>${links ? `<div class="lk">${links}</div>` : ''}</div></div>`;

/* ---- pages ---- */
const rows = projects.map(p => `<a class="li" href="/projects/${esc(p.slug)}"><b>${esc(p.name)}</b><span class="d">${esc(p.description)}</span>${pill(p)}<span class="ra">${arrow}</span></a>`).join('');

const PAGES = {
  '/': { title: 'Europa Crest', desc: 'Europa Crest builds good technology services while keeping your privacy safe.', body: () => `
<div class="hero"><span class="lbl">Technology company</span><h1 class="disp">Technology built with intention.</h1><p>Europa Crest is a technology company focused on building good services while keeping your privacy safe. No ads. No tracking.</p><div class="bt"><a class="btn" href="/projects">View projects</a><a class="btn g" href="/about">About us</a></div></div>
<section><div class="sec-h"><h2>What we are building</h2><span class="lbl">Live services</span></div><div class="idx">${rows}</div></section>
<section><div class="sec-h"><h2>Privacy, stated plainly</h2></div><div class="priv"><div><h3>No ads</h3><p>Nothing here is paid for with your attention.</p></div><div><h3>No tracking</h3><p>We collect only what a service needs to work.</p></div><div><h3>No data selling</h3><p>Your data is not a product.</p></div></div></section>
<section><div class="cta"><div class="box"><h3>Want to build with us?</h3><p>Developers are welcome. Tell us what you build.</p><a class="btn g sm" href="/apply">Apply as developer</a></div><div class="box"><h3>Help us improve</h3><p>Bugs, ideas, complaints. We read all of it.</p><a class="btn g sm" href="/feedback">Send feedback</a></div></div></section>` },

  '/about': { title: 'About | Europa Crest', desc: 'Why Europa Crest exists and who builds it.', body: () => `
<div class="pg"><h1 tabindex="-1">About</h1></div>
<p class="mission">Most technology is built to grab attention, collect data and show ads. Europa Crest exists to show that a different way is possible: technology that respects the people who use it.</p>
<div class="val"><span class="mono">01</span><b>Privacy First</b><span>No tracking, no selling data, no ad networks. We collect only what a service needs to work.</span></div>
<div class="val"><span class="mono">02</span><b>Fast and Reliable</b><span>Built on Cloudflare's global network, so our services stay quick and dependable.</span></div>
<div class="val"><span class="mono">03</span><b>Open Development</b><span>Developers can apply to join us and help build what we make.</span></div>
<div class="val"><span class="mono">04</span><b>Community Driven</b><span>A small, focused team that cares more about quality than rushing.</span></div>
<section style="padding-top:64px"><div class="sec-h"><h2>People</h2></div>
${person('/founder.png', 'Ayush Raj Sinha', 'Founder · Student, Independent Researcher', "I'm a student who believes technology should serve people, not the other way around. Europa Crest started with a simple question: what would the internet look like if it was built with intention? No ads, no tracking, no dark patterns. Just tools that actually help. I'm also an independent researcher, and Europa Crest is the practical side of that same idea. It's still early and the team is small, but the direction is clear. Good technology is possible, and we're building it.", '<a class="btn g sm" href="https://www.linkedin.com/in/ayush-raj-sinha-5493b9443" target="_blank" rel="noopener">LinkedIn</a><a class="btn g sm" href="https://ayushonlyyy.github.io/" target="_blank" rel="noopener">Portfolio</a>')}
${person('/vasu.png', 'Vasu Rawat', 'Lead Developer', "I'm Vasu, a web developer from Uttarkashi with two years of experience. I work mostly with JavaScript and CSS, and I also use AI to help with my code. I lead the development side of Europa Crest.", '')}
</section>` },

  '/projects': { title: 'Projects | Europa Crest', desc: 'Everything Europa Crest has built so far.', body: () => `
<div class="pg"><h1 tabindex="-1">Projects</h1><p class="sub">Everything we have built so far.</p></div><div class="idx">${rows}</div>` },

  '/apply': { title: 'Apply | Europa Crest', desc: 'Apply to build with Europa Crest.', body: () => `
<div class="pg"><h1 tabindex="-1">Apply as a developer</h1><p class="sub">Tell us who you are and what you build. We read every application personally and reply by email if it's a fit.</p></div>
${form('apply', 'Application received', 'Submit another application', inp('fullName', 'Full name', true, 'text', 'name') + inp('username', 'Username', true, 'text', 'username') + inp('email', 'Email', true, 'email', 'email') + inp('country', 'Country', true, 'text', 'country-name') + `<label class="full">Skills<input name="skills" type="text" required maxlength="200" placeholder="For example: JavaScript, Python, UI design"></label>` + sel('experience', 'Experience level', ['Beginner (0–1 years)', 'Intermediate (1–3 years)', 'Experienced (3–5 years)', 'Senior (5+ years)']) + `<label class="full">${lbl('Portfolio or GitHub', false)}<input name="portfolio" type="text" maxlength="200" autocomplete="off"></label>` + area('additional', 'Anything else', 450, false), 'Send application')}` },

  '/feedback': { title: 'Feedback | Europa Crest', desc: 'Send feedback to Europa Crest.', body: () => `
<div class="pg"><h1 tabindex="-1">Feedback</h1><p class="sub">Found a bug, have an idea, or want something changed? Tell us. The team reads every message.</p></div>
${form('feedback', 'Feedback sent', 'Send more feedback', inp('name', 'Name', true, 'text', 'name') + inp('email', 'Email', true, 'email', 'email') + chips('type', 'Feedback type', ['General Feedback', 'Bug Report', 'Feature Request', 'Design Suggestion', 'Performance Issue', 'Other']) + area('message', 'Message', 1500, true), 'Send feedback')}` },
};

const detail = p => ({ title: `${p.name} | Europa Crest`, desc: p.description, body: () => `
<div class="pg"><a class="crumb" href="/projects">← Projects</a><h1 tabindex="-1">${esc(p.name)}</h1><div>${pill(p)}</div><p class="sub">${esc(p.description)}</p></div>
<div class="frame"><img src="${esc(p.image)}" alt="" onerror="this.remove()"></div>
<div class="dl"><span class="lbl">Status</span><span>${esc(p.status)}</span></div>
<div class="dl"><span class="lbl">Access</span><span>${ready(p) ? `<a class="btn g sm" href="${esc(p.link)}" target="_blank" rel="noopener">Visit live ${arrow}</a>` : 'Not live yet'}</span></div>` });

const NAVS = (path) => NAV.map(([h, t]) => `<a href="${h}"${(h === '/' ? path === '/' : path === h || path.startsWith(h + '/')) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
const RS = projects.map(p => `<a class="row" href="/projects/${esc(p.slug)}">${esc(p.name)}${pill(p)}</a>`).join('');

/* LOGO-PLACEHOLDER: favicon / apple-touch-icon / OG image. Waiting for mark-only and transparent logo files. */
const shell = (path, pg, status = 200) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="${esc(pg.desc)}"><meta name="theme-color" content="#06070A"><title>${esc(pg.title)}</title><link rel="canonical" href="https://europacrest.com${path}">${status === 404 ? '<meta name="robots" content="noindex">' : ''}<link rel="preload" href="/fonts/Geist.woff2" as="font" type="font/woff2" crossorigin><style>${CSS}</style></head><body>
<a class="skip" href="#content">Skip to content</a>
<aside class="rail"><a class="brand" href="/" aria-label="Europa Crest home"><img src="/brand/europa-crest-logo.jpg" alt="Europa Crest" width="200" height="200"></a>
<button class="kbtn" type="button" data-k>Search <kbd>⌘K</kbd></button><nav aria-label="Main">${NAVS(path)}</nav>
<div class="rs"><span class="lbl">Services</span>${RS}<a class="mail" href="mailto:europacrest@gmail.com">europacrest@gmail.com</a></div></aside>
<header class="top"><a class="brand" href="/" aria-label="Europa Crest home"><img src="/brand/europa-crest-logo.jpg" alt="Europa Crest" width="120" height="120"></a><button class="menu" type="button" aria-expanded="false" aria-controls="sheet">Menu</button></header>
<nav id="sheet" aria-label="Mobile" hidden>${NAVS(path)}</nav>
<div class="main"><main id="content" tabindex="-1" class="col">${pg.body()}</main>
<footer><span>© 2026 Europa Crest. All rights reserved.</span><a href="mailto:europacrest@gmail.com">europacrest@gmail.com</a></footer></div>
<dialog id="pal" aria-label="Search"><input id="pi" type="text" placeholder="Go to…" role="combobox" aria-expanded="true" aria-controls="pl" autocomplete="off"><ul id="pl" role="listbox"></ul></dialog>
<script>
(function(){
if(location.hash.indexOf('#/')===0){var h=location.hash.slice(1);location.replace(h==='/'?'/':h)}
var ITEMS=${JSON.stringify([...NAV.map(([h, t]) => [t, h, 'Page']), ...projects.map(p => [p.name, '/projects/' + p.slug, 'Project'])])};
var mb=document.querySelector('.menu'),sh=document.getElementById('sheet');
function setMenu(o){sh.hidden=!o;mb.setAttribute('aria-expanded',o);mb.textContent=o?'Close':'Menu'}
mb.addEventListener('click',function(){setMenu(sh.hidden)});
addEventListener('keydown',function(e){if(e.key==='Escape')setMenu(false)});
/* palette */
var pal=document.getElementById('pal'),pi=document.getElementById('pi'),pl=document.getElementById('pl'),sel=0,cur=[];
function draw(){var q=pi.value.toLowerCase();cur=ITEMS.filter(function(i){return i[0].toLowerCase().indexOf(q)>-1});sel=Math.min(sel,Math.max(cur.length-1,0));
pl.innerHTML=cur.map(function(i,n){return '<li role="option"><a href="'+i[1]+'" aria-selected="'+(n===sel)+'">'+i[0]+'<small>'+i[2]+'</small></a></li>'}).join('')||'<li class="sub" style="padding:12px">No results</li>'}
function open(){if(pal.open)return;pi.value='';sel=0;draw();pal.showModal();pi.focus()}
document.querySelector('[data-k]').addEventListener('click',open);
addEventListener('keydown',function(e){var t=e.target.tagName;if((e.key==='k'&&(e.metaKey||e.ctrlKey))||(e.key==='/'&&t!=='INPUT'&&t!=='TEXTAREA'&&t!=='SELECT')){e.preventDefault();open()}});
pi.addEventListener('input',function(){sel=0;draw()});
pi.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){e.preventDefault();sel=Math.min(sel+1,cur.length-1);draw()}else if(e.key==='ArrowUp'){e.preventDefault();sel=Math.max(sel-1,0);draw()}else if(e.key==='Enter'&&cur[sel]){location.href=cur[sel][1]}});
pal.addEventListener('click',function(e){if(e.target===pal)pal.close()});
/* status */
fetch('/api/status').then(function(r){return r.json()}).then(function(s){document.querySelectorAll('.pill[data-slug]').forEach(function(p){var v=s[p.dataset.slug];if(!v)return;p.dataset.s=v;if(v!=='up')p.lastChild.textContent=v==='down'?'Offline':'Status unknown'})}).catch(function(){});
/* counters, forms, drafts */
document.querySelectorAll('.ct').forEach(function(c){var t=c.previousElementSibling,m=c.dataset.max;t.addEventListener('input',function(){c.textContent=t.value.length+' / '+m})});
document.querySelectorAll('form').forEach(function(f){
var m=f.querySelector('.msg'),b=f.querySelector('button[type=submit]'),d=f.nextElementSibling,label=b.textContent,dr=f.querySelector('.draft'),K='ec-draft-'+f.dataset.k;
try{var sv=JSON.parse(localStorage.getItem(K)||'null');if(sv){Object.keys(sv).forEach(function(n){var el=f.elements[n];if(!el)return;if(el.length&&el[0]&&el[0].type==='radio'){Array.prototype.forEach.call(el,function(r){r.checked=r.value===sv[n]})}else el.value=sv[n]});dr.hidden=false;f.querySelectorAll('.ct').forEach(function(c){c.textContent=c.previousElementSibling.value.length+' / '+c.dataset.max})}}catch(x){}
f.addEventListener('input',function(){try{var o=Object.fromEntries(new FormData(f));delete o.website;localStorage.setItem(K,JSON.stringify(o));dr.hidden=false}catch(x){}});
d.querySelector('[data-again]').addEventListener('click',function(){d.hidden=true;f.hidden=false;f.querySelector('input:not(.hp)').focus()});
f.addEventListener('submit',async function(e){
e.preventDefault();b.disabled=true;b.textContent='Sending...';m.className='msg';m.textContent='';
try{var r=await fetch('/api/'+f.dataset.k,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});var j=await r.json();
if(r.ok){f.reset();try{localStorage.removeItem(K)}catch(x){}dr.hidden=true;f.querySelectorAll('.ct').forEach(function(c){c.textContent='0 / '+c.dataset.max});d.querySelector('.dt').textContent=f.dataset.ok;d.querySelector('.ref').textContent=j.ref?'Reference '+j.ref:'';f.hidden=true;d.hidden=false;d.focus()}
else{m.className='msg err';m.textContent=j.error||'Something went wrong. Please try again.'}}
catch(x){m.className='msg err';m.textContent='Network problem. Check your connection and try again.'}
b.disabled=false;b.textContent=label})});
var h1=document.querySelector('h1[tabindex]');if(h1&&!/^\\/$/.test(location.pathname)&&document.referrer.indexOf(location.origin)===0)h1.focus({preventScroll:true});
})();
</script></body></html>`;

const NF = { title: 'Page not found | Europa Crest', desc: 'Page not found.', body: () => `<div class="nf"><h1 tabindex="-1">Page not found</h1><p>The page you are looking for does not exist.</p><a class="btn" href="/">Back to Europa Crest</a></div>` };

const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY' };
const html = (s, st = 200) => new Response(s, { status: st, headers: { 'Content-Type': 'text/html;charset=UTF-8', ...SEC } });

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : url.pathname;
    if (req.method === 'POST' && p.startsWith('/api/') && Object.hasOwn(FORMS, p.slice(5))) return submit(req, env, p.slice(5));
    if (req.method === 'GET' && p === '/api/status') return status(ctx, url);
    if (req.method === 'GET') {
      if (PAGES[p]) return html(shell(p, PAGES[p]));
      const m = p.match(/^\/projects\/([a-z0-9-]+)$/), proj = m && projects.find(x => x.slug === m[1]);
      if (proj) return html(shell(p, detail(proj)));
    }
    return html(shell('/404', NF, 404), 404);
  },
};
