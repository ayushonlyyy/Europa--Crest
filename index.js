import { projects } from './projects.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FORMS = {
  apply: {
    title: 'New developer application',
    fields: { fullName: 'Name', username: 'Username', email: 'Email', country: 'Country', skills: 'Skills', experience: 'Experience', portfolio: 'Portfolio', additional: 'Additional' },
    need: ['fullName', 'username', 'email', 'country', 'skills', 'experience'],
  },
  feedback: {
    title: 'New feedback',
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
  const text = `<b>${f.title}</b>\n\n` + Object.entries(v).filter(([, x]) => x).map(([key, x]) => `<b>${f.fields[key]}:</b> ${esc(x)}`).join('\n');
  try { await notify(env, text); } catch (e) {
    console.error(e.message);
    return j({ error: 'Could not send right now. Please try again later or write to europacrest@gmail.com' }, 502);
  }
  return j({ ok: true });
}

// ---------- Presentation ----------
// A link is only usable once SUBDOMAIN in projects.js has been set.
const ready = p => p.link && !p.link.includes('your-subdomain');
const arrow = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const status = s => `<span class="st">${esc(s)}</span>`;

const card = p => `<article class="card"><div class="frame"><img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.remove()"></div><div class="cb"><div class="row"><h3>${esc(p.name)}</h3>${status(p.status)}</div><p>${esc(p.description)}</p>${ready(p) ? `<a class="btn g sm" href="${esc(p.link)}" target="_blank" rel="noopener">Visit live ${arrow}</a>` : '<span class="btn g sm" aria-disabled="true">Link coming soon</span>'}</div></article>`;
const rowItem = p => {
  const inner = `<span class="rn"><b>${esc(p.name)}</b>${status(p.status)}</span><span class="rd">${esc(p.description)}</span><span class="ra">${ready(p) ? arrow : ''}</span>`;
  return ready(p) ? `<a class="li" href="${esc(p.link)}" target="_blank" rel="noopener">${inner}</a>` : `<div class="li">${inner}</div>`;
};
const cards = projects.map(card).join('');
const rows = projects.map(rowItem).join('');

const lbl = (l, req) => `${l}${req ? '' : ' <i>Optional</i>'}`;
const inp = (n, l, req = true, t = 'text', ac = 'off') => `<label>${lbl(l, req)}<input name="${n}" type="${t}"${req ? ' required' : ''} maxlength="200" autocomplete="${ac}"></label>`;
const sel = (n, l, o) => `<label class="full">${l}<select name="${n}" required><option value="">Select</option>${o.map(x => `<option>${x}</option>`).join('')}</select></label>`;
const area = (n, l, max, req) => `<label class="full">${lbl(l, req)}<textarea name="${n}"${req ? ' required' : ''} maxlength="${max}"></textarea><small class="ct" data-max="${max}">0 / ${max}</small></label>`;
const hp = '<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">';
const form = (k, ok, again, body, send) => `<form data-k="${k}" data-ok="${ok}">${hp}<div class="fg">${body}</div><div class="fa"><button class="btn" type="submit">${send}</button><div class="msg" role="alert"></div></div></form><div class="done" hidden role="status" tabindex="-1"><h2 class="dt"></h2><p>We will reply by email if it is a fit.</p><button class="btn g sm" type="button" data-again>${again}</button></div>`;

