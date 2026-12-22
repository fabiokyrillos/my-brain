/** The words and the order of the moments in "Retrospectiva". No imports: the tests run it alone. */

const format = (date: string, parts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { ...parts, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** The weekday, the day and the month, all in full: the day of a paper read by itself. */
export const dayInFull = (date: string) => format(date, { weekday: "long", day: "numeric", month: "long" });
/** The weekday, short, and the day: the day of a paper under the name of its month. */
export const dayInShort = (date: string) => `${format(date, { weekday: "short" })}, ${Number(date.slice(8, 10))}`;
/** The name of a month, as a heading. */
export const monthName = (date: string) => format(date, { month: "long" }).replace(/^./, (c) => c.toUpperCase());

/** Who signs a paper: the member it is of, or both (`by` null). Nothing for one that is no longer a member. */
export function signature(members: { id: string; display_name: string }[], by: string | null) {
  const name = by === null ? "nós dois" : members.find((m) => m.id === by)?.display_name;
  return name ? `— ${name}` : null;
}

/** The moments by month, in the order they come in. `month`: "YYYY-MM". */
export function byMonth<T extends { happened_on: string }>(moments: T[]) {
  const months = new Map<string, T[]>();
  for (const m of moments) {
    const month = m.happened_on.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), m]);
  }
  return [...months].map(([month, those]) => ({ month, name: monthName(`${month}-01`), moments: those }));
}

/** One id at random, never `last` while there is another. */
export function another(ids: string[], last: string | null = null, random: () => number = Math.random): string | undefined {
  const others = ids.filter((id) => id !== last);
  const from = others.length > 0 ? others : ids;
  return from[Math.floor(random() * from.length)];
}
