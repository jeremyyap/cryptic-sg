import { IconCalendarEvent, IconQuestionMark } from "@tabler/icons-react";
import { format, parseISO } from "date-fns";
import { useEffect, useState, type CSSProperties } from "react";
import type { Clue } from "../lambda/clue.mjs";
import { buttonColour, signColour, tilePath } from "../lambda/tiles.mjs";
import Modal from "./Modal";
import Archive from "./Archive";
import Game from "./Game";
import Help from "./Help";
import { PRACTICE_CLUE } from "./practiceClue";
import { isNewPlayer, savePractised } from "./progress";

type State = { clue: Clue } | "loading" | "failed";

export default function Player() {
  const [date, setDate] = useState(
    () =>
      /^\/(\d{4}-\d{2}-\d{2})$/.exec(window.location.pathname)?.[1] ?? "latest",
  );
  const [state, setState] = useState<State>("loading");
  const [dialog, setDialog] = useState<"help" | "archive" | null>(null);

  const [isPractising, setIsPractising] = useState(false);
  const [isNew, setIsNew] = useState(isNewPlayer);

  const startPractice = () => {
    setDialog(null);
    setIsPractising(true);
    window.scrollTo(0, 0);
  };
  const endPractice = () => {
    savePractised();
    setIsNew(false);
    setIsPractising(false);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    // Cancelled if the date changes before it arrives.
    const controller = new AbortController();
    fetch(`/cryptics/${encodeURIComponent(date)}.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Loading the clue failed: ${response.status}`);
        }
        return response.json();
      })
      .then((clue: Clue) => setState({ clue }))
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }
        // An unknown date (or a bad link) shows the latest clue instead.
        if (date === "latest") {
          setState("failed");
        } else {
          setDate("latest");
        }
      });
    return () => controller.abort();
  }, [date]);

  const open = (date: string) => {
    setDialog(null);
    setIsPractising(false);
    setDate(date);
    // The clue's own page (lambda/page.mjs), so its address can be
    // shared too.
    window.history.replaceState({}, "", `/${date}`);
  };

  const clue = typeof state === "object" ? state.clue : null;
  // Until the clue arrives, today's tiles: a new day starts at 8am in
  // Singapore, which is midnight UTC.
  const tileDate = clue?.date ?? new Date().toISOString().slice(0, 10);

  return (
    <div
      className="page"
      style={{ "--tiles": `url("/${tilePath(tileDate)}")` } as CSSProperties}
    >
      <header className="header">
        <button
          type="button"
          className="round-button"
          data-colour={buttonColour(tileDate)}
          aria-label="How to play"
          onClick={() => setDialog("help")}
        >
          <IconQuestionMark size={24} />
        </button>
        <h1 className="sign" data-colour={signColour(tileDate)}>
          Cryptic SG
        </h1>
        <button
          type="button"
          className="round-button"
          data-colour={buttonColour(tileDate)}
          aria-label="Past clues"
          onClick={() => setDialog("archive")}
        >
          <IconCalendarEvent size={24} />
        </button>
      </header>
      <main className="game">
        {isPractising && (
          <Game clue={PRACTICE_CLUE} onPracticeDone={endPractice} />
        )}
        {clue && !isPractising && (
          <>
            <p className="quiet date">
              {format(parseISO(clue.date), "EEEE, d MMMM")}
            </p>
            <Game
              key={clue.date}
              clue={clue}
              onPractice={isNew ? startPractice : undefined}
            />
          </>
        )}
        {state === "failed" && !isPractising && (
          <p className="message">
            There&rsquo;s no clue here yet. New ones come out at 8am.
          </p>
        )}
      </main>
      {dialog === "help" && (
        <Modal onHide={() => setDialog(null)}>
          <Help onPractice={startPractice} />
        </Modal>
      )}
      {dialog === "archive" && (
        <Modal onHide={() => setDialog(null)}>
          <Archive current={clue?.date} onSelect={open} />
        </Modal>
      )}
    </div>
  );
}
