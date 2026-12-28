// The words of the limits, the lines of "Para onde foi" and what its dialog saves, on invented rows. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Limit, type LimitField, type Usual, changedLimits, countingWords, inView, limitProblem, limitWords, overUsualWords, tickOf, usualMonthsWords, usualGiven, usualThen, whereItWent, whereScale } from "./limits.ts";

const one = (more: Partial<Limit> = {}): Limit => ({ category_id: "c1", category: "Feira", monthly_limit: 900, spent: 310.4, items: 3, to_come: 0, left_amount: 589.6, over: false, ...more });
/** With plain spaces, where the words keep "R$" and its number in one line. */
const plain = (l: Limit, state: Parameters<typeof limitWords>[1]) => Object.fromEntries(Object.entries(limitWords(l, state)).map(([k, v]) => [k, v?.replaceAll("\u00a0", " ") ?? null]));

test("the month under way: what is left, what is still to come, and what was passed", () => {
  assert.deepEqual(plain(one(), "current"), { amount: "R$ 310,40", of: "de R$ 900,00", left: "Faltam R$ 589,60", counting: null, under: "Faltam R$ 589,60" });
  assert.equal(plain(one({ to_come: 75, left_amount: 514.6 }), "current").under, "Faltam R$ 514,60, contando R$ 75,00 que ainda vencem este mês");
  assert.equal(plain(one({ spent: 900, left_amount: 0 }), "current").under, "Faltam R$ 0,00");
  assert.equal(plain(one({ spent: 1000.01, left_amount: -100.01, over: true }), "current").under, "Passou R$ 100,01");
  assert.deepEqual(plain(one({ spent: 850, to_come: 75, left_amount: -25, over: true }), "current"), {
    amount: "R$ 850,00",
    of: "de R$ 900,00",
    left: "Passou R$ 25,00",
    counting: "contando R$ 75,00 que ainda vencem este mês",
    under: "Passou R$ 25,00, contando R$ 75,00 que ainda vencem este mês",
  });
  assert.equal(plain(one({ spent: 0, items: 0, left_amount: 900 }), "current").amount, "R$ 0,00");
  // Under an amount of zero nothing is counted; after what is left, it still is.
  const none = plain(one({ spent: 0, items: 0, to_come: 75, left_amount: 825 }), "current");
  assert.deepEqual([none.counting, none.under], ["R$ 75,00 ainda vencem este mês", "Faltam R$ 825,00, contando R$ 75,00 que ainda vencem este mês"]);
});

test("a month that is over: where it stood, and what was left or passed", () => {
  assert.deepEqual(plain(one(), "past"), { amount: "Ficou em R$ 310,40", of: "de R$ 900,00", left: "Sobraram R$ 589,60", counting: null, under: "Sobraram R$ 589,60" });
  assert.equal(plain(one({ spent: 912, left_amount: -12, over: true }), "past").under, "Passou R$ 12,00");
});

test("a month still to come: what is launched for it", () => {
  assert.deepEqual(plain(one({ spent: 0, items: 0, to_come: 75, left_amount: 825 }), "ahead"), { amount: "Já lançado: R$ 75,00", of: "de R$ 900,00", left: "Faltam R$ 825,00", counting: null, under: "Faltam R$ 825,00" });
  assert.equal(plain(one({ spent: 0, items: 0, to_come: 950, left_amount: -50, over: true }), "ahead").under, "Passou R$ 50,00");
});

test("Para onde foi: each category once, as it came, with its limit; then the limits of those with nothing", () => {
  const spent = [{ label: "Casa", total: 600, items: 2 }, { label: "Feira", total: 310.4, items: 3 }, { label: "Troco", total: 0.6, items: 1 }];
  const [market, books, trips] = [one(), one({ category_id: "c2", category: "Livros", spent: 0, items: 0, to_come: 30 }), one({ category_id: "c3", category: "Passeios", spent: 0, items: 0 })];
  const rows = whereItWent(spent, [market, books, trips], 911, "current");
  assert.deepEqual(rows.map((r) => [r.name, r.total, r.share, r.limit]), [
    ["Casa", 600, "66%", null],
    ["Feira", 310.4, "34%", market],
    ["Troco", 0.6, "menos de 1%", null],
    ["Livros", 0, null, books],
    ["Passeios", 0, null, trips],
  ]);
  // Of a month to come, what is launched for it.
  assert.equal(whereItWent([], [books], 0, "ahead")[0].total, 30);
  assert.deepEqual(whereItWent([], [], 0, "past"), []);
  assert.deepEqual(whereItWent(spent, [], 911, "past").map((r) => r.limit), [null, null, null]);
});

