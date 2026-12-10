# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Antes de trabajar, lee [docs/PLAN.md](docs/PLAN.md) y sigue su sección 3.**

## What this is

An isolated, phased sandbox implementing the functional spec "Videos en noticias" (news videos) for the SMC front end (`ja-smc-front-end`, Vue 2.7). Nothing here talks to the real backend or front-end repo: every external dependency goes through an adapter that is a mock today and gets swapped for the real thing at integration time. Code comments, README, user-facing messages and test names are in Spanish — keep that convention.

Phase status lives in the README table. Update it when a phase lands. Production code must be copy-portable to the front: see `portable/README.md` and section 3b of `docs/PLAN.md`.

## Commands

```bash
npm test                                   # Jest (jsdom): unit + integration
npx jest test/unit/validators.test.js      # single file
npx jest -t "rechaza"                      # by test name
npm run coverage
npm run e2e                                # Playwright, real Google Chrome
npx playwright test -g "HEVC"              # single E2E test
npm run test:all
npm run fixtures                           # regenerate test/fixtures/media/*.mp4 (needs ffmpeg w/ libx264, libx265, aac)
```

- E2E uses `channel: 'chrome'` because Playwright's bundled Chromium lacks H.264/AAC — Google Chrome must be installed.
- The Playwright `webServer` runs `e2e/build.mjs` (esbuild bundles every `e2e/entries/*.entry.js` into `e2e/.dist/*.js` as IIFE) then `e2e/server.mjs` on port 4173, a local "CDN" with CORS, Range, ETag and immutable Cache-Control. To expose new code to the browser, add an `x.entry.js` that attaches it to `window`, plus a page in `e2e/pages/`.
- `npm run lint` (front's ESLint + Prettier rules, scoped to `portable/`, `stubs/` and the integration scripts), `npm run check:portable` and `npm run check:patches` (read-only `git apply --check` against `../ja-smc-front-end`).
- `node scripts/copy-to-front.js <feature…|all> [--apply]` copies only the files a feature in `portable/features.json` needs (dry run by default).
- `@/…` resolves to `portable/src` first, then `stubs/`.
- Babel (`babel.config.json`) only exists so Jest can run ES modules.

## Architecture

- `src/contracts/` — the agreed-but-unbuilt backend contract: `ROUND_STATUS`, hub event/method names (`NewsPrefetch`, `NewsNextDay`, …), `VIDEO_ERROR_KEYS` (`beError*` i18n keys), plus spec fixtures. If backend names change, change them here only.
- `portable/src/` — **the code that gets copied into the front**, mirroring its paths: logic in `core/utils/news-video/`, shared components in `core/components/news-video/`, news components and `NewsVideoService.js` under `modules/News/`. Edits to existing front files live in `portable/patches/`, i18n keys only in `portable/i18n/news-video.json`, and `portable/INTEGRATION.md` documents both per feature. Every new feature must be integrable on its own (`docs/PLAN.md` §3b).
- `stubs/` — the front files and plugins the portable code relies on. `src/i18n/messages.es.js` is the sandbox dictionary.
- `src/mocks/` — simulated backend. `rules.js` holds the server rules as pure functions (prefetch lead = `min(maxLead, 50% of effective day)`, selection re-evaluation, etc.). `MockCompetitionServer` drives a trading round on timers (works with Jest fake timers): video phase, `NewsPrefetch`, per-day selection, day locking, reconnection, history. `MockCompetitionHub` is the SignalR-like client side; `MockMediaApi` simulates upload with backend-side validation using `file.meta`. The mocks plus `test/integration/mockServer.test.js` are intended as an **executable spec for the backend** — keep them faithful to the functional doc, not just convenient for tests.
- `src/fakes/` — browser APIs jsdom lacks: `FakeVideoElement` (plays back whatever `file.fakeMedia` describes, resolved via the object-URL map from `installObjectURL`), `FakeCacheStorage`, and `browserStubs.js` (`navigator.connection/storage/userActivation/onLine`, visibility, `makeFakeFile` with a fake `size`). Every stub returns a `restore()`.

### Validation flow (non-obvious decisions)

- Order: format → size → playable (reads metadata) → duration → resolution. Backend is the source of truth; front validation is for instant feedback.
- "Playable" waits for `loadeddata` (first decoded frame), not `loadedmetadata`, so an HEVC file Chrome can parse but not decode is rejected on the front. Any unplayable/corrupt/timeout result maps to the CODEC error message.
- `validateNewsVideoFile` is the single entry point. Metadata is read once per `File` and memoized in a `WeakMap`; rejections are evicted so retries work. Tests must call `resetMetadataCache()` in `beforeEach`.
- Empty MIME with `.mp4` extension is accepted (some Windows setups); max size is 25 MB (the spec's example said 30 — 25 is correct); portrait 1080×1920 is rejected via `NEWS_VIDEO.allowPortrait`. Other defaults for open spec questions are tabled in the README — change them in the noted place rather than hard-coding.
- Pass `createVideo: createFakeVideo` (and `installObjectURL()`) in Jest; the E2E entry uses the real DOM `<video>`.
