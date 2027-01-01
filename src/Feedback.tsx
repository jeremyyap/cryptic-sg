import {
  MAX_COMMENT,
  MAX_DIFFICULTY,
  type FeedbackStatus,
  type Solve,
} from "@jeremyyap/shared/web/feedback";
import { useFeedback } from "@jeremyyap/shared/web/useFeedback";
import { IconThumbDown, IconThumbUp } from "@tabler/icons-react";
import classNames from "classnames";
import { useRef, useState, type KeyboardEvent } from "react";
import useMediaQuery from "./useMediaQuery";

type Props = { date: string; solve: Solve };

// On phones, each question has a tab.
const TABS = [
  { id: "liked", label: "Like" },
  { id: "difficulty", label: "Difficulty" },
  { id: "comment", label: "Comment" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const DIFFICULTIES = Array.from({ length: MAX_DIFFICULTY }, (_, i) => i + 1);

const MESSAGES: Record<FeedbackStatus, string> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved, thanks! Only the setter sees this.",
  failed: "That didn't save. Try again later.",
};

// Asks what the player thought, once they've solved the puzzle. Each tap is
// saved straight away, and a second tap on a choice takes it back.
export default function Feedback({ date, solve }: Props) {
  // In development, /api is the live site.
  const { feedback, status, update } = useFeedback(
    date,
    solve,
    import.meta.env.PROD,
  );
  const { difficulty, liked } = feedback;
  const [comment, setComment] = useState(feedback.comment);
  const hasStarted =
    difficulty !== null || liked !== null || feedback.comment !== "";
  const isSent = comment.trim() === feedback.comment;

  // Phones show one question at a time, to save space. An answer moves on to
  // the next one.
  const isPhone = useMediaQuery("(max-width: 480px)");
  const [tab, setTab] = useState<Tab>(
    difficulty !== null || feedback.comment !== ""
      ? "comment"
      : liked !== null
        ? "difficulty"
        : "liked",
  );
  const tabsRef = useRef<HTMLDivElement>(null);
  const goTo = (next: Tab) => {
    setTab(next);
    // The button that was tapped may go away, so its focus moves on too.
    tabsRef.current
      ?.querySelector<HTMLElement>(`#feedback-tab-${next}`)
      ?.focus({ preventScroll: true });
  };
  const onTabKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) {
      const at = TABS.findIndex(({ id }) => id === tab);
      goTo(TABS[(at + by + TABS.length) % TABS.length].id);
      e.preventDefault();
    }
  };
  const toggleLiked = (value: boolean) => {
    const isTakenBack = liked === value;
    update({ liked: isTakenBack ? null : value });
    if (isPhone && !isTakenBack) {
      goTo("difficulty");
    }
  };

  const toggleDifficulty = (value: number) => {
    const isTakenBack = difficulty === value;
    update({ difficulty: isTakenBack ? null : value });
    if (isPhone && !isTakenBack) {
      goTo("comment");
    }
  };

  const difficultyQuestion = (
    <div
      className="feedback-row feedback-scale"
      role="group"
      aria-label={`How hard was it? From 1, easy, to ${MAX_DIFFICULTY}, hard`}
    >
      {!isPhone && <span className="feedback-label">How hard was it?</span>}
      <div className="feedback-choices">
        {DIFFICULTIES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={difficulty === value}
            onClick={() => toggleDifficulty(value)}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="feedback-ends" aria-hidden="true">
        <span>Easy</span>
        <span>Hard</span>
      </div>
    </div>
  );
  const likedQuestion = (
    <div className="feedback-row" role="group" aria-label="Did you like it?">
      <span className="feedback-label">Did you like it?</span>
      <div className="feedback-choices">
        <button
          type="button"
          aria-label="Yes"
          aria-pressed={liked === true}
          onClick={() => toggleLiked(true)}
        >
          <IconThumbUp size={22} />
        </button>
        <button
          type="button"
          aria-label="No"
          aria-pressed={liked === false}
          onClick={() => toggleLiked(false)}
        >
          <IconThumbDown size={22} />
        </button>
      </div>
    </div>
  );

  const commentForm = (
    <form
      className="feedback-comment"
      onSubmit={(e) => {
        e.preventDefault();
        update({ comment: comment.trim() });
      }}
    >
      <input
        type="text"
        aria-label="Anything to add?"
        // On phones, nothing else says who sees it.
        placeholder={isPhone ? "Tell the setter…" : "Anything to add?"}
        maxLength={MAX_COMMENT}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <button type="submit" disabled={isSent}>
        {isSent && feedback.comment ? "Sent" : "Send"}
      </button>
    </form>
  );
  return (
    <section className="feedback" aria-label="Feedback">
      {!isPhone && (
        <>
          {difficultyQuestion}
          {likedQuestion}
        </>
      )}
      {isPhone && (
        <>
          <div
            className="feedback-tabs"
            role="tablist"
            aria-label="Feedback"
            ref={tabsRef}
            onKeyDown={onTabKeyDown}
          >
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`feedback-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="feedback-panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => goTo(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            id="feedback-panel"
            role="tabpanel"
            aria-labelledby={`feedback-tab-${tab}`}
          >
            {tab === "liked"
              ? likedQuestion
              : tab === "difficulty"
                ? difficultyQuestion
                : commentForm}
          </div>
        </>
      )}
      {!isPhone && hasStarted && commentForm}
      {(hasStarted || status !== "idle") && (
        <p
          className={classNames("quiet", {
            // The marked answers and "Sent" show as much, in less space.
            "visually-hidden": isPhone && status !== "failed",
          })}
          role="status"
        >
          {MESSAGES[status]}
        </p>
      )}
    </section>
  );
}
