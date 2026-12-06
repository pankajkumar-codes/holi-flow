# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Web game portals (Poki, CrazyGames)
- The same build can be uploaded to Poki or CrazyGames. It recognises the portal from the page address (its CDN hostname only, never the referring page; or `?portal=poki` / `?portal=crazygames` for testing), loads that portal's SDK, and reports loading and gameplay start/stop as each portal asks.
- Rewarded ads go through the portal (the game mutes and pauses while one plays). No ad is ever shown after a level, as promised.
- If the portal's SDK is blocked or slow (4 s), the game simply loads as the plain web version. On Poki with an ad blocker, the game still sends Poki its loading and gameplay events, with rewarded ads switched off.
- The "celebration" signal now fires when a whole chapter is finished, not after every picture (CrazyGames asks for this).
