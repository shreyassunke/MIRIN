// Device-only storage, scoped to the signed-in account. No cloud sync.
export type Reflection = { id: string; date: string; mood: string; prompt: string; text: string };
export type TrainingAgreement = { selected: string[]; custom: string };
const key = (userId: string, kind: string) => `mirin.culture.v1.${userId}.${kind}`;
export function readCulture<T>(userId: string, kind: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key(userId, kind));
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch { return fallback; }
}
export function writeCulture<T>(userId: string, kind: string, value: T): boolean {
  if (!userId) return false;
  try { localStorage.setItem(key(userId, kind), JSON.stringify(value)); return true; }
  catch { return false; }
}
export function clearCulture(userId: string): void {
  if (!userId) return;
  try {
    localStorage.removeItem(key(userId, "reflections"));
    localStorage.removeItem(key(userId, "agreement"));
  } catch { /* Storage may be unavailable. */ }
}
