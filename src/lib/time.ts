/** Calendar helpers in a member's time zone. Date strings are local `YYYY-MM-DD`. */

export const DEFAULT_TIMEZONE = "America/Recife";

function parts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, second: p.second };
}

/** Local date and time of an instant. */
export function localParts(date: Date | string, timeZone: string) {
  const { date: d, time } = parts(new Date(date), timeZone);
  return { date: d, time };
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
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}
