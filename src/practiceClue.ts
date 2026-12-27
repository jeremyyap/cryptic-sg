import type { Clue } from "../lambda/clue.mjs";
import type { Hints } from "./progress";

// The clue that new players learn on. It's never a daily clue.
export const PRACTICE_CLUE: Clue = {
  date: "",
  clue: "Blur king at stealing",
  answer: "TAKING",
  definitions: [[3]],
  indicators: [0],
  indicatorNote: "",
  explanation:
    "KING + AT, all mixed up, makes TAKING: another word for “stealing”.",
};

// The hint that the player should open next, or null once they have what they
// need to solve the clue.
export const nextHint = ({ definition, indicators }: Hints) =>
  !definition ? "definition" : !indicators ? "indicators" : null;
