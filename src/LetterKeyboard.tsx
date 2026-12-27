import Keyboard from "react-simple-keyboard";
import "react-simple-keyboard/build/css/index.css";

type Props = {
  // Unique on the page, for the library to tell keyboards apart.
  name: string;
  onType: (letter: string) => void;
  onErase: () => void;
};

// An on-screen keyboard with only what an answer needs.
export default function LetterKeyboard({ name, onType, onErase }: Props) {
  return (
    <Keyboard
      baseClass={name}
      // The second class, which cryptic.css styles, is the usual base class.
      theme="hg-theme-default react-simple-keyboard"
      layout={{
        default: [
          "Q W E R T Y U I O P",
          "A S D F G H J K L",
          "Z X C V B N M {bksp}",
        ],
      }}
      display={{ "{bksp}": "⌫" }}
      mergeDisplay
      onKeyPress={(key) => (key === "{bksp}" ? onErase() : onType(key))}
    />
  );
}
