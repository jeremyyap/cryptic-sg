type Props = { letter: string; kind: "sauce" | "pepper" };

// A letter on what's beside the half-boiled eggs: a bottle of dark soy sauce
// or a shaker of white pepper.
export default function Condiment({ letter, kind }: Props) {
  return (
    <svg className={kind} viewBox="0 0 40 76" aria-hidden="true">
      {kind === "sauce" ? (
        <>
          <path className="cap" d="M4 7 15 9V6q0-3 3-3h4q3 0 3 3v14H15V14Z" />
          <path
            className="body"
            d="M14 20H26V25Q37 31 37 42V68q0 6-6 6H9q-6 0-6-6V42Q3 31 14 25Z"
          />
          <rect className="label" x="3" y="39" width="34" height="27" />
        </>
      ) : (
        <>
          <path className="body" d="M7 26H33L36 68q0 6-6 6H10q-6 0-6-6Z" />
          <path className="cap" d="M5 28V21Q5 9 20 9T35 21V28Z" />
          <g className="holes">
            <circle cx="13" cy="18" r="1.8" />
            <circle cx="20" cy="15" r="1.8" />
            <circle cx="27" cy="18" r="1.8" />
          </g>
        </>
      )}
      <text x="20" y="61" textAnchor="middle">
        {letter}
      </text>
    </svg>
  );
}
