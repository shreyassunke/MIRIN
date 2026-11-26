// Validates src/data/library/*.json. Run after editing by hand:
// `npm run verify:library`.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "src", "data", "library");
const SVG_DIR = join(ROOT, "public", "anatomy", "svg");
const EXERCISES = join(ROOT, "src", "data", "exercises.json");

const TOPIC_IDS = ["programming", "nutrition", "recovery", "anatomy", "mind"];
const FIGURE_IDS = ["dose-steps", "protein-break", "hours-awake", "habit-curve"];
const CREATOR_IDS = ["nippard", "athleanx", "plitt"];
const VIDEO_ID = /^[\w-]{11}$/;
const SOURCE_FIELDS = ["id", "authors", "year", "title", "journal", "doi", "url"];

const files = readdirSync(DIR).filter((name) => name.endsWith(".json"));
const libraryIds = new Set(
  JSON.parse(readFileSync(EXERCISES, "utf8")).map((row) => row.id),
);

const errors = [];
const entries = [];

for (const file of files) {
  const rows = JSON.parse(readFileSync(join(DIR, file), "utf8"));
  if (!Array.isArray(rows)) {
    errors.push(`${file}: expected an array`);
    continue;
  }
  rows.forEach((row, i) => entries.push({ file, at: `${file}[${i}]`, row }));
}

const seenIds = new Map();
const sourceById = new Map();

for (const { at, row } of entries) {
  if (!row.id || seenIds.has(row.id)) {
    errors.push(`${at}: missing or duplicate id "${row.id ?? ""}"`);
  }
  seenIds.set(row.id, at);

  if (!TOPIC_IDS.includes(row.topicId)) {
    errors.push(`${at}: unknown topic "${row.topicId}"`);
  }
  if (typeof row.question !== "string" || !row.question.trim()) {
    errors.push(`${at}: question is required`);
  }
  if (typeof row.answer !== "string" || !row.answer.trim()) {
    errors.push(`${at}: answer is required`);
  }
  if (row.aside !== undefined && typeof row.aside !== "string") {
    errors.push(`${at}: aside must be a string`);
  }

  if (!Array.isArray(row.points) || row.points.length === 0) {
    errors.push(`${at}: needs at least one point`);
  }
  if (!Array.isArray(row.sources) || row.sources.length === 0) {
    errors.push(`${at}: needs at least one source`);
  }

  const sourceIds = new Set();
  for (const [i, source] of (row.sources ?? []).entries()) {
    const where = `${at}.sources[${i}]`;
    if (!source.id || sourceIds.has(source.id)) {
      errors.push(`${where}: missing or duplicate source id`);
    }
    sourceIds.add(source.id);
    if (typeof source.authors !== "string" || !source.authors.trim()) {
      errors.push(`${where}: authors required`);
    }
    if (!Number.isInteger(source.year) || source.year < 1900 || source.year > 2100) {
      errors.push(`${where}: year must be a four-digit-range integer`);
    }
    if (typeof source.title !== "string" || !source.title.trim()) {
      errors.push(`${where}: title required`);
    }
    if (typeof source.journal !== "string" || !source.journal.trim()) {
      errors.push(`${where}: journal required`);
    }
    if (typeof source.url !== "string" || !/^https:\/\//.test(source.url)) {
      errors.push(`${where}: url must be https`);
    }
    if (source.doi !== undefined && !/^10\.\S+$/.test(source.doi)) {
      errors.push(`${where}: doi must start with 10.`);
    }
    if (!source.doi && !source.url) {
      errors.push(`${where}: needs a doi or a url`);
    }
    const extra = Object.keys(source).filter((key) => !SOURCE_FIELDS.includes(key));
    if (extra.length) errors.push(`${where}: unexpected field(s) ${extra.join(", ")}`);

    const prior = sourceById.get(source.id);
    const signature = JSON.stringify(source);
    if (prior && prior !== signature) {
      errors.push(`${where}: source "${source.id}" does not match its other copy`);
    }
    sourceById.set(source.id, signature);
  }

  const used = new Set();
  for (const [i, point] of (row.points ?? []).entries()) {
    const where = `${at}.points[${i}]`;
    if (typeof point.text !== "string" || !point.text.trim()) {
      errors.push(`${where}: text required`);
    }
    if (point.verified !== true) {
      errors.push(`${where}: verified must be true`);
    }
    if (!sourceIds.has(point.source)) {
      errors.push(`${where}: source "${point.source}" is not on this entry`);
    }
    used.add(point.source);
    const extra = Object.keys(point).filter(
      (key) => !["text", "source", "verified"].includes(key),
    );
    if (extra.length) errors.push(`${where}: unexpected field(s) ${extra.join(", ")}`);
  }
  for (const id of sourceIds) {
    if (!used.has(id)) errors.push(`${at}: source "${id}" is never cited`);
  }

  for (const [i, clip] of (row.clips ?? []).entries()) {
    const where = `${at}.clips[${i}]`;
    if (!VIDEO_ID.test(clip.videoId ?? "")) {
      errors.push(`${where}: "${clip.videoId}" is not an 11-character video id`);
    }
    if (!CREATOR_IDS.includes(clip.creator)) {
      errors.push(`${where}: unknown creator "${clip.creator}"`);
    }
    for (const key of ["start", "end"]) {
      const value = clip[key];
      if (value === undefined) continue;
      if (!Number.isInteger(value) || value < 0) {
        errors.push(`${where}: ${key} must be a whole number of seconds`);
      }
    }
  }

  if (row.figure) {
    if (!FIGURE_IDS.includes(row.figure.id)) {
      errors.push(`${at}: unknown figure "${row.figure.id}"`);
    }
    if (typeof row.figure.caption !== "string" || !row.figure.caption.trim()) {
      errors.push(`${at}: figure caption required`);
    }
  }

  for (const file of row.anatomy?.svgs ?? []) {
    if (!existsSync(join(SVG_DIR, file))) {
      errors.push(`${at}: missing anatomy svg public/anatomy/svg/${file}`);
    }
  }
  if (row.anatomy && (!row.anatomy.caption || !row.anatomy.caption.trim())) {
    errors.push(`${at}: anatomy caption required`);
  }

  for (const id of row.related?.exerciseIds ?? []) {
    if (!libraryIds.has(id)) errors.push(`${at}: related exercise "${id}" is not in the library`);
  }
  if (row.related?.route && !row.related.route.startsWith("/")) {
    errors.push(`${at}: related route must be an in-app path`);
  }

  if (row.connects !== undefined) {
    if (!Array.isArray(row.connects)) {
      errors.push(`${at}: connects must be an array of entry ids`);
    } else {
      for (const id of row.connects) {
        if (id === row.id) errors.push(`${at}: connects includes itself`);
      }
    }
  }
}

for (const { at, row } of entries) {
  for (const id of row.connects ?? []) {
    if (!seenIds.has(id)) errors.push(`${at}: connects "${id}" is not an entry`);
  }
}

const covered = new Set(entries.map(({ row }) => row.topicId));
for (const topic of TOPIC_IDS) {
  if (!covered.has(topic)) errors.push(`topic "${topic}" has no entries`);
}

if (errors.length) {
  console.error(`library has ${errors.length} problem(s):`);
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}

const points = entries.reduce((n, { row }) => n + row.points.length, 0);
const clips = entries.reduce((n, { row }) => n + (row.clips?.length ?? 0), 0);
console.log(
  `${entries.length} entries, ${points} cited points, ${clips} clips, ${sourceById.size} sources.`,
);
