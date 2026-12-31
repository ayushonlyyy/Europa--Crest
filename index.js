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

/* Live status: HEAD each live link, cached 60s. "unknown" until SUBDOMAIN is set.
   /api/status           -> { slug: 'up' | 'down' | 'unknown' }      (unchanged contract)
   /api/status?detail=1  -> { slug: { s, ms, t } }                   (adds measured latency + check time) */
const ready = p => !!p.link && p.state !== 'upcoming' && !p.link.includes('your-subdomain');
const liveP = projects.filter(p => p.state !== 'upcoming'), soonP = projects.filter(p => p.state === 'upcoming');
async function probe(p) {
  if (!ready(p)) return { s: 'unknown' };
  const t0 = Date.now();
  try { const r = await fetch(p.link, { method: 'HEAD', signal: AbortSignal.timeout(3000) }); return { s: r.ok ? 'up' : 'down', ms: Date.now() - t0 }; }
  catch { return { s: 'down' }; }
}
async function statusData(ctx, url) {
  const cache = caches.default, key = new Request(url.origin + '/api/status');
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const out = {}, t = Date.now();
  await Promise.all(projects.map(async p => { out[p.slug] = { ...(await probe(p)), t }; }));
  ctx.waitUntil(cache.put(key, Response.json(out, { headers: { 'Cache-Control': 'public, max-age=60' } })));
  return out;
}
async function status(ctx, url) {
  const d = await statusData(ctx, url);
  if (url.searchParams.has('detail')) return Response.json(d, { headers: { 'Cache-Control': 'public, max-age=60' } });
  return Response.json(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.s])), { headers: { 'Cache-Control': 'public, max-age=60' } });
}

/* ================= Presentation ================= */
const V = '17';  // bump to bust cache of /app.css, /app.js, /robot.js
const I = {
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>',
  about: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
  projects: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  status: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  apply: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/>',
  feedback: '<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  noads: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  notrack: '<path d="M3 12s3.5-6.5 9-6.5S21 12 21 12s-3.5 6.5-9 6.5S3 12 3 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>',
  nosell: '<path d="M12 3 4.5 6v5.5c0 4.5 3 8 7.5 9.5 4.5-1.5 7.5-5 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
};
const ic = (n, c = 'ico') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const NAV = [['/', 'Home', 'home'], ['/about', 'About', 'about'], ['/projects', 'Projects', 'projects'], ['/apply', 'Apply', 'apply'], ['/feedback', 'Feedback', 'feedback']];
const arrow = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const EMAIL = 'europacrest@gmail.com';

/* ---- form helpers ---- */
const lbl = (l, req) => `<span class="lt">${l}${req ? '' : ' <i>Optional</i>'}</span>`;
const inp = (n, l, req = true, t = 'text', ac = 'off') => `<label>${lbl(l, req)}<input name="${n}" type="${t}"${req ? ' required' : ''} maxlength="200" autocomplete="${ac}"></label>`;
const sel = (n, l, o) => `<label class="full"><span class="lt">${l}</span><select name="${n}" required><option value="">Select</option>${o.map(x => `<option>${x}</option>`).join('')}</select></label>`;
const chips = (n, l, o) => `<fieldset class="fl full"><legend class="fl" style="margin-bottom:10px">${l}</legend><div class="chips">${o.map((x, i) => `<label><input type="radio" name="${n}" value="${x}"${i ? '' : ' required'}><span>${x}</span></label>`).join('')}</div></fieldset>`;
const area = (n, l, max, req) => `<label class="full">${lbl(l, req)}<textarea name="${n}"${req ? ' required' : ''} maxlength="${max}"></textarea><small class="ct" data-max="${max}">0 / ${max}</small></label>`;
const form = (k, ok, again, body, send, aside, say) => `<div class="formwrap" data-r data-say="${say}"><div>
<form class="glass flat" data-k="${k}" data-ok="${ok}"><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="fg">${body}</div><div class="fa"><button class="btn" type="submit">${send}</button><div class="msg" role="alert"></div><span class="draft" hidden>Draft saved on this device <button type="button" data-clear>Clear</button></span></div></form>
<div class="done glass flat" hidden role="status" tabindex="-1"><h2 class="dt"></h2><div class="ref"></div><p>We will reply by email if it is a fit.</p><button class="btn g sm" type="button" data-again>${again}</button></div></div>
<aside class="glass aside" data-aside hidden aria-label="Progress"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8FB4FF"/><stop offset="1" stop-color="#9B8CFF"/></linearGradient></defs><circle class="t" cx="60" cy="60" r="50"/><circle class="v" cx="60" cy="60" r="50"/></svg><b data-pct>0%</b></div><div style="display:grid;gap:14px"><div><div class="lbl" style="margin-bottom:12px">${aside}</div><ul class="checks"></ul></div><div class="note">Drafts save on this device as you type.<br><kbd>⌘</kbd> <kbd>Enter</kbd> sends.</div></div></aside></div>`;

