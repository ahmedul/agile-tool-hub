# Architecture

The host App Router statically renders both routes and page metadata. SiteOnly leaves navigation and analytics to the host outside the game. Scoped CSS and local fonts keep the play surface isolated. The existing header enters with a full navigation to avoid carrying an active analytics script into a timed game.

- `src/games/reflex/game/reflex.ts` defines the game, pure transitions, median and device standings. The hook owns timers, cancellation, optional sound and input. GO commits inside a display frame before the performance clock starts. Browser rendering and input latency remain part of the measurement.
- `components` contains the arena, searchable dialog, results and rankings. `copy/strings.ts` carries both languages. `lib/local.ts` checks saved records before use. Canvas rendering loads on demand.
- `npm run game:assets` copies the ISO subset of flag-icons and publishes licenses automatically before dev and build. `node scripts/wsb/art.mjs` regenerates the original globe from Natural Earth geometry and writes the static preview. No map service or runtime graphics engine is needed.
- Keep future games in sibling modules with their own score rules. Move common code only when a second game needs it.