const CSS = `*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
/* Tokens. Spacing scale: 4 8 12 16 24 32 48 64 96. Radius: 6 controls, 10 containers. */
:root{--bg:#08090b;--s1:#0f1013;--s2:#16181c;--l:rgba(255,255,255,.09);--l2:rgba(255,255,255,.18);--tx:#f3f4f6;--m:#a3a7b1;--a:#7384ff;--ok:#3ecf8e;--er:#ff8f8f;--r1:6px;--r2:10px;--ring:0 0 0 3px rgba(115,132,255,.28)}
html{scroll-behavior:smooth;scroll-padding-top:72px}
body{background:var(--bg);color:var(--tx);font:400 16px/1.6 ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;min-height:100vh;display:flex;flex-direction:column}
main{flex:1}
[tabindex='-1']:focus{outline:none}
a{color:inherit}:focus-visible{outline:2px solid var(--a);outline-offset:3px;border-radius:4px}
.skip{position:absolute;left:16px;top:-48px;background:var(--tx);color:var(--bg);padding:8px 12px;border-radius:var(--r1);z-index:20;text-decoration:none;font-size:14px}.skip:focus{top:8px}
.w{max-width:1040px;margin:0 auto;padding:0 24px}
header{position:sticky;top:0;z-index:10;background:var(--bg);border-bottom:1px solid var(--l)}
header .w{display:flex;align-items:center;justify-content:space-between;height:60px}
.brand{display:inline-flex;align-items:center;gap:12px;text-decoration:none;font-weight:600;letter-spacing:-.01em}
.brand img{height:26px;width:auto;display:block}
nav{display:flex;gap:4px}
nav a{padding:6px 12px;border-radius:var(--r1);color:var(--m);text-decoration:none;font-size:14px;font-weight:500;transition:color .15s,background .15s}
nav a:hover{color:var(--tx);background:var(--s2)}nav a[aria-current=page]{color:var(--tx);background:var(--s2)}
.menu{display:none;background:none;border:1px solid var(--l2);border-radius:var(--r1);color:var(--tx);height:36px;padding:0 12px;font:500 14px/1 inherit;font-family:inherit;cursor:pointer}
.menu:hover{background:var(--s2)}
.page{padding-bottom:32px}
.hero{padding:96px 0 64px}
.hero>*{animation:in .5s ease-out both}.hero p{animation-delay:.06s}.hero .bt{animation-delay:.12s}
@keyframes in{from{opacity:0;transform:translateY(8px)}}
h1{font-size:clamp(36px,6vw,56px);line-height:1.06;letter-spacing:-.03em;font-weight:600;max-width:16ch}
.hero p{color:var(--m);font-size:18px;max-width:52ch;margin:24px 0 32px}
.bt{display:flex;gap:12px;flex-wrap:wrap}
.pg{padding:64px 0 16px}.pg h1{font-size:clamp(30px,4.5vw,40px);max-width:none}
section{padding:32px 0}
h2{font-size:22px;letter-spacing:-.015em;font-weight:600;line-height:1.3}
.sub{color:var(--m);max-width:56ch;margin:8px 0 32px}
h1+.sub{margin-top:12px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}
.card{border:1px solid var(--l);border-radius:var(--r2);overflow:hidden;background:var(--s1);display:flex;flex-direction:column}
.frame{aspect-ratio:16/10;background:#000;border-bottom:1px solid var(--l)}
.frame img{width:100%;height:100%;object-fit:cover;display:block}
.cb{padding:24px;display:flex;flex-direction:column;align-items:flex-start;flex:1}.row{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%}
h3{font-size:18px;font-weight:600;letter-spacing:-.01em;line-height:1.3}
.cb p{color:var(--m);font-size:15px;margin:8px 0 24px;flex:1}
.st{font-size:12px;font-weight:500;color:var(--m);border:1px solid var(--l2);border-radius:99px;padding:2px 10px;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
.st:before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ok)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;background:var(--tx);color:var(--bg);padding:0 16px;border-radius:var(--r1);text-decoration:none;border:1px solid var(--tx);cursor:pointer;font:inherit;font-size:14px;font-weight:600;transition:background .15s,border-color .15s}
.btn:hover{background:#dcdee3;border-color:#dcdee3}
.btn.g{background:transparent;color:var(--tx);border-color:var(--l2)}.btn.g:hover{background:var(--s2);border-color:var(--m)}
.btn.sm{height:32px;padding:0 12px;font-size:13px}
.btn:disabled{opacity:.55;cursor:progress}.btn[aria-disabled=true]{opacity:.5;cursor:not-allowed;pointer-events:none}
.list{border-top:1px solid var(--l)}
.li{display:grid;grid-template-columns:220px 1fr 24px;gap:24px;align-items:center;padding:20px 0;border-bottom:1px solid var(--l);text-decoration:none;transition:background .15s}
a.li:hover{background:var(--s1)}a.li:hover .ra{color:var(--tx)}
.rn{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.rd{color:var(--m);font-size:15px}.ra{color:var(--m);display:flex;justify-content:flex-end}
.pr{display:grid;grid-template-columns:repeat(3,1fr);gap:32px}.pr h3{font-size:16px;margin-bottom:4px}.pr p{color:var(--m);font-size:15px}
.cta{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.box{border:1px solid var(--l);border-radius:var(--r2);padding:24px;background:var(--s1);display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.box p{color:var(--m);font-size:15px;margin-bottom:16px}
.mission{font-size:clamp(20px,3vw,28px);line-height:1.35;letter-spacing:-.02em;max-width:32em;margin:24px 0 48px}
.val{display:grid;grid-template-columns:220px 1fr;gap:16px;padding:20px 0;border-top:1px solid var(--l)}
.val b{font-weight:600}.val span{color:var(--m)}
.ppl{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap;padding:32px 0;border-top:1px solid var(--l)}
.ph{width:120px;height:120px;border-radius:var(--r2);border:1px solid var(--l);background:var(--s1);overflow:hidden;flex:none}
.ph img{width:100%;height:100%;object-fit:cover;display:block}
.pt{flex:1;min-width:240px}.role{color:var(--m);font-size:14px;margin:2px 0 12px}.pt p{color:var(--m);max-width:62ch}
.lk{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
form{max-width:640px}.fg{display:grid;grid-template-columns:1fr 1fr;gap:16px}.full{grid-column:1/-1}
label{display:grid;gap:8px;font-size:14px;font-weight:500;color:var(--tx);align-content:start}
label i{font-style:normal;font-weight:400;color:var(--m);font-size:12px;margin-left:4px}
input,select,textarea{width:100%;background:var(--s1);border:1px solid var(--l2);border-radius:var(--r1);color:var(--tx);padding:0 12px;height:40px;font:inherit;font-size:15px;font-weight:400;transition:border-color .15s,box-shadow .15s}
input:hover,select:hover,textarea:hover{border-color:var(--m)}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--a);box-shadow:var(--ring)}
select{appearance:none;padding-right:36px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23a3a7b1' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center}
textarea{height:auto;min-height:128px;padding:10px 12px;resize:vertical;line-height:1.5}
.ct{justify-self:end;font-size:12px;color:var(--m);font-weight:400}
.hp{position:absolute;left:-9999px}
.fa{display:flex;align-items:center;gap:16px;margin-top:24px;flex-wrap:wrap}
.msg{font-size:14px;min-height:20px}.msg.err{color:var(--er)}
.done{max-width:640px;border:1px solid var(--l);border-radius:var(--r2);background:var(--s1);padding:32px}
.done:before{content:"";display:block;width:8px;height:8px;border-radius:50%;background:var(--ok);margin-bottom:16px}
.done p{color:var(--m);margin:8px 0 24px}
footer{border-top:1px solid var(--l);margin-top:64px;padding:24px 0 32px;color:var(--m);font-size:14px}
footer .w{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
footer a{text-decoration:none}footer a:hover{color:var(--tx);text-decoration:underline}
.nf{padding:120px 0;text-align:left}.nf p{color:var(--m);margin:12px 0 24px}
@media(max-width:720px){
.menu{display:inline-flex;align-items:center}
nav{display:none;position:absolute;left:0;right:0;top:60px;flex-direction:column;background:var(--bg);border-bottom:1px solid var(--l);padding:8px 24px 16px;gap:2px}
header.open nav{display:flex}nav a{padding:12px;font-size:16px}
.hero{padding:56px 0 48px}.pg{padding-top:40px}
.li{grid-template-columns:1fr;gap:8px;padding:16px 0}.ra{display:none}
.pr,.cta{grid-template-columns:1fr}.pr{gap:24px}
.val{grid-template-columns:1fr;gap:4px}.fg{grid-template-columns:1fr}
.btn:not(.sm){min-height:44px}.btn.sm{min-height:36px}input,select{height:44px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}html{scroll-behavior:auto}}`;

