export type SheetDetent = "half" | "full";

const DISMISS_PX = 72;
const EXPAND_PX = 48;

/** Finger travel is positive downward. Half dismisses; full drops back to half. */
export function nextDetent(
  from: SheetDetent,
  travel: number,
): SheetDetent | "closed" {
  if (from === "half") {
    if (travel >= DISMISS_PX) return "closed";
    if (travel <= -EXPAND_PX) return "full";
    return "half";
  }
  if (travel >= DISMISS_PX) return "half";
  return "full";
}
