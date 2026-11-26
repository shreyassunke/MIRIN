import { useLiveQuery } from "dexie-react-hooks";
import { buildBlueprint } from "./build";
import { gatherInputs } from "./inputs";
import type { BlueprintLine } from "./types";

/** Undefined while IndexedDB is opening. Re-runs when a table the gather reads changes. */
export function useBlueprint(): BlueprintLine[] | undefined {
  return useLiveQuery(async () => buildBlueprint(await gatherInputs()), []);
}
