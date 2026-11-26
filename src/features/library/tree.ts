import { entryById } from "./data";

/** Chalk diagrams. One per root. No second hue. */
export const DIAGRAMS = ["training", "nutrition", "recovery", "system"] as const;

export type DiagramId = (typeof DIAGRAMS)[number];

export interface RefPart {
  /** One sentence. The diagram lights `part` while this sentence is the one being read. */
  text: string;
  part: string;
}

export interface RefNode {
  slug: string;
  title: string;
  /** One or two sentences. When `parts` is set, this is those sentences joined. */
  summary: string;
  /** The one line on the parent row. */
  blurb: string;
  visual?: DiagramId;
  parts?: readonly RefPart[];
  /** Cited leaf. The entry body renders under the summary. */
  entryId?: string;
  /** Clip page. Plays that entry's clips. Not itself an entry leaf. */
  clipsFrom?: string;
  children?: readonly RefNode[];
}

interface NodeInput {
  slug: string;
  title: string;
  blurb: string;
  summary?: string;
  visual?: DiagramId;
  parts?: readonly RefPart[];
  entryId?: string;
  clipsFrom?: string;
  children?: readonly NodeInput[];
}

function node(input: NodeInput): RefNode {
  const summary = input.parts?.length
    ? input.parts.map((part) => part.text).join(" ")
    : (input.summary ?? "");
  return {
    slug: input.slug,
    title: input.title,
    summary,
    blurb: input.blurb,
    visual: input.visual,
    parts: input.parts,
    entryId: input.entryId,
    clipsFrom: input.clipsFrom,
    children: input.children?.map(node),
  };
}

