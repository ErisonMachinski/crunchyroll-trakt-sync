# Crunchyroll → Trakt

🇧🇷 [Leia em português](README.pt-BR.md)

A userscript that sends your **Crunchyroll watch history to [Trakt](https://trakt.tv)**: episodes and movies.

Trakt's official Streaming Scrobbler doesn't support Crunchyroll, so this script fills the gap. It reads your history directly from your Crunchyroll account, so episodes you watched on your phone or TV are picked up as well, not only those watched in the browser.

<p align="center"><img src="docs/panel.png" alt="Panel showing Crunchyroll episodes matched to Trakt" width="620"></p>

## Features

- 📋 **Preview before sending:** every episode is shown next to its Trakt match. Nothing is sent until you click.
- 🧠 **Smart matching:** season/episode number, double-checked against the **air date** and **episode title**, so split seasons ("Season 2" on Crunchyroll = second half of Season 1 on Trakt) are matched automatically.
- ✅ **Confidence tags:** reliable matches are pre-selected; guesses (absolute numbering) are flagged for review.
- 🔁 **No duplicates:** episodes already on your Trakt or already sent are moved to an "Already sent" tab.
- 🕒 **Keeps the real date** you watched each episode.
- 🔧 **Fix wrong matches:** point a show to the right Trakt page, or fix one episode and apply the same rule to the whole season. Fixes are remembered.
- 📌 **Watchlist:** add the anime and movies from your Crunchyroll watchlist to your Trakt watchlist.
- 🔴 **Real-time scrobble (experimental):** while you watch in the browser, Trakt shows "watching now" and marks the episode at 90%.
- ⚡ **Auto mode (optional):** when you open Crunchyroll, confident matches are sent by themselves; the button shows how many are waiting for review.
- 🛟 **Undo:** one click removes the last batch you sent from Trakt.
- 🔎 **Filter** by name or date, and **settings** for the watched threshold and auto mode interval.
- 🎧 **Dub and sub merged:** watching both versions of an episode counts as one play.
- 🌎 **English and Portuguese (Brazil)**, following your browser language.
- 🔒 **Private:** everything stays in your browser. No server, no tracking. Your Crunchyroll password is never used.

## Installation

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/) (Chrome, Edge, Firefox, Vivaldi, Opera…).
2. **Chrome, Edge, Vivaldi, Brave, Opera:** allow Tampermonkey to run scripts. See [Enabling user scripts in Chromium browsers](#enabling-user-scripts-in-chromium-browsers) below. Firefox needs nothing extra.
3. Click to install: **[crunchyroll-trakt.user.js](https://raw.githubusercontent.com/ErisonMachinski/crunchyroll-trakt-sync/main/crunchyroll-trakt.user.js)**. Tampermonkey opens the install page.

Also available on **[Greasy Fork](https://greasyfork.org/scripts/609425-crunchyroll-trakt)**.

Updates are installed automatically by Tampermonkey.

### Enabling user scripts in Chromium browsers

Recent versions of Chrome and other Chromium browsers block userscripts until you allow them. If the **Trakt ⇄** button doesn't appear, this is almost always why.

1. Open your browser's extensions page by typing its address in the address bar:

   | Browser | Address |
   |---|---|
   | Chrome | `chrome://extensions` |
   | Edge | `edge://extensions` |
   | Vivaldi | `vivaldi://extensions` |
   | Brave | `brave://extensions` |
   | Opera | `opera://extensions` |

2. Turn on **Developer mode** (toggle in the top-right corner; on Edge it's in the left sidebar).
3. On the Tampermonkey card, click **Details**.
4. Turn on **Allow user scripts**. If this option isn't listed, your browser version doesn't need it and Developer mode is enough.
5. Under **Site access**, choose **On all sites**.
6. **Close the Crunchyroll tab and open it in a new tab.** After changing these settings, a simple reload is sometimes not enough.

## Setup

You need your own (free) Trakt API app. It takes about two minutes:

1. Go to **[Trakt Developer → My Apps](https://app.trakt.tv/settings/apps/api/new)** while logged in to Trakt.
2. Click **Connect GitHub** (Trakt now requires a GitHub account to create apps; it only reads your public username).
3. Click **Create app** and fill in:
   - **Name:** anything, e.g. `CR Sync`
   - **Redirect URI:** `https://www.crunchyroll.com/`
4. Save and copy the **Client ID**. (New Trakt apps use PKCE and have no Client Secret, which is expected.)
5. Open [crunchyroll.com](https://www.crunchyroll.com) logged in, click the red **Trakt ⇄** button (bottom right), paste the Client ID and click **Save and sign in to Trakt**.
6. Approve on Trakt. You'll be sent back to Crunchyroll, already connected.

## Usage

1. Click **Trakt ⇄** → **Load history and compare**.
   Tip: on the first run, set an item limit (e.g. 30) to try it out.
2. Review the list (newest first):
   - 🟢 **confident:** matched by season/episode, air date, title or one of your fixes. Pre-selected.
   - 🟡 **review:** numbering didn't match, so the script guessed by absolute number. Not selected.
   - 🔴 **no match:** episode not found on Trakt.
   - Wrong show? Click **change show** and paste the correct Trakt link.
   - Wrong episode? Click **fix episode**, type the right one (e.g. `S2E1`) and choose whether to apply it to the whole season.
3. Click **Send N to Trakt**. Sent something wrong? Click **↶ Undo last send**.

With **Auto mode** on, a small notice tells you what was sent and the button shows how many items are waiting:

<img src="docs/auto.png" alt="Auto mode notice and counter" width="320">

To copy your **watchlist**, open the **Watchlist** tab → **Compare watchlist** → **Add N to Trakt watchlist**.

Run it again whenever you like; only new episodes appear. Or turn on **Auto mode** in the panel and let it run by itself.

## Limitations

- Crunchyroll and Trakt sometimes number seasons differently. Most cases are solved by air date or title; the rest show up as 🟡 and can be fixed once per season.
- The script uses Crunchyroll's **unofficial internal API**, which can change without notice and break the script. Please [open an issue](https://github.com/ErisonMachinski/crunchyroll-trakt-sync/issues) if that happens.
- It syncs when you open Crunchyroll in a desktop browser, not in the background.
- Real-time scrobble depends on how Crunchyroll's player works internally and is marked experimental. If it doesn't react, history sync still covers the episode.

## Troubleshooting

- **Button doesn't appear:** follow [Enabling user scripts in Chromium browsers](#enabling-user-scripts-in-chromium-browsers), check that the script is turned on in the Tampermonkey menu, then open Crunchyroll in a **new tab** (reloading the old one may not be enough).
- **Login fails after coming back from Trakt:** the Redirect URI in your Trakt app must be exactly `https://www.crunchyroll.com/`, the same as in the panel.
- **Other errors:** open the panel → **Tools** → **Copy debug info**, and paste it in an [issue](https://github.com/ErisonMachinski/crunchyroll-trakt-sync/issues). It contains no passwords or tokens.

## Using more than one computer

Install the script on each computer and connect with the **same Client ID**. Episodes already on your Trakt are detected on every computer, so nothing is sent twice. Your fixes (changed shows, episode rules) are stored per computer: use **Tools → Export fixes** on one and **Import fixes** on the other.

## Privacy

- Data is stored only in Tampermonkey's local storage in your browser: your Client ID, Trakt token, list of sent episodes and show matches.
- The script only talks to `crunchyroll.com` (using your existing session) and `api.trakt.tv`. It also runs on `static.crunchyroll.com`, only to read the video player's play/pause events.

## Disclaimer

This project is not affiliated with, endorsed by or connected to Crunchyroll or Trakt. Use at your own risk.

## License

[MIT](LICENSE)
