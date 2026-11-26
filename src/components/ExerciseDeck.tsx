import {
  Children,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { usePagerGesture, type PagerAxis } from "../hooks/usePagerGesture";

interface ExerciseDeckProps {
  index: number;
  onIndexChange: (index: number) => void;
  label: string;
  /** Resets the locked frame height when the exercise list changes. */
  frameKey: string;
  /** Pointer root for the swipe. Defaults to the stage. The logging screen passes the whole page. */
  gestureRootRef?: RefObject<HTMLElement | null>;
  /** Same progress as the stage, so a sibling track can ride along. */
  onProgress?: (progress: number, dragging: boolean) => void;
  /** `y` stacks exercises and advances on a finger moving up. */
  axis?: PagerAxis;
  /** False while a sheet owns the vertical drag. */
  enabled?: boolean;
  /** Exercises the lifter has called done. The rail paints those dots in ink. */
  done?: boolean[];
  children: ReactNode;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const PHONE_BOX = "(max-width: 767px)";

function phoneBox() {
  return typeof window !== "undefined" && window.matchMedia(PHONE_BOX).matches;
}

/**
 * One frame, the way a multi-photo post keeps one box. On a phone the
 * box is the screen slot, so a swipe never changes its height. On a
 * wide layout the settled page sets the height, and mid-swipe the frame
 * is the taller of the two so neither clips.
 */
export function ExerciseDeck({
  index,
  onIndexChange,
  label,
  frameKey,
  gestureRootRef,
  onProgress,
  axis = "x",
  enabled = true,
  done,
  children,
}: ExerciseDeckProps) {
  const pages = Children.toArray(children);
  const count = pages.length;
  const paging = count > 1;
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  pageRefs.current.length = count;
  const heights = useRef<number[]>([]);
  const progressRef = useRef(index);
  const targetRef = useRef(index);
  const draggingRef = useRef(false);
  const fixedBox = useRef(phoneBox());
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  const paint = useCallback(
    (progress: number, dragging: boolean, target = targetRef.current) => {
      progressRef.current = progress;
      targetRef.current = target;
      draggingRef.current = dragging;
      const track = trackRef.current;
      const viewport = viewportRef.current;
      const reduced = prefersReducedMotion();
      const vertical = axis === "y";
      const extent = vertical
        ? (viewport?.clientHeight ?? 0)
        : (viewport?.clientWidth ?? 0);
      if (track) {
        const delta = reduced ? -Math.round(progress) * extent : -progress * extent;
        if (vertical) {
          track.style.transform = extent
            ? `translate3d(0, ${delta}px, 0)`
            : "translate3d(0, 0, 0)";
        } else {
          track.style.transform = extent
            ? `translate3d(${delta}px, 0, 0)`
            : `translate3d(${-progress * 100}%, 0, 0)`;
        }
      }
      const inMotion =
        dragging || Math.abs(progress - Math.round(progress)) > 0.001;
      rootRef.current?.classList.toggle("is-paging", inMotion);
      onProgressRef.current?.(progress, dragging);

      if (!viewport) return;
      if (fixedBox.current) {
        if (viewport.style.height) viewport.style.height = "";
        return;
      }
      const pages = heights.current;
      const n = pages.length;
      if (n === 0) return;
      const clamped = Math.max(0, Math.min(n - 1, progress));
      let next = 0;
      if (!inMotion) {
        next = pages[Math.round(clamped)] || 0;
      } else {
        const i = Math.floor(clamped);
        next = Math.max(pages[i] || 0, pages[Math.min(n - 1, i + 1)] || 0);
      }
      if (next > 0) viewport.style.height = `${Math.round(next)}px`;
      if (vertical) {
        pageRefs.current.forEach((page) => {
          if (!page) return;
          page.style.flexBasis = next > 0 ? `${Math.round(next)}px` : "";
        });
      }
    },
    [axis],
  );

  useEffect(() => {
    const mq = window.matchMedia(PHONE_BOX);
    const onChange = () => {
      fixedBox.current = mq.matches;
      paint(progressRef.current, draggingRef.current, targetRef.current);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [paint]);

  usePagerGesture({
    count,
    index,
    enabled: paging && enabled,
    rootRef: gestureRootRef ?? rootRef,
    onProgress: paint,
    onIndexChange,
    getWidth: () => viewportRef.current?.clientWidth ?? 1,
    getSize: () =>
      axis === "y"
        ? (viewportRef.current?.clientHeight ?? 1)
        : (viewportRef.current?.clientWidth ?? 1),
    claim: "page",
    axis,
  });

  const measure = useCallback(() => {
    const next: number[] = [];
    pageRefs.current.forEach((page, i) => {
      if (!page) return;
      const content = page.firstElementChild;
      next[i] =
        axis === "y" && content instanceof HTMLElement
          ? content.scrollHeight
          : page.scrollHeight;
    });
    heights.current = next;
    paint(progressRef.current, draggingRef.current, targetRef.current);
  }, [axis, paint]);

  useLayoutEffect(() => {
    measure();
  }, [frameKey, measure]);

  useLayoutEffect(() => {
    measure();
    const observers = pageRefs.current.map((page) => {
      if (!page) return null;
      const ro = new ResizeObserver(measure);
      ro.observe(page);
      return ro;
    });
    return () => observers.forEach((ro) => ro?.disconnect());
  }, [measure, count]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !paging) return;
    root.tabIndex = 0;
    root.setAttribute("role", "region");
    const gesture =
      axis === "y"
        ? "Swipe up or down or use arrow keys to change exercise."
        : "Swipe or use arrow keys to change exercise.";
    root.setAttribute(
      "aria-label",
      `${label}. Exercise ${index + 1} of ${count}. ${gesture}`,
    );
    return () => {
      root.removeAttribute("role");
      root.removeAttribute("aria-label");
      root.removeAttribute("tabindex");
    };
  }, [axis, count, index, label, paging]);

  const vertical = axis === "y";
  const rail =
    vertical && count > 1 ? (
      <div className="exercise-rail" aria-hidden="true">
        {pages.map((_, i) => {
          const state =
            i === index ? "is-current" : done?.[i] ? "is-done" : "";
          return <span key={i} className={`exercise-rail-dot ${state}`.trim()} />;
        })}
      </div>
    ) : null;

  if (!paging) {
    return (
      <div className="exercise-frame" data-exercise-frame="">
        <div className="load-swipe-field">
          <div className="exercise-deck">
            <div className="exercise-deck-page">{pages[0]}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={vertical ? "exercise-frame is-vertical" : "exercise-frame"}
      data-exercise-frame=""
    >
      <div ref={rootRef} className="load-swipe-field">
        <div
          ref={viewportRef}
          className={vertical ? "exercise-deck is-y" : "exercise-deck"}
        >
          <div ref={trackRef} className="exercise-deck-track">
            {pages.map((child, i) => {
              const active = i === index;
              return (
                <div
                  key={i}
                  ref={(el) => {
                    pageRefs.current[i] = el;
                  }}
                  className="exercise-deck-page"
                  aria-hidden={!active}
                  {...(!active ? { inert: "" } : {})}
                >
                  {child}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {rail}
    </div>
  );
}