export const ROOTS: readonly RefNode[] = [
  node({
    slug: "training",
    title: "Training",
    blurb: "Muscle, movement, endurance, and the week.",
    visual: "training",
    parts: [
      {
        text: "Training is the work that builds muscle, keeps a movement usable, and raises endurance.",
        part: "work",
      },
      {
        text: "A split is which of that work is placed on which day.",
        part: "split",
      },
    ],
    children: [
      node({
        slug: "gym-splits",
        title: "Gym splits",
        blurb: "Push pull legs, upper lower, full body.",
        summary: "How the week's muscles are divided across days.",
        children: [
          node({
            slug: "push-pull-legs",
            title: "Push pull legs",
            blurb: "Presses, pulls, and the legs.",
            summary: "Pressing, pulling, and the legs, each on its own day.",
          }),
          node({
            slug: "upper-lower",
            title: "Upper lower",
            blurb: "Upper body, then lower.",
            summary: "The upper body and the lower body, on alternating days.",
          }),
          node({
            slug: "full-body",
            title: "Full body",
            blurb: "Every region, one session.",
            summary: "Every region trained in one session.",
          }),
        ],
      }),
      node({
        slug: "calisthenics",
        title: "Calisthenics",
        blurb: "Strength work with body weight.",
        summary: "Strength work done against body weight.",
      }),
      node({
        slug: "cardio",
        title: "Cardio",
        blurb: "The heart and the lungs.",
        summary: "Sessions whose target is the heart and the lungs.",
      }),
      node({
        slug: "programming",
        title: "Programming",
        blurb: "Sets, effort, load, rest, progression.",
        summary:
          "How many sets, how hard, how heavy, how often, how long to rest, and how the load moves forward.",
        children: [
          node({
            slug: "weekly-sets",
            title: "Weekly sets",
            blurb: "10+ hard sets in a week.",
            summary: "Hard sets for one muscle, counted across the week.",
            entryId: "weekly-sets",
          }),
          node({
            slug: "proximity",
            title: "Proximity",
            blurb: "Stop with 1–2 reps left.",
            summary: "How close to failure a working set is meant to end.",
            entryId: "proximity",
          }),
          node({
            slug: "load",
            title: "Load",
            blurb: "Heavy and light can match.",
            summary:
              "Whether a heavier load builds more muscle than a lighter one, when the sets are hard.",
            entryId: "load",
          }),
          node({
            slug: "frequency",
            title: "Frequency",
            blurb: "The week's sets come first.",
            summary: "How often a muscle is trained once the week's sets are chosen.",
            entryId: "frequency",
          }),
          node({
            slug: "rest-intervals",
            title: "Rest",
            blurb: "3 minutes beat 1.",
            summary: "How long to rest between working sets.",
            entryId: "rest-intervals",
          }),
          node({
            slug: "warmup",
            title: "Warm-up",
            blurb: "Dynamic, before the work.",
            summary: "What to do before the first working set.",
            entryId: "warmup",
          }),
          node({
            slug: "progression",
            title: "Progression",
            blurb: "More weight, or more reps.",
            summary: "The next session adds weight, or it adds reps.",
            entryId: "progression",
          }),
        ],
      }),
      node({
        slug: "anatomy",
        title: "Anatomy",
        blurb: "Chest, shoulders, back, arms, legs, core.",
        summary: "What the chest, shoulders, back, arms, legs, and core do.",
        children: [
          node({
            slug: "chest",
            title: "Chest",
            blurb: "Two heads.",
            summary: "How the chest is put together.",
            entryId: "chest",
          }),
          node({
            slug: "shoulders",
            title: "Shoulders",
            blurb: "Three parts.",
            summary: "How the shoulder is divided.",
            entryId: "shoulders",
          }),
          node({
            slug: "back",
            title: "Back",
            blurb: "Adduct and extend.",
            summary: "What the latissimus does.",
            entryId: "back",
          }),
          node({
            slug: "arms",
            title: "Arms",
            blurb: "Supinate and extend.",
            summary: "What the biceps and the triceps do.",
            entryId: "arms",
          }),
          node({
            slug: "legs",
            title: "Legs",
            blurb: "Hip and knee.",
            summary: "What the thighs do at the hip and the knee.",
            entryId: "legs",
          }),
          node({
            slug: "core",
            title: "Core",
            blurb: "Flex the trunk.",
            summary: "What the abdominal wall does.",
            entryId: "core",
          }),
        ],
      }),
    ],
  }),
  node({
    slug: "nutrition",
    title: "Nutrition",
    blurb: "Eating, and the phase body weight is in.",
    visual: "nutrition",
    parts: [
      {
        text: "A day of eating is protein, carbohydrate, fat, fiber, and micronutrients.",
        part: "plate",
      },
      {
        text: "The phase is whether body weight is set to rise, hold, or fall.",
        part: "phase",
      },
    ],
    children: [
      node({
        slug: "bulk",
        title: "Bulk",
        blurb: "A phase for gaining weight.",
        summary: "A phase aimed at gaining body weight.",
      }),
      node({
        slug: "lean-bulk",
        title: "Lean bulk",
        blurb: "A slow gain.",
        summary: "A gain held to a slow weekly rate.",
      }),
      node({
        slug: "recomp",
        title: "Recomp",
        blurb: "Weight held, training continues.",
        summary: "Body weight held near where it is, while training continues.",
      }),
      node({
        slug: "cut",
        title: "Cut",
        blurb: "A phase for losing weight.",
        summary: "A phase aimed at losing body weight.",
      }),
      node({
        slug: "meal-prep",
        title: "Meal prep",
        blurb: "Food portioned ahead of the day.",
        summary: "Meals portioned before the day they are eaten.",
      }),
      node({
        slug: "watch-outs",
        title: "What to watch out for",
        blurb: "What takes a phase off its rate.",
        summary: "The things that move a phase off its rate.",
      }),
      node({
        slug: "supplements",
        title: "Supplements",
        blurb: "Creatine is the cited dose.",
        summary: "Doses this library is willing to cite.",
        children: [
          node({
            slug: "creatine",
            title: "Creatine",
            blurb: "3–5 g a day.",
            summary: "How much creatine, taken daily.",
            entryId: "creatine",
          }),
        ],
      }),
      node({
        slug: "protein",
        title: "Protein",
        blurb: "The day, and one meal.",
        summary: "Protein across the day, and protein in one meal.",
        children: [
          node({
            slug: "daily-protein",
            title: "Daily protein",
            blurb: "1.6 g/kg in a day.",
            summary: "How much protein a day is, per kilogram of body weight.",
            entryId: "daily-protein",
          }),
          node({
            slug: "protein-meal",
            title: "One meal",
            blurb: "0.4 g/kg in one meal.",
            summary: "How much protein one meal is asked to hold.",
            entryId: "protein-meal",
          }),
        ],
      }),
      node({
        slug: "rate-of-change",
        title: "Rate of change",
        blurb: "How fast body weight is set to move.",
        summary: "The weekly change in body weight the phase is aiming at.",
        children: [
          node({
            slug: "energy-balance",
            title: "Weekly rate",
            blurb: "0.25–1% of body weight a week.",
            summary: "How fast body weight is set to change, as a percent per week.",
            entryId: "energy-balance",
          }),
        ],
      }),
    ],
  }),
  node({
    slug: "recovery",
    title: "Recovery",
    blurb: "Sleep, and the rest between sessions.",
    visual: "recovery",
    parts: [
      {
        text: "Recovery is the rest a later session depends on.",
        part: "between",
      },
      {
        text: "Sleep is the largest share of it, and the floor used here is 8 hours.",
        part: "hours",
      },
    ],
    children: [
      node({
        slug: "quality-sleep",
        title: "Quality sleep",
        blurb: "A short night costs about 7.6%.",
        summary: "What a short night does to the next session of lifting.",
        entryId: "sleep",
      }),
      node({
        slug: "stretching",
        title: "Stretching",
        blurb: "Length, apart from the working sets.",
        summary: "Lengthening work, held apart from the working sets.",
      }),
      node({
        slug: "meditation",
        title: "Meditation",
        blurb: "Quiet practice, off the session.",
        summary: "A seated practice, off to the side of the session.",
      }),
      node({
        slug: "sauna",
        title: "Sauna",
        blurb: "Heat, after the training.",
        summary: "Heat, after the training is done.",
      }),
      node({
        slug: "deloading",
        title: "Deloading",
        blurb: "Less stress, on purpose.",
        summary: "A planned week of less training stress.",
        entryId: "deload",
      }),
      node({
        slug: "soreness",
        title: "Soreness",
        blurb: "Soreness is not the growth.",
        summary: "Whether a sore muscle is a muscle that grew.",
        entryId: "muscle-damage",
      }),
    ],
  }),
  node({
    slug: "system",
    title: "System",
    blurb: "An hour, the food, and 8 hours of sleep.",
    visual: "system",
    parts: [
      {
        text: "One hour a day is set aside for training.",
        part: "hour",
      },
      {
        text: "Food is prepared before the day that needs it.",
        part: "food",
      },
      {
        text: "Sleep is at least 8 hours.",
        part: "sleep",
      },
    ],
    children: [
      node({
        slug: "life-is-getting-harder",
        title: "Life is getting harder",
        blurb: "What the later years of training change.",
        summary: "What gets harder as the years of training add up.",
      }),
      node({
        slug: "greg-plitt-talks",
        title: "Greg Plitt talks",
        blurb: "Two clips. Not a cited result.",
        summary: "Two talks from Greg Plitt. They are clips, not a cited result.",
        clipsFrom: "hard-day",
      }),
      node({
        slug: "self-sabotage",
        title: "Dealing with self-sabotage and excuses",
        blurb: "If-then, and a plan for a hard day.",
        summary: "A decision made before the moment the session would be skipped.",
        children: [
          node({
            slug: "if-then",
            title: "If, then",
            blurb: "A cue and an action, decided ahead.",
            summary: "An action tied to a cue, written before the cue shows up.",
            entryId: "if-then",
          }),
          node({
            slug: "hard-day",
            title: "A hard day",
            blurb: "The plan is already written.",
            summary: "What is already decided on a day that is hard to start.",
            entryId: "hard-day",
          }),
        ],
      }),
      node({
        slug: "routine-templates",
        title: "Routine templates",
        blurb: "A week written down first.",
        summary: "A week of training written down before the first day of it.",
      }),
      node({
        slug: "momentum-tracking",
        title: "Momentum tracking",
        blurb: "Targets, habits, and a missed day.",
        summary: "A target, the time a habit takes to hold, and what a missed day does.",
        children: [
          node({
            slug: "targets",
            title: "Targets",
            blurb: "Specific, and hard.",
            summary: "What a target has to name, and how hard it has to be.",
            entryId: "targets",
          }),
          node({
            slug: "habits",
            title: "Habits",
            blurb: "About 66 days.",
            summary: "How long a repeated action takes before it holds on its own.",
            entryId: "habits",
          }),
          node({
            slug: "missed-day",
            title: "A missed day",
            blurb: "One miss does not reset it.",
            summary: "What one day off does to a habit that is already repeating.",
            entryId: "missed-day",
          }),
        ],
      }),
    ],
  }),
];