const usualOf = (rows: [string, number | null, number | null, number?][]): Usual => ({ month: "2031-04-01", usual_months: ["2031-01", "2031-02", "2031-03"], rows: rows.map(([category, usual, over_usual, to_come = 0]) => ({ category, spent: (usual ?? 0) + (over_usual ?? 0) - to_come, to_come, usual, over_usual })) });

test("what is usual: a tick and a word only for a category with no limit", () => {
  const spent = [{ label: "Casa", total: 600, items: 2 }, { label: "Feira", total: 310.4, items: 3 }, { label: "Presentes", total: 80, items: 1 }, { label: "Troco", total: 0.6, items: 1 }];
  const all = whereItWent(spent, [one()], 991, "past", usualOf([["Casa", 1200, -600], ["Feira", 100, 210.4], ["Presentes", 0, 80], ["Troco", 0.5, 0.1], ["Viagens", 5000, -5000]]));
  assert.deepEqual(all.map((w) => w.name), ["Casa", "Feira", "Presentes", "Troco"], "one that has only a usual is no line");
  assert.deepEqual(all.map(tickOf), [1200, null, null, 0.5]);
  assert.deepEqual(all.map((w) => overUsualWords(w, "past")?.replaceAll("\u00a0", " ") ?? null), [null, null, "R$ 80,00 acima do costume", "R$ 0,10 acima do costume"]);
  assert.equal(whereScale(all), 1200, "a usual may be the largest of all");
});

test("what is still to come: only of the current month, only with no limit, and counted by the scale", () => {
  const spent = [{ label: "Casa", total: 600, items: 2 }, { label: "Feira", total: 310.4, items: 3 }, { label: "Troco", total: 0.6, items: 1 }];
  const usual = usualOf([["Casa", 700, 150, 250], ["Feira", 100, 500, 289.6], ["Livros", 0, 40, 40]]);
  const all = (state: Parameters<typeof whereItWent>[3], of: Usual | null = usual) => whereItWent(spent, [one({ to_come: 289.6 })], 911, state, of);
  assert.deepEqual(all("current").map((w) => [w.name, w.coming]), [["Casa", 250], ["Feira", 0], ["Troco", 0], ["Livros", 40]]);
  assert.equal(whereScale(all("current")), 850);
  // The share is of what was spent.
  assert.equal(all("current")[0].share, "66%");
  for (const other of [all("past"), all("ahead"), all("current", null)]) assert.deepEqual(other.map((w) => w.coming), [0, 0, 0]);
  assert.equal(whereScale(all("past")), 700);
});

test("a category that has only something still to come: after those that have something spent, and only in the current month", () => {
  const spent = [{ label: "Casa", total: 600, items: 2 }, { label: "Troco", total: 0, items: 2 }];
  // In the order of the database: the most first. One with a limit has its own row, and one that has only a usual is no line.
  const usual = usualOf([["Casa", 700, 150, 250], ["Presentes", 100, 200, 300], ["Feira", 100, -60, 40], ["Livros", null, null, 40], ["Troco", 0, 5, 5], ["Viagens", 900, -900]]);
  const of = (state: Parameters<typeof whereItWent>[3], its: Usual | null = usual) => whereItWent(spent, [one({ spent: 0, items: 0, to_come: 40 })], 600, state, its);
  assert.deepEqual(of("current").map((w) => [w.name, w.total, w.coming, w.share]), [["Casa", 600, 250, "100%"], ["Troco", 0, 5, of("current")[1].share], ["Presentes", 0, 300, null], ["Livros", 0, 40, null], ["Feira", 0, 0, null]]);
  assert.equal(overUsualWords(of("current")[2], "current")?.replaceAll("\u00a0", " "), "Já passou R$ 200,00 do costume");
  for (const other of [of("past"), of("ahead"), of("current", null)]) assert.deepEqual(other.map((w) => w.name), ["Casa", "Troco", "Feira"]);
  assert.deepEqual(whereItWent([], [], 0, "current", usualOf([["Livros", null, null, 40]])).map((w) => w.name), ["Livros"], "also when nothing was spent yet");
});

