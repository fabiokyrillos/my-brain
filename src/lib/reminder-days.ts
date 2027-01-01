import { shiftMonth } from "./finance.ts";
import { type Tone, lateWords, reminderLate } from "./late.ts";
import { addDays, daysBetween, isStale, localParts, longDay, relativeDay, shortDay, weekdayName, zonedInstant } from "./time.ts";

/** Where an open reminder stands in "Lembretes", the words of its day, and what a new one is offered. By the member's own days. The browser uses it too. Tested in reminder-days.test.ts. */

/** `old`: open for so long that only "Pendências" has it. */
export type Group = "late" | "today" | "week" | "ahead" | "old";
/** `short`: what its line says, where its group says the rest: how late, the hour, the day and the hour, or only the date. */
export type Place = { group: Group; words: string; short: string; tone: Tone };

/** 0 on a Monday, 6 on a Sunday. */
const sinceMonday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
/** The Sunday that ends the week of a day; of a Sunday, the next one. */
const endOfWeek = (today: string) => addDays(today, 6 - sinceMonday(today) || 7);
/** "7:30". */
export const clock = (time: string) => time.replace(/^0/, "");
const weekday = (date: string) => weekdayName(date).replace("-feira", "");

/** "5 de janeiro", with the year when it is neither this one nor within the next six months. */
function farDay(date: string, today: string) {
  const near = `${shiftMonth(today.slice(0, 7), 6)}${today.slice(7)}`;
  return longDay(date, date >= today && date <= near ? date.slice(0, 4) : today.slice(0, 4));
}

/** The one rule: late once its moment has passed, whatever the hour; then what is left of today, of the week, and the rest. `now`: in milliseconds. */
export function placeOf(due_at: string, timeZone: string, now: number): Place {
  const today = localParts(new Date(now), timeZone).date;
  const { date, time } = localParts(due_at, timeZone);
  const { days, tone } = reminderLate({ date, due_at }, today, now);
  if (isStale(-days)) return { group: "old", words: lateWords(days), short: relativeDay(date, today), tone };
  if (tone !== "quiet") return { group: "late", words: days > 0 ? lateWords(days) : `hoje, ${clock(time)}`, short: days > 0 ? relativeDay(date, today) : clock(time), tone };
  if (date === today) return { group: "today", words: clock(time), short: clock(time), tone };
  if (date > endOfWeek(today)) return { group: "ahead", words: `${farDay(date, today)}, ${clock(time)}`, short: shortDay(date, farDay(date, today) === longDay(date) ? date.slice(0, 4) : today.slice(0, 4)), tone };
  const name = date === addDays(today, 1) ? "amanhã" : weekday(date);
  return { group: "week", words: `${name}, ${clock(time)}`, short: `${name === "amanhã" ? name : name.slice(0, 3)}, ${clock(time)}`, tone };
}

/** The same in a sentence, whether it has passed or not: "hoje, 18:00", "quarta, 10:00", "28 de janeiro, 10:00". */
export function momentWords(due_at: string, timeZone: string, now: number) {
  const { group, words } = placeOf(due_at, timeZone, now);
  const { date, time } = localParts(due_at, timeZone);
  const today = localParts(new Date(now), timeZone).date;
  return group === "week" || group === "ahead" ? words : `${date === today ? "hoje" : farDay(date, today)}, ${clock(time)}`;
}

/** For a screen reader: "quarta, 30 de dezembro de 2026, 9:00". */
export function wholeMoment(due_at: string, timeZone: string) {
  const { date, time } = localParts(due_at, timeZone);
  return `${weekday(date)}, ${longDay(date)} de ${date.slice(0, 4)}, ${clock(time)}`;
}

/** At the end of what is late. */
export const oldWords = (count: number) => (count === 1 ? "1 parado há mais de 15 dias" : `${count} parados há mais de 15 dias`);

// A new one -----------------------------------------------------------------------------------------------------------

export type Offer = { label: string; day: string };
/** The days that are offered, each once, by the first of its names. A Saturday or a Monday is "Hoje", and not the next one. */
export function dayOffers(today: string): Offer[] {
  const next = (place: number) => addDays(today, (place - sinceMonday(today) + 7) % 7);
  const all = [
    { label: "Hoje", day: today },
    { label: "Amanhã", day: addDays(today, 1) },
    { label: "Sábado", day: next(5) },
    { label: "Segunda", day: next(0) },
  ];
  return all.filter((o, i) => all.findIndex((other) => other.day === o.day) === i);
}

const HOURS = ["09:00", "12:00", "18:00"];
/** The hours that are offered for a day: of today, only those still to come. */
export const hourOffers = (day: string, timeZone: string, now: number) => HOURS.filter((time) => !hasPassed(day, time, timeZone, now));
export const hasPassed = (day: string, time: string, timeZone: string, now: number) => zonedInstant(day, time, timeZone).getTime() <= now;

/** What the button of a new one says: "Lembrar amanhã, 9:00", "Lembrar segunda, 4 de janeiro, 14:30"; only "Lembrar" until it has both. */
export function remindWords(day: string, time: string, today: string) {
  if (!day || !time) return "Lembrar";
  const days = daysBetween(today, day);
  return `Lembrar ${days === 0 ? "hoje" : days === 1 ? "amanhã" : `${weekday(day)}, ${farDay(day, today)}`}, ${clock(time)}`;
}
