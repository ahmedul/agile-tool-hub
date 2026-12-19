# Session log

## 2026-12-19 · Phase 1 and design review

Integrated the local five-round game into AgileToolHub. Added English and German pages, original artwork, country picker, replay, personal records, device rankings, sharing and three downloadable card formats. Left online rankings explicitly empty. No external publication, payment or database changes.

Changed game code in `src/games/reflex`, routes in `src/app/games/world-skill-battle`, host layout and header, SiteOnly, assets in `public/wsb` and `scripts/wsb`, package files, next-sitemap configuration and sitemap, ignore rules, example configuration, instructions, README and these documents. Added `tests/worldSkillBattle.test.ts`, `playwright.config.ts` and `e2e/reflex.spec.ts`.

- Vitest passed 139 tests in 25 files including nine game tests. TypeScript passed. ESLint reported no errors and two existing hook dependency warnings in PlanningPokerRoom. Next built both game routes as static HTML. Checked both localized sitemap entries.
- Three Playwright journeys passed on local production Chrome. Covered keyboard, pointer, emulated touch, focus loss, orientation events, interrupted network after load, unavailable storage, replays, country comparison, modal keyboard navigation, language switching and actual PNG dimensions. Manual screenshot journeys used normal game timing. No physical devices or social posts were used.
- Inspected 360, 390, 768 and 1440 pixel widths, plus an automated layout check at 1920. Tightened the heading, fixed a truncated country label and a blocked language link, enlarged WAIT, added the result burst, highlighted the middle round and surfaced the device leader. Reduced motion is supported.
- One local unthrottled Chrome production navigation reported 252 ms first contentful paint and about 578 KB for 29 resources excluding the document. These numbers do not establish Lighthouse scores, field LCP, CLS or INP.

### Screenshots

All displayed scores are from local automated browser interactions. There are no production fixtures.

[Phone](screenshots/phone.png) · [Tablet](screenshots/tab.png) · [Returning desktop](screenshots/return.png) · [German](screenshots/german.png) · [Country picker](screenshots/picker.png) · [Wait](screenshots/wait.png) · [Go](screenshots/go.png) · [Score](screenshots/result.png) · [Share](screenshots/share.png) · [Standings](screenshots/rank.png) · [Card](screenshots/card0.png)

### Next step

P2-01 in [the roadmap](ROADMAP.md) covers expiring sessions and validated result storage. Follow with the world board and stored friend links. Keep daily play, analytics and monetisation separate. Verify mobile Safari and Android sharing on real hardware before release.

## 2026-12-19 · Game-only release preparation

Created feat/world-skill-battle from main at 77ce145. The isolated tree excludes unrelated product and marketing edits. Clean installation, production build with no local environment file, typecheck, 126 unit tests in 22 files and three Playwright journeys passed. The two PlanningPokerRoom lint warnings remain. The test count differs from the earlier development run because the separate QA pack tests belong to another branch. Verify the public Games link, both locale pages and a five-round run after merge. No game database, ads or ranked uploads are enabled.

## 2026-12-19 · Second design review

Reviewed rendered pages at 360, 390, 768 and 1440 pixel widths in English and German. Game rules and timing were left unchanged.

- Results: the median now settles onto the real score in 650 ms. With reduced motion it appears immediately, and a hidden status announces the final value. Added a localized dare line ("Can your friends beat 248 ms?"). Moved "Change country" below the card next to "View rankings".
- Share card: a live preview replaces the format `<select>`, with format chips for Landscape, Square and Story. The preview blob is reused for download. Native share sends the PNG when `navigator.canShare({ files })` allows it and otherwise falls back to text and URL. A failed preview hides the preview silently. Only an explicit download reports an error. The offline Playwright journey caught this behaviour.
- Round result and personal best show the unit as "ms" instead of "MS". Empty progress slots no longer show dashes.
- Picker: an empty search lists the chosen flag and popular flags before the full A–Z list. Hover highlighting applies only on hover-capable devices, so it no longer sticks on touch screens.
- Checks: TypeScript and ESLint passed on the game, e2e and tests. 127 Vitest tests passed in 22 files, including the new picker-order test. Production build passed. All three Playwright journeys passed on the local production server. Native file sharing is untested on real iOS and Android hardware.

## 2026-12-19 · P2-01 sessions and validated results

Added the migration `supabase/migrations/20261219000000_world_skill_battle.sql` and two server routes, `/games/world-skill-battle/api/sessions` and `/api/results`. The server logic lives in `src/games/reflex/server`: rules, handlers, a store interface with an in-memory test store, and a Supabase adapter. Online mode is off unless `WSB_ONLINE=1` and the server Supabase keys are set. Otherwise the routes answer 503 and the game stays local. The client does not call these routes yet. That wiring ships with the world rankings in P2-02.

