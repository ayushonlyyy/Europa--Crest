# Europa Crest

Cloudflare Worker serving the company site (server-rendered routes) and two form endpoints. Redesigned with a Liquid Glass UI and an animated companion cat ("Marie").

## Files
- `index.js` – routes (`/`, `/about`, `/projects`, `/projects/<slug>`, `/status`, `/apply`, `/feedback`), page markup, `/api/apply`, `/api/feedback` (Telegram), `/api/status` (60s cached HEAD checks). API behaviour is unchanged.
- `public/app.css` – design system (glass surfaces, tokens, springs, responsive, robot styles)
- `public/app.js` – nav indicator, ⌘K palette, status + latency charts, form progress/validation/drafts, reveals, tilt
- `public/robot.js` – Marie, the companion cat: a canvas-drawn stylised cat (ears, tail, bow, bell, whiskers), spring physics, 21 expressions, blinking, eye tracking, ear/tail animation, event-driven dialogue
- `projects.js` – project list. **Set `SUBDOMAIN` at the top**, otherwise "Not live yet" / "Status unknown" is shown. Add a project by copying a block (unique `slug`)
- `public/brand/europa-crest-logo.jpg` – logo, byte-identical to `public/europa-crest-logo.jpg`, never edited (rendered through a CSS luminance mask)
- `public/fonts/` – optional `Geist.woff2` / `GeistMono.woff2`; system font stack is used until added
- Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`

## Notes
- `/api/status` still returns `{slug: 'up'|'down'|'unknown'}`; `/api/status?detail=1` adds `{s, ms, t}` (measured latency). The Status page charts readings stored in the visitor's browser only.
- Bump `V` in `index.js` when you change `app.css` / `app.js` / `robot.js` (cache busting).
- Companion and reduced motion can be toggled from the ⌘K palette; `prefers-reduced-motion` is respected.
- Old `#/page` links redirect to the new paths.

## Performance notes
- Background is a baked image (`public/bg-wide.webp`, `bg-tall.webp`): no live blur, no blend modes. Real backdrop blur is used only on the nav, dock and search dialog; cards use flat glass.
- Animations are `transform`/`opacity` only. No infinite decorative loops.
- The robot is drawn on one `<canvas>` (faux-3D with parallax layers), redraws at 20-30 fps and moves via CSS transform at 60 fps.
- Auto "lite" mode: if the page averages under ~36 fps for a few seconds it switches itself on (and is remembered for the session). Force it with `?lite=1`, turn off with `?lite=0`, and show a live FPS counter with `?fps=1`.
- `public/_headers` sets long cache headers. `app.css`, `app.js` and `robot.js` are cached "immutable", so **bump `V` in `index.js` every time you change one of them**.
