import { phaseLines } from "./rules/phase";
import { proteinLines } from "./rules/protein";
import { recoveryLines } from "./rules/recovery";
import { trainingLines } from "./rules/training";
import { CHAPTERS, type BlueprintInputs, type BlueprintLine, type ChapterId } from "./types";

const ORDER = new Map(CHAPTERS.map((chapter, index) => [chapter.id, index]));

/** Every line, chapters in display order. Under 18, the phase chapter is absent. */
export function buildBlueprint(input: BlueprintInputs): BlueprintLine[] {
  const lines = [
    ...phaseLines(input),
    ...proteinLines(input),
    ...trainingLines(input),
    ...recoveryLines(),
  ];
  return lines.sort((a, b) => (ORDER.get(a.chapter) ?? 0) - (ORDER.get(b.chapter) ?? 0));
}

export function linesForChapter(lines: BlueprintLine[], chapter: ChapterId): BlueprintLine[] {
  return lines.filter((line) => line.chapter === chapter);
}

export function linesForEntry(lines: BlueprintLine[], entryId: string): BlueprintLine[] {
  return lines.filter((line) => line.entryId === entryId);
}
