# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Install as an app, play offline
- Holi Flow can be installed to the home screen (web app manifest with icons, portrait, full screen). Settings shows an "Install app" button when the browser offers it; on iPhone Safari it shows the Share > Add to Home Screen steps instead.
- After the first visit the whole game plays with no network: the build writes `sw.js`, which caches every built file. A new release replaces the cache, and page loads try the network first so updates show up right away. The leaderboard API and analytics are not cached.
- Icons are drawn by `python3 scripts/make-icons.py`.
