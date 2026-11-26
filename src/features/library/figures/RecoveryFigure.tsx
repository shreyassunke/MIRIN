import { partClass } from "./partClass";

const frame = "h-44 w-full";

export function RecoveryFigure({ active }: { active: string }) {
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <g
        data-part="between"
        className={partClass(active, "between")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path data-draw d="M40 36v28" />
        <path data-draw d="M40 50h88" />
        <path data-draw d="M200 50h80" />
        <path data-draw d="M280 36v28" />
        <text x="40" y="84" fill="currentColor" stroke="none" fontSize="12">
          Session
        </text>
        <text x="280" y="84" textAnchor="end" fill="currentColor" stroke="none" fontSize="12">
          Next
        </text>
      </g>
      <g data-part="hours" className={partClass(active, "hours")}>
        <path
          data-draw
          d="M40 124h168"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text x="40" y="148" fill="currentColor" fontSize="12" className="tnum">
          0
        </text>
        <text x="220" y="129" fill="currentColor" fontSize="13" fontWeight="600" className="tnum">
          8 h
        </text>
      </g>
    </svg>
  );
}