const person = (img, name, role, bio, links) => `<div class="glass person flat" data-r><div class="ph"><img src="${img}" alt="${name}" loading="lazy" onerror="this.remove()"></div><div><h3>${name}</h3><div class="role">${role}</div><p>${bio}</p>${links ? `<div class="lk">${links}</div>` : ''}</div></div>`;

const badge = p => p.state === 'upcoming' ? '<span class="badge soon">Coming soon</span>' : '<span class="badge live">Live</span>';
const img = p => `<img src="${esc(p.image)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`;
const card = p => `<article class="glass pc tilt" data-r><div class="shot">${img(p)}</div><div class="meta"><div class="row"><h3><a class="stretch" href="/projects/${esc(p.slug)}">${esc(p.name)}</a></h3>${badge(p)}</div><p>${esc(p.description)}</p><div class="acts">${ready(p) ? `<a class="btn sm" href="${esc(p.link)}" target="_blank" rel="noopener">Open ${arrow}</a>` : ''}<span class="note">Details →</span></div></div></article>`;
const upCard = p => `<article class="glass up tilt" data-r><div class="upv">${img(p)}</div><div class="upb">${badge(p)}<h3><a class="stretch" href="/projects/${esc(p.slug)}">${esc(p.name)}</a></h3><p>${esc(p.description)}</p><span class="note">See what is coming →</span></div></article>`;
const liveGrid = () => `<div class="bento">${liveP.map(p => `<div class="span-6">${card(p)}</div>`).join('')}</div>`;
const soonList = () => `<div style="display:grid;gap:16px">${soonP.map(upCard).join('')}</div>`;
const word = s => s.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');

