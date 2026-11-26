import type { DiagramId } from "../tree";

/** 16px line glyph. Sections differ by shape, never by hue. */
export function SectionMark({ id }: { id: DiagramId }) {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ink" aria-hidden="true">
      {id === "training" ? <TrainingMark /> : null}
      {id === "nutrition" ? <NutritionMark /> : null}
      {id === "recovery" ? <RecoveryMark /> : null}
      {id === "system" ? <SystemMark /> : null}
    </svg>
  );
}

function TrainingMark() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M3 4.5h10" />
      <path d="M3 8h7" />
      <path d="M3 11.5h10" />
    </g>
  );
}

function NutritionMark() {
  return (
    <circle cx="8" cy="8" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
  );
}

function RecoveryMark() {
  return (
    <path
      d="M3 10.5c1.6-4 3.2-4 5-4s3.4 0 5 4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  );
}

function SystemMark() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3v5" />
      <path d="M8 8 3.5 12.5" />
      <path d="M8 8l4.5 4.5" />
    </g>
  );
}
