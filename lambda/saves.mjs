// Logged-in players' progress, served through CloudFront:
//
//   GET /api/saves        -> { saves: { ITEM: state } }
//   PUT /api/saves/ITEM   <- { state: string }
//
// An item is a clue's date, or "tutorials". Its state is whatever the site
// wants to remember about it (src/progress.ts), and only that player gets it.
//
// This module has no AWS dependencies, so it can be tested with fakes; see
// savesStore.mjs for the real storage.

import { tokenFrom } from "@jeremyyap/shared/lambda/auth";

const MAX_BODY_BYTES = 2 * 1024;
const ITEM_PATH = /^\/api\/saves\/(\d{4}-\d{2}-\d{2}|tutorials)$/;

const json = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json", "cache-control": "no-store" },
  body: JSON.stringify(body),
});

function readState(event) {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : (event.body ?? "");
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return null;
  try {
    const state = JSON.parse(raw)?.state;
    return typeof state === "string" ? state : null;
  } catch {
    return null;
  }
}

/**
 * @param {object} deps
 * @param {import("./savesStore.mjs").SavesStore} deps.store
 * @param {(token: string|null) => Promise<string|null>} deps.verify  token -> sub
 */
export const createSavesHandler = ({ store, verify }) =>
  async function handler(event) {
    const method = event.requestContext?.http?.method;
    const path = event.rawPath ?? "";
    const item = ITEM_PATH.exec(path)?.[1];
    if (!item && path !== "/api/saves") {
      return json(404, { error: "Not found." });
    }
    if (method !== (item ? "PUT" : "GET")) {
      return json(405, { error: "Method not allowed." });
    }

    const userId = await verify(tokenFrom(event));
    if (!userId) return json(401, { error: "Log in first." });

    try {
      if (!item) {
        return json(200, { saves: await store.list(userId) });
      }
      const state = readState(event);
      if (state === null) {
        return json(400, { error: "Expected { state: string }, up to 2 KB." });
      }
      await store.put(userId, item, state);
      return json(200, { ok: true });
    } catch (err) {
      console.error("saves error:", err.name, err.message);
      return json(500, { error: "Something went wrong. Try again." });
    }
  };
