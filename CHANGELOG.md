# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Mohalla festival challenge
- During a festival season, mohalla members colour the pack together: the pack screen shows the mohalla's pictures against a shared goal (10 a member, between 20 and 100) and the top three names.
- Festival pictures finished while in a mohalla are sent to the server, checked by replaying the moves, and counted once each. Nothing is sent outside a mohalla. Delete my data removes them; the privacy page says so.

### Holi 2027 pack and Holi week
- The Holi pack grows from 3 small pictures to 12 drawn ones (about 20x20 to 24x24): gujiya, gulaal thali, water balloons, Holika fire, matki, tesu flowers, rangoli, a bucket of colour, mor pankh, a flower basket, a colour cart and a bansuri. Pictures finished in an earlier season stay finished.
- The pack opens a few at a time: 4 on the first day of the season, one more each day, all 12 by the end (season 15-25 March 2027).
- Holi week: finish any picture on 7 different days of the season to open a 13th reward picture, "Rang barse". Seven coloured marks on the pack screen show the days played, and a toast counts each new day.
- The menu pill only counts pictures that are open today, and "Next picture" stops at the last open one.

### Real pictures in 82 of 100 levels
- 62 new pictures of real things from each chapter's place: a Ganga boat, a cow and a temple bell in Varanasi; a camel, Hawa Mahal and a kathputli in Jaipur; Chinese fishing nets, Kathakali and a crab in Kochi; a kaali-peeli taxi, vada pav and a double-decker in Mumbai; the White Rann, flamingos and a bhunga in Kutch. Level 100 is "Holi hai!".
- Generated patterns now appear only on the easy breather levels (every fifth level), 18 in all instead of 80.
- Pictures grow through the game: about 20x20 in the first chapter up to 32x32 in the last, with bigger pichkaris on bigger boards so a level doesn't drag.
- Level 1 is now a flower and level 2 a watermelon slice (its seeds teach blocking), instead of two yellow circles. Progress on them is kept.
- The Daily Rang is always one of the pictures, never a pattern, and never the same picture two days running, so the result you share shows something people recognise. Each picture's Daily queues are checked ahead of time (`npm run daily-seeds`), so a Daily opens at once and the server check stays fast.

### Game waits while the phone is sideways
- Holding a phone sideways already showed "Turn your phone upright to play". The game now also pauses under that message, so pichkaris don't keep running where you can't see them, and it carries on when you turn the phone back.
- The message now covers the board's nickname field too.
- The dhol music and sound effects go quiet while the phone is sideways, and come back when you turn it upright.

### Told when reports hide your board name
- If other players report your nickname and it gets hidden, the board now says "Your name was hidden after reports. Choose another." and empties the nickname field, instead of quietly showing you as "Player" while the field still had the old name.

### Balloon aim message goes away on time
- The "Tap the picture to throw your water balloon" message now disappears as soon as the balloon is thrown or put away, instead of staying on screen for three more seconds.

### Settings sheet fixes
- Turning Symbols on or off in a level now redraws them in place; the level carries on instead of starting over (QA3-2).
- Tapping a blank part of the white settings sheet no longer closes it. The dark area above it, Done and Esc still do (QA3-3).
- Esc closes the settings sheet on desktop, like Done (QA3-4).

### CI: boot the leaderboard server
- CI now starts the API in the real Cloudflare Workers runtime (`wrangler dev`, local database) and checks that it answers. A start-up error like QA3-1 now fails CI instead of waiting for QA or a deploy. Run it locally with `npm run smoke:worker`.

### Fix: the leaderboard server can start
- The server's entry file exported a constant, which the Cloudflare Workers runtime refuses at start-up, so the boards could not have gone live. A new entry file, `worker/src/entry.ts`, exports only the request handler, and `wrangler.toml` points at it. Found by QA-3 (QA3-1).
- A new unit test fails if the entry file ever exports anything else, or if wrangler stops pointing at it.

### Tests: keyboard listeners
- New browser test: after a level is restarted several times (as Retry and Undo do), one key press still sends exactly one pichkari. No player-facing change.

### Less motion: hint pulse and locked chapters
- With reduce motion on, the "these squares are still left" hint in the level 1 coach now dims the squares once instead of sending a growing wave across the picture.
- Tapping a locked chapter dims it briefly instead of shaking it.

### Editor play-test hand-off is checked
- The developer level editor's "play-test" level is now checked before the game loads it. A broken or hand-edited level is ignored and the normal game opens, instead of crashing.
- Play-tests of editor levels no longer send analytics events, so they can't mix with real players' numbers.

