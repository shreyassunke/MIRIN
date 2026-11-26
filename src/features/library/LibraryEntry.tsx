import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { openExternal } from "../../lib/native";
import { ensureExerciseRow, libraryEntry } from "../../lib/library";
import { ForYou } from "../blueprint/ForYou";
import { entryById, topicNeighbors } from "./data";
import { LibraryClips } from "./LibraryClips";
import { LibraryFigure } from "./LibraryFigure";
import { pathForEntry } from "./tree";
import type { LibraryEntry } from "./types";

/**
 * The shipped outlines are 1px strokes on a 1000-unit canvas, which vanish
 * at phone size. Inline them so the stroke can be thick enough to read.
 */
function AnatomyOutline({ file }: { file: string }) {
  const [markup, setMarkup] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/anatomy/svg/${file}`)
      .then((response) => response.text())
      .then((text) => {
        if (cancelled) return;
        const drawn = text
          .replace(
            /stroke="#000"/g,
            'stroke="currentColor" stroke-width="28" stroke-linejoin="round" stroke-linecap="round"',
          )
          .replace("<svg ", '<svg class="h-full w-full" ');
        setMarkup(drawn);
      })
      .catch(() => {
        if (!cancelled) setMarkup(null);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  return (
    <div
      className="h-48 w-full max-w-[16rem] text-ink"
      aria-hidden="true"
      dangerouslySetInnerHTML={markup ? { __html: markup } : undefined}
    />
  );
}

const quiet =
  "text-[13px] font-medium text-muted transition-colors duration-150 ease-out-expo hover:text-ink";

function entryPath(id: string): string | null {
  return pathForEntry(id);
}

/** Cited leaf: the personal lines, the answer, the points, and the sources. */
export function EntryBody({ entry }: { entry: LibraryEntry }) {
  const navigate = useNavigate();
  const numberFor = new Map(entry.sources.map((source, index) => [source.id, index + 1]));
  const neighbors = topicNeighbors(entry.id);
  const connected = (entry.connects ?? [])
    .map((id) => entryById(id))
    .filter((item): item is NonNullable<typeof item> => item != null);

  return (
    <div>
      <ForYou entryId={entry.id} />
      <p className="tnum mt-8 text-[2.125rem] leading-none font-semibold tracking-tight">
        {entry.answer}
      </p>
      {entry.aside ? (
        <p className="mt-4 max-w-[65ch] text-[15px] leading-relaxed text-muted">{entry.aside}</p>
      ) : null}

      <div className={entry.aside ? "mt-6" : "mt-8"}>
        {entry.points.map((point) => (
          <p key={point.text} className="mt-4 max-w-[65ch] text-[15px] leading-relaxed first:mt-0">
            {point.text}
            <a
              href={`#library-source-${point.source}`}
              className="tnum ml-0.5 text-[13px] font-semibold text-muted no-underline hover:text-ink"
            >
              <sup>{numberFor.get(point.source)}</sup>
            </a>
          </p>
        ))}
      </div>

      {entry.figure ? <LibraryFigure figure={entry.figure} /> : null}

      {entry.anatomy ? (
        <figure className="mt-8">
          <div className="flex items-end justify-center gap-8">
            {entry.anatomy.svgs.map((file) => (
              <AnatomyOutline key={file} file={file} />
            ))}
          </div>
          <figcaption className="mt-2 max-w-[65ch] text-[13px] leading-relaxed text-muted">
            {entry.anatomy.caption}
          </figcaption>
        </figure>
      ) : null}

      {entry.clips && entry.clips.length > 0 ? <LibraryClips clips={entry.clips} /> : null}

      <section className="mt-12" aria-labelledby="library-sources">
        <h2 id="library-sources" className="mb-2 text-[13px] font-medium text-muted">
          Sources
        </h2>
        <ul className="border-t border-hairline">
          {entry.sources.map((source) => (
            <li key={source.id} id={`library-source-${source.id}`} className="border-b border-hairline">
              <button
                type="button"
                onClick={() => void openExternal(source.url)}
                className="flex min-h-12 w-full items-baseline gap-3 py-3 text-left"
              >
                <span className="tnum w-5 shrink-0 text-[13px] font-semibold text-muted">
                  {numberFor.get(source.id)}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] leading-snug text-ink">
                    {source.authors}, {source.year}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">
                    {source.title}. {source.journal}.
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {connected.length > 0 ? (
        <section className="mt-12" aria-labelledby="library-connected">
          <h2 id="library-connected" className="mb-2 text-[13px] font-medium text-muted">
            Connected to
          </h2>
          <div className="flex flex-col items-start gap-3 border-t border-hairline pt-3">
            {connected.map((item) => {
              const to = entryPath(item.id);
              if (!to) return null;
              return (
                <Link key={item.id} to={to} className={quiet}>
                  {item.question}
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {neighbors.previous || neighbors.next ? (
        <div className="mt-8 flex flex-col items-start gap-3">
          {neighbors.previous ? (
            <NeighborLink id={neighbors.previous.id} label={neighbors.previous.question} />
          ) : null}
          {neighbors.next ? (
            <NeighborLink id={neighbors.next.id} label={neighbors.next.question} />
          ) : null}
        </div>
      ) : null}

      {entry.related ? (
        <div className="mt-8 flex flex-col items-start gap-3">
          {entry.related.route && entry.related.routeLabel ? (
            <Link to={entry.related.route} className={quiet}>
              {entry.related.routeLabel}
            </Link>
          ) : null}
          {entry.related.exerciseIds?.map((id) => {
            const exercise = libraryEntry(id);
            if (!exercise) return null;
            return (
              <button
                key={id}
                type="button"
                className={quiet}
                onClick={() => {
                  void ensureExerciseRow(exercise).then(() => navigate(`/exercise/${id}`));
                }}
              >
                {exercise.name}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function NeighborLink({ id, label }: { id: string; label: string }) {
  const to = entryPath(id);
  if (!to) return null;
  return (
    <Link to={to} className={quiet}>
      {label}
    </Link>
  );
}
