import { projects } from './projects.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= Branding =================
   LOGO SLOT: the replacement logo is supplied separately.
   When you have the file, drop it in public/brand/ and set:
     logo: { src: '/brand/your-logo.svg', width: <intrinsic width>, height: <intrinsic height> }
   It is rendered with a fixed height and width:auto, so proportions are never distorted.
   Until then the company name is shown as plain text (not a logo). */
const BRAND = { name: 'Europa Crest', email: 'europacrest@gmail.com', logo: null };
const BUILD = '3'; // bump to bust static asset caches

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
    return j({ error: `Could not send right now. Please try again later or write to ${BRAND.email}` }, 502);
  }
  return j({ ok: true, ref });
}

/* Live status: HEAD each live link (real response time), cached 60s. "unknown" until SUBDOMAIN is set.
   /api/status         -> { slug: 'up' | 'down' | 'unknown' }            (unchanged shape)
   /api/status/detail  -> { checkedAt, services: { slug: { state, ms, name } } } */
const ready = p => p.link && !p.link.includes('your-subdomain');
async function probe(p) {
  if (!ready(p)) return { state: 'unknown', ms: null, name: p.name };
  const t = Date.now();
  try {
    const r = await fetch(p.link, { method: 'HEAD', signal: AbortSignal.timeout(3000) });
    return { state: r.ok ? 'up' : 'down', ms: Date.now() - t, name: p.name };
  } catch { return { state: 'down', ms: null, name: p.name }; }
}
async function status(ctx, url, flat) {
  const cache = caches.default, key = new Request(url.origin + '/api/status/detail');
  let hit = await cache.match(key), data;
  if (hit) data = await hit.json();
  else {
    const services = {};
    await Promise.all(projects.map(async p => { services[p.slug] = await probe(p); }));
    data = { checkedAt: new Date().toISOString(), services };
    ctx.waitUntil(cache.put(key, Response.json(data, { headers: { 'Cache-Control': 'public, max-age=60' } })));
  }
  const body = flat ? Object.fromEntries(Object.entries(data.services).map(([k, v]) => [k, v.state])) : data;
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=60' } });
}

/* ================= Presentation ================= */
const ICON = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
  about: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-4 3.6-6 7-6s6.2 2 7 6"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  chat: '<path d="M5 5h14a1 1 0 011 1v9a1 1 0 01-1 1h-8l-4 4v-4H5a1 1 0 01-1-1V6a1 1 0 011-1z"/>',
};
const ico = n => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const arrow = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const NAV = [['/', 'Home', 'home'], ['/about', 'About', 'about'], ['/projects', 'Projects', 'grid'], ['/status', 'Status', 'pulse'], ['/apply', 'Apply', 'code'], ['/feedback', 'Feedback', 'chat']];
const pill = p => `<span class="pill" data-slug="${esc(p.slug)}" data-s="checking"><i></i><span>${esc(p.status)}</span></span>`;
const isCur = (path, h) => (h === '/' ? path === '/' : path === h || path.startsWith(h + '/'));

const brand = () => `<a class="brand" href="/" aria-label="${esc(BRAND.name)} home" data-logo-slot>${BRAND.logo
  ? `<img src="${esc(BRAND.logo.src)}" alt="" width="${+BRAND.logo.width}" height="${+BRAND.logo.height}">`
  : `<span class="brand-text">${esc(BRAND.name)}</span>`}</a>`;

