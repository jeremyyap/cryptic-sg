import { IconCheck, IconChevronRight } from "@tabler/icons-react";
import { doneTutorials } from "./progress";
import TodayLink from "./TodayLink";
import { TUTORIALS, tutorialLink } from "./tutorials";

// The rules, and a tutorial for each type of clue.
export default function HowToPlay({ onToday }: { onToday: () => void }) {
  const done = doneTutorials();
  return (
    <div className="how-to-play">
      <p className="quiet date">
        <TodayLink onToday={onToday} />
      </p>
      <h2>How to play</h2>
      <p>
        A cryptic clue has two parts: a <strong>definition</strong>, always at
        the start or the end, and <strong>wordplay</strong> that gets you to the
        same answer. Ignore the story, and look for where it splits in two. The
        number in brackets is the length of the answer.
      </p>

      <h3>Clue types</h3>
      <p>Tap one to learn it with a practice clue.</p>
      <ul className="clue-types">
        {TUTORIALS.map((tutorial) => (
          <li key={tutorial.id}>
            <a href={tutorialLink(tutorial)}>
              <span>
                <strong>{tutorial.name}</strong>
                {tutorial.summary}
                <span className="quiet">
                  Indicators: <em>{tutorial.indicators}</em>
                </span>
              </span>
              {done.includes(tutorial.id) ? (
                <IconCheck size={22} role="img" aria-label="Done" />
              ) : (
                <IconChevronRight size={22} aria-hidden="true" />
              )}
            </a>
          </li>
        ))}
      </ul>
      <p>
        Some clues mix two types. Rarer still, a clue has three meanings, or all
        of it is both the definition and the wordplay.
      </p>

      <h3>Hints</h3>
      <ul>
        <li>
          <strong>Definition</strong> marks the words that define the answer.
        </li>
        <li>
          <strong>Indicators</strong> marks the words that tell you what to do.
          In a double definition, it marks the second one.
        </li>
        <li>
          <strong>One letter</strong> reveals a letter that you pick.
        </li>
      </ul>
    </div>
  );
}
