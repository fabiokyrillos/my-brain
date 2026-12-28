import assert from "node:assert/strict";
import { test } from "node:test";
import { lateTone, lateWords, reminderLate } from "./late.ts";

test("three steps: not late, a week at most, from the eighth day on", () => {
  assert.deepEqual([-3, 0, 1, 7, 8, 15, 16, 400].map(lateTone), ["quiet", "quiet", "warning", "warning", "danger", "danger", "danger", "danger"]);
});

test("the words say how late", () => {
  assert.deepEqual([0, 1, 2, 9].map(lateWords), ["hoje", "há 1 dia", "há 2 dias", "há 9 dias"]);
});

test("a reminder counts by days, and by its hour on the day itself", () => {
  const now = Date.parse("2026-12-28T14:00:00Z");
  const of = (date: string, due_at: string) => reminderLate({ date, due_at }, "2026-12-28", now);
  assert.deepEqual(of("2026-12-28", "2026-12-28T13:59:00Z"), { days: 0, tone: "warning" });
  assert.deepEqual(of("2026-12-28", "2026-12-28T14:00:00Z"), { days: 0, tone: "quiet" });
  assert.deepEqual(of("2026-12-27", "2026-12-28T02:30:00Z"), { days: 1, tone: "warning" });
  assert.deepEqual(of("2026-12-21", "2026-12-21T12:00:00Z"), { days: 7, tone: "warning" });
  assert.deepEqual(of("2026-12-20", "2026-12-20T12:00:00Z"), { days: 8, tone: "danger" });
  assert.deepEqual(of("2026-12-29", "2026-12-29T12:00:00Z"), { days: 0, tone: "quiet" });
});
