import assert from "node:assert/strict";
import { test } from "node:test";
import { type Thing, inOrder, nearestTrip, tripWords, turnOf, whenOf } from "./today.ts";

const thing = (kind: Thing["kind"], title: string, late = 0, time?: string): Thing => ({ kind, key: title, title, late, time });

test("the longest late first, then the hours, the chores and the dates", () => {
  const all = [
    thing("date", "Aniversário"),
    thing("chore", "Varrer"),
    thing("chore", "Lixo", 1),
    thing("reminder", "Noite", 0, "23:30"),
    thing("reminder", "Manhã", 0, "07:30"),
    thing("reminder", "Nota", 2, "11:00"),
    thing("chore", "Regar", 9),
    thing("reminder", "Conta", 1, "09:00"),
    thing("chore", "Banheiro"),
  ];
  assert.deepEqual(inOrder(all).map((t) => t.title), ["Regar", "Nota", "Conta", "Lixo", "Manhã", "Noite", "Banheiro", "Varrer", "Aniversário"]);
});

test("a chore with no turn known is of who looks", () => {
  const turn = { member_id: "o", display_name: "Otávio" };
  assert.equal(turnOf(undefined, "h"), null);
  assert.equal(turnOf(turn, "o"), null);
  assert.deepEqual(turnOf(turn, "h"), { id: "o", name: "Otávio" });
});

test("what a line says of its day", () => {
  assert.deepEqual(whenOf({ late: 2, time: "11:00" }), { words: "há 2 dias", tone: "warning", passed: false });
  assert.deepEqual(whenOf({ late: 8 }), { words: "há 8 dias", tone: "danger", passed: false });
  assert.deepEqual(whenOf({ late: 0 }), { words: "hoje", tone: "quiet", passed: false });
  assert.deepEqual(whenOf({ late: 0, time: "23:30" }), { words: "23:30", tone: "quiet", passed: false });
  assert.deepEqual(whenOf({ late: 0, time: "07:30" }, "warning"), { words: "07:30", tone: "warning", passed: true });
});

const trip = (title: string, more: object = {}) => ({ trip_id: title, title, starts_on: "2027-01-15", ends_on: "2027-01-26", status: "upcoming", days_until: 18, checklist_total: 10, checklist_done: 4, ...more });

test("the trip under way, or the next one, in thirty days or less", () => {
  assert.equal(nearestTrip([trip("a", { days_until: 31 }), trip("b", { status: "past", days_until: -40 }), trip("c", { status: "undated", days_until: null })]), null);
  assert.equal(nearestTrip([trip("a", { days_until: 30 })])?.title, "a");
  assert.equal(nearestTrip([trip("a"), trip("b", { days_until: 3 })])?.title, "b");
  assert.equal(nearestTrip([trip("b", { days_until: 3 }), trip("a", { status: "ongoing", days_until: -2 })])?.title, "a");
});

test("how far a trip is", () => {
  assert.deepEqual(tripWords(trip("a"), "2026-12-28"), { days: 18, left: "faltam 6 itens" });
  assert.deepEqual(tripWords(trip("a", { days_until: 1, checklist_done: 9 }), "2027-01-14"), { when: "é amanhã", left: "falta 1 item" });
  assert.deepEqual(tripWords(trip("a", { status: "ongoing", checklist_done: 10 }), "2027-01-17"), { when: "hoje é o 3º dia", left: null });
});
