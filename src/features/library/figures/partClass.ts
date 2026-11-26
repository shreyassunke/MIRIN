/** Shared by the four chalk figures. Inactive parts sit in muted ink. */
export function partClass(active: string, part: string) {
  return [
    "transition-colors duration-150 ease-out-expo motion-reduce:transition-none",
    active === part ? "text-ink" : "text-muted",
  ].join(" ");
}
