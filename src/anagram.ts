// The letters in the anagram helper, in the order they stand on the shelves.
export type MixLetter = {
  id: number;
  // The position in the clue of the word it came from, or null if typed.
  word: number | null;
  letter: string;
  kind: "sauce" | "pepper";
};

// Two rows of ten: more than any answer, with room for letters to take off.
export const MAX_MIX = 20;

// "Don't" -> "DONT", "café" -> "CAFE".
export const wordLetters = (word: string) =>
  word
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");

// Adds the letters of a clue's word, or typed ones, if there's room.
export function addLetters(
  mix: MixLetter[],
  text: string,
  word: number | null = null,
): MixLetter[] {
  const letters = wordLetters(text);
  if (mix.length + letters.length > MAX_MIX) {
    return mix;
  }
  // Unlike a word's letters, the same one can be typed again.
  const firstId = Math.max(-1, ...mix.map(({ id }) => id)) + 1;
  const startsWithSauce = mix.at(-1)?.kind !== "sauce";
  return [
    ...mix,
    ...[...letters].map((letter, i): MixLetter => ({
      id: firstId + i,
      word,
      letter,
      kind: (i % 2 === 0) === startsWithSauce ? "sauce" : "pepper",
    })),
  ];
}

const spell = (mix: MixLetter[]) => mix.map(({ letter }) => letter).join("");

// Shuffles until the letters read differently, if they can.
export function shuffle(mix: MixLetter[]): MixLetter[] {
  if (new Set(spell(mix)).size < 2) {
    return mix;
  }
  const shuffled = [...mix];
  do {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
  } while (spell(shuffled) === spell(mix));
  return shuffled;
}
