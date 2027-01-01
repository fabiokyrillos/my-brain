import assert from "node:assert/strict";
import { test } from "node:test";
import { type Completion, allChores, choreDays, dayName, doneDays, lastDone, stillWords, turnFor } from "./chores.ts";
import type { Chore, ChoreTurn } from "./house.ts";

const chore = (title: string, days_until: number, is_active = true): Chore => ({
  chore_id: title,
  title,
  every_days: 7,
  next_due_on: "2026-12-28",
  days_until,
  status: days_until < 0 ? "late" : days_until === 0 ? "today" : "ahead",
  last_done_on: null,
  last_done_by: null,
  times_done: 0,
  is_active,
});
const turn = (chore_id: string, member_id: string, basis: ChoreTurn["basis"] = "turn"): [string, ChoreTurn] => [chore_id, { chore_id, member_id, display_name: member_id === "lia" ? "Lia" : "Otávio", basis }];

test("the seven days: today has what is late, with one's own first, and what stands still is only counted", () => {
  const chores = [chore("Lixo", 0), chore("Banheiro", -8), chore("Plantas", -1), chore("Filtro", -15), chore("Forno", -16), chore("Vidros", 3), chore("Tapetes", 6), chore("Calhas", 7), chore("Antiga", -2, false)];
  const turns = new Map([turn("Lixo", "lia"), turn("Banheiro", "ota", "assigned"), turn("Plantas", "ota", "usual"), turn("Forno", "ota"), turn("Vidros", "ota")]);
  const seen = (who: string) => choreDays(chores, turns, who, "2026-12-28");
  const names = (who: string) => seen(who).days.map((d) => d.things.map((t) => t.title).join(" "));
  assert.deepEqual(names("lia"), ["Filtro Lixo Banheiro Plantas", "", "", "Vidros", "", "", "Tapetes"]);
  assert.deepEqual(names("ota"), ["Filtro Banheiro Plantas Lixo", "", "", "Vidros", "", "", "Tapetes"]);
  assert.deepEqual([seen("lia").still, seen("lia").days[0].things.map((t) => t.late)], [1, [15, 0, 8, 1]]);
  assert.deepEqual([seen("lia").days[0].date, seen("lia").days[6].date], ["2026-12-28", "2027-01-03"]);
  assert.deepEqual(choreDays([], new Map(), "lia", "2026-12-28").days.map((d) => d.things.length), [0, 0, 0, 0, 0, 0, 0]);
});

test("every chore in one list: by the next day, and those that are not active at the end", () => {
  const on = (title: string, next_due_on: string, is_active = true) => ({ ...chore(title, 0, is_active), next_due_on });
  assert.deepEqual(allChores([on("Parada", "2026-01-01", false), on("Órgão", "2027-01-02"), on("Água", "2027-01-02"), on("Lixo", "2026-12-20")]).map((c) => c.title), ["Lixo", "Água", "Órgão", "Parada"]);
});

test("a turn in the words of who looks", () => {
  const of = (member_id: string, basis: ChoreTurn["basis"]) => turnFor(turn("x", member_id, basis)[1], "lia");
  assert.deepEqual([of("lia", "turn"), of("lia", "assigned"), of("lia", "usual")], ["sua vez", "com você", "costuma ser você"]);
  assert.deepEqual([of("ota", "turn"), of("ota", "assigned"), of("ota", "usual")], ["vez de Otávio", "com Otávio", "costuma ser Otávio"]);
  assert.equal(turnFor(undefined, "lia"), null);
});

test("how many stand still", () => {
  assert.equal(stillWords(1), "1 parada há mais de 15 dias");
  assert.equal(stillWords(2), "2 paradas há mais de 15 dias");
});

test("the name of a day", () => {
  const of = (day: string) => dayName(day, "2026-12-28");
  assert.deepEqual(["2026-12-28", "2026-12-27", "2026-12-26", "2026-12-25", "2026-12-22"].map(of), ["Hoje", "Ontem", "Sábado", "Sexta", "Terça"]);
  assert.deepEqual(["2026-12-21", "2026-12-19", "2025-12-19"].map(of), ["21 dez", "19 dez", "19 dez 2025"]);
  assert.equal(dayName("2026-12-31", "2027-01-02"), "Quinta");
});

const lia = { id: "lia", display_name: "Lia" };
const ota = { id: "ota", display_name: "Otávio" };
const made = (id: string, chore_id: string, done_on: string, hour: number, members: Completion["members"]): Completion => ({ id, chore_id, done_on, created_at: `2026-12-28T${String(hour).padStart(2, "0")}:00:00+00:00`, chores: { title: chore_id }, members });

test("one line for each person in each day, and what can be undone", () => {
  const recent = [made("1", "Lixo", "2026-12-28", 9, lia), made("2", "Louça", "2026-12-28", 11, ota), made("3", "Plantas", "2026-12-28", 10, lia), made("4", "Lixo", "2026-12-26", 8, null)];
  // One recorded today for a day that the list does not reach, and an older record of a chore recorded twice.
  const old = made("5", "Forno", "2026-11-30", 12, ota);
  const days = doneDays(recent, [old, made("2", "Louça", "2026-12-28", 11, ota), made("3", "Plantas", "2026-12-28", 10, lia), made("6", "Plantas", "2026-12-27", 7, lia)], "2026-12-28");
  assert.deepEqual(
    days.map((day) => day.map((by) => [by.label, by.name, by.things.map((t) => `${t.title}${t.undoable ? " *" : ""}`)])),
    [
      [
        ["Hoje", "Otávio", ["Louça *"]],
        ["Hoje", "Lia", ["Plantas *", "Lixo"]],
      ],
      [["Sábado", null, ["Lixo"]]],
      [["30 nov", "Otávio", ["Forno *"]]],
    ],
  );
  assert.deepEqual(doneDays([], [], "2026-12-28"), []);
});

test("the line of what was done: the last day, and how many things the two did in it", () => {
  const days = (day: string) => doneDays([made("1", "Lixo", day, 9, lia), made("2", "Louça", day, 11, ota), made("3", "Plantas", "2026-12-20", 10, lia)], [], "2026-12-28");
  assert.deepEqual(["2026-12-28", "2026-12-26", "2026-12-21"].map((d) => lastDone(days(d))), ["Feitas · hoje, 2", "Feitas · sábado, 2", "Feitas · 21 dez, 2"]);
  assert.equal(lastDone([]), null);
});
