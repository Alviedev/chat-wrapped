# Chat Wrapped

A Wrapped-style recap of a WhatsApp chat export, for group chats and 1-on-1s (couples, best friends).

**Privacy rule: nothing the user provides ever leaves their browser.** There is no backend, no analytics,
no cookies, no storage. This is enforced, not just promised:

- `public/_headers` (Cloudflare) and a `<meta>` tag in `index.html` set a Content-Security-Policy with
  `connect-src 'none'`, `form-action 'none'`, `img-src 'self' data: blob:`, `script-src 'self'`. The page
  cannot fetch, beacon, post a form or load a tracking pixel, even if code tried to.
- Fonts are self-hosted, so the page makes no third-party requests at all.
- Do **not** enable Cloudflare Web Analytics, Zaraz, Rocket Loader or anything that injects scripts. A zone Configuration
  Rule on alvie.dev turns off Web Analytics, Zaraz, Rocket Loader and email obfuscation for wrapped.alvie.dev. (The CSP
  would block them anyway.) Never add a Pages Function.

## Files

- `public/index.html`: the page.
- `public/js/parser.js`: reads the export and computes every stat (group + `computeDuo` for 1-on-1).
- `public/js/app.js`: rendering, stories, file/zip reading.
- `public/js/sample.js`: fictional demo chats generated in the browser.

## Run locally

```
python -m http.server 8787 -d public
```

## Deploy

```
npx wrangler pages deploy public --project-name chat-wrapped
```

See [PRIVACY.md](PRIVACY.md) for how the privacy guarantee works and how to verify it.
