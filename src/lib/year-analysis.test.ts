import assert from "node:assert/strict";
import { test } from "node:test";
import { type YearAnalysis, type YearMonth, againstWords, comparedSentence, comparedTotals, comparison, hasAny, heroOf, monthsOfKind, onlyWords, readYear, startOf, unjudged, yearBefore } from "./year-analysis.ts";

const plain = (text: string | null | undefined) => (text ?? "").replaceAll("\u00a0", " ").replaceAll("\u2060", "");
const TODAY = "2031-05-17";
const UNTIL = "2031-04-30";
const number = (n: number) => String(n).padStart(2, "0");

/** A year with something in the months of `here` (their left is 10 each) and the other in those of `there` (4 each), as the database would answer it. */
function analysis(year: number, other: number, here: number[], there: number[], until = UNTIL, more: Partial<YearAnalysis> = {}): YearAnalysis {
  const over = (y: number, m: number) => `${y}-${number(m)}` < TODAY.slice(0, 7);
  const kept = (y: number, m: number) => `${y}-${number(m)}` <= until.slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i): YearMonth => {
    const [n, month] = [i + 1, `${year}-${number(i + 1)}`];
    const [a, b] = [here.includes(n), there.includes(n)];
    return {
      month: `${month}-01`,
      state: over(year, n) ? "past" : month === TODAY.slice(0, 7) ? "current" : "ahead",
      ...(a ? { spent: 90, received: 100, left: 10, items: 3 } : { spent: 0, received: 0, left: 0, items: 0 }),
      ...(b ? { other_spent: 96, other_received: 100, other_left: 4, other_items: 2 } : { other_spent: 0, other_received: 0, other_left: 0, other_items: 0 }),
      compared: a && b && [year, other].every((y) => over(y, n) && kept(y, n)),
    };
  });
  const numbers = months.flatMap((m, i) => (m.compared ? [i + 1] : []));
  const k = numbers.length;
  return {
    year,
    other,
    today: TODAY,
    so_far: { spent: 90 * here.length, received: 100 * here.length, left: 10 * here.length },
    months,
    compared: k ? { months: numbers, spent: 90 * k, received: 100 * k, left: 10 * k, other_spent: 96 * k, other_received: 100 * k, other_left: 4 * k, left_diff: 6 * k } : null,
    categories: [],
    usual: null,
    ...more,
  };
}
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const said = (a: YearAnalysis) => {
  const s = comparedSentence(a);
  return s && plain(s.amount + s.rest);
};

test("the years of an address, and what each is compared with when nothing is asked", () => {
  assert.deepEqual(["2031", "1900", "2199", "1899", "2200", "20311", "abc", "", undefined, ["2031"]].map(readYear), [2031, 1900, 2199, null, null, null, null, null, null, null]);
  assert.deepEqual([2031, 1901, 1900].map(yearBefore), [2030, 1900, 1901]);
});

test("the first figure: until today for the year under way, without a sign for what is missing", () => {
  const a = analysis(2031, 2030, [1, 2, 3, 4, 5], ALL);
  assert.deepEqual(heroOf(a), { label: "Sobrou em 2031, até hoje", value: "R$ 50,00", missing: false });
  assert.deepEqual(heroOf({ ...a, so_far: { spent: 60.5, received: 10, left: -50.5 } }), { label: "Faltou em 2031, até hoje", value: "R$ 50,50", missing: true });
  assert.equal(heroOf(analysis(2030, 2029, ALL, ALL)).label, "Sobrou em 2030");
  // On its last day a year is still under way.
  assert.equal(heroOf({ ...analysis(2030, 2029, ALL, ALL), today: "2030-12-31" }).label, "Sobrou em 2030, até hoje");
  assert.deepEqual([hasAny(a), hasAny(analysis(2029, 2030, [], ALL))], [true, false]);
});

