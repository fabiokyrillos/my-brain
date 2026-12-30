// The calendar file that a phone reads, its secret and the words of its page, on invented rows. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type FeedRow, calendarFile, feedAddress, folded, madeWords, readWords, saysWhere, secretIn, subscribeAddress } from "./calendar.ts";

const ID = "00000000-0000-0000-0000-0000000000e1";
const HOST = "brain.example";
const NOW = new Date("2031-05-17T12:34:56.789Z");
const row = (of: Partial<FeedRow> & Pick<FeedRow, "kind">): FeedRow => ({ uid: `${of.kind}-${ID}`, title: "Teste", on_day: null, until_day: null, at_time: null, repeats: null, alarms: [], ...of });
const reminder = (of: Partial<FeedRow> = {}) => row({ kind: "reminder", at_time: "2031-05-20T17:05:00+00:00", alarms: ["PT0S"], ...of });
const whole = (kind: FeedRow["kind"], of: Partial<FeedRow> = {}) => row({ kind, on_day: "2031-12-31", until_day: "2032-01-01", ...of });

const file = (...rows: FeedRow[]) => calendarFile(rows, HOST, NOW);
/** The lines of the first event, unfolded. */
const event = (r: FeedRow) => {
  const lines = file(r).replaceAll("\r\n ", "").split("\r\n");
  return lines.slice(lines.indexOf("BEGIN:VEVENT") + 1, lines.indexOf("END:VEVENT"));
};
const line = (r: FeedRow, name: string) => event(r).filter((l) => l.startsWith(name));

test("no row: a calendar with its name and how often to read it, and no event", () => {
  assert.equal(
    file(),
    "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//My Brain//Calendario//PT\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:My Brain\r\nREFRESH-INTERVAL;VALUE=DURATION:PT1H\r\nX-PUBLISHED-TTL:PT1H\r\nEND:VCALENDAR\r\n",
  );
});

