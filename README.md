# Europa Crest

Cloudflare Worker serving the company site (server-rendered pages) plus form and status APIs.

## Structure
- `index.js` – routes (`/`, `/about`, `/projects`, `/projects/<slug>`, `/status`, `/apply`, `/feedback`), page markup, `BRAND` config, `/api/apply`, `/api/feedback` (Telegram), `/api/status` and `/api/status/detail` (real HEAD checks with response time, cached 60s)
- `projects.js` – project list. **Set `SUBDOMAIN` at the top**, otherwise "Not live yet" is shown and status is "unknown". Add a project by copying a block (unique `slug`)
- `public/css/app.css` – design system "Aurora Glass" (tokens, glass surfaces, layout, motion)
- `public/css/companion.css`, `public/js/companion.js` – the 3D robot companion
- `public/js/app.js` – reveals, nav indicator, command palette (`/` or Ctrl/Cmd+K), live status, forms, tilt/parallax

## Logo (pending)
The old crest and the Europify section are removed. Put the new logo in `public/brand/` and set `BRAND.logo` in `index.js`:
`logo: { src: '/brand/your-logo.svg', width: 320, height: 96 }` (intrinsic size). It renders at a fixed height with `width:auto`, so proportions are preserved. Until then the company name is shown as plain text. Height is controlled by `--logo-h` in `app.css`.
Still needed for the logo: OG image / touch icon (the existing `favicon.png` is kept).

## Companion robot
Real CSS 3D (layered `preserve-3d` parallax, cursor-driven head rotation), not an image.
- 11 emotions: neutral, happy, excited, curious, surprised, confused, thinking, sleepy, welcoming, celebrating, concerned
- State manager with priorities/holds, blink + gaze controller, movement controller (hero / corner / peek), dialogue manager with cooldowns and per-session cap, idle behaviour
- Driven by real events (`ec:event`): page ready, new section, search open, form focus/sent/error, a service reported down by `/api/status/detail`, copy actions, return after inactivity. Celebration fires only after a real application is received
- Respects `prefers-reduced-motion`; can be turned off from the footer or the palette (stored in localStorage)

## Secrets
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`

Old `#/page` links redirect to the new paths. Update the canonical domain in `shell()`. Bump `BUILD` in `index.js` after changing static assets.
