import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  answerLetters,
  clueWords,
  spaceBefore,
  type Clue,
} from "../lambda/clue.mjs";
import {
  addLetters,
  MAX_MIX,
  shuffle,
  wordLetters,
  type MixLetter,
} from "./anagram";
import Condiment from "./Condiment";
import LetterKeyboard from "./LetterKeyboard";
import useMediaQuery from "./useMediaQuery";

type Props = {
  clue: Clue;
  mix: MixLetter[];
  setMix: Dispatch<SetStateAction<MixLetter[]>>;
};

function countText(count: number, needed: number): string {
  if (count === 0) {
    return `The answer has ${needed} letters.`;
  }
  const letters = `${count} of ${needed} letters.`;
  if (count === MAX_MIX) {
    return `${letters} No room for more.`;
  }
  return count > needed ? `${letters} Tap one to remove it.` : letters;
}

// Slides everything on the shelves from where it was to where it is now, with
// a hop and a tilt if it's being shuffled.
function useSlide(mix: MixLetter[]) {
  const shelves = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<number, { x: number; y: number }>());
  const isShuffling = useRef(false);

  useLayoutEffect(() => {
    const before = places.current;
    const hops = isShuffling.current;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    places.current = new Map();
    isShuffling.current = false;
    for (const item of shelves.current?.querySelectorAll("button") ?? []) {
      const id = Number(item.dataset.id);
      const to = { x: item.offsetLeft, y: item.offsetTop };
      const from = before.get(id);
      places.current.set(id, to);
      if (!from || isStill) {
        continue;
      }
      // It may still be on its way from the last shuffle.
      const moving = new DOMMatrix(getComputedStyle(item).transform);
      const x = from.x - to.x + moving.e;
      const y = from.y - to.y + moving.f;
      if (!hops && x === 0 && y === 0) {
        continue;
      }
      // Those going right pass behind, and those going left in front.
      const side = x <= 0 ? 1 : -1;
      const start = `translate(${x}px, ${y}px)`;
      item.animate(
        hops
          ? [
              { transform: start },
              {
                transform: `translate(${x * 0.6}px, ${y * 0.6 - 12 * side}px) rotate(${16 * side}deg)`,
              },
              {
                transform: `translate(${x * 0.2}px, ${y * 0.2 - 8 * side}px) rotate(${-12 * side}deg)`,
              },
              { transform: "none" },
            ]
          : [{ transform: start }, { transform: "none" }],
        { duration: hops ? 480 : 200, easing: "ease-in-out" },
      );
    }
  }, [mix]);

  return {
    shelves,
    hopNext: () => {
      isShuffling.current = true;
    },
  };
}

// Puts letters, from the clue's words or typed, on sauce bottles and pepper shakers,
// to shuffle. It knows nothing that the player doesn't, so it isn't a hint.
export default function AnagramHelper({ clue, mix, setMix }: Props) {
  const { shelves, hopNext } = useSlide(mix);
  const hasTouchScreen = useMediaQuery("(pointer: coarse)");
  // The on-screen keyboard takes the place of the words.
  const [isTyping, setIsTyping] = useState(false);
  const type = (letter: string) => setMix((mix) => addLetters(mix, letter));
  const erase = () => setMix((mix) => mix.slice(0, -1));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (e.key === "Backspace") {
        setMix((mix) => mix.slice(0, -1));
      } else if (/^[a-z]$/i.test(e.key)) {
        setMix((mix) => addLetters(mix, e.key));
      } else {
        return;
      }
      e.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setMix]);

  const rows = mix.length > 10 ? 2 : 1;
  const columns = Math.max(Math.ceil(mix.length / rows), 1);

  return (
    <div className="anagram">
      <h2>Anagram helper</h2>
      <div
        ref={shelves}
        className="anagram-shelves"
        role="group"
        aria-label="Letters"
        style={
          {
            "--rows": rows,
            "--columns": columns,
            // Two rows are smaller, to leave room for the keyboard.
            "--largest": rows > 1 ? "31px" : "48px",
          } as CSSProperties
        }
      >
        {mix.length === 0 && (
          <p className="anagram-empty">Tap words or type letters to mix up.</p>
        )}
        {mix.map(({ id, letter, kind }) => (
          <button
            key={id}
            type="button"
            data-id={id}
            aria-label={`Remove ${letter}`}
            onClick={() => setMix(mix.filter((item) => item.id !== id))}
          >
            <Condiment letter={letter} kind={kind} />
          </button>
        ))}
      </div>
      <p className="quiet" role="status">
        {countText(mix.length, answerLetters(clue.answer).length)}
      </p>
      <button
        type="button"
        className="main-button"
        disabled={mix.length < 2}
        onClick={() => {
          hopNext();
          setMix(shuffle(mix));
        }}
      >
        Shuffle
      </button>
      {hasTouchScreen && (
        <button
          type="button"
          className="anagram-switch"
          onClick={() => setIsTyping(!isTyping)}
        >
          {isTyping ? "Pick from the clue" : "Type letters"}
        </button>
      )}
      {isTyping ? (
        <LetterKeyboard name="anagram-keyboard" onType={type} onErase={erase} />
      ) : (
        <div
          className="anagram-words"
          role="group"
          aria-label="Words to mix up"
        >
          {clueWords(clue.clue).map((word, i) => {
            const isUsed = mix.some((item) => item.word === i);
            const count = wordLetters(word).length;
            return (
              <button
                key={i}
                type="button"
                className={spaceBefore(word) ? undefined : "joined"}
                aria-pressed={isUsed}
                disabled={
                  count === 0 || (!isUsed && mix.length + count > MAX_MIX)
                }
                onClick={() =>
                  setMix(
                    isUsed
                      ? mix.filter((item) => item.word !== i)
                      : addLetters(mix, word, i),
                  )
                }
              >
                {word}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
