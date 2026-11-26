import { partClass } from "./partClass";

const frame = "h-44 w-full";

export function SystemFigure({ active }: { active: string }) {
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <g data-part="hour" className={partClass(active, "hour")}>
        <path
          data-draw
          d="M24 28h64v32H24z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <text x="104" y="50" fill="currentColor" fontSize="13" fontWeight="600" className="tnum">
          1 h
        </text>
      </g>
      <g data-part="food" className={partClass(active, "food")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <path data-draw d="M24 80h16v16H24z" />
        <path data-draw d="M48 80h16v16H48z" />
        <path data-draw d="M72 80h16v16H72z" />
        <text x="104" y="93" fill="currentColor" stroke="none" fontSize="13">
          Before the day
        </text>
      </g>
      <g data-part="sleep" className={partClass(active, "sleep")}>
        <path
          data-draw
          d="M24 132h176"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text x="212" y="137" fill="currentColor" fontSize="13" fontWeight="600" className="tnum">
          8 h
        </text>
      </g>
    </svg>
  );
}
