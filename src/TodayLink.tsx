type Props = {
  className?: string;
  // Loads the latest clue without loading the whole page again.
  onToday: () => void;
};

export default function TodayLink({ className, onToday }: Props) {
  return (
    <a
      className={className}
      href="/"
      onClick={(e) => {
        // Leave opening it in a new tab to the browser.
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault();
          onToday();
        }
      }}
    >
      Back to today&rsquo;s puzzle
    </a>
  );
}
