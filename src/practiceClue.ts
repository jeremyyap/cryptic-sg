import type { Clue } from "../lambda/clue.mjs";
import type { Hints } from "./progress";

// The clue that new players learn on. It's never a daily clue.
export const PRACTICE_CLUE: Clue = {
  date: "",
  clue: "Reason for rojak sauce",
  answer: "CAUSE",
  definitions: [[0]],
  indicators: [2],
  indicatorNote: "",
  explanation:
    "SAUCE, all mixed up like rojak, makes CAUSE: another word for “reason”.",
};

// The hint that the player should open next, or null once they have what they
// need to solve the clue.
export const nextHint = ({ definition, indicators }: Hints) =>
  !definition ? "definition" : !indicators ? "indicators" : null;
