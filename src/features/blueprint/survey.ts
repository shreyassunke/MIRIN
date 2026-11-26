import type { Equipment, TrainingAge } from "./types";

export const TRAINING_AGE_KEY = "blueprint.trainingAge";
export const DAYS_KEY = "blueprint.days";
export const EQUIPMENT_KEY = "blueprint.equipment";
export const INJURIES_KEY = "blueprint.injuries";

export const TRAINING_AGE_OPTIONS: { id: TrainingAge; label: string }[] = [
  { id: "under-1", label: "Under 1 year" },
  { id: "1-3", label: "1–3 years" },
  { id: "3-plus", label: "3 or more years" },
];

export const DAY_OPTIONS = [3, 4, 5, 6] as const;

export const EQUIPMENT_OPTIONS: { id: Equipment; label: string }[] = [
  { id: "gym", label: "Full gym" },
  { id: "dumbbells", label: "Dumbbells" },
  { id: "bodyweight", label: "Bodyweight" },
];

export function parseTrainingAge(raw: string | null | undefined): TrainingAge | null {
  if (raw === "under-1" || raw === "1-3" || raw === "3-plus") return raw;
  return null;
}

export function parseDays(raw: string | null | undefined): number | null {
  const n = Number(raw);
  return DAY_OPTIONS.includes(n as (typeof DAY_OPTIONS)[number]) ? n : null;
}

export function parseEquipment(raw: string | null | undefined): Equipment | null {
  if (raw === "gym" || raw === "dumbbells" || raw === "bodyweight") return raw;
  return null;
}

export function equipmentLabel(id: Equipment): string {
  return EQUIPMENT_OPTIONS.find((option) => option.id === id)?.label ?? id;
}
