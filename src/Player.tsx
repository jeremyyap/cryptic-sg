import { IconCalendarEvent, IconQuestionMark } from "@tabler/icons-react";
import { format, parseISO } from "date-fns";
import { useEffect, useState, type CSSProperties } from "react";
import type { Clue } from "../lambda/clue.mjs";
import { buttonColour, signColour, tilePath } from "../lambda/tiles.mjs";
import Modal from "./Modal";
import Archive from "./Archive";
import Game from "./Game";
import HowToPlay from "./HowToPlay";
import { HOW_TO_PLAY, TUTORIALS, tutorialLink } from "./tutorials";
import useHash from "./useHash";

type State = { clue: Clue } | "loading" | "failed";

export default function Player() {
  const [date, setDate] = useState(
    () =>
      /^\/(\d{4}-\d{2}-\d{2})$/.exec(window.location.pathname)?.[1] ?? "latest",
  );
  const [state, setState] = useState<State>("loading");
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [hash, setHash] = useHash();
  const tutorial = TUTORIALS.find((t) => tutorialLink(t) === hash);
  const isLearning = hash.startsWith(HOW_TO_PLAY);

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
    setIsArchiveOpen(false);
    setHash("");
    setDate(date);
    // The clue's own page (lambda/page.mjs), so its address can be
    // shared too.
    window.history.replaceState({}, "", date === "latest" ? "/" : `/${date}`);
    window.scrollTo(0, 0);
  };

  const openLatest = () => open("latest");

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
        <a
          className="round-button"
          data-colour={buttonColour(tileDate)}
          aria-label="How to play"
          href={HOW_TO_PLAY}
        >
          <IconQuestionMark size={24} />
        </a>
        <h1 className="sign" data-colour={signColour(tileDate)}>
          Cryptic SG
        </h1>
        <button
          type="button"
          className="round-button"
          data-colour={buttonColour(tileDate)}
          aria-label="Past clues"
          onClick={() => setIsArchiveOpen(true)}
        >
          <IconCalendarEvent size={24} />
        </button>
      </header>
      <main className="game">
        {tutorial ? (
          <Game
            key={hash}
            clue={tutorial.clue}
            tutorial={tutorial}
            onToday={openLatest}
          />
        ) : (
          isLearning && <HowToPlay onToday={openLatest} />
        )}
        {clue && !isLearning && (
          <>
            <p className="quiet date">
              {format(parseISO(clue.date), "EEEE, d MMMM")}
            </p>
            <Game key={clue.date} clue={clue} />
          </>
        )}
        {state === "failed" && !isLearning && (
          <p className="message">
            There&rsquo;s no clue here yet. New ones come out at 8am.
          </p>
        )}
      </main>
      {isArchiveOpen && (
        <Modal onHide={() => setIsArchiveOpen(false)}>
          <Archive current={clue?.date} onSelect={open} />
        </Modal>
      )}
    </div>
  );
}
