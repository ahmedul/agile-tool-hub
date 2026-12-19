# World Skill Battle

Run commands from the AgileToolHub repository root. Keep game code in src/games/reflex and routes in src/app/games/world-skill-battle. Use scoped styles and never change checkout for this game. Read the relevant guides in node_modules/next/dist/docs before editing Next.js code.

- Read docs/world-skill-battle/ROADMAP.md and docs/world-skill-battle/SESSION_LOG.md. Record decisions and actual checks at handoff.
- Keep gameplay independent of rendering and language. Time input with performance.now and coordinate GO with the display frame. Cancel on interruption. Test with touch, keyboard and desktop.
- Keep English and German copy together. Preserve visible labels, focus, reduced motion and a 360px layout.
- Distinguish local results from server-accepted contributions. Never invent ranking data, social proof or performance numbers. Never expose private keys or store raw IPs.
- Keep the first view playable. Exclude advertising and analytics from timed play. New games and monetisation wait for demand.
- Run lint, typecheck, unit tests, production build and browser tests. Inspect screenshots at phone and desktop sizes.
- No spending, production deployment, external publishing or remote pushes without explicit approval.