/* ---- form helpers ---- */
const lbl = (l, req) => `${l}${req ? '' : ' <i>Optional</i>'}`;
const inp = (n, l, req = true, t = 'text', ac = 'off') => `<label>${lbl(l, req)}<input name="${n}" type="${t}"${req ? ' required' : ''} maxlength="200" autocomplete="${ac}"></label>`;
const sel = (n, l, o) => `<label class="full">${l}<select name="${n}" required><option value="">Select</option>${o.map(x => `<option>${x}</option>`).join('')}</select></label>`;
const chips = (n, l, o) => `<fieldset class="fl full"><legend class="fl" style="margin-bottom:10px">${l}</legend><div class="chips">${o.map((x, i) => `<label><input type="radio" name="${n}" value="${x}"${i ? '' : ' required'}><span>${x}</span></label>`).join('')}</div></fieldset>`;
const area = (n, l, max, req) => `<label class="full">${lbl(l, req)}<textarea name="${n}"${req ? ' required' : ''} maxlength="${max}"></textarea><small class="ct" data-max="${max}">0 / ${max}</small></label>`;
const form = (k, ok, again, body, send) => `<div class="panel glass" data-r><form data-k="${k}" data-ok="${ok}"><div class="meter" aria-hidden="true"><i></i></div><span class="meter-l mono"></span><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="fg">${body}</div><div class="fa"><button class="btn" type="submit">${send}</button><div class="msg" role="alert"></div><span class="draft" hidden>Draft saved on this device</span></div></form><div class="done" hidden role="status" tabindex="-1"><svg class="tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><path d="M20 33l8 8 16-17"/></svg><h2 class="dt"></h2><div class="ref"></div><p>We will reply by email if it is a fit.</p><button class="btn g sm" type="button" data-again>${again}</button></div></div>`;

const person = (img, name, role, bio, links) => `<div class="ppl glass" data-r><div class="ph"><img src="${img}" alt="${name}" loading="lazy" onerror="this.remove()"></div><div class="pt"><h3>${name}</h3><div class="role">${role}</div><p>${bio}</p>${links ? `<div class="lk">${links}</div>` : ''}</div></div>`;

const words = (t, cls = 'sw') => t.split(' ').map(w => `<span class="${cls}">${w}</span>`).join(' ');
const disp = (parts) => parts.map(([t, g], i) => `<span class="w"><span style="--i:${i}"${g ? ' class="gt"' : ''}>${t}</span></span>`).join(' ');

/* ---- project components ---- */
const tile = (p, i) => `<a class="ptile glass tilt${i === 0 ? ' big' : ''}" href="/projects/${esc(p.slug)}" data-r style="--i:${i}"><div class="pt-img"><img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.remove()"></div><span class="glare"></span><div class="pt-info"><div class="pt-top">${pill(p)}<span class="pt-arrow">${arrow}</span></div><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p></div></a>`;
const show = (p, i) => `<article class="show" data-r><a class="show-img glass tilt" href="/projects/${esc(p.slug)}" tabindex="-1" aria-hidden="true"><div class="pt-img"><img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.remove()"></div><span class="glare"></span></a><div>${pill(p)}<h2>${esc(p.name)}</h2><p>${esc(p.description)}</p><a class="btn" href="/projects/${esc(p.slug)}">View project ${arrow}</a></div></article>`;
const noProjects = '<div class="empty glass">No projects are published yet.</div>';

const PRINCIPLES = ['No ads', 'No tracking', 'No data selling', 'Built with intention', 'Privacy first'];
const marquee = () => { const s = PRINCIPLES.map(t => `<span>${t}</span>`).join(''); return `<div class="marquee" aria-hidden="true"><div class="track">${s}${s}</div></div>`; };

