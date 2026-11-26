import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type MeasurementEntry, type NutritionLog } from "../db/db";
import {
  BODY_WEIGHT_FIELD_ID,
  DEFAULT_WEIGHT_LBS,
  saveMeasurement,
} from "../lib/body";
import { formatDayHeading, shortDate } from "../lib/history";
import {
  DEFAULT_CALORIES,
  DEFAULT_PROTEIN_G,
  saveMacroDay,
  todayMacroKey,
} from "../lib/macros";
import { useUnit } from "../lib/settings";
import { formatMeasure, toCanonical, toDisplay, type Unit } from "../lib/units";

interface DayRow {
  dateKey: string;
  weightLbs: number | null;
  proteinG: number | null;
  calories: number | null;
}

function mergeRecent(
  weights: MeasurementEntry[],
  macros: NutritionLog[],
  todayKey: string,
  limit = 21,
): DayRow[] {
  const byDate = new Map<string, DayRow>();
  for (const entry of weights) {
    byDate.set(entry.dateKey, {
      dateKey: entry.dateKey,
      weightLbs: entry.value,
      proteinG: null,
      calories: null,
    });
  }
  for (const log of macros) {
    const existing = byDate.get(log.id) ?? {
      dateKey: log.id,
      weightLbs: null,
      proteinG: null,
      calories: null,
    };
    existing.proteinG = log.proteinG;
    existing.calories = log.calories;
    byDate.set(log.id, existing);
  }
  return [...byDate.values()]
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .filter((row) => row.dateKey <= todayKey)
    .slice(0, limit);
}

function formatAmount(value: number) {
  return Number.isInteger(value)
    ? String(value)
    : String(parseFloat(value.toFixed(1)));
}

interface PlotPoint {
  dateKey: string;
  value: number;
}

