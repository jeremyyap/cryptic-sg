import classNames from "classnames";
import { nextHint } from "./practiceClue";
import type { Hints } from "./progress";
import Wordplay from "./Wordplay";

const LETTERS_TO_MIX = ["SAUCE"];

// The letters to mix up, fading as they go into the answer.
function LettersToMix({ letters }: { letters: string[] }) {
  const unused = [...letters];
  const words = LETTERS_TO_MIX.map((word) =>
    [...word].map((letter) => {
      const at = unused.indexOf(letter);
      if (at >= 0) {
        unused.splice(at, 1);
      }
      return { letter, isUsed: at >= 0 };
    }),
  );
  return (
    <span className="mix" role="img" aria-label={LETTERS_TO_MIX.join(" and ")}>
      {words.map((word, w) => (
        <span key={w}>
          {word.map(({ letter, isUsed }, i) => (
            <b key={i} className={classNames({ used: isUsed })}>
              {letter}
            </b>
          ))}
        </span>
      ))}
    </span>
  );
}

// Where the player is, in place of a daily clue's date.
export function PracticeBar({
  hints,
  solved,
  onSkip,
}: {
  hints: Hints;
  solved: boolean;
  onSkip: () => void;
}) {
  const next = nextHint(hints);
  if (solved) {
    return <p className="quiet date">Practice clue</p>;
  }
  return (
    <p className="quiet date">
      Practice clue, step{" "}
      {next === "definition" ? 1 : next === "indicators" ? 2 : 3} of 3
      <button type="button" className="text-button" onClick={onSkip}>
        Skip
      </button>
    </p>
  );
}

// What to do next. It follows the hints, so it's right whichever cup the
// player taps first.
export function Coach({ hints, letters }: { hints: Hints; letters: string[] }) {
  const next = nextHint(hints);
  return (
    <div className="coach">
      {next === "definition" && (
        <>
          <p>
            Ignore the story. A cryptic clue gives you two routes to one answer:
            a <strong>definition</strong> and some <strong>wordplay</strong>.
          </p>
          <p>
            The definition is always at the start or the end. Tap the yellow cup
            to see it.
          </p>
        </>
      )}
      {next === "indicators" && (
        <>
          <p>
            So the answer means &ldquo;reason&rdquo;, in 5 letters.
            &ldquo;For&rdquo; just links it to the wordplay.
          </p>
          <p>
            One of the words left is an <strong>indicator</strong>: it tells you
            what to do. Tap the blue cup to see it.
          </p>
        </>
      )}
      {next === null && (
        <>
          <p>
            <strong>Rojak</strong> is all mixed up. So mix up these letters to
            find a word for &ldquo;reason&rdquo;:
          </p>
          <LettersToMix letters={letters} />
          <p>Stuck? The red cup reveals a letter.</p>
        </>
      )}
    </div>
  );
}

// Shown once the practice clue is solved.
export function PracticeDone({ onDone }: { onDone: () => void }) {
  return (
    <>
      <button type="button" className="main-button" onClick={onDone}>
        Play today&rsquo;s clue
      </button>
      <section className="wordplay-card">
        <h3>Not every clue is a mix-up</h3>
        <p>The kinds you&rsquo;ll meet, with words to watch for.</p>
        <Wordplay />
      </section>
    </>
  );
}