- 23 new Vitest cases cover session issue and hashing, input validation, oversized bodies, the hourly limit, server median, country taken from the session, idempotent retries, 409 on changed resubmission, cross-player access (404), expiry (410) and the practice-only checks. The full suite passed with 150 tests in 23 files. TypeScript, ESLint and the production build passed, and all three Playwright journeys still pass.
- Applied the migration to a throwaway `postgres:16-alpine` container with Supabase-like roles. Valid rows were accepted. Duplicate session results, four-round arrays, zero rounds, mismatched eligible and reason, orphan results and unhashed players were rejected. `anon` was denied reads and `service_role` was allowed them.
- Checked the production server: both routes return 503 `offline` without configuration and GET returns 405. No service-role identifiers appear in `.next/static`, and the sitemap lists no API routes.
- Not verified: the Supabase adapter against a real Supabase or PostgREST instance. Apply the migration to the project and run one game end to end before setting `WSB_ONLINE=1` in production.

Next: P2-02 world rankings with client submission, then P2-03 challenge links.

## 2026-12-19 · P2-02 world rankings and client submission

Renamed the flag from `WSB_ONLINE` to `NEXT_PUBLIC_WSB_ONLINE`. The static page must know at build time whether scores leave the device, so the privacy text stays honest. The server routes check the same flag.

- Server: `ranking.ts` holds the policy: first eligible game per browser per UTC day, a median per browser under its latest flag, a median per country, provisional below `WSB_MIN_PLAYERS` (default 20), and ties sharing a rank. The second migration adds the `wsb_rankings` SQL function and a first-of-day index. `GET /api/rankings?period=day|week|all` returns only the country table, cached for 60 s at the CDN with stale-while-revalidate. Result responses now include `counted`.
- Client: `lib/online.ts` keeps a random browser UUID in `wsb.player.v1`. It opens a session as the game starts and submits after round five, with one idempotent retry. It never blocks play or throws. Under the country line the results screen shows "Today's ranked game for …", one of two practice messages, or "World rankings unavailable. Saved on this device." The world tab shows Today, This week and All time, with loading, error-with-retry, empty, established and provisional states. Offline builds keep the previous "not started" state.
- Checks: 157 Vitest tests passed and 2 opt-in integration tests were skipped. TypeScript, ESLint and both offline and online production builds passed. `scripts/wsb/supabase-check.sh` ran the adapter against real Postgres 16 and PostgREST 12.2.3 in Docker. The full flow passed, `anon` was denied (401), and SQL rankings and first-of-day matched the TypeScript reference on 300 random results across three ranges. On an online build backed by those containers, two real-timed mobile games in one browser gave "ranked" and then "practice", and the world table showed the country. A second browser raised it to two players and the country score became the median of both browsers' scores. Playwright passed 5 of 5 on the online build (two new journeys mock the API) and 3 of 3 on the offline build, where the two online journeys are skipped. No service-role identifiers were found in `.next/static`.
- Not done: rank-change arrows need stored snapshots. The all-time query scans all eligible rows and should become a rollup at high volume. Not yet tested against a real Supabase project.

Next: P2-03 stored challenge links, then one PR for the whole branch.

## 2026-12-19 · P2-03 friend challenges

Each plausible stored result now gets a public 10-character challenge ID. The ID is set when the result is saved, and the result response includes it. Sharing therefore uses the game's own link straight away, with no extra request before the share sheet opens. Safari would otherwise block the sheet. The third migration adds `wsb_results.public_id`, which must be unique and is allowed only on eligible results.

- `/games/world-skill-battle/challenge/<id>` and `/de/challenge/<id>` render on the server from one cached lookup. They show "Beat 251 ms", the challenge sentence and the challenger's flag, with an "Accept challenge" button. After play the results show "You won by 9 ms!", "Only 11 ms behind. Try again?" or "Dead heat". The page is `noindex, follow` and has a per-challenge title and description. The 1200×630 `opengraph-image` uses the brand font and the challenger's flag. Unknown or malformed IDs and offline builds return 404. The language switch keeps the challenge.
- Copy stays plain data, with `{ms}` and `{place}` placeholders filled by `fill()`. The server page passes it to the client game, and functions cannot cross that boundary. In online mode the hero no longer shows "Local practice". On phones the "Set for …" line sits under the sentence.
- Checks: 161 Vitest tests passed and 2 opt-in tests were skipped. New tests cover IDs, retries keeping the same ID, no ID for practice games, public fields only, and rejection of malformed IDs. The Docker check passed against all three migrations, including challenge lookups compared with the TypeScript store. On an online build against the throwaway backend, Playwright passed 6 of 6. The new real-backend journey creates a stored result through the API, then checks the English title, `noindex`, the PNG preview, playing the challenge, the win or lose banner, the German page and 404s. Two real-timed challenge games showed "Only 11 ms behind" and "You won by 9 ms!", with the shared link pointing to the new game's own challenge. The offline build passed 3 of 3 with 3 skipped, and its challenge URL returned 404. The sitemap has no challenge URLs and no service-role identifiers are in `.next/static`.
- Not done: analytics events for challenge creation, opening and completion (P3-02). Messenger previews on real devices are untested.

Next: open one PR for the whole branch. Real Supabase setup and device checks follow DEPLOYMENT.md.
