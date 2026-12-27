// The review of a statement before it is imported, on invented lines. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Choice, type Line, alsoDone, alsoWords, byMonthDue, choose, fileSays, firstChoices, firstTicked, givenTo, inAndOut, inTable, invoiceDays, invoiceName, isChanged, lacking, lackingLines, nextLacking, putBack, takers, tickedWords, toApply, withCategory } from "./statement-review.ts";

const CATEGORIES = [
  { id: "market", subcategories: [{ id: "bakery", name: "Padaria" }, { id: "super", name: "Supermercado" }] },
  { id: "gifts", subcategories: [{ id: "flowers", name: "Flores" }, { id: "bakery-gift", name: "padaria" }] },
  { id: "plain", subcategories: [] },
];
let at = 1;
const line = (more: Partial<Line> = {}): Line => ({ line: ++at, occurredOn: "2026-08-03", description: "Loja Exemplo", amount: "10.00", cents: 1000, category: "Mercado", categoryId: "market", subcategory: "", installmentNumber: null, installments: null, cardLast4: "3350", statementText: "LOJA", credit: false, ...more });
const groups = (more: Partial<Record<"toLaunch" | "duplicates" | "earlierFound" | "earlierMissing" | "ignored", Line[]>> = {}) => ({ toLaunch: [], duplicates: [], earlierFound: [], earlierMissing: [], ignored: [], ...more });
const INVOICE = { bank: "Banco Ipê", invoiceDueOn: "2026-08-26", invoiceTotal: "182.00", invoiceClosedOn: "2026-08-18", fileName: "fatura.csv" };

test("a review starts with the new lines ticked and the categories of the file", () => {
  const [a, b, c, d] = [line(), line({ categoryId: null, category: "Presentes" }), line(), line({ installmentNumber: 3, installments: 8 })];
  const g = groups({ toLaunch: [a, b], duplicates: [c], earlierMissing: [d] });
  assert.deepEqual([...firstTicked(g)], [a.line, b.line]);
  assert.deepEqual([...firstChoices(g)].map(([, choice]) => choice.category), ["market", "", "market", "market"]);
  assert.equal(isChanged(g, firstTicked(g), firstChoices(g), CATEGORIES), false);
});

test("the subcategory is that of the file until a person says another", () => {
  const r = line({ subcategory: "PADARIA" });
  assert.deepEqual(givenTo(r, { category: "market" }, CATEGORIES), { id: "bakery", fresh: "" });
  assert.deepEqual(givenTo(r, { category: "plain" }, CATEGORIES), { id: "", fresh: "PADARIA" });
  assert.deepEqual(givenTo(r, { category: "market", hand: { id: "", fresh: "" } }, CATEGORIES), { id: "", fresh: "" }, "taken away");
  assert.deepEqual(givenTo(r, { category: "market", hand: { id: "", fresh: "supermercado" } }, CATEGORIES), { id: "super", fresh: "" }, "made in the meantime");
});

test("another category keeps what was chosen by hand only when it has it", () => {
  assert.deepEqual(withCategory({ category: "market" }, "gifts", CATEGORIES), { category: "gifts" });
  assert.deepEqual(withCategory({ category: "market", hand: { id: "super", fresh: "" } }, "gifts", CATEGORIES), { category: "gifts", hand: { id: "", fresh: "" } });
  assert.deepEqual(withCategory({ category: "gifts", hand: { id: "super", fresh: "" } }, "market", CATEGORIES), { category: "market", hand: { id: "super", fresh: "" } });
});