test("the comparison in one sentence, with its months", () => {
  const a = analysis(2031, 2030, [1, 2, 3, 4, 5], ALL);
  assert.equal(said(a), "R$ 24,00 a mais que em 2030, de janeiro a abril.");
  const of = (more: Partial<NonNullable<YearAnalysis["compared"]>>) => ({ ...a, compared: { ...a.compared!, ...more } });
  assert.equal(said(of({ left_diff: -24 })), "R$ 24,00 a menos que em 2030, de janeiro a abril.");
  assert.equal(said(of({ left_diff: 0 })), "Igual a 2030, de janeiro a abril.");
  assert.equal(said(of({ left_diff: 0, left: -5, other_left: -5 })), "Igual a 2030, de janeiro a abril.");
  // With something missing, in the year or in what is compared, it says what it is of.
  assert.equal(said(of({ left: -8, left_diff: -12 })), "R$ 12,00 a menos de sobra que em 2030, de janeiro a abril.");
  assert.equal(said({ ...a, so_far: { ...a.so_far, left: -1 } }), "R$ 24,00 a mais de sobra que em 2030, de janeiro a abril.");
  assert.equal(said(analysis(2031, 2030, [1, 3, 4], ALL)), "R$ 18,00 a mais que em 2030, em janeiro, março e abril.");
  assert.equal(said(analysis(2031, 2030, [], ALL)), null);
  assert.equal(onlyWords(a.compared!), "Só os meses completos dos dois anos, de janeiro a abril.");
});

test("why only some months are compared", () => {
  // The month under way is never one, and needs no word.
  assert.deepEqual(comparison(analysis(2031, 2030, [1, 2, 3, 4, 5], ALL), UNTIL), { missing: null, why: [], mark: false });
  assert.deepEqual(comparison(analysis(2030, 2031, ALL, [1, 2, 3, 4, 5]), UNTIL), { missing: null, why: [], mark: false });
  // A month without a row is said by the year that lacks it.
  assert.deepEqual(comparison(analysis(2030, 2029, [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12], [10, 11, 12]), UNTIL), {
    missing: null,
    why: ["Sem lançamentos em 2029: janeiro, fevereiro, março, abril, maio, junho, julho, agosto e setembro.", "Sem lançamentos em 2030: abril.", "Esses meses ficam fora da comparação."],
    mark: false,
  });
  // And those after the end of the complete records, by the mark that moves it.
  assert.deepEqual(comparison(analysis(2031, 2030, [1, 2, 3, 4, 5], ALL, "2031-02-28"), "2031-02-28"), { missing: null, why: ["A comparação usa os mesmos meses dos dois anos: janeiro a fevereiro."], mark: true });
  assert.deepEqual(comparison(analysis(2031, 2030, [1, 2, 3, 4], ALL, "2031-01-31"), "2031-01-31").why, ["A comparação usa os mesmos meses dos dois anos: só janeiro."]);
});

test("why there is nothing to compare", () => {
  const none = (a: YearAnalysis, until = UNTIL) => comparison(a, until);
  assert.deepEqual(none(analysis(2029, 2028, [], ALL)), { missing: "Nenhum lançamento em 2029, de janeiro a dezembro: não há o que comparar.", why: [], mark: false });
  assert.equal(none(analysis(2031, 2029, [1, 2, 3, 4], [])).missing, "Nenhum lançamento em 2029, de janeiro a abril: não há o que comparar.");
  // The year of the page is said first, when both have none.
  assert.equal(none(analysis(2029, 2028, [], [])).missing, "Nenhum lançamento em 2029, de janeiro a dezembro: não há o que comparar.");
  assert.equal(none(analysis(2031, 2030, [1, 2], [3, 4])).missing, "Nenhum mês tem lançamentos em 2030 e em 2031, de janeiro a abril: não há o que comparar.");
  assert.equal(none(analysis(2031, 2030, [2], [3], "2031-01-31"), "2031-01-31").missing, "Nenhum lançamento em 2031, em janeiro: não há o que comparar.");
  const open = "A comparação usa os meses completos dos dois anos, e nenhum deles está completo ainda. Escolha outro ano.";
  assert.deepEqual(none(analysis(2032, 2031, [], [1, 2])), { missing: `Ainda não dá para comparar 2032 com 2031. ${open}`, why: [], mark: true });
  assert.deepEqual(none(analysis(2031, 2030, [1, 2], ALL, "2030-12-31"), "2030-12-31"), { missing: `Ainda não dá para comparar 2031 com 2030. ${open}`, why: [], mark: true });
});

