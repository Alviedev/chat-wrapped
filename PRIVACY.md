# Privacy: how Chat Wrapped keeps your chat on your device

**Short version:** your chat file is opened and analysed by your own browser. It is never uploaded, stored or seen
by anyone else, including me. That isn't only a promise: the page is technically blocked from sending data anywhere,
and you can check that yourself in under a minute.

## What happens when you use it

1. Your browser downloads the page: one HTML file, one CSS file, three JavaScript files and some fonts. That's the only
   network traffic, and it happens *before* you choose a file.
2. You pick your exported chat. The browser reads it into memory with the standard File API. Zip files are unpacked
   in the browser too.
3. All the counting (messages, words, awards, laughs) runs in JavaScript on your device. There's no AI and no server.
4. When you close or reload the tab, it's gone. Nothing is saved: no cookies, no localStorage, no IndexedDB.

## Why it *can't* send your chat anywhere

The site sends a strict [Content-Security-Policy](https://developer.mozilla.org/docs/Web/HTTP/CSP) header with every
page, and repeats it in the HTML:

| Directive | What it blocks |
| --- | --- |
| `connect-src 'none'` | `fetch`, XHR, WebSockets, `sendBeacon`: no data can be sent from scripts |
| `img-src 'self' data: blob:` | tracking pixels or any image from another site |
| `script-src 'self'` | any script that isn't one of the site's own files, including inline scripts |
| `form-action 'none'` | form submissions |
| `default-src 'none'` | everything not explicitly allowed above (frames, media, workers…) |

The browser enforces this, not the site's code. If a script tried to send data out, the browser would refuse and log a
"violates the following Content Security Policy directive" error in the console.

## Check it yourself

- **Network tab:** open DevTools (F12) → Network, load a chat, and watch: no new requests appear after the page loads.
- **Airplane mode:** load the page, turn off Wi-Fi, then use it. Everything still works, because nothing needs the internet.
- **Read the code:** the whole app is three small, readable files in `public/js/`. No build step, no minifier, no
  third-party libraries. What you read is exactly what runs.
- **Check the headers:** `curl -I https://wrapped.alvie.dev/` or [securityheaders.com](https://securityheaders.com/?q=wrapped.alvie.dev).

## What the host can see

The site is static files on Cloudflare Pages. Like any website, Cloudflare's servers handle the requests for those
files (your IP address and browser type, for example). Your chat never travels over the network, so it is never part
of any request. Cloudflare Web Analytics, Zaraz and Rocket Loader are switched off for this hostname.

One thing you may notice in the page source: Cloudflare's network adds a small bot-detection snippet
(`/cdn-cgi/challenge-platform/...`) to pages on this domain. It is not part of this site's code, and the
Content-Security-Policy blocks it (`script-src 'self'` refuses inline scripts), so it never runs. You'll see it
refused in the browser console.

## Honest limits

- **Browser extensions** can read any page you open, this one included. If you're worried, use a private window with
  extensions disabled.
- **Your own device** and anyone with access to it can see what's on screen.
- **Screenshots you share** are up to you. "Anonymize names" replaces everyone's names (and the group's title) with
  "Person 1, Person 2…", including inside quoted messages.

## Reporting a problem

If you find a way data could leave the page, please open an issue. That's the one bug this project treats as critical.