const person = (img, name, role, bio, links) => `<div class="ppl"><div class="ph"><img src="${img}" alt="${name}" onerror="this.remove()"></div><div class="pt"><h3>${name}</h3><div class="role">${role}</div><p>${bio}</p>${links ? `<div class="lk">${links}</div>` : ''}</div></div>`;

const HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Europa Crest builds good technology services while keeping your privacy safe."><meta name="theme-color" content="#08090b"><title>Europa Crest</title><link rel="icon" href="/favicon.png"><link rel="apple-touch-icon" href="/favicon.png"><style>${CSS}</style></head><body>
<a class="skip" href="#content">Skip to content</a>
<header id="top"><div class="w"><a class="brand" href="#/" aria-label="Europa Crest home"><img src="/logo-mark.png" alt="" onerror="this.remove()"><span>Europa Crest</span></a>
<button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
<nav id="nav" aria-label="Main"><a data-p="home" href="#/">Home</a><a data-p="about" href="#/about">About</a><a data-p="projects" href="#/projects">Projects</a><a data-p="apply" href="#/apply">Apply</a><a data-p="feedback" href="#/feedback">Feedback</a></nav></div></header>

<main id="content" tabindex="-1">
<div id="home" class="page"><div class="w">
<div class="hero"><h1>Technology built with intention.</h1><p>Europa Crest is a technology company focused on building good services while keeping your privacy safe. No ads. No tracking.</p><div class="bt"><a class="btn" href="#/projects">View projects</a><a class="btn g" href="#/about">About us</a></div></div>
<section><h2>What we are building</h2><p class="sub">Live services, available now.</p><div class="list">${rows}</div></section>
<section><div class="pr"><div><h3>No ads</h3><p>Nothing here is paid for with your attention.</p></div><div><h3>No tracking</h3><p>We collect only what a service needs to work.</p></div><div><h3>No data selling</h3><p>Your data is not a product.</p></div></div></section>
<section><div class="cta"><div class="box"><h3>Want to build with us?</h3><p>Developers are welcome. Tell us what you build.</p><a class="btn g sm" href="#/apply">Apply as developer</a></div><div class="box"><h3>Help us improve</h3><p>Bugs, ideas, complaints. We read all of it.</p><a class="btn g sm" href="#/feedback">Send feedback</a></div></div></section>
</div></div>

