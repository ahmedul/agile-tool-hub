# World Skill Battle

The first game lives inside AgileToolHub. Use Node 24 (tested), run `npm ci` and `npm run dev` at the repository root, and visit [English](http://localhost:3000/games/world-skill-battle) or [German](http://localhost:3000/games/world-skill-battle/de). No game credentials, account, subscription or installation on a player's device are required.

1. Choose a flag or confirm the suggested flag by playing. Try a deliberate early tap, retry and finish five rounds.
2. Check the highlighted median and download a PNG. Native sharing requires a supporting browser. The copy button and social links offer alternatives. They point to the current game URL. A localhost URL only works locally. The artwork carries the intended public address.
3. Pick another flag and play again to compare countries on this browser. Reload to check the record. Use Clear history on the start screen to reset games. Browser storage restrictions leave only in-memory results.
4. Open World rankings to see how the future online board will work. No scores are uploaded.

Run `npm run lint`, `npm run typecheck`, `npm run test:run`, `npm run build` and `npm run game:e2e`. The last command starts the built app on loopback port 3219 when free. It uses Linux Google Chrome, a CHROME_PATH override or Playwright Chromium installed with `npx playwright install chromium`. Browser tests shorten preparation timers only in the test page.

[Rules](GAME_RULES.md) · [Architecture](ARCHITECTURE.md) · [Roadmap](ROADMAP.md) · [Session log](SESSION_LOG.md) · [Launch](DEPLOYMENT.md)
