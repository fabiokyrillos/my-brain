import assert from "node:assert/strict";
import { test } from "node:test";
import { type Completion, dayName, doneDays, dueChores, stillWords, turnFor } from "./chores.ts";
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
const names = (chores: Chore[]) => chores.map((c) => c.title);

test("what is due is of who looks, with what has no turn known, or of the other", () => {
  const chores = [chore("Lixo", 0), chore("Banheiro", -8), chore("Plantas", -1), chore("Filtro", -15), chore("Forno", -16), chore("Vidros", 3), chore("Antiga", -2, false)];
  const turns = new Map([turn("Lixo", "lia"), turn("Banheiro", "ota", "assigned"), turn("Plantas", "ota", "usual"), turn("Forno", "ota")]);
  const lia = dueChores(chores, turns, "lia");
  assert.deepEqual(names(lia.yours), ["Filtro", "Lixo"]);
  assert.deepEqual(lia.theirs.map((t) => [t.name, names(t.chores)]), [["Otávio", ["Banheiro", "Plantas"]]]);
  assert.equal(lia.still, 1);
  const ota = dueChores(chores, turns, "ota");
  assert.deepEqual(names(ota.yours), ["Filtro", "Banheiro", "Plantas"]);
  assert.deepEqual(ota.theirs.map((t) => [t.name, names(t.chores)]), [["Lia", ["Lixo"]]]);
});

test("with nothing due there is nobody", () => {
  assert.deepEqual(dueChores([chore("Vidros", 1)], new Map(), "lia"), { yours: [], theirs: [], still: 0 });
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
