import type { FeedbackSummary } from "@jeremyyap/shared/lambda/feedback";
import { MAX_DIFFICULTY } from "@jeremyyap/shared/web/feedback";
import { IconMessage, IconThumbUp } from "@tabler/icons-react";

type Props = {
  summary: FeedbackSummary;
  // Show the comments too.
  isOpen: boolean;
  onRemove: (date: string, id: string) => void;
};

const LEVELS = Array.from({ length: MAX_DIFFICULTY }, (_, i) => i + 1);

export const ResultsKey = () => (
  <p className="results-key">
    Difficulty: easy{" "}
    {LEVELS.map((level) => (
      <span key={level} className={`level-${level}`}>
        {level}
      </span>
    ))}{" "}
    hard
  </p>
);

const hintsText = (hints: number) =>
  `${hints} ${hints === 1 ? "hint" : "hints"}`;

// What players thought of a clue.
export default function Results({ summary, isOpen, onRemove }: Props) {
  const { date, difficulty, liked, hints, comments } = summary;
  const votes = liked.yes + liked.no;
  const levels = LEVELS.map((level) => ({
    level,
    players: difficulty.counts[level - 1],
  })).filter(({ players }) => players > 0);

  return (
    <div className="results">
      <div className="results-line">
        {difficulty.average !== null && (
          <>
            <span title="Average difficulty">
              {difficulty.average.toFixed(1)} / {MAX_DIFFICULTY}
            </span>
            <div
              className="results-bar"
              role="img"
              aria-label={levels
                .map(({ level, players }) => `Rated ${level}: ${players}`)
                .join(", ")}
            >
              {levels.map(({ level, players }) => (
                <span
                  key={level}
                  className={`level-${level}`}
                  style={{ flexGrow: players }}
                  title={`Rated ${level}: ${players}`}
                >
                  {players}
                </span>
              ))}
            </div>
          </>
        )}
        {votes > 0 && (
          <span title={`${liked.yes} of ${votes} liked it`}>
            <IconThumbUp size={17} aria-label="Liked by" />{" "}
            {Math.round((100 * liked.yes) / votes)}%
          </span>
        )}
        {comments.length > 0 && (
          <span>
            <IconMessage size={17} aria-label="Comments" /> {comments.length}
          </span>
        )}
        {hints !== null && (
          <span className="quiet">
            {hintsText(Math.round(hints * 10) / 10)} on average
          </span>
        )}
      </div>
      {isOpen && comments.length > 0 && (
        <ul className="results-comments">
          {comments.map(({ id, comment, difficulty, hints }) => (
            <li key={id}>
              <span>{comment}</span>{" "}
              <span className="quiet">
                {[
                  difficulty !== null && `Difficulty ${difficulty}`,
                  typeof hints === "number" && hintsText(hints),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>{" "}
              <button
                type="button"
                className="link-button quiet"
                onClick={() => {
                  if (confirm("Remove this player's feedback?")) {
                    onRemove(date, id);
                  }
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
