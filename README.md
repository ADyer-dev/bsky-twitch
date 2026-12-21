# bsky-twitch

A Twitch panel extension that shows a streamer's latest Bluesky posts under their stream. Viewers see new posts without leaving Twitch; the streamer sets it up by typing their handle once.

![Configuring a handle and watching the panel update](docs/demo.gif)

## Features

- Latest posts with images, link cards, reposts, and like/repost/reply counts, refreshed every minute
- Broadcaster settings page with live preview and handle validation (`@name`, `name`, custom domains, or a pasted profile URL)
- Follows Twitch's light/dark theme; keyboard and screen reader friendly
- Hides posts carrying adult or graphic moderation labels, so the panel stays safe for any channel
- No backend: nothing to host, nothing to pay for, no viewer data stored anywhere

## How it works

```
Twitch panel iframe ──fetch──> public.api.bsky.app  (getAuthorFeed, no auth)
        │                              │
        │                        raw JSON (untrusted)
        │                              ▼
        │                     feed-parser.ts  narrows + filters
        │                              ▼
        └──────── render-feed.ts  builds DOM nodes (no innerHTML)

Broadcaster config page ──> Twitch Configuration Service (broadcaster segment)
                                   │ onChanged
                                   ▼
                             panel re-renders
```

The extension is static HTML, CSS and TypeScript that Twitch hosts on its own CDN. Bluesky's public AppView sends `Access-Control-Allow-Origin: *`, so the panel calls it directly from the viewer's browser. Each viewer's requests count against their own IP's rate limit, which spreads load naturally across a large audience.

## Design decisions

| Decision | Why |
| --- | --- |
| No backend (EBS) | A proxy added hosting cost, a CORS config to get wrong, and a server to keep alive, and bought nothing: the API is public and CORS-enabled. |
| No runtime dependencies | `@atproto/api` is large for one GET. A typed `fetch` plus a hand-written parser keeps the shipped JS and CSS around 13 KB gzipped. |
| Treat the API response as untrusted | `feed-parser.ts` narrows `unknown` with type guards, pins image URLs to `cdn.bsky.app`, rejects non-http link cards, and drops malformed items one at a time instead of failing the feed. |
| DOM building, never `innerHTML` | Post text is user content. `textContent` makes XSS structurally impossible, and no inline handlers means Twitch's CSP is satisfied by construction. |
| Detect Twitch by launch params, not hostname | Twitch's local test serves from `https://localhost:8080`; a hostname check would wrongly fall back to standalone mode there. |
| Typed error categories | `FeedError.kind` drives both the retry policy (retry `timeout`, `network`, `rate-limited`, `unavailable`) and an exhaustive `switch` of viewer-facing messages. Adding a category without copy is a compile error. |
| Generation counter in the panel | If the broadcaster changes handle mid-request, the stale response is discarded instead of overwriting the new feed. |

## Tech

TypeScript 7 (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Vite 8, Vitest 5 with jsdom.

## Run it locally

Requires Node 22 or newer.

```bash
npm install
npm run dev          # http://localhost:5173/demo.html
```

`demo.html` shows the settings page and the panel side by side. Outside Twitch both pages use `localStorage`, so saving a handle in the settings frame updates the panel frame instantly.

## Test

```bash
npm test             # 111 unit tests
npm run typecheck
```

Tests cover handle validation, response parsing and moderation filtering, HTTP error mapping, retry/backoff, rendering (including an XSS case and a no-inline-handlers check for CSP), config storage for both Twitch and standalone modes, and both page controllers.

## Test inside Twitch

```bash
npm run dev:twitch   # https://localhost:8080 with a self-signed cert
```

1. Open `https://localhost:8080/panel.html` once and accept the certificate warning.
2. In the [Twitch developer console](https://dev.twitch.tv/console/extensions), set the extension's Testing Base URI to `https://localhost:8080/` and the panel/config paths to `panel.html` / `config.html`.
3. Install the extension on your own channel from the console and activate it as a panel.

## Package for Twitch

```bash
npm run package      # release/bsky-twitch-<version>.zip
```

Upload the zip under **Files > Upload Version** and move the version to Hosted Test. The full submission checklist lives in [docs/twitch-submission.md](docs/twitch-submission.md).

## Project layout

```
panel.html, config.html   extension pages (Twitch helper script loads first)
demo.html                 local side-by-side demo, not shipped
src/panel.ts, config.ts   entry points: wiring only
src/lib/                  logic, one concern per file, each with a .test.ts
scripts/package-zip.mjs   builds the hosted-test zip
```

## License

[MIT](LICENSE)
