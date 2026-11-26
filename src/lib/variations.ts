import type { Exercise } from "../db/db";
import {
  equipmentForExercise,
  equipmentLabel,
  inputMethodForEquipment,
  isLatPulldownMachine,
} from "./library";
import {
  defaultLaterality,
  loadSharing,
  type Laterality,
  type LoadSharing,
} from "./laterality";
import {
  DEFAULT_BAR,
  MANUAL_STEP,
  decomposePlates,
  nearestDumbbell,
  round2,
  toCanonical,
  toDisplay,
  type InputMethod,
  type Unit,
} from "./units";

/**
 * A way to do the programmed lift today. The day template keeps the
 * original exercise; this only changes the instrument in front of the lifter.
 * `label` is the stage title for this row.
 */
export interface VariationChoice {
  id: string;
  label: string;
  equipment: string;
  laterality: Laterality;
  mode: InputMethod;
}

/** The movement named in the model menu. Independent of the implement. */
export interface MovementOption {
  id: string;
  label: string;
}

type ImplementId =
  | "machine"
  | "machine-unilateral"
  | "cable"
  | "cable-unilateral"
  | "dumbbell"
  | "dumbbell-unilateral"
  | "barbell"
  | "bodyweight";

type LibraryExercise = {
  id: string;
  name: string;
  equipment?: string;
  isCustom?: boolean;
  muscleGroup?: string;
};

interface MovementDef {
  id: string;
  /** Dropdown copy, sentence case. */
  label: string;
  /**
   * Canonical stem for a substitute. Null rewrites the exercise name so
   * "Incline DB Press" on a cable stays "Incline Cable Press".
   */
  stem: string | null;
  implements: readonly ImplementId[];
  /** Spoken labels that are not "{implement} {stem}". */
  labels?: Partial<Record<ImplementId, string>>;
  machine?: string;
}

const IMPLEMENTS: Record<ImplementId, Omit<VariationChoice, "label">> = {
  machine: { id: "machine", equipment: "machine", laterality: "bilateral", mode: "manual" },
  "machine-unilateral": {
    id: "machine-unilateral",
    equipment: "machine",
    laterality: "unilateral",
    mode: "manual",
  },
  cable: { id: "cable", equipment: "cable", laterality: "bilateral", mode: "manual" },
  "cable-unilateral": {
    id: "cable-unilateral",
    equipment: "cable",
    laterality: "unilateral",
    mode: "manual",
  },
  dumbbell: { id: "dumbbell", equipment: "dumbbell", laterality: "bilateral", mode: "dumbbell" },
  "dumbbell-unilateral": {
    id: "dumbbell-unilateral",
    equipment: "dumbbell",
    laterality: "unilateral",
    mode: "dumbbell",
  },
  barbell: { id: "barbell", equipment: "barbell", laterality: "bilateral", mode: "barbell" },
  bodyweight: { id: "bodyweight", equipment: "bodyweight", laterality: "bilateral", mode: "manual" },
};

const GENERIC_IDS: readonly ImplementId[] = [
  "machine",
  "cable",
  "cable-unilateral",
  "dumbbell",
  "dumbbell-unilateral",
  "barbell",
  "bodyweight",
];

const PRESS_IDS: readonly ImplementId[] = [
  "machine",
  "cable",
  "cable-unilateral",
  "dumbbell",
  "dumbbell-unilateral",
  "barbell",
];

const RAISE_IDS: readonly ImplementId[] = [
  "machine",
  "cable",
  "cable-unilateral",
  "dumbbell",
  "dumbbell-unilateral",
];

