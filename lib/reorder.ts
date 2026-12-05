// The ↑ ↓ buttons on the Services and Staff lists (spec 3.2): the ids in their new
// order after moving one up or down. Unchanged at either end, or for an unknown id.
export function moveInOrder(ids: string[], id: string, direction: "up" | "down"): string[] {
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
