/**
 * What the control of an open fold says, in the place of `label`, which is already on the screen by then: "Ver menos" when
 * it holds the rest of a list that shows its first rows, `less` when it has its own words, and else "Esconder" for "Ver".
 */
export function openLabel(label: string, { rest = false, less }: { rest?: boolean; less?: string } = {}) {
  if (less) return less;
  return rest ? "Ver menos" : label.replace(/^Ver /, "Esconder ");
}
