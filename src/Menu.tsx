import {
  IconDeviceGamepad2,
  IconCalendarEvent,
  IconChevronRight,
  IconGridDots,
  IconQuote,
} from "@tabler/icons-react";
import Account from "./Account";
import type { Sync } from "./useSync";

type Props = {
  sync: Sync;
  onOpenArchive: () => void;
  // Missing when there's no punctuation to hide.
  punctuation?: { isHidden: boolean; onToggle: () => void };
};

// Everything that isn't needed while solving, in a dialog.
export default function Menu({ sync, onOpenArchive, punctuation }: Props) {
  return (
    <>
      <ul className="menu">
        <li>
          <button type="button" onClick={onOpenArchive}>
            <IconCalendarEvent size={22} aria-hidden="true" />
            <span>Past clues</span>
            <IconChevronRight size={20} aria-hidden="true" />
          </button>
        </li>
        {punctuation && (
          <li>
            <button type="button" onClick={punctuation.onToggle}>
              <IconQuote size={22} aria-hidden="true" />
              <span>
                {punctuation.isHidden ? "Show punctuation" : "Hide punctuation"}
              </span>
            </button>
          </li>
        )}
        <li>
          <a href="https://xword.jeremyy.dev">
            <IconGridDots size={22} aria-hidden="true" />
            <span>Xword SG</span>
            <IconChevronRight size={20} aria-hidden="true" />
          </a>
        </li>
        <li>
          <a href="https://jeremyy.dev">
            <IconDeviceGamepad2 size={22} aria-hidden="true" />
            <span>More games</span>
            <IconChevronRight size={20} aria-hidden="true" />
          </a>
        </li>
      </ul>
      <Account {...sync} />
    </>
  );
}
