# World Reflex Battle rules

Select a flag. Each round has a short preparation, then a random 1.5–4.5 second wait. Tap the surface, click or press Space when GO appears. Enter also works. A premature tap, lost focus, hidden tab, orientation change or ten-second timeout calls for a retry of just that round. Five valid rounds make a game. The third sorted whole-millisecond time is the score. Lower wins.

The local board groups the most recent 50 completed games by selected flag. Each country gets the median of its game scores, averaging the middle two for even counts. Equal scores share a place. A separate older personal record never biases this window. These are games on one browser and repeated play can affect the standings. For a friendly match, take equal turns with the same device and input.

## Online ranking policy

Implemented in P2-02. Each browser's first eligible daily result counts once per game category per UTC day. A country choice is self-reported and proves neither location nor citizenship. Freeze the choice for that day's contribution. Use one median per browser over the week (Monday UTC) or all time, attributed to its latest eligible flag in the period, then the median across those browser scores. This limits frequent play and avoids rewarding raw participation volume. Older performance can mask recent improvement. Compare daily and weekly separately.

Countries below 20 eligible browsers per period are listed as provisional, unranked and ordered by score. Set `WSB_MIN_PLAYERS` to change the threshold. Separate device categories if participation supports it. Shared devices, resets and client manipulation limit conclusions. Avoid population percentiles, human verification claims and medical interpretation.

## Server checks (P2-01)

The server cannot trust browser timing, so it checks only what it can observe. Malformed requests are rejected. Well-formed games that fail a check are stored as unranked practice and the player can keep playing:

- Any round under 100 ms. Responses that fast are usually anticipation rather than reaction. This is a heuristic threshold, not a scientific cut-off.
- All five rounds identical.
- Less real time since the session was issued than five minimum waits plus the five reactions, allowing one second of clock slack.

The response says only whether the game is eligible, never which check failed. These checks stop casual tampering, not a determined forger.
