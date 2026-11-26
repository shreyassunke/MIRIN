import type { CreatorId } from "../../lib/formVideos";

/** Read-only topics, in the order the index shows them. */
export const TOPIC_IDS = [
  "programming",
  "nutrition",
  "recovery",
  "anatomy",
  "mind",
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];

export interface LibraryTopic {
  id: TopicId;
  title: string;
  blurb: string;
}

export const FIGURE_IDS = [
  "dose-steps",
  "protein-break",
  "hours-awake",
  "habit-curve",
] as const;

export type FigureId = (typeof FIGURE_IDS)[number];

export interface LibraryFigure {
  id: FigureId;
  /** What the drawing shows. The same claim is in a cited point. */
  caption: string;
}

export interface LibraryAnatomy {
  /** File names under public/anatomy/svg/. */
  svgs: string[];
  caption: string;
}

export interface LibrarySource {
  id: string;
  authors: string;
  year: number;
  title: string;
  journal: string;
  doi?: string;
  url: string;
}

/** A claim that is allowed to ship. `verified` stays true; the checker rejects anything else. */
export interface LibraryPoint {
  text: string;
  /** Id of a source on the same entry. */
  source: string;
  verified: true;
}

export interface LibraryClip {
  videoId: string;
  creator: CreatorId;
  label?: string;
  start?: number;
  end?: number;
}

export interface LibraryRelated {
  exerciseIds?: string[];
  /** `Exercise.muscleGroup` labels that should open this entry. */
  muscleGroups?: string[];
  route?: string;
  routeLabel?: string;
}

export interface LibraryEntry {
  id: string;
  topicId: TopicId;
  question: string;
  /** Short enough to sit on the trailing edge of the index row. */
  answer: string;
  /** Product context. Not a research claim, so it carries no citation. */
  aside?: string;
  points: LibraryPoint[];
  sources: LibrarySource[];
  clips?: LibraryClip[];
  figure?: LibraryFigure;
  anatomy?: LibraryAnatomy;
  related?: LibraryRelated;
  /** Other entries this one depends on. Ids only; the checker rejects unknowns. */
  connects?: string[];
}