const MOVEMENTS: readonly MovementDef[] = [
  {
    id: "shoulder-press",
    label: "Shoulder press",
    stem: "Shoulder Press",
    machine: "shoulder-press",
    implements: PRESS_IDS,
  },
  {
    id: "lateral-raise",
    label: "Lateral raise",
    stem: "Lateral Raise",
    machine: "lateral-raise",
    implements: RAISE_IDS,
  },
  {
    id: "chest-press",
    label: "Chest press",
    stem: null,
    machine: "chest-press",
    implements: PRESS_IDS,
  },
  {
    id: "lat-pulldown",
    label: "Lat pulldown",
    stem: null,
    machine: "lat-pulldown",
    implements: [
      "machine",
      "machine-unilateral",
      "cable",
      "cable-unilateral",
      "bodyweight",
      "dumbbell",
      "barbell",
    ],
    labels: {
      machine: "Lat pulldown",
      "machine-unilateral": "One-arm lat pulldown",
      cable: "Cable pulldown",
      "cable-unilateral": "One-arm cable pulldown",
      bodyweight: "Pull-up",
      dumbbell: "Dumbbell lat pulldown",
      barbell: "Barbell lat pulldown",
    },
  },
];

const MOVEMENT_BY_ID = new Map(MOVEMENTS.map((movement) => [movement.id, movement]));

function movementFromId(id: string | null | undefined): MovementDef | null {
  if (!id) return null;
  return MOVEMENT_BY_ID.get(id) ?? null;
}

function exerciseText(exercise: LibraryExercise): string {
  return `${exercise.id} ${exercise.name}`.toLowerCase();
}

function isChestPress(exercise: LibraryExercise): boolean {
  const text = exerciseText(exercise);
  if (/\bleg press\b|\bshoulder\b|\boverhead\b|\bmilitary\b|\btricep\b|\bclose[- ]grip\b/.test(text)) {
    return false;
  }
  if (/\b(bench|chest)\s*press\b/.test(text)) return true;
  if (/\b(incline|decline|flat)\b/.test(text) && /\bpress\b/.test(text)) return true;
  const muscle = exercise.muscleGroup?.toLowerCase();
  return muscle === "chest" && /\bpress\b/.test(text);
}

/** The movement the programmed name already is, when it names one. */
function inferMovement(exercise: LibraryExercise): MovementDef | null {
  const text = exerciseText(exercise);
  if (isLatPulldownMachine(exercise)) return movementFromId("lat-pulldown");
  if (/lateral[-\s]?raises?/.test(text) && !/\b(rear|lying|bent)\b/.test(text)) {
    return movementFromId("lateral-raise");
  }
  if (/shoulder press|military[^a-z]{0,4}press|overhead press/.test(text)) {
    return movementFromId("shoulder-press");
  }
  if (isChestPress(exercise)) return movementFromId("chest-press");
  return null;
}

function offeredMovements(exercise: LibraryExercise): MovementDef[] {
  const named = inferMovement(exercise);
  if (named) return [named];
  const text = exerciseText(exercise);
  if (/rear[-\s]?delt|reverse\s*fly|face\s*pull|bent.?over\s*lateral/.test(text)) return [];
  const muscle = exercise.muscleGroup?.toLowerCase();
  if (muscle === "shoulders" || muscle === "shoulder") {
    return [movementFromId("shoulder-press")!, movementFromId("lateral-raise")!];
  }
  return [];
}

/**
 * Movements the model menu can name. A lift that already says which one
 * it is offers only that movement. An unnamed shoulders lift offers
 * shoulder press and lateral raise. A saved station is included even
 * when the name would not have listed it.
 */
export function movementsFor(
  exercise: LibraryExercise,
  station?: string | null,
): MovementOption[] {
  const offered = offeredMovements(exercise);
  const picked = movementFromId(station);
  if (picked && !offered.some((movement) => movement.id === picked.id)) {
    return [{ id: picked.id, label: picked.label }, ...offered.map(toOption)];
  }
  return offered.map(toOption);
}

function toOption(movement: MovementDef): MovementOption {
  return { id: movement.id, label: movement.label };
}

/**
 * The movement on stage. An explicit station wins. Otherwise the name,
 * when the name picks out one movement.
 */
function movementForDraft(
  exercise: LibraryExercise,
  station?: string | null,
): MovementDef | null {
  const picked = movementFromId(station);
  if (picked) return picked;
  return inferMovement(exercise);
}

