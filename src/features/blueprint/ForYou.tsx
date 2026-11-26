import { NeedLink, NeedPrompt } from "./NeedPrompt";
import { isSurveyNeed, NEED_LABEL, NEED_ROUTE } from "./needs";
import type { BlueprintLine, Confidence } from "./types";
import { useBlueprint } from "./useBlueprint";

const CONFIDENCE: Record<Confidence, string> = {
  cited: "Cited",
  convention: "Coaching convention",
  estimate: "Estimate",
};

/** The personal lines that point at this entry. Absent when none do. */
export function ForYou({ entryId }: { entryId: string }) {
  const lines = useBlueprint()?.filter((line) => line.entryId === entryId) ?? [];
  return <ForYouBlock lines={lines} />;
}

/** The same rows, for a caller that already chose the lines. */
export function ForYouBlock({ lines }: { lines: BlueprintLine[] }) {
  if (lines.length === 0) return null;

  return (
    <section className="mt-8" aria-labelledby="for-you">
      <h2 id="for-you" className="mb-2 text-[13px] font-medium text-muted">
        For you
      </h2>
      {lines.map((line) => (
        <ForYouLine key={line.id} line={line} />
      ))}
    </section>
  );
}

function ForYouLine({ line }: { line: BlueprintLine }) {
  const survey = (line.needs ?? []).filter(isSurveyNeed);
  const routes = (line.needs ?? []).filter((need) => NEED_ROUTE[need]);
  return (
    <div className="border-t border-hairline py-3">
      <div className="flex items-baseline gap-4">
        <span className="min-w-0 flex-1 text-[15px] leading-snug text-ink">{line.label}</span>
        {line.value ? (
          <span className="tnum max-w-[46%] shrink-0 text-right text-[15px] font-semibold leading-snug text-ink">
            {line.value}
          </span>
        ) : null}
      </div>
      {line.working ? (
        <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed">{line.working}</p>
      ) : null}
      {line.confidence ? (
        <p className="mt-1 text-[13px] text-muted">{CONFIDENCE[line.confidence]}</p>
      ) : null}
      {survey.map((need) => (
        <div key={need} className="mt-3">
          <p className="mb-2 text-[13px] text-muted">{NEED_LABEL[need]}</p>
          <NeedPrompt need={need} />
        </div>
      ))}
      {routes.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {routes.map((need) => (
            <NeedLink
              key={need}
              need={need}
              className="text-[13px] font-medium text-muted transition-colors duration-150 ease-out-expo hover:text-ink"
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
