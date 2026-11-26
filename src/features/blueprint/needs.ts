import type { NeedId } from "./types";

export const NEED_LABEL: Record<NeedId, string> = {
  height: "Add height",
  weight: "Add weight",
  "weight-history": "Log weight for 3 weeks",
  waist: "Add waist",
  neck: "Add neck",
  hips: "Add hips",
  gender: "Add gender",
  "training-age": "Add training age",
  days: "Add days",
  equipment: "Add equipment",
  injuries: "Optional",
};

/** Where an existing screen already collects this. Survey answers have no route. */
export const NEED_ROUTE: Partial<Record<NeedId, string>> = {
  height: "/log/body",
  weight: "/log/body",
  "weight-history": "/log/body",
  waist: "/log/body",
  neck: "/log/body",
  hips: "/log/body",
  gender: "/profile/details",
};

export function isSurveyNeed(id: NeedId): boolean {
  return id === "training-age" || id === "days" || id === "equipment" || id === "injuries";
}