function choicesFor(
  exercise: LibraryExercise,
  movement: MovementDef | null,
): VariationChoice[] {
  const ids = movement?.implements ?? GENERIC_IDS;
  return ids.map((id) => {
    const choice: VariationChoice = { ...IMPLEMENTS[id], label: "" };
    choice.label = spokenTitle(exercise, movement, choice);
    return choice;
  });
}

/**
 * Implements for the movement on stage. Pass a movement id to list one
 * movement's rows. Omit it and a named lift uses its own movement; an
 * unnamed lift keeps the generic implements, labeled as the title.
 */
export function variationsFor(
  exercise: LibraryExercise,
  movementId?: string | null,
): VariationChoice[] {
  const movement = movementId
    ? (movementFromId(movementId) ?? inferMovement(exercise))
    : inferMovement(exercise);
  return choicesFor(exercise, movement);
}

export function variationById(
  exercise: LibraryExercise,
  id: string | null | undefined,
  station?: string | null,
): VariationChoice | null {
  if (!id) return null;
  const movement = movementForDraft(exercise, station);
  const found = choicesFor(exercise, movement).find((choice) => choice.id === id);
  if (found) return found;
  const base = (IMPLEMENTS as Record<string, Omit<VariationChoice, "label">>)[id];
  if (!base) return null;
  const choice: VariationChoice = { ...base, label: "" };
  choice.label = spokenTitle(exercise, movement, choice);
  return choice;
}

/**
 * The programmed station. A kettlebell or band that the list does not name
 * still has a choice, so converting back to it has a from-side.
 */
export function nativeVariation(exercise: LibraryExercise): VariationChoice {
  const equipment = equipmentForExercise(exercise as Exercise);
  const laterality = defaultLaterality(exercise.name);
  const list = variationsFor(exercise);
  return (
    list.find((choice) => choice.equipment === equipment && choice.laterality === laterality) ??
    list.find((choice) => choice.equipment === equipment) ?? {
      id: `native:${equipment}:${laterality}`,
      label: equipmentLabel(equipment),
      equipment,
      laterality,
      mode: inputMethodForEquipment(equipment),
    }
  );
}

type DraftSide = {
  variationId: string | null;
  mode: InputMethod;
  laterality: Laterality;
  station?: string | null;
};

/** Which row is checked. Null when the stage is on an implement the list does not name. */
export function currentVariationId(
  exercise: LibraryExercise,
  draft: DraftSide,
): string | null {
  if (draft.variationId) return draft.variationId;
  const equipment = equipmentForExercise(exercise as Exercise);
  const natural = inputMethodForEquipment(equipment);
  const movement = movementForDraft(exercise, draft.station);
  const list = choicesFor(exercise, movement);
  if (draft.mode !== natural) {
    return (
      list.find((choice) => choice.mode === draft.mode && choice.laterality === draft.laterality)?.id ??
      null
    );
  }
  return (
    list.find((choice) => choice.equipment === equipment && choice.laterality === draft.laterality)?.id ??
    null
  );
}

const IMPLEMENT_SOURCE =
  "\\b(barbells?|dumbbells?|dbs?|cables?|machines?|bodyweight|kettlebells?|kbs?)\\b";

function implementPattern() {
  return new RegExp(IMPLEMENT_SOURCE, "gi");
}

/** What a lifter calls the station, when that station is the thing on stage. */
const STATION_TITLE: Record<string, string> = {
  "chest-press": "Chest Press",
  "pec-deck": "Pec Deck",
  "seated-dip": "Dip",
  "lat-pulldown": "Lat Pulldown",
  "seated-row": "Seated Row",
  "t-bar-row": "T-Bar Row",
  "shoulder-press": "Shoulder Press",
  "lateral-raise": "Lateral Raise",
  preacher: "Preacher Curl",
  "leg-extension": "Leg Extension",
  "leg-curl": "Leg Curl",
  "leg-press": "Leg Press",
  "calf-raise": "Calf Raise",
  "inner-thigh": "Inner Thigh",
  "outer-thigh": "Outer Thigh",
};

