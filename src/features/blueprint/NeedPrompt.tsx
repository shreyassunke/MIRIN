import { Link } from "react-router-dom";
import { chipClass } from "../../components/chip";
import { writeSetting, useSettingValue } from "../../lib/profile";
import { NEED_LABEL, NEED_ROUTE } from "./needs";
import {
  DAYS_KEY,
  DAY_OPTIONS,
  EQUIPMENT_KEY,
  EQUIPMENT_OPTIONS,
  INJURIES_KEY,
  TRAINING_AGE_KEY,
  TRAINING_AGE_OPTIONS,
  parseDays,
  parseEquipment,
  parseTrainingAge,
} from "./survey";
import type { NeedId } from "./types";

const choice =
  "min-h-11 px-3 text-[13px] transition-colors duration-150 motion-reduce:transition-none";

/**
 * A question the log cannot answer. Survey answers stay on this row.
 * Height, weight, tape, and gender go to the screen that already stores them.
 */
export function NeedPrompt({ need }: { need: NeedId }) {
  if (need === "training-age") return <TrainingAge />;
  if (need === "days") return <Days />;
  if (need === "equipment") return <EquipmentChoice />;
  if (need === "injuries") return <Injuries />;
  const route = NEED_ROUTE[need];
  if (!route) return null;
  return null;
}

export function NeedLink({
  need,
  className,
}: {
  need: NeedId;
  className: string;
}) {
  const route = NEED_ROUTE[need];
  if (!route) return <span className={className}>{NEED_LABEL[need]}</span>;
  return (
    <Link to={route} className={className}>
      {NEED_LABEL[need]}
    </Link>
  );
}

function TrainingAge() {
  const stored = useSettingValue(TRAINING_AGE_KEY);
  const current = parseTrainingAge(stored);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Training age">
      {TRAINING_AGE_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={current === option.id}
          className={`${chipClass(current === option.id)} ${choice}`}
          onClick={() => void writeSetting(TRAINING_AGE_KEY, option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Days() {
  const stored = useSettingValue(DAYS_KEY);
  const current = parseDays(stored);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Days a week">
      {DAY_OPTIONS.map((day) => (
        <button
          key={day}
          type="button"
          aria-pressed={current === day}
          className={`${chipClass(current === day)} ${choice}`}
          onClick={() => void writeSetting(DAYS_KEY, String(day))}
        >
          {day}
        </button>
      ))}
    </div>
  );
}

function EquipmentChoice() {
  const stored = useSettingValue(EQUIPMENT_KEY);
  const current = parseEquipment(stored);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Equipment">
      {EQUIPMENT_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={current === option.id}
          className={`${chipClass(current === option.id)} ${choice}`}
          onClick={() => void writeSetting(EQUIPMENT_KEY, option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Injuries() {
  const stored = useSettingValue(INJURIES_KEY);
  if (stored == null) return null;
  return (
    <input
      key={stored}
      aria-label="Lifts to avoid"
      placeholder="Optional"
      defaultValue={stored}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (next === stored) return;
        void writeSetting(INJURIES_KEY, next || null);
      }}
      className="w-full border-b border-hairline bg-transparent py-2 text-[15px] text-ink outline-none placeholder:text-muted"
    />
  );
}
