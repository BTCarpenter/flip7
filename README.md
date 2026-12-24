# Flip 7 Scoreboard

[Open the scoreboard](https://btcarpenter.github.io/flip7/)

An unofficial, installable scorekeeper for Flip 7. Tap a name to edit it, a camera circle to add a photo, or the round counter to review saved scores. Blank scores count as zero. The highest total wins at the end of a round when someone reaches 200.

## Install

- **iPad or iPhone:** Open the link in Safari, tap Share → Add to Home Screen, enable Open as Web App if shown, then tap Add.
- **Android or desktop:** Use the browser's Install app option.

Launch the installed app online once so it can cache the scoreboard, icons and fonts. Scores and compressed portraits stay in browser storage. They do not sync between devices or automatically transfer from a local server. Clearing site data removes them.

## Run and publish

From this directory run `python3 -m http.server 4173 --bind 127.0.0.1` and open http://127.0.0.1:4173/. No build step needed.

GitHub Pages publishes the root of `main`. When updating cached files, bump `version` in `sw.js` and list any new assets. Close all app windows and reopen after the browser downloads an update.

Outfit and DM Mono are bundled under the SIL Open Font License. See `fonts/` for license texts.

## Privacy and storage

Use **Privacy & data → Clear all Flip 7 data** to remove this app’s saved game, photos and wake preference without deleting other apps’ data or the offline app files. Starting a new game retains names and portraits.

Browser storage is shared by web origin, not by URL path. Other projects served from the same GitHub Pages origin can access these records. Use a separate origin for deployments requiring isolation. Moving to another origin does not migrate browser storage.

Photos are processed locally. The picker accepts JPEG, PNG, WebP, HEIC, HEIF and AVIF up to 15 MB and 50 megapixels, subject to browser support. Only a 192-pixel square JPEG is saved.
