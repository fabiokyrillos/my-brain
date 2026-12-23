// The words, the months and the draw of "Retrospectiva", on invented moments. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { another, byMonth, dayInFull, dayInShort, monthName, partsOf, signature } from "./moments.ts";

test("a day in full and in short", () => {
  assert.equal(dayInFull("2001-09-08"), "sábado, 8 de setembro");
  assert.equal(dayInShort("2001-09-08"), "sáb., 8");
  assert.equal(dayInFull("2001-01-01"), "segunda-feira, 1 de janeiro");
  assert.equal(monthName("2001-03-31"), "Março");
});

test("a paper is signed by a member or by both", () => {
  const members = [{ id: "a", display_name: "Fulana" }];
  assert.equal(signature(members, "a"), "— Fulana");
  assert.equal(signature(members, null), "— nós dois");
  assert.equal(signature(members, "b"), null);
});

test("the moments by month keep their order, and a month without any has no name", () => {
  const moments = ["2001-11-20", "2001-11-02", "2001-02-28", "2001-02-01"].map((happened_on) => ({ happened_on }));
  assert.deepEqual(byMonth(moments), [
    { month: "2001-11", name: "Novembro", moments: moments.slice(0, 2) },
    { month: "2001-02", name: "Fevereiro", moments: moments.slice(2) },
  ]);
  assert.deepEqual(byMonth([]), []);
});

test("another moment is never the same twice in a row", () => {
  const ids = ["a", "b", "c"];
  for (const last of ids) for (let r = 0; r < 1; r += 0.05) assert.notEqual(another(ids, last, () => r), last);
  // Every other one can come.
  assert.deepEqual(new Set([0, 0.99].map((r) => another(ids, "b", () => r))), new Set(["a", "c"]));
  assert.equal(another(["a"], "a"), "a");
  assert.equal(another([]), undefined);
});

test("a moment in the jar is only in the jar, and still counts for the month", () => {
  const moment = (id: string, happened_on: string, in_pot_at: string | null = null) => ({ id, happened_on, in_pot_at });
  const at = "2001-11-21T10:00:00Z";
  const ids = (those: { id: string }[]) => those.map((m) => m.id).join("");
  const parts = partsOf([moment("d", "2001-11-20", at), moment("c", "2001-10-02"), moment("b", "2001-10-01", at), moment("a", "2001-02-28")], "2001-11-30");
  assert.deepEqual(parts.months.map((m) => [m.name, ids(m.moments)]), [["Outubro", "c"], ["Fevereiro", "a"]]);
  assert.equal(ids(parts.papers), "ac");
  assert.equal(ids(parts.jar), "bd");
  assert.equal(parts.inviting, false);

  const all = partsOf([moment("a", "2001-02-28", at)], "2001-11-30");
  assert.deepEqual([all.months, all.papers, ids(all.jar), all.inviting], [[], [], "a", true]);
  assert.equal(partsOf([], "2001-11-30").inviting, true);
});