test("the twelve months of a kind: what each has, and its difference or why it has none", () => {
  const a = analysis(2031, 2030, [1, 2, 4, 5], [1, 2, 3, 4, 5, 6, 7], "2031-03-31");
  const spent = monthsOfKind(a, "spent", "2031-03-31");
  assert.equal(spent.length, 12);
  assert.deepEqual(spent.map((m) => m.values), [[96, 90], [96, 90], [96, null], [96, 90], [96, 90], [96, null], [96, null], ...Array(5).fill([null, null])]);
  assert.deepEqual(spent.map((m) => [m.result.label, plain(m.result.text)]).slice(0, 7), [
    ["Diferença", "R$ 6,00 a menos"],
    ["Diferença", "R$ 6,00 a menos"],
    ["Sem comparação", "Sem lançamentos em 2031."],
    ["Sem comparação", "Os registros estão completos só até março de 2031."],
    ["Sem comparação", "Maio de 2031 ainda não acabou."],
    ["Sem comparação", "Junho de 2031 ainda não chegou."],
    ["Sem comparação", "Julho de 2031 ainda não chegou."],
  ]);
  assert.deepEqual(monthsOfKind(a, "received", "2031-03-31")[0], { values: [100, 100], result: { label: "Diferença", text: "igual" } });
  assert.equal(plain(monthsOfKind(a, "left", "2031-03-31")[0].result.text), "R$ 6,00 a mais");
  // The other year is the one under way, or neither has anything.
  assert.equal(monthsOfKind(analysis(2030, 2031, ALL, [1, 2, 3, 4, 5]), "left", UNTIL)[4].result.text, "Maio de 2031 ainda não acabou.");
  assert.equal(monthsOfKind(analysis(2030, 2029, [], []), "left", UNTIL)[4].result.text, "Sem lançamentos em 2029 e 2030.");
  // Nobody could say until when the records are complete: nothing is compared.
  const none = unjudged(a);
  assert.deepEqual([none.compared, none.categories], [null, []]);
  assert.equal(monthsOfKind(none, "spent", null)[0].result.text, "Não sei até que mês os registros estão completos.");
  assert.deepEqual(monthsOfKind(none, "spent", null)[0].values, [96, 90]);
});

test("the last row of the table, and the month that the chart opens on", () => {
  const a = analysis(2031, 2030, [1, 2, 3, 4, 5], ALL);
  assert.deepEqual(comparedTotals(a, "left"), [{ label: "De janeiro a abril", values: [16, 40] }]);
  assert.deepEqual(comparedTotals(unjudged(a), "left"), []);
  assert.deepEqual([a, analysis(2030, 2031, ALL, []), analysis(2032, 2031, [], [])].map(startOf), [3, 11, 0]);
});

test("a category in two years", () => {
  const words = (before: number, after: number) => {
    const { under, amount, more, part } = againstWords({ category_id: "c", category: "Feira", before, after, diff: (Math.round(after * 100) - Math.round(before * 100)) / 100 }, 2031);
    return [plain(under), plain(amount), more, part];
  };
  assert.deepEqual(words(100, 131), ["R$ 100,00 → R$ 131,00", "R$ 31,00 a mais", true, "31%"]);
  assert.deepEqual(words(100, 94), ["R$ 100,00 → R$ 94,00", "R$ 6,00 a menos", false, "6%"]);
  assert.deepEqual(words(1000, 1001), ["R$ 1.000,00 → R$ 1.001,00", "R$ 1,00 a mais", true, "menos de 1%"]);
  assert.deepEqual(words(0, 30), ["R$ 0,00 → R$ 30,00", "R$ 30,00 a mais", true, "novo"]);
  assert.deepEqual(words(80, 0), ["R$ 80,00 → R$ 0,00", "R$ 80,00 a menos", false, "sem gasto em 2031"]);
  assert.deepEqual(words(5, 5), ["R$ 5,00 → R$ 5,00", "igual", false, null]);
  assert.deepEqual(words(-5, 5), ["-R$ 5,00 → R$ 5,00", "R$ 10,00 a mais", true, null]);
});
