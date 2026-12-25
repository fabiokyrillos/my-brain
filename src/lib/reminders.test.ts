import assert from "node:assert/strict";
import { test } from "node:test";
import { EXPORT_REMINDER } from "./export.ts";
import { idFrom } from "./ids.ts";
import { firstOfNextMonth, reminderRow } from "./reminders.ts";
import { isId } from "./text.ts";
import { localParts } from "./time.ts";

test("the first day of the next month, from a day of each kind", () => {
  const days = { "2031-05-14": "2031-06-01", "2031-05-01": "2031-06-01", "2031-05-31": "2031-06-01", "2031-01-31": "2031-02-01", "2031-12-01": "2032-01-01", "2031-12-31": "2032-01-01", "2028-02-28": "2028-03-01", "2028-02-29": "2028-03-01", "2031-02-28": "2031-03-01" };
  for (const [day, first] of Object.entries(days)) assert.equal(firstOfNextMonth(day), first, day);
});

test("the reminder to take the copy again: private, every month, at nine in the member's zone", () => {
  // Worked out by hand: the last is a zone whose clock changed the week before.
  const zones = { "America/Recife": "2031-04-01T12:00:00.000Z", "Asia/Tokyo": "2031-04-01T00:00:00.000Z", "Pacific/Kiritimati": "2031-03-31T19:00:00.000Z", "Asia/Kolkata": "2031-04-01T03:30:00.000Z", "Europe/Lisbon": "2031-04-01T08:00:00.000Z" };
  for (const [timezone, due] of Object.entries(zones)) {
    const made = reminderRow({ userId: "u", timezone }, { title: EXPORT_REMINDER, date: firstOfNextMonth("2031-03-31"), visibility: "private", recurrence: "monthly" });
    assert.deepEqual(made, { row: { owner_id: "u", visibility: "private", title: "Exportar os dados do My Brain", notes: null, due_at: due, recurrence: "monthly" } });
    assert.deepEqual(localParts(due, timezone), { date: "2031-04-01", time: "09:00" });
  }
});

test("what every reminder asks for", () => {
  const who = { userId: "u", timezone: "America/Recife" };
  assert.ok("error" in reminderRow(who, { title: null, date: "2031-05-01" }));
  for (const date of [undefined, null, "", "amanhã", "2031-13-01"]) assert.ok("error" in reminderRow(who, { title: "Algo", date }));
  assert.ok("error" in reminderRow(who, { title: "Pagar a fatura do cartão", date: "2031-05-01" }));
  assert.ok("error" in reminderRow(who, { title: "Pagar", notes: "parcela do cartão", date: "2031-05-01" }));
  const made = reminderRow(who, { title: "Algo", date: "2031-05-01", time: "18:30", visibility: "anything", recurrence: "anything" });
  assert.deepEqual("row" in made && [made.row.visibility, made.row.recurrence, made.row.due_at], ["private", "none", "2031-05-01T21:30:00.000Z"]);
  const ours = reminderRow(who, { title: "Algo", date: "2031-05-01", visibility: "household", recurrence: "weekly" });
  assert.deepEqual("row" in ours && [ours.row.visibility, ours.row.recurrence], ["household", "weekly"]);
});

test("the same words give the same id, and others another", () => {
  assert.ok(isId(idFrom("a")));
  assert.equal(idFrom("a"), idFrom("a"));
  assert.notEqual(idFrom("a"), idFrom("b"));
  // The one that conversations of WhatsApp were already made with.
  assert.equal(idFrom("after x"), "69c55303-145e-4c12-8ef0-690873b9ed91");
});
