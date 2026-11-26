import { useEffect, useRef, useState } from "react";
import type { DiagramId, RefPart } from "./tree";
import { NutritionFigure } from "./figures/NutritionFigure";
import { RecoveryFigure } from "./figures/RecoveryFigure";
import { SystemFigure } from "./figures/SystemFigure";
import { TrainingFigure } from "./figures/TrainingFigure";

const DRAW_MS = 520;
const DRAW_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

/**
 * The summary is the sentences. Until one of them reaches a line near the
 * top of the screen, the first sentence is the one being read, and that
 * part of the drawing is the one in ink.
 * The stroke draws once, on arrival. Reduced motion shows the finished line.
 */
export function SyncedFigure({
  diagram,
  parts,
}: {
  diagram: DiagramId;
  parts: readonly RefPart[];
}) {
  const [active, setActive] = useState(parts[0]?.part ?? "");
  const textRef = useRef<HTMLParagraphElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActive(parts[0]?.part ?? "");
  }, [parts]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shapes = [...host.querySelectorAll<SVGGeometryElement>("[data-draw]")];
    if (reduce) return;
    const animations: Animation[] = [];
    for (const shape of shapes) {
      const length = shape.getTotalLength();
      if (!Number.isFinite(length) || length <= 0) continue;
      shape.style.strokeDasharray = `${length}`;
      shape.style.strokeDashoffset = `${length}`;
      const animation = shape.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], {
        duration: DRAW_MS,
        easing: DRAW_EASE,
        fill: "forwards",
      });
      animations.push(animation);
    }
    return () => {
      for (const animation of animations) animation.cancel();
      for (const shape of shapes) {
        shape.style.strokeDasharray = "";
        shape.style.strokeDashoffset = "";
      }
    };
  }, [diagram]);

  useEffect(() => {
    const root = textRef.current;
    if (!root) return;
    const sentences = [...root.querySelectorAll<HTMLElement>("[data-sentence]")];
    const pick = () => {
      const line = 72;
      let part = sentences[0]?.dataset.part;
      for (const sentence of sentences) {
        if (sentence.getBoundingClientRect().top <= line) part = sentence.dataset.part;
      }
      if (!part) return;
      setActive((current) => (current === part ? current : part));
    };
    pick();
    const observer = new IntersectionObserver(pick, {
      rootMargin: "-20% 0px -70% 0px",
      threshold: [0, 0.25, 0.5, 1],
    });
    for (const sentence of sentences) observer.observe(sentence);
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [parts]);

  return (
    <div>
      <p ref={textRef} className="max-w-[65ch] text-[15px] leading-relaxed">
        {parts.map((part, index) => (
          <span
            key={part.part}
            data-sentence=""
            data-part={part.part}
            className={[
              "transition-colors duration-150 ease-out-expo motion-reduce:transition-none",
              active === part.part ? "text-ink" : "text-muted",
            ].join(" ")}
          >
            {part.text}
            {index < parts.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
      <div ref={hostRef} className="synced-figure mt-8 text-ink" aria-hidden="true">
        {diagram === "training" ? <TrainingFigure active={active} /> : null}
        {diagram === "nutrition" ? <NutritionFigure active={active} /> : null}
        {diagram === "recovery" ? <RecoveryFigure active={active} /> : null}
        {diagram === "system" ? <SystemFigure active={active} /> : null}
      </div>
    </div>
  );
}
