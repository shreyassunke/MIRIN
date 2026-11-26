import { Link } from "react-router-dom";
import { SectionMark } from "./figures/SectionMark";
import { pathFor, type RefNode } from "./tree";

export function RefRow({ node, mark = false }: { node: RefNode; mark?: boolean }) {
  return (
    <Link
      to={pathFor(node)}
      className="flex min-h-12 items-center gap-3 border-b border-hairline py-3 text-ink"
    >
      {mark && node.visual ? <SectionMark id={node.visual} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-snug font-medium break-words">{node.title}</span>
        <span className="mt-0.5 block text-[13px] leading-snug break-words text-muted">
          {node.blurb}
        </span>
      </span>
    </Link>
  );
}
