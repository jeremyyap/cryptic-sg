// Combines two copies of an item (src/progress.ts) that have both changed: the
// browser's and the account's.
import { TUTORIALS_ITEM, type Progress } from "./progress";

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const isTutorials = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === "string");

function isProgress(value: unknown): value is Progress {
  const { letters, hints, solved } = (value ?? {}) as Partial<Progress>;
  return (
    Array.isArray(letters) &&
    letters.every((letter) => typeof letter === "string") &&
    typeof solved === "boolean" &&
    typeof hints?.definition === "boolean" &&
    typeof hints.indicators === "boolean" &&
    Array.isArray(hints.letters) &&
    hints.letters.every(Number.isInteger)
  );
}

export function isSave(item: string, text: string): boolean {
  const value = parse(text);
  return item === TUTORIALS_ITEM ? isTutorials(value) : isProgress(value);
}

function mergeProgress(browser: Progress, account: Progress): Progress {
  // The answer was corrected in between, so they can't be combined.
  if (browser.letters.length !== account.letters.length) {
    return browser;
  }
  // Solving it again, or using hints afterwards, doesn't count.
  if (account.solved) {
    return account;
  }
  const hints = {
    definition: browser.hints.definition || account.hints.definition,
    indicators: browser.hints.indicators || account.hints.indicators,
    letters: [...new Set([...account.hints.letters, ...browser.hints.letters])],
  };
  const letters = browser.letters.some(Boolean)
    ? browser.letters.map((letter, i) =>
        account.hints.letters.includes(i) ? account.letters[i] : letter,
      )
    : account.letters;
  return { letters, hints, solved: browser.solved };
}

export function mergeSaves(item: string, browser: string, account: string) {
  const [ours, theirs] = [parse(browser), parse(account)];
  if (item === TUTORIALS_ITEM) {
    return isTutorials(ours) && isTutorials(theirs)
      ? JSON.stringify([...new Set([...theirs, ...ours])])
      : browser;
  }
  return isProgress(ours) && isProgress(theirs)
    ? JSON.stringify(mergeProgress(ours, theirs))
    : browser;
}
