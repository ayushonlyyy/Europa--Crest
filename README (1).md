# Europa Crest

Cloudflare Worker serving the company site (server-rendered routes) and two form endpoints.

- `index.js` – routes (`/`, `/about`, `/projects`, `/projects/<slug>`, `/apply`, `/feedback`), styles + design tokens (top of `CSS`), client script (menu, ⌘K palette, draft autosave, forms), `/api/apply`, `/api/feedback` (Telegram), `/api/status` (60s cached HEAD checks)
- `projects.js` – project list. **Set `SUBDOMAIN` at the top**, otherwise "Not live yet" is shown and status is "unknown". Add a project by copying a block (needs a unique `slug`)
- `public/brand/europa-crest-logo.jpg` – new logo, used unmodified (shown with `mix-blend-mode:screen`)
- `public/fonts/` – put `Geist.woff2` and `GeistMono.woff2` (variable, OFL) here; until then the system font stack is used
- Secrets required: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
- Old `#/page` links redirect to the new paths. Update the canonical domain in `shell()`.

Pending: favicon / touch icon / OG image (need mark-only and transparent logo files).
