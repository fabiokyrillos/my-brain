// Where a reminder stands and the words of its day, on invented days. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayOffers, hasPassed, hourOffers, momentWords, oldWords, placeOf, remindWords, wholeMoment } from "./reminder-days.ts";
import { addDays, zonedInstant } from "./time.ts";

const RECIFE = "America/Recife";
const at = (date: string, time: string, zone = RECIFE) => zonedInstant(date, time, zone);
/** The group and the words of what is due on a day, seen at a moment. */
const seen = (due: [string, string], now: [string, string], zone = RECIFE) => {
  const { group, words, tone } = placeOf(at(...due, zone).toISOString(), zone, at(...now, zone).getTime());
  return `${group}: ${words}${tone === "quiet" ? "" : ` (${tone})`}`;
};

test("the turn of the day: late once the hour has passed, today until then", () => {
  const now: [string, string] = ["2031-05-07", "08:00"]; // a Wednesday
  assert.equal(seen(["2031-05-07", "07:30"], now), "late: hoje, 7:30 (warning)");
  assert.equal(seen(["2031-05-07", "08:00"], now), "today: 8:00");
  assert.equal(seen(["2031-05-07", "23:59"], now), "today: 23:59");
  assert.equal(seen(["2031-05-08", "00:00"], now), "week: amanhã, 0:00");
  assert.equal(seen(["2031-05-06", "23:59"], ["2031-05-07", "00:00"]), "late: há 1 dia (warning)");
  assert.equal(seen(["2031-05-03", "09:00"], now), "late: há 4 dias (warning)");
  assert.equal(seen(["2031-04-29", "09:00"], now), "late: há 8 dias (danger)");
});

test("what is too old is only in Pendências, by the rule of `isStale`", () => {
  const now: [string, string] = ["2031-05-20", "08:00"];
  assert.equal(seen(["2031-05-05", "09:00"], now), "late: há 15 dias (danger)");
  assert.equal(seen(["2031-05-04", "09:00"], now), "old: há 16 dias (danger)");
  assert.equal(oldWords(1), "1 parado há mais de 15 dias");
  assert.equal(oldWords(2), "2 parados há mais de 15 dias");
});

test("the turn of the week: up to Sunday, and on a Sunday up to the next one", () => {
  const wednesday: [string, string] = ["2031-05-07", "08:00"];
  assert.equal(seen(["2031-05-09", "20:00"], wednesday), "week: sexta, 20:00");
  assert.equal(seen(["2031-05-11", "10:00"], wednesday), "week: domingo, 10:00");
  assert.equal(seen(["2031-05-12", "10:00"], wednesday), "ahead: 12 de maio, 10:00");
  const saturday: [string, string] = ["2031-05-10", "08:00"];
  assert.equal(seen(["2031-05-11", "10:00"], saturday), "week: amanhã, 10:00");
  assert.equal(seen(["2031-05-12", "10:00"], saturday), "ahead: 12 de maio, 10:00");
  const sunday: [string, string] = ["2031-05-11", "08:00"];
  assert.equal(seen(["2031-05-12", "10:00"], sunday), "week: amanhã, 10:00");
  assert.equal(seen(["2031-05-18", "10:00"], sunday), "week: domingo, 10:00");
  assert.equal(seen(["2031-05-19", "10:00"], sunday), "ahead: 19 de maio, 10:00");
  const monday: [string, string] = ["2031-05-12", "08:00"];
  assert.equal(seen(["2031-05-18", "10:00"], monday), "week: domingo, 10:00");
  assert.equal(seen(["2031-05-19", "10:00"], monday), "ahead: 19 de maio, 10:00");
});

test("the turn of the year: the year only when it is neither this one nor within six months", () => {
  const now: [string, string] = ["2030-12-28", "08:00"]; // a Saturday
  assert.equal(seen(["2031-01-05", "09:00"], now), "ahead: 5 de janeiro, 9:00");
  assert.equal(seen(["2031-06-28", "09:00"], now), "ahead: 28 de junho, 9:00");
  assert.equal(seen(["2031-06-29", "09:00"], now), "ahead: 29 de junho de 2031, 9:00");
  assert.equal(seen(["2030-12-31", "09:00"], ["2030-01-02", "08:00"]), "ahead: 31 de dezembro, 9:00");
  assert.equal(seen(["2031-01-01", "09:00"], ["2030-12-31", "08:00"]), "week: amanhã, 9:00");
  assert.equal(seen(["2030-12-31", "09:00"], ["2031-01-01", "08:00"]), "late: há 1 dia (warning)");
});

test("the day is that of the member's own time zone", () => {
  // The same instant: 23:30 of the 7th in Recife, 11:30 of the 8th in Tokyo.
  const [due, now] = [at("2031-05-07", "23:30").toISOString(), at("2031-05-07", "22:00").getTime()];
  assert.deepEqual(placeOf(due, RECIFE, now), { group: "today", words: "23:30", short: "23:30", tone: "quiet" });
  assert.deepEqual(placeOf(due, "Asia/Tokyo", now), { group: "today", words: "11:30", short: "11:30", tone: "quiet" });
  assert.deepEqual(placeOf(due, "Europe/Lisbon", at("2031-05-07", "19:30").getTime()).words, "amanhã, 3:30");
  assert.equal(wholeMoment(due, RECIFE), "quarta, 7 de maio de 2031, 23:30");
  assert.equal(wholeMoment(due, "Asia/Tokyo"), "quinta, 8 de maio de 2031, 11:30");
});

