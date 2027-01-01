#!/usr/bin/env node
// Posts a reel to Instagram, through the Instagram API with Unified Login,
// with a token from the Meta app's dashboard (README, "Posting reels").
// .github/workflows/reel.yml runs it each morning, after scripts/reel.mjs.
//
//   IG_ACCESS_TOKEN=... node scripts/post-reel.mjs \
//     --video https://cryptic.jeremyy.dev/reels/2027-01-01.mp4 \
//     --cover https://cryptic.jeremyy.dev/reels/2027-01-01.jpg \
//     --caption reels/2027-01-01/caption.txt --audio-name "Cryptic SG"
//
// Instagram fetches the video and cover itself, so they must be public. A
// reel whose caption starts like one already posted isn't posted again, so
// running it twice is harmless. --dry-run checks the token and stops there.
// With more than one Instagram account on the token, IG_USERNAME picks one.

import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const API = `https://graph.facebook.com/${process.env.IG_API_VERSION ?? "v26.0"}`;
// Meta's code for a token that has expired or been revoked.
const BAD_TOKEN = 190;
// Instagram suggests checking a container about once a minute, for up to
// five minutes.
const CHECK_EVERY = 20_000;
const CHECK_FOR = 10 * 60_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function call(method, path, params, token) {
  const url = new URL(`${API}${path}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  const response =
    method === "GET"
      ? await fetch(`${url}?${body}`)
      : await fetch(url, { method, body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) {
    if (data.error?.code === BAD_TOKEN) {
      throw new Error(
        'The Instagram token has expired or was revoked: make a new one (README, "Posting reels").',
      );
    }
    // Never the token: Instagram's errors don't repeat it.
    throw new Error(
      `Instagram ${method} ${path}: ${data.error?.message ?? `HTTP ${response.status}`}`,
    );
  }
  return data;
}

async function post({ video, cover, caption, dryRun, audioName }, token) {
  // The Instagram accounts that the token may post to.
  const { data: accounts = [] } = await call(
    "GET",
    "/me/assigned_instagram_accounts",
    { fields: "id,username" },
    token,
  );
  const wanted = process.env.IG_USERNAME;
  const account = wanted
    ? accounts.find((a) => a.username === wanted)
    : accounts.length === 1
      ? accounts[0]
      : null;
  if (!account) {
    const names = accounts.map((a) => `@${a.username}`).join(", ") || "none";
    throw new Error(
      `Set IG_USERNAME to the account to post to. The token has: ${names}.`,
    );
  }
  const me = { user_id: account.id, username: account.username };
  console.log(`Posting as @${me.username}.`);

  // The caption's first line names the clue's date.
  const first = caption.split("\n")[0];
  const recent = await call(
    "GET",
    `/${me.user_id}/media`,
    { fields: "caption,permalink", limit: "10" },
    token,
  );
  const posted = recent.data?.find((media) => media.caption?.startsWith(first));
  if (posted) {
    console.log(`Already posted: ${posted.permalink}`);
    return;
  }
  if (dryRun) {
    console.log("Dry run: not posting.");
    return;
  }

  const container = await call(
    "POST",
    `/${me.user_id}/media`,
    {
      media_type: "REELS",
      video_url: video,
      ...(cover ? { cover_url: cover } : {}),
      caption,
      share_to_feed: "true",
      // What Instagram calls the reel's sound, which is its own.
      ...(audioName ? { audio_name: audioName } : {}),
    },
    token,
  );

  const started = Date.now();
  for (;;) {
    await sleep(CHECK_EVERY);
    const { status_code: status } = await call(
      "GET",
      `/${container.id}`,
      { fields: "status_code" },
      token,
    );
    if (status === "FINISHED") break;
    if (status !== "IN_PROGRESS" || Date.now() - started > CHECK_FOR) {
      throw new Error(`Instagram couldn't take the reel (${status}).`);
    }
  }

  const media = await call(
    "POST",
    `/${me.user_id}/media_publish`,
    { creation_id: container.id },
    token,
  );
  const { permalink } = await call(
    "GET",
    `/${media.id}`,
    { fields: "permalink" },
    token,
  );
  console.log(`Posted: ${permalink}`);
}

async function main() {
  const { values } = parseArgs({
    options: {
      video: { type: "string" },
      cover: { type: "string" },
      caption: { type: "string" },
      "audio-name": { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const token = process.env.IG_ACCESS_TOKEN;
  if (!token) throw new Error("Set IG_ACCESS_TOKEN.");

  if (!values.video || !values.caption) {
    throw new Error(
      "Usage: node scripts/post-reel.mjs --video URL [--cover URL] --caption FILE [--audio-name NAME] [--dry-run]",
    );
  }
  await post(
    {
      video: values.video,
      cover: values.cover,
      caption: (await readFile(values.caption, "utf8")).trim(),
      dryRun: values["dry-run"],
      audioName: values["audio-name"],
    },
    token,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
