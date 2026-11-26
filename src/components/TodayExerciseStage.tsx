import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { Exercise, SetLog } from "../db/db";
import type { CableAttachmentId } from "../lib/cableAttachment";
import {
  equipmentForExercise,
  inputModesForEquipment,
  gymMachineFor,
  isGymMachineId,
  resolveInputMethod,
} from "../lib/library";
import {
  lateralityCaption,
  lateralityLimbForRegion,
  loadSharing,
  supportsLaterality,
} from "../lib/laterality";
import { regionForExercise } from "../lib/muscleRegions";
import { spectrumAnchor } from "../lib/spectrum";
import { stageTotal, type StageDraft } from "../lib/stageDraft";
import { defaultRepsFor } from "../lib/workout";
import {
  MANUAL_STEP,
  round2,
  stepDumbbell,
  type InputMethod,
  type Unit,
} from "../lib/units";
import {
  currentVariationId,
  movementsFor,
  variationById,
  variationTitle,
  variationsFor,
  type VariationChoice,
} from "../lib/variations";
import { FigureSpectrumContext } from "./FigureSpectrum";
import { Stepper } from "./Stepper";
import { VariationSheet, VariationWell } from "./VariationSheet";
import {
  BarbellPicker,
  BarbellRack,
  BarWeightControl,
} from "./weight/BarbellPicker";
import { DumbbellPicker } from "./weight/DumbbellPicker";
import { CableAttachmentPicker } from "./weight/CableAttachmentPicker";
import { GymMachinePicker } from "./weight/GymMachinePicker";
import { LoadInstrument } from "./weight/LoadInstrument";

interface TodayExerciseStageProps {
  exercise: Exercise;
  draft: StageDraft;
  unit: Unit;
  /** The shared WebGL canvas sits on the exercise currently in front. */
  live: boolean;
  onMode: (mode: InputMethod) => void;
  onReps: (reps: number) => void;
  onDumbbell: (value: number) => void;
  onManual: (value: number) => void;
  onBar: (bar: number, plates: number[]) => void;
  onAttachment: (id: CableAttachmentId) => void;
  /** Implement row. `movementId` is the dropdown's movement, when the lift has one. */
  onVariation: (choice: VariationChoice, movementId: string | null) => void;
  /** Movement dropdown. The choice sticks across implements. */
  onStation: (id: string) => void;
  /** Log control, beside the weight and reps. */
  headerAction?: ReactNode;
  headerCaption?: string;
  /** Phone thumb dock. The live weight line renders here. */
  headerDock?: HTMLElement | null;
  /** Neighbor pages on a phone omit their own weight line. */
  suppressHeader?: boolean;
  /** Logged sets for this exercise, on the desktop line. */
  logbook?: ReactNode;
  /** Last session's sets for this exercise. The reel's tint is read from these. */
  prior?: SetLog[];
  /** Today's logs for this exercise, warm-ups included. */
  todayLogs?: SetLog[];
  dayTemplateId?: string | null;
}

/** The gloss on the live number, in the same words the stage prints. */
export function stageLoadQualifier(
  exercise: Exercise,
  draft: StageDraft,
): string | undefined {
  const choice = variationById(exercise, draft.variationId);
  const equipment = choice?.equipment ?? equipmentForExercise(exercise);
  const modes = inputModesForEquipment(equipment);
  const mode = modes.some((item) => item.id === draft.mode)
    ? draft.mode
    : resolveInputMethod(equipment, draft.mode);
  const label = lateralityCaption(
    draft.laterality,
    loadSharing(mode, equipment),
    lateralityLimbForRegion(regionForExercise(exercise)),
  );
  if (mode === "dumbbell") {
    return draft.laterality === "bilateral"
      ? lateralityCaption(draft.laterality, "independent")
      : label;
  }
  if (mode === "manual" && supportsLaterality("manual", equipment)) return label;
  return undefined;
}

export function exerciseStageTitle(exercise: Exercise, draft: StageDraft) {
  return variationTitle(exercise, draft);
}

