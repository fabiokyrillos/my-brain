// The days of the pages of the trips, on invented ones. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { aheadOf, bookingWhen, bookingsOn, byYear, codeInSight, farWords, firstGroup, groundOf, momentDay, mustSeeFirst, nextBookings, nextWhen, nightsText, onePerCity, plainRange, rangeOfYear, shortRange, shownOf, stopsOn, timeline } from "./trip-days.ts";
import type { BookingKind } from "./vocab.ts";

const trip = (id: string, status: "ongoing" | "upcoming" | "past" | "undated", starts_on: string | null = null, ends_on = starts_on, days_until: number | null = null) => ({ id, status, starts_on, ends_on, days_until, checklist_total: 0, checklist_done: 0 });
const stop = (id: string, starts_on: string, ends_on = starts_on, city_id = id) => ({ id, city_id, starts_on, ends_on });
const book = (id: string, starts_at: string | null, ends_at: string | null = null, kind: BookingKind = "flight") => ({ id, kind, starts_at: starts_at && `${starts_at}:00`, ends_at: ends_at && `${ends_at}:00` });

test("the trip under way is the large card, else the next one; those without a date are last", () => {
  const all = [trip("sem", "undated"), trip("a", "ongoing", "2031-05-01"), trip("b", "ongoing", "2031-05-02"), trip("c", "upcoming", "2031-06-01", "2031-06-02", 30), trip("p", "past", "2030-01-01")];
  assert.equal(aheadOf(all).next?.id, "a");
  assert.deepEqual(aheadOf(all).later.map((t) => t.id), ["b", "c", "sem"]);
  assert.equal(aheadOf(all.slice(3)).next?.id, "c");
  assert.deepEqual(aheadOf([all[0], all[4]]), { next: null, later: [all[0]] });
});

test("how far a trip is, by the same rule as Hoje", () => {
  assert.equal(farWords(trip("a", "upcoming", "2031-06-08", "2031-06-09", 38), "2031-05-01"), "faltam 38 dias");
  assert.equal(farWords(trip("a", "upcoming", "2031-05-02", "2031-06-09", 1), "2031-05-01"), "é amanhã");
  assert.equal(farWords(trip("a", "ongoing", "2031-05-01", "2031-06-09", 0), "2031-05-02"), "hoje é o 2º dia");
  assert.equal(farWords(trip("a", "past", "2030-12-30", "2031-01-02"), "2031-05-02"), "2030");
  assert.equal(farWords(trip("a", "undated"), "2031-05-02"), "sem datas");
});

test("how many of those that are over stand before the fold", () => {
  const years = (...counts: number[]) => counts.flatMap((n, i) => Array.from({ length: n }, () => ({ starts_on: `${2031 - i}-01-01` })));
  assert.equal(shownOf(years(1, 16), 6), 6);
  assert.equal(shownOf(years(8, 9), 6), 8);
  assert.equal(shownOf(years(14, 3), 6), 10);
  assert.equal(shownOf(years(14, 3), 9), 10);
  assert.equal(shownOf(years(2, 1), 9), 3);
  assert.equal(shownOf([], 6), 0);
  assert.deepEqual(byYear(years(2, 1)).map((y) => [y.year, y.trips.length]), [["2031", 2], ["2030", 1]]);
});

test("ranges of days", () => {
  assert.equal(shortRange("2031-11-21", "2031-11-25"), "21 a 25 nov");
  assert.equal(shortRange("2031-10-31", "2031-11-04"), "31 out a 4 nov");
  assert.equal(shortRange("2031-11-21", "2031-11-21"), "21 nov");
  assert.equal(rangeOfYear("2031-10-31", "2031-11-04"), "31 out a 4 nov 2031");
  assert.equal(rangeOfYear("2031-11-21", "2031-11-21"), "21 nov 2031");
  assert.equal(rangeOfYear("2031-12-28", "2032-01-03"), "28 dez 2031 a 3 jan 2032");
  assert.equal(plainRange("2031-11-21", "2031-11-25"), "21 a 25 de novembro");
  assert.equal(plainRange("2031-10-31", "2031-11-04"), "31 de outubro a 4 de novembro");
  assert.equal(plainRange("2030-12-30", "2031-01-02"), "30 de dezembro de 2030 a 2 de janeiro de 2031");
});

test("the nights of a stop, and none for a day trip", () => {
  assert.deepEqual([stop("a", "2031-05-01", "2031-05-02"), stop("a", "2031-05-01", "2031-05-06"), stop("a", "2031-05-01")].map(nightsText), ["1 noite", "5 noites", null]);
});

test("the line of time: bookings in their stop, and outside every stop by day among them", () => {
  const stops = [stop("a", "2031-05-02", "2031-05-05"), stop("b", "2031-05-05", "2031-05-07"), stop("c", "2031-05-10", "2031-05-12")];
  const books = [book("semdia", null), book("volta", "2031-05-13T10:00"), book("ida", "2031-05-01T22:00"), book("troca", "2031-05-05T09:00"), book("meio", "2031-05-08T09:00"), book("meio2", "2031-05-08T07:00"), book("fim", null, "2031-05-12T09:00")];
  const { line, undated } = timeline(stops, books);
  assert.deepEqual(line.map((x) => [x.stop?.id ?? "-", x.bookings.map((b) => b.id).join(" ")]), [["-", "ida"], ["a", ""], ["b", "troca"], ["-", "meio2 meio"], ["c", "fim"], ["-", "volta"]]);
  assert.deepEqual(undated.map((b) => b.id), ["semdia"]);
});

