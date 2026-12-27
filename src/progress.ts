// The player's progress on each clue, kept in the browser by date.
import { answerLetters } from "../lambda/clue.mjs";

export type Hints = {
  definition: boolean;
  indicators: boolean;
  // The position of the revealed letter.
  letter: number | null;
};
export type Progress = { letters: string[]; hints: Hints; solved: boolean };

const storageKey = (date: string) => `cryptic:progress:${date}`;

export const newProgress = (answer: string): Progress => ({
  letters: new Array(answerLetters(answer).length).fill(""),
  hints: { definition: false, indicators: false, letter: null },
  solved: false,
});

export const hintCount = ({ definition, indicators, letter }: Hints) =>
  Number(definition) + Number(indicators) + Number(letter !== null);

function read(date: string): Progress | null {
  try {
    return JSON.parse(localStorage.getItem(storageKey(date)) ?? "null");
  } catch {
    return null;
  }
}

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
  try {
    localStorage.setItem(storageKey(date), JSON.stringify(progress));
  } catch {
    // Storage full or disabled: the clue can still be played.
  }
}

const TUTORIALS_KEY = "cryptic:tutorials";

// The IDs of the tutorials that the player has solved.
export function doneTutorials(): string[] {
  try {
    return JSON.parse(localStorage.getItem(TUTORIALS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveTutorialDone(id: string): void {
  try {
    const done = new Set([...doneTutorials(), id]);
    localStorage.setItem(TUTORIALS_KEY, JSON.stringify([...done]));
  } catch {
    // Storage full or disabled: it won't be ticked.
  }
}

// Whether the player hasn't solved anything yet, not even a tutorial.
export function isNewPlayer(): boolean {
  if (doneTutorials().length > 0) {
    return false;
  }
  try {
    const prefix = storageKey("");
    return !Object.keys(localStorage).some(
      (key) => key.startsWith(prefix) && read(key.slice(prefix.length))?.solved,
    );
  } catch {
    return true;
  }
}

export function clueStatus(date: string): "solved" | "started" | null {
  const saved = read(date);
  if (!saved) {
    return null;
  }
  const started = saved.letters.some(Boolean) || hintCount(saved.hints) > 0;
  return saved.solved ? "solved" : started ? "started" : null;
}
