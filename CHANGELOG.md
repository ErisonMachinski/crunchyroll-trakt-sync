# Changelog

## 1.7.0 — 2026-12-06

- **Undo last send:** removes the last batch you sent (manually or by auto mode) from your Trakt history and puts it back in "To send".
- **Filter:** search by name and show only items watched since a date, in "To send" and "Already sent". Select and send buttons act only on what is visible.
- **Settings:** choose the minimum % to count as watched (default 90%; scrobble needs at least 80%) and the auto mode interval (5 min to 3 h).

## 1.6.1 — 2026-12-06

- Fix: list text could appear dark on dark on some pages.

## 1.6.0 — 2026-12-06

- **Tools** section in the panel:
  - **Export / Import fixes:** take your changed shows/movies and episode rules to another computer (copy and paste).
  - **Copy debug info:** version, browser and recent log lines, ready to paste in a GitHub issue. No tokens or passwords are included.

## 1.5.0 — 2026-12-06

- **Real-time scrobble (experimental, off by default):** while you watch on crunchyroll.com, Trakt shows "watching now" and marks the episode or movie as watched at 90%. Only reliable matches are scrobbled; anything else goes through the history sync. The script now also runs on `static.crunchyroll.com` to read the player when it lives in an iframe.

## 1.4.0 — 2026-12-06

- **Watchlist tab:** compare your Crunchyroll watchlist with your Trakt watchlist and add the missing anime and movies in one click.

## 1.3.0 — 2026-12-06

- **Movies:** movies in your Crunchyroll history are now matched on Trakt and sent too (🎬). Use **change movie** to fix a wrong match.

## 1.2.0 — 2026-12-06

- **Auto mode** (off by default, toggle in the panel): when you open Crunchyroll, the script checks your recent history and sends confident matches by itself, at most every 15 minutes. A small notice shows what was sent; click it to open the panel.
- Fallback for browsers without `crypto.randomUUID`.
- **Counter on the button:** "Trakt ⇄ 2" when episodes are waiting for your review.

## 1.1.2 — 2026-12-06

- Close button (✕) in the panel header; the **Esc** key also closes it.

## 1.1.1 — 2026-12-06

- **Fix:** on a second computer, episodes already on Trakt could show up as "to send" again. The script now also checks your Trakt progress show by show, instead of relying only on the account-wide watched list.
- Console logs (`[CR→Trakt]`) now show how many watched episodes were found, to help with bug reports.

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
