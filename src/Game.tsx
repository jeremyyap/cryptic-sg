import { DailySwitch } from "@jeremyyap/shared/web/DailySwitch";
import { markSolvedToday } from "@jeremyyap/shared/web/solvedToday";
import { format, parseISO } from "date-fns";
import { useEffect, useEffectEvent, useState } from "react";
import {
  answerLetters,
  clueWords,
  enumeration,
  type Clue,
} from "../lambda/clue.mjs";
import useMediaQuery from "./useMediaQuery";
import { LoginLink } from "./Account";
import AnagramHelper from "./AnagramHelper";
import type { MixLetter } from "./anagram";
import AnswerTiles from "./AnswerTiles";
import ClueText from "./ClueText";
import Feedback from "./Feedback";
import HintCup from "./HintCup";
import LetterKeyboard from "./LetterKeyboard";
import Modal from "./Modal";
import { TutorialLinks, TutorialNext, TutorialText } from "./Tutorial";
import { HOW_TO_PLAY, type Tutorial } from "./tutorials";
import {
  hintCount,
  isNewPlayer,
  loadProgress,
  newProgress,
  saveProgress,
  saveTutorialDone,
  type Hints,
} from "./progress";
import { preloadOtherGame } from "./preloadOtherGame";
import { hasPunctuation } from "./punctuation";

type Props = {
  clue: Clue;
  // The editor's preview: nothing is saved or shared.
  preview?: boolean;
  hidePunctuation?: boolean;
  onTogglePunctuation?: () => void;
  // The clue is this tutorial's: it's explained, and its answer isn't saved.
  tutorial?: Tutorial;
};

const hintsText = (hints: Hints) => {
  const count = hintCount(hints);
  return count === 0
    ? "no hints"
    : `${count} ${count === 1 ? "hint" : "hints"}`;
};

const isLit = ({ clue, definitions }: Clue) =>
  definitions[0].length === clueWords(clue).length;

function defaultIndicatorNote({ definitions, indicators }: Clue): string {
  if (definitions.length === 2) {
    return "No indicators here. It's a double definition, and the second one is marked.";
  }
  if (definitions.length > 2) {
    return "No indicators here. It's a triple definition, and the other two are marked.";
  }
  return indicators.length === 0
    ? "This clue has no indicator words."
    : "The dotted words tell you what to do with the others.";
}

// Typing in the editor's fields, or behind a dialog, isn't for the tiles.
const isElsewhere = (target: EventTarget | null) =>
  document.querySelector("dialog[open]") !== null ||
  (target instanceof HTMLElement &&
    target.closest("input, textarea, select") !== null);

