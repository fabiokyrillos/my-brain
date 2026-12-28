import { addDays, isDate, shortDay } from "./time.ts";

/** To put off a reminder or a chore: the days that are offered, which ones may be, and the words. No secret: the browser uses it too. */

export type PutOffKind = "reminder" | "chore";
export type Choice = { label: string; day: string };

/** The Monday after a day: a week later when it is one. */
const nextMonday = (today: string) => addDays(today, 7 - ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));

/** What is offered, each day once, by the first of its names. */
export function choices(today: string): Choice[] {
  const all = [
    { label: "Amanhã", day: addDays(today, 1) },
    { label: "Daqui a 3 dias", day: addDays(today, 3) },
    { label: "Semana que vem", day: nextMonday(today) },
  ];
  return all.filter((c, i) => all.findIndex((other) => other.day === c.day) === i);
}

/** The first and the last day that a thing may be put off to: tomorrow, and one year from today. */
export const firstDay = (today: string) => addDays(today, 1);
export const lastDay = (today: string) => (today.endsWith("-02-29") ? `${Number(today.slice(0, 4)) + 1}-02-28` : `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`);

/** Why a day is refused, in words; null for one that is good. A day that is not in the calendar is none. */
export function dayProblem(day: unknown, today: string): string | null {
  if (!isDate(day) || addDays(day, 0) !== day) return "Escolha a data.";
  if (day < firstDay(today)) return "Escolha um dia a partir de amanhã.";
  return day > lastDay(today) ? "Escolha um dia dentro de um ano." : null;
}

/** "ter., 29 dez"; with the hour that a reminder keeps, "ter., 29 dez · 11:00"; and with the year when that day is a whole year away. */
export function dayWords(day: string, today: string, time?: string) {
  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
  return `${weekday} ${shortDay(day, (day >= lastDay(today) ? today : day).slice(0, 4))}${time ? ` · ${time}` : ""}`.replace(/^(\p{L}+)\.? /u, "$1., ");
}

/** What the page says once it is done. */
export const putOffSaid = (day: string, today: string) => `Adiado para ${day === firstDay(today) ? "amanhã" : dayWords(day, today)}.`;

export const CHANGED_SINCE = "Mudou depois disso. Não desfiz.";
