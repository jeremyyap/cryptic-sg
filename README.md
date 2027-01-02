# Cryptic SG

A cryptic clue a day with a local twist, at https://cryptic.jeremyy.dev, with
three hints: the definition, the indicators, and letters that the player picks,
one at a time. In a double or triple definition, the indicators hint marks the
other definitions. Progress is kept in the browser and,
for players who log in, in their account.

Clues aren't part of this repo.

## Development

Needs Node 22+ (the Lambdas run on Node 26).

```bash
npm install
npm run dev
```

Clues are read from `public/cryptics/`, which is not in git: add
`YYYY-MM-DD.json`, `latest.json` and `index.json` files there to play locally.
`lambda/clue.d.mts` describes a clue, and `index.json` is
`{ "dates": ["YYYY-MM-DD"] }`.

`npm test --prefix lambda` tests the editor's API, the publisher and the shared
pages, after `npm install --prefix lambda`. In development,
`localStorage["cryptic:editor:dev-token"]` stands in for a login; production
builds leave that out.

The login code comes from
[jeremyyap.github.io](https://github.com/jeremyyap/jeremyyap.github.io/tree/main/shared),
which other projects use too.

## How it works

- **Queueing clues:** `/editor/` writes, previews and schedules them, for the
  accounts in the `EDITOR_ADMINS` secret. To add one, log in to the editor: it
  shows the account's ID. Clues wait in a private bucket, where removed and
  overwritten ones are kept for 30 days.
  Claude can also read and write that bucket (`terraform/claude_queue.tf`).
- **How to play:** `#how-to-play` lists a tutorial for each type of clue. Their
  clues are in `src/tutorials.ts`, and are never daily clues.
- **Anagram helper:** puts letters, from the clue's words or typed,
  on soy sauce bottles and pepper shakers, to shuffle. It isn't a hint.
- **Publishing:** a Lambda runs at 8am Singapore time. It publishes every queued
  clue that's due, so it catches up on a day it missed. On a day with no clue,
  the last one stays up.
- **Feedback:** after solving, players can say how hard the clue was, whether
  they liked it, and add a comment, without logging in. It goes to a DynamoDB
  table through `/api/feedback/`, and shows under each published clue in the
  editor. In development nothing is sent.
- **Saved progress:** playing needs no login. Players who log in get their
  progress on every device, through `/api/saves` and a DynamoDB table. The
  browser always keeps its own copy, and `src/sync.ts` sends what has changed:
  at the first login, that's everything played so far. Logging out clears the
  browser's copy, for shared computers.
- **Shared links:** each clue has its own page, `/YYYY-MM-DD`, so that chat apps
  can show the clue on that day's tiles. A Lambda adds the preview tags to
  `index.html` and draws the picture, `/YYYY-MM-DD.png`. The home
  page's picture is `public/link-preview.png`.
- **Loading:** the page has its styles and a loading screen in it
  (`index.html`, `vite.config.ts`), so it's never blank. Solving a clue also
  loads [Xword SG](https://github.com/jeremyyap/xword-sg) in the background
  (`DailySwitch` in the shared code), ready for the link to it, and Xword SG does the
  same for this site.

Everything is on AWS, in `terraform/`. The site's DNS records are in the
jeremyyap.github.io repo.

## Instagram reels

`npm run reel -- YYYY-MM-DD` makes a reel of a clue in `reels/YYYY-MM-DD/`:
`reel.mp4` (1080×1920, 30 fps, with music), `cover.png` and `caption.txt`. It needs ffmpeg and
`npm install --prefix lambda`, since it draws with the share picture's code.

The reel shows the clue with empty tiles and a 10-second countdown, then
points to the link in bio, while the rows of floor tiles drift slowly left and right,
a whole tile over the reel so that it loops without a jump. A reel takes about
10 seconds to make. The answer stays hidden, so nobody's spoiled. `--reveal` adds
it at the end: the tiles fill in, the definition and indicators are marked as
in the player, and the explanation shows. `--countdown 5` shortens the wait.

The clue comes from `--file` (one clue, or a list of them, for queued clues),
else `public/cryptics/`, else the live site, which only has published clues.
`latest` in place of a date takes the newest. Everything is kept clear of the
parts of a reel that Instagram covers, and a long clue is set smaller to fit.

### Music

Each reel has one of the tracks in `music/`, faded in and out. The clue's
date picks it, so the tracks take turns and a clue's reel always gets the same
one; `--music path/to/track.mp3` picks one, and `--music none` leaves the reel
silent. The tracks aren't in git, since their free licence doesn't allow
sharing the files themselves. They're kept in the queue bucket, under
`music/`, where the posting workflow gets them. To add one, put it in both:
`aws s3 cp track.mp3 s3://queue.cryptic.jeremyy.dev/music/`. Keep the same file
names in both places, so that a clue gets the same track here as on Instagram.

### Posting reels

`.github/workflows/reel.yml` posts each day's reel to Instagram at 8:20am,
with the answer hidden. It makes the reel, puts it and its cover at
`/reels/YYYY-MM-DD.mp4` and `.jpg` on the site, where Instagram fetches them
(they're removed after 7 days), then posts it with the caption through the
Instagram API (`scripts/post-reel.mjs`). On a day with no new clue it posts
nothing, and it never posts a clue twice. The Instagram token is kept in
AWS, in the SSM parameter `/cryptic/instagram-token`. If it runs out, the
workflow fails and says so: make a new one (steps 3 and 4) and save it over
the old one, with `--overwrite`. The AWS role it uses is in
`terraform/reels.tf`.

To set it up, once:

1. In Instagram, switch Cryptic SG's account to a professional one (Creator
   or Business): Settings, then Account type and tools.
2. At developers.facebook.com, create an app with the Instagram use case,
   owned by a business portfolio, and choose "API setup with Unified Login".
   Leave it in development mode: it needs no review to post to its own
   testers' accounts.
3. Under "Generate access tokens", choose "Add account" and invite the
   account as an Instagram tester. Accept the invite on Instagram's website,
   under Settings, Website permissions, Apps and websites, Tester invites.
   Then choose "Generate token", with `instagram_basic` and
   `instagram_content_publish`. It's shown only once, so copy it straight
   away. The configuration preview shows when it expires.
4. Save the token in a file and keep it out of your shell's history:
   `aws ssm put-parameter --region ap-southeast-1 --name /cryptic/instagram-token --type SecureString --value file://token.txt`,
   then delete the file.
5. Deploy, so that the role exists, and put the tracks in the queue bucket:
   `aws s3 cp music/ s3://queue.cryptic.jeremyy.dev/music/ --recursive`.
6. In this repository's settings, add the environment `instagram`, limited to
   the `main` branch, and the Actions variable `INSTAGRAM_POSTING` set to `on`.
7. Try it from the Actions tab: run "Post the reel" with "dry run" ticked. It
   makes and uploads the reel and checks the token, without posting.

Put the site's address in the account's bio, since reels point there.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`. It builds and tests the
site and shows the Terraform plan, then waits for approval of the `production`
environment before applying it. Pull requests stop at the plan.

It needs the secret `EDITOR_ADMINS`. `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`
are optional: with both set, each new clue is posted to that chat.
