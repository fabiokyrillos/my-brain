// The words of the records, on invented days. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { areasOf, cardDay, groupOf, groups, happened, listed, nearDay, peopleOf, said } from "./entries.ts";
import { addDays } from "./time.ts";

const RECIFE = "America/Recife";

test("when it happened, in the person's own time zone", () => {
  assert.equal(happened("2031-05-06T01:15:00Z", RECIFE), "segunda, 5 de maio de 2031 · 22:15");
  assert.equal(happened("2031-05-10T18:00:00Z", RECIFE), "sábado, 10 de maio de 2031 · 15:00");
  // Noon is what a record without a time is given.
  assert.equal(happened("2031-05-07T15:00:00Z", RECIFE), "quarta, 7 de maio de 2031");
});

test("where and when it was said", () => {
  assert.equal(said("whatsapp", "2031-01-01T02:30:00Z", RECIFE, "2030-12-31"), "pelo WhatsApp · 31 dez, 23:30");
  assert.equal(said("app", "2030-03-04T12:05:00Z", RECIFE, "2031-01-01"), "pela conversa do app · 4 mar 2030, 09:05");
  assert.equal(said("import", "2030-03-04T12:05:00Z", RECIFE, "2031-01-01"), "importado");
});

test("the day of a record in a row of Hoje", () => {
  assert.deepEqual(["2031-01-01", "2030-12-31", "2031-01-02", "2030-12-30", "2031-01-03"].map((d) => nearDay(d, "2031-01-01")), ["hoje", "ontem", "amanhã", "30 dez 2030", "3 jan"]);
});

const name = (date: string, today: string) => groupOf(date, today).name;

test("the groups of the list: today, yesterday, the week since Monday, then the months", () => {
  const friday = "2031-05-09";
  assert.equal(name("2031-05-09", friday), "Hoje");
  assert.equal(name("2031-05-08", friday), "Ontem");
  assert.equal(name("2031-05-07", friday), "Esta semana");
  assert.equal(name("2031-05-05", friday), "Esta semana");
  assert.equal(name("2031-05-04", friday), "Maio"); // the Sunday before
  assert.equal(name("2031-04-30", friday), "Abril");
  assert.equal(name("2030-05-09", friday), "Maio de 2030");
  assert.equal(name("2031-05-10", friday), "Mais adiante");
  // On a Monday the week has only today, and yesterday is still yesterday.
  assert.equal(name("2031-05-04", "2031-05-05"), "Ontem");
  assert.equal(name("2031-05-03", "2031-05-05"), "Maio");
  // A Sunday closes its week.
  assert.equal(name("2031-05-05", "2031-05-11"), "Esta semana");
});

test("the last day of a month and the first of a year", () => {
  assert.equal(name("2031-01-01", "2031-01-31"), "Janeiro");
  assert.equal(name("2030-12-31", "2031-01-31"), "Dezembro de 2030");
  // 1 January 2031 is a Wednesday: its week began in the year before.
  assert.equal(name("2030-12-31", "2031-01-01"), "Ontem");
  assert.equal(name("2030-12-30", "2031-01-01"), "Esta semana");
  assert.equal(name("2030-12-29", "2031-01-01"), "Dezembro de 2030");
});

test("a day is the member's, and a group counts what is on the other pages", () => {
  const at = (occurred_at: string) => ({ occurred_at });
  // 01:00 of the 1st in UTC is still the last evening of April in Recife.
  const all = [at("2031-05-01T12:00:00Z"), at("2031-05-01T01:00:00Z"), at("2031-04-02T12:00:00Z"), at("2031-04-01T12:00:00Z")];
  const seen = (rows: { occurred_at: string }[]) => groups(rows, all, "2031-05-20", RECIFE).map((g) => [g.name, g.count, g.rows.length]);
  assert.deepEqual(seen(all), [["Maio", 1, 1], ["Abril", 3, 3]]);
  assert.deepEqual(seen(all.slice(2)), [["Abril", 3, 2]]);
  assert.deepEqual(groups([], [], "2031-05-20", RECIFE), []);
});

test("every day of a year is in one group, and no group comes back", () => {
  for (const today of ["2030-12-31", "2031-01-01", "2032-02-29"]) {
    const keys = Array.from({ length: 400 }, (_, i) => groupOf(addDays(today, -i), today).key);
    const runs = keys.filter((k, i) => k !== keys[i - 1]);
    assert.equal(runs.length, new Set(keys).size);
  }
});

test("the day on a card", () => {
  assert.equal(cardDay("2031-05-05", "2031-05-09"), "seg, 5 mai");
  assert.equal(cardDay("2030-12-28", "2031-05-09"), "sáb, 28 dez 2030");
});

test("areas by use, people once, and the line above the list", () => {
  const areas = ["home", "health", null, "health", "work"].map((area) => ({ area }));
  assert.deepEqual(areasOf(areas).map((a) => [a.area, a.count]), [["health", 2], ["work", 1], ["home", 1]]);
  assert.deepEqual(peopleOf([{ id: "2", name: "Zoé" }, { id: "3", name: "Ana" }, { id: "1", name: "zoe" }]), [{ name: "Ana", ids: ["3"] }, { name: "Zoé", ids: ["1", "2"] }]);
  assert.equal(listed(1), "1 registro");
  assert.equal(listed(12, { area: "work", person: "Zoé" }), "12 registros em Trabalho com Zoé");
  assert.equal(listed(50, { most: 50 }), "Os 50 primeiros registros");
});
