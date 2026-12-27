// Keeps the browser's progress in step with the player's account, through
// /api/saves (lambda/saves.mjs).
import type { createRequest } from "@jeremyyap/shared/web/request";
import { isSave, mergeSaves } from "./mergeSaves";
import {
  clearProgress,
  markAllUnsent,
  markSent,
  readItem,
  unsentItems,
  writeItem,
} from "./progress";

type Request = ReturnType<typeof createRequest>;

// The account that the browser's progress belongs to. It outlasts the login,
// which ends by itself after a few days away.
const ACCOUNT_KEY = "cryptic:account";

function claimBrowser(account: string) {
  const previous = localStorage.getItem(ACCOUNT_KEY);
  if (previous === null) {
    // The first login: everything played so far goes to the account.
    markAllUnsent();
  } else if (previous !== account) {
    // Another player's, on a shared computer.
    clearProgress();
  }
  localStorage.setItem(ACCOUNT_KEY, account);
}

// Before logging out: the next player to use this browser starts afresh.
// Anything that couldn't be sent stays, for this player's next login.
export function leaveBrowser() {
  if (unsentItems().length === 0) {
    clearProgress();
    localStorage.removeItem(ACCOUNT_KEY);
  }
}

// Gets what the player did on other devices, and adds it to the browser's.
export async function loadSaves(account: string, request: Request) {
  claimBrowser(account);
  const { saves } = await request<{ saves: Record<string, string> }>("GET", "");
  const unsent = unsentItems();
  for (const [item, theirs] of Object.entries(saves)) {
    if (!isSave(item, theirs)) {
      continue;
    }
    const ours = readItem(item);
    const merged =
      ours !== null && unsent.includes(item)
        ? mergeSaves(item, ours, theirs)
        : theirs;
    writeItem(item, merged, "account");
    if (merged === theirs) {
      markSent(item);
    }
  }
}

export async function sendSaves(request: Request) {
  for (const item of unsentItems()) {
    const state = readItem(item);
    if (state !== null) {
      await request("PUT", `/${item}`, { state });
    }
    // Unless it changed while it was being sent.
    if (readItem(item) === state) {
      markSent(item);
    }
  }
}
