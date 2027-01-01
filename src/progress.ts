// The player's progress, kept in the browser. For players who log in,
// src/sync.ts keeps it in step with their account.
import { clearSolvedToday } from "@jeremyyap/shared/web/solvedToday";
import { answerLetters } from "../lambda/clue.mjs";

export type Hints = {
  definition: boolean;
  indicators: boolean;
  // The positions of the revealed letters.
  letters: number[];
};
export type Progress = { letters: string[]; hints: Hints; solved: boolean };

// What's saved is a set of items: a clue's date has the progress on that clue,
// and "tutorials" has the IDs of the tutorials that the player has solved.
export const TUTORIALS_ITEM = "tutorials";
const PROGRESS_PREFIX = "cryptic:progress:";
const TUTORIALS_KEY = "cryptic:tutorials";
// The items that have changed since they were last sent to an account.
const UNSENT_KEY = "cryptic:unsent";

const itemKey = (item: string) =>
  item === TUTORIALS_ITEM ? TUTORIALS_KEY : PROGRESS_PREFIX + item;

// Told when an item changes, and whether the player did it or it came from
// their account.
type Listener = (item: string, by: "player" | "account") => void;
const listeners = new Set<Listener>();

export function onProgressChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// How many times an item has changed because of the player's account.
const accountChanges = new Map<string, number>();
export const countAccountChanges = (item: string) =>
  accountChanges.get(item) ?? 0;

export function readItem(item: string): string | null {
  try {
    return localStorage.getItem(itemKey(item));
  } catch {
    return null;
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

export const unsentItems = () => readJson<string[]>(UNSENT_KEY, []);

export function markSent(item: string): void {
  const unsent = unsentItems().filter((other) => other !== item);
  localStorage.setItem(UNSENT_KEY, JSON.stringify(unsent));
}

function markUnsent(items: string[]): void {
  const unsent = new Set([...unsentItems(), ...items]);
  localStorage.setItem(UNSENT_KEY, JSON.stringify([...unsent]));
}

export function writeItem(
  item: string,
  text: string,
  by: "player" | "account",
): void {
  if (readItem(item) === text) {
    return;
  }
  try {
    localStorage.setItem(itemKey(item), text);
    if (by === "player") {
      markUnsent([item]);
    }
  } catch {
    // Storage full or disabled: the clue can still be played.
    return;
  }
  if (by === "account") {
    accountChanges.set(item, countAccountChanges(item) + 1);
  }
  listeners.forEach((listener) => listener(item, by));
}

const savedDates = () =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith(PROGRESS_PREFIX))
    .map((key) => key.slice(PROGRESS_PREFIX.length));

// For progress from before the player's first login, or before there were
// accounts.
export const markAllUnsent = () =>
  markUnsent([
    ...savedDates(),
    ...(readItem(TUTORIALS_ITEM) === null ? [] : [TUTORIALS_ITEM]),
  ]);

export function clearProgress(): void {
  savedDates().forEach((date) => localStorage.removeItem(itemKey(date)));
  localStorage.removeItem(TUTORIALS_KEY);
  localStorage.removeItem(UNSENT_KEY);
  clearSolvedToday("cryptic");
}

export const newProgress = (answer: string): Progress => ({
  letters: new Array(answerLetters(answer).length).fill(""),
  hints: { definition: false, indicators: false, letters: [] },
  solved: false,
});

export const hintCount = ({ definition, indicators, letters }: Hints) =>
  Number(definition) + Number(indicators) + letters.length;

const isStarted = ({ letters, hints }: Progress) =>
  letters.some(Boolean) || hintCount(hints) > 0;

const read = (date: string) => readJson<Progress | null>(itemKey(date), null);

export function loadProgress(date: string, answer: string): Progress {
  const blank = newProgress(answer);
  const saved = read(date);
  // The answer has been corrected since: start again.
  if (saved?.letters?.length !== blank.letters.length) {
    return blank;
  }
  return { ...blank, ...saved, hints: { ...blank.hints, ...saved.hints } };
}

export function saveProgress(date: string, progress: Progress): void {
  writeItem(date, JSON.stringify(progress), "player");
}

// The IDs of the tutorials that the player has solved.
export const doneTutorials = () => readJson<string[]>(TUTORIALS_KEY, []);

export function saveTutorialDone(id: string): void {
  const done = new Set([...doneTutorials(), id]);
  writeItem(TUTORIALS_ITEM, JSON.stringify([...done]), "player");
}

// Whether the player hasn't solved anything yet, not even a tutorial.
export function isNewPlayer(): boolean {
  if (doneTutorials().length > 0) {
    return false;
  }
  try {
    return !savedDates().some((date) => read(date)?.solved);
  } catch {
    return true;
  }
}

export function clueStatus(date: string): "solved" | "started" | null {
  const saved = read(date);
  if (!saved) {
    return null;
  }
  return saved.solved ? "solved" : isStarted(saved) ? "started" : null;
}
