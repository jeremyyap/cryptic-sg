import { IconCheck, IconChevronRight } from "@tabler/icons-react";
import { doneTutorials } from "./progress";
import { TUTORIALS, tutorialLink } from "./tutorials";

// The rules, and a tutorial for each type of clue.
export default function HowToPlay() {
  const done = doneTutorials();
  return (
    <div className="how-to-play">
      <p className="quiet date">
        <a href="#">Back to the puzzle</a>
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
          <strong>One letter</strong> reveals a letter that you pick. You can
          use it again for another.
        </li>
      </ul>
      <p>
        The <strong>anagram helper</strong> shuffles letters from the clue, or
        any that you type, for solving anagrams. It doesn&rsquo;t count as a
        hint.
      </p>

      <p className="quiet more-links">
        <a href="https://jeremyy.dev">More games</a> ·{" "}
        <a href="https://xword.jeremyy.dev">Xword SG</a> ·{" "}
        <a href="https://ko-fi.com/jeremyydev" target="_blank" rel="noreferrer">
          Buy me a kopi
        </a>
      </p>
    </div>
  );
}