test("a reminder: a moment in UTC, fifteen minutes, its alert at that moment, the way to it", () => {
  assert.deepEqual(event(reminder({ title: "Levar o lixo" })), [
    `UID:reminder-${ID}@my-brain`,
    "DTSTAMP:20310517T123456Z",
    "DTSTART:20310520T170500Z",
    "DURATION:PT15M",
    "SUMMARY:Levar o lixo",
    `URL:https://brain.example/lembretes#lembrete-${ID}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Levar o lixo",
    "TRIGGER:PT0S",
    "END:VALARM",
  ]);
  assert.deepEqual(line(reminder({ at_time: "2031-12-31T22:30:15.123456-03:00" }), "DTSTART"), ["DTSTART:20320101T013015Z"], "an instant said in another zone");
});

test("a date: whole days as given, an alert for each it has", () => {
  assert.deepEqual(event(whole("date", { repeats: "yearly", alarms: ["PT9H", "-P6DT15H"] })), [
    `UID:date-${ID}@my-brain`,
    "DTSTAMP:20310517T123456Z",
    "DTSTART;VALUE=DATE:20311231",
    "DTEND;VALUE=DATE:20320101",
    "RRULE:FREQ=YEARLY",
    "SUMMARY:Teste",
    "URL:https://brain.example/lar?ver=datas",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Teste",
    "TRIGGER:PT9H",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Teste",
    "TRIGGER:-P6DT15H",
    "END:VALARM",
  ]);
});

test("a trip and an expiry say what they are, and lead to their page", () => {
  const trip = whole("trip", { on_day: "2031-07-01", until_day: "2031-07-12" });
  assert.deepEqual(line(trip, "SUMMARY"), ["SUMMARY:Viagem: Teste"]);
  assert.deepEqual(line(trip, "DT").slice(1), ["DTSTART;VALUE=DATE:20310701", "DTEND;VALUE=DATE:20310712"]);
  assert.deepEqual(line(trip, "URL"), [`URL:https://brain.example/nos?ver=viagens&viagem=${ID}`]);
  assert.deepEqual(line(trip, "BEGIN:VALARM"), [], "a trip rings nothing");
  const expiry = whole("expiry", { alarms: ["PT9H"] });
  assert.deepEqual(line(expiry, "SUMMARY"), ["SUMMARY:Vence: Teste"]);
  assert.deepEqual(line(expiry, "DESCRIPTION"), ["DESCRIPTION:Vence: Teste"]);
  assert.deepEqual(line(expiry, "URL"), [`URL:https://brain.example/registros?id=${ID}`]);
});

test("an appointment: its title alone, a whole day or a moment, no alert, the way to its record", () => {
  const day = whole("appointment", { title: "Consulta de teste", on_day: "2031-08-31", until_day: "2031-09-01" });
  assert.deepEqual(event(day), [
    `UID:appointment-${ID}@my-brain`,
    "DTSTAMP:20310517T123456Z",
    "DTSTART;VALUE=DATE:20310831",
    "DTEND;VALUE=DATE:20310901",
    "SUMMARY:Consulta de teste",
    `URL:https://brain.example/registros?id=${ID}`,
  ]);
  const moment = row({ kind: "appointment", at_time: "2031-08-31T13:30:00+00:00" });
  assert.deepEqual(line(moment, "DT").slice(1), ["DTSTART:20310831T133000Z"]);
  assert.deepEqual(line(moment, "DURATION"), ["DURATION:PT15M"]);
  assert.deepEqual(line(moment, "BEGIN:VALARM"), []);
});

test("a row of a kind the file does not know is passed over, and the others stand", () => {
  const strange = ["party", "", "constructor", "__proto__", "toString", "Reminder"].map((kind) => ({ ...whole("date"), kind, uid: `${kind}-${ID}` }) as unknown as FeedRow);
  const rows = [reminder(), whole("trip"), whole("appointment"), whole("expiry")];
  assert.equal(file(strange[0], rows[0], strange[1], rows[1], ...strange.slice(2), rows[2], rows[3]), file(...rows));
  assert.equal(file(...strange), file(), "none is known: a calendar with no event");
});

test("each way of repeating is its frequency and nothing else", () => {
  for (const [repeats, said] of [["daily", "DAILY"], ["weekly", "WEEKLY"], ["monthly", "MONTHLY"], ["yearly", "YEARLY"]] as const) assert.deepEqual(line(reminder({ repeats }), "RRULE"), [`RRULE:FREQ=${said}`]);
  assert.deepEqual(line(reminder(), "RRULE"), []);
});

test("the events stand in the order of the rows, and two reads differ only in their stamp", () => {
  const rows = [whole("trip"), reminder(), whole("date")];
  assert.deepEqual([...file(...rows).matchAll(/UID:(\w+)-/g)].map((m) => m[1]), ["trip", "reminder", "date"]);
  const later = calendarFile(rows, HOST, new Date("2031-05-17T13:00:00Z"));
  assert.notEqual(later, file(...rows));
  assert.equal(later.replaceAll("20310517T130000Z", "20310517T123456Z"), file(...rows));
});

test("a text: backslash, comma, semicolon and new line are escaped, a control character is left out", () => {
  assert.deepEqual(line(reminder({ title: "a\\b, c; d\ne\r\nf: \"g\"" }), "SUMMARY"), ['SUMMARY:a\\\\b\\, c\\; d\\ne\\nf: "g"']);
  assert.deepEqual(line(reminder({ title: "um\u0007 dois\ttrês\u007f" }), "SUMMARY"), ["SUMMARY:um dois\ttrês"]);
  assert.deepEqual(line(reminder({ title: "x\nEND:VEVENT" }), "END:VEVENT"), [], "a title cannot end its event");
});

test("a line has 75 octets at most, and is never broken inside a character", () => {
  const size = (text: string) => Buffer.byteLength(text);
  assert.equal(folded("a".repeat(75)), "a".repeat(75));
  assert.equal(folded("a".repeat(76)), `${"a".repeat(75)}\r\n a`);
  assert.equal(folded("a".repeat(75 + 74 + 1)), `${"a".repeat(75)}\r\n ${"a".repeat(74)}\r\n a`);
  for (const char of ["é", "€", "😀"]) {
    for (let before = 68; before <= 76; before++) {
      const text = "a".repeat(before) + char.repeat(60);
      const lines = folded(text).split("\r\n");
      assert.ok(lines.every((l) => size(l) <= 75 && !l.includes("\ufffd")), `${char} after ${before}`);
      assert.ok(lines.slice(1).every((l) => l.startsWith(" ")));
      assert.equal(lines.map((l, i) => (i ? l.slice(1) : l)).join(""), text);
      // As full as the character lets it be.
      assert.ok(lines.slice(0, -1).every((l) => size(l) > 75 - size(char)));
    }
  }
});

test("every line of a file ends in CRLF and fits", () => {
  const long = file(reminder({ title: "Ação, 😀; ".repeat(20) }), whole("expiry", { title: "ç".repeat(200), alarms: ["PT9H", "-P29DT15H"] }));
  assert.ok(long.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n|\r[^\n]/.test(long));
  assert.ok(long.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
});

test("the secret in an address: 64 characters of 0-9a-f and .ics, alone", () => {
  const secret = "0123456789abcdef".repeat(4);
  assert.equal(secretIn([`${secret}.ics`]), secret);
  for (const path of [undefined, [], [""], [".ics"], [secret], [`${secret}.ICS`], [`${secret.slice(1)}.ics`], [`${secret}0.ics`], [`${secret.toUpperCase()}.ics`], [`g${secret.slice(1)}.ics`], [`${secret}.ics\n`], [` ${secret}.ics`], [`${secret}.ics`, "x"], ["x", `${secret}.ics`]]) assert.equal(secretIn(path), null, JSON.stringify(path));
  assert.equal(feedAddress(HOST, secret), `https://brain.example/api/calendar/${secret}.ics`);
  assert.equal(subscribeAddress(feedAddress(HOST, secret)), `webcal://brain.example/api/calendar/${secret}.ics`);
});

test("when it was read and when it was made, in words", () => {
  const read = (at: string | null) => readWords(at, "2031-05-17", "America/Recife");
  assert.equal(read(null), "Ainda não foi lido por nenhum calendário.");
  assert.equal(read("2031-05-17T12:41:59Z"), "Lido pela última vez hoje, às 09:41.");
  assert.equal(read("2031-05-17T02:30:00Z"), "Lido pela última vez ontem, às 23:30.");
  assert.equal(read("2031-05-10T03:00:00Z"), "Lido pela última vez em 10 de maio, às 00:00.");
  assert.equal(read("2030-12-31T15:00:00Z"), "Lido pela última vez em 31 de dezembro de 2030, às 12:00.");
  assert.equal(madeWords("2031-05-17T02:30:00Z", "America/Recife"), "Criado em 16 de maio de 2031. Por segurança, o link não fica guardado para mostrar de novo.");
});

test("an answer that says where the link is made", () => {
  for (const reply of ["Em “Conta”, “Calendário no celular”, crie seu link.", "Abra Conta, Calendário no celular."]) assert.ok(saysWhere(reply));
  for (const reply of ["Está no Calendário.", "Abra Conta. O Calendário fica para depois.", ""]) assert.ok(!saysWhere(reply));
});
