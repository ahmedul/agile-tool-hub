# Roadmap

Each line lists priority, effort, dependencies and the acceptance check.

- [x] P1-01 · P0 · 1 day · No dependencies · Pick a country and complete five valid rounds on touch or keyboard with interruption recovery.
- [x] P1-02 · P0 · 4 hours · P1-01 · Preserve the best median locally, replay and export an image.
- [x] P1-03 · P0 · 4 hours · P1-02 · Pass static checks, unit tests, production build and desktop and mobile journeys.
- [x] P2-01 · P0 · 2 days · P1-03 · Migrate PostgreSQL and test private, expiring sessions and idempotent validated submissions.
- [x] P2-02 · P0 · 2 days · P2-01 · Cache daily, weekly and all-time player-level scores, enforce eligibility and show provisional entries.
- [ ] P2-03 · P1 · 1 day · P2-01 · Store challenge IDs, offer rematches and verify no private metadata escapes.
- [ ] P3-01 · P1 · 2 days · P2-02 · Enforce one daily score per UTC day and show streak and local reset time.
- [ ] P3-02 · P1 · 2 days · P2-03 · Review translated paths, social previews and consent-aware analytics with event tests.
- [ ] P4-01 · P0 · 1 day · P3-01, P3-02 · Check cost limits, privacy, production headers, Lighthouse and a rollback drill before launch.
- [ ] P5-01 · P2 · 4 hours · P4-01 and measured demand · Review ad approval and safe placement without affecting the game.