function implementWord(choice: VariationChoice): string | null {
  switch (choice.equipment) {
    case "barbell":
      return "Barbell";
    case "dumbbell":
      return "Dumbbell";
    case "cable":
      return "Cable";
    case "machine":
      return "Machine";
    case "kettlebell":
      return "Kettlebell";
    default:
      return null;
  }
}

function cased(token: string, word: string): string {
  return token[0] === token[0].toUpperCase() ? word : word.toLowerCase();
}

function rewriteImplement(name: string, word: string | null): string {
  if (!new RegExp(IMPLEMENT_SOURCE, "i").test(name)) {
    return word ? `${word} ${name}` : name;
  }
  if (!word) {
    return name
      .replace(implementPattern(), "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  return name.replace(implementPattern(), (token) => cased(token, word));
}

function withOneArm(title: string, laterality: Laterality): string {
  if (laterality !== "unilateral") return title;
  if (/one[- ]arm|single[- ]arm|one side/i.test(title)) return title;
  return `One-arm ${title}`;
}

function angleOf(name: string): "Incline" | "Decline" | "" {
  if (/\bincline\b/i.test(name)) return "Incline";
  if (/\bdecline\b/i.test(name)) return "Decline";
  return "";
}

function titledStation(name: string, station: string | null | undefined): string | null {
  if (!station) return null;
  const base = STATION_TITLE[station];
  if (!base) return null;
  const angle = angleOf(name);
  if (!angle || new RegExp(`\\b${angle}\\b`, "i").test(base)) return base;
  if (!/press/i.test(base)) return base;
  return `${angle} ${base}`;
}

function composeRewrite(name: string, choice: VariationChoice): string {
  if (choice.equipment === "bodyweight") {
    const stripped = rewriteImplement(name, null);
    if (!stripped || stripped.toLowerCase() === "bodyweight") return "Bodyweight";
    return `Bodyweight ${stripped}`;
  }
  return rewriteImplement(name, implementWord(choice));
}

/** "{Implement} {stem}", with incline or decline kept in front. */
function prefixImplement(stem: string, choice: VariationChoice, exerciseName: string): string {
  const word =
    choice.equipment === "machine" || choice.equipment === "bodyweight"
      ? null
      : implementWord(choice);
  const body = word ? `${word} ${stem}` : stem;
  const angle = angleOf(exerciseName);
  if (!angle || new RegExp(`\\b${angle}\\b`, "i").test(body)) return body;
  return `${angle} ${body}`;
}

function isProgrammedChoice(
  exercise: LibraryExercise,
  movement: MovementDef | null,
  choice: VariationChoice,
): boolean {
  const inferred = inferMovement(exercise);
  if ((inferred?.id ?? null) !== (movement?.id ?? null)) return false;
  const equipment = equipmentForExercise(exercise as Exercise);
  return (
    choice.equipment === equipment && choice.laterality === defaultLaterality(exercise.name)
  );
}

/**
 * The row label and the stage title. The programmed lift keeps its stored
 * name. Every other row is the name that picking it will show.
 */
function spokenTitle(
  exercise: LibraryExercise,
  movement: MovementDef | null,
  choice: VariationChoice,
): string {
  if (isProgrammedChoice(exercise, movement, choice)) return exercise.name;
  const alias = movement?.labels?.[choice.id as ImplementId];
  if (alias) return alias;
  if (
    movement?.machine &&
    choice.equipment === "machine" &&
    choice.laterality === "bilateral"
  ) {
    const station = titledStation(exercise.name, movement.machine);
    if (station) return station;
  }
  if (movement?.stem) {
    return withOneArm(prefixImplement(movement.stem, choice, exercise.name), choice.laterality);
  }
  return withOneArm(composeRewrite(exercise.name, choice), choice.laterality);
}

/**
 * The name above the instrument. Same string as the menu row for the
 * implement on stage.
 */
export function variationTitle(exercise: LibraryExercise, draft: DraftSide): string {
  const movement = movementForDraft(exercise, draft.station);
  const choice = choiceForDraft(exercise, draft);
  return spokenTitle(exercise, movement, choice);
}

/** The implement the stage is on right now, programmed or substitute. */
export function choiceForDraft(exercise: LibraryExercise, draft: DraftSide): VariationChoice {
  const station = draft.station;
  return (
    variationById(exercise, draft.variationId, station) ??
    variationById(exercise, currentVariationId(exercise, draft), station) ??
    nativeVariation(exercise)
  );
}

function sharingOf(choice: VariationChoice): LoadSharing {
  return loadSharing(choice.mode, choice.equipment);
}

function snapExternal(weight: number, choice: VariationChoice, unit: Unit): number {
  if (choice.mode === "dumbbell") return nearestDumbbell(Math.max(0, weight), unit);
  if (choice.mode === "barbell") return round2(Math.max(0, weight));
  const step = MANUAL_STEP[unit];
  return round2(Math.max(0, Math.round(weight / step) * step));
}

/**
 * Shared stack ↔ per hand is half or double. Bodyweight clears the load.
 * Coming back from bodyweight uses the load that was on the station before.
 */
export function convertLoadForVariation(
  weight: number,
  from: VariationChoice,
  to: VariationChoice,
  unit: Unit,
  heldDisplay: number,
): number {
  if (to.equipment === "bodyweight") return 0;
  const source = from.equipment === "bodyweight" ? heldDisplay : weight;
  if (source <= 0) return 0;
  const fromSharing = sharingOf(from);
  const toSharing = sharingOf(to);
  let next = source;
  if (fromSharing !== toSharing) {
    next = toSharing === "independent" ? source / 2 : source * 2;
  } else if (fromSharing === "shared" && from.laterality !== to.laterality) {
    next = to.laterality === "unilateral" ? source / 2 : source * 2;
  }
  return snapExternal(next, to, unit);
}

export interface VariationDraftPatch {
  variationId: string | null;
  mode: InputMethod;
  laterality: Laterality;
  heldLoadLb: number;
  barWeight: number;
  plates: number[];
  dumbbell: number;
  manualWeight: number;
}

/** The stage fields a chosen variation writes. Reps stay where they are. */
export function draftPatchForVariation(args: {
  exercise: LibraryExercise;
  from: VariationChoice;
  to: VariationChoice;
  /** Live external load, display unit. Ignored when `from` is bodyweight. */
  total: number;
  /** Last external load in canonical pounds, kept across a bodyweight detour. */
  heldLoadLb: number;
  barWeight: number;
  unit: Unit;
  /** Movement on stage. Kept when the implement changes. */
  station?: string | null;
}): VariationDraftPatch {
  const heldDisplay = toDisplay(args.heldLoadLb, args.unit);
  const weight = convertLoadForVariation(
    args.total,
    args.from,
    args.to,
    args.unit,
    heldDisplay,
  );
  const heldLoadLb =
    args.to.equipment === "bodyweight"
      ? args.from.equipment === "bodyweight"
        ? args.heldLoadLb
        : toCanonical(args.total, args.unit)
      : toCanonical(weight, args.unit);
  const mode = args.to.mode;
  const title = variationTitle(args.exercise, {
    variationId: args.to.id,
    mode: args.to.mode,
    laterality: args.to.laterality,
    station: args.station,
  });
  const base = {
    variationId: title === args.exercise.name ? null : args.to.id,
    mode,
    laterality: args.to.laterality,
    heldLoadLb,
    barWeight: args.barWeight,
    plates: [] as number[],
    dumbbell: nearestDumbbell(weight, args.unit),
    manualWeight: weight,
  };
  if (mode === "barbell") {
    const bar = args.barWeight > 0 ? args.barWeight : DEFAULT_BAR[args.unit];
    return {
      ...base,
      barWeight: bar,
      plates: decomposePlates(Math.max(weight, bar), bar, args.unit),
    };
  }
  return base;
}
