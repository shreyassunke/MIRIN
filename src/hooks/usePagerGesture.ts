import { useCallback, useEffect, useRef, type RefObject } from "react";

const LOCK_PX = 8;

export type PagerAxis = "x" | "y";

/**
 * Which way a drag belongs. Finger travel along `axis` locks the pager.
 * The other axis yields so a reel, a scroll, or a sideways drop can take it.
 */
export function pagerLock(
  dx: number,
  dy: number,
  axis: PagerAxis,
): "pending" | "yield" | "lock" {
  if (Math.hypot(dx, dy) < LOCK_PX) return "pending";
  const primary = axis === "y" ? Math.abs(dy) : Math.abs(dx);
  const cross = axis === "y" ? Math.abs(dx) : Math.abs(dy);
  if (primary <= cross) return "yield";
  return "lock";
}

/** Arrow keys for one axis. Down and right advance. Up and left go back. */
export function pagerKeyStep(key: string, axis: PagerAxis): -1 | 0 | 1 {
  if (axis === "y") {
    if (key === "ArrowDown") return 1;
    if (key === "ArrowUp") return -1;
    return 0;
  }
  if (key === "ArrowRight") return 1;
  if (key === "ArrowLeft") return -1;
  return 0;
}
const BASE_SETTLE_MS = 200;
const MIN_SETTLE_MS = 110;
const MAX_SETTLE_MS = 240;
const FLICK_PX_MS = 0.25;
const STALE_VX_MS = 90;

/** Scale settle duration with remaining distance and flick velocity. */
export function settleDurationMs(
  distance: number,
  vxPxMs = 0,
  width = 360,
): number {
  const d = Math.max(0, distance);
  if (d < 0.001) return 0;
  const base =
    d <= 1
      ? MIN_SETTLE_MS + (BASE_SETTLE_MS - MIN_SETTLE_MS) * Math.sqrt(d)
      : Math.min(MAX_SETTLE_MS, BASE_SETTLE_MS + (d - 1) * 20);
  const vNorm = width > 0 ? (Math.abs(vxPxMs) * 1000) / width : 0;
  const boost = 1 + Math.min(0.8, vNorm * 0.18);
  return Math.round(Math.max(MIN_SETTLE_MS, base / boost));
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** cubic-bezier(0.16, 1, 0.3, 1) — the project's ease-out-expo. */
function easeOutExpo(x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const xEst =
      3 * (1 - t) * (1 - t) * t * 0.16 + 3 * (1 - t) * t * t * 0.3 + t * t * t;
    const dx =
      3 * (1 - t) * (1 - t) * 0.16 +
      6 * (1 - t) * t * (0.3 - 0.16) +
      3 * t * t * 0.7;
    if (Math.abs(xEst - x) < 1e-4 || Math.abs(dx) < 1e-6) break;
    t = Math.max(0, Math.min(1, t - (xEst - x) / dx));
  }
  return 3 * (1 - t) * (1 - t) * t * 1 + 3 * (1 - t) * t * t * 1 + t * t * t;
}

function rubberband(offset: number, dim: number) {
  if (dim <= 0) return 0;
  const limit = dim * 0.55;
  const x = Math.abs(offset);
  return Math.sign(offset) * (1 - 1 / (x / limit + 1)) * limit;
}

