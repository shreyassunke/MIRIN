import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { haptic } from "../lib/native";
import { formClipsFor } from "../lib/formVideos";
import { ExerciseQuote } from "./ExerciseQuote";
import { FormVideoPanel } from "./FormVideo";
import { nextDetent, type SheetDetent } from "./sheetDetent";

export type SheetSection = "history" | "form";
type Detent = SheetDetent;

/** The sheet is 92svh. Half leaves 22svh below the screen. */
const HALF_HIDDEN = 0.22;

function rubber(offset: number) {
  const limit = 72;
  const x = Math.abs(offset);
  return Math.sign(offset) * (1 - 1 / (x / limit + 1)) * limit;
}

function focusables(root: HTMLElement) {
  return [
    ...root.querySelectorAll<HTMLElement>(
      "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex='-1'])",
    ),
  ].filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1);
}

/**
 * History and form for the lift in front. Half shows the estimate and the
 * first sessions. Full shows the chart and the walkthrough. The feed does
 * not page while this is open.
 */
export function ExerciseSheet({
  exerciseId,
  name,
  muscle,
  section,
  onClose,
}: {
  exerciseId: string;
  name: string;
  muscle?: string;
  section: SheetSection;
  onClose: () => void;
}) {
  const labelId = useId();
  const formHeadingId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [detent, setDetent] = useState<Detent>(section === "form" ? "full" : "half");
  const detentRef = useRef(detent);
  detentRef.current = detent;
  const drag = useRef<{
    id: number;
    y: number;
    from: Detent;
    mode: "undecided" | "sheet" | "scroll";
    onHandle: boolean;
  } | null>(null);
  const travel = useRef(0);
  const moved = useRef(false);
  const clips = formClipsFor(exerciseId);

  useEffect(() => {
    opener.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById("root");
    const previousOverflow = document.body.style.overflow;
    root?.setAttribute("inert", "");
    document.body.style.overflow = "hidden";
    return () => {
      root?.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
      const back = opener.current;
      if (back && document.contains(back)) back.focus();
    };
  }, []);

  useEffect(() => {
    setDetent(section === "form" ? "full" : "half");
    travel.current = 0;
    sheetRef.current?.style.setProperty("--sheet-drag", "0px");
  }, [exerciseId, section]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handle = dialog.querySelector<HTMLElement>(".exercise-sheet-handle");
    handle?.focus();
  }, [exerciseId]);

  useLayoutEffect(() => {
    if (section !== "form") return;
    document.getElementById(formHeadingId)?.scrollIntoView({ block: "start" });
  }, [section, formHeadingId, exerciseId, detent]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const items = focusables(dialog);
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function hiddenPx() {
    return Math.round(window.innerHeight * HALF_HIDDEN);
  }

  function applyDrag(from: Detent, dy: number) {
    let next = dy;
    if (from === "full" && dy < 0) next = rubber(dy);
    if (from === "half" && dy < -hiddenPx()) {
      next = -hiddenPx() + rubber(dy + hiddenPx());
    }
    travel.current = next;
    sheetRef.current?.style.setProperty("--sheet-drag", `${next}px`);
  }

  function finishDrag(from: Detent) {
    const sheet = sheetRef.current;
    sheet?.classList.remove("is-dragging");
    sheet?.style.setProperty("--sheet-drag", "0px");
    const next = nextDetent(from, travel.current);
    travel.current = 0;
    if (next === "closed") {
      onClose();
      return;
    }
    if (next !== from) void haptic("tick");
    setDetent(next);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const onHandle =
      event.target instanceof Element &&
      Boolean(event.target.closest(".exercise-sheet-handle"));
    const scrolled = (bodyRef.current?.scrollTop ?? 0) > 1;
    drag.current = {
      id: event.pointerId,
      y: event.clientY,
      from: detentRef.current,
      mode: onHandle ? "sheet" : scrolled ? "scroll" : "undecided",
      onHandle,
    };
    moved.current = false;
    travel.current = 0;
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dy = event.clientY - current.y;
    if (current.mode === "scroll") {
      if ((bodyRef.current?.scrollTop ?? 0) <= 0 && dy > 8) {
        current.mode = "sheet";
        current.y = event.clientY;
        sheetRef.current?.classList.add("is-dragging");
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      return;
    }
    if (current.mode === "undecided") {
      if (Math.abs(dy) < 8) return;
      const pullingDown = dy > 0;
      if (!pullingDown && current.from === "full") {
        current.mode = "scroll";
        return;
      }
      current.mode = "sheet";
      sheetRef.current?.classList.add("is-dragging");
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (Math.abs(dy) <= 8 && !moved.current) return;
    moved.current = true;
    sheetRef.current?.classList.add("is-dragging");
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (event.cancelable) event.preventDefault();
    applyDrag(current.from, event.clientY - current.y);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (current.mode !== "sheet" || !moved.current) return;
    if (moved.current) {
      const stop = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      document.addEventListener("click", stop, true);
      window.setTimeout(() => document.removeEventListener("click", stop, true), 400);
    }
    finishDrag(current.from);
  }

  function toggleDetent() {
    if (moved.current) {
      moved.current = false;
      return;
    }
    const next = detent === "half" ? "full" : "half";
    void haptic("tick");
    setDetent(next);
  }

  return createPortal(
    <div
      ref={dialogRef}
      className="exercise-sheet-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelId}
      data-no-pager=""
    >
      <button type="button" className="exercise-sheet-scrim" aria-label="Close" onClick={onClose} />
      <div
        ref={sheetRef}
        className="exercise-sheet glass"
        data-detent={detent}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <button
          type="button"
          className="exercise-sheet-handle"
          aria-label={detent === "full" ? "Show less" : "Show more"}
          onClick={toggleDetent}
        >
          <span />
        </button>
        <div ref={bodyRef} className="exercise-sheet-body">
          <ExerciseQuote exerciseId={exerciseId} name={name} muscle={muscle} titled>
            {clips.length > 0 ? (
              <>
                <h3 id={formHeadingId} className="form-heading">
                  Form
                </h3>
                <FormVideoPanel exerciseId={exerciseId} open className="quote-form" />
              </>
            ) : null}
          </ExerciseQuote>
          <p id={labelId} className="sr-only">
            {name}, history and form
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