/* ---- pages ---- */
const PAGES = {
  '/': { title: 'Europa Crest', desc: 'Europa Crest builds good technology services while keeping your privacy safe.', body: () => `
<div class="hero"><div><span class="lbl">Technology company</span><h1 class="disp" aria-label="Technology built with intention.">${disp([['Technology'], ['built'], ['with'], ['intention.', 1]])}</h1><p class="lead">Europa Crest is a technology company focused on building good services while keeping your privacy safe. No ads. No tracking.</p><div class="bt"><a class="btn" href="/projects">View projects ${arrow}</a><a class="btn g" href="/about">About us</a></div></div>
<div class="stage" id="bot-stage" aria-hidden="true"><i class="ring r3"></i><i class="ring r1"></i><i class="ring r2"></i></div></div>
${marquee()}
<section><div class="sec-h" data-r><h2>What we are building</h2><span class="lbl">Live services</span></div><div class="bento">${projects.length ? projects.map(tile).join('') : noProjects}
<div class="mini glass" data-r style="--i:1"><h3>Want to build with us?</h3><p>Developers are welcome. Tell us what you build.</p><a class="btn g sm" href="/apply">Apply as developer</a></div>
<div class="mini glass" data-r style="--i:2"><h3>Help us improve</h3><p>Bugs, ideas, complaints. We read all of it.</p><a class="btn g sm" href="/feedback">Send feedback</a></div></div></section>
<section><div class="sec-h" data-r><h2>Privacy, <span class="gt">stated plainly</span></h2></div><div class="priv"><div class="glass" data-r><span class="n">01</span><h3>No ads</h3><p>Nothing here is paid for with your attention.</p></div><div class="glass" data-r style="--i:1"><span class="n">02</span><h3>No tracking</h3><p>We collect only what a service needs to work.</p></div><div class="glass" data-r style="--i:2"><span class="n">03</span><h3>No data selling</h3><p>Your data is not a product.</p></div></div></section>` },

  '/about': { title: 'About | Europa Crest', desc: 'Why Europa Crest exists and who builds it.', body: () => `
<div class="pg"><span class="lbl">About</span><h1 tabindex="-1">Technology that <span class="gt">respects</span> people.</h1></div>
<p class="mission">${words('Most technology is built to grab attention, collect data and show ads. Europa Crest exists to show that a different way is possible: technology that respects the people who use it.')}</p>
<div class="vals">
<div class="val glass" data-r><span class="mono">01</span><h3>Privacy First</h3><span class="d">No tracking, no selling data, no ad networks. We collect only what a service needs to work.</span></div>
<div class="val glass" data-r style="--i:1"><span class="mono">02</span><h3>Fast and Reliable</h3><span class="d">Built on Cloudflare's global network, so our services stay quick and dependable.</span></div>
<div class="val glass" data-r style="--i:2"><span class="mono">03</span><h3>Open Development</h3><span class="d">Developers can apply to join us and help build what we make.</span></div>
<div class="val glass" data-r style="--i:3"><span class="mono">04</span><h3>Community Driven</h3><span class="d">A small, focused team that cares more about quality than rushing.</span></div></div>
<section><div class="sec-h" data-r><h2>People</h2></div>
${person('/founder.png', 'Ayush Raj Sinha', 'Founder · Student, Independent Researcher', "I'm a student who believes technology should serve people, not the other way around. Europa Crest started with a simple question: what would the internet look like if it was built with intention? No ads, no tracking, no dark patterns. Just tools that actually help. I'm also an independent researcher, and Europa Crest is the practical side of that same idea. It's still early and the team is small, but the direction is clear. Good technology is possible, and we're building it.", '<a class="btn g sm" href="https://www.linkedin.com/in/ayush-raj-sinha-5493b9443" target="_blank" rel="noopener">LinkedIn</a><a class="btn g sm" href="https://ayushonlyyy.github.io/" target="_blank" rel="noopener">Portfolio</a>')}
${person('/vasu.png', 'Vasu Rawat', 'Lead Developer', "I'm Vasu, a web developer from Uttarkashi with two years of experience. I work mostly with JavaScript and CSS, and I also use AI to help with my code. I lead the development side of Europa Crest.", '')}
</section>` },

  '/projects': { title: 'Projects | Europa Crest', desc: 'Everything Europa Crest has built so far.', body: () => `
<div class="pg"><span class="lbl">Projects</span><h1 tabindex="-1">Everything we have <span class="gt">built</span>.</h1><p class="sub">Live services, checked in real time.</p></div>
${projects.length ? projects.map(show).join('') : noProjects}` },

  '/status': { title: 'Status | Europa Crest', desc: 'Live status and response time for every Europa Crest service.', body: () => `
<div class="pg"><span class="lbl">Status</span><h1 tabindex="-1">Live <span class="gt">status</span>.</h1><p class="sub">A real request is sent to each service. Nothing here is simulated.</p></div>
<div class="sum glass" id="sum" data-s="checking" aria-live="polite" data-r><i class="orb"></i><div><h2>Checking services…</h2><p>One moment.</p></div></div>
${projects.length ? projects.map((p, i) => `<article class="svc glass" data-slug="${esc(p.slug)}" data-s="checking" data-r style="--i:${i}"><div><h3>${esc(p.name)}</h3></div>${pill(p)}<div class="bar" aria-hidden="true"><i></i></div><div class="meta"><span>Response time</span><span class="ms skel">000 ms</span></div></article>`).join('') : noProjects}
<p class="note">Checked from Cloudflare's network. Results are cached for 60 seconds.</p>` },

  '/apply': { title: 'Apply | Europa Crest', desc: 'Apply to build with Europa Crest.', body: () => `
<div class="pg"><span class="lbl">Join us</span><h1 tabindex="-1">Apply as a <span class="gt">developer</span>.</h1><p class="sub">Tell us who you are and what you build. We read every application personally and reply by email if it's a fit.</p></div>
${form('apply', 'Application received', 'Submit another application', inp('fullName', 'Full name', true, 'text', 'name') + inp('username', 'Username', true, 'text', 'username') + inp('email', 'Email', true, 'email', 'email') + inp('country', 'Country', true, 'text', 'country-name') + `<label class="full">Skills<input name="skills" type="text" required maxlength="200" placeholder="For example: JavaScript, Python, UI design"></label>` + sel('experience', 'Experience level', ['Beginner (0–1 years)', 'Intermediate (1–3 years)', 'Experienced (3–5 years)', 'Senior (5+ years)']) + `<label class="full">${lbl('Portfolio or GitHub', false)}<input name="portfolio" type="text" maxlength="200" autocomplete="off"></label>` + area('additional', 'Anything else', 450, false), 'Send application')}` },

  '/feedback': { title: 'Feedback | Europa Crest', desc: 'Send feedback to Europa Crest.', body: () => `
<div class="pg"><span class="lbl">Feedback</span><h1 tabindex="-1">Tell us what to <span class="gt">improve</span>.</h1><p class="sub">Found a bug, have an idea, or want something changed? The team reads every message.</p></div>
${form('feedback', 'Feedback sent', 'Send more feedback', inp('name', 'Name', true, 'text', 'name') + inp('email', 'Email', true, 'email', 'email') + chips('type', 'Feedback type', ['General Feedback', 'Bug Report', 'Feature Request', 'Design Suggestion', 'Performance Issue', 'Other']) + area('message', 'Message', 1500, true), 'Send feedback')}` },
};