### Device id kept out of board addresses
- When the game loads a leaderboard, it now sends its anonymous device id in a request header instead of in the web address, so the id no longer shows up in server logs, browser history or caches. The board looks and works the same.
- The server still accepts the old address form for a while, so copies of the game cached before this change keep marking "you" on the board.

### Less motion for the coach and sheets
- When the phone or computer is set to reduce motion, the level 1 coach no longer pulses its ring or bounces its finger. Both stay still, and the ring is drawn a little thicker so it is just as easy to spot.
- The settings sheet and the win/lose sheet fade in and out in place instead of sliding.
- The card no longer shakes when the track is full; the track still flashes, and the phone still buzzes.

### Safer leaderboard names
- Nicknames with swear words (English, Hindi and Hinglish, including disguises like `f.u.c.k` or `chut1ya`) are refused, both in the game and on the server. Words are matched one at a time, so real names that contain a bad word inside (Ishita, Harshit, Wankhede, Pornima, Gandhi, Peacock) are fine.
- A small flag next to other players' names on the board lets you report a name. After 3 players who finished that day's picture report it, the name is hidden (shown as "Player") and can't be used again by that player. The owner can review hidden names (see DEPLOY.md).
- The privacy page now explains nicknames, the boards and reports.

### CI
- Browser tests now run in 4 shards side by side, so the growing suite stays well inside the time limit. Unit tests, type check and the bundle size check run in their own job.

### Festival paint styles
- Diwali pictures (and the Diya level) light up instead of splashing: each pixel glows like a lamp, with a little flame and no powder.
- Pongal pictures paint with white rice-flour kolam dots and a loop that stay on each pixel.
- Onam pictures and the Pookalam levels throw flower petals instead of powder.
- Only the look changes; the rules are the same. The style comes from the festival pack, or from the picture's name for main levels.

### Web game portals (Poki, CrazyGames)
- The same build can be uploaded to Poki or CrazyGames. It recognises the portal from the page address (its CDN hostname only, never the referring page; or `?portal=poki` / `?portal=crazygames` for testing), loads that portal's SDK, and reports loading and gameplay start/stop as each portal asks.
- Rewarded ads go through the portal (the game mutes and pauses while one plays). No ad is ever shown after a level, as promised.
- If the portal's SDK is blocked or slow (4 s), the game simply loads as the plain web version. On Poki with an ad blocker, the game still sends Poki its loading and gameplay events, with rewarded ads switched off.
- The "celebration" signal now fires when a whole chapter is finished, not after every picture (CrazyGames asks for this).

### Dhol music
- A light dhol and tabla loop in keherwa taal (8 beats, 96 BPM) now plays quietly under the game, with a small flourish every fourth bar. It is synthesised in the browser like every other sound, so it is original and adds no download.
- Settings > Sound is now one row with three choices: Off, Effects, or + Music (the default). Music fades in after the first tap and pauses when the tab is hidden.

### Colour-blind checks
- New automated check that every pair of colours stays clearly different under protanopia, deuteranopia and tritanopia simulations (Machado 2009, CIEDE2000): at least 9 apart (CIEDE2000) across the whole palette, within every level and in the next 400 Daily Rangs. Everything passes today. The closest pair is magenta vs orange for tritanopia (9.2), which appears in some Daily pictures; in the 100 main levels the closest is saffron vs turmeric for deuteranopia (10.5).
- QA preview: open the game with `?cvd=protan`, `?cvd=deutan` or `?cvd=tritan` to see the whole screen as a player with that colour vision would. It is left on in every build on purpose, so designers, QA and players can check any screen; it does nothing without the parameter.

### Rain drums
- New mechanic from level 56: rain drum squares need two coats, first the colour they show, then the colour of their dot. The base coat uses a shot but the square still blocks the line until its final coat lands.
- Drum squares have a double frame and a dot in their final colour. After the base coat they fill with the base colour, and the marks go when the final coat lands. Colour-blind symbols show the colour needed next.
- 12 levels (57, 63, 66 ... 99, every third non-breather level from 56) now have drums; every other level is unchanged and all are solver-proven winnable. Best times saved on those 12 levels were set on the old puzzle.
- A one-time tip points at the first drum.

