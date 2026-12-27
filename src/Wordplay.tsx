const KINDS = [
  ["Mixed up", "Rearrange the letters.", "blur, terribly, renovated"],
  ["Hidden", "Read it across the words.", "in, some, part of"],
  ["One inside another", "Put a word in a word.", "holding, around"],
  ["Cut", "Drop a letter or two.", "headless, endless"],
  ["Backwards", "Read it from right to left.", "back, returning"],
  ["Joined up", "Put the parts side by side.", "often no such words"],
  ["Two meanings", "Both halves define the answer.", "never any such words"],
] as const;

// The kinds of wordplay, with typical indicators for each.
export default function Wordplay() {
  return (
    <dl className="wordplay">
      {KINDS.map(([name, meaning, indicators]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            {meaning} <span className="wordplay-words">{indicators}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
