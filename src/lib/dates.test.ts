import assert from "node:assert/strict";
import { test } from "node:test";
import { type Line, datesHref, datesPage, farOf, lineDetails, nextDay, nextWords, shownOf } from "./dates.ts";
import type { Expiry } from "./expiries.ts";
import type { HouseDate } from "./house.ts";
import { addDays, daysBetween } from "./time.ts";

const TODAY = "2026-12-28";
const date = (title: string, next_on: string, more: Partial<HouseDate> = {}): HouseDate => ({
  date_id: title,
  title,
  kind: "birthday",
  is_yearly: true,
  event_date: next_on,
  next_on,
  days_until: daysBetween(TODAY, next_on),
  notify_days_before: 7,
  year_known: false,
  turning: null,
  ...more,
});
const expiry = (title: string, expires_on: string, more: Partial<Expiry> = {}): Expiry => {
  const days_left = daysBetween(TODAY, expires_on);
  return { entry_id: title, title, expires_on, warn_days: 30, days_left, state: days_left < 0 ? "expired" : days_left <= (more.warn_days ?? 30) ? "soon" : "later", files: 0, visibility: "household", owner_id: "lia", transaction_id: null, purchase: null, purchased_on: null, ...more };
};
const titles = (lines: Line[]) => lines.map((x) => x.title);
const parts = (page: ReturnType<typeof datesPage>) => Object.fromEntries(Object.entries(page).map(([part, lines]) => [part, titles(lines)]));

const DATES = [date("Lia", "2026-12-28"), date("Namoro", "2027-01-08", { kind: "anniversary" }), date("Tia", "2027-01-27"), date("Vó", "2027-01-28"), date("Show", "2026-11-02", { is_yearly: false, kind: "other" }), date("Prova", "2026-12-01", { is_yearly: false, kind: "other" })];
const EXPIRIES = [expiry("CNH", "2026-12-19"), expiry("Vacina", "2026-12-27"), expiry("Seguro", "2027-01-08"), expiry("Passaporte", "2031-05-08"), expiry("Extintor", "2027-01-27", { warn_days: 7 })];

test("both kinds in one list, by day, and the next date only on its card", () => {
  assert.deepEqual(parts(datesPage(DATES, EXPIRIES)), {
    next: ["Lia"],
    expired: ["Vacina", "CNH"],
    soon: ["Namoro", "Seguro", "Tia", "Extintor"],
    later: ["Vó", "Passaporte"],
    passed: ["Prova", "Show"],
  });
});

test("each filter leaves only its kind", () => {
  assert.deepEqual(parts(datesPage(DATES, EXPIRIES, "datas")), { next: ["Lia"], expired: [], soon: ["Namoro", "Tia"], later: ["Vó"], passed: ["Prova", "Show"] });
  assert.deepEqual(parts(datesPage(DATES, EXPIRIES, "vencimentos")), { next: [], expired: ["Vacina", "CNH"], soon: ["Seguro", "Extintor"], later: ["Passaporte"], passed: [] });
  assert.deepEqual(parts(datesPage([], [])), { next: [], expired: [], soon: [], later: [], passed: [] });
});

test("several dates on the next day are all on the card; what expires never is", () => {
  const page = datesPage([date("Rui", addDays(TODAY, 1)), date("Ana", addDays(TODAY, 1)), date("Bia", addDays(TODAY, 2))], [expiry("Gás", TODAY)]);
  assert.deepEqual([titles(page.next), titles(page.soon)], [["Ana", "Rui"], ["Gás", "Bia"]]);
});

test("the filter in the address", () => {
  assert.deepEqual([undefined, "datas", "vencimentos", "x", ["datas"]].map(shownOf), ["tudo", "datas", "vencimentos", "tudo", "tudo"]);
  assert.deepEqual((["tudo", "datas", "vencimentos"] as const).map(datesHref), ["/lar?ver=datas", "/lar?ver=datas&tipo=datas", "/lar?ver=datas&tipo=vencimentos"]);
});

test("the words of the card", () => {
  assert.deepEqual([farOf(0), farOf(1), farOf(12)], [{ words: "hoje" }, { words: "amanhã" }, { n: 12 }]);
  assert.equal(nextWords({ kind: "birthday", turning: 34 }), "Faz 34 anos");
  assert.equal(nextWords({ kind: "birthday", turning: null }), "Aniversário");
  assert.equal(nextWords({ kind: "anniversary", turning: 9 }), "Data comemorativa · 9 anos");
  assert.equal(nextWords({ kind: "other", turning: null }), "Outra data");
  assert.equal(nextDay({ next_on: "2026-12-29", days_until: 1 }), "terça-feira, 29 de dezembro");
  assert.equal(nextDay({ next_on: "2028-02-29", days_until: 428 }), "terça-feira, 29 de fevereiro de 2028");
});

test("the one line under a name", () => {
  const of = (dates: HouseDate[], expiries: Expiry[]) => {
    const page = datesPage([date("Antes", TODAY), ...dates], expiries);
    const [line] = [...page.expired, ...page.soon, ...page.later];
    const { words, warns } = lineDetails(line, TODAY);
    return `${warns ? "! " : ""}${words.join(" · ")}`;
  };
  assert.equal(of([date("a", "2027-01-08", { kind: "anniversary", turning: 9 })], []), "em 11 dias · sexta · 9 anos");
  assert.equal(of([date("a", "2026-12-29", { turning: 1 })], []), "amanhã · terça · faz 1 ano");
  assert.equal(of([date("a", "2027-05-02", { turning: 6 })], []), "2027 · faz 6 anos");
  assert.equal(of([date("a", "2027-05-02")], []), "2027 · aniversário");
  const [over] = datesPage([date("a", "2026-11-18", { kind: "other", is_yearly: false })], [], "tudo").passed;
  assert.deepEqual(lineDetails(over, TODAY), { words: ["2026", "outra data"], warns: false });
  assert.equal(of([], [expiry("x", "2027-01-15", { warn_days: 7 })]), "vence em 18 dias");
  assert.equal(of([], [expiry("x", "2027-01-15", { files: 1 })]), "! vence em 18 dias · 1 arquivo");
  assert.equal(of([], [expiry("x", TODAY)]), "! vence hoje");
  assert.equal(of([], [expiry("x", "2026-12-29", { visibility: "private" })]), "! vence amanhã · só seu");
  assert.equal(of([], [expiry("x", "2026-12-27")]), "! venceu ontem");
  assert.equal(of([], [expiry("x", "2026-12-19", { files: 2, visibility: "private" })]), "! venceu há 9 dias · 2 arquivos · só seu");
  assert.equal(of([], [expiry("x", "2031-05-08", { files: 2 })]), "2031 · vencimento · 2 arquivos");
  assert.equal(of([], [expiry("x", "2027-02-11", { warn_days: 60 })]), "! vence em 45 dias · 2027");
});
