import { Navigate, useParams } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { ForYouBlock } from "../blueprint/ForYou";
import { useBlueprint } from "../blueprint/useBlueprint";
import { entryById } from "./data";
import { EntryBody } from "./LibraryEntry";
import { ExplorerPath, type PathCrumb } from "./ExplorerPath";
import { LibraryClips } from "./LibraryClips";
import { RefRow } from "./RefRow";
import { SyncedFigure } from "./SyncedFigure";
import { clipsFor, nodeAtPath, pathFor, pathForEntry, trailAtPath, type RefNode } from "./tree";

export function RefPage() {
  const splat = useParams()["*"] ?? "";
  const segments = readSegments(splat);
  if (!segments) return <Missing crumbs={homeCrumb()} />;
  if (segments.length === 0) return <Navigate to="/library" replace />;

  const node = nodeAtPath(segments);
  if (!node && segments.length === 1) {
    const legacy = pathForEntry(segments[0]);
    if (legacy) return <Navigate to={legacy} replace />;
  }
  if (!node) {
    return <Missing crumbs={crumbsFor(trailAtPath(segments), segments)} />;
  }

  return <NodePage node={node} root={segments.length === 1} />;
}

function NodePage({ node, root }: { node: RefNode; root: boolean }) {
  const entry = node.entryId ? entryById(node.entryId) : undefined;
  const clips = clipsFor(node);
  const placeholder = !entry && clips.length === 0 && !node.children?.length;

  return (
    <div>
      <PageHeader title={node.title} back={<ExplorerPath crumbs={crumbsForNode(node)} />} />
      {node.parts && node.visual ? (
        <SyncedFigure diagram={node.visual} parts={node.parts} />
      ) : (
        <p className="max-w-[65ch] text-[15px] leading-relaxed">{node.summary}</p>
      )}
      {root && node.slug === "nutrition" ? <NutritionPhase /> : null}
      {entry ? <EntryBody entry={entry} /> : null}
      {clips.length > 0 ? <LibraryClips clips={clips} /> : null}
      {placeholder ? <p className="mt-8 text-[15px] text-muted">Not written yet.</p> : null}
      {node.children?.length ? (
        <ul className="mt-8 border-t border-hairline">
          {node.children.map((child) => (
            <li key={child.slug}>
              <RefRow node={child} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function NutritionPhase() {
  const lines = useBlueprint()?.filter((line) => line.id === "phase") ?? [];
  return <ForYouBlock lines={lines} />;
}

function Missing({ crumbs }: { crumbs: readonly PathCrumb[] }) {
  return (
    <div>
      <PageHeader title="Library" back={<ExplorerPath crumbs={crumbs} />} />
      <p className="text-[15px] text-muted">That page is not in the library.</p>
    </div>
  );
}

function homeCrumb(): PathCrumb[] {
  return [{ label: "MIRIN", to: "/library" }, { label: "Library" }];
}

function crumbsForNode(node: RefNode): PathCrumb[] {
  const segments = pathFor(node).slice("/library/".length).split("/");
  return crumbsFor(trailAtPath(segments), segments);
}

function crumbsFor(trail: readonly RefNode[], segments: readonly string[]): PathCrumb[] {
  const crumbs: PathCrumb[] = [{ label: "MIRIN", to: "/library" }];
  trail.forEach((item, index) => {
    const last = index === trail.length - 1 && trail.length === segments.length;
    crumbs.push(last ? { label: item.title } : { label: item.title, to: pathFor(item) });
  });
  if (trail.length < segments.length) {
    const missed = segments[trail.length] ?? "Missing";
    crumbs.push({ label: missed });
  }
  return crumbs;
}

function readSegments(splat: string): string[] | null {
  try {
    return splat
      .split("/")
      .filter(Boolean)
      .map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
}
