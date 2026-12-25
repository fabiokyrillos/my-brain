import { fullDay } from "./expiries.ts";
import { localParts, longDay, relativeDay } from "./time.ts";

// The calendar that a member's phone reads by a secret link: the file (RFC 5545), written by hand from the rows of
// `calendar_feed`, and the words of its page. No day and no time is worked out here: each is written as the function gave
// it. The secret is a password: never logged, never in an address of a page. Tested in calendar.test.ts.

/** The page where a member makes the link. */
export const CALENDAR = "/mais/calendario";

/** A row of `calendar_feed`. `until_day` is the day after the last one; a reminder, and an appointment with its time, has `at_time` in the place of days. */
export type FeedRow = {
  uid: string;
  kind: "reminder" | "date" | "trip" | "expiry" | "appointment";
  title: string;
  on_day: string | null;
  until_day: string | null;
  at_time: string | null;
  repeats: "daily" | "weekly" | "monthly" | "yearly" | null;
  /** From the beginning of the event, as the file writes them: "PT9H", "-P6DT15H". */
  alarms: string[];
};

/** The secret in what comes after `/api/calendar/`, or null when that is not of its form: 64 characters of 0-9a-f, and ".ics". */
export const secretIn = (path: string[] | undefined) => (path?.length === 1 ? (/^([0-9a-f]{64})\.ics$/.exec(path[0])?.[1] ?? null) : null);

/** The address that a calendar subscribes to. */
export const feedAddress = (host: string, secret: string) => `https://${host}/api/calendar/${secret}.ics`;
/** The same, as a phone opens it in its calendar. */
export const subscribeAddress = (address: string) => address.replace(/^https:/, "webcal:");

// The file -----------------------------------------------------------------------------------------------------------

/** A text as the file writes it. What has no place in one (a control character) is left out. */
const escaped = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\n/g, "\\n");

const LINE = 75;
const octets = (text: string) => new TextEncoder().encode(text).length;

/** A line in pieces of 75 octets at most, never inside a character; each after the first begins with a space, which counts. */
export function folded(line: string) {
  let out = "";
  let room = LINE;
  for (const char of line) {
    const size = octets(char);
    if (size > room) {
      out += "\r\n ";
      room = LINE - 1;
    }
    out += char;
    room -= size;
  }
  return out;
}

const day = (date: string) => date.replaceAll("-", "");
/** An instant in UTC: "20261224T170200Z". */
const moment = (at: Date | string) => new Date(at).toISOString().replace(/\.\d+Z$/, "Z").replace(/[-:]/g, "");

/** How each kind is called, and where it lives in the app. */
const KINDS: Record<FeedRow["kind"], { summary: (title: string) => string; page: (id: string) => string }> = {
  reminder: { summary: (title) => title, page: (id) => `/lembretes#lembrete-${id}` },
  date: { summary: (title) => title, page: () => "/lar?ver=datas" },
  trip: { summary: (title) => `Viagem: ${title}`, page: (id) => `/nos?ver=viagens&viagem=${id}` },
  expiry: { summary: (title) => `Vence: ${title}`, page: (id) => `/registros?id=${id}` },
  appointment: { summary: (title) => title, page: (id) => `/registros?id=${id}` },
};
/** The SQL may be ahead of this file: a row of a kind that is not here is passed over, and the calendar has the others. */
const known = (row: FeedRow) => Object.hasOwn(KINDS, row.kind);

function eventOf(row: FeedRow, host: string, stamp: string) {
  const { summary, page } = KINDS[row.kind];
  const name = escaped(summary(row.title));
  return [
    "BEGIN:VEVENT",
    `UID:${row.uid}@my-brain`,
    `DTSTAMP:${stamp}`,
    ...(row.at_time ? [`DTSTART:${moment(row.at_time)}`, "DURATION:PT15M"] : [`DTSTART;VALUE=DATE:${day(row.on_day!)}`, `DTEND;VALUE=DATE:${day(row.until_day!)}`]),
    ...(row.repeats ? [`RRULE:FREQ=${row.repeats.toUpperCase()}`] : []),
    `SUMMARY:${name}`,
    `URL:https://${host}${page(row.uid.slice(row.kind.length + 1))}`,
    ...row.alarms.flatMap((from) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${name}`, `TRIGGER:${from}`, "END:VALARM"]),
    "END:VEVENT",
  ];
}

/** The whole file, an event for each row of a kind it knows, in their order. `host`: where the app was asked, for the way back to each thing. */
export function calendarFile(rows: FeedRow[], host: string, now: Date) {
  const stamp = moment(now);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//My Brain//Calendario//PT",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:My Brain",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...rows.filter(known).flatMap((row) => eventOf(row, host, stamp)),
    "END:VCALENDAR",
  ]
    .map((line) => `${folded(line)}\r\n`)
    .join("");
}

// The words ----------------------------------------------------------------------------------------------------------

/** "Lido pela última vez hoje, às 09:41."; the day itself when it is neither today nor yesterday, with its year when that is not this one. */
export function readWords(at: string | null, today: string, timeZone: string) {
  if (!at) return "Ainda não foi lido por nenhum calendário.";
  const { date, time } = localParts(at, timeZone);
  const far = relativeDay(date, today);
  return `Lido pela última vez ${far === "hoje" || far === "ontem" ? far : `em ${longDay(date, today.slice(0, 4))}`}, às ${time}.`;
}

export const madeWords = (at: string, timeZone: string) => `Criado em ${fullDay(localParts(at, timeZone).date)}. Por segurança, o link não fica guardado para mostrar de novo.`;

/** Whether an answer of the assistant says where the link is made, in the words that its rules give. */
export const saysWhere = (reply: string) => /Conta e mais[^.]*Calendário/.test(reply);