### Toli pichkari
- New mechanic from level 41: the toli (group) pichkari carries three colours and fires them in a fixed order, one shot each, then starts over. Its reservoir is drawn in three stripes with a ring on the colour that fires next; on the track-spaces bar it shows as a three-colour wedge. Colour-blind symbols appear on each stripe.
- 15 levels (41, 44, 47 ... 98, every third non-breather level) now have one toli; every other level is unchanged. All are solver-proven winnable. Best times saved on those 15 levels were set on the old puzzle, so a new run may not beat them.
- A one-time tip explains it the first time a toli reaches the front of a lane.

### Install as an app, play offline
- Holi Flow can be installed to the home screen (web app manifest with icons, portrait, full screen). Settings shows an "Install app" button when the browser offers it; on iPhone Safari it shows the Share > Add to Home Screen steps instead.
- After the first visit the whole game plays with no network: the build writes `sw.js`, which caches every built file. Any change to any file gives a new cache version, and page loads try the network first (falling back to the cached copy after 3 s) so updates show up right away. Not registered inside game-portal iframes. The leaderboard API and analytics are not cached.
- Icons are drawn by `python3 scripts/make-icons.py`.

### Festival seasons
- Limited-time picture packs: Pongal (10-20 Jan), Holi (a week before to 3 days after Holi) and Eid (3 days before to 4 days after Eid al-Fitr), Onam (10 days before to 3 days after Thiruvonam), Diwali (a week before to 5 days after Lakshmi Puja), all four from date tables for 2026-2030, and Christmas (1 Dec-6 Jan), dates in IST. Three original pictures each (18 in all), every one proven winnable.
- While a season is on, the home tagline becomes a pill ("Christmas special: 3 new pictures") that opens the pack. Finished festival pictures stay finished after the season, and don't count toward the sign-up asks.
- `npm run festivals` rebuilds `src/levels/festivals.json` from `src/levels/festivalPictures.ts`.

### Mohalla boards (friends leaderboard)
- After the Daily Rang, **Today's board** shows the fastest times in the world, and on a tab for each mohalla you belong to.
- **Start a mohalla with friends** makes a 6-letter code; **Invite** shares a link (or copies it). Opening the link joins the mohalla and shows its board. No account needed: an anonymous device id plus an optional nickname you type on the board.
- A nickname you type shows on the board straight away, and **Leave** takes you off that mohalla's board for everyone. Your own row is marked by the server (device ids never come back).
- Hindi nicknames now keep their vowel signs (the server used to strip them).
- Only appears once the game has its backend (VITE_API_URL); offline builds look the same as before.

### Level editor (developer tool)
- `editor.html` (served by `npm run dev`, not part of the production build): draw a picture with the game's palette, set track spaces, lanes and pichkari sizes, and check it with the solver. It reports whether the level can be won, how many random players lose, and writes a ready-to-paste `src/levels/pictures.ts` entry.
- **Play-test** opens the real game on that level (`index.html?editor=1`); nothing is saved to progress.

### Vibration and calmer motion
- Phones that can vibrate give a short buzz when a pichkari goes on, when the track is full, and on a win or a stuck level. A new Vibration switch in Settings turns it off (it only shows where the device can vibrate).
- If your device asks for reduced motion, pixels no longer pop and the win ripple and splash particles are skipped.

### Keyboard controls
- On computers, keys 1-9 send the front pichkari of each lane (a small number shows on each card), Space or Enter continues a tip or presses the main button on the win/stuck sheet, R plays again, H shows a hint, Esc goes back.
- The hint under the queue reads "Click, or press 1-N" on devices without a touch screen.

### Undo last pichkari
- The "Stuck!" sheet now offers **Undo last** next to **Try again**. It rewinds to the moment before your last pichkari went on, keeps everything you had painted, and waits for your next tap so you can pick a different one.
- Normal levels only. The Daily Rang has no Undo, so every leaderboard run is a clean one.
- New analytics events `undo_used` and `undo_failed`; an undo restart does not count as a new `level_start`.

### Water balloons
- New booster from level 6: tap the balloon next to the back button, then tap the picture. It paints every pixel of that colour in the 3x3 around where it lands (and bursts gulaal there).
- Shot counts stay exact: the same number of shots of that colour come out of the queue (back of the lanes first, then from pichkaris on the track).
- You start with 3 and earn one for every 3rd new picture, up to 9. Not available on the Daily Rang, so the leaderboard stays fair.
- **Undo last** works with balloons too: undoing a throw takes the paint back and returns the balloon; undoing a later pichkari keeps the balloon's paint.
- One-time tip the first time balloons appear. New analytics event `balloon_used`.
