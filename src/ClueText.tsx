import classNames from "classnames";
import {
  clueWords,
  enumeration,
  joinWords,
  spaceBefore,
  type Clue,
} from "../lambda/clue.mjs";
import type { Hints } from "./progress";
import { splitPunctuation } from "./punctuation";

type Props = {
  clue: Clue;
  // Which marks to show.
  show: Pick<Hints, "definition" | "indicators">;
  hidePunctuation?: boolean;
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

// The punctuation always gets its own elements, so that hiding it can't move
// the rest of the clue.
const withPunctuation = (text: string) =>
  splitPunctuation(text).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="punctuation">
        {part}
      </span>
    ) : (
      part
    ),
  );

// The clue, with the words that a hint has revealed marked. Indicators are
// marked inside definitions, so an &lit clue has one highlight all the way
// across, while definitions side by side get one each.
export default function ClueText({
  clue,
  show,
  hidePunctuation = false,
}: Props) {
  const words = clueWords(clue.clue);

  // Which definition a word is in, if it's shown, or -1.
  const definitionAt = (i: number) => {
    const at = clue.definitions.findIndex((marks) => marks.includes(i));
    return (at === 0 ? show.definition : show.indicators) ? at : -1;
  };
  const isIndicator = (i: number) =>
    show.indicators && clue.indicators.includes(i);

  const textOf = (positions: number[]) =>
    runsOf(positions, isIndicator).map((run, r) => {
      const text = withPunctuation(
        joinWords(run.positions.map((i) => words[i])),
      );
      return (
        <span key={run.positions[0]}>
          {r > 0 && spaceBefore(words[run.positions[0]])}
          {run.label ? <mark className="indicator">{text}</mark> : text}
        </span>
      );
    });

  return (
    <p className={classNames("clue", { "hide-punctuation": hidePunctuation })}>
      {runsOf([...words.keys()], definitionAt).map((run) => (
        <span key={run.positions[0]}>
          {run.positions[0] > 0 && spaceBefore(words[run.positions[0]])}
          {run.label >= 0 ? (
            <mark className="definition">{textOf(run.positions)}</mark>
          ) : (
            textOf(run.positions)
          )}
        </span>
      ))}{" "}
      <span className="enumeration">({enumeration(clue.answer)})</span>
    </p>
  );
}
