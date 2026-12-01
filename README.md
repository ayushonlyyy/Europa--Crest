# Europa Crest

Cloudflare Worker serving the company site and the two form endpoints.

- `index.js` – page markup, styles, client script, `/api/apply` and `/api/feedback` (Telegram notifications)
- `projects.js` – project list. **Set `SUBDOMAIN` at the top**, otherwise "Visit live" shows "Link coming soon"
- `public/` – static assets (`logo-mark.png` header mark, `favicon.png`, project images, portraits)
- Secrets required: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`

Design tokens (colors, radius, spacing scale) live at the top of the `CSS` constant in `index.js`.
