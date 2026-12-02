# Europa Crest

Cloudflare Worker serving the company site (server-rendered routes) and two form endpoints. Redesigned with a Liquid Glass UI and an animated 3D companion robot ("Orbit").

## Files
- `index.js` – routes (`/`, `/about`, `/projects`, `/projects/<slug>`, `/status`, `/apply`, `/feedback`), page markup, `/api/apply`, `/api/feedback` (Telegram), `/api/status` (60s cached HEAD checks). API behaviour is unchanged.
- `public/app.css` – design system (glass surfaces, tokens, springs, responsive, robot styles)
- `public/app.js` – nav indicator, ⌘K palette, status + latency charts, form progress/validation/drafts, reveals, tilt
- `public/robot.js` – Orbit: CSS-3D robot, spring physics, 6 expressions, blinking, eye tracking, event-driven dialogue
- `projects.js` – project list. **Set `SUBDOMAIN` at the top**, otherwise "Not live yet" / "Status unknown" is shown. Add a project by copying a block (unique `slug`)
- `public/brand/europa-crest-logo.jpg` – logo, byte-identical to `public/europa-crest-logo.jpg`, never edited (rendered through a CSS luminance mask)
- `public/fonts/` – optional `Geist.woff2` / `GeistMono.woff2`; system font stack is used until added
- Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`

## Notes
- `/api/status` still returns `{slug: 'up'|'down'|'unknown'}`; `/api/status?detail=1` adds `{s, ms, t}` (measured latency). The Status page charts readings stored in the visitor's browser only.
- Bump `V` in `index.js` when you change `app.css` / `app.js` / `robot.js` (cache busting).
- Companion and reduced motion can be toggled from the ⌘K palette; `prefers-reduced-motion` is respected.
- Old `#/page` links redirect to the new paths.
