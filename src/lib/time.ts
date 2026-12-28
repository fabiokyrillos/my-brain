/** Calendar helpers in a member's time zone. Date strings are local `YYYY-MM-DD`. */

export const DEFAULT_TIMEZONE = "America/Recife";

/** One for each time zone, kept: to make one costs far more than to use it, and a list asks for one on every line. */
const clocks = new Map<string, Intl.DateTimeFormat>();

function clockOf(timeZone: string) {
  const kept = clocks.get(timeZone);
  if (kept) return kept;
  const made = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  clocks.set(timeZone, made);
  return made;
}

function parts(date: Date, timeZone: string) {
  const fmt = clockOf(timeZone);
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, second: p.second };
}

/** Local date and time of an instant. */
export function localParts(date: Date | string, timeZone: string) {
  const { date: d, time } = parts(new Date(date), timeZone);
  return { date: d, time };
}

/** The same as a field of the page writes it, to the minute: "2026-12-20T08:30". */
export function localMinute(date: Date | string, timeZone: string) {
  const { date: d, time } = localParts(date, timeZone);
  return `${d}T${time}`;
}

/** Whether this is the first run after 08:00, in the house's time, of what runs every five minutes. */
export function isFirstOfMorning(now: Date) {
  const { time } = localParts(now, DEFAULT_TIMEZONE);
  return time >= "08:00" && time < "08:05";
}

export function todayLocal(timeZone: string) {
  return localParts(new Date(), timeZone).date;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

export function isDate(value: unknown): value is string {
  return typeof value === "string" && DATE_RE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/** The instant of a local date and time (default 12:00) in a time zone. */
export function zonedInstant(date: string, time: string | null | undefined, timeZone: string): Date {
  const t = time && TIME_RE.test(time) ? time : "12:00";
  const asUtc = Date.parse(`${date}T${t}:00Z`);
  // The zone's offset at that moment, found by reading the guess back in the zone (twice, for DST edges).
  let instant = asUtc;
  for (let i = 0; i < 2; i++) {
    const back = parts(new Date(instant), timeZone);
    const shown = Date.parse(`${back.date}T${back.time}:${back.second}Z`);
    instant += asUtc - shown;
  }
  return new Date(instant);
}

/** The local date `days` after `date`. */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Start of a local day, as an instant. */
export function startOfDay(date: string, timeZone: string) {
  return zonedInstant(date, "00:00", timeZone);
}

export function formatDateTime(value: string | Date, timeZone: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDate(value: string | Date, timeZone: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function weekdayName(date: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}

/** Whole days from local date `from` to local date `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** After how many days late a thing is no longer late but standing still ("parado"): it leaves the lists for "Pendências". */
const STILL_AFTER = 15;
/** `daysUntil`: negative when its day is past, as the overviews of the house count it. */
export const isStale = (daysUntil: number) => daysUntil < -STILL_AFTER;

/** How far a local date is from today, in words: "hoje", "ontem", "amanhã", "há 3 dias", "em 21 dias". */
export function relativeDay(date: string, today: string) {
  const n = daysBetween(today, date);
  if (n === 0) return "hoje";
  if (n === -1) return "ontem";
  if (n === 1) return "amanhã";
  return n < 0 ? `há ${-n} dias` : `em ${n} dias`;
}

/**
 * An instant written for a person, computed in code so the model never formats dates:
 * `{ date: "sáb., 19 de dez. de 2026", relative: "ontem", time: "08:30" }`.
 * `withTime: false` leaves the time out when it is only the 12:00 default of an entry.
 */
export function spokenWhen(value: string | Date, timeZone: string, withTime = true) {
  const local = localParts(value, timeZone);
  const shown: { date: string; relative: string; time?: string } = {
    date: formatDate(value, timeZone),
    relative: relativeDay(local.date, todayLocal(timeZone)),
  };
  if (withTime || local.time !== "12:00") shown.time = local.time;
  return shown;
}

/** The day and hour of a reminder in a sentence: "14/01 às 10:00", with the year when it is twelve months away or more. */
export function dueWords(date: string, time: string, today: string) {
  const [year, month, day] = date.split("-");
  const far = date >= `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return `${day}/${month}${far ? `/${year}` : ""} às ${time}`;
}

/** Today in words: "terça-feira, 22 de dezembro". */
export function todayWords(timeZone: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(new Date());
}

const monthOnly = (date: string) => new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).replace(".", "");

/** "2026-12-20" → "20 dez"; "20 dez 2025" when the year is not `year`. */
export const shortDay = (date: string, year = date.slice(0, 4)) => `${Number(date.slice(8, 10))} ${monthOnly(date)}${date.startsWith(year) ? "" : ` ${date.slice(0, 4)}`}`;

/** "2026-12-20" → "20 de dezembro"; "20 de dezembro de 2025" when the year is not `year`. */
export const longDay = (date: string, year = date.slice(0, 4)) =>
  `${new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}${date.startsWith(year) ? "" : ` de ${date.slice(0, 4)}`}`;

/** "2025-11-20" → "nov 2025". */
export const shortMonth = (date: string) => `${monthOnly(date)} ${date.slice(0, 4)}`;

/** The month a date is in, for a sentence: "em novembro", and "em julho de 2025" when the year is not that of `today`. */
export const inMonth = (date: string, today: string) =>
  `em ${new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}${date.slice(0, 4) === today.slice(0, 4) ? "" : ` de ${date.slice(0, 4)}`}`;

/** The last time of something: "20 dez" in the year of `today`, "nov 2025" in any other. */
export const lastTime = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? shortDay(date) : shortMonth(date));