test("what is still to come, in words", () => {
  assert.equal(countingWords(232.6)?.replaceAll("\u00a0", " "), "contando R$ 232,60 que ainda vencem este mês");
  assert.equal(countingWords(232.6, 0.01)?.replaceAll("\u00a0", " "), "contando R$ 232,60 que ainda vencem este mês");
  assert.equal(countingWords(232.6, 0)?.replaceAll("\u00a0", " "), "R$ 232,60 ainda vencem este mês", "with nothing spent there is nothing that it is counted in");
  for (const spent of [undefined, 0, 5]) assert.equal(countingWords(0, spent), null);
});

test("a month before the first of those that a usual is made of is not read against it", () => {
  const of = (month: string, usual_months = ["2030-11", "2030-12", "2031-01"]): Usual => ({ month: `${month}-01`, usual_months, rows: [] });
  for (const month of ["2030-10", "2029-12", "2030-01"]) assert.equal(usualThen(of(month)), null, month);
  for (const month of ["2030-11", "2030-12", "2031-01", "2031-02", "2032-01"]) assert.notEqual(usualThen(of(month)), null, month);
  assert.notEqual(usualThen(of("2020-01", [])), null, "with no usual month there is nothing to come before");
  assert.equal(usualThen(null), null);
});

test("the word of the usual: by the month, and never of what is normal", () => {
  const said = (over: number | null, state: Parameters<typeof overUsualWords>[1]) => overUsualWords(whereItWent([{ label: "Casa", total: 600, items: 2 }], [], 600, state, usualOf([["Casa", over === null ? null : 500, over]]))[0], state)?.replaceAll("\u00a0", " ") ?? null;
  assert.equal(said(1234.5, "past"), "R$ 1.234,50 acima do costume");
  assert.equal(said(1234.5, "current"), "Já passou R$ 1.234,50 do costume");
  assert.equal(said(0.01, "current"), "Já passou R$ 0,01 do costume");
  assert.equal(said(1234.5, "ahead"), null);
  for (const over of [0, -0.01, -500, null]) for (const state of ["past", "current", "ahead"] as const) assert.equal(said(over, state), null);
});

test("with no usual read, or none known, every line is as without it", () => {
  const spent = [{ label: "Casa", total: 600, items: 2 }, { label: "Feira", total: 310.4, items: 3 }];
  for (const usual of [null, usualOf([]), usualOf([["Casa", null, null], ["Feira", null, null]])]) {
    const all = whereItWent(spent, [], 910.4, "current", usual);
    assert.deepEqual(all.map((w) => [tickOf(w), overUsualWords(w, "current")]), [[null, null], [null, null]]);
    assert.equal(whereScale(all), 600);
  }
  assert.equal(whereScale([]), 0);
});

test("the months that a usual is the median of", () => {
  assert.equal(usualMonthsWords(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]), "O costume de cada categoria é a mediana de junho a novembro de 2026.");
  assert.equal(usualMonthsWords(["2030-11", "2030-12", "2031-01"]), "O costume de cada categoria é a mediana de novembro de 2030 a janeiro de 2031.");
});

test("the words never break an amount after R$", () => {
  assert.ok(!Object.values(limitWords(one({ to_come: 75 }), "current")).join().includes("R$ "));
});

test("what a field may say: nothing, or an amount above zero", () => {
  for (const text of ["", "  ", "50", "1.234,56", "R$ 80", "123.456.789,01"]) assert.equal(limitProblem(text), null, text);
  for (const text of ["0", "0,00", "-5", "-1.234,56", "abc", "12x", "1,234", "R$"]) assert.equal(limitProblem(text), "O valor precisa ser um número maior que zero, como 50 ou 1.234,56.", text);
});

const field = (category: string, before: string, now: string): LimitField => ({ category, before, now });

