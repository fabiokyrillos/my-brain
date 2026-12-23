import { counted, fold } from "./text.ts";
import { daysBetween, localParts, relativeDay, shortDay } from "./time.ts";
import { AREAS, AREA_KEYS, type Area } from "./vocab.ts";

/** The words of the records ("Registros"), and how their list is put together: by time, by area, by person. Tested in entries.test.ts. */

const format = (date: string, parts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { ...parts, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** When it happened, in full, on its own page. The time stays out when it is only the 12:00 of a record that has none. */
export function happened(at: string, timeZone: string) {
  const { date, time } = localParts(at, timeZone);
  const day = `${format(date, { weekday: "long" }).replace("-feira", "")}, ${format(date, { day: "numeric", month: "long", year: "numeric" })}`;
  return time === "12:00" ? day : `${day} · ${time}`;
}

const SAID: Record<string, string> = { app: "pela conversa do app", whatsapp: "pelo WhatsApp" };
/** Where and when it was said, under the person's own words. When it was imported says nothing about it. */
export function said(source: string, at: string, timeZone: string, today: string) {
  if (!SAID[source]) return "importado";
  const { date, time } = localParts(at, timeZone);
  return `${SAID[source]} · ${shortDay(date, today.slice(0, 4))}, ${time}`;
}

// The list, a line of time ------------------------------------------------------------------------------------------

/** On its card: "seg, 14 dez", with the year when it is not this one. */
export const cardDay = (date: string, today: string) => `${format(date, { weekday: "short" }).replace(".", "")}, ${shortDay(date, today.slice(0, 4))}`;

/** On Hoje, in a row: "hoje", "ontem", "amanhã", then "14 dez", with the year when it is not this one. */
export const nearDay = (date: string, today: string) => (Math.abs(daysBetween(date, today)) <= 1 ? relativeDay(date, today) : shortDay(date, today.slice(0, 4)));

/** The part of the list that a local day is in. A week starts on Monday; what it has no more of is in its month. */
export function groupOf(date: string, today: string): { key: string; name: string } {
  const ago = daysBetween(date, today);
  if (ago < 0) return { key: "later", name: "Mais adiante" };
  if (ago === 0) return { key: "today", name: "Hoje" };
  if (ago === 1) return { key: "yesterday", name: "Ontem" };
  const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  if (ago <= sinceMonday) return { key: "week", name: "Esta semana" };
  const month = format(date, { month: "long" });
  return { key: date.slice(0, 7), name: `${month[0].toUpperCase()}${month.slice(1)}${date.slice(0, 4) === today.slice(0, 4) ? "" : ` de ${date.slice(0, 4)}`}` };
}

type Dated = { occurred_at: string };
/** The rows of a page, newest first, in their groups. `all`: every row of the list, of which the count of a group is made. */
export function groups<T extends Dated>(rows: T[], all: Dated[], today: string, timeZone: string) {
  const of = (row: Dated) => groupOf(localParts(row.occurred_at, timeZone).date, today);
  const many = new Map<string, number>();
  for (const row of all) {
    const { key } = of(row);
    many.set(key, (many.get(key) ?? 0) + 1);
  }
  const found: { key: string; name: string; count: number; rows: T[] }[] = [];
  for (const row of rows) {
    const group = of(row);
    if (found.at(-1)?.key !== group.key) found.push({ ...group, count: many.get(group.key) ?? 0, rows: [] });
    found.at(-1)?.rows.push(row);
  }
  return found;
}

/** The areas that have a record and how many, the most used first. */
export function areasOf(rows: { area: string | null }[]) {
  const many = (area: Area) => rows.filter((r) => r.area === area).length;
  return AREA_KEYS.map((area) => ({ area, count: many(area) }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** The people to choose from. The two members may each have written down the same one: that is one name, with both ids. */
export function peopleOf(rows: { id: string; name: string }[]) {
  const people = new Map<string, { name: string; ids: string[] }>();
  for (const { id, name } of rows) {
    const same = people.get(fold(name));
    if (same) same.ids.push(id);
    else people.set(fold(name), { name, ids: [id] });
  }
  return [...people.values()].map((p) => ({ ...p, ids: p.ids.sort() })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** Above the list: "23 registros", "8 registros em Saúde". `most`: the search stopped there. */
export const listed = (n: number, { area, person, most }: { area?: Area | null; person?: string | null; most?: number } = {}) =>
  `${most && n >= most ? `Os ${most} primeiros registros` : counted(n, "registro", "registros")}${area ? ` em ${AREAS[area]}` : ""}${person ? ` com ${person}` : ""}`;