<div id="about" class="page" hidden><div class="w"><div class="pg"><h1 tabindex="-1">About</h1></div>
<p class="mission">Most technology is built to grab attention, collect data and show ads. Europa Crest exists to show that a different way is possible: technology that respects the people who use it.</p>
<div class="val"><b>Privacy First</b><span>No tracking, no selling data, no ad networks. We collect only what a service needs to work.</span></div>
<div class="val"><b>Fast and Reliable</b><span>Built on Cloudflare's global network, so our services stay quick and dependable.</span></div>
<div class="val"><b>Open Development</b><span>Developers can apply to join us and help build what we make.</span></div>
<div class="val"><b>Community Driven</b><span>A small, focused team that cares more about quality than rushing.</span></div>
<section style="padding-top:64px"><h2>People</h2><div style="height:24px"></div>
${person('/founder.png', 'Ayush Raj Sinha', 'Founder · Student, Independent Researcher', "I'm a student who believes technology should serve people, not the other way around. Europa Crest started with a simple question: what would the internet look like if it was built with intention? No ads, no tracking, no dark patterns. Just tools that actually help. I'm also an independent researcher, and Europa Crest is the practical side of that same idea. It's still early and the team is small, but the direction is clear. Good technology is possible, and we're building it.", '<a class="btn g sm" href="https://www.linkedin.com/in/ayush-raj-sinha-5493b9443" target="_blank" rel="noopener">LinkedIn</a><a class="btn g sm" href="https://ayushonlyyy.github.io/" target="_blank" rel="noopener">Portfolio</a>')}
${person('/vasu.png', 'Vasu Rawat', 'Lead Developer', "I'm Vasu, a web developer from Uttarkashi with two years of experience. I work mostly with JavaScript and CSS, and I also use AI to help with my code. I lead the development side of Europa Crest.", '')}
</section></div></div>

<div id="projects" class="page" hidden><div class="w"><div class="pg"><h1 tabindex="-1">Projects</h1><p class="sub">Everything we have built so far.</p></div><div class="grid">${cards}</div></div></div>

<div id="apply" class="page" hidden><div class="w"><div class="pg"><h1 tabindex="-1">Apply as a developer</h1><p class="sub">Tell us who you are and what you build. We read every application personally and reply by email if it's a fit.</p></div>
${form('apply', 'Application received', 'Submit another application', inp('fullName', 'Full name', true, 'text', 'name') + inp('username', 'Username', true, 'text', 'username') + inp('email', 'Email', true, 'email', 'email') + inp('country', 'Country', true, 'text', 'country-name') + `<label class="full">Skills<input name="skills" type="text" required maxlength="200" placeholder="For example: JavaScript, Python, UI design"></label>` + sel('experience', 'Experience level', ['Beginner (0–1 years)', 'Intermediate (1–3 years)', 'Experienced (3–5 years)', 'Senior (5+ years)']) + `<label class="full">${lbl('Portfolio or GitHub', false)}<input name="portfolio" type="text" maxlength="200" autocomplete="off"></label>` + area('additional', 'Anything else', 450, false), 'Send application')}
</div></div>