test("what is sent: the ticked lines in their order, and a whole purchase only from its first instalment or when it is asked for", () => {
  const [a, b, c, d] = [line({ installmentNumber: 1, installments: 3 }), line({ categoryId: null, subcategory: "Feira" }), line({ statementText: "" }), line({ installmentNumber: 3, installments: 8, cardLast4: null })];
  const g = groups({ toLaunch: [a, b], duplicates: [c], earlierMissing: [d] });
  const choices = choose(firstChoices(g), [b.line], { category: "market" });
  const sent = toApply(INVOICE, g, new Set([d.line, c.line, b.line, a.line]), choices, CATEGORIES);
  assert.deepEqual(Object.keys(sent), ["bank", "invoiceDueOn", "invoiceTotal", "invoiceClosedOn", "fileName", "rows"]);
  assert.deepEqual(sent.rows.map((r) => [r.category_id, r.subcategory_id, r.new_subcategory, r.installments, r.card_last4, r.statement_text]), [
    ["market", null, null, 3, "3350", "LOJA"],
    ["market", null, "Feira", null, "3350", "LOJA"],
    ["market", null, null, null, "3350", null],
    ["market", null, null, 8, null, "LOJA"],
  ]);
  assert.equal(toApply(INVOICE, g, new Set([b.line]), choices, CATEGORIES).rows.length, 1);
});

test("the others of a shop: by its name, whatever the capitals and the spaces around, and only those that would change", () => {
  const [a, b, c, d, e] = [line({ description: "Flor", categoryId: null }), line({ description: " FLOR ", categoryId: null }), line({ description: "Flor" }), line({ description: "Flor bela", categoryId: null }), line({ description: "flor", categoryId: "gifts", subcategory: "Flores" })];
  const rows = [a, b, c, d, e];
  const choices = firstChoices(groups({ toLaunch: rows }));
  const chosen: Choice = { category: "gifts", hand: { id: "flowers", fresh: "" } };
  const all = takers(a, chosen, rows, choices, CATEGORIES);
  assert.deepEqual([all.lines, all.unset], [[b.line, c.line], false], "one of them has a category: it is not ticked from the start");
  const unset = takers(a, chosen, [a, b, d, e], choices, CATEGORIES);
  assert.deepEqual([unset.lines, unset.unset], [[b.line], true]);
  assert.deepEqual(takers(a, { category: "" }, rows, choices, CATEGORIES).lines, [], "nothing to give");
  assert.deepEqual(takers(d, chosen, rows, choices, CATEGORIES).lines, [], "no other of the shop");
});

test("what goes to the others is the category and the subcategory, and it is put back but for what was changed since", () => {
  const [a, b, c] = [line({ subcategory: "Padaria" }), line({ categoryId: null, subcategory: "Supermercado" }), line({ categoryId: null })];
  const before = firstChoices(groups({ toLaunch: [a, b, c] }));
  const { lines, choice } = takers(a, { category: "market" }, [a, b, c], before, CATEGORIES);
  const given = choose(before, lines, choice);
  assert.deepEqual(givenTo(b, given.get(b.line)!, CATEGORIES), { id: "bakery", fresh: "" }, "that of the line, not its own of the file");
  assert.deepEqual(putBack(given, lines, choice, before), before);
  const since = choose(given, [c.line], { category: "gifts" });
  assert.equal(putBack(since, lines, choice, before).get(c.line)?.category, "gifts");
  assert.equal(putBack(since, lines, choice, before).get(b.line)?.category, "");
});

test("something changed: a tick, a category, a subcategory; and nothing once it is as it was", () => {
  const [a, b] = [line({ subcategory: "Padaria" }), line()];
  const g = groups({ toLaunch: [a], duplicates: [b] });
  const [ticked, choices] = [firstTicked(g), firstChoices(g)];
  const changed = (t = ticked, c = choices) => isChanged(g, t, c, CATEGORIES);
  assert.ok(changed(new Set()));
  assert.ok(changed(new Set([b.line])));
  assert.ok(changed(ticked, choose(choices, [a.line], { category: "gifts" })));
  assert.ok(changed(ticked, choose(choices, [a.line], { category: "market", hand: { id: "", fresh: "" } })));
  assert.equal(changed(new Set([a.line]), choose(choices, [a.line], { category: "market", hand: { id: "bakery", fresh: "" } })), false);
});