export function walk(nodes: readonly RefNode[] = ROOTS): RefNode[] {
  const out: RefNode[] = [];
  for (const item of nodes) {
    out.push(item);
    if (item.children) out.push(...walk(item.children));
  }
  return out;
}

/** The node at these slugs, or null when any segment misses. */
export function nodeAtPath(segments: readonly string[]): RefNode | null {
  if (segments.length === 0) return null;
  let nodes: readonly RefNode[] = ROOTS;
  let current: RefNode | null = null;
  for (const slug of segments) {
    const next = nodes.find((item) => item.slug === slug);
    if (!next) return null;
    current = next;
    nodes = next.children ?? [];
  }
  return current;
}

/** Resolved prefix. Stops at the first slug that is not a child. */
export function trailAtPath(segments: readonly string[]): RefNode[] {
  const trail: RefNode[] = [];
  let nodes: readonly RefNode[] = ROOTS;
  for (const slug of segments) {
    const next = nodes.find((item) => item.slug === slug);
    if (!next) break;
    trail.push(next);
    nodes = next.children ?? [];
  }
  return trail;
}

function segmentsOf(target: RefNode, nodes: readonly RefNode[] = ROOTS): string[] | null {
  for (const item of nodes) {
    if (item === target) return [item.slug];
    if (!item.children) continue;
    const nested = segmentsOf(target, item.children);
    if (nested) return [item.slug, ...nested];
  }
  return null;
}

export function pathFor(target: RefNode): string {
  const segments = segmentsOf(target);
  if (!segments) throw new Error(`Missing library node: ${target.slug}`);
  return `/library/${segments.join("/")}`;
}

const entryPaths = new Map<string, string>();
for (const item of walk()) {
  if (!item.entryId) continue;
  entryPaths.set(item.entryId, pathFor(item));
}

export function pathForEntry(entryId: string): string | null {
  return entryPaths.get(entryId) ?? null;
}

/** Clips for a clip page. Only the creator the page names. */
export function clipsFor(item: RefNode) {
  if (!item.clipsFrom) return [];
  return (entryById(item.clipsFrom)?.clips ?? []).filter((clip) => clip.creator === "plitt");
}
