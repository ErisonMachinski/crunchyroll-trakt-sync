# Changelog

## 1.1.0 — 2026-12-06

- **Smarter matching:** episodes are now matched by air date and episode title, not only by season/episode number. Split seasons (e.g. Crunchyroll "Season 2" = second half of Trakt Season 1) are detected automatically.
- **Fix episode:** correct a wrong match (e.g. `S2E1`) and optionally apply the same rule to the whole season. Fixes are remembered.
- **Dub/sub merge:** watching the dubbed and subtitled versions of the same episode no longer creates two plays.
- Changing a show no longer re-reads your whole Crunchyroll history.
- Confident tags now show how the match was made (air date, title, your rule…).

## 1.0.0 — 2026-12-06

First public release.

- Reads your Crunchyroll watch history and matches each episode on Trakt.
- Preview with confidence tags (confident / review / no match) before sending.
- "To send" and "Already sent" tabs; skips episodes already on Trakt.
- Keeps the original watch date.
- Per-show manual override, remembered between runs.
- Trakt login with PKCE (no Client Secret needed).
- English and Portuguese (Brazil) interface.
