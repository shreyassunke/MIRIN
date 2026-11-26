import type { LibraryFigure as Figure } from "./types";

/**
 * Chalk instruments for four cited results. The line is the claim; the
 * caption under it is the same claim in words. Not a user's trend.
 */
export function LibraryFigure({ figure }: { figure: Figure }) {
  return (
    <figure className="mt-8">
      <div className="text-ink">{draw(figure.id)}</div>
      <figcaption className="mt-2 max-w-[65ch] text-[13px] leading-relaxed text-muted">
        {figure.caption}
      </figcaption>
    </figure>
  );
}

function draw(id: Figure["id"]) {
  if (id === "dose-steps") return <DoseSteps />;
  if (id === "protein-break") return <ProteinBreak />;
  if (id === "hours-awake") return <HoursAwake />;
  return <HabitCurve />;
}

const frame = "h-44 w-full";

function DoseSteps() {
  const bins = [
    { label: "<5", gain: 5.4 },
    { label: "5–9", gain: 6.6 },
    { label: "10+", gain: 9.8 },
  ];
  const max = 9.8;
  const base = 132;
  const top = 28;
  const points = bins.map((bin, i) => {
    const x = 56 + i * 104;
    const y = base - ((base - top) * bin.gain) / max;
    return { ...bin, x, y };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p) => (
        <g key={p.label}>
          <circle cx={p.x} cy={p.y} r="3" fill="currentColor" />
          <text
            x={p.x}
            y={p.y - 12}
            textAnchor="middle"
            fill="currentColor"
            fontSize="13"
            fontWeight="600"
            className="tnum"
          >
            {p.gain}%
          </text>
          <text
            x={p.x}
            y="156"
            textAnchor="middle"
            fill="var(--color-muted)"
            fontSize="12"
            className="tnum"
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function ProteinBreak() {
  // Schematic of the reported break, not the study scatter.
  const rise = "24,124 108,78 168,46";
  const flat = "168,46 296,46";
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <polyline
        points={`${rise} ${flat}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <line
        x1="168"
        y1="28"
        x2="168"
        y2="140"
        stroke="var(--color-muted)"
        strokeWidth="1"
      />
      <text x="168" y="20" textAnchor="middle" fill="var(--color-muted)" fontSize="12" className="tnum">
        1.62
      </text>
      <text x="24" y="156" fill="var(--color-muted)" fontSize="12" className="tnum">
        0.9
      </text>
      <text x="296" y="156" textAnchor="end" fill="var(--color-muted)" fontSize="12" className="tnum">
        2.4 g/kg
      </text>
    </svg>
  );
}

function HoursAwake() {
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <polyline
        points="32,40 288,124"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <text x="32" y="156" fill="var(--color-muted)" fontSize="12">
        0 h
      </text>
      <text x="288" y="156" textAnchor="end" fill="var(--color-muted)" fontSize="12" className="tnum">
        +8 h · −3.2%
      </text>
    </svg>
  );
}

function HabitCurve() {
  // 95% of the plateau at day 66, axis running out to the longest reported case.
  const days = 254;
  const tau = 66 / Math.log(20);
  const yAt = (day: number) => 132 - 96 * (1 - Math.exp(-day / tau));
  const xAt = (day: number) => 28 + (day / days) * 264;
  const pts: string[] = [];
  for (let i = 0; i <= 32; i++) {
    const day = (i / 32) * days;
    pts.push(`${xAt(day).toFixed(1)},${yAt(day).toFixed(1)}`);
  }
  const markX = xAt(66);
  const markY = yAt(66);
  return (
    <svg viewBox="0 0 320 168" className={frame} aria-hidden="true">
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={markX} cy={markY} r="3" fill="currentColor" />
      <text
        x={markX}
        y={markY - 12}
        textAnchor="middle"
        fill="currentColor"
        fontSize="13"
        fontWeight="600"
        className="tnum"
      >
        66
      </text>
      <text x="28" y="156" fill="var(--color-muted)" fontSize="12">
        day 1
      </text>
      <text x="292" y="156" textAnchor="end" fill="var(--color-muted)" fontSize="12" className="tnum">
        254
      </text>
    </svg>
  );
}