export default function Game({
  clue,
  preview = false,
  hidePunctuation = false,
  onTogglePunctuation,
  tutorial,
}: Props) {
  const isDaily = !preview && !tutorial;
  const solution = answerLetters(clue.answer);
  const [progress, setProgress] = useState(() => {
    if (isDaily) {
      return loadProgress(clue.date, clue.answer);
    }
    const blank = newProgress(clue.answer);
    // A tutorial starts with the marks showing, for its text to explain.
    return tutorial
      ? {
          ...blank,
          hints: { ...blank.hints, definition: true, indicators: true },
        }
      : blank;
  });
  const [loaded] = useState(progress);
  const { letters, hints, solved } = progress;
  const [selected, setSelected] = useState(() =>
    Math.max(letters.indexOf(""), 0),
  );
  // Waiting for the player to pick which letter to reveal.
  const [isPicking, setIsPicking] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [isWrong, setIsWrong] = useState(false);
  const [isMixing, setIsMixing] = useState(false);
  // Kept here so that closing the anagram helper doesn't clear it.
  const [mix, setMix] = useState<MixLetter[]>([]);
  const [notice, setNotice] = useState("");
  const hasTouchScreen = useMediaQuery("(pointer: coarse)");
  const isFull = letters.every(Boolean);
  const [isNew] = useState(isNewPlayer);

  useEffect(() => {
    // Only the player's changes. Saving what was just loaded could undo
    // progress that arrives from their account at the same moment.
    if (isDaily && progress !== loaded) {
      saveProgress(clue.date, progress);
    }
  }, [isDaily, clue.date, progress, loaded]);

  useEffect(() => {
    if (isDaily && solved) {
      markSolvedToday("cryptic", clue.date);
      void preloadOtherGame();
    }
  }, [isDaily, solved, clue.date]);

  const setLetter = (index: number, letter: string) => {
    setIsWrong(false);
    if (!hints.letters.includes(index)) {
      setProgress((progress) => ({
        ...progress,
        letters: progress.letters.map((l, i) => (i === index ? letter : l)),
      }));
    }
  };

  const move = (by: number) =>
    setSelected((at) => Math.min(Math.max(at + by, 0), solution.length - 1));

  // The nearest tile in a direction that hasn't been revealed, or the tile
  // next door if they all have.
  const nextTile = (from: number, by: 1 | -1) => {
    let next = from + by;
    while (hints.letters.includes(next)) {
      next += by;
    }
    return next in letters
      ? next
      : Math.min(Math.max(from + by, 0), letters.length - 1);
  };

  const type = (letter: string) => {
    // On a revealed tile, a different letter is meant for the next one.
    const index =
      hints.letters.includes(selected) && letter !== letters[selected]
        ? nextTile(selected, 1)
        : selected;
    setLetter(index, letter);
    setSelected(nextTile(index, 1));
  };

  // Clears the selected tile or, if there's nothing to clear, the one before.
  const erase = () => {
    if (letters[selected] && !hints.letters.includes(selected)) {
      setLetter(selected, "");
      return;
    }
    const previous = nextTile(selected, -1);
    setLetter(previous, "");
    setSelected(previous);
  };

  const check = () => {
    if (!isFull) {
      return;
    }
    if (letters.join("") === solution) {
      setProgress((progress) => ({ ...progress, solved: true }));
      if (tutorial) {
        saveTutorialDone(tutorial.id);
      }
      setIsPicking(false);
    } else {
      setIsWrong(true);
    }
  };

  const revealHint = (hint: Partial<Hints>) =>
    setProgress((progress) => ({
      ...progress,
      hints: { ...progress.hints, ...hint },
    }));

  const pick = (index: number) => {
    setSelected(index);
    // Picking a revealed letter again doesn't use up another hint.
    if (isPicking && !hints.letters.includes(index)) {
      setLetter(index, solution[index]);
      revealHint({ letters: [...hints.letters, index] });
      setIsPicking(false);
    }
  };

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (solved || e.ctrlKey || e.metaKey || e.altKey || isElsewhere(e.target)) {
      return;
    }
    const button = e.target instanceof Element && e.target.closest("button, a");
    if (e.key === "Escape") {
      setIsPicking(false);
      setIsNoteOpen(false);
    } else if (e.key === "ArrowLeft") {
      move(-1);
    } else if (e.key === "ArrowRight") {
      move(1);
    } else if (e.key === "Enter") {
      // A focused button or link, other than a tile, does its own thing.
      if (button && !button.classList.contains("tile")) {
        return;
      }
      if (isPicking) {
        pick(selected);
      } else {
        check();
      }
    } else if (e.key === "Backspace") {
      erase();
    } else if (/^[a-z]$/i.test(e.key)) {
      type(e.key.toUpperCase());
    } else {
      return;
    }
    e.preventDefault();
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  // The note covers the buttons above it, so a tap anywhere else closes it.
  useEffect(() => {
    if (!isNoteOpen) {
      return;
    }
    const listener = (e: PointerEvent) => {
      if (!(e.target instanceof Element && e.target.closest(".hint-blue"))) {
        setIsNoteOpen(false);
      }
    };
    document.addEventListener("pointerdown", listener);
    return () => document.removeEventListener("pointerdown", listener);
  }, [isNoteOpen]);

  const share = async () => {
    const squares = [
      hints.definition && "🟨",
      hints.indicators && "🟦",
      "🟥".repeat(hints.letters.length),
    ]
      .filter(Boolean)
      .join("");
    const text = [
      `Cryptic SG, ${format(parseISO(clue.date), "d MMM")}`,
      `“${clue.clue}” (${enumeration(clue.answer)})`,
      `Solved with ${hintsText(hints)} ${squares || "☕"}`,
    ].join("\n");
    const url = `${window.location.origin}/${clue.date}`;
    try {
      if (navigator.share && hasTouchScreen) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setNotice("Copied to clipboard");
      }
    } catch (e) {
      // Closing the share sheet isn't a failure.
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setNotice("Sharing didn't work. Copy the page's address instead.");
      }
    }
  };

  return (
    <>
      {tutorial && <TutorialLinks />}
      {isDaily && (
        // On phones, all of this is in the menu.
        <p className="quiet date wide-only">
          {format(parseISO(clue.date), "EEEE, d MMMM")}
          {hasPunctuation(clue.clue) && (
            <button type="button" onClick={onTogglePunctuation}>
              {hidePunctuation ? "Show punctuation" : "Hide punctuation"}
            </button>
          )}
        </p>
      )}
      <ClueText
        clue={clue}
        show={solved ? { definition: true, indicators: true } : hints}
        hidePunctuation={hidePunctuation}
      />
      <div className={isWrong ? "wrong" : undefined}>
        <AnswerTiles
          answer={clue.answer}
          letters={letters}
          selected={solved ? null : selected}
          revealed={hints.letters}
          onSelect={pick}
        />
      </div>

      {solved ? (
        <section className="solved" role="status">
          {tutorial && <h2>You got it!</h2>}
          {preview && <h2>Solved!</h2>}
          <p className="explanation">{clue.explanation}</p>
          {tutorial && <TutorialNext tutorial={tutorial} />}
          {isDaily && (
            <>
              <div className="result">
                <h2>
                  <span className="visually-hidden">Solved with </span>
                  {hintsText(hints)}
                </h2>
                <button type="button" className="main-button" onClick={share}>
                  Share
                </button>
              </div>
              <p className="quiet">
                {notice || (
                  <>
                    New clues at 8am. Until then, try{" "}
                    <a href="https://xword.jeremyy.dev">Xword SG</a>.
                  </>
                )}
              </p>
              <div className="wide-only">
                <LoginLink />
              </div>
              <Feedback date={clue.date} solve={{ hints: hintCount(hints) }} />
            </>
          )}
        </section>
      ) : (
        <>
          {(!tutorial || isFull) && (
            <div className="actions">
              <button
                type="button"
                className="main-button"
                disabled={!isFull}
                onClick={check}
              >
                Check
              </button>
              {!tutorial && (
                <button
                  type="button"
                  className="anagram-button"
                  onClick={() => setIsMixing(true)}
                >
                  Anagram helper
                </button>
              )}
            </div>
          )}
          {isMixing && (
            <Modal onHide={() => setIsMixing(false)}>
              <AnagramHelper clue={clue} mix={mix} setMix={setMix} />
            </Modal>
          )}
          <div className="message" role="status">
            {isWrong
              ? "Not quite. Try again."
              : tutorial
                ? !isFull && (
                    <TutorialText tutorial={tutorial} letters={letters} />
                  )
                : hints.definition && isLit(clue)
                  ? "The whole clue is the definition."
                  : isDaily &&
                    isNew && (
                      <a href={HOW_TO_PLAY}>New to cryptics? See how to play</a>
                    )}
          </div>
          <div className="hints" role="group" aria-label="Hints">
            <HintCup
              label="Definition"
              colour="yellow"
              used={hints.definition}
              onClick={() => revealHint({ definition: true })}
            />
            <HintCup
              label="Indicators"
              colour="blue"
              used={hints.indicators}
              // A tutorial's text already explains its indicators.
              note={
                tutorial
                  ? undefined
                  : clue.indicatorNote || defaultIndicatorNote(clue)
              }
              isNoteOpen={isNoteOpen}
              onClick={() => {
                revealHint({ indicators: true });
                setIsPicking(false);
                setIsNoteOpen(!isNoteOpen);
              }}
              onCloseNote={() => setIsNoteOpen(false)}
            />
            <HintCup
              label="One letter"
              colour="red"
              used={hints.letters.length === solution.length}
              pressed={isPicking}
              note="Pick a tile to reveal its letter."
              isNoteOpen={isPicking}
              onClick={() => {
                setIsNoteOpen(false);
                setIsPicking(!isPicking);
              }}
              onCloseNote={() => setIsPicking(false)}
            />
          </div>
          {hasTouchScreen && !preview && (
            <LetterKeyboard
              name="answer-keyboard"
              onType={type}
              onErase={erase}
            />
          )}
        </>
      )}
      {isDaily && solved && (
        <div className="daily-switch-bar">
          <DailySwitch current="cryptic" />
        </div>
      )}
    </>
  );
}
