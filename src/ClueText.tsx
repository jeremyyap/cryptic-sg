import type { ReactNode } from "react";
import { clueWords, enumeration, type Clue } from "../lambda/clue.mjs";
import type { Hints } from "./progress";

type Props = {
  clue: Clue;
  // Which marks to show.
  show: Pick<Hints, "definition" | "indicators">;
};

// Splits positions into runs of neighbours with the same label.
function runsOf<T>(positions: number[], label: (i: number) => T) {
  const runs: { label: T; positions: number[] }[] = [];
  for (const i of positions) {
    const last = runs.at(-1);
    if (last && last.label === label(i)) {
      last.positions.push(i);
    } else {
      runs.push({ label: label(i), positions: [i] });
    }
  }
  return runs;
}

// The clue, with the words that a hint has revealed marked. Indicators are
// marked inside definitions, so an &lit clue has one highlight all the way
// across, while definitions side by side get one each.
//
// The words are split up the same way before and after a hint, and only the
// marks change. Splitting them differently can change the text's width slightly
// in some browsers, enough to move a word to another line.
export default function ClueText({ clue, show }: Props) {
  const words = clueWords(clue.clue);

  // Which definition a word is in, or -1.
  const definitionAt = (i: number) =>
    clue.definitions.findIndex((marks) => marks.includes(i));
  const isIndicator = (i: number) => clue.indicators.includes(i);

  const textOf = (positions: number[]) =>
    runsOf(positions, isIndicator).map((run, r) => {
      const text = run.positions.map((i) => words[i]).join(" ");
      return (
        <span key={run.positions[0]}>
          {r > 0 && " "}
          <Mark kind="indicator" isShown={run.label && show.indicators}>
            {text}
          </Mark>
        </span>
      );
    });

  return (
    <p className="clue">
      {runsOf([...words.keys()], definitionAt).map((run) => (
        <span key={run.positions[0]}>
          <Mark
            kind="definition"
            isShown={
              run.label === 0
                ? show.definition
                : run.label > 0 && show.indicators
            }
          >
            {textOf(run.positions)}
          </Mark>{" "}
        </span>
      ))}
      <span className="enumeration">({enumeration(clue.answer)})</span>
    </p>
  );
}

type MarkProps = {
  kind: "definition" | "indicator";
  isShown: boolean;
  children: ReactNode;
};

const Mark = ({ kind, isShown, children }: MarkProps) =>
  isShown ? <mark className={kind}>{children}</mark> : <span>{children}</span>;