test("the moment of what is only suggested, passed or not", () => {
  const words = (date: string, time: string) => momentWords(at(date, time).toISOString(), RECIFE, at("2031-05-07", "08:00").getTime());
  assert.deepEqual([words("2031-05-07", "18:00"), words("2031-05-07", "07:00"), words("2031-05-09", "10:00"), words("2031-05-02", "10:00"), words("2030-12-02", "10:00")], ["hoje, 18:00", "hoje, 7:00", "sexta, 10:00", "2 de maio, 10:00", "2 de dezembro de 2030, 10:00"]);
});

test("every moment of two years is in one group, and the groups come in their order", () => {
  const order = ["old", "late", "today", "week", "ahead"];
  for (const today of ["2030-12-31", "2032-02-29", "2031-05-11"]) {
    const groups = Array.from({ length: 730 }, (_, i) => placeOf(at(addDays(today, i - 365), "12:00").toISOString(), RECIFE, at(today, "08:00").getTime()).group);
    const runs = groups.filter((g, i) => g !== groups[i - 1]);
    assert.deepEqual(runs, order.filter((g) => runs.includes(g as (typeof runs)[number])));
  }
});

const offers = (today: string) => dayOffers(today).map((o) => `${o.label} ${o.day.slice(5)}`);
test("the days that a new one is offered, each once", () => {
  assert.deepEqual(offers("2031-05-07"), ["Hoje 05-07", "Amanhã 05-08", "Sábado 05-10", "Segunda 05-12"]);
  assert.deepEqual(offers("2031-05-09"), ["Hoje 05-09", "Amanhã 05-10", "Segunda 05-12"]); // a Friday
  assert.deepEqual(offers("2031-05-10"), ["Hoje 05-10", "Amanhã 05-11", "Segunda 05-12"]);
  assert.deepEqual(offers("2031-05-11"), ["Hoje 05-11", "Amanhã 05-12", "Sábado 05-17"]);
  assert.deepEqual(offers("2031-05-12"), ["Hoje 05-12", "Amanhã 05-13", "Sábado 05-17"]);
});

test("an hour that has passed is not offered for today", () => {
  const hours = (time: string, day = "2031-05-07") => hourOffers(day, RECIFE, at("2031-05-07", time).getTime());
  assert.deepEqual(hours("08:59"), ["09:00", "12:00", "18:00"]);
  assert.deepEqual(hours("09:00"), ["12:00", "18:00"]);
  assert.deepEqual(hours("18:01"), []);
  assert.deepEqual(hours("18:01", "2031-05-08"), ["09:00", "12:00", "18:00"]);
  assert.equal(hasPassed("2031-05-07", "09:00", RECIFE, at("2031-05-07", "09:00").getTime()), true);
  assert.equal(hasPassed("2031-05-07", "09:01", RECIFE, at("2031-05-07", "09:00").getTime()), false);
});

test("what the button says", () => {
  assert.equal(remindWords("2030-12-29", "09:00", "2030-12-28"), "Lembrar amanhã, 9:00");
  assert.equal(remindWords("2030-12-28", "18:00", "2030-12-28"), "Lembrar hoje, 18:00");
  assert.equal(remindWords("2031-01-06", "14:30", "2030-12-28"), "Lembrar segunda, 6 de janeiro, 14:30");
  assert.equal(remindWords("2032-01-05", "14:30", "2030-12-28"), "Lembrar segunda, 5 de janeiro de 2032, 14:30");
  assert.equal(remindWords("", "09:00", "2030-12-28"), "Lembrar");
  assert.equal(remindWords("2030-12-29", "", "2030-12-28"), "Lembrar");
});

test("the words of a line, where its group says the rest", () => {
  const short = (due: [string, string], now: [string, string] = ["2030-12-28", "08:00"]) => placeOf(at(...due).toISOString(), RECIFE, at(...now).getTime()).short; // a Saturday
  assert.deepEqual([short(["2030-12-24", "09:00"]), short(["2030-12-27", "09:00"]), short(["2030-12-28", "07:30"])], ["há 4 dias", "ontem", "7:30"]);
  assert.deepEqual([short(["2030-12-28", "18:00"]), short(["2030-12-29", "10:00"]), short(["2031-01-05", "09:00"])], ["18:00", "amanhã, 10:00", "5 jan"]);
  // The year only when the long words have it too.
  assert.deepEqual([short(["2031-06-28", "09:00"]), short(["2031-06-29", "09:00"])], ["28 jun", "29 jun 2031"]);
  assert.deepEqual([short(["2031-05-08", "20:00"], ["2031-05-06", "08:00"]), short(["2031-05-10", "09:00"], ["2031-05-06", "08:00"])], ["qui, 20:00", "sáb, 9:00"]);
});