/* ---- pages ---- */
const PAGES = {
  '/': { title: 'Europa Crest', desc: 'Europa Crest builds good technology services while keeping your privacy safe.', body: () => `
<div class="hero"><div class="hero-copy"><span class="eyebrow glass flat" data-r><i></i>Technology company</span><h1 class="disp" data-r>Technology built with <span class="grad">intention.</span></h1><p data-r>Europa Crest is a technology company focused on building good services while keeping your privacy safe. No ads. No tracking.</p><div class="bt" data-r><a class="btn" href="/projects">View projects ${arrow}</a><a class="btn g" href="/about">About us</a></div></div>
<div class="sig" aria-hidden="true"><div class="gem"><i></i><i></i><i></i><img src="/brand/europa-crest-logo.jpg" alt=""></div></div></div>
<section data-say="curious|Here is everything we have built so far."><div class="sec-h" data-r><h2>What we are building</h2><span class="lbl">${liveP.length} live</span></div><div class="show" tabindex="0" role="region" aria-label="Project showcase">${liveP.map(card).join('')}</div><div class="bt sn"><button class="btn g sm" type="button" data-go="-1">Previous</button><button class="btn g sm" type="button" data-go="1">Next</button><span class="bar" aria-hidden="true"><i></i></span></div>${soonP.length ? `<div style="margin-top:16px">${soonList()}</div>` : ''}</section>
<section data-say="proud|My favorite part. Nobody gets tracked here."><div class="sec-h" data-r><h2>Privacy, stated plainly</h2></div><div class="bento">
<div class="glass tile span-4" data-r><div class="ib">${ic('noads')}</div><h3>No ads</h3><p>Nothing here is paid for with your attention.</p></div>
<div class="glass tile span-4" data-r><div class="ib">${ic('notrack')}</div><h3>No tracking</h3><p>We collect only what a service needs to work.</p></div>
<div class="glass tile span-4" data-r><div class="ib">${ic('nosell')}</div><h3>No data selling</h3><p>Your data is not a product.</p></div></div></section>
<section data-say="proud|Real people, real projects."><div class="sec-h" data-r><h2>Who is behind it</h2></div><div class="bento">
<a class="glass tile span-4" data-r href="/about" style="text-decoration:none"><h3>A small team</h3><p>Ayush Raj Sinha, Founder, and Vasu Rawat, Lead Developer.</p></a>
<a class="glass tile span-4" data-r href="/projects" style="text-decoration:none"><h3>Work you can open</h3><p>See each project, what it is and whether it is live.</p></a>
<a class="glass tile span-4" data-r href="mailto:${EMAIL}" style="text-decoration:none"><h3>A direct line</h3><p>${EMAIL}</p></a></div></section>
<section data-say="love|Want to build with us? Developers are welcome."><div class="bento">
${soonP[0] ? `<a class="glass tile span-4 tilt" data-r href="/projects/${esc(soonP[0].slug)}" style="text-decoration:none"><span class="lbl">Coming soon</span><h3>${esc(soonP[0].name)}</h3><p>${esc(soonP[0].description)}</p></a>` : `<a class="glass tile span-4 tilt" data-r href="/projects" style="text-decoration:none"><span class="lbl">Projects</span><h3>See everything</h3><p>All the services we have built so far.</p></a>`}
<div class="glass tile span-4" data-r><h3>Want to build with us?</h3><p>Developers are welcome. Tell us what you build.</p><a class="btn g sm" href="/apply" style="margin-top:auto;align-self:flex-start">Apply as developer</a></div>
<div class="glass tile span-4" data-r><h3>Help us improve</h3><p>Bugs, ideas, complaints. We read all of it.</p><a class="btn g sm" href="/feedback" style="margin-top:auto;align-self:flex-start">Send feedback</a></div></div></section>` },

  '/about': { title: 'About | Europa Crest', desc: 'Why Europa Crest exists and who builds it.', body: () => `
<div class="pg"><span class="lbl" data-r>About</span><h1 tabindex="-1" data-r>Why we exist</h1></div>
<p class="mission" data-say="curious|This is why Europa Crest exists.">${word('Most technology is built to grab attention, collect data and show ads. Europa Crest exists to show that a different way is possible: technology that respects the people who use it.')}</p>
<div class="bento" data-say="smug|Four rules we try to live by.">
<div class="glass val span-6" data-r><span class="mono">01</span><h3>Privacy First</h3><span>No tracking, no selling data, no ad networks. We collect only what a service needs to work.</span></div>
<div class="glass val span-6" data-r><span class="mono">02</span><h3>Fast and Reliable</h3><span>Built on Cloudflare's global network, so our services stay quick and dependable.</span></div>
<div class="glass val span-6" data-r><span class="mono">03</span><h3>Open Development</h3><span>Developers can apply to join us and help build what we make.</span></div>
<div class="glass val span-6" data-r><span class="mono">04</span><h3>Community Driven</h3><span>A small, focused team that cares more about quality than rushing.</span></div></div>
<section style="padding-top:56px" data-say="wink|Say hi to the people behind it."><div class="sec-h" data-r><h2>People</h2></div><div style="display:grid;gap:16px">
${person('/founder.png', 'Ayush Raj Sinha', 'Founder · Student, Independent Researcher', "I'm a student who believes technology should serve people, not the other way around. Europa Crest started with a simple question: what would the internet look like if it was built with intention? No ads, no tracking, no dark patterns. Just tools that actually help. I'm also an independent researcher, and Europa Crest is the practical side of that same idea. It's still early and the team is small, but the direction is clear. Good technology is possible, and we're building it.", '<a class="btn g sm" href="https://www.linkedin.com/in/ayush-raj-sinha-5493b9443" target="_blank" rel="noopener">LinkedIn</a><a class="btn g sm" href="https://ayushonlyyy.github.io/" target="_blank" rel="noopener">Portfolio</a>')}
${person('/vasu.png', 'Vasu Rawat', 'Lead Developer', "I'm Vasu, a web developer from Uttarkashi with two years of experience. I work mostly with JavaScript and CSS, and I also use AI to help with my code. I lead the development side of Europa Crest.", '')}
</div></section>` },

  '/projects': { title: 'Projects | Europa Crest', desc: 'Everything Europa Crest has built so far.', body: () => `
<div class="pg"><span class="lbl" data-r>Projects</span><h1 tabindex="-1" data-r>Everything we have built so far.</h1></div>
<section data-say="surprised|Oh, pretty planets! Open one to see more."><div class="sec-h" data-r><h2>Live</h2><span class="lbl">${liveP.length} projects</span></div>${liveGrid()}</section>
${soonP.length ? `<section data-say="wink|Something new is on the way."><div class="sec-h" data-r><h2>Coming soon</h2></div>${soonList()}</section>` : ''}` },

  '/status': { title: 'Status | Europa Crest', desc: 'Live status of Europa Crest services.', body: () => `
<div class="pg"><span class="lbl" data-r>Status</span><h1 tabindex="-1" data-r>Is everything running?</h1><p class="sub" data-r><b data-sum>…</b> services online. History is stored only in this browser.</p><div class="bt"><button class="btn g sm" type="button" data-refresh>Check again</button></div><noscript><p>Live status needs JavaScript.</p></noscript></div>
<section style="content-visibility:visible">${liveP.map(p => `<article class="glass st flat" data-stats="${esc(p.slug)}"><div class="sth"><h2>${esc(p.name)}</h2><span class="pill" data-slug="${esc(p.slug)}" data-s="unknown" aria-live="polite"><i></i><span>Checking…</span></span></div><div class="chart" data-chart="${esc(p.slug)}" data-slug="${esc(p.slug)}"></div><dl>${[['now', 'Latest'], ['med', 'Median'], ['up', 'Readings online'], ['n', 'Readings']].map(([k, t]) => `<div><dt>${t}</dt><dd data-v="${k}">—</dd></div>`).join('')}</dl><p class="sub" data-note="${esc(p.slug)}" hidden>This service cannot be checked yet.</p></article>`).join('')}</section>` },

  '/apply': { title: 'Apply | Europa Crest', desc: 'Apply to build with Europa Crest.', body: () => `
<div class="pg"><span class="lbl" data-r>Join us</span><h1 tabindex="-1" data-r>Apply as a developer</h1><p class="sub" data-r>Tell us who you are and what you build. We read every application personally and reply by email if it's a fit.</p></div>
${form('apply', 'Application received', 'Submit another application', inp('fullName', 'Full name', true, 'text', 'name') + inp('username', 'Username', true, 'text', 'username') + inp('email', 'Email', true, 'email', 'email') + inp('country', 'Country', true, 'text', 'country-name') + `<label class="full"><span class="lt">Skills</span><input name="skills" type="text" required maxlength="200" placeholder="For example: JavaScript, Python, UI design"></label>` + sel('experience', 'Experience level', ['Beginner (0–1 years)', 'Intermediate (1–3 years)', 'Experienced (3–5 years)', 'Senior (5+ years)']) + `<label class="full">${lbl('Portfolio or GitHub', false)}<input name="portfolio" type="text" maxlength="200" autocomplete="off"></label>` + area('additional', 'Anything else', 450, false), 'Send application', 'Required', 'curious|Take your time. I will keep your draft safe.')}` },

  '/feedback': { title: 'Feedback | Europa Crest', desc: 'Send feedback to Europa Crest.', body: () => `
<div class="pg"><span class="lbl" data-r>Feedback</span><h1 tabindex="-1" data-r>Tell us what to fix.</h1><p class="sub" data-r>Found a bug, have an idea, or want something changed? Tell us. The team reads every message.</p></div>
${form('feedback', 'Feedback sent', 'Send more feedback', inp('name', 'Name', true, 'text', 'name') + inp('email', 'Email', true, 'email', 'email') + chips('type', 'Feedback type', ['General Feedback', 'Bug Report', 'Feature Request', 'Design Suggestion', 'Performance Issue', 'Other']) + area('message', 'Message', 1500, true), 'Send feedback', 'Required', 'happy|Bugs, ideas, complaints. All welcome.')}` },
};

