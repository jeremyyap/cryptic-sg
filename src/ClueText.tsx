import classNames from "classnames";
import {
  clueWords,
  enumeration,
  spaceBefore,
  type Clue,
} from "../lambda/clue.mjs";
import type { Hints } from "./progress";
import { splitPunctuation } from "./punctuation";

// A clue longer than this is set smaller on phones.
const LONG_CLUE = 60;

type Props = {
  clue: Clue;
  // Which marks to show.
  show: Pick<Hints, "definition" | "indicators">;
  hidePunctuation?: boolean;
};

// A stretch of the clue: part of a word, or the punctuation or space between.
type Piece = {
  text: string;
  // The position of the word it's in. Punctuation and spaces have none.
  word: number | null;
  isPunctuation: boolean;
};

const piecesOf = (words: string[]): Piece[] =>
  words
    .flatMap((word, i) => [
      {
        text: i > 0 ? spaceBefore(word) : "",
        word: null,
        isPunctuation: false,
      },
      ...splitPunctuation(word).map((text, part) => {
        const isPunctuation = part % 2 === 1;
        return { text, word: isPunctuation ? null : i, isPunctuation };
      }),
    ])
    .filter(({ text }) => text !== "");

// Splits pieces into runs of neighbours whose words have the same label.
// Punctuation and spaces join a run only from inside it, so that a mark ends
// where its words do.
function runsOf<T>(pieces: Piece[], label: (word: number) => T, unmarked: T) {
  const labelOf = (piece?: Piece) =>
    piece && piece.word !== null ? label(piece.word) : unmarked;
  const runs: { label: T; pieces: Piece[] }[] = [];
  pieces.forEach((piece, at) => {
    const isWord = ({ word }: Piece) => word !== null;
    const before = labelOf(pieces.slice(0, at + 1).findLast(isWord));
    const after = labelOf(pieces.slice(at).find(isWord));
    const own = before === after ? before : unmarked;
    const last = runs.at(-1);
    if (last && last.label === own) {
      last.pieces.push(piece);
    } else {
      runs.push({ label: own, pieces: [piece] });
    }
  });
  return runs;
}

// The punctuation always gets its own elements, so that hiding it can't move
// the rest of the clue.
const textOf = (pieces: Piece[]) =>
  pieces.map(({ text, isPunctuation }, i) =>
    isPunctuation ? (
      <span key={i} className="punctuation">
        {text}
      </span>
    ) : (
      text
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
  // Which definition a word is in, if it's shown, or -1.
  const definitionAt = (word: number) => {
    const at = clue.definitions.findIndex((marks) => marks.includes(word));
    return (at === 0 ? show.definition : show.indicators) ? at : -1;
  };
  const isIndicator = (word: number) =>
    show.indicators && clue.indicators.includes(word);

  const withIndicators = (pieces: Piece[]) =>
    runsOf(pieces, isIndicator, false).map((run, i) =>
      run.label ? (
        <mark key={i} className="indicator">
          {textOf(run.pieces)}
        </mark>
      ) : (
        <span key={i}>{textOf(run.pieces)}</span>
      ),
    );

  return (
    <p
      className={classNames("clue", {
        "hide-punctuation": hidePunctuation,
        long: clue.clue.length > LONG_CLUE,
      })}
    >
      {runsOf(piecesOf(clueWords(clue.clue)), definitionAt, -1).map((run, i) =>
        run.label >= 0 ? (
          <mark key={i} className="definition">
            {withIndicators(run.pieces)}
          </mark>
        ) : (
          <span key={i}>{withIndicators(run.pieces)}</span>
        ),
      )}{" "}
      <span className="enumeration">({enumeration(clue.answer)})</span>
    </p>
  );
}
