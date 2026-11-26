import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { searchLibrary } from "./data";
import { RefRow } from "./RefRow";
import { SyncedFigure } from "./SyncedFigure";
import { pathForEntry, ROOTS } from "./tree";
import type { LibraryEntry } from "./types";

export function Library() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const results = searchLibrary(query);
  const searching = query.trim().length > 0;
  const system = ROOTS.find((item) => item.slug === "system");
  const rest = ROOTS.filter((item) => item.slug !== "system");

  return (
    <div>
      <PageHeader
        title="MIRIN"
        pill={
          <LibrarySearch
            open={searchOpen}
            query={query}
            onOpen={() => setSearchOpen(true)}
            onQuery={setQuery}
            onClose={() => {
              setSearchOpen(false);
              setQuery("");
            }}
          />
        }
      />

      {searching ? (
        results.length === 0 ? (
          <p className="text-[15px] text-muted">Nothing matches.</p>
        ) : (
          <ul className="border-t border-hairline">
            {results.map((entry) => (
              <li key={entry.id}>
                <EntryHit entry={entry} />
              </li>
            ))}
          </ul>
        )
      ) : system ? (
        <div>
          <h2 className="text-[1.125rem] leading-snug font-semibold tracking-tight">System</h2>
          {system.parts && system.visual ? (
            <div className="mt-3">
              <SyncedFigure diagram={system.visual} parts={system.parts} />
            </div>
          ) : (
            <p className="mt-3 max-w-[65ch] text-[15px] leading-relaxed">{system.summary}</p>
          )}
          {system.children ? (
            <ul className="mt-8 border-t border-hairline">
              {system.children.map((child) => (
                <li key={child.slug}>
                  <RefRow node={child} />
                </li>
              ))}
            </ul>
          ) : null}
          <ul className="mt-12 border-t border-hairline">
            {rest.map((item) => (
              <li key={item.slug}>
                <RefRow node={item} mark />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function EntryHit({ entry }: { entry: LibraryEntry }) {
  const to = pathForEntry(entry.id) ?? "/library";
  return (
    <Link to={to} className="flex min-h-12 items-baseline gap-4 border-b border-hairline py-3">
      <span className="min-w-0 flex-1 text-[15px] leading-snug break-words text-ink">
        {entry.question}
      </span>
      <span className="tnum max-w-[46%] shrink-0 text-right text-[15px] leading-snug font-semibold break-words text-ink">
        {entry.answer}
      </span>
    </Link>
  );
}

function LibrarySearch({
  open,
  query,
  onOpen,
  onQuery,
  onClose,
}: {
  open: boolean;
  query: string;
  onOpen: () => void;
  onQuery: (value: string) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <button type="button" className="header-pill-icon" aria-label="Search the library" onClick={onOpen}>
        <SearchMark />
      </button>
    );
  }

  return (
    <>
      <input
        id={id}
        ref={inputRef}
        value={query}
        role="searchbox"
        aria-label="Search the library"
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
        placeholder="Search"
        className="h-9 w-[min(11rem,42vw)] bg-transparent pr-1 pl-2 text-[15px] text-ink outline-none placeholder:text-muted"
      />
      <button type="button" className="header-pill-icon" aria-label="Close search" onClick={onClose}>
        <CloseMark />
      </button>
    </>
  );
}

function SearchMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M14.6 14.6 19 19" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function CloseMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
