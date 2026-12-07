<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/assets/brand/rewynd-logo-dark.svg">
    <img src="src/assets/brand/rewynd-logo-light.svg" alt="rewynd.it" height="56">
  </picture>
</h1>

A private explorer for your Instagram data export. Drop in the ZIP from
**Accounts Center → Your information and permissions → Download your information**
and get a dashboard of your connections, content, activity and messages, plus a
December *Wrapped* story you can export as images or video.

**Everything happens in your browser.** There is no backend.

## Privacy model

- The ZIP and its contents never leave the device. No uploads, analytics, error
  trackers, telemetry, remote fonts, CDN scripts or third-party embeds.
- Every font, icon and library is bundled from npm.
- The production build ships a strict Content-Security-Policy:
  `default-src 'self'; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:`
  (plus `font-src 'self' data:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`).
  It is injected at build time only, because the Vite dev server needs inline scripts for Fast Refresh.
- Nothing is ever fetched from instagram.com. Profile links are plain
  `<a target="_blank" rel="noopener noreferrer">` links to `https://instagram.com/<username>`.
- Data lives in memory. *Remember on this device* (Settings, off by default) stores only the
  parsed dataset in IndexedDB, never the ZIP or media. **Clear all data** wipes memory and
  IndexedDB and revokes every object URL.
- Map previews for post locations are opt-in per click, with a warning that the map
  provider will see the coordinates. Otherwise locations are plotted offline.
- ESLint forbids `fetch` and `XMLHttpRequest` in app code. The e2e suite fails if
  any request leaves `localhost`.

**Verify it yourself:** open DevTools → Network, load your ZIP and browse. You will see only
the app's own files and `blob:` URLs. Or install the app, turn Wi-Fi off and use it offline.

## Getting your export

1. Instagram → Settings → Accounts Center → Your information and permissions → Download your information.
2. Choose **Download to device**, **All time**, format **JSON** (HTML works with limited features), media quality as you like.
3. When the ZIP(s) arrive, open rewynd.it and drop all parts at once. Multi-part exports are merged.

## Features

- **Dashboard:** profile header, key stats, follower growth, weekday × hour heatmap, top chats and accounts.
- **Connections:** followers, following, mutuals, not following back, fans, pending/received requests,
  recently unfollowed, close friends, blocked/restricted. Virtualized tables with search, sort, date
  filters, multi-select copy and CSV export. Follow timeline and a person page per username.
- **Content:** posts (with an offline location plot), stories, reels, archived and other media from the ZIP.
- **Activity:** likes, comments, stories watched, saved, Threads and link history.
- **Messages:** overview stats, a virtualized read-only chat viewer with in-chat search, requests and AI chats.
- **Your data at Meta:** security/logins (IPs and phone numbers masked until revealed), ads interests and
  advertisers, synced contacts (grouped by country code) and everything else as searchable facts.
- **Global date range** filter, a Ctrl/⌘ K palette for pages and usernames, a privacy blur toggle,
  and light, dark and system themes.
- **Import report:** each file with its parser, record count and status, plus unknown files and missing sections.
- **Wrapped** (1 Dec – 7 Jan, or force with `?wrapped=1` / `?wrapped=2025`): 9:16 story slides
  with tap, hold and swipe gestures, an anonymize toggle, 1080×1920 PNG export or native share, a ZIP of all
  slides, and an MP4 (WebCodecs + mp4-muxer in a worker, 30 fps, 3 s per slide) with a WebM MediaRecorder fallback.

Sections your export doesn't contain are hidden from navigation and listed in the import report.

## Development

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + production build (with CSP + service worker)
npm run preview      # serve dist/ on http://localhost:4173
npm test             # unit tests (Vitest, synthetic fixtures only)
npm run test:e2e     # Playwright against the production build
npm run lint
npm run fixture      # writes a synthetic export to e2e/fixtures/demo-export.zip
```

The landing page has **Try with demo data**, which generates a synthetic export in the browser.

### Data rules for contributors

Never commit a real export or anything from one: names, usernames, messages, numbers or media,
in code, fixtures, tests, screenshots, comments or commits. `.gitignore` excludes `*.zip` and extracted
export folders. All tests use the seeded generator in `src/lib/demo/makeFixture.ts`.

A pre-commit and pre-push hook (`.githooks/`, enabled by `npm install`) and the first CI step run
`scripts/check-no-export-data.sh`. It blocks ZIPs, export folders, media files, files over 1 MB and raw export
JSON. Run it any time with `npm run check:data`.

### Architecture

```
src/
  app/            router, layout, Zustand store, hooks
  components/     UI primitives (Radix), charts, virtual table
  features/       one folder per area (connections, content, activity, messages, meta-data, wrapped, …)
  lib/
    parse/        mojibake repair, record normalizers, path aliases, parsers, buildExport
    zip/          lazy ZIP virtual file system (zip.js)
    insights/     pure functions: follow sets, activity, messages, Wrapped
    privacy/      masking and anonymization
  workers/        import worker (Comlink) and video encoder worker
```

- **Parsing** runs in a Web Worker. zip.js reads the central directory and inflates only the files a parser
  needs. Media stays in the ZIP and is extracted on demand into a ref-counted LRU of object URLs.
- **Meta mojibake** (UTF-8 bytes stored as Latin-1 code points) is repaired by a JSON reviver for every string.
- **Two record shapes** are unified: `string_list_data` / `string_map_data`, and `label_values` with
  nested `dict` / `vec` / `timestamp_value`.
- **Paths** are matched by regex aliases after stripping any wrapping root folder, so renamed folders
  and multi-part exports still work. An HTML export is detected, with a limited followers/following fallback.

## Deploying

`.github/workflows/deploy.yml` lints, tests, builds and publishes `dist/` to Cloudflare Pages with Wrangler
on every push to `main`. The app uses a hash router and a relative base, so it works at any domain or sub-path.

One-time setup:

1. In Cloudflare, create an API token with the **Account → Cloudflare Pages → Edit** permission.
2. In the GitHub repo, add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   (the account ID is on the Workers & Pages overview page).
3. Optionally set the repository variable `CLOUDFLARE_PROJECT_NAME` (default `rewynd`).
   The workflow creates the project on its first run if it does not exist.

## License

[MIT](LICENSE). The source is at [github.com/bytefoss/rewynd.it](https://github.com/bytefoss/rewynd.it); issues and pull requests are welcome.
