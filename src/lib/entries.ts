import { localParts, shortDay } from "./time.ts";

/** The words of the records ("Registros"): when a thing happened, and where it was said. Tested in entries.test.ts. */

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
