import { db, type SetLog } from "../db/db";
import { workingSets } from "./exerciseMeta";
import { formatPercent } from "./quoteSeries";
import { recordHits } from "./records";
import { rotationNumber } from "./rotation";
import { toDisplay, type Unit } from "./units";
import { formatWeight, setVolume } from "./workout";

export interface ReceiptRecord {
  id: string;
  name: string;
  /** Estimated 1RM in canonical pounds. */
  estimateLb: number;
}

export interface ReceiptDraft {
  dayName: string;
  startedAt: string;
  finishedAt: string;
  /** Canonical pounds, working sets only. */
  volumeLb: number;
  /** Null when this day template has no earlier completed session. */
  priorVolumeLb: number | null;
  workingSets: number;
  /** 1-based pass through the split. Null when the split is empty. */
  rotation: number | null;
  records: ReceiptRecord[];
  unit: Unit;
  now?: Date;
}

export interface ReceiptRow {
  label: string;
  value: string;
}

export interface SessionReceipt {
  dayName: string;
  date: string;
  summary: string;
  rows: ReceiptRow[];
  records: { id: string; name: string; estimate: string }[];
}

/** Working-set volume, drops included. Warm-ups stay out of the receipt. */
export function sessionVolumeLb(logs: SetLog[]): number {
  return workingSets(logs).reduce((sum, log) => sum + setVolume(log), 0);
}

export function volumePercent(
  currentLb: number,
  priorLb: number | null,
): number | null {
  if (priorLb == null || !(priorLb > 0)) return null;
  return ((currentLb - priorLb) / priorLb) * 100;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 60_000) return "Under 1 min";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return minutes === 1 ? "1 min" : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hour = hours === 1 ? "1 h" : `${hours} h`;
  return rest === 0 ? hour : `${hour} ${rest} min`;
}

function durationMs(startedAt: string, finishedAt: string): number {
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}

function formatReceiptDate(iso: string, now: Date): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

function formatLoad(lb: number, unit: Unit): string {
  return `${formatWeight(Math.round(toDisplay(lb, unit)))} ${unit}`;
}

function volumePhrase(
  dayName: string,
  volumeText: string,
  percent: number | null,
): string {
  if (percent == null) return `Volume ${volumeText}`;
  if (Math.abs(percent) < 0.05) return `Volume unchanged against last ${dayName}`;
  return `Volume ${formatPercent(percent)} against last ${dayName}`;
}

/** The closed session, as facts. No praise. */
export function buildReceipt(draft: ReceiptDraft): SessionReceipt {
  const now = draft.now ?? new Date();
  const percent = volumePercent(draft.volumeLb, draft.priorVolumeLb);
  const volumeText = formatLoad(draft.volumeLb, draft.unit);
  const sets =
    draft.workingSets === 1
      ? "1 working set"
      : `${draft.workingSets} working sets`;
  const rows: ReceiptRow[] = [
    {
      label: "Duration",
      value: formatDuration(durationMs(draft.startedAt, draft.finishedAt)),
    },
    { label: "Working sets", value: String(draft.workingSets) },
    {
      label: "Volume",
      value:
        percent == null
          ? volumeText
          : Math.abs(percent) < 0.05
            ? `${volumeText} · unchanged`
            : `${volumeText} · ${formatPercent(percent)}`,
    },
  ];
  if (draft.rotation != null) {
    rows.push({ label: "Rotation", value: String(draft.rotation) });
  }
  return {
    dayName: draft.dayName,
    date: formatReceiptDate(draft.startedAt, now),
    summary: `${draft.dayName}. ${sets}. ${volumePhrase(draft.dayName, volumeText, percent)}.`,
    rows,
    records: draft.records.map((record) => ({
      id: record.id,
      name: record.name,
      estimate: formatLoad(record.estimateLb, draft.unit),
    })),
  };
}

/** Read the closed session and the last one of the same day. */
export async function loadSessionReceipt(args: {
  sessionId: string;
  dayName: string;
  finishedAt: string;
  unit: Unit;
}): Promise<SessionReceipt | null> {
  const session = await db.sessions.get(args.sessionId);
  if (!session) return null;
  const logs = await db.setLogs.where("sessionId").equals(session.id).toArray();
  const siblings = await db.sessions
    .where("dayTemplateId")
    .equals(session.dayTemplateId)
    .toArray();
  const priorSession = siblings
    .filter(
      (item) =>
        item.completed && item.id !== session.id && item.date < session.date,
    )
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const priorLogs = priorSession
    ? await db.setLogs.where("sessionId").equals(priorSession.id).toArray()
    : [];

  const exerciseIds = [...new Set(logs.map((log) => log.exerciseId))];
  const exercises = await db.exercises.bulkGet(exerciseIds);
  const byId = new Map(
    exerciseIds.map((id, index) => [id, exercises[index]] as const),
  );

  const records: ReceiptRecord[] = [];
  for (const exerciseId of exerciseIds) {
    const history = await db.setLogs.where("exerciseId").equals(exerciseId).toArray();
    const prior = history.filter((log) => log.sessionId !== session.id);
    const mine = logs.filter((log) => log.exerciseId === exerciseId);
    for (const hit of recordHits(mine, prior)) {
      const set = mine.find((log) => log.id === hit.id);
      const exercise = byId.get(exerciseId);
      records.push({
        id: hit.id,
        name: set?.variationLabel || exercise?.name || "Exercise",
        estimateLb: hit.estimateLb,
      });
    }
  }

  const split =
    (await db.splits.filter((item) => item.isActive).first()) ??
    (await db.splits.toCollection().first());

  return buildReceipt({
    dayName: args.dayName,
    startedAt: session.date,
    finishedAt: args.finishedAt,
    volumeLb: sessionVolumeLb(logs),
    priorVolumeLb: priorSession ? sessionVolumeLb(priorLogs) : null,
    workingSets: workingSets(logs).length,
    rotation: split ? rotationNumber(split, new Date(session.date)) : null,
    records,
    unit: args.unit,
  });
}
