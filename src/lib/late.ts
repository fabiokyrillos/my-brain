import { daysBetween } from "./time.ts";

/**
 * How late a reminder or a chore is, and in which tone it is said: one rule for the whole app (Hoje, Casa, Lembretes,
 * Pendências), so that the same thing has one colour. The words always say it too.
 */

/** Quiet: not late. Warning: late by a week at most, or of today with its hour gone. Danger: from the eighth day on. */
export type Tone = "quiet" | "warning" | "danger";
const DANGER_FROM = 8;

/** `days`: how many it is late; zero or less is not late. */
export const lateTone = (days: number): Tone => (days >= DANGER_FROM ? "danger" : days > 0 ? "warning" : "quiet");

/** "hoje", "há 1 dia", "há 9 dias". */
export const lateWords = (days: number) => (days <= 0 ? "hoje" : `há ${days} ${days === 1 ? "dia" : "dias"}`);

/** A reminder counts by the days of the member (`date`, `today`), and one of today is late once its hour has passed. `now`: in milliseconds. */
export function reminderLate({ date, due_at }: { date: string; due_at: string }, today: string, now: number): { days: number; tone: Tone } {
  const days = Math.max(daysBetween(date, today), 0);
  return { days, tone: days === 0 && Date.parse(due_at) < now ? "warning" : lateTone(days) };
}
