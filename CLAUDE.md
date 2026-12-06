# MIRIN

A personal workout tracker for logging progressive overload with minimal friction. It is a PWA and is also bundled as an iPhone app by Capacitor.

@PRODUCT.md

## Stack

- React 18, TypeScript, Vite, Tailwind CSS v4, react-router-dom v7
- Dexie (IndexedDB) is the source of truth. Logging writes locally first. Supabase handles auth and background sync (the `sync_documents` table) and is never on the mid-set path.
- three.js for the 3D physique, recharts for charts, fuse.js for exercise search
- Capacitor 8 for iOS (`ios/`, bundle id `app.mirin.ios`, OAuth scheme `mirin://auth/callback`)

## Layout

- `src/screens/`: one file per route (Today, Log, History, SplitEditor, Profile, ExerciseDetail, ...)
- `src/components/`: shared UI. Tests sit next to their code as `*.test.ts`.
- `src/lib/`: domain logic (overload, rotation, splits, records, receipt, units, macros, ...)
- `src/db/`: the Dexie schema and seed. `src/sync/` and `src/lib/sync/`: Supabase sync.
- `src/data/`: the exercise library and form videos (generated, see scripts)
- `src/features/`: anatomy, blueprint, library
- `supabase/`: migrations and the `delete-account` edge function
- `scripts/`: build and verify scripts (headless Playwright)

## Commands

```
npm run dev          # Vite dev server (Vite's default port; README examples use 5174)
npm run build        # tsc -b && vite build: run it to type-check
npm test             # vitest run
npm run verify:library | verify:splits | verify:rotation | verify:barbell | verify:form-videos
npm run ios:sync     # build, then cap sync ios
```

Before calling a change done, run `npm run build` and `npm test`. For UI changes, also check the rendered result with a headless capture (`node scripts/screenshot.mjs` with the dev server running, or the impeccable `shot` command below).

## Design rules

- `DESIGN.md` holds the locked palette and visual spec. Read the sections you need before any UI edit. Do not add colors, gradients or fonts outside it.
- Near-black grayscale with one off-white accent for the screen's single primary action. Numbers use tabular figures.
- No motivational copy, streaks, badges, confetti or emoji. Labels state facts.
- Tap targets of at least 44px. Respect `prefers-reduced-motion` on every animation.
- Run `npx impeccable detect src/` after UI work and treat failures as blockers.
- The impeccable design skill lives in `.cursor/skills/impeccable/` (start with `SKILL.md`). On Windows use `.cursor/skills/impeccable/scripts/impeccable.cmd`. More design skills are in `.agents/skills/`.

## Working rules

- Never drive the user's real desktop: no computer-use tools, no Claude in Chrome, no headed Playwright or any browser that shows a cursor on their machine. Check UI through code, tests or headless captures, and leave their windows, tabs and cursor alone.
- `TODO.md` is the current work list and `IDEAS.md` holds future ideas. `docs/app-store.md` covers App Store listing and review notes.
- Never commit or print `.env`. Its Supabase keys are documented in `.env.example`.
- Commit messages are one plain sentence describing the user-visible change, e.g. "Let a vertical swipe move the whole exercise."
