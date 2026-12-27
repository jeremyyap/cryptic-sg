import classNames from "classnames";
import TodayLink from "./TodayLink";
import {
  HOW_TO_PLAY,
  TUTORIALS,
  tutorialLink,
  type Tutorial,
} from "./tutorials";

// In place of a daily clue's date.
export function TutorialLinks({ onToday }: { onToday: () => void }) {
  return (
    <p className="quiet date">
      <a href={HOW_TO_PLAY}>All clue types</a>
      <TodayLink onToday={onToday} />
    </p>
  );
}

// The letters to mix up, fading as they go into the answer.
function LettersToMix({ letters, used }: { letters: string; used: string[] }) {
  const unused = [...used];
  return (
    <span className="mix" role="img" aria-label={letters}>
      {[...letters].map((letter, i) => {
        const at = unused.indexOf(letter);
        if (at >= 0) {
          unused.splice(at, 1);
        }
        return (
          <b key={i} className={classNames({ used: at >= 0 })}>
            {letter}
          </b>
        );
      })}
    </span>
  );
}

// Turns the marks in a tutorial's text into elements.
const markedUp = (text: string) =>
  text.split(/(\*.+?\*|\{.+?\}|<.+?>)/).map((part, i) => {
    const inner = part.slice(1, -1);
    switch (part[0]) {
      case "*":
        return <strong key={i}>{inner}</strong>;
      case "{":
        return (
          <mark key={i} className="definition">
            {inner}
          </mark>
        );
      case "<":
        return (
          <mark key={i} className="indicator">
            {inner}
          </mark>
        );
      default:
        return part;
    }
  });

type TextProps = { tutorial: Tutorial; letters: string[] };

// Explains the clue, whose definition and indicators are already marked.
export function TutorialText({ tutorial, letters }: TextProps) {
  return (
    <div className="tutorial-text">
      <p>{markedUp(tutorial.text)}</p>
      {tutorial.letters && (
        <LettersToMix letters={tutorial.letters} used={letters} />
      )}
    </div>
  );
}

type NextProps = { tutorial: Tutorial; onToday: () => void };

// Where to go once it's solved.
export function TutorialNext({ tutorial, onToday }: NextProps) {
  const next = TUTORIALS[TUTORIALS.indexOf(tutorial) + 1];
  return next ? (
    <a className="main-button" href={tutorialLink(next)}>
      Next: {next.name.toLowerCase()}
    </a>
  ) : (
    <TodayLink className="main-button" onToday={onToday} />
  );
}