test("what goes in and what stays out, by its reason, in cents", () => {
  const g = groups({ toLaunch: [line({ cents: 10 }), line({ cents: 20 })], duplicates: [line({ cents: 1999 })], earlierFound: [line({ cents: 5000 })], earlierMissing: [line({ cents: 70 })], ignored: [line({ cents: -300, credit: true }), line({ cents: 0 })] });
  const start = inAndOut(g, firstTicked(g));
  assert.deepEqual(start.going, { count: 2, amount: 0.3 });
  assert.equal(start.out, 5);
  assert.deepEqual(start.why, [{ words: "2 já lançadas antes", amount: 69.99 }, { words: "1 crédito", amount: -3 }, { words: "2 outras linhas", amount: 0.7 }]);
  const all = inAndOut(g, new Set([...g.toLaunch, ...g.duplicates, ...g.earlierMissing].map((r) => r.line)));
  assert.deepEqual([all.going.count, all.out, all.why.map((w) => w.words)], [4, 3, ["1 já lançada antes", "1 crédito", "1 outra linha"]]);
});

test("the table has first the lines that the file left without a category", () => {
  const [a, b, c] = [line(), line({ categoryId: null }), line()];
  assert.deepEqual(inTable(groups({ toLaunch: [a, b, c] })), [b, a, c]);
});

test("the focus goes to the next line without a category, else to the first, else to none", () => {
  assert.equal(nextLacking([2, 5, 9], 5), 9);
  assert.equal(nextLacking([2, 5, 9], 9), 2);
  assert.equal(nextLacking([5], 5), null);
});

test("the days of an invoice", () => {
  assert.equal(invoiceDays("2026-08-18", "2026-08-26", "2026-12-27"), "fechou em 18 e vence em 26 de agosto");
  assert.equal(invoiceDays("2026-07-28", "2026-08-05", "2026-12-27"), "fechou em 28 de julho e vence em 5 de agosto");
  assert.equal(invoiceDays("2025-07-28", "2025-08-05", "2026-12-27"), "fechou em 28 de julho e vence em 5 de agosto de 2025");
  assert.equal(invoiceDays("2026-12-28", "2027-01-05", "2026-12-27"), "fechou em 28 de dezembro e vence em 5 de janeiro de 2027");
  assert.equal(invoiceDays("2025-12-28", "2026-01-05", "2026-12-27"), "fechou em 28 de dezembro de 2025 e vence em 5 de janeiro");
  assert.equal(invoiceDays(null, "2027-08-26", "2026-12-27"), "vence em 26 de agosto de 2027");
});

test("imports by the month they are due, the latest first", () => {
  const due = ["2026-12-10", "2027-01-05", "2026-12-26", "2026-12-10"].map((invoice_due_on, id) => ({ id, invoice_due_on }));
  assert.deepEqual(byMonthDue(due).map((m) => [m.month, m.imports.map((i) => i.id)]), [["2027-01", [1]], ["2026-12", [2, 0, 3]]]);
});

test("the words", () => {
  const [a, b] = [line({ category: "Presentes e flores" }), line({ category: "" })];
  assert.equal(fileSays(a), "o arquivo diz “Presentes e flores”");
  assert.equal(fileSays(b), "o arquivo não diz a categoria");
  assert.equal(invoiceName("Banco Ipê", ["3350", "9046"]), "Banco Ipê · finais 3350 e 9046");
  assert.equal(invoiceName("Banco Ipê", []), "Banco Ipê");
  assert.deepEqual([lacking(1), lacking(2), lackingLines(1), lackingLines(2)], ["falta 1 categoria", "faltam 2 categorias", "Falta a categoria de 1 linha", "Falta a categoria de 2 linhas"]);
  assert.deepEqual([alsoWords(1), alsoWords(2)], ["Usar também na outra linha desta loja", "Usar também nas outras 2 linhas desta loja"]);
  assert.deepEqual([alsoDone(1), alsoDone(2)], ["Outra linha desta loja também mudou.", "Outras 2 linhas desta loja também mudaram."]);
  assert.deepEqual([tickedWords([a, b], new Set([a.line, b.line])), tickedWords([a, b], new Set([a.line])), tickedWords([a], new Set([a.line]))], ["2 linhas", "1 de 2 linhas", "1 linha"]);
});
