import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";

export interface PathCrumb {
  label: string;
  to?: string;
}

/**
 * One capsule. Ancestors are muted links, the current segment is ink,
 * and a long path scrolls with the current segment kept in view.
 */
export function ExplorerPath({ crumbs }: { crumbs: readonly PathCrumb[] }) {
  const scrollerRef = useRef<HTMLElement>(null);
  const key = crumbs.map((crumb) => `${crumb.to ?? ""}:${crumb.label}`).join("\u001f");

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const track = el.querySelector("ol");
    let alive = true;
    const sync = () => {
      if (!alive) return;
      const overflow = el.scrollWidth > el.clientWidth + 1;
      el.classList.toggle("is-overflow", overflow);
      const current = el.querySelector<HTMLElement>("[aria-current='page']");
      if (!current) return;
      const delta = current.getBoundingClientRect().right - el.getBoundingClientRect().right;
      if (delta > 1) el.scrollLeft += delta;
      const again = current.getBoundingClientRect().right - el.getBoundingClientRect().right;
      if (again > 1) el.scrollLeft += again;
    };
    sync();
    requestAnimationFrame(sync);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    if (track) observer.observe(track);
    void document.fonts?.ready.then(() => {
      sync();
      requestAnimationFrame(sync);
    });
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [key]);

  return (
    <div className="header-pill explorer-path">
      <nav ref={scrollerRef} aria-label="Library" className="explorer-path-scroll no-scrollbar">
        <ol>
          {crumbs.map((crumb, index) => {
            const current = index === crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`}>
                {index > 0 ? <PathChevron /> : null}
                {current || !crumb.to ? (
                  <span aria-current={current ? "page" : undefined}>{crumb.label}</span>
                ) : (
                  <Link to={crumb.to}>{crumb.label}</Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}

function PathChevron() {
  return (
    <svg viewBox="0 0 16 16" className="explorer-path-chevron" aria-hidden="true">
      <path
        d="M6 3.5 10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