const detail = (p, i) => {
  const prev = projects[(i + projects.length - 1) % projects.length], next = projects[(i + 1) % projects.length];
  return { title: `${p.name} | Europa Crest`, desc: p.description, proj: p.name, body: () => `
<div class="pg"><a class="crumb" href="/projects" data-r>← Projects</a><h1 tabindex="-1" data-r>${esc(p.name)}</h1><div data-r>${badge(p)}</div><p class="sub" data-r>${esc(p.description)}</p>
<div class="bt" data-r>${ready(p) ? `<a class="btn" href="${esc(p.link)}" target="_blank" rel="noopener">Visit ${esc(p.name)} ${arrow}</a>` : ''}<button class="btn g" type="button" data-copy="url" data-what="link">Copy link</button></div></div>
<div class="glass frame flat" data-r data-say="surprised|Ooh, nice logo."><img src="${esc(p.image)}" alt="" onerror="this.parentElement.remove()"></div>
${p.features ? `<section data-say="curious|Here is what it will do."><div class="sec-h" data-r><h2>What it does</h2></div><div class="feats">${p.features.map(f => `<div class="glass feat flat" data-r><b>${esc(f[0])}</b><span>${esc(f[1])}</span></div>`).join('')}</div></section>` : ''}
${projects.length > 1 ? `<div class="pn" data-say="happy|The next project is one tap away."><a class="glass flat" data-r href="/projects/${esc(prev.slug)}"><span class="lbl">← Previous</span><b>${esc(prev.name)}</b></a><a class="glass flat" data-r href="/projects/${esc(next.slug)}"><span class="lbl">Next →</span><b>${esc(next.name)}</b></a></div>` : ''}` };
};