/** UTC day index so the three traces share one horizontal scale. */
function dayOrdinal(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

const PLOT_H = 40;
const PLOT_PAD_X = 8;
const PLOT_PAD_Y = 8;

/**
 * Pixel coordinates for one lane. X is the shared calendar (today at the
 * trailing edge). Y is that series only, padded so a flat line sits mid-lane.
 */
function plotCoords(
  points: PlotPoint[],
  from: string,
  to: string,
  width: number,
  height: number,
): { x: number; y: number }[] {
  if (points.length === 0 || width <= 0) return [];
  const span = dayOrdinal(to) - dayOrdinal(from);
  let lo = Math.min(...points.map((point) => point.value));
  let hi = Math.max(...points.map((point) => point.value));
  if (!(hi > lo)) {
    lo -= 1;
    hi += 1;
  } else {
    const pad = (hi - lo) * 0.18;
    lo -= pad;
    hi += pad;
  }
  const innerW = Math.max(1, width - PLOT_PAD_X * 2);
  const innerH = Math.max(1, height - PLOT_PAD_Y * 2);
  return points.map((point) => {
    const t = dayOrdinal(point.dateKey);
    const x =
      span === 0
        ? width - PLOT_PAD_X
        : PLOT_PAD_X + ((t - dayOrdinal(from)) / span) * innerW;
    const y = PLOT_PAD_Y + (1 - (point.value - lo) / (hi - lo)) * innerH;
    return { x, y };
  });
}

function pointsOf(
  rows: DayRow[],
  pick: (row: DayRow) => number | null,
): PlotPoint[] {
  const points: PlotPoint[] = [];
  for (const row of rows) {
    const value = pick(row);
    if (value == null) continue;
    points.push({ dateKey: row.dateKey, value });
  }
  points.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return points;
}

function traceSummary(
  label: string,
  suffix: string,
  points: PlotPoint[],
  format: (value: number) => string,
) {
  if (points.length === 0) return `${label}, no readings yet`;
  const last = points[points.length - 1];
  const latest = `${format(last.value)} ${suffix} on ${shortDate(last.dateKey)}`;
  if (points.length === 1) return `${label}, ${latest}`;
  const first = points[0];
  return `${label}, ${format(first.value)} ${suffix} on ${shortDate(first.dateKey)} to ${latest}`;
}

function near(saved: number | null | undefined, current: number) {
  return saved != null && Math.abs(saved - current) < 0.001;
}

function parseDraft(text: string): number | null {
  const parsed = parseFloat(text.trim().replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Today's weight and macros, plus the ledger of what came before. */
export function LogDaily() {
  const todayKey = todayMacroKey();
  const [unit] = useUnit();
  const weightRef = useRef<HTMLInputElement>(null);
  const proteinRef = useRef<HTMLInputElement>(null);
  const caloriesRef = useRef<HTMLInputElement>(null);

  const data = useLiveQuery(async () => {
    const [allMacros, weightEntries] = await Promise.all([
      db.nutritionLogs.toArray(),
      db.measurementEntries
        .where("fieldId")
        .equals(BODY_WEIGHT_FIELD_ID)
        .toArray(),
    ]);
    const todayMacros = allMacros.find((log) => log.id === todayKey) ?? null;
    const previousMacros = allMacros
      .filter((log) => log.id < todayKey)
      .sort((a, b) => b.id.localeCompare(a.id))[0];
    const todayWeight =
      weightEntries.find((e) => e.dateKey === todayKey) ?? null;
    const previousWeight = weightEntries
      .filter((e) => e.dateKey < todayKey)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
    return {
      todayMacros,
      todayWeight,
      previousMacros,
      previousWeight,
      allMacros,
      weightEntries,
    };
  }, [todayKey]);

  const [weightLbs, setWeightLbs] = useState(DEFAULT_WEIGHT_LBS);
  const [protein, setProtein] = useState(DEFAULT_PROTEIN_G);
  const [calories, setCalories] = useState(DEFAULT_CALORIES);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHydrated(false);
  }, [todayKey]);

  useEffect(() => {
    if (!data || hydrated) return;
    const sourceWeight = data.todayWeight ?? data.previousWeight;
    setWeightLbs(sourceWeight?.value ?? DEFAULT_WEIGHT_LBS);
    const sourceMacros = data.todayMacros ?? data.previousMacros;
    if (sourceMacros) {
      setProtein(sourceMacros.proteinG);
      setCalories(sourceMacros.calories);
    }
    setHydrated(true);
  }, [data, hydrated]);

  const loggedToday = Boolean(data?.todayMacros || data?.todayWeight);
  const dirty =
    !near(data?.todayWeight?.value, weightLbs) ||
    !near(data?.todayMacros?.proteinG, protein) ||
    !near(data?.todayMacros?.calories, calories);
  const canSave = hydrated && (!loggedToday || dirty);
  const recent = data
    ? mergeRecent(data.weightEntries, data.allMacros, todayKey)
    : [];
  const from = recent.at(-1)?.dateKey ?? todayKey;
  const to = recent[0]?.dateKey ?? todayKey;
  const ready = data !== undefined;
  const weightPoints = pointsOf(recent, (row) =>
    row.weightLbs == null ? null : toDisplay(row.weightLbs, unit),
  );
  const proteinPoints = pointsOf(recent, (row) => row.proteinG);
  const caloriePoints = pointsOf(recent, (row) => row.calories);

  const save = async () => {
    setError(null);
    try {
      await Promise.all([
        saveMeasurement(BODY_WEIGHT_FIELD_ID, weightLbs, todayKey),
        saveMacroDay(todayKey, protein, calories),
      ]);
    } catch {
      setError("Couldn't save. Try again.");
    }
  };

  const actionLabel = !loggedToday ? "Log day" : dirty ? "Update" : "Logged";

  return (
    <div>
      <section className="mb-12" aria-labelledby="today-log">
        <h2 id="today-log" className="mb-3 text-[13px] font-medium text-muted">
          {formatDayHeading(todayKey)}
        </h2>

        <div className="grid w-full min-w-0 grid-cols-[max-content_minmax(0,1fr)_auto] items-center gap-x-3">
          <DayField
            key={unit}
            label="Weight"
            value={toDisplay(weightLbs, unit)}
            suffix={unit}
            fraction
            disabled={!hydrated}
            inputRef={weightRef}
            onChange={(next) => setWeightLbs(toCanonical(next, unit))}
            onEnter={() => proteinRef.current?.focus()}
            plot={
              <DayTrace
                label="Weight"
                suffix={unit}
                points={weightPoints}
                from={from}
                to={to}
                ready={ready}
                format={formatMeasure}
              />
            }
          />
          <DayField
            label="Protein"
            value={protein}
            suffix="g"
            disabled={!hydrated}
            inputRef={proteinRef}
            onChange={setProtein}
            onEnter={() => caloriesRef.current?.focus()}
            plot={
              <DayTrace
                label="Protein"
                suffix="g"
                points={proteinPoints}
                from={from}
                to={to}
                ready={ready}
                format={formatAmount}
              />
            }
          />
          <DayField
            label="Calories"
            value={calories}
            suffix="kcal"
            disabled={!hydrated}
            inputRef={caloriesRef}
            onChange={setCalories}
            plot={
              <DayTrace
                label="Calories"
                suffix="kcal"
                points={caloriePoints}
                from={from}
                to={to}
                ready={ready}
                format={formatAmount}
              />
            }
          />
          {ready && from !== to ? (
            <div className="col-start-2 flex justify-between px-2 pt-1 text-[11px] font-medium text-muted">
              <span className="tnum">{shortDate(from)}</span>
              <span className="tnum">{shortDate(to)}</span>
            </div>
          ) : null}
        </div>

        <p className="mt-3">
          <Link
            to="/library/daily-protein"
            className="text-[13px] font-medium text-muted transition-colors duration-150 ease-out-expo hover:text-ink"
          >
            Protein target
          </Link>
        </p>

        <button
          type="button"
          className={
            canSave
              ? "btn-primary mt-6 h-12 w-full rounded-pill text-[15px] font-semibold"
              : "mt-6 h-12 w-full rounded-pill text-[15px] font-semibold text-muted disabled:opacity-100"
          }
          onClick={() => void save()}
          disabled={!canSave}
        >
          {actionLabel}
        </button>
        {error ? (
          <p role="alert" className="mt-3 text-[13px] text-ink">
            {error}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="recent-log">
        <h2 id="recent-log" className="mb-3 text-[13px] font-medium text-muted">
          Recent
        </h2>
        {data === undefined ? (
          <p className="text-[15px] text-muted">Loading…</p>
        ) : recent.length === 0 ? (
          <p className="text-[15px] text-muted">Nothing logged yet.</p>
        ) : (
          <Ledger rows={recent} unit={unit} todayKey={todayKey} />
        )}
      </section>
    </div>
  );
}

function DayField({
  label,
  value,
  suffix,
  fraction = false,
  disabled,
  inputRef,
  onChange,
  onEnter,
  plot,
}: {
  label: string;
  value: number;
  suffix: string;
  fraction?: boolean;
  disabled?: boolean;
  inputRef: RefObject<HTMLInputElement>;
  onChange: (value: number) => void;
  onEnter?: () => void;
  plot?: ReactNode;
}) {
  const inputId = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const opened = useRef("");
  const cancel = useRef(false);

  const display = fraction ? formatMeasure(value) : formatAmount(value);
  const shown = editing ? draft : display;

  const commit = (text: string) => {
    setEditing(false);
    if (text.trim() === opened.current) return;
    const parsed = parseDraft(text);
    if (parsed === null) return;
    const next = fraction
      ? Math.round(Math.max(0, parsed) * 10) / 10
      : Math.max(0, Math.round(parsed));
    if (next !== value) onChange(next);
  };

  return (
    <label
      htmlFor={inputId}
      className={[
        "group col-span-3 grid min-h-14 w-full min-w-0 grid-cols-subgrid items-center rounded-md transition-colors duration-150 ease-out-expo focus-within:bg-wash",
        disabled ? "cursor-default" : "cursor-text",
      ].join(" ")}
    >
      <span className="whitespace-nowrap text-[13px] font-medium text-muted transition-colors duration-150 ease-out-expo group-focus-within:text-ink">
        {label}
      </span>
      {plot}
      <span className="inline-flex items-baseline justify-end">
        <input
          ref={inputRef}
          id={inputId}
          data-field={label.toLowerCase()}
          type="text"
          inputMode={fraction ? "decimal" : "numeric"}
          enterKeyHint={onEnter ? "next" : "done"}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={disabled}
          aria-label={`${label} (${suffix})`}
          value={shown}
          onFocus={() => {
            opened.current = display;
            setDraft(display);
            setEditing(true);
            requestAnimationFrame(() => inputRef.current?.select());
          }}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={(event) => {
            if (cancel.current) {
              cancel.current = false;
              setEditing(false);
              return;
            }
            commit(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(event.currentTarget.value);
              if (onEnter) onEnter();
              else event.currentTarget.blur();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              cancel.current = true;
              setDraft(opened.current);
              setEditing(false);
              event.currentTarget.blur();
            }
          }}
          className="numeral tnum min-w-[6ch] text-right text-xl font-semibold tracking-tight text-ink disabled:opacity-100"
        />
        <span className="w-11 shrink-0 pl-2 text-left text-[13px] font-medium text-muted">
          {suffix}
        </span>
      </span>
    </label>
  );
}

/** One chalk lane. Drawn in pixels so the stroke stays 1.5px. */
function DayTrace({
  label,
  suffix,
  points,
  from,
  to,
  ready,
  format,
}: {
  label: string;
  suffix: string;
  points: PlotPoint[];
  from: string;
  to: string;
  ready: boolean;
  format: (value: number) => string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const apply = () => setWidth(el.clientWidth);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const coords = plotCoords(points, from, to, width, PLOT_H);
  const line =
    coords.length >= 2
      ? coords
          .map(
            (point, index) =>
              `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
          )
          .join(" ")
      : null;

  return (
    <div
      ref={hostRef}
      className="h-10 w-full min-w-0 text-accent transition-colors duration-150 ease-out-expo group-focus-within:text-ink"
      role="img"
      aria-label={ready ? traceSummary(label, suffix, points, format) : `${label} trend`}
    >
      {width > 0 ? (
        <svg
          viewBox={`0 0 ${width} ${PLOT_H}`}
          preserveAspectRatio="none"
          className="block h-full w-full"
          aria-hidden="true"
        >
          {ready && points.length === 0 ? (
            <line
              x1={PLOT_PAD_X}
              y1={PLOT_H / 2}
              x2={Math.max(PLOT_PAD_X, width - PLOT_PAD_X)}
              y2={PLOT_H / 2}
              stroke="var(--color-hairline)"
              strokeWidth="1"
            />
          ) : null}
          {line ? (
            <path
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {(coords.length > 6 ? coords.slice(-1) : coords).map((point) => (
            <circle
              key={`${point.x}-${point.y}`}
              cx={point.x}
              cy={point.y}
              r="2.75"
              fill="currentColor"
            />
          ))}
        </svg>
      ) : null}
    </div>
  );
}

function Ledger({
  rows,
  unit,
  todayKey,
}: {
  rows: DayRow[];
  unit: Unit;
  todayKey: string;
}) {
  const num = (missing: boolean) =>
    [
      "tnum w-[4.5rem] py-3 pl-3 text-right text-[15px] tracking-tight",
      missing ? "font-medium text-muted" : "font-semibold text-ink",
    ].join(" ");
  const head = "w-[4.5rem] py-2 pl-3 text-right text-[13px] font-medium";

  return (
    <table className="w-full border-collapse border-y border-hairline">
      <caption className="sr-only">Recent days</caption>
      <thead>
        <tr className="border-b border-hairline text-muted">
          <th scope="col" className="py-2 pr-3 text-left font-medium">
            <span className="sr-only">Day</span>
          </th>
          <th scope="col" className={head}>
            {unit}
          </th>
          <th scope="col" className={head}>
            g
          </th>
          <th scope="col" className={head}>
            kcal
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.dateKey}
            className="border-b border-hairline last:border-0"
          >
            <th
              scope="row"
              className="py-3 pr-3 text-left text-[15px] font-medium text-ink"
            >
              {row.dateKey === todayKey ? "Today" : shortDate(row.dateKey)}
            </th>
            <td className={num(row.weightLbs == null)}>
              {row.weightLbs == null
                ? "—"
                : formatMeasure(toDisplay(row.weightLbs, unit))}
            </td>
            <td className={num(row.proteinG == null)}>
              {row.proteinG == null ? "—" : formatAmount(row.proteinG)}
            </td>
            <td className={num(row.calories == null)}>
              {row.calories == null ? "—" : formatAmount(row.calories)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