function canScrollNested(
  root: HTMLElement,
  start: EventTarget | null,
  delta: number,
  axis: PagerAxis,
) {
  let node = start instanceof HTMLElement ? start : null;
  while (node && node !== root) {
    const style = window.getComputedStyle(node);
    const overflow = axis === "y" ? style.overflowY : style.overflowX;
    const scroll = axis === "y" ? node.scrollTop : node.scrollLeft;
    const span =
      axis === "y"
        ? node.scrollHeight - node.clientHeight
        : node.scrollWidth - node.clientWidth;
    if ((overflow === "auto" || overflow === "scroll") && span > 1) {
      if ((delta < 0 && scroll < span - 1) || (delta > 0 && scroll > 1)) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function isExemptTarget(
  target: EventTarget | null,
  pageClaim: boolean,
  root: HTMLElement,
  axis: PagerAxis,
) {
  if (!(target instanceof Element)) return false;
  // The logged-set line scrolls and swipes on its own. A parent pager leaves it.
  if (target.closest("[data-ledger]")) return true;
  // The chart and its range words own their sideways gesture.
  if (axis === "x" && target.closest(".quote-plot, .quote-ranges")) return true;
  if (target.closest("input, textarea, select, [contenteditable='true']")) {
    // The log pill is the figures. Its own sideways swipe still owns them.
    if (pageClaim && root.hasAttribute("data-log-bar")) return false;
    return true;
  }
  // The figures own a vertical reel and a sideways drop. A parent pager leaves them.
  const logBar = target.closest("[data-log-bar]");
  if (logBar && logBar !== root && root.contains(logBar)) return true;
  // A vertical feed must not steal the reel, the rack, or any marked control.
  if (axis === "y" && target.closest("[data-no-pager]")) return true;
  if (pageClaim) return false;
  return Boolean(target.closest("[data-no-pager]"));
}

/** Snap from the finger's current page, not the down-point. Flick wins. */
export function commitIndex(progress: number, vx: number, count: number) {
  const max = Math.max(0, count - 1);
  if (count < 2) return 0;
  if (vx < -FLICK_PX_MS) {
    return Math.min(max, Math.floor(progress + 1e-3) + 1);
  }
  if (vx > FLICK_PX_MS) {
    return Math.max(0, Math.ceil(progress - 1e-3) - 1);
  }
  return Math.max(0, Math.min(max, Math.round(progress)));
}

type Track = {
  id: number;
  x: number;
  y: number;
  origin: number;
  lastPrimary: number;
  lastT: number;
  vx: number;
  locked: boolean;
  size: number;
};

/**
 * Finger-tracked paging on one axis. Document listeners own the drag — never
 * pointer capture, so a WebGL canvas cannot cancel the swipe. The other axis
 * still belongs to whatever already owned it: a scroll, a reel, or a drop.
 * `claim: "page"` starts from any child except fields. On `y`, marked
 * controls stay exempt so the weight reel is not the page swipe.
 */
export function usePagerGesture({
  count,
  index,
  enabled = true,
  rootRef,
  onProgress,
  onIndexChange,
  getWidth,
  getSize,
  claim = "controls",
  axis = "x",
}: {
  count: number;
  index: number;
  enabled?: boolean;
  rootRef: RefObject<HTMLElement | null>;
  onProgress: (progress: number, dragging: boolean, targetIndex: number) => void;
  onIndexChange: (index: number) => void;
  /** Page extent along the axis. `getSize` wins when both are set. */
  getWidth?: () => number;
  getSize?: () => number;
  /** `page` claims every drag on the axis; `controls` honors `[data-no-pager]`. */
  claim?: "controls" | "page";
  /** `x` pages sideways. `y` pages with the finger moving up toward the next page. */
  axis?: PagerAxis;
}): { goTo: (index: number, animate?: boolean) => void } {
  const progress = useRef(index);
  const targetRef = useRef(index);
  const dragging = useRef(false);
  const settle = useRef<number | null>(null);
  const paintRaf = useRef<number | null>(null);
  const track = useRef<Track | null>(null);
  const indexRef = useRef(index);
  const countRef = useRef(count);
  const onProgressRef = useRef(onProgress);
  const onIndexRef = useRef(onIndexChange);
  const getWidthRef = useRef(getWidth);
  const getSizeRef = useRef(getSize);
  const axisRef = useRef(axis);
  const claimRef = useRef(claim);
  const suppressClick = useRef(false);
  indexRef.current = index;
  countRef.current = count;
  onProgressRef.current = onProgress;
  onIndexRef.current = onIndexChange;
  getWidthRef.current = getWidth;
  getSizeRef.current = getSize;
  axisRef.current = axis;
  claimRef.current = claim;

  const paint = useCallback(
    (value: number, isDragging: boolean, target = targetRef.current) => {
      progress.current = value;
      onProgressRef.current(value, isDragging, target);
    },
    [],
  );

  const stopSettle = useCallback(() => {
    if (settle.current != null) {
      cancelAnimationFrame(settle.current);
      settle.current = null;
    }
  }, []);

  const stopPaintRaf = useCallback(() => {
    if (paintRaf.current != null) {
      cancelAnimationFrame(paintRaf.current);
      paintRaf.current = null;
    }
  }, []);

  const settleTo = useCallback(
    (target: number, animate: boolean, vxPxMs = 0, width = 360) => {
      stopSettle();
      stopPaintRaf();
      const max = Math.max(0, countRef.current - 1);
      const next = Math.max(0, Math.min(max, target));
      targetRef.current = next;
      const from = progress.current;
      const reduced = prefersReducedMotion();
      const duration = settleDurationMs(Math.abs(next - from), vxPxMs, width);
      if (!animate || reduced || duration === 0) {
        paint(next, false, next);
        if (next !== indexRef.current) {
          indexRef.current = next;
          onIndexRef.current(next);
        }
        return;
      }
      paint(from, false, next);
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        paint(from + (next - from) * easeOutExpo(t), false, next);
        if (t < 1) {
          settle.current = requestAnimationFrame(tick);
          return;
        }
        settle.current = null;
        paint(next, false, next);
        if (next !== indexRef.current) {
          indexRef.current = next;
          onIndexRef.current(next);
        }
      };
      settle.current = requestAnimationFrame(tick);
    },
    [paint, stopPaintRaf, stopSettle],
  );

  const goTo = useCallback(
    (next: number, animate = true) => {
      dragging.current = false;
      track.current = null;
      const width = getSizeRef.current?.() ?? getWidthRef.current?.() ?? 360;
      settleTo(next, animate, 0, width);
    },
    [settleTo],
  );

  useEffect(() => {
    if (dragging.current || settle.current != null) return;
    targetRef.current = index;
    if (Math.abs(progress.current - index) < 0.001) {
      paint(index, false, index);
      return;
    }
    settleTo(index, true);
  }, [index, paint, settleTo]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled || count < 2) return;

    const pageClaim = () => claimRef.current === "page";
    const axisNow = () => axisRef.current;
    const readSize = () => {
      const from = getSizeRef.current?.() ?? getWidthRef.current?.();
      if (from && from > 0) return from;
      const rect = root.getBoundingClientRect();
      return axisNow() === "y" ? rect.height : rect.width;
    };
    const primaryOf = (event: PointerEvent) =>
      axisNow() === "y" ? event.clientY : event.clientX;

    const dropWindow = () => {
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onCancel, true);
    };

    const clampedFromFinger = (current: Track, client: number) => {
      const delta = client - (axisNow() === "y" ? current.y : current.x);
      const max = Math.max(0, countRef.current - 1);
      const unclamped = current.origin - delta / current.size;
      if (unclamped < 0) {
        return rubberband(unclamped * current.size, current.size) / current.size;
      }
      if (unclamped > max) {
        const over = (unclamped - max) * current.size;
        return max + rubberband(over, current.size) / current.size;
      }
      return unclamped;
    };

    const finish = (event: PointerEvent, commit: boolean) => {
      const current = track.current;
      if (!current || current.id !== event.pointerId) return;
      track.current = null;
      dropWindow();
      dragging.current = false;
      stopPaintRaf();

      if (current.locked) {
        // The ghost click follows pointerup. If the press began on a field,
        // that click never comes, and the flag would eat the next tap.
        window.setTimeout(() => {
          suppressClick.current = false;
        }, 0);
      }

      if (!commit || !current.locked) {
        settleTo(targetRef.current, true, 0, current.size);
        return;
      }

      const vx =
        event.timeStamp - current.lastT > STALE_VX_MS ? 0 : current.vx;
      const next = prefersReducedMotion()
        ? commitIndex(current.origin, 0, countRef.current)
        : commitIndex(progress.current, vx, countRef.current);
      settleTo(next, true, vx, current.size);
    };

    const onMove = (event: PointerEvent) => {
      const current = track.current;
      if (!current || current.id !== event.pointerId) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      const max = Math.max(0, countRef.current - 1);

      if (!current.locked) {
        const decision = pagerLock(dx, dy, axisNow());
        if (decision === "pending") return;
        if (decision === "yield") {
          track.current = null;
          dropWindow();
          if (Math.abs(progress.current - targetRef.current) > 0.001) {
            settleTo(targetRef.current, true, 0, current.size);
          }
          return;
        }
        const primaryDelta = axisNow() === "y" ? dy : dx;
        if (
          (!pageClaim() || axisNow() === "y") &&
          canScrollNested(root, event.target, primaryDelta, axisNow())
        ) {
          track.current = null;
          dropWindow();
          if (Math.abs(progress.current - targetRef.current) > 0.001) {
            settleTo(targetRef.current, true, 0, current.size);
          }
          return;
        }
        current.locked = true;
        dragging.current = true;
        suppressClick.current = true;
        if (event.cancelable) event.preventDefault();
        const first = clampedFromFinger(current, primaryOf(event));
        const liveTarget = Math.max(0, Math.min(max, Math.round(first)));
        targetRef.current = liveTarget;
        paint(first, true, liveTarget);
        // A vertical page may grow to the taller neighbor on that paint.
        // Re-read the stride once so the finger and the frame agree.
        if (axisNow() === "y") {
          const resized = readSize();
          if (resized > 8) current.size = resized;
        }
      }

      if (event.cancelable) event.preventDefault();
      const primary = primaryOf(event);
      const dt = event.timeStamp - current.lastT;
      if (dt > 0 && dt < 100) {
        const instVx = (primary - current.lastPrimary) / dt;
        current.vx =
          current.vx === 0 ? instVx : current.vx * 0.35 + instVx * 0.65;
        current.lastPrimary = primary;
        current.lastT = event.timeStamp;
      } else if (dt >= 100) {
        current.vx = 0;
        current.lastPrimary = primary;
        current.lastT = event.timeStamp;
      }

      const next = prefersReducedMotion()
        ? current.origin
        : clampedFromFinger(current, primary);
      progress.current = next;
      const liveTarget = Math.max(0, Math.min(max, Math.round(next)));
      targetRef.current = liveTarget;
      if (paintRaf.current == null) {
        paintRaf.current = requestAnimationFrame(() => {
          paintRaf.current = null;
          if (!track.current) return;
          paint(progress.current, true, targetRef.current);
        });
      }
    };

    const onUp = (event: PointerEvent) => finish(event, true);
    const onCancel = (event: PointerEvent) => finish(event, false);

    const abort = () => {
      const current = track.current;
      if (!current) {
        if (dragging.current) {
          dragging.current = false;
          settleTo(Math.round(progress.current), true);
        }
        return;
      }
      track.current = null;
      dropWindow();
      dragging.current = false;
      stopPaintRaf();
      settleTo(Math.round(progress.current), true);
    };

    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (isExemptTarget(event.target, pageClaim(), root, axisNow())) return;
      stopSettle();
      stopPaintRaf();
      const size = readSize();
      if (size < 8) return;
      track.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        origin: progress.current,
        lastPrimary: primaryOf(event),
        lastT: event.timeStamp,
        vx: 0,
        locked: false,
        size: Math.max(size, 1),
      };
      document.addEventListener("pointermove", onMove, {
        capture: true,
        passive: false,
      });
      document.addEventListener("pointerup", onUp, { capture: true });
      document.addEventListener("pointercancel", onCancel, { capture: true });
    };

    const onKey = (event: KeyboardEvent) => {
      if (!(event.target instanceof Node) || !root.contains(event.target)) {
        return;
      }
      if (
        event.target instanceof HTMLElement &&
        (event.target.closest("input, textarea, select, [contenteditable='true']") ||
          event.target.closest("[data-pager-keys]"))
      ) {
        return;
      }
      const step = pagerKeyStep(event.key, axisNow());
      if (step === 0) return;
      event.preventDefault();
      goTo(indexRef.current + step);
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!dragging.current) return;
      if (event.cancelable) event.preventDefault();
    };

    const onClick = (event: MouseEvent) => {
      if (!suppressClick.current) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    };

    root.addEventListener("pointerdown", onDown, { capture: true });
    root.addEventListener("keydown", onKey);
    root.addEventListener("click", onClick, true);
    document.addEventListener("touchmove", onTouchMove, {
      capture: true,
      passive: false,
    });
    const onHidden = () => {
      if (document.visibilityState === "hidden") abort();
    };
    window.addEventListener("blur", abort);
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", abort);
    return () => {
      root.removeEventListener("pointerdown", onDown, { capture: true });
      root.removeEventListener("keydown", onKey);
      root.removeEventListener("click", onClick, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("blur", abort);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", abort);
      dropWindow();
      stopPaintRaf();
      stopSettle();
    };
  }, [count, enabled, goTo, paint, rootRef, settleTo, stopPaintRaf, stopSettle]);

  useEffect(() => () => stopSettle(), [stopSettle]);

  return { goTo };
}