const NAVS = (path, icons) => NAV.map(([h, t, i]) => `<a href="${h}"${(h === '/' ? path === '/' : path === h || path.startsWith(h + '/')) ? ' aria-current="page"' : ''}>${icons ? ic(i) : ''}${t}</a>`).join('');

const shell = (path, pg, status = 200) => {
  const ITEMS = [...NAV.map(([h, t]) => [t, h, 'Page']), ['Status', '/status', 'Page'], ...projects.map(p => [p.name, '/projects/' + p.slug, 'Project'])];
  const data = JSON.stringify({ items: ITEMS, email: EMAIL, names: Object.fromEntries(projects.map(p => [p.slug, p.name])) }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="${esc(pg.desc)}"><meta name="theme-color" content="#090A0C"><meta name="color-scheme" content="dark"><title>${esc(pg.title)}</title><link rel="canonical" href="https://europacrest.com${path}"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta property="og:title" content="${esc(pg.title)}"><meta property="og:description" content="${esc(pg.desc)}"><meta property="og:type" content="website">${status === 404 ? '<meta name="robots" content="noindex">' : ''}<link rel="preload" href="/fonts/Geist.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/bg-wide.webp" as="image" media="(min-aspect-ratio:1/1)"><link rel="stylesheet" href="/app.css?v=${V}">
<script>document.documentElement.classList.add('js');setTimeout(function(){if(!window.__ecReady)document.documentElement.classList.remove('js')},3500)</script></head>
<body data-page="${esc(path)}"${pg.proj ? ` data-proj="${esc(pg.proj)}"` : ''}>
<div class="sky" aria-hidden="true"></div><div class="progress" aria-hidden="true"></div>
<a class="skip" href="#content">Skip to content</a>
<header class="nav glass"><a class="brand" href="/" aria-label="Europa Crest home"><img src="/brand/europa-crest-logo.jpg" alt="Europa Crest" width="196" height="196"></a><nav class="links" aria-label="Main">${NAVS(path)}</nav><button class="sbtn" type="button" data-k aria-label="Search">${ic('search')}<span>Search</span><kbd>⌘K</kbd></button></header>
<nav class="dock glass" aria-label="Mobile"><div class="links">${NAVS(path, true)}</div></nav>
<div class="main"><main id="content" tabindex="-1" class="col">${pg.body()}</main>
<footer class="ft" data-say="proud|That is everything. Thanks for scrolling."><a href="/" class="fb" aria-label="Europa Crest home"><img src="/brand/europa-crest-logo.jpg" alt="" width="120" height="120" loading="lazy"></a><nav aria-label="Footer">${NAVS(path)}<a href="/status">Status</a></nav><div class="soc"><a href="mailto:${EMAIL}" aria-label="Email Europa Crest"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg></a><a href="https://www.linkedin.com/in/ayush-raj-sinha-5493b9443" target="_blank" rel="noopener" aria-label="Founder on LinkedIn"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 11v6M8 7.5v.1M12 17v-6m0 3c0-4 5-4 5 0v3"/></svg></a></div><span>© 2026 Europa Crest. All rights reserved.</span></footer></div>
<div class="companion" data-bot-dock></div>
<dialog id="pal" aria-label="Search"><input id="pi" type="text" placeholder="Search pages, projects, actions…" role="combobox" aria-expanded="true" aria-controls="pl" autocomplete="off"><ul id="pl" role="listbox"></ul><div class="pfoot"><span>↑↓ move</span><span>↵ open</span><span>esc close</span></div></dialog>
<noscript><style>[data-r]{opacity:1!important;transform:none!important;filter:none!important}</style></noscript>
<script>window.__EC=${data};</script>
<script src="/robot.js?v=${V}" defer></script><script>window.__ecReady=1</script><script src="/app.js?v=${V}" defer></script>
</body></html>`;
};

const NF = { title: 'Page not found | Europa Crest', desc: 'Page not found.', body: () => `<div class="nf"><span class="lbl">404</span><h1 tabindex="-1">Page not found</h1><p>The page you are looking for does not exist.</p><a class="btn" href="/">Back to Europa Crest</a></div>` };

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
      const m = p.match(/^\/projects\/([a-z0-9-]+)$/), i = m ? projects.findIndex(x => x.slug === m[1]) : -1;
      if (i > -1) return html(shell(p, detail(projects[i], i)));
    }
    return html(shell('/404', NF, 404), 404);
  },
};
