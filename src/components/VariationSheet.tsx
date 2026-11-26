import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import type { MovementOption, VariationChoice } from "../lib/variations";
import type { VariationHit } from "./weight/ModelHit";

interface VariationSheetProps {
  id?: string;
  anchorRef: RefObject<HTMLElement | null>;
  label: string;
  options: VariationChoice[];
  currentId: string | null;
  /** Named movements. Hidden when the lift has none. */
  movements?: MovementOption[];
  /** Selected movement. Empty when the lifter still has to choose. */
  movementId?: string | null;
  onMovement?: (id: string) => void;
  onPick: (choice: VariationChoice) => void;
  onClose: () => void;
}

const VIEW_PAD = 8;
const MENU_MAX = 448;

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M5 12.5 9.5 17 19 7.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The variation list, painted over the instrument. A tap on the model opens
 * it; picking a row applies that implement and closes.
 */
export function VariationSheet({
  id,
  anchorRef,
  label,
  options,
  currentId,
  movements = [],
  movementId = null,
  onMovement,
  onPick,
  onClose,
}: VariationSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState({ top: 0, left: 0, width: 280, maxHeight: 360 });

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const trigger =
      anchor.querySelector<HTMLElement>(
        ".load-pager-page:not([inert]) [data-variation-trigger]",
      ) ??
      anchor.querySelector<HTMLElement>("[data-variation-trigger]") ??
      anchor;
    const rect = trigger.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const width = Math.min(
      MENU_MAX,
      Math.max(260, rect.width),
      window.innerWidth - VIEW_PAD * 2,
    );
    const rawLeft = rect.left + (rect.width - width) / 2;
    const left = Math.min(
      Math.max(VIEW_PAD, rawLeft),
      window.innerWidth - width - VIEW_PAD,
    );
    const top = Math.max(VIEW_PAD, rect.top);
    const maxHeight = Math.max(160, window.innerHeight - top - VIEW_PAD);
    setBox({ top, left, width, maxHeight });
  }, [anchorRef]);

  useLayoutEffect(() => {
    place();
  }, [place, options.length]);

  // The tap that opened the sheet is followed by a click in the same turn.
  // Swallow that click, then drop the guard before the next frame so a real
  // pick still lands.
  useLayoutEffect(() => {
    const stop = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("click", stop, true);
    const frame = requestAnimationFrame(() => {
      document.removeEventListener("click", stop, true);
    });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("click", stop, true);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose, place]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (sheetRef.current?.contains(target)) return;
      // The model toggles on pointer-up. Closing here would reopen it.
      if (target instanceof Element && target.closest("[data-variation-trigger]")) return;
      onClose();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [onClose]);

  useEffect(() => {
    const current = options.findIndex((option) => option.id === currentId);
    const index = current >= 0 ? current : 0;
    itemRefs.current[index]?.focus();
  }, [currentId, options]);

  function focusItem(delta: number) {
    const current = itemRefs.current.findIndex((el) => el === document.activeElement);
    const next = (current + delta + options.length) % options.length;
    itemRefs.current[next]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusItem(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusItem(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      itemRefs.current[options.length - 1]?.focus();
    }
  }

  return createPortal(
    <div
      ref={sheetRef}
      data-no-pager=""
      data-no-drag=""
      style={{
        top: box.top,
        left: box.left,
        width: box.width,
        maxHeight: box.maxHeight,
        transformOrigin: "center top",
      }}
      className="variation-menu overflow-menu fixed z-50 flex flex-col overflow-y-auto rounded-xl p-1.5 shadow-glass glass"
    >
      {movements.length > 0 ? (
        <div
          className="px-1.5 pt-1 pb-1.5"
          onKeyDown={(event) => event.stopPropagation()}
        >
          <label className="block">
            <span className="sr-only">Movement</span>
            <select
              aria-label="Movement"
              value={movementId ?? ""}
              onChange={(event) => {
                const next = event.target.value;
                if (next) onMovement?.(next);
              }}
              className="variation-movement h-11 w-full rounded-md bg-wash-strong px-3 text-[15px] font-medium text-ink"
            >
              {movementId == null ? (
                <option value="" disabled>
                  Movement
                </option>
              ) : null}
              {movements.map((movement) => (
                <option key={movement.id} value={movement.id}>
                  {movement.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      <div id={id} role="listbox" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((option, index) => {
        const selected = option.id === currentId;
        return (
          <button
            key={option.id}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => {
              if (selected) onClose();
              else onPick(option);
            }}
            className={[
              "variation-option flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] font-medium text-ink",
              selected ? "bg-wash-strong" : "hover:bg-wash",
            ].join(" ")}
          >
            <span className="min-w-0 flex-1">{option.label}</span>
            {selected ? (
              <span className="text-muted">
                <Check />
              </span>
            ) : (
              <span className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
          </button>
        );
      })}
      </div>
    </div>,
    document.body,
  );
}

/** The tap target when an exercise has no instrument to tap. */
export function VariationWell({
  label,
  hit,
}: {
  label: string;
  hit: VariationHit;
}) {
  const live = hit.live ?? true;
  return (
    <button
      type="button"
      data-variation-trigger=""
      aria-label={hit.label}
      aria-haspopup="listbox"
      aria-expanded={hit.expanded}
      aria-controls={hit.expanded ? hit.controls : undefined}
      onClick={() => {
        if (live) hit.onToggle();
      }}
      className="glass-btn variation-well mx-auto flex h-12 w-full max-w-xs items-center justify-center rounded-md px-3 text-[15px] font-medium text-ink"
    >
      {label}
    </button>
  );
}
