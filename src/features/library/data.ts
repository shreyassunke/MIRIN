import Fuse from "fuse.js";
import anatomy from "../../data/library/anatomy.json";
import mind from "../../data/library/mind.json";
import nutrition from "../../data/library/nutrition.json";
import programming from "../../data/library/programming.json";
import recovery from "../../data/library/recovery.json";
import {
  TOPIC_IDS,
  type LibraryEntry,
  type LibraryTopic,
  type TopicId,
} from "./types";

export const TOPICS: readonly LibraryTopic[] = [
  {
    id: "programming",
    title: "Programming",
    blurb: "Sets, effort, load, frequency, rest.",
  },
  {
    id: "nutrition",
    title: "Nutrition",
    blurb: "Protein, the rate of weight change, creatine.",
  },
  {
    id: "recovery",
    title: "Recovery",
    blurb: "Sleep, deloads, soreness, a missed day.",
  },
  {
    id: "anatomy",
    title: "Anatomy",
    blurb: "What each region does.",
  },
  {
    id: "mind",
    title: "Mind",
    blurb: "Targets, habits, and a plan for a hard day.",
  },
];

export const LIBRARY_ENTRIES: readonly LibraryEntry[] = [
  ...programming,
  ...nutrition,
  ...recovery,
  ...anatomy,
  ...mind,
];

const byId = new Map(LIBRARY_ENTRIES.map((entry) => [entry.id, entry]));

const byMuscleGroup = new Map<string, LibraryEntry>();
for (const entry of LIBRARY_ENTRIES) {
  for (const group of entry.related?.muscleGroups ?? []) {
    byMuscleGroup.set(group, entry);
  }
}

export function entryById(id: string): LibraryEntry | undefined {
  return byId.get(id);
}

export function entriesForTopic(topicId: TopicId): LibraryEntry[] {
  return LIBRARY_ENTRIES.filter((entry) => entry.topicId === topicId);
}

/** The entry before and after this one inside its topic, in library order. */
export function topicNeighbors(id: string): {
  previous: LibraryEntry | null;
  next: LibraryEntry | null;
} {
  const entry = byId.get(id);
  if (!entry) return { previous: null, next: null };
  const list = entriesForTopic(entry.topicId);
  const index = list.findIndex((row) => row.id === id);
  return {
    previous: list[index - 1] ?? null,
    next: list[index + 1] ?? null,
  };
}

/** The anatomy entry for a logged exercise's muscle label, when one exists. */
export function entryForMuscleGroup(muscleGroup: string): LibraryEntry | undefined {
  return byMuscleGroup.get(muscleGroup);
}

export function isTopicId(value: string): value is TopicId {
  return (TOPIC_IDS as readonly string[]).includes(value);
}

interface SearchDoc {
  entry: LibraryEntry;
  question: string;
  answer: string;
  topic: string;
  points: string;
}

const fuse = new Fuse<SearchDoc>(
  LIBRARY_ENTRIES.map((entry) => ({
    entry,
    question: entry.question,
    answer: entry.answer,
    topic: TOPICS.find((topic) => topic.id === entry.topicId)?.title ?? "",
    points: entry.points.map((point) => point.text).join(" "),
  })),
  {
    keys: [
      { name: "question", weight: 0.5 },
      { name: "answer", weight: 0.2 },
      { name: "topic", weight: 0.15 },
      { name: "points", weight: 0.15 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  },
);

/** Empty query returns every entry, in topic order. */
export function searchLibrary(query: string): LibraryEntry[] {
  const q = query.trim();
  if (!q) return [...LIBRARY_ENTRIES];
  return fuse.search(q).map((result) => result.item.entry);
}