const detail = p => {
  const i = projects.indexOf(p), nx = projects.length > 1 ? projects[(i + 1) % projects.length] : null;
  return { title: `${p.name} | Europa Crest`, desc: p.description, body: () => `
<div class="pg"><a class="crumb" href="/projects">← Projects</a><h1 tabindex="-1">${esc(p.name)}</h1><div>${pill(p)}</div><p class="sub">${esc(p.description)}</p></div>
<div class="frame glass" data-r><div><img src="${esc(p.image)}" alt="" onerror="this.remove()"></div></div>
<div class="info"><div class="glass" data-r><span class="lbl">Status</span><b>${esc(p.status)}</b></div><div class="glass" data-r style="--i:1"><span class="lbl">Access</span>${ready(p) ? `<a class="btn g sm" href="${esc(p.link)}" target="_blank" rel="noopener">Visit live ${arrow}</a>` : '<b>Not live yet</b>'}</div><div class="glass" data-r style="--i:2"><span class="lbl">Response time</span><b data-ms="${esc(p.slug)}">Checking…</b></div></div>
${nx ? `<a class="next glass" href="/projects/${esc(nx.slug)}" data-r><div><span class="lbl">Next project</span><h3>${esc(nx.name)}</h3></div><span class="pt-arrow">${arrow}</span></a>` : ''}` };
};