<div id="feedback" class="page" hidden><div class="w"><div class="pg"><h1 tabindex="-1">Feedback</h1><p class="sub">Found a bug, have an idea, or want something changed? Tell us. The team reads every message.</p></div>
${form('feedback', 'Feedback sent', 'Send more feedback', inp('name', 'Name', true, 'text', 'name') + inp('email', 'Email', true, 'email', 'email') + sel('type', 'Feedback type', ['General Feedback', 'Bug Report', 'Feature Request', 'Design Suggestion', 'Performance Issue', 'Other']) + area('message', 'Message', 1500, true), 'Send feedback')}
</div></div>
</main>

<footer><div class="w"><span>© 2026 Europa Crest. All rights reserved.</span><a href="mailto:europacrest@gmail.com">europacrest@gmail.com</a></div></footer>
<script>
const T={home:'Europa Crest',about:'About | Europa Crest',projects:'Projects | Europa Crest',apply:'Apply | Europa Crest',feedback:'Feedback | Europa Crest'};
const hd=document.getElementById('top'),mb=document.querySelector('.menu');
let first=true;
function setMenu(o){hd.classList.toggle('open',o);mb.setAttribute('aria-expanded',o);mb.textContent=o?'Close':'Menu'}
mb.addEventListener('click',()=>setMenu(!hd.classList.contains('open')));
function go(){
const raw=location.hash;if(raw&&!raw.startsWith('#/'))return;
const h=raw.replace('#/','')||'home',id=T[h]?h:'home';
document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==id);
document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.p===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
document.title=T[id];setMenu(false);scrollTo(0,0);
if(!first){const t=document.querySelector('#'+id+' h1');if(t)t.focus({preventScroll:true})}
first=false}
addEventListener('hashchange',go);go();
document.querySelectorAll('.ct').forEach(c=>{const t=c.previousElementSibling,m=c.dataset.max;t.addEventListener('input',()=>c.textContent=t.value.length+' / '+m)});
document.querySelectorAll('form').forEach(f=>{
const m=f.querySelector('.msg'),b=f.querySelector('button[type=submit]'),d=f.nextElementSibling,label=b.textContent;
d.querySelector('[data-again]').addEventListener('click',()=>{d.hidden=true;f.hidden=false;f.querySelector('input:not(.hp)').focus()});
f.addEventListener('submit',async e=>{
e.preventDefault();b.disabled=true;b.textContent='Sending...';m.className='msg';m.textContent='';
try{const r=await fetch('/api/'+f.dataset.k,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});const j=await r.json();
if(r.ok){f.reset();f.querySelectorAll('.ct').forEach(c=>c.textContent='0 / '+c.dataset.max);d.querySelector('.dt').textContent=f.dataset.ok;f.hidden=true;d.hidden=false;d.focus()}
else{m.className='msg err';m.textContent=j.error||'Something went wrong. Please try again.'}}
catch(x){m.className='msg err';m.textContent='Network problem. Check your connection and try again.'}
b.disabled=false;b.textContent=label})});
</script></body></html>`;

const NOT_FOUND = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Europa Crest</title><link rel="icon" href="/favicon.png"><style>${CSS}</style></head><body><main><div class="w nf"><h1>Page not found</h1><p>The page you are looking for does not exist.</p><a class="btn" href="/">Back to Europa Crest</a></div></main></body></html>`;

const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY' };

export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (req.method === 'POST' && p.startsWith('/api/') && Object.hasOwn(FORMS, p.slice(5))) return submit(req, env, p.slice(5));
    if (req.method === 'GET' && p === '/') {
      return new Response(HTML, { headers: { 'Content-Type': 'text/html;charset=UTF-8', ...SEC } });
    }
    return new Response(NOT_FOUND, { status: 404, headers: { 'Content-Type': 'text/html;charset=UTF-8', ...SEC } });
  },
};
