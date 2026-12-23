// The short dates of the lists, and when a thing leaves them for "Pendências". Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { daysBetween, dueWords, inMonth, isFirstOfMorning, isStale, lastTime, longDay, shortDay, shortMonth } from "./time.ts";

test("a short date, with the year only when it is another one", () => {
  assert.equal(shortDay("2031-01-22"), "22 jan");
  assert.equal(shortDay("2031-05-02", "2031"), "2 mai");
  assert.equal(shortDay("2032-05-12", "2031"), "12 mai 2032");
});

test("a day in full, with the year only when it is another one", () => {
  assert.equal(longDay("2031-01-22", "2031"), "22 de janeiro");
  assert.equal(longDay("2030-12-28", "2031"), "28 de dezembro de 2030");
  assert.equal(longDay("2031-05-02", "none"), "2 de maio de 2031");
});

test("the last time of something: the day this year, the month before it", () => {
  assert.equal(shortMonth("2031-09-30"), "set 2031");
  assert.equal(lastTime("2031-12-20", "2031-12-31"), "20 dez");
  assert.equal(lastTime("2030-12-20", "2031-01-02"), "dez 2030");
});

test("a month in a sentence, with the year only when it is another one", () => {
  assert.equal(inMonth("2031-03-01", "2031-12-31"), "em março");
  assert.equal(inMonth("2030-12-31", "2031-01-01"), "em dezembro de 2030");
  assert.equal(inMonth("2032-01-05", "2031-12-31"), "em janeiro de 2032");
});

test("sixteen days late is standing still, fifteen is not", () => {
  assert.equal(isStale(daysBetween("2031-03-17", "2031-03-01")), true);
  assert.equal(isStale(daysBetween("2031-03-16", "2031-03-01")), false);
  assert.equal(isStale(0), false);
  assert.equal(isStale(16), false);
});

test("of the runs of a day, every five minutes, one is the first of the morning", () => {
  const first = (start: string) => Array.from({ length: 288 }, (_, i) => new Date(Date.parse(start) + i * 300_000)).filter(isFirstOfMorning).map((d) => d.toISOString());
  // 08:00 in Recife is 11:00 in UTC.
  assert.deepEqual(first("2031-05-04T00:00:02Z"), ["2031-05-04T11:00:02.000Z"]);
  assert.deepEqual(first("2031-05-04T00:03:59Z"), ["2031-05-04T11:03:59.000Z"]);
});

test("the day and hour of a reminder, with the year only when it is a year away", () => {
  assert.equal(dueWords("2032-01-14", "10:00", "2031-12-23"), "14/01 às 10:00");
  assert.equal(dueWords("2032-12-22", "09:00", "2031-12-23"), "22/12 às 09:00");
  assert.equal(dueWords("2032-12-23", "09:00", "2031-12-23"), "23/12/2032 às 09:00");
});