test("a stop inside another keeps its own days, and the outer one the rest; two on one day", () => {
  const stops = [stop("fora", "2031-05-01", "2031-05-10"), stop("dentro", "2031-05-04", "2031-05-05")];
  const { line } = timeline(stops, [book("x", "2031-05-04T10:00"), book("y", "2031-05-08T10:00")]);
  assert.deepEqual(line.map((l) => l.bookings.map((b) => b.id)), [["y"], ["x"]]);
  const same = timeline([stop("a", "2031-05-01"), stop("b", "2031-05-01")], [book("x", "2031-05-01T10:00")]);
  assert.deepEqual(same.line.map((l) => l.bookings.length), [0, 1]);
  assert.deepEqual(timeline([], [book("x", "2031-05-01T10:00")]).line.length, 1);
});

test("the code is in sight on the day and the day before", () => {
  const b = book("x", "2031-05-01T10:00", "2031-05-04T10:00");
  assert.deepEqual(["2031-04-29", "2031-04-30", "2031-05-01", "2031-05-02"].map((d) => codeInSight(b, d)), [false, true, true, false]);
  assert.equal(codeInSight(book("x", null), "2031-05-01"), false);
});

test("when a booking is, in its line", () => {
  assert.equal(bookingWhen(book("x", "2031-05-01T15:00", "2031-05-04T11:00", "lodging"), "2031-05-01"), "entrada 15:00");
  assert.equal(bookingWhen(book("x", "2031-05-02T15:00", "2031-05-04T11:00", "lodging"), "2031-05-01"), "2 a 4 mai");
  assert.equal(bookingWhen(book("x", "2031-05-01T14:30"), "2031-05-01"), "14:30");
  assert.equal(bookingWhen(book("x", "2031-05-01T14:30")), "1 mai, 14:30");
  assert.equal(bookingWhen(book("x", "2031-05-01T22:30", "2031-05-02T06:00"), "2031-05-01"), "22:30");
  assert.equal(bookingWhen(book("x", "2031-05-01T09:00", "2031-05-03T09:00", "car"), "2031-05-01"), "1 a 3 mai");
  assert.equal(bookingWhen(book("x", null)), null);
});

test("what is on a day: begins, ends or goes on, by hour", () => {
  const all = [book("hotel", "2031-05-01T15:00", "2031-05-04T11:00", "lodging"), book("voo", "2031-05-01T08:00", "2031-05-01T10:00"), book("carro", "2031-04-28T08:00", "2031-05-01T18:00", "car"), book("depois", "2031-05-02T08:00"), book("nada", null)];
  assert.deepEqual(bookingsOn(all, "2031-05-01").map((l) => `${l.booking.id} ${l.when}`), ["voo 08:00 a 10:00", "hotel entrada 15:00", "carro devolução 18:00"]);
  assert.deepEqual(bookingsOn(all, "2031-05-03").map((l) => `${l.booking.id} ${l.when}`), ["hotel até 4 mai"]);
  assert.deepEqual(bookingsOn(all, "2031-05-04").map((l) => l.when), ["saída 11:00"]);
  assert.deepEqual(bookingsOn(all, "2031-05-20"), []);
});

test("the next two bookings, and how far they are", () => {
  const all = [book("c", "2031-05-09T08:00"), book("a", "2031-05-02T08:00"), book("b", "2031-05-04T08:15"), book("hoje", "2031-05-01T23:00"), book("nada", null)];
  assert.deepEqual(nextBookings(all, "2031-05-02").map((b) => nextWhen(b, "2031-05-01")), ["amanhã, 08:00", "em 3 dias, 08:15"]);
  assert.equal(nextWhen(nextBookings(all, "2031-05-01")[0], "2031-05-01"), "hoje, 23:00");
});

test("the stops of today, one line for each city, and the must-see first", () => {
  const stops = [stop("a", "2031-05-01", "2031-05-05"), stop("b", "2031-05-05", "2031-05-07"), stop("c", "2031-05-07", "2031-05-09", "a")];
  assert.deepEqual(stopsOn(stops, "2031-05-05").map((s) => s.id), ["b", "a"]);
  assert.deepEqual(stopsOn(stops, "2031-05-20"), []);
  assert.deepEqual(onePerCity(stops).map((s) => s.id), ["a", "b"]);
  assert.deepEqual(mustSeeFirst([{ id: 1, must_see: false }, { id: 2, must_see: true }, { id: 3, must_see: false }]).map((t) => t.id), [2, 1, 3]);
});

test("the day of a moment, and the group of the field", () => {
  assert.equal(momentDay(trip("a", "ongoing", "2031-05-01", "2031-05-09"), "2031-05-03"), "2031-05-03");
  assert.equal(momentDay(trip("a", "past", "2031-05-01", "2031-05-09"), "2031-06-03"), "2031-05-09");
  assert.equal(momentDay(trip("a", "upcoming", "2031-05-01", "2031-05-09", 3), "2031-04-28"), null);
  assert.equal(firstGroup("documentos", ["Roupas", "Documentos"]), "Documentos");
  assert.equal(firstGroup(null, ["Roupas", "Documentos"]), "Roupas");
  assert.equal(firstGroup(null, []), "");
  assert.equal(firstGroup("", ["Roupas"]), "");
});

test("a place has always the same ground, of six, and all six are used", () => {
  assert.equal(groundOf("BR-BA"), groundOf("BR-BA"));
  const all = ["PT", "AR", "FR", "IT", "ES", "CL", "UY", "JP", "BR-BA", "BR-PB", "BR-RJ", "BR-MG", "BR-RS", "BR-PE", "BR-SP", "BR-CE"].map(groundOf);
  assert.deepEqual([...new Set(all)].sort(), [1, 2, 3, 4, 5, 6]);
});
