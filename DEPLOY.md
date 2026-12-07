# Deploying Holi Flow (web)

Everything runs on Cloudflare's free tier: Pages for the game, a Worker + D1 for the Daily Rang leaderboard.

## One-time setup (needs the owner's Cloudflare account)
1. Create an API token with "Cloudflare Pages: Edit", "Workers Scripts: Edit" and "D1: Edit"; save it as the repo secret `CLOUDFLARE_API_TOKEN`, and the account ID as `CLOUDFLARE_ACCOUNT_ID`.
2. `cd worker && npx wrangler d1 create holi-flow` and paste the database id into `worker/wrangler.toml`.
3. `npx wrangler d1 execute holi-flow --remote --file=schema.sql`
4. `npx wrangler deploy` (from `worker/`), then set `ALLOWED_ORIGINS` to the game's URL: `npx wrangler secret put ALLOWED_ORIGINS`.

## Each release
```bash
VITE_SITE_URL=https://<the game's address> VITE_CONTACT_EMAIL=<contact address> \\
  VITE_API_URL=https://holi-flow-api.<account>.workers.dev npm run build
npx wrangler pages deploy dist --project-name holi-flow
```
`VITE_SITE_URL` is the public address of the game. It goes under shared Daily Rang results and makes the link-preview picture address absolute (WhatsApp ignores a relative one). Without it, shares use the address of the page being played and the preview shows text only. `VITE_CONTACT_EMAIL` is printed on the privacy page; without it the page says to use the contact on the listing. After changing level pictures, `node scripts/make-share-image.cjs` redraws the preview picture.

Optional analytics: add `VITE_POSTHOG_KEY` (PostHog project with "Discard client IP data" on).

## Optional sign-in (Google)
1. Google Cloud console → APIs & Services → Credentials → Create OAuth client ID → "Web application". Add the game's URL (e.g. `https://holi-flow.pages.dev`) under Authorised JavaScript origins.
2. Worker: `npx wrangler secret put GOOGLE_CLIENT_ID` (paste the client id).
3. Build with `VITE_GOOGLE_CLIENT_ID=<same id>` next to `VITE_API_URL`.
4. Re-run `schema.sql` on D1 (it only adds the `accounts` and `sessions` tables).
Without both ids the game hides every sign-in button and works fully anonymous.

## Leaderboard names (blocklist + reports)
Nicknames with swear words (English, Hindi, Hinglish; list in `src/core/nickname.ts`) are refused by the worker. Players who finished a day's picture can report a name on that board; after 3 different reports the name is hidden and that player can't reuse it. Re-run `schema.sql` once to add the `name_reports` and `hidden_names` tables. To review what was hidden:
```bash
npx wrangler d1 execute holi-flow --remote --command "SELECT nickname, datetime(hidden_at/1000,'unixepoch') FROM hidden_names ORDER BY hidden_at DESC LIMIT 50"
```
To restore a name hidden by mistake, delete its row from `hidden_names` (the player then sets it again). To block a new word, add it to `src/core/nickname.ts` and redeploy the worker.

## Web game portals
`src/platform/index.ts` is the single place for portal SDKs (gameplay start/stop, happy time, rewarded ads). Add an adapter and call `setPlatform()` in `src/main.ts` for a portal build.
