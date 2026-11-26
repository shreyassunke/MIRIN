import { partClass } from "./partClass";

const frame = "h-44 w-full";

export function TrainingFigure({ active }: { active: string }) {
  const days = [0, 1, 2, 3, 4, 5, 6];
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <g data-part="work" className={partClass(active, "work")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path data-draw d="M24 40h88" />
        <path data-draw d="M24 64h136" />
        <path data-draw d="M24 88h104" />
        <text x="176" y="44" fill="currentColor" stroke="none" fontSize="13">
          Muscle
        </text>
        <text x="176" y="68" fill="currentColor" stroke="none" fontSize="13">
          Function
        </text>
        <text x="176" y="92" fill="currentColor" stroke="none" fontSize="13">
          Endurance
        </text>
      </g>
      <g data-part="split" className={partClass(active, "split")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path data-draw d="M24 140h272" />
        {days.map((day) => {
          const x = 24 + day * 45.3;
          const session = day % 2 === 0 && day < 6;
          return <path key={day} data-draw d={`M${x} 140V${session ? 112 : 128}`} />;
        })}
      </g>
      {days.map((day) => {
        const x = 24 + day * 45.3;
        return (
          <text
            key={day}
            x={x}
            y="158"
            textAnchor="middle"
            fill="var(--color-muted)"
            fontSize="12"
            className="tnum"
          >
            {day + 1}
          </text>
        );
      })}
    </svg>
  );
}
