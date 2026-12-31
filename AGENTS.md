# AGENTS.md

This repo contains **one** website: a Next.js (App Router) + TypeScript + Tailwind v4
app in `web/`. It is what https://usmaanrazzaq.design serves.

There used to be a second, hand-written HTML/CSS/JS site at the repo root, served by
an Express `server.js`. It is gone. If you are working from memory or an old summary
that describes this project as "vanilla HTML/CSS/JavaScript", that description is out
of date — ignore it.

## Running it

```
npm run dev
```

From the repo root. The root `package.json` is a thin shim; the real scripts live in
`web/package.json`, so `cd web && npm run dev` is equivalent. Dev server is on
port 3000. `npm run build` builds, `npm run start` serves the build.

Install dependencies with `cd web && npm install` — the root has no dependencies and
no lockfile.

## Rules

- **Do not create HTML pages.** Every page is a React component under `web/src/app/`.
- **Do not run `create-next-app`.** The app already exists and is configured.
- **Do not add a second app** or a second package at the repo root.
- Do not move `web/` to the repo root. Vercel's Root Directory is set to `web`.

## Layout

- `web/src/app/` — routes. `page.tsx` per route; `layout.tsx` is the root layout.
- `web/src/components/` — components. The shared chrome is `HomeShell` (homepage),
  `SiteChrome` (about/explorations/contact), and `PaperCsChrome` (case studies).
- `web/src/lib/` — per-case-study behaviour (lightboxes, charts, the OTRS globe) and
  shared helpers (`theme.ts`, `arena.ts`).
- `web/src/styles/` — the `paper-*.css` stylesheets, imported by the components.
- `web/src/data/` — static content (`projects.ts`, `heroChat.ts`, and `chatKnowledge.ts`,
  the homepage chat's scripted replies; `web/src/lib/chatMatcher.ts` picks among them).
  `chatLocales/` holds the chat's other languages (de, fr, es, pt, te, ur, ja): `keywords/`
  is bundled with the matcher, `replies/` loads on demand. English in `chatKnowledge.ts`
  stays the source of truth; a topic a language lacks falls back to English.
- `web/src/proxy.ts` — legacy-URL normalisation (Next 16's renamed middleware).
- `web/public/` — static assets, tracked in git: `hero/`, `images/`, `video/`,
  `shared/`, plus `Favicon.png`, `iOS Icon.png`, and the resume PDF. They are served
  from the URL paths you see in the components; there is **no** asset copy or sync
  step, so add new assets straight to `web/public/`.

`web/public/shared/rented-prototype.{js,css,partial}` is the self-running Rented
phone prototype. The markup uses a `.partial` extension because Next treats
`public/*.html` as pages and 404s them in production — do not rename it back.

## Details

- **No test framework.** There are no automated tests.
- **Lint:** `cd web && npm run lint` (ESLint via `eslint-config-next`).
- **Contact form** posts to the external Web3Forms API (`api.web3forms.com`); it needs
  internet access but no local backend.
- **Old-URL redirects** live in two places, not in a `vercel.json`. The
  `/projects` and `/playground` → `/explorations` renames and `/rented` →
  `/rented/rented` are in `redirects()` in `web/next.config.ts`; the case fixes
  (`/WCM-Connect`, `/Rented`, the `.html` suffix) are in `web/src/proxy.ts`, because
  Next matches a redirect `source` case-insensitively and such a rule would match its
  own lowercase destination and redirect forever.
- This repo often sits on an exFAT volume, where macOS writes an AppleDouble `._name`
  sidecar beside every file. They are gitignored. `turbopackFileSystemCacheForDev` is
  disabled in `web/next.config.ts` because Turbopack's dev cache chokes on them.

## Deployment

Moving to Cloudflare Workers with [vinext](https://github.com/cloudflare/vinext).
**Vercel is still live** and serves production until the switch, so every change has to
build and run on both.

- **Vercel (live now):** existing project, Root Directory `web`, Framework Preset
  Next.js, build command `npm run build`. Pushes to `main` deploy to production.
- **Cloudflare (preview only):** Worker `usmaan-portfolio`, configured in
  `web/cloudflare.config.ts` and `web/vite.config.ts`. From `web/`, `npm run build:vinext` builds
  it and `npm run start:vinext` serves that build locally. `npm run deploy:vinext`
  deploys it: do not run it unless asked.

Things to know while both exist:

- Do not add a Wrangler config or run `wrangler setup`; that sets up OpenNext.
- Cloudflare rejects static files over 25 MiB, so keep everything in `web/public/` under it.
- Workers cannot start timers, fetch, or generate random values while a module loads.
  Register GSAP plugins only in the browser, as the case studies do, or the first page
  that needs them returns a 500.
- `web/worker.ts` is the Worker entry. It serves `/video/*` with byte ranges, because
  Workers static assets answer Range requests with 200 and Safari needs a 206. Do not
  exclude `/video/*` from `runWorkerFirst`. Everything else goes to vinext.
- vinext uses its default in-memory cache. The Worker only binds `ASSETS` and
  needs no R2 bucket or Durable Object. Keep `@vinext/cloudflare` for the deploy CLI.
- `build:vinext` overwrites Next's generated route types. If `tsc` then reports errors in
  `.next/types/validator.ts`, run `npx next typegen` first.
