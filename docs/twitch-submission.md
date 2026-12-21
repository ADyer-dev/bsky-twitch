# Twitch submission checklist

## Console: Asset Hosting

| Field | Value |
| --- | --- |
| Testing Base URI | `https://localhost:8080/` |
| Panel Viewer Path | `panel.html` |
| Panel Height | `496` |
| Config Path | `config.html` |
| Live Config Path | leave empty |

## Console: Capabilities

| Field | Value |
| --- | --- |
| Configuration Service | Extension Configuration Service |
| Required Configurations | `1` (matches `CONFIG_VERSION` in `src/lib/config-store.ts`) |
| Allowlist for URL Fetching Domains | `https://public.api.bsky.app` |
| Allowlist for Image Domains | `https://cdn.bsky.app` |
| Allowlist for URL Links | `https://bsky.app` and any domain that link cards point to (see risk below) |
| Identity link, Bits, chat | off |

Setting Required Configurations to `1` keeps the panel hidden until the broadcaster saves a handle.

## Assets to prepare

- [ ] Logo: `docs/listing/logo-100x100.png`
- [ ] Discovery image: `docs/listing/discovery-300x200.png`
- [ ] Screenshots, 1024 x 768 minimum, 4:3: `docs/listing/screenshot-*.png`
- [ ] Summary and description text
- [ ] Privacy policy URL: link to `PRIVACY.md` on GitHub (repo must be public)
- [ ] Terms of service URL: link to `TERMS.md` on GitHub (repo must be public)
- [ ] Support email or URL
- [ ] Review notes: a test channel with the panel installed and a handle that has recent image posts

## Review risk: links to bsky.app

Twitch's review guidance lists offsite links to social media as a possible rejection reason. The panel links each post to bsky.app and link cards to their target sites. If review rejects this, the fallback is to drop `a.post-link` and render link cards as plain text in the Twitch build.

## Flow

1. `npm run dev:twitch`, then test on your own channel with Local Test.
2. `npm run package`, then upload the zip and move the version to Hosted Test. Test again: this is the CDN build reviewers see.
3. Fill in the assets above and press Submit for Review. Review takes 8 to 14 days.