test("Salvar writes only the fields that changed", () => {
  assert.deepEqual(changedLimits([field("a", "", ""), field("b", "900,00", "900,00")]), { set: [], clear: [] });
  assert.deepEqual(changedLimits([field("a", "", "70"), field("b", "900,00", "1.050,25"), field("c", "80,00", " "), field("d", "60,00", "60,00")]), {
    set: [{ category_id: "a", monthly_limit: 70 }, { category_id: "b", monthly_limit: 1050.25 }],
    clear: ["c"],
  });
});

test("the same amount in another spelling is no change", () => {
  assert.deepEqual(changedLimits([field("a", "1.900,00", "1900"), field("b", "80,50", "R$ 80,5")]), { set: [], clear: [] });
});

test("one field that is no amount, and nothing is written", () => {
  assert.equal(changedLimits([field("a", "", "70"), field("b", "", "0")]), null);
  assert.equal(changedLimits([field("a", "80,00", "oitenta")]), null);
});

test("an amount below zero is never in two lines: nothing may break after its sign", () => {
  assert.equal(limitWords(one({ spent: -40, left_amount: 940 }), "past").amount, "Ficou em -\u2060R$\u00a040,00");
});

test("on a phone: the first ones, then every other that passed its limit, and the rest behind one line", () => {
  const w = (id: string, over?: boolean) => ({ id, limit: over === undefined ? null : { over } }) as unknown as Parameters<typeof inView>[0][number];
  const ids = (all: ReturnType<typeof w>[]) => { const { seen, rest } = inView(all, 5); return [seen, rest].map((l) => l.map((x) => (x as unknown as { id: string }).id).join("")); };
  const many = [w("a", true), w("b"), w("c", false), w("d"), w("e")];
  assert.deepEqual(ids([...many, w("f"), w("g", true), w("h", false), w("i", true), w("j")]), ["abcdegi", "fhj"]);
  assert.deepEqual(ids([...many, w("f"), w("g")]), ["abcde", "fg"]);
  // One alone is not worth a line that opens it.
  assert.deepEqual(ids([...many, w("f"), w("g", true)]), ["abcdefg", ""]);
  assert.deepEqual(ids([...many, w("f", true), w("g", true)]), ["abcdefg", ""]);
  assert.deepEqual(ids(many.slice(0, 3)), ["abc", ""]);
});

test("what the assistant gets: the most over what is usual first, with each amount in words, and those with no usual last", () => {
  const of = usualOf([["Casa", 1200, -600], ["Feira", 100, 210.4, 40], ["Presentes", 0, 80], ["Pão", 30, 0], ["Viagens", null, null, 90]]);
  const given = usualGiven(of, "current");
  const said = given.rows.map((r) => [r.category, ...["spent", "still_to_come", "usual", "over_usual", "under_usual"].map((k) => { const v = (r as Record<string, unknown>)[k]; return v && typeof v === "object" ? (v as { amount_text: string }).amount_text : v; })]);
  assert.deepEqual(said, [
    ["Feira", "R$ 270,40", "R$ 40,00", "R$ 100,00", "R$ 210,40", undefined],
    ["Presentes", "R$ 80,00", undefined, "R$ 0,00", "R$ 80,00", undefined],
    ["Pão", "R$ 30,00", undefined, "R$ 30,00", undefined, undefined],
    ["Casa", "R$ 600,00", undefined, "R$ 1.200,00", undefined, "R$ 600,00"],
    ["Viagens", "-R$ 90,00", "R$ 90,00", "none: there is nothing usual to compare it with", undefined, undefined],
  ]);
  assert.deepEqual([given.usual_is_made_of_months, given.over], [3, 2]);
  // Of a month to come, what is under says nothing.
  assert.ok(usualGiven(of, "ahead").rows.every((r) => !("under_usual" in r) && !("spent" in r)));
  // A month before those that make it has none.
  const before = usualGiven({ ...of, month: "2030-12-01" }, "past");
  assert.deepEqual([before.usual_is_made_of_months, before.over, before.rows.some((r) => "usual" in r || "over_usual" in r)], [0, 0, false]);
  // Nor has one with too few months to go by, with something in it or not.
  const few = { ...of, usual_months: of.usual_months.slice(0, 2), rows: of.rows.map((r) => ({ ...r, usual: null, over_usual: null })) };
  assert.deepEqual([few, { ...few, rows: [] }].map((u) => usualGiven(u, "past").usual_is_made_of_months), [0, 0]);
});
