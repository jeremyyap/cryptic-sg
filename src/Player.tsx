import { useAuth0 } from "@auth0/auth0-react";
import { IconMenu2, IconQuestionMark } from "@tabler/icons-react";
import { format, parseISO } from "date-fns";
import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import type { Clue } from "../lambda/clue.mjs";
import { buttonColour, signColour, tilePath } from "../lambda/tiles.mjs";
import Modal from "./Modal";
import Archive from "./Archive";
import Game from "./Game";
import HowToPlay from "./HowToPlay";
import Menu from "./Menu";
import { countAccountChanges, onProgressChange } from "./progress";
import { hasPunctuation } from "./punctuation";
import { HOW_TO_PLAY, TUTORIALS, tutorialLink } from "./tutorials";
import useHash from "./useHash";
import useSync from "./useSync";

type State = { clue: Clue } | "loading" | "none" | "failed";

// The clue's date in the page's address, /yyyy-MM-dd.
const dateInAddress = () =>
  /^\/(\d{4}-\d{2}-\d{2})$/.exec(window.location.pathname)?.[1] ?? "latest";

// Auth0 sends players back to the home page with these in the address.
const isLoginReturn = () => {
  const params = new URLSearchParams(window.location.search);
  return params.has("state") && (params.has("code") || params.has("error"));
};

export default function Player() {
  const { isLoading } = useAuth0();
  // After a login, wait for the address of the clue that the player was on.
  return isLoading && isLoginReturn() ? null : <PlayerPage />;
}

function PlayerPage() {
  const sync = useSync();
  const [date, setDate] = useState(dateInAddress);
  const [state, setState] = useState<State>("loading");
  // The address had a date without a clue, so the latest one is showing.
  const [isDateUnknown, setIsDateUnknown] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  // The clue whose punctuation the player has hidden, by its date.
  const [unpunctuated, setUnpunctuated] = useState<string | null>(null);
  const [hash, setHash] = useHash();
  const tutorial = TUTORIALS.find((t) => tutorialLink(t) === hash);
  const isLearning = hash.startsWith(HOW_TO_PLAY);

  // The loading screen in index.html makes way for this one.
  useLayoutEffect(() => {
    document.getElementById("loading")?.remove();
  }, []);

  // The browser's Back and Forward buttons.
  useEffect(() => {
    const listener = () => {
      setIsDateUnknown(false);
      setDate(dateInAddress());
    };
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);

  useEffect(() => {
    // Cancelled if the date changes before it arrives.
    const controller = new AbortController();
    fetch(`/cryptics/${encodeURIComponent(date)}.json`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        // The site's bucket answers 403 for a file that isn't there.
        if (response.status === 403 || response.status === 404) {
          if (date === "latest") {
            setState("none");
            return;
          }
          // Show the latest clue instead, at its own address.
          window.history.replaceState({}, "", `/${window.location.hash}`);
          setIsDateUnknown(true);
          setDate("latest");
          return;
        }
        if (!response.ok) {
          throw new Error(`Loading the clue failed: ${response.status}`);
        }
        const clue: Clue = await response.json();
        setState({ clue });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState("failed");
        }
      });
    return () => controller.abort();
  }, [date]);

  const clue = typeof state === "object" ? state.clue : null;

  const hidePunctuation = clue !== null && clue.date === unpunctuated;
  const togglePunctuation = () =>
    setUnpunctuated(hidePunctuation ? null : (clue?.date ?? null));

  // Changes when the player's account has newer progress on this clue.
  const accountChanges = useSyncExternalStore(onProgressChange, () =>
    countAccountChanges(clue?.date ?? ""),
  );

  const open = (date: string) => {
    setIsArchiveOpen(false);
    setHash("");
    setIsDateUnknown(false);
    setDate(date);
    // The clue's own page (lambda/page.mjs), so its address can be
    // shared too. Back returns to what was showing, if that was different.
    if (clue?.date === date && !isLearning) {
      window.history.replaceState({}, "", `/${date}`);
    } else {
      window.history.pushState({}, "", `/${date}`);
    }
  };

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
          aria-label="Menu"
          onClick={() => setIsMenuOpen(true)}
        >
          <IconMenu2 size={24} />
        </button>
      </header>
      <main className="game">
        {isDateUnknown && clue && !isLearning && (
          <p className="message" role="status">
            There&rsquo;s no clue for that date. Here&rsquo;s the latest one.
          </p>
        )}
        {tutorial ? (
          <Game key={hash} clue={tutorial.clue} tutorial={tutorial} />
        ) : (
          isLearning && <HowToPlay />
        )}
        {clue && !isLearning && (
          <Game
            key={`${clue.date} ${accountChanges}`}
            clue={clue}
            hidePunctuation={hidePunctuation}
            onTogglePunctuation={togglePunctuation}
          />
        )}
        {state === "none" && !isLearning && (
          <div className="coming-soon">
            <h2>New clues start on 1 January at 8am</h2>
            <p>In the meantime, learn with the tutorial clues.</p>
            <a className="main-button" href={HOW_TO_PLAY}>
              Try the tutorials
            </a>
          </div>
        )}
        {state === "failed" && !isLearning && (
          <p className="message">
            The clue couldn&rsquo;t be loaded. Check your connection, then
            reload the page.
          </p>
        )}
      </main>
      {isMenuOpen && (
        <Modal onHide={() => setIsMenuOpen(false)}>
          <h2>
            {clue && !isLearning
              ? format(parseISO(clue.date), "EEEE, d MMMM")
              : "Menu"}
          </h2>
          <Menu
            sync={sync}
            onOpenArchive={() => {
              setIsMenuOpen(false);
              setIsArchiveOpen(true);
            }}
            punctuation={
              clue && !isLearning && hasPunctuation(clue.clue)
                ? {
                    isHidden: hidePunctuation,
                    onToggle: () => {
                      togglePunctuation();
                      setIsMenuOpen(false);
                    },
                  }
                : undefined
            }
          />
        </Modal>
      )}
      {isArchiveOpen && (
        <Modal onHide={() => setIsArchiveOpen(false)}>
          <h2>Past clues</h2>
          <Archive current={clue?.date} onSelect={open} />
        </Modal>
      )}
    </div>
  );
}