/** The full logging stage for one exercise. Neighbors mount this too, so a swipe reveals a finished page. */
export function TodayExerciseStage({
  exercise,
  draft,
  unit,
  live,
  onMode,
  onReps,
  onDumbbell,
  onManual,
  onBar,
  onAttachment,
  onVariation,
  onStation,
  headerAction,
  headerCaption,
  headerDock,
  suppressHeader,
  logbook,
  prior = [],
  todayLogs = [],
  dayTemplateId = null,
}: TodayExerciseStageProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const choice = variationById(exercise, draft.variationId);
  const equipment = choice?.equipment ?? equipmentForExercise(exercise);
  const modes = inputModesForEquipment(equipment);
  const mode = modes.some((item) => item.id === draft.mode)
    ? draft.mode
    : resolveInputMethod(equipment, draft.mode);
  const pickedStation =
    draft.station && isGymMachineId(draft.station) ? draft.station : null;
  const station = gymMachineFor({
    ...exercise,
    equipment,
    isCustom: true,
    station: pickedStation ?? exercise.station,
  });
  const machine =
    station &&
    station !== "cable" &&
    (equipment === "machine" || station === "seated-row")
      ? station
      : null;
  const cable = equipment === "cable" && !machine;
  const movements = movementsFor(exercise, pickedStation);
  const selectedMovement =
    pickedStation && movements.some((item) => item.id === pickedStation)
      ? pickedStation
      : movements.length === 1
        ? movements[0]!.id
        : null;
  const options = variationsFor(exercise, selectedMovement);
  const currentId = currentVariationId(exercise, draft);
  const wellLabel = exerciseStageTitle(exercise, draft);

  useEffect(() => {
    if (!live) setOpen(false);
  }, [live]);

  const toggleList = () => {
    if (live) setOpen((value) => !value);
  };
  const listId = useId();
  const variationHit = {
    label: `Change ${exerciseStageTitle(exercise, draft)}`,
    expanded: open,
    controls: listId,
    live,
    onToggle: toggleList,
  };

  const spectrum = useMemo(() => {
    if (draft.loggingWarmup) return null;
    const anchor = spectrumAnchor({
      today: todayLogs,
      prior,
      mode,
      unit,
      fallbackReps: defaultRepsFor(dayTemplateId ?? ""),
    });
    if (!anchor) return null;
    return { anchor, weight: stageTotal(draft), reps: draft.reps };
  }, [draft, todayLogs, prior, mode, unit, dayTemplateId]);

  return (
    <FigureSpectrumContext.Provider value={spectrum}>
    <div ref={anchorRef} className="exercise-stage-body">
      {logbook}
      <LoadInstrument
        unit={unit}
        modes={modes}
        mode={mode}
        swipe={false}
        onModeChange={onMode}
        reps={draft.reps}
        onRepsChange={onReps}
        headerAction={headerAction}
        headerCaption={headerCaption}
        headerDock={headerDock}
        suppressHeader={suppressHeader}
        pages={modes.map((item) => {
          if (item.id === "barbell") {
            return {
              id: item.id,
              label: item.label,
              weight: round2(
                draft.barWeight +
                  2 * draft.plates.reduce((sum, plate) => sum + plate, 0),
              ),
              weightDisplay: (
                <BarWeightControl
                  unit={unit}
                  barWeight={draft.barWeight}
                  plates={draft.plates}
                  onChange={onBar}
                />
              ),
              stage: (
                <BarbellPicker
                  key={`${exercise.id}:${unit}`}
                  unit={unit}
                  barWeight={draft.barWeight}
                  plates={draft.plates}
                  live={live && mode === "barbell"}
                  hit={variationHit}
                  onChange={onBar}
                />
              ),
              extras: (
                <BarbellRack
                  unit={unit}
                  barWeight={draft.barWeight}
                  plates={draft.plates}
                  onChange={onBar}
                />
              ),
            };
          }
          if (item.id === "dumbbell") {
            return {
              id: item.id,
              label: item.label,
              weight: draft.dumbbell,
              weightDisplay: (
                <Stepper
                  label={`Weight (${unit})`}
                  value={draft.dumbbell}
                  step={MANUAL_STEP[unit]}
                  min={0}
                  layout="readout"
                  inlineSuffix={unit}
                  size="lead"
                  drag
                  spectrumAxis="weight"
                  onDragStep={(direction, current) =>
                    stepDumbbell(current, unit, direction)
                  }
                  onChange={onDumbbell}
                />
              ),
              stage: (
                <DumbbellPicker
                  unit={unit}
                  value={draft.dumbbell}
                  laterality={draft.laterality}
                  live={live && mode === "dumbbell"}
                  hit={variationHit}
                />
              ),
            };
          }
          return {
            id: item.id,
            label: item.label,
            weight: draft.manualWeight,
            weightDisplay: (
              <Stepper
                label={`Weight (${unit})`}
                value={draft.manualWeight}
                step={MANUAL_STEP[unit]}
                min={0}
                layout="readout"
                inlineSuffix={unit}
                size="lead"
                drag
                spectrumAxis="weight"
                onChange={onManual}
              />
            ),
            stage: cable ? (
              <CableAttachmentPicker
                attachment={draft.cableAttachment}
                unit={unit}
                value={draft.manualWeight}
                live={live}
                hit={variationHit}
                onChange={onManual}
                onAttachment={onAttachment}
              />
            ) : machine ? (
              <GymMachinePicker
                machine={machine}
                unit={unit}
                value={draft.manualWeight}
                live={live}
                hit={variationHit}
                onChange={onManual}
              />
            ) : (
              <VariationWell label={wellLabel} hit={variationHit} />
            ),
          };
        })}
      />
      {open && (
        <VariationSheet
          id={listId}
          anchorRef={anchorRef}
          label={`Change ${exerciseStageTitle(exercise, draft)}`}
          options={options}
          currentId={currentId}
          movements={movements}
          movementId={selectedMovement}
          onMovement={onStation}
          onClose={() => setOpen(false)}
          onPick={(next) => {
            onVariation(next, selectedMovement);
            setOpen(false);
          }}
        />
      )}
    </div>
    </FigureSpectrumContext.Provider>
  );
}
