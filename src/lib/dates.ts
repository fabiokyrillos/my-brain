import { DATES, type Expiry } from "./expiries.ts";
import { type HouseDate, ageText, dayText, kindLabel } from "./house.ts";
import { counted } from "./text.ts";
import { weekdayName } from "./time.ts";

/**
 * "Datas": the important dates and what expires, put together only here, in the order in which they come. How far each is
 * comes from `dates_overview` and `expiries`; no day is counted. No secrets. Tested in dates.test.ts.
 */

// The filter, in the address -----------------------------------------------------------------------------------------

export const SHOWN = { tudo: "Tudo", datas: "Datas", vencimentos: "Vencimentos" } as const;
export type Shown = keyof typeof SHOWN;
export const SHOWN_KEYS = Object.keys(SHOWN) as Shown[];
export const shownOf = (asked: unknown): Shown => (asked === "datas" || asked === "vencimentos" ? asked : "tudo");
export const datesHref = (shown: Shown) => (shown === "tudo" ? DATES : `${DATES}&tipo=${shown}`);

// The parts of the page ----------------------------------------------------------------------------------------------

export type DateLine = { kind: "date"; key: string; day: string; days: number; title: string; date: HouseDate };
export type ExpiryLine = { kind: "expiry"; key: string; day: string; days: number; title: string; expiry: Expiry };
export type Line = DateLine | ExpiryLine;

/** How far "Próximos 30 dias" looks. */
export const SOON = 30;

const byDay = (a: Line, b: Line) => a.day.localeCompare(b.day) || a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title, "pt-BR");

/**
 * `next`: the nearest important date, with every other of its day, which no list says again; `expired`: the latest first;
 * `soon` and `later`: both kinds, by day; `passed`: the dates of once that are behind, the latest first.
 */
export function datesPage(dates: HouseDate[], expiries: Expiry[], shown: Shown = "tudo") {
  const ofDates = (shown === "vencimentos" ? [] : dates).map((d): DateLine => ({ kind: "date", key: d.date_id, day: d.next_on, days: d.days_until, title: d.title, date: d }));
  const ofExpiries = (shown === "datas" ? [] : expiries).map((x): ExpiryLine => ({ kind: "expiry", key: x.entry_id, day: x.expires_on, days: x.days_left, title: x.title, expiry: x }));
  const ahead = ofDates.filter((d) => d.days >= 0).sort(byDay);
  const next = ahead.filter((d) => d.day === ahead[0].day);
  const rest: Line[] = [...ahead.slice(next.length), ...ofExpiries.filter((x) => x.expiry.state !== "expired")].sort(byDay);
  return {
    next,
    expired: ofExpiries.filter((x) => x.expiry.state === "expired").sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title, "pt-BR")),
    soon: rest.filter((x) => x.days <= SOON),
    later: rest.filter((x) => x.days > SOON),
    passed: ofDates.filter((d) => d.days < 0).sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title, "pt-BR")),
  };
}

// The words ----------------------------------------------------------------------------------------------------------

const upper = (words: string) => words[0].toUpperCase() + words.slice(1);

/** How far the next date is: "hoje", "amanhã", or a number and its unit. */
export const farOf = (days: number): { words: string } | { n: number } => (days === 0 ? { words: "hoje" } : days === 1 ? { words: "amanhã" } : { n: days });

/** What the card says of a date: "Faz 34 anos"; "Data comemorativa · 9 anos"; or only its kind. */
export function nextWords(d: Pick<HouseDate, "kind" | "turning">) {
  const age = ageText(d);
  return d.kind === "birthday" && age ? upper(age) : [kindLabel(d.kind), age].filter(Boolean).join(" · ");
}

/** The day of the card: "terça-feira, 29 de dezembro", with its year when it is more than a year away. */
export const nextDay = (d: Pick<HouseDate, "next_on" | "days_until">) => `${weekdayName(d.next_on)}, ${dayText(d.next_on, "long", d.days_until > 365)}`;

/** `warns`: the first of `words` is that of something that has expired or is inside its days of warning. */
export type Details = { words: string[]; warns: boolean };

/**
 * The one line under the name of a date or of what expires. Near: "em 11 dias · sexta · 9 anos", "vence em 18 dias".
 * A date that is over: its year, and what it is. Further away: "faz 6 anos", "vencimento · 2 arquivos", after the year when it is not that of `today`.
 */
export function lineDetails(line: Line, today: string): Details {
  const near = line.days <= SOON;
  const year = near || line.day.startsWith(today.slice(0, 4)) ? null : line.day.slice(0, 4);
  const said = (words: (string | null | false)[], warns = false) => ({ words: words.filter((w): w is string => Boolean(w)), warns });
  if (line.kind === "date") {
    const { date } = line;
    const age = ageText(date);
    if (line.days < 0) return said([line.day.slice(0, 4), kindLabel(date.kind).toLowerCase()]);
    if (!near) return said([year, age ?? kindLabel(date.kind).toLowerCase()]);
    return said([line.days === 0 ? "hoje" : line.days === 1 ? "amanhã" : `em ${line.days} dias`, weekdayName(line.day).replace("-feira", ""), age]);
  }
  const { expiry } = line;
  const warns = expiry.state !== "later";
  const more = [expiry.files > 0 && counted(expiry.files, "arquivo", "arquivos"), expiry.visibility === "private" && "só seu"];
  return said(warns ? [expiresWords(line.days), year, ...more] : [year, near ? expiresWords(line.days) : "vencimento", ...more], warns);
}

/** "vence em 18 dias", "vence hoje", "venceu há 9 dias". */
function expiresWords(days: number) {
  if (days < 0) return days === -1 ? "venceu ontem" : `venceu há ${-days} dias`;
  return days === 0 ? "vence hoje" : days === 1 ? "vence amanhã" : `vence em ${days} dias`;
}
