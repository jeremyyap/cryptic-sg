#!/usr/bin/env node
// Posts a reel to Instagram, through the Instagram API with Instagram Login.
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
//
//   IG_ACCESS_TOKEN=... node scripts/post-reel.mjs --refresh-token FILE
//
// writes a renewed token, good for 60 days, to FILE. Instagram renews a token
// only once it's a day old.

import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const API = `https://graph.instagram.com/${process.env.IG_API_VERSION ?? "v25.0"}`;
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
    // Never the token: Instagram's errors don't repeat it.
    throw new Error(
      `Instagram ${method} ${path}: ${data.error?.message ?? `HTTP ${response.status}`}`,
    );
  }
  return data;
}

async function refreshToken(token, file) {
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.search = new URLSearchParams({
    grant_type: "ig_refresh_token",
    access_token: token,
  });
  const response = await fetch(url);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new Error(
      `Instagram didn't renew the token: ${data.error?.message ?? `HTTP ${response.status}`}`,
    );
  }
  // Hides it in GitHub Actions' logs.
  if (process.env.GITHUB_ACTIONS)
    console.log(`::add-mask::${data.access_token}`);
  await writeFile(file, data.access_token, { mode: 0o600 });
  const days = Math.round(data.expires_in / 86400);
  console.log(`Renewed the Instagram token, for ${days} days.`);
}

async function post({ video, cover, caption, dryRun, audioName }, token) {
  const me = await call("GET", "/me", { fields: "user_id,username" }, token);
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
      "refresh-token": { type: "string" },
    },
  });
  const token = process.env.IG_ACCESS_TOKEN;
  if (!token) throw new Error("Set IG_ACCESS_TOKEN.");

  if (values["refresh-token"]) {
    await refreshToken(token, values["refresh-token"]);
    return;
  }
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
