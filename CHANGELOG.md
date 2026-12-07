# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Safer leaderboard names
- Nicknames with swear words (English, Hindi and Hinglish, including disguises like `f.u.c.k` or `chut1ya`) are refused, both in the game and on the server. Words are matched one at a time, so real names that contain a bad word inside (Ishita, Harshit, Wankhede, Pornima, Gandhi, Peacock) are fine.
- A small flag next to other players' names on the board lets you report a name. After 3 players who finished that day's picture report it, the name is hidden (shown as "Player") and can't be used again by that player. The owner can review hidden names (see DEPLOY.md).
- The privacy page now explains nicknames, the boards and reports.

### Mohalla boards (friends leaderboard)
- After the Daily Rang, **Today's board** shows the fastest times in the world, and on a tab for each mohalla you belong to.
- **Start a mohalla with friends** makes a 6-letter code; **Invite** shares a link (or copies it). Opening the link joins the mohalla and shows its board. No account needed: an anonymous device id plus an optional nickname you type on the board.
- A nickname you type shows on the board straight away, and **Leave** takes you off that mohalla's board for everyone. Your own row is marked by the server (device ids never come back).
- Hindi nicknames now keep their vowel signs (the server used to strip them).
- Only appears once the game has its backend (VITE_API_URL); offline builds look the same as before.
