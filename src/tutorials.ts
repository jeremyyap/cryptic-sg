import type { Clue } from "../lambda/clue.mjs";

export type Tutorial = {
  // Used in the page's address, and to remember it's done.
  id: string;
  name: string;
  summary: string;
  // Typical indicators.
  indicators: string;
  // What to do, with *bold*, {definitions} and <indicators> marked.
  text: string;
  // Shows the answer's letters below the text, to mix up.
  letters?: string;
  // Never a daily clue. It has no date.
  clue: Clue;
};

const clue = (
  text: string,
  answer: string,
  definitions: number[][],
  indicators: number[],
  explanation: string,
): Clue => ({
  date: "",
  clue: text,
  answer,
  definitions,
  indicators,
  indicatorNote: "",
  explanation,
});

// One for each type of clue, easiest first.
export const TUTORIALS: Tutorial[] = [
  {
    id: "anagram",
    name: "Anagram",
    summary: "Mix up the letters.",
    indicators: "rojak, blur, terribly",
    text: "This is an *anagram*. {Reason} is the definition: what the answer means. <Rojak> is the indicator: it tells you to mix up these letters.",
    letters: "SAUCE",
    clue: clue(
      "Reason for rojak sauce",
      "CAUSE",
      [[0]],
      [2],
      "SAUCE, all mixed up like rojak, makes CAUSE: another word for “reason”.",
    ),
  },
  {
    id: "hidden",
    name: "Hidden word",
    summary: "Find it inside the clue.",
    indicators: "in, some, part of",
    text: "This is a *hidden word*. {Pride} is the definition. <In> is the indicator: the answer is spelled out, in order, inside “mee goreng”.",
    clue: clue(
      "Pride in mee goreng",
      "EGO",
      [[0]],
      [1],
      "MEE GORENG has EGO in the middle, another word for “pride”.",
    ),
  },
  {
    id: "inside",
    name: "One inside another",
    summary: "Put one part inside the other.",
    indicators: "eat, holding, around",
    text: "Here, *one part goes inside another*. {Skewered snack} is the definition. <Eat> is the indicator: the word “stay” eats the letter “a”.",
    clue: clue(
      "Stay to eat a skewered snack",
      "SATAY",
      [[4, 5]],
      [2],
      "STAY eats A to make SATAY, a skewered snack.",
    ),
  },
  {
    id: "joined",
    name: "Joined up",
    summary: "Put the parts side by side.",
    indicators: "often none",
    text: "Here, *the parts join up*. {Performing on street} is the definition. There’s no indicator: just put “bus” before another word for “boss”.",
    clue: clue(
      "Bus boss performing on street",
      "BUSKING",
      [[2, 3, 4]],
      [],
      "BUS + KING (boss) makes BUSKING: performing on the street.",
    ),
  },
  {
    id: "cut",
    name: "Cut short",
    summary: "Drop a letter or two.",
    indicators: "headless, endless",
    text: "Here, *a word loses a letter*. {Party organiser} is the definition. <Headless> is the indicator: take the first letter off “ghost”.",
    clue: clue(
      "Headless ghost is party organiser",
      "HOST",
      [[3, 4]],
      [0],
      "GHOST without its head is HOST, a party organiser.",
    ),
  },
  {
    id: "backwards",
    name: "Backwards",
    summary: "Read it from right to left.",
    indicators: "back, returning",
    text: "Here, *a word is turned around*. {Look} is the definition. <Back> is the indicator: read “keep” from right to left.",
    clue: clue(
      "Look, keep back!",
      "PEEK",
      [[0]],
      [2],
      "KEEP, read backwards, is PEEK: another word for “look”.",
    ),
  },
  {
    id: "sounds-like",
    name: "Sounds like",
    summary: "Say it aloud.",
    indicators: "say, heard, on the phone",
    text: "Here, *two words sound the same*. {Purchase} is the definition. <Say> is the indicator: say “bye” aloud, and spell what you hear another way.",
    clue: clue(
      "Say bye to purchase",
      "BUY",
      [[3]],
      [0],
      "BYE sounds like BUY: another word for “purchase”.",
    ),
  },
  {
    id: "odd-letters",
    name: "Every other letter",
    summary: "Take the odd or even letters.",
    indicators: "odd bits of, evenly",
    text: "Here, *you take every other letter*. {Filthy place} is the definition. <Odd bits of> is the indicator: take letters 1, 3 and 5 of “satay”.",
    clue: clue(
      "Filthy place for odd bits of satay",
      "STY",
      [[0, 1]],
      [3, 4, 5],
      "Letters 1, 3 and 5 of SATAY make STY: a filthy place.",
    ),
  },
  {
    id: "two-meanings",
    name: "Two meanings",
    summary: "Both halves define the answer.",
    indicators: "none",
    text: "This is a *double definition*. There’s no wordplay: {out of focus} and {like a sotong} both mean the same word.",
    clue: clue(
      "Out of focus, like a sotong",
      "BLUR",
      [
        [0, 1, 2],
        [3, 4, 5],
      ],
      [],
      "A photo out of focus is a BLUR one, and someone clueless is BLUR like sotong.",
    ),
  },
];

export const HOW_TO_PLAY = "#how-to-play";
export const tutorialLink = ({ id }: Tutorial) => `${HOW_TO_PLAY}-${id}`;
