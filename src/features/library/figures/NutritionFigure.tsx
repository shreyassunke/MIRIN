import { partClass } from "./partClass";

const frame = "h-44 w-full";

const MARKS = [
  { x: 48, label: "Protein" },
  { x: 116, label: "Carb" },
  { x: 184, label: "Fat" },
  { x: 252, label: "Fiber" },
];

export function NutritionFigure({ active }: { active: string }) {
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <g data-part="plate" className={partClass(active, "plate")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path data-draw d="M24 72h272" />
        {MARKS.map((mark) => (
          <path key={mark.label} data-draw d={`M${mark.x} 72V40`} />
        ))}
        {MARKS.map((mark) => (
          <text
            key={mark.label}
            x={mark.x}
            y="96"
            textAnchor="middle"
            fill="currentColor"
            stroke="none"
            fontSize="12"
          >
            {mark.label}
          </text>
        ))}
      </g>
      <g data-part="phase" className={partClass(active, "phase")}>
        <path
          data-draw
          d="M24 136h272"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text x="24" y="158" fill="currentColor" fontSize="12">
          Fall
        </text>
        <text x="160" y="158" textAnchor="middle" fill="currentColor" fontSize="12">
          Hold
        </text>
        <text x="296" y="158" textAnchor="end" fill="currentColor" fontSize="12">
          Rise
        </text>
      </g>
    </svg>
  );
}