const NAVS = path => NAV.filter(n => n[0] !== '/apply').map(([h, t]) => `<a href="${h}"${isCur(path, h) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
const DOCK = path => NAV.map(([h, t, ic]) => `<a href="${h}"${isCur(path, h) ? ' aria-current="page"' : ''}>${ico(ic)}<span>${t}</span></a>`).join('');

const shell = (path, pg, status = 200) => {
  const data = JSON.stringify({ email: BRAND.email, items: [...NAV.map(([h, t]) => [t, h, 'Page']), ...projects.map(p => [p.name, '/projects/' + p.slug, 'Project'])] }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="${esc(pg.desc)}"><meta name="theme-color" content="#05060B"><meta property="og:title" content="${esc(pg.title)}"><meta property="og:description" content="${esc(pg.desc)}"><meta property="og:type" content="website"><title>${esc(pg.title)}</title><link rel="canonical" href="https://europacrest.com${path}"><link rel="icon" href="/favicon.png" type="image/png">${status === 404 ? '<meta name="robots" content="noindex">' : ''}<link rel="stylesheet" href="/css/app.css?v=${BUILD}"><link rel="stylesheet" href="/css/companion.css?v=${BUILD}"><script>document.documentElement.classList.add('js')</script><noscript><style>.js [data-r]{opacity:1}</style></noscript></head><body>
<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div><div class="grain" aria-hidden="true"></div>
<a class="skip" href="#content">Skip to content</a>
<header class="nav glass">${brand()}<nav class="links" aria-label="Main"><i class="nav-ind" aria-hidden="true"></i>${NAVS(path)}</nav><button class="nbtn" type="button" data-k aria-label="Search">Search <kbd>/</kbd></button><a class="btn sm cta" href="/apply"${isCur(path, '/apply') ? ' aria-current="page"' : ''}>Apply</a></header>
<nav class="dock glass" aria-label="Mobile">${DOCK(path)}</nav>
<main id="content" tabindex="-1" class="wrap">${pg.body()}
<footer><div class="foot glass" data-r><div><h2>Build <span class="gt">with us.</span></h2></div><div class="cols"><div class="col"><span class="lbl">Pages</span>${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div><div class="col"><span class="lbl">Contact</span><a href="mailto:${BRAND.email}">${BRAND.email}</a><button class="lnk" type="button" data-copy>Copy email</button><button class="lnk" type="button" data-bot-toggle aria-pressed="true">Companion: on</button></div></div></div><div class="copy"><span>© 2026 ${esc(BRAND.name)}. All rights reserved.</span><span>No ads. No tracking.</span></div></footer></main>
<dialog id="pal" aria-label="Search"><div class="pal glass"><input id="pi" type="text" placeholder="Go to…" role="combobox" aria-expanded="true" aria-controls="pl" autocomplete="off"><ul id="pl" role="listbox"></ul></div></dialog>
<script type="application/json" id="ec-data">${data}</script>
<script src="/js/companion.js?v=${BUILD}" defer></script><script src="/js/app.js?v=${BUILD}" defer></script>
</body></html>`;
};

const NF = { title: 'Page not found | Europa Crest', desc: 'Page not found.', body: () => `<div class="nf"><span class="lbl">404</span><h1 tabindex="-1">Page not <span class="gt">found</span>.</h1><p class="sub">The page you are looking for does not exist.</p><a class="btn" href="/">Back to ${esc(BRAND.name)}</a></div>` };

const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY' };
const html = (s, st = 200) => new Response(s, { status: st, headers: { 'Content-Type': 'text/html;charset=UTF-8', ...SEC } });

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : url.pathname;
    if (req.method === 'POST' && p.startsWith('/api/') && Object.hasOwn(FORMS, p.slice(5))) return submit(req, env, p.slice(5));
    if (req.method === 'GET' && p === '/api/status') return status(ctx, url, true);
    if (req.method === 'GET' && p === '/api/status/detail') return status(ctx, url, false);
    if (req.method === 'GET') {
      if (PAGES[p]) return html(shell(p, PAGES[p]));
      const m = p.match(/^\/projects\/([a-z0-9-]+)$/), proj = m && projects.find(x => x.slug === m[1]);
      if (proj) return html(shell(p, detail(proj)));
    }
    return html(shell('/404', NF, 404), 404);
  },
};
